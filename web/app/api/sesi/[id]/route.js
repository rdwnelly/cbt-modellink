import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { generateCode } from '@/lib/utils';

async function getAuthUser(request) {
  const admin = createAdminClient();
  const authHeader = request.headers.get('Authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.replace('Bearer ', '').trim();
    const { data: userData } = await admin.auth.getUser(token);
    if (userData?.user) return userData.user;
  }

  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  return userData?.user || null;
}

// GET: Detail sesi ujian untuk guru / admin di sekolah yang sama
export async function GET(request, { params }) {
  try {
    const { id } = await params;
    const user = await getAuthUser(request);

    if (!user) {
      return NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 });
    }

    const admin = createAdminClient();
    const { data: profile } = await admin
      .from('profiles')
      .select('school_id, role')
      .eq('id', user.id)
      .single();

    const schoolId = profile?.school_id || 'a0000000-0000-0000-0000-000000000001';

    const { data: session, error } = await admin
      .from('exam_sessions')
      .select(`
        *,
        teacher:profiles(full_name, email),
        student_sessions (
          id, student_name, student_class, student_nis,
          device_type, device_info, status, violation_count,
          joined_at, completed_at, last_seen_at
        ),
        violations (
          id, student_session_id, type, description,
          device_type, timestamp, created_at
        ),
        reset_logs (
          id, student_session_id, teacher_id, reason,
          previous_status, previous_violation_count, created_at,
          teacher:profiles(full_name)
        )
      `)
      .eq('id', id)
      .eq('school_id', schoolId)
      .single();

    if (error || !session) {
      return NextResponse.json({ error: 'Sesi tidak ditemukan.' }, { status: 404 });
    }

    return NextResponse.json({ session });
  } catch (err) {
    console.error('Get session error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}

// PUT: Update sesi ujian (termasuk start/pause/end) oleh guru / admin di sekolah yang sama
export async function PUT(request, { params }) {
  try {
    const { id } = await params;
    const user = await getAuthUser(request);

    if (!user) {
      return NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 });
    }

    const admin = createAdminClient();
    const { data: profile } = await admin
      .from('profiles')
      .select('school_id, role')
      .eq('id', user.id)
      .single();

    const schoolId = profile?.school_id || 'a0000000-0000-0000-0000-000000000001';

    const body = await request.json();
    const updateData = {};

    // Update status
    if (body.status) {
      const validTransitions = {
        draft: ['active'],
        active: ['paused', 'ended'],
        paused: ['active', 'ended'],
      };

      // Ambil status saat ini
      const { data: current } = await admin
        .from('exam_sessions')
        .select('status')
        .eq('id', id)
        .eq('school_id', schoolId)
        .single();

      if (!current) {
        return NextResponse.json({ error: 'Sesi tidak ditemukan.' }, { status: 404 });
      }

      if (!validTransitions[current.status]?.includes(body.status)) {
        return NextResponse.json(
          { error: `Tidak dapat mengubah status dari "${current.status}" ke "${body.status}".` },
          { status: 400 }
        );
      }

      updateData.status = body.status;

      if (body.status === 'active' && current.status === 'draft') {
        updateData.start_time = new Date().toISOString();
      }
    }

    // Update field lainnya
    if (body.title) updateData.title = body.title.trim();
    if (body.googleFormUrl) updateData.google_form_url = body.googleFormUrl.trim();
    if (body.durationMinutes) updateData.duration_minutes = parseInt(body.durationMinutes, 10);
    if (body.securityPolicy) updateData.security_policy = body.securityPolicy;
    if (body.classIds) updateData.class_ids = body.classIds;
    if (body.regenerateCode) updateData.exam_code = generateCode(6);

    const { data: session, error } = await admin
      .from('exam_sessions')
      .update(updateData)
      .eq('id', id)
      .eq('school_id', schoolId)
      .select(`
        *,
        teacher:profiles(full_name, email),
        student_sessions(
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
      console.error('Update session error:', error);
      return NextResponse.json({ error: 'Gagal memperbarui sesi.' }, { status: 500 });
    }

    return NextResponse.json({ session });
  } catch (err) {
    console.error('Update session error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}

// DELETE: Hapus sesi ujian oleh guru / admin di sekolah yang sama
export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    const user = await getAuthUser(request);

    if (!user) {
      return NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 });
    }

    const admin = createAdminClient();
    const { data: profile } = await admin
      .from('profiles')
      .select('school_id, role')
      .eq('id', user.id)
      .single();

    const schoolId = profile?.school_id || 'a0000000-0000-0000-0000-000000000001';

    const { error } = await admin
      .from('exam_sessions')
      .delete()
      .eq('id', id)
      .eq('school_id', schoolId);

    if (error) {
      console.error('Delete session error:', error);
      return NextResponse.json({ error: 'Gagal menghapus sesi.' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Delete session error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
