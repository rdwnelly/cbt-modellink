import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { generateCode } from '@/lib/utils';

// GET: Daftar sesi ujian untuk seluruh guru & admin di sekolah yang sama
export async function GET(request) {
  try {
    const admin = createAdminClient();
    let user = null;

    // Cek Authorization Bearer token (API / mobile / scripts)
    const authHeader = request.headers.get('Authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.replace('Bearer ', '').trim();
      const { data: userData } = await admin.auth.getUser(token);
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

    // Dapatkan school_id dari profil user
    const { data: profile } = await admin
      .from('profiles')
      .select('school_id, role, full_name')
      .eq('id', user.id)
      .single();

    const schoolId = profile?.school_id || 'a0000000-0000-0000-0000-000000000001';

    // Samakan & sinkronkan semua sesi ujian di sekolah yang sama
    const { data: sessions, error } = await admin
      .from('exam_sessions')
      .select(`
        *,
        teacher:profiles(full_name, email),
        student_sessions (
          id,
          student_name,
          student_class,
          student_nis,
          status,
          violation_count,
          joined_at
        )
      `)
      .eq('school_id', schoolId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Get sessions error:', error);
      return NextResponse.json({ error: 'Gagal mengambil data sesi.' }, { status: 500 });
    }

    return NextResponse.json({ sessions: sessions || [] });
  } catch (err) {
    console.error('Sessions error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}

// POST: Buat sesi ujian baru
export async function POST(request) {
  try {
    const admin = createAdminClient();
    let user = null;

    const authHeader = request.headers.get('Authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.replace('Bearer ', '').trim();
      const { data: userData } = await admin.auth.getUser(token);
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

    // Ambil school_id dari profile
    const { data: profile } = await admin
      .from('profiles')
      .select('school_id')
      .eq('id', user.id)
      .single();

    const schoolId = profile?.school_id || 'a0000000-0000-0000-0000-000000000001';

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
    const { data: session, error } = await admin
      .from('exam_sessions')
      .insert({
        school_id: schoolId,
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
      .select(`
        *,
        teacher:profiles(full_name, email),
        student_sessions (
          id,
          student_name,
          student_class,
          student_nis,
          status,
          violation_count,
          joined_at
        )
      `)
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

// DELETE: Hapus sesi ujian massal
export async function DELETE(request) {
  try {
    const admin = createAdminClient();
    let user = null;

    const authHeader = request.headers.get('Authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.replace('Bearer ', '').trim();
      const { data: userData } = await admin.auth.getUser(token);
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

    const { data: profile } = await admin
      .from('profiles')
      .select('school_id, role')
      .eq('id', user.id)
      .single();

    const schoolId = profile?.school_id || 'a0000000-0000-0000-0000-000000000001';

    const body = await request.json();
    const { sessionIds } = body;

    if (!Array.isArray(sessionIds) || sessionIds.length === 0) {
      return NextResponse.json({ error: 'Daftar ID sesi ujian wajib diisi.' }, { status: 400 });
    }

    const { error } = await admin
      .from('exam_sessions')
      .delete()
      .in('id', sessionIds)
      .eq('school_id', schoolId);

    if (error) {
      console.error('Bulk delete sessions error:', error);
      return NextResponse.json({ error: 'Gagal menghapus sesi ujian terpilih.' }, { status: 500 });
    }

    return NextResponse.json({ success: true, count: sessionIds.length });
  } catch (err) {
    console.error('Delete sessions error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
