import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff } from '@/lib/auth';
import { readExamCardSettings, MAX_ROOM_LENGTH, MAX_EXAM_NUMBER_LENGTH } from '@/lib/examCard';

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

    // Desain kartu & ruang manual yang tersimpan di server (lihat /api/kartu-ujian/pengaturan)
    const examCard = readExamCardSettings(schoolSettings);

    return NextResponse.json({
      savedConfig: examCard.config,
      rooms: examCard.rooms,
      logos: examCard.logos,
      configUpdatedAt: examCard.updated_at,
      school: {
        id: school?.id,
        name: school?.name || 'SMK MODELLINK KABUPATEN SORONG',
        code: school?.code,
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

// POST: Simpan nomor ujian (kolom nis) dan/atau ruang ujian per siswa.
// Body: { updates: [{ id, examNumber?, room? }] }
//  - examNumber: string → disimpan; '' → dikosongkan; tidak dikirim → tidak diubah
//  - room      : string → disimpan sebagai ruang manual; '' → kembali ke ruang otomatis
// Batas jumlah siswa per permintaan agar satu klik tidak memicu ribuan query
const MAX_EXAM_NUMBER_UPDATES = 1000;

export async function POST(request) {
  try {
    const auth = await requireStaff(request);
    if (auth.error) return auth.error;
    const { schoolId } = auth;
    const adminSupabase = createAdminClient();

    const body = await request.json();
    const { updates } = body || {};

    if (!Array.isArray(updates) || updates.length === 0) {
      return NextResponse.json({ error: 'Tidak ada data siswa untuk diperbarui.' }, { status: 400 });
    }
    if (updates.length > MAX_EXAM_NUMBER_UPDATES) {
      return NextResponse.json(
        { error: `Maksimal ${MAX_EXAM_NUMBER_UPDATES} siswa per penyimpanan.` },
        { status: 400 }
      );
    }

    const valid = updates
      .filter((item) => item && typeof item.id === 'string')
      .map((item) => ({
        id: item.id,
        examNumber:
          item.examNumber === undefined || item.examNumber === null
            ? undefined
            : String(item.examNumber).trim().slice(0, MAX_EXAM_NUMBER_LENGTH),
        room:
          item.room === undefined || item.room === null
            ? undefined
            : String(item.room).trim().slice(0, MAX_ROOM_LENGTH),
      }))
      .filter((item) => item.examNumber !== undefined || item.room !== undefined);

    if (valid.length === 0) {
      return NextResponse.json({ error: 'Data nomor ujian / ruang tidak valid.' }, { status: 400 });
    }

    // Hanya siswa milik sekolah pengguna yang boleh diubah
    const { data: owned, error: ownedError } = await adminSupabase
      .from('students')
      .select('id')
      .eq('school_id', schoolId)
      .in('id', valid.map((v) => v.id));
    if (ownedError) throw ownedError;
    const ownedIds = new Set((owned || []).map((s) => s.id));
    const mine = valid.filter((v) => ownedIds.has(v.id));
    if (mine.length === 0) {
      return NextResponse.json({ error: 'Siswa tidak ditemukan di sekolah Anda.' }, { status: 404 });
    }

    // 1) Nomor ujian → kolom nis
    const numberUpdates = mine.filter((v) => v.examNumber !== undefined);
    const results = await Promise.all(
      numberUpdates.map((item) =>
        adminSupabase
          .from('students')
          .update({ nis: item.examNumber || null })
          .eq('id', item.id)
          .eq('school_id', schoolId)
      )
    );
    const failedNumbers = results.filter((r) => r.error).length;

    // 2) Ruang manual → schools.settings.exam_card.rooms
    const roomUpdates = mine.filter((v) => v.room !== undefined);
    let roomsSaved = 0;
    if (roomUpdates.length > 0) {
      const { data: school, error: schoolError } = await adminSupabase
        .from('schools')
        .select('settings')
        .eq('id', schoolId)
        .single();
      if (schoolError) throw schoolError;

      const settings = school?.settings || {};
      const examCard = { ...(settings.exam_card || {}) };
      const rooms = { ...(examCard.rooms || {}) };
      for (const item of roomUpdates) {
        if (item.room) rooms[item.id] = item.room;
        else delete rooms[item.id];
      }
      examCard.rooms = rooms;

      const { error: saveError } = await adminSupabase
        .from('schools')
        .update({ settings: { ...settings, exam_card: examCard } })
        .eq('id', schoolId);
      if (saveError) throw saveError;
      roomsSaved = roomUpdates.length;
    }

    const numbersSaved = numberUpdates.length - failedNumbers;
    if (numbersSaved === 0 && roomsSaved === 0) {
      return NextResponse.json({ error: 'Gagal menyimpan nomor ujian / ruang.' }, { status: 500 });
    }

    const parts = [];
    if (numberUpdates.length) parts.push(`${numbersSaved} nomor ujian`);
    if (roomsSaved) parts.push(`${roomsSaved} ruang`);
    return NextResponse.json({
      success: true,
      saved: numbersSaved,
      roomsSaved,
      failed: failedNumbers + (valid.length - mine.length),
      message: `${parts.join(' dan ')} berhasil disimpan.`,
    });
  } catch (error) {
    console.error('Error saving exam numbers/rooms:', error);
    return NextResponse.json({ error: 'Gagal menyimpan nomor ujian / ruang.' }, { status: 500 });
  }
}
