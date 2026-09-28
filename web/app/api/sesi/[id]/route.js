import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// GET: Detail sesi ujian
export async function GET(request, { params }) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 });
    }

    const { data: session, error } = await supabase
      .from('exam_sessions')
      .select(`
        *,
        student_sessions (
          id, student_name, student_class, student_nis,
          device_type, status, violation_count,
          joined_at, completed_at, last_seen_at
        )
      `)
      .eq('id', id)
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

// PUT: Update sesi ujian (termasuk start/pause/end)
export async function PUT(request, { params }) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 });
    }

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
      const { data: current } = await supabase
        .from('exam_sessions')
        .select('status')
        .eq('id', id)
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
    if (body.title) updateData.title = body.title;
    if (body.googleFormUrl) updateData.google_form_url = body.googleFormUrl;
    if (body.durationMinutes) updateData.duration_minutes = body.durationMinutes;
    if (body.securityPolicy) updateData.security_policy = body.securityPolicy;
    if (body.classIds) updateData.class_ids = body.classIds;

    const { data: session, error } = await supabase
      .from('exam_sessions')
      .update(updateData)
      .eq('id', id)
      .eq('teacher_id', user.id)
      .select()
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

// DELETE: Hapus sesi ujian
export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 });
    }

    const { error } = await supabase
      .from('exam_sessions')
      .delete()
      .eq('id', id)
      .eq('teacher_id', user.id);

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
