import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff } from '@/lib/auth';
import { normalizeIntegration } from '@/lib/googleForm';

// GET: Ambil data pengaturan sekolah & statistik instansi
export async function GET(request) {
  try {
    const auth = await requireStaff(request, { adminOnly: true });
    if (auth.error) return auth.error;
    const { profile } = auth;
    const adminSupabase = createAdminClient();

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
      api_server_url:
        process.env.NEXT_PUBLIC_APP_URL ||
        (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'https://cbt-modellink.vercel.app'),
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
        google_form: normalizeIntegration(school.settings),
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
    const auth = await requireStaff(request, { adminOnly: true });
    if (auth.error) return auth.error;
    const { profile } = auth;
    const adminSupabase = createAdminClient();

    const body = await request.json();
    const { name, code, settings } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ error: 'Nama sekolah tidak boleh kosong.' }, { status: 400 });
    }

    if (!code || !code.trim()) {
      return NextResponse.json({ error: 'Kode sekolah tidak boleh kosong.' }, { status: 400 });
    }


    // google_form dikelola server (secret & daftar form terdaftar) — nilai dari klien diabaikan
    const { data: currentSchool } = await adminSupabase
      .from('schools')
      .select('settings')
      .eq('id', profile.school_id)
      .maybeSingle();

    const nextSettings = { ...(settings || {}) };
    // Bagian yang dikelola endpoint lain selalu diambil dari server, bukan dari klien
    for (const key of ['google_form', 'exam_card']) {
      delete nextSettings[key];
      if (currentSchool?.settings?.[key]) {
        nextSettings[key] = currentSchool.settings[key];
      }
    }

    const { data: updatedSchool, error: updateError } = await adminSupabase
      .from('schools')
      .update({
        name: name.trim(),
        code: code.trim().toUpperCase(),
        settings: nextSettings,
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
