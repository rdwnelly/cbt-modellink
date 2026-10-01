import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

// POST: Berikan kompensasi waktu tambahan individual atau kelompok siswa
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
      extraMinutes = 5,
      reason = 'Kompensasi kendala teknis / keterlambatan',
    } = body;

    const minutesToAdd = Math.max(1, Math.min(120, parseInt(extraMinutes, 10) || 5));

    const targetIds = Array.isArray(studentSessionIds) && studentSessionIds.length > 0
      ? studentSessionIds
      : studentSessionId
      ? [studentSessionId]
      : [];

    if (targetIds.length === 0) {
      return NextResponse.json({ error: 'ID sesi siswa wajib diisi.' }, { status: 400 });
    }

    // Dapatkan profil user untuk cek role dan school_id
    const { data: profile } = await adminSupabase
      .from('profiles')
      .select('school_id, role')
      .eq('id', user.id)
      .single();

    const userSchoolId = profile?.school_id || 'a0000000-0000-0000-0000-000000000001';
    const isAdmin = profile?.role === 'admin';

    // Ambil data sesi siswa
    const { data: sessions, error: fetchError } = await adminSupabase
      .from('student_sessions')
      .select('id, student_name, status, device_info, exam_session_id, exam_sessions!inner(teacher_id, school_id)')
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

    const updatedSessions = [];

    // Perbarui masing-masing sesi siswa dengan akumulasi extra_time_minutes di device_info
    for (const session of sessions) {
      const currentDeviceInfo = session.device_info || {};
      const currentExtra = parseInt(currentDeviceInfo.extra_time_minutes, 10) || 0;
      const newExtra = currentExtra + minutesToAdd;

      const updatedDeviceInfo = {
        ...currentDeviceInfo,
        extra_time_minutes: newExtra,
        last_extra_time_added: new Date().toISOString(),
        extra_time_reason: reason,
      };

      const { data: updated, error: updateError } = await adminSupabase
        .from('student_sessions')
        .update({
          device_info: updatedDeviceInfo,
          last_seen_at: new Date().toISOString(),
        })
        .eq('id', session.id)
        .select()
        .single();

      if (!updateError && updated) {
        updatedSessions.push(updated);

        // Catat ke reset_logs sebagai audit trail pemberian waktu tambahan
        await adminSupabase.from('reset_logs').insert({
          student_session_id: session.id,
          exam_session_id: session.exam_session_id,
          teacher_id: user.id,
          reason: `EXTRA_TIME: +${minutesToAdd}m (Total: ${newExtra}m) - ${reason}`,
          previous_status: session.status,
          previous_violation_count: 0,
        });
      }
    }

    const message = targetIds.length === 1
      ? `Waktu tambahan +${minutesToAdd} menit berhasil diberikan kepada ${sessions[0].student_name}.`
      : `Waktu tambahan +${minutesToAdd} menit berhasil diberikan kepada ${targetIds.length} siswa.`;

    return NextResponse.json({
      success: true,
      count: updatedSessions.length,
      extraMinutesAdded: minutesToAdd,
      updatedSessions,
      message,
    });
  } catch (err) {
    console.error('Add extra time error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
