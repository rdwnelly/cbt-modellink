import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { extractGoogleFormId, normalizeIntegration } from '@/lib/googleForm';

const FORM_ID_RE = /^[A-Za-z0-9_-]{10,100}$/;
const ENTRY_RE = /^entry\.\d+$/;
const PREFILL_FIELDS = ['name', 'class', 'nis', 'session'];
const MIN_SECRET_LENGTH = 16;
const MAX_REGISTERED_FORMS = 200;

// Ambil hanya pemetaan entry yang berbentuk valid dari kiriman Apps Script
function sanitizePrefill(input) {
  const out = {};
  if (!input || typeof input !== 'object') return out;
  for (const field of PREFILL_FIELDS) {
    const value = input[field];
    if (typeof value === 'string' && ENTRY_RE.test(value)) out[field] = value;
  }
  return out;
}

/**
 * POST: Dipanggil fungsi pasangIntegrasiCBT() di Google Apps Script.
 * Mendaftarkan satu Google Form ke sekolah: menyimpan pemetaan kolom identitas
 * (entry.xxxx) agar seluruh sesi ujian yang memakai form ini otomatis terisi.
 *
 * Body: { secret, formId, formTitle, publishedUrl, prefill }
 */
export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const secret = String(body.secret || '').trim();
    const formId = String(body.formId || '').trim();
    const formTitle = String(body.formTitle || '').trim().slice(0, 200);
    const publishedUrl = String(body.publishedUrl || '').trim().slice(0, 500);
    const prefill = sanitizePrefill(body.prefill);

    if (secret.length < MIN_SECRET_LENGTH || !FORM_ID_RE.test(formId)) {
      return NextResponse.json({ error: 'Data pendaftaran tidak valid.' }, { status: 400 });
    }

    if (!prefill.session) {
      return NextResponse.json(
        { error: 'Kolom ID Sesi CBT tidak ditemukan pada formulir. Jalankan ulang pasangIntegrasiCBT().' },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();

    // Cari sekolah pemilik secret ini
    const { data: school } = await supabase
      .from('schools')
      .select('id, settings')
      .eq('settings->google_form->>webhook_secret', secret)
      .maybeSingle();

    if (!school) {
      return NextResponse.json({ error: 'Tidak diizinkan.' }, { status: 403 });
    }

    const integration = normalizeIntegration(school.settings);
    const forms = { ...integration.forms };

    if (!forms[formId] && Object.keys(forms).length >= MAX_REGISTERED_FORMS) {
      return NextResponse.json(
        { error: 'Jumlah formulir terdaftar sudah mencapai batas. Hapus formulir lama di halaman Pengaturan.' },
        { status: 409 }
      );
    }

    forms[formId] = {
      title: formTitle || forms[formId]?.title || 'Google Form',
      published_url: publishedUrl || forms[formId]?.published_url || '',
      prefill,
      registered_at: new Date().toISOString(),
    };

    const { error: saveError } = await supabase
      .from('schools')
      .update({
        settings: {
          ...(school.settings || {}),
          google_form: { ...integration, forms },
        },
        updated_at: new Date().toISOString(),
      })
      .eq('id', school.id);

    if (saveError) {
      console.error('Form register save error:', saveError);
      return NextResponse.json({ error: 'Gagal menyimpan pendaftaran formulir.' }, { status: 500 });
    }

    // Terapkan ke sesi ujian yang sudah dibuat dengan form ini (kecuali yang sudah berakhir)
    const { data: sessions } = await supabase
      .from('exam_sessions')
      .select('id, google_form_url, security_policy')
      .eq('school_id', school.id)
      .neq('status', 'ended');

    const affected = (sessions || []).filter((s) => extractGoogleFormId(s.google_form_url || '') === formId);
    for (const session of affected) {
      await supabase
        .from('exam_sessions')
        .update({
          security_policy: { ...(session.security_policy || {}), form_prefill: prefill },
        })
        .eq('id', session.id);
    }

    return NextResponse.json({
      success: true,
      fields: Object.keys(prefill),
      updatedSessions: affected.length,
    });
  } catch (err) {
    console.error('Form register error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
