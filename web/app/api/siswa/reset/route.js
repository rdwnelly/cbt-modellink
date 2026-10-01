import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

// POST: Reset / Buka Kunci / Selesaikan Sesi Siswa (Single & Bulk Actions)
export async function POST(request) {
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

    const body = await request.json();
    const {
      studentSessionId,
      studentSessionIds,
      reason = 'Aksi dari Live Dashboard Guru',
      action = 'unlock', // 'unlock' | 'complete' | 'lock'
    } = body;

    // Normalisasi array ID
    const targetIds = Array.isArray(studentSessionIds) && studentSessionIds.length > 0
      ? studentSessionIds
      : studentSessionId
      ? [studentSessionId]
      : [];

    if (targetIds.length === 0) {
      return NextResponse.json(
        { error: 'ID sesi siswa wajib diisi.' },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    // Dapatkan data profil user (role & school_id)
    const { data: profile } = await admin
      .from('profiles')
      .select('school_id, role')
      .eq('id', user.id)
      .single();

    const userSchoolId = profile?.school_id || 'a0000000-0000-0000-0000-000000000001';
    const isAdmin = profile?.role === 'admin';

    // Ambil data student sessions untuk verifikasi akses pengawas
    const { data: sessions, error: fetchError } = await admin
      .from('student_sessions')
      .select('id, student_name, status, violation_count, exam_session_id, exam_sessions!inner(teacher_id, school_id)')
      .in('id', targetIds);

    if (fetchError || !sessions || sessions.length === 0) {
      return NextResponse.json({ error: 'Sesi siswa tidak ditemukan.' }, { status: 404 });
    }

    // Izinkan jika user adalah admin, guru pembuat sesi, atau guru di sekolah yang sama
    const unauthorized = sessions.some(s => {
      if (isAdmin) return false;
      if (s.exam_sessions?.teacher_id === user.id) return false;
      const sSchool = s.exam_sessions?.school_id || 'a0000000-0000-0000-0000-000000000001';
      if (sSchool === userSchoolId) return false;
      return true;
    });

    if (unauthorized) {
      return NextResponse.json({ error: 'Anda tidak memiliki hak akses ke sesi ini.' }, { status: 403 });
    }

    // Tentukan target status berdasarkan aksi
    let newStatus = 'active';
    let actionLabel = 'dibuka kuncinya';
    if (action === 'complete') {
      newStatus = 'completed';
      actionLabel = 'diselesaikan';
    } else if (action === 'lock') {
      newStatus = 'locked';
      actionLabel = 'dikunci manual';
    }

    // Simpan log audit ke reset_logs
    const logEntries = sessions.map(s => ({
      student_session_id: s.id,
      exam_session_id: s.exam_session_id,
      teacher_id: user.id,
      reason: `${action.toUpperCase()}: ${reason}`,
      previous_status: s.status,
      previous_violation_count: s.violation_count,
    }));

    if (logEntries.length > 0) {
      await admin.from('reset_logs').insert(logEntries);
    }

    // Update status seluruh siswa yang dipilih
    const updatePayload = {
      status: newStatus,
      last_seen_at: new Date().toISOString(),
    };
    if (action === 'complete') {
      updatePayload.completed_at = new Date().toISOString();
    }
    if (action === 'unlock') {
      updatePayload.violation_count = 0;
    }

    const { data: updated, error: updateError } = await admin
      .from('student_sessions')
      .update(updatePayload)
      .in('id', targetIds)
      .select();

    if (updateError) {
      console.error('Bulk update error:', updateError);
      return NextResponse.json({ error: 'Gagal memperbarui status siswa.' }, { status: 500 });
    }

    const message = targetIds.length === 1
      ? `Sesi ${sessions[0].student_name} berhasil ${actionLabel}.`
      : `${targetIds.length} siswa berhasil ${actionLabel} sekaligus.`;

    return NextResponse.json({
      success: true,
      count: targetIds.length,
      updatedSessions: updated,
      message,
    });
  } catch (err) {
    console.error('Reset/Bulk action error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
