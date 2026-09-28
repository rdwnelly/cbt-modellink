import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { generateCode } from '@/lib/utils';

// GET: Daftar sesi ujian untuk guru
export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 });
    }

    const { data: sessions, error } = await supabase
      .from('exam_sessions')
      .select(`
        *,
        student_sessions(count)
      `)
      .eq('teacher_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Get sessions error:', error);
      return NextResponse.json({ error: 'Gagal mengambil data sesi.' }, { status: 500 });
    }

    return NextResponse.json({ sessions });
  } catch (err) {
    console.error('Sessions error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}

// POST: Buat sesi ujian baru
export async function POST(request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 });
    }

    // Ambil school_id dari profile
    const { data: profile } = await supabase
      .from('profiles')
      .select('school_id')
      .eq('id', user.id)
      .single();

    if (!profile) {
      return NextResponse.json({ error: 'Profil tidak ditemukan.' }, { status: 404 });
    }

    const body = await request.json();
    const {
      title,
      googleFormUrl,
      classIds,
      durationMinutes,
      securityPolicy,
    } = body;

    if (!title || !googleFormUrl) {
      return NextResponse.json(
        { error: 'Judul ujian dan URL Google Form wajib diisi.' },
        { status: 400 }
      );
    }

    // Generate kode ujian unik
    const admin = createAdminClient();
    let examCode = generateCode(6);

    // Pastikan kode unik
    const { data: existing } = await admin
      .from('exam_sessions')
      .select('id')
      .eq('exam_code', examCode)
      .single();

    if (existing) {
      examCode = generateCode(6);
    }

    // Buat sesi ujian
    const { data: session, error } = await supabase
      .from('exam_sessions')
      .insert({
        school_id: profile.school_id,
        teacher_id: user.id,
        title: title.trim(),
        google_form_url: googleFormUrl.trim(),
        exam_code: examCode,
        class_ids: classIds || [],
        duration_minutes: durationMinutes || 60,
        security_policy: securityPolicy || {
          max_violations: 5,
          allow_copy_paste: false,
          auto_lock_on_limit: true,
          late_entry_allowed: false,
        },
        status: 'draft',
      })
      .select()
      .single();

    if (error) {
      console.error('Create session error:', error);
      return NextResponse.json({ error: 'Gagal membuat sesi ujian.' }, { status: 500 });
    }

    return NextResponse.json({ session }, { status: 201 });
  } catch (err) {
    console.error('Create session error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
