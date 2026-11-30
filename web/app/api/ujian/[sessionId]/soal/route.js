import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { loadGoogleForm, collectEntries, submitGoogleForm } from '@/lib/googleFormParser';

// Mode Soal Aman: soal Google Form ditampilkan ulang oleh aplikasi (bukan iframe) sehingga
// teks soal tidak bisa diseleksi / disalin / dicari — termasuk di iPhone.
//   GET  → struktur soal (atau { mode: 'iframe', reason } bila form tidak didukung)
//   POST → kirim jawaban ke Google Form yang sama, lalu tandai sesi selesai

const MAX_ANSWER_LENGTH = 5000;

async function loadContext(sessionId, deviceId) {
  const supabase = createAdminClient();
  const { data: studentSession } = await supabase
    .from('student_sessions')
    .select(`
      id, status, student_name, student_class, student_nis, device_info,
      exam_sessions ( id, google_form_url, security_policy, status )
    `)
    .eq('id', sessionId)
    .single();

  if (!studentSession) return { error: NextResponse.json({ error: 'Sesi tidak ditemukan.' }, { status: 404 }) };

  const bound = studentSession.device_info?.device_id;
  if (deviceId && bound && deviceId !== bound) {
    return { error: NextResponse.json({ error: 'Sesi aktif di perangkat lain.', deviceMismatch: true }, { status: 409 }) };
  }

  const exam = studentSession.exam_sessions || {};
  const policy = exam.security_policy || {};
  // Isian identitas yang diisi otomatis oleh server (tidak bisa diubah siswa)
  const prefill = {};
  const map = policy.form_prefill || {};
  const values = {
    name: studentSession.student_name,
    class: studentSession.student_class,
    nis: studentSession.student_nis,
    session: studentSession.id,
  };
  for (const [field, entryKey] of Object.entries(map)) {
    const id = /^entry\.(\d+)$/.exec(entryKey || '')?.[1];
    if (id && values[field]) prefill[id] = String(values[field]);
  }

  return { supabase, studentSession, exam, policy, prefill };
}

export async function GET(request, { params }) {
  const { sessionId } = await params;
  const deviceId = new URL(request.url).searchParams.get('deviceId');
  const ctx = await loadContext(sessionId, deviceId);
  if (ctx.error) return ctx.error;

  const { studentSession, exam, policy, prefill } = ctx;
  if (policy.secure_form === false) return NextResponse.json({ mode: 'iframe', reason: 'Mode Soal Aman dimatikan guru.' });
  if (!['active', 'joined'].includes(studentSession.status)) {
    return NextResponse.json({ error: 'Ujian tidak sedang berlangsung.' }, { status: 403 });
  }
  if (!exam.google_form_url) return NextResponse.json({ mode: 'iframe', reason: 'Form belum diatur.' });

  const parsed = await loadGoogleForm(exam.google_form_url);
  if (!parsed.supported) return NextResponse.json({ mode: 'iframe', reason: parsed.reason });

  return NextResponse.json(
    { mode: 'secure', form: parsed.form, prefilled: prefill },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(request, { params }) {
  const { sessionId } = await params;
  const body = await request.json().catch(() => ({}));
  const ctx = await loadContext(sessionId, body.deviceId);
  if (ctx.error) return ctx.error;

  const { supabase, studentSession, exam, prefill } = ctx;
  if (studentSession.status === 'completed') {
    return NextResponse.json({ success: true, alreadyCompleted: true });
  }
  if (studentSession.status === 'locked' && !body.auto) {
    return NextResponse.json({ error: 'Sesi terkunci. Minta token guru terlebih dahulu.' }, { status: 403 });
  }

  const parsed = await loadGoogleForm(exam.google_form_url);
  if (!parsed.supported) return NextResponse.json({ error: 'Form tidak dapat dikirim lewat Mode Soal Aman.' }, { status: 409 });

  const entries = collectEntries(parsed.form);

  // Bersihkan jawaban: hanya entry milik form ini, tipe & panjang dibatasi
  const answers = {};
  const others = {};
  const raw = body.answers && typeof body.answers === 'object' ? body.answers : {};
  for (const [entry, value] of Object.entries(raw)) {
    const item = entries.get(entry);
    if (!item) continue;
    const list = (Array.isArray(value) ? value : [value])
      .filter((v) => typeof v === 'string')
      .map((v) => v.slice(0, MAX_ANSWER_LENGTH));
    if (list.length === 0) continue;
    const options = item.options || item.columns;
    const allowed = options
      ? list.filter((v) => options.includes(v) || (v === '__other_option__' && item.hasOther))
      : list;
    if (allowed.length === 0) continue;
    answers[entry] = Array.isArray(value) ? allowed : allowed[0];
  }
  if (body.others && typeof body.others === 'object') {
    for (const [entry, text] of Object.entries(body.others)) {
      if (entries.has(entry) && typeof text === 'string') others[entry] = text.slice(0, MAX_ANSWER_LENGTH);
    }
  }
  // Identitas selalu dari server (menimpa isian klien)
  Object.assign(answers, prefill);

  // Validasi wajib-isi (dilewati saat kirim otomatis karena waktu habis)
  if (!body.auto) {
    const missing = [];
    for (const [entry, item] of entries) {
      const required = item.rows ? item.rowRequired : item.required;
      if (!required) continue;
      const v = answers[entry];
      const empty = v === undefined || (Array.isArray(v) ? v.length === 0 : String(v).trim() === '');
      if (empty) missing.push(entry);
    }
    if (missing.length > 0) {
      return NextResponse.json({ error: 'Masih ada pertanyaan wajib yang belum dijawab.', missing }, { status: 400 });
    }
  }

  const email = parsed.form.requiresEmail && typeof body.email === 'string' ? body.email.trim().slice(0, 200) : '';

  let result = { ok: false, status: 0 };
  try {
    result = await submitGoogleForm(parsed.meta, parsed.form, answers, { email, others });
  } catch (err) {
    console.error('Secure form submit error:', err);
  }

  // Simpan cadangan jawaban bila Google menolak (mis. kirim otomatis dengan soal wajib kosong)
  // agar guru masih bisa melihatnya dari data sesi.
  const deviceInfo = { ...(studentSession.device_info || {}) };
  if (!result.ok) {
    deviceInfo.secure_answers_backup = { at: new Date().toISOString(), answers, others, email, googleStatus: result.status };
  }

  if (result.ok || body.auto) {
    await supabase
      .from('student_sessions')
      .update({ status: 'completed', completed_at: new Date().toISOString(), device_info: deviceInfo })
      .eq('id', studentSession.id);
  } else {
    await supabase.from('student_sessions').update({ device_info: deviceInfo }).eq('id', studentSession.id);
  }

  if (!result.ok) {
    return NextResponse.json(
      {
        error: body.auto
          ? 'Waktu habis. Jawaban disimpan sebagai cadangan untuk guru.'
          : 'Google Form menolak jawaban. Periksa kembali isian Anda lalu coba lagi.',
        backedUp: true,
      },
      { status: body.auto ? 200 : 502 }
    );
  }
  return NextResponse.json({ success: true });
}
