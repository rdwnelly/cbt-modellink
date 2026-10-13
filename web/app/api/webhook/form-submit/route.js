import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

// Perbandingan string waktu-konstan (tanpa modul node:crypto agar tetap jalan di runtime edge)
function safeEqual(a, b) {
  const x = String(a || '');
  const y = String(b || '');
  if (!x || !y || x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) {
    diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  }
  return diff === 0;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST: Dipanggil Google Apps Script (trigger onFormSubmit) saat siswa mengirim Google Form.
// Body: { studentSessionId, secret } — secret per sesi ujian dari panel Integrasi Google Form.
export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const studentSessionId = String(body.studentSessionId || '').trim();
    const secret = String(body.secret || '').trim();

    if (!UUID_RE.test(studentSessionId) || !secret) {
      return NextResponse.json({ error: 'Data tidak valid.' }, { status: 400 });
    }

    const supabase = createAdminClient();
    const { data: studentSession } = await supabase
      .from('student_sessions')
      .select('id, status, exam_sessions!inner(security_policy)')
      .eq('id', studentSessionId)
      .maybeSingle();

    const expectedSecret = studentSession?.exam_sessions?.security_policy?.webhook_secret;
    if (!studentSession || !safeEqual(secret, expectedSecret)) {
      // Respons sama untuk sesi tidak ada & secret salah agar ID sesi tidak bisa ditebak
      return NextResponse.json({ error: 'Tidak diizinkan.' }, { status: 403 });
    }

    if (studentSession.status !== 'completed') {
      await supabase
        .from('student_sessions')
        .update({ status: 'completed', completed_at: new Date().toISOString() })
        .eq('id', studentSessionId);
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Form submit webhook error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
