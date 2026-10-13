import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

const VALID_TYPES = [
  'tab_switch', 'app_switch', 'exit_fullscreen',
  'split_screen', 'copy_paste', 'text_search',
  'screen_capture', 'window_resize', 'other',
];
const VALID_DEVICES = ['web', 'android', 'ios'];
const MAX_BATCH_SIZE = 200;

function cleanDescription(description) {
  return description ? String(description).slice(0, 500) : null;
}

// POST: Catat pelanggaran baru
export async function POST(request) {
  try {
    const body = await request.json();
    const { studentSessionId, examSessionId, type, description, deviceType } = body;

    if (!studentSessionId || !type) {
      return NextResponse.json(
        { error: 'Data pelanggaran tidak lengkap.' },
        { status: 400 }
      );
    }

    if (!VALID_TYPES.includes(type)) {
      return NextResponse.json(
        { error: 'Jenis pelanggaran tidak valid.' },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();

    // Pastikan sesi siswa valid; exam_session_id selalu diambil dari database, bukan dari klien
    const { data: ownerSession } = await supabase
      .from('student_sessions')
      .select('id, exam_session_id, status')
      .eq('id', studentSessionId)
      .maybeSingle();

    if (!ownerSession || (examSessionId && ownerSession.exam_session_id !== examSessionId)) {
      return NextResponse.json({ error: 'Sesi siswa tidak ditemukan.' }, { status: 404 });
    }

    // Sesi yang sudah selesai tidak perlu menambah hitungan pelanggaran lagi
    if (ownerSession.status === 'completed') {
      return NextResponse.json({ violation: null, locked: false });
    }

    // Insert pelanggaran
    const { data: violation, error } = await supabase
      .from('violations')
      .insert({
        student_session_id: studentSessionId,
        exam_session_id: ownerSession.exam_session_id,
        type,
        description: cleanDescription(description),
        device_type: VALID_DEVICES.includes(deviceType) ? deviceType : 'web',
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

    if (violations.length > MAX_BATCH_SIZE) {
      return NextResponse.json(
        { error: `Maksimal ${MAX_BATCH_SIZE} pelanggaran per sinkronisasi.` },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();

    // Validasi setiap sesi siswa dan ambil exam_session_id resmi dari database
    const sessionIds = [...new Set(violations.map(v => v?.studentSessionId).filter(Boolean))];
    if (sessionIds.length === 0) {
      return NextResponse.json({ error: 'Data pelanggaran tidak valid.' }, { status: 400 });
    }

    const { data: ownerSessions } = await supabase
      .from('student_sessions')
      .select('id, exam_session_id')
      .in('id', sessionIds);

    const examBySession = new Map((ownerSessions || []).map(s => [s.id, s.exam_session_id]));
    const now = Date.now();

    const rows = violations
      .filter(v => v && examBySession.has(v.studentSessionId) && VALID_TYPES.includes(v.type))
      .map(v => {
        const ts = new Date(v.timestamp);
        // Tolak timestamp yang tidak valid atau berada di masa depan
        const timestamp = Number.isNaN(ts.getTime()) || ts.getTime() > now ? new Date(now) : ts;
        return {
          student_session_id: v.studentSessionId,
          exam_session_id: examBySession.get(v.studentSessionId),
          type: v.type,
          description: cleanDescription(v.description),
          device_type: VALID_DEVICES.includes(v.deviceType) ? v.deviceType : 'web',
          timestamp: timestamp.toISOString(),
          synced: true,
        };
      });

    if (rows.length === 0) {
      return NextResponse.json({ count: 0, synced: true });
    }

    const { data, error } = await supabase
      .from('violations')
      .insert(rows)
      .select('id');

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
