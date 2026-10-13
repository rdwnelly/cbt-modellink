import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff } from '@/lib/auth';
import { generateCode } from '@/lib/utils';
import { normalizeIntegration } from '@/lib/googleForm';

/**
 * POST: Aksi integrasi Google Form tingkat sekolah (khusus admin).
 * Body: { action: 'generate' | 'toggle' | 'disconnect', enabled?, formId? }
 *
 * Secret integrasi hanya dibuat dan diganti di sini, tidak lewat PUT pengaturan,
 * agar tidak bisa ditimpa nilai sembarang dari klien.
 */
export async function POST(request) {
  try {
    const auth = await requireStaff(request, { adminOnly: true });
    if (auth.error) return auth.error;

    const { action, enabled, formId } = await request.json().catch(() => ({}));
    const admin = createAdminClient();

    const { data: school } = await admin
      .from('schools')
      .select('id, settings')
      .eq('id', auth.schoolId)
      .maybeSingle();

    if (!school) {
      return NextResponse.json({ error: 'Data sekolah tidak ditemukan.' }, { status: 404 });
    }

    const integration = normalizeIntegration(school.settings);
    let message = '';

    if (action === 'generate') {
      const isRotation = Boolean(integration.webhook_secret);
      integration.webhook_secret = generateCode(32);
      integration.secret_created_at = new Date().toISOString();
      integration.enabled = true;
      message = isRotation
        ? 'Kode keamanan baru dibuat. Pasang ulang skrip pada setiap Google Form agar tetap terhubung.'
        : 'Kode keamanan integrasi berhasil dibuat.';
    } else if (action === 'toggle') {
      integration.enabled = Boolean(enabled);
      message = integration.enabled
        ? 'Integrasi Google Form diaktifkan.'
        : 'Integrasi Google Form dinonaktifkan. Status siswa tidak lagi otomatis selesai saat mengirim formulir.';
    } else if (action === 'disconnect') {
      if (!formId || !integration.forms[formId]) {
        return NextResponse.json({ error: 'Formulir tidak ditemukan.' }, { status: 404 });
      }
      const forms = { ...integration.forms };
      delete forms[formId];
      integration.forms = forms;
      message = 'Formulir dilepas dari daftar integrasi.';
    } else {
      return NextResponse.json({ error: 'Aksi tidak valid.' }, { status: 400 });
    }

    const { error: saveError } = await admin
      .from('schools')
      .update({
        settings: { ...(school.settings || {}), google_form: integration },
        updated_at: new Date().toISOString(),
      })
      .eq('id', school.id);

    if (saveError) {
      console.error('Integrasi save error:', saveError);
      return NextResponse.json({ error: 'Gagal menyimpan pengaturan integrasi.' }, { status: 500 });
    }

    return NextResponse.json({ success: true, message, integration });
  } catch (err) {
    console.error('Integrasi error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
