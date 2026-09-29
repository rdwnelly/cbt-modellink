import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

// GET: Ambil data pengaturan sekolah & statistik instansi
export async function GET(request) {
  try {
    let user = null;
    const authHeader = request?.headers?.get('authorization');
    const adminSupabase = createAdminClient();

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      const { data: userData } = await adminSupabase.auth.getUser(token);
      user = userData?.user;
    }

    if (!user) {
      const supabase = await createClient();
      const { data: userData } = await supabase.auth.getUser();
      user = userData?.user;
    }

    if (!user) {
      return NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 });
    }

    // Ambil profile & verifikasi peran admin
    const { data: profile } = await adminSupabase
      .from('profiles')
      .select('school_id, role, full_name, email')
      .eq('id', user.id)
      .single();

    if (!profile) {
      return NextResponse.json({ error: 'Profil tidak ditemukan.' }, { status: 404 });
    }

    if (profile.role !== 'admin') {
      return NextResponse.json({ error: 'Hanya administrator yang memiliki akses ke pengaturan.' }, { status: 403 });
    }

    // 1. Ambil data sekolah
    const { data: school, error: schoolError } = await adminSupabase
      .from('schools')
      .select('*')
      .eq('id', profile.school_id)
      .single();

    if (schoolError || !school) {
      return NextResponse.json({ error: 'Data sekolah tidak ditemukan.' }, { status: 404 });
    }

    // 2. Ambil agregat statistik untuk overview
    const [
      { count: classCount },
      { count: studentCount },
      { count: sessionCount },
      { count: teacherCount }
    ] = await Promise.all([
      adminSupabase.from('classes').select('*', { count: 'exact', head: true }).eq('school_id', profile.school_id),
      adminSupabase.from('students').select('*', { count: 'exact', head: true }).eq('school_id', profile.school_id),
      adminSupabase.from('exam_sessions').select('*', { count: 'exact', head: true }).eq('school_id', profile.school_id),
      adminSupabase.from('profiles').select('*', { count: 'exact', head: true }).eq('school_id', profile.school_id).eq('role', 'guru'),
    ]);

    // Berikan nilai default yang lengkap jika settings masih kosong
    const defaultSettings = {
      academic_year: '2026/2027',
      semester: 'Ganjil',
      level: 'SMA/MA',
      principal_name: 'Drs. H. Mulyadi, M.Pd.',
      address: 'Jl. Pendidikan No. 1, Jakarta Pusat',
      phone: '(021) 555-0199',
      email: 'info@cbt-eschool.sch.id',
      website: 'https://cbt-eschool.sch.id',
      default_security_policy: {
        max_violations: 5,
        allow_copy_paste: false,
        auto_lock_on_limit: true,
        late_entry_allowed: false,
        sound_alert: true,
        strict_fullscreen: true,
      },
      api_server_url: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
      heartbeat_interval_sec: 10,
      auto_archive_days: 30,
    };

    const mergedSchool = {
      ...school,
      settings: {
        ...defaultSettings,
        ...(school.settings || {}),
        default_security_policy: {
          ...defaultSettings.default_security_policy,
          ...((school.settings && school.settings.default_security_policy) || {}),
        },
      },
    };

    return NextResponse.json({
      school: mergedSchool,
      stats: {
        classes: classCount || 0,
        students: studentCount || 0,
        sessions: sessionCount || 0,
        teachers: teacherCount || 0,
      },
    });
  } catch (err) {
    console.error('Get pengaturan error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server saat memuat pengaturan.' }, { status: 500 });
  }
}

// PUT: Simpan & perbarui pengaturan sekolah
export async function PUT(request) {
  try {
    let user = null;
    const authHeader = request?.headers?.get('authorization');
    const adminSupabase = createAdminClient();

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      const { data: userData } = await adminSupabase.auth.getUser(token);
      user = userData?.user;
    }

    if (!user) {
      const supabase = await createClient();
      const { data: userData } = await supabase.auth.getUser();
      user = userData?.user;
    }

    if (!user) {
      return NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 });
    }

    const { data: profile } = await adminSupabase
      .from('profiles')
      .select('school_id, role')
      .eq('id', user.id)
      .single();

    if (!profile || profile.role !== 'admin') {
      return NextResponse.json({ error: 'Akses ditolak. Peran administrator diperlukan.' }, { status: 403 });
    }

    const body = await request.json();
    const { name, code, settings } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ error: 'Nama sekolah tidak boleh kosong.' }, { status: 400 });
    }

    if (!code || !code.trim()) {
      return NextResponse.json({ error: 'Kode sekolah tidak boleh kosong.' }, { status: 400 });
    }


    const { data: updatedSchool, error: updateError } = await adminSupabase
      .from('schools')
      .update({
        name: name.trim(),
        code: code.trim().toUpperCase(),
        settings: settings || {},
        updated_at: new Date().toISOString(),
      })
      .eq('id', profile.school_id)
      .select()
      .single();

    if (updateError) {
      console.error('Update school error:', updateError);
      return NextResponse.json({ error: 'Gagal memperbarui data sekolah: ' + updateError.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: 'Pengaturan sekolah & sistem berhasil disimpan!',
      school: updatedSchool,
    });
  } catch (err) {
    console.error('PUT pengaturan error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server saat menyimpan pengaturan.' }, { status: 500 });
  }
}
