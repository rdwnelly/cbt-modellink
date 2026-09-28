import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

// POST: Reset sesi siswa
export async function POST(request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 });
    }

    const { studentSessionId, reason } = await request.json();

    if (!studentSessionId) {
      return NextResponse.json(
        { error: 'ID sesi siswa wajib diisi.' },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    // Ambil data student session sebelum reset
    const { data: studentSession, error: fetchError } = await admin
      .from('student_sessions')
      .select('*, exam_sessions!inner(teacher_id)')
      .eq('id', studentSessionId)
      .single();

    if (fetchError || !studentSession) {
      return NextResponse.json({ error: 'Sesi siswa tidak ditemukan.' }, { status: 404 });
    }

    // Pastikan guru adalah pemilik sesi ujian
    if (studentSession.exam_sessions.teacher_id !== user.id) {
      return NextResponse.json({ error: 'Anda tidak memiliki akses.' }, { status: 403 });
    }

    // Simpan log reset (jejak audit tetap tersimpan)
    await admin
      .from('reset_logs')
      .insert({
        student_session_id: studentSessionId,
        exam_session_id: studentSession.exam_session_id,
        teacher_id: user.id,
        reason: reason || 'Reset dari dashboard',
        previous_status: studentSession.status,
        previous_violation_count: studentSession.violation_count,
      });

    // Reset status siswa (violation_count TIDAK di-reset, riwayat tetap tersimpan)
    const { data: updated, error: updateError } = await admin
      .from('student_sessions')
      .update({
        status: 'active',
        last_seen_at: new Date().toISOString(),
      })
      .eq('id', studentSessionId)
      .select()
      .single();

    if (updateError) {
      console.error('Reset error:', updateError);
      return NextResponse.json({ error: 'Gagal mereset sesi siswa.' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      studentSession: updated,
      message: `Sesi ${studentSession.student_name} berhasil direset.`,
    });
  } catch (err) {
    console.error('Reset error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
