import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  VALID_VIOLATION_TYPES as VALID_TYPES,
  VALID_DEVICES,
  cleanDescription,
  recordViolation,
} from '@/lib/violations';

const MAX_BATCH_SIZE = 200;

// POST: Catat pelanggaran baru
export async function POST(request) {
  try {
    const body = await request.json();
    const { studentSessionId, examSessionId, type, description, deviceType, deviceId } = body;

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
      .select('id, exam_session_id, status, device_info')
      .eq('id', studentSessionId)
      .maybeSingle();

    if (!ownerSession || (examSessionId && ownerSession.exam_session_id !== examSessionId)) {
      return NextResponse.json({ error: 'Sesi siswa tidak ditemukan.' }, { status: 404 });
    }

    // Sesi yang sudah selesai tidak perlu menambah hitungan pelanggaran lagi
    if (ownerSession.status === 'completed') {
      return NextResponse.json({ violation: null, locked: false });
    }

    // Laporan dari perangkat lama (sesi sudah dipindah ke perangkat lain) diabaikan
    const boundDeviceId = ownerSession.device_info?.device_id;
    if (deviceId && boundDeviceId && deviceId !== boundDeviceId) {
      return NextResponse.json({ violation: null, locked: false, deviceMismatch: true });
    }

    const result = await recordViolation(supabase, {
      studentSessionId,
      examSessionId: ownerSession.exam_session_id,
      type,
      description,
      deviceType,
    });

    if (result.error) {
      console.error('Insert violation error:', result.error);
      return NextResponse.json({ error: 'Gagal mencatat pelanggaran.' }, { status: 500 });
    }

    return NextResponse.json({
      violation: result.violation,
      locked: result.locked,
      violationCount: result.violationCount,
      maxViolations: result.maxViolations,
      ...(result.locked ? { message: `Sesi dikunci: telah mencapai batas ${result.maxViolations} pelanggaran.` } : {}),
    });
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
