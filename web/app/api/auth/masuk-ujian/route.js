import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { generateNomorUjian } from '@/lib/utils';
import { DEFAULT_SCHOOL_ID } from '@/lib/auth';

export async function POST(request) {
  try {
    const body = await request.json();
    const examCode = String(body.examCode || '').trim();
    const studentName = String(body.studentName || body.name || '').trim();
    const studentClass = String(body.studentClass || body.kelas || '').trim();
    let studentNis = String(body.studentNis || body.nis || body.nomorUjian || body.examNumber || '').trim();

    // Jika Nomor Ujian belum diisi, otomatis buatkan Nomor Ujian resmi standar nasional
    if (!studentNis && studentName) {
      studentNis = generateNomorUjian({ studentName, className: studentClass });
    }

    if (!examCode || !studentName || !studentClass) {
      return NextResponse.json(
        { error: 'Kode ujian, nama, dan kelas wajib diisi.' },
        { status: 400 }
      );
    }

    if (studentName.length > 100 || studentClass.length > 50 || studentNis.length > 30 || examCode.length > 12) {
      return NextResponse.json(
        { error: 'Data yang dimasukkan terlalu panjang.' },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();

    // 1. Cari sesi ujian
    const { data: examSession, error: examError } = await supabase
      .from('exam_sessions')
      .select('id, school_id, title, status, google_form_url, security_policy')
      .eq('exam_code', examCode.toUpperCase())
      .single();

    if (examError || !examSession) {
      return NextResponse.json(
        { error: 'Kode ujian tidak ditemukan.' },
        { status: 404 }
      );
    }

    if (examSession.status !== 'active') {
      return NextResponse.json(
        { error: 'Ujian tidak sedang berlangsung.' },
        { status: 403 }
      );
    }

    // 2. Buat anonymous user di Supabase Auth
    const studentEmail = `student_${Date.now()}_${crypto.randomUUID().slice(0, 8)}@cbt.local`;
    const studentPassword = `temp_${crypto.randomUUID()}`;

    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email: studentEmail,
      password: studentPassword,
      email_confirm: true,
      user_metadata: {
        is_student: true,
        student_name: studentName,
        student_class: studentClass,
      },
    });

    if (authError) {
      console.error('Auth error:', authError);
      return NextResponse.json(
        { error: 'Gagal membuat sesi siswa.' },
        { status: 500 }
      );
    }

    // 3. Detect device type dari user agent atau body
    const userAgent = request.headers.get('user-agent') || '';
    let deviceType = ['web', 'android', 'ios'].includes(body.deviceType) ? body.deviceType : 'web';
    if (deviceType === 'web' && !body.deviceType) {
      if (/android/i.test(userAgent)) deviceType = 'android';
      else if (/iPad|iPhone|iPod/.test(userAgent)) deviceType = 'ios';
    }

    // 4. Buat student session
    const { data: studentSession, error: sessionError } = await supabase
      .from('student_sessions')
      .insert({
        exam_session_id: examSession.id,
        student_auth_id: authData.user.id,
        student_name: studentName,
        student_class: studentClass,
        student_nis: studentNis,
        device_type: deviceType,
        device_info: { user_agent: userAgent },
        status: 'active',
      })
      .select('id')
      .single();

    if (sessionError) {
      console.error('Session error:', sessionError);
      // Hapus akun auth siswa yang tidak jadi dipakai agar tidak menumpuk
      await supabase.auth.admin.deleteUser(authData.user.id);
      // Jika siswa sudah terdaftar, coba ambil sesi existing
      if (sessionError.code === '23505') { // unique violation
        return NextResponse.json(
          { error: 'Anda sudah terdaftar di ujian ini.' },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: 'Gagal membuat sesi ujian.' },
        { status: 500 }
      );
    }

    // 4b. Sinkronkan data siswa ke tabel master students (agar langsung tampil di Manajemen Pengguna & Manajemen Kelas)
    try {
      const schoolId = examSession.school_id || DEFAULT_SCHOOL_ID;

      // Cari ID kelas yang cocok
      let matchedClassId = null;
      const { data: matchedClass } = await supabase
        .from('classes')
        .select('id')
        .eq('school_id', schoolId)
        .ilike('name', studentClass)
        .limit(1)
        .maybeSingle();

      if (matchedClass) {
        matchedClassId = matchedClass.id;
      }

      // Cek apakah data siswa sudah ada berdasarkan NIS atau nama
      let existingMasterStudent = null;
      if (studentNis) {
        const { data: foundByNis } = await supabase
          .from('students')
          .select('id')
          .eq('school_id', schoolId)
          .eq('nis', studentNis)
          .limit(1)
          .maybeSingle();
        existingMasterStudent = foundByNis;
      }

      if (!existingMasterStudent) {
        const { data: foundByName } = await supabase
          .from('students')
          .select('id')
          .eq('school_id', schoolId)
          .ilike('full_name', studentName)
          .limit(1)
          .maybeSingle();
        existingMasterStudent = foundByName;
      }

      if (existingMasterStudent) {
        if (matchedClassId) {
          await supabase
            .from('students')
            .update({ class_id: matchedClassId, is_active: true })
            .eq('id', existingMasterStudent.id);
        }
      } else {
        await supabase
          .from('students')
          .insert({
            school_id: schoolId,
            class_id: matchedClassId,
            nis: studentNis,
            full_name: studentName,
            is_active: true,
          });
      }
    } catch (syncErr) {
      console.warn('Sync student master warning:', syncErr);
    }

    // 5. Return session ID, examSessionId dan info untuk client
    return NextResponse.json({
      sessionId: studentSession.id,
      examSessionId: examSession.id,
      examTitle: examSession.title,
      googleFormUrl: examSession.google_form_url,
      securityPolicy: examSession.security_policy,
      authCredentials: {
        email: studentEmail,
        password: studentPassword,
      },
    });
  } catch (err) {
    console.error('Masuk ujian error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan server.' },
      { status: 500 }
    );
  }
}
