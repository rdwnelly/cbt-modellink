import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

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
        exam_session_id,
        exam_sessions (
          id,
          title,
          google_form_url,
          security_policy,
          duration_minutes,
          status,
          start_time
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
      securityPolicy: examSession?.security_policy || { max_violations: 5, allow_copy_paste: false },
      durationMinutes: examSession?.duration_minutes || 60,
      examStatus: examSession?.status || 'active',
      startTime: examSession?.start_time,
    });
  } catch (err) {
    console.error('Get student exam session error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
