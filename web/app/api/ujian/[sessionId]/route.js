import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { publicSecurityPolicy } from '@/lib/policy';

const HEARTBEAT_WRITE_INTERVAL_MS = 20 * 1000;

// GET: Ambil status dan informasi ujian siswa (dipakai saat halaman direfresh atau polling)
export async function GET(request, { params }) {
  try {
    const { sessionId } = await params;

    if (!sessionId) {
      return NextResponse.json({ error: 'ID sesi tidak valid.' }, { status: 400 });
    }

    const supabase = createAdminClient();

    // Ambil data student_session beserta data exam_session
    const { data: studentSession, error } = await supabase
      .from('student_sessions')
      .select(`
        id,
        student_name,
        student_class,
        student_nis,
        status,
        violation_count,
        device_type,
        device_info,
        joined_at,
        created_at,
        last_seen_at,
        exam_session_id,
        exam_sessions (
          id,
          title,
          google_form_url,
          security_policy,
          duration_minutes,
          status,
          start_time,
          created_at
        )
      `)
      .eq('id', sessionId)
      .single();

    if (error || !studentSession) {
      return NextResponse.json(
        { error: 'Sesi siswa tidak ditemukan atau telah berakhir.' },
        { status: 404 }
      );
    }

    const examSession = studentSession.exam_sessions;

    // Sesi hanya aktif di perangkat terakhir yang masuk; perangkat lama diberi tahu lewat polling ini
    const { searchParams } = new URL(request.url);
    const deviceId = searchParams.get('deviceId');
    const boundDeviceId = studentSession.device_info?.device_id;
    const deviceMismatch = Boolean(deviceId && boundDeviceId && deviceId !== boundDeviceId);

    // Heartbeat: endpoint ini di-poll siswa tiap ±8 detik. last_seen_at hanya ditulis bila sudah > 20 detik
    // agar beban database & Realtime tetap ringan untuk ratusan siswa. Dashboard memakai nilai ini
    // untuk menandai siswa "Terputus" (offline atau skrip pemantau dimatikan).
    const lastSeen = studentSession.last_seen_at ? new Date(studentSession.last_seen_at).getTime() : 0;
    if (!deviceMismatch && studentSession.status !== 'completed' && Date.now() - lastSeen > HEARTBEAT_WRITE_INTERVAL_MS) {
      await supabase
        .from('student_sessions')
        .update({ last_seen_at: new Date().toISOString() })
        .eq('id', studentSession.id);
    }

    const baseDuration = examSession?.duration_minutes || 60;
    const extraMinutes = parseInt(studentSession.device_info?.extra_time_minutes, 10) || 0;
    const totalDurationMinutes = baseDuration + extraMinutes;

    return NextResponse.json({
      sessionId: studentSession.id,
      studentName: studentSession.student_name,
      studentClass: studentSession.student_class,
      studentNis: studentSession.student_nis,
      status: studentSession.status,
      violationCount: studentSession.violation_count || 0,
      deviceType: studentSession.device_type,
      examSessionId: examSession?.id || studentSession.exam_session_id,
      examTitle: examSession?.title || 'Ujian CBT E School',
      googleFormUrl: examSession?.google_form_url || '',
      securityPolicy: examSession?.security_policy
        ? publicSecurityPolicy(examSession.security_policy)
        : { max_violations: 5, allow_copy_paste: false },
      durationMinutes: totalDurationMinutes,
      baseDurationMinutes: baseDuration,
      extraTimeMinutes: extraMinutes,
      examStatus: examSession?.status || 'active',
      startTime: examSession?.start_time || studentSession.joined_at || studentSession.created_at || new Date().toISOString(),
      joinedAt: studentSession.joined_at || studentSession.created_at || new Date().toISOString(),
      serverTime: new Date().toISOString(),
      deviceMismatch,
      // Izin salin-tempel: kebijakan sesi atau izin individual via token guru
      copyPasteAllowed: Boolean(
        examSession?.security_policy?.allow_copy_paste || studentSession.device_info?.copy_paste_allowed
      ),
    });
  } catch (err) {
    console.error('Get student exam session error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}

// POST: Selesaikan sesi ujian (auto-lock saat waktu habis atau siswa selesai)
export async function POST(request, { params }) {
  try {
    const { sessionId } = await params;
    const body = await request.json().catch(() => ({}));
    const reason = body.reason || 'time_expired';

    if (!sessionId) {
      return NextResponse.json({ error: 'ID sesi tidak valid.' }, { status: 400 });
    }

    const supabase = createAdminClient();

    const { data: updated, error } = await supabase
      .from('student_sessions')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
      })
      .eq('id', sessionId)
      .select()
      .single();

    if (error) {
      console.error('Complete session error:', error);
      return NextResponse.json({ error: 'Gagal menyelesaikan sesi.' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      status: 'completed',
      message: reason === 'time_expired' ? 'Waktu ujian telah berakhir.' : 'Ujian telah diselesaikan.',
      session: updated,
    });
  } catch (err) {
    console.error('Post complete session error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}

