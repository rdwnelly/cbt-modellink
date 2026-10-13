import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff } from '@/lib/auth';

// GET: Ambil data lengkap untuk pencetakan Kartu Peserta Ujian
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const classId = searchParams.get('classId');
    const sessionId = searchParams.get('sessionId');

    // 1. Hanya guru / admin yang boleh mengakses data siswa untuk kartu ujian
    const auth = await requireStaff(request);
    if (auth.error) return auth.error;
    const { schoolId } = auth;
    const adminSupabase = createAdminClient();

    // 2. Ambil data sekolah & settings
    const { data: school } = await adminSupabase
      .from('schools')
      .select('*')
      .eq('id', schoolId)
      .single();

    // 3. Ambil daftar kelas di sekolah
    const { data: classesData } = await adminSupabase
      .from('classes')
      .select('id, name, grade, academic_year')
      .eq('school_id', schoolId)
      .order('name');

    // 4. Ambil daftar sesi ujian di sekolah
    const { data: sessionsData } = await adminSupabase
      .from('exam_sessions')
      .select('id, title, exam_code, class_ids, start_time')
      .eq('school_id', schoolId)
      .order('created_at', { ascending: false });

    const classes = classesData || [];
    const sessions = sessionsData || [];

    // 5. Ambil data siswa
    let studentQuery = adminSupabase
      .from('students')
      .select('id, nis, full_name, class_id, is_active')
      .eq('school_id', schoolId)
      .order('full_name');

    if (classId && classId !== 'all') {
      studentQuery = studentQuery.eq('class_id', classId);
    }

    const { data: studentsData } = await studentQuery;
    let rawStudents = studentsData || [];

    // Jika filter berdasarkan sessionId dipilih dan ada batasan class_ids
    let activeSession = null;
    if (sessionId && sessionId !== 'all') {
      activeSession = sessions.find((s) => s.id === sessionId);
      if (activeSession && Array.isArray(activeSession.class_ids) && activeSession.class_ids.length > 0) {
        rawStudents = rawStudents.filter((s) =>
          activeSession.class_ids.includes(s.class_id)
        );
      }
    }

    // Peta nama kelas
    const classMap = new Map();
    classes.forEach((c) => classMap.set(c.id, c.name));

    // Petakan siswa dengan informasi kelas & nomor ujian
    const students = rawStudents.map((s, index) => {
      const className = classMap.get(s.class_id) || 'Umum';
      // Generate nomor ujian default jika NIS belum ada
      const orderNum = String(index + 1).padStart(3, '0');
      const examNumber = s.nis ? String(s.nis) : `09-001-${orderNum}-4`;

      return {
        id: s.id,
        nis: s.nis || '',
        full_name: s.full_name,
        class_id: s.class_id,
        class_name: className,
        exam_number: examNumber,
      };
    });

    // Tanggal hari ini dalam format Bahasa Indonesia (misal: "1 Okt 2026")
    const now = new Date();
    const monthsId = [
      'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
      'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
    ];
    const todayFormatted = `${now.getDate()} ${monthsId[now.getMonth()]} ${now.getFullYear()}`;

    // Tentukan default presets berbasis data sekolah aktual
    const schoolSettings = school?.settings || {};
    let defaultCity = schoolSettings.city;
    if (!defaultCity && schoolSettings.address) {
      const parts = schoolSettings.address.split(',');
      if (parts.length >= 2) {
        defaultCity = parts[1].trim();
      }
    }
    if (!defaultCity) {
      defaultCity = 'Kabupaten Sorong';
    }

    const isMadrasah =
      schoolSettings.level === 'SMP/MTs' ||
      school?.name?.toLowerCase().includes('mts') ||
      school?.name?.toLowerCase().includes('madrasah');

    const signerRole = isMadrasah ? 'Kepala Madrasah' : 'Kepala Sekolah';
    const signerName = (schoolSettings.principal_name || 'Maskuri').trim().replace(/,+$/, '');

    return NextResponse.json({
      school: {
        id: school?.id,
        name: school?.name || 'SMK MODELLINK KABUPATEN SORONG',
        code: school?.code,
        settings: schoolSettings,
      },
      classes,
      sessions,
      students,
      activeSession,
      defaults: {
        schoolName: school?.name || 'SMK MODELLINK KABUPATEN SORONG',
        cardTitle: 'KARTU PESERTA UJIAN',
        academicYear: schoolSettings.academic_year
          ? `TAHUN PELAJARAN ${schoolSettings.academic_year}`
          : 'TAHUN PELAJARAN 2026/2027',
        examType: activeSession?.title
          ? activeSession.title.toUpperCase()
          : (schoolSettings.semester ? `UJIAN SEMESTER ${schoolSettings.semester.toUpperCase()}` : 'UJIAN SEMESTER GANJIL'),
        roomName: 'Ruang 01',
        noticeText: 'NB : KARTU UJIAN\nWAJIB DIBAWA\nSELAMA UJIAN\nBERLANGSUNG!!!',
        signerRole,
        signerCityDate: `${defaultCity}, ${todayFormatted}`,
        signerName,
        signatureMode: 'blue_ink',
        leftLogoType: 'tutwuri',
        rightLogoType: isMadrasah ? 'madrasah' : 'tutwuri',
        showQrCode: false,
      },
    });
  } catch (error) {
    console.error('Error generating kartu ujian data:', error);
    return NextResponse.json(
      { error: 'Gagal memuat data kartu peserta ujian.' },
      { status: 500 }
    );
  }
}

// POST: Simpan nomor ujian massal yang di-generate otomatis ke database siswa
export async function POST(request) {
  try {
    const auth = await requireStaff(request);
    if (auth.error) return auth.error;
    const { schoolId } = auth;
    const adminSupabase = createAdminClient();

    const body = await request.json();
    const { updates } = body; // array of { id, examNumber }

    if (!Array.isArray(updates) || updates.length === 0) {
      return NextResponse.json({ error: 'Tidak ada data siswa untuk diperbarui.' }, { status: 400 });
    }

    // Update nomor ujian (nis) setiap siswa terpilih
    const updatePromises = updates.map((item) => {
      if (item.id && item.examNumber) {
        return adminSupabase
          .from('students')
          .update({ nis: item.examNumber })
          .eq('id', item.id)
          .eq('school_id', schoolId);
      }
      return Promise.resolve();
    });

    await Promise.all(updatePromises);

    return NextResponse.json({
      success: true,
      message: `${updates.length} nomor peserta ujian berhasil di-generate dan disimpan ke data siswa.`,
    });
  } catch (error) {
    console.error('Error saving generated exam numbers:', error);
    return NextResponse.json(
      { error: 'Gagal menyimpan nomor ujian otomatis.' },
      { status: 500 }
    );
  }
}

