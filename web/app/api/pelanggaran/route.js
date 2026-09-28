import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

// POST: Catat pelanggaran baru
export async function POST(request) {
  try {
    const body = await request.json();
    const { studentSessionId, examSessionId, type, description, deviceType } = body;

    if (!studentSessionId || !examSessionId || !type) {
      return NextResponse.json(
        { error: 'Data pelanggaran tidak lengkap.' },
        { status: 400 }
      );
    }

    const validTypes = [
      'tab_switch', 'app_switch', 'exit_fullscreen',
      'split_screen', 'copy_paste', 'text_search',
      'screen_capture', 'window_resize', 'other'
    ];

    if (!validTypes.includes(type)) {
      return NextResponse.json(
        { error: 'Jenis pelanggaran tidak valid.' },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();

    // Insert pelanggaran
    const { data: violation, error } = await supabase
      .from('violations')
      .insert({
        student_session_id: studentSessionId,
        exam_session_id: examSessionId,
        type,
        description: description || null,
        device_type: deviceType || 'web',
        timestamp: new Date().toISOString(),
        synced: true,
      })
      .select()
      .single();

    if (error) {
      console.error('Insert violation error:', error);
      return NextResponse.json({ error: 'Gagal mencatat pelanggaran.' }, { status: 500 });
    }

    // Update last_seen_at di student_sessions
    await supabase
      .from('student_sessions')
      .update({ last_seen_at: new Date().toISOString() })
      .eq('id', studentSessionId);

    // Cek apakah sudah melebihi batas pelanggaran
    const { data: studentSession } = await supabase
      .from('student_sessions')
      .select('violation_count, exam_session_id')
      .eq('id', studentSessionId)
      .single();

    if (studentSession) {
      const { data: examSession } = await supabase
        .from('exam_sessions')
        .select('security_policy')
        .eq('id', studentSession.exam_session_id)
        .single();

      const maxViolations = examSession?.security_policy?.max_violations || 5;
      const autoLock = examSession?.security_policy?.auto_lock_on_limit ?? true;

      if (autoLock && studentSession.violation_count >= maxViolations) {
        // Auto-lock siswa
        await supabase
          .from('student_sessions')
          .update({ status: 'locked' })
          .eq('id', studentSessionId);

        return NextResponse.json({
          violation,
          locked: true,
          message: `Sesi dikunci: telah mencapai batas ${maxViolations} pelanggaran.`,
        });
      }
    }

    return NextResponse.json({ violation, locked: false });
  } catch (err) {
    console.error('Violation error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}

// POST batch violations (for offline sync)
export async function PUT(request) {
  try {
    const { violations } = await request.json();

    if (!Array.isArray(violations) || violations.length === 0) {
      return NextResponse.json(
        { error: 'Data pelanggaran tidak valid.' },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();

    const { data, error } = await supabase
      .from('violations')
      .insert(violations.map(v => ({
        student_session_id: v.studentSessionId,
        exam_session_id: v.examSessionId,
        type: v.type,
        description: v.description || null,
        device_type: v.deviceType || 'web',
        timestamp: v.timestamp || new Date().toISOString(),
        synced: true,
      })))
      .select();

    if (error) {
      console.error('Batch violation error:', error);
      return NextResponse.json({ error: 'Gagal menyinkronkan pelanggaran.' }, { status: 500 });
    }

    return NextResponse.json({ count: data.length, synced: true });
  } catch (err) {
    console.error('Batch violation error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
