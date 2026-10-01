import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

// GET: Ambil data lengkap untuk pencetakan Kartu Peserta Ujian
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const classId = searchParams.get('classId');
    const sessionId = searchParams.get('sessionId');

    const adminSupabase = createAdminClient();

    // 1. Dapatkan user session jika ada
    let schoolId = null;
    let userRole = 'guru';

    try {
      const supabase = await createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: profile } = await adminSupabase
          .from('profiles')
          .select('school_id, role, full_name')
          .eq('id', user.id)
          .single();
        if (profile?.school_id) {
          schoolId = profile.school_id;
          userRole = profile.role;
        }
      }
    } catch (e) {
      // Fallback
    }

    // Jika schoolId belum ada (misal session cookie lokal), ambil sekolah pertama
    if (!schoolId) {
      const { data: defaultSchool } = await adminSupabase
        .from('schools')
        .select('id')
        .limit(1)
        .single();
      schoolId = defaultSchool?.id || 'a0000000-0000-0000-0000-000000000001';
    }

    // 2. Ambil data sekolah & settings
    const { data: school } = await adminSupabase
      .from('schools')
      .select('*')
      .eq('id', schoolId)
      .single();

    // 3. Ambil daftar kelas di sekolah
    const { data: classes = [] } = await adminSupabase
      .from('classes')
      .select('id, name, grade, academic_year')
      .eq('school_id', schoolId)
      .order('name');

    // 4. Ambil daftar sesi ujian di sekolah
    const { data: sessions = [] } = await adminSupabase
      .from('exam_sessions')
      .select('id, title, exam_code, class_ids, start_time')
      .eq('school_id', schoolId)
      .order('created_at', { ascending: false });

    // 5. Ambil data siswa
    let studentQuery = adminSupabase
      .from('students')
      .select('id, nis, full_name, class_id, is_active')
      .eq('school_id', schoolId)
      .order('full_name');

    if (classId && classId !== 'all') {
      studentQuery = studentQuery.eq('class_id', classId);
    }

    let { data: rawStudents = [] } = await studentQuery;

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

    // Tentukan default presets
    const schoolSettings = school?.settings || {};
    const defaultCity = schoolSettings.city || schoolSettings.address?.split(',')[1]?.trim() || 'Bandar Setia';

    return NextResponse.json({
      school: {
        id: school?.id,
        name: school?.name || 'MTs AMIN DARUSSALAM',
        code: school?.code,
        settings: schoolSettings,
      },
      classes,
      sessions,
      students,
      activeSession,
      defaults: {
        schoolName: school?.name || 'MTs AMIN DARUSSALAM',
        cardTitle: 'KARTU PESERTA UJIAN',
        academicYear: schoolSettings.academic_year
          ? `TAHUN PELAJARAN ${schoolSettings.academic_year}`
          : 'TAHUN PELAJARAN 2014/2015',
        examType: activeSession?.title
          ? activeSession.title.toUpperCase()
          : 'UJIAN SEMESTER GANJIL',
        roomName: 'Ruang 01',
        noticeText: 'NB : KARTU UJIAN\nWAJIB DIBAWA\nSELAMA UJIAN\nBERLANGSUNG!!!',
        signerRole: schoolSettings.level === 'SMP/MTs' || school?.name?.toLowerCase().includes('mts')
          ? 'Kepala Madrasah'
          : 'Kepala Sekolah',
        signerCityDate: `${defaultCity}, ${todayFormatted}`,
        signerName: schoolSettings.principal_name || 'Jalaluddin, S.H., M.Si.',
      },
    });
  } catch (error) {
    console.error('Error generating kartu ujian data:', error);
    return NextResponse.json(
      { error: 'Gagal memuat data kartu peserta ujian: ' + error.message },
      { status: 500 }
    );
  }
}
