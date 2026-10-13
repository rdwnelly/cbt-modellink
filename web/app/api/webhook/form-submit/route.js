import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { normalizeIntegration } from '@/lib/googleForm';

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
// Body: { studentSessionId, secret } — secret integrasi sekolah (Pengaturan > Integrasi Google Form)
// atau secret per sesi ujian (cara manual lama di modal Edit Sesi).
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
      .select('id, status, exam_sessions!inner(school_id, security_policy)')
      .eq('id', studentSessionId)
      .maybeSingle();

    let authorized = false;
    if (studentSession) {
      // 1. Secret per sesi ujian (integrasi manual)
      authorized = safeEqual(secret, studentSession.exam_sessions?.security_policy?.webhook_secret);

      // 2. Secret integrasi tingkat sekolah (integrasi otomatis)
      if (!authorized && studentSession.exam_sessions?.school_id) {
        const { data: school } = await supabase
          .from('schools')
          .select('settings')
          .eq('id', studentSession.exam_sessions.school_id)
          .maybeSingle();

        const integration = normalizeIntegration(school?.settings);
        authorized = integration.enabled && safeEqual(secret, integration.webhook_secret);
      }
    }

    if (!authorized) {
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
