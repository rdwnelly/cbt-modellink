import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { detectDeviceType } from '@/lib/utils';

export async function POST(request) {
  try {
    const { examCode, studentName, studentClass, studentNis } = await request.json();

    if (!examCode || !studentName || !studentClass) {
      return NextResponse.json(
        { error: 'Kode ujian, nama, dan kelas wajib diisi.' },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();

    // 1. Cari sesi ujian
    const { data: examSession, error: examError } = await supabase
      .from('exam_sessions')
      .select('id, title, status, google_form_url, security_policy')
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
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email: `student_${Date.now()}_${Math.random().toString(36).substr(2, 5)}@cbt.local`,
      password: `temp_${Date.now()}_${Math.random().toString(36).substr(2, 10)}`,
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

    // 3. Detect device type dari user agent
    const userAgent = request.headers.get('user-agent') || '';
    let deviceType = 'web';
    if (/android/i.test(userAgent)) deviceType = 'android';
    else if (/iPad|iPhone|iPod/.test(userAgent)) deviceType = 'ios';

    // 4. Buat student session
    const { data: studentSession, error: sessionError } = await supabase
      .from('student_sessions')
      .insert({
        exam_session_id: examSession.id,
        student_auth_id: authData.user.id,
        student_name: studentName.trim(),
        student_class: studentClass.trim(),
        student_nis: studentNis || null,
        device_type: deviceType,
        device_info: { user_agent: userAgent },
        status: 'active',
      })
      .select('id')
      .single();

    if (sessionError) {
      console.error('Session error:', sessionError);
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

    // 5. Return session ID dan info untuk client
    return NextResponse.json({
      sessionId: studentSession.id,
      examTitle: examSession.title,
      googleFormUrl: examSession.google_form_url,
      securityPolicy: examSession.security_policy,
    });
  } catch (err) {
    console.error('Masuk ujian error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan server.' },
      { status: 500 }
    );
  }
}
