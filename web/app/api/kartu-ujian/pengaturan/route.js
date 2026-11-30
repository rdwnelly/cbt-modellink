import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff } from '@/lib/auth';
import { sanitizeCardConfig, sanitizeLogoDataUrl, LOGO_SIDES } from '@/lib/examCard';

// Desain kartu ujian disimpan di schools.settings.exam_card.config agar sama
// untuk semua guru dan tidak hilang saat halaman ditutup.

async function loadSettings(admin, schoolId) {
  const { data, error } = await admin.from('schools').select('settings').eq('id', schoolId).single();
  if (error) throw error;
  return data?.settings || {};
}

// PUT: simpan desain kartu. Body: { config }
export async function PUT(request) {
  try {
    const auth = await requireStaff(request);
    if (auth.error) return auth.error;
    const { schoolId, user } = auth;
    const admin = createAdminClient();

    const body = await request.json().catch(() => ({}));
    if (!body || typeof body.config !== 'object' || body.config === null) {
      return NextResponse.json({ error: 'Data desain kartu tidak valid.' }, { status: 400 });
    }
    const config = sanitizeCardConfig(body.config);

    const settings = await loadSettings(admin, schoolId);
    const examCard = {
      ...(settings.exam_card || {}),
      config,
      updated_at: new Date().toISOString(),
      updated_by: user.id,
    };

    // Logo unggahan (opsional): { left?: dataUrl|'' , right?: dataUrl|'' }
    // Kunci yang tidak dikirim = tidak diubah; '' / null = hapus logo sisi itu.
    if (body.logos && typeof body.logos === 'object') {
      const logos = { ...(examCard.logos || {}) };
      for (const side of LOGO_SIDES) {
        if (!(side in body.logos)) continue;
        const clean = sanitizeLogoDataUrl(body.logos[side]);
        if (clean === null) {
          return NextResponse.json(
            { error: 'Logo harus berupa gambar PNG, JPG, atau WebP berukuran kecil (maks. ±140 KB).' },
            { status: 400 }
          );
        }
        if (clean) logos[side] = clean;
        else delete logos[side];
      }
      examCard.logos = logos;
    }

    // Logo kustom dipilih tetapi belum diunggah → kembali ke logo bawaan
    for (const side of LOGO_SIDES) {
      const key = side === 'left' ? 'leftLogoType' : 'rightLogoType';
      if (config[key] === 'custom' && !examCard.logos?.[side]) {
        config[key] = side === 'left' ? 'tutwuri' : 'madrasah';
      }
    }
    const { error } = await admin
      .from('schools')
      .update({ settings: { ...settings, exam_card: examCard } })
      .eq('id', schoolId);
    if (error) throw error;

    return NextResponse.json({ success: true, config, updated_at: examCard.updated_at });
  } catch (err) {
    console.error('Save exam card config error:', err);
    return NextResponse.json({ error: 'Gagal menyimpan desain kartu.' }, { status: 500 });
  }
}

// DELETE: hapus desain tersimpan → kartu kembali memakai data resmi sekolah.
// Ruang manual per siswa dan logo unggahan TIDAK ikut dihapus.
export async function DELETE(request) {
  try {
    const auth = await requireStaff(request);
    if (auth.error) return auth.error;
    const { schoolId } = auth;
    const admin = createAdminClient();

    const settings = await loadSettings(admin, schoolId);
    const examCard = { ...(settings.exam_card || {}) };
    delete examCard.config;
    examCard.updated_at = new Date().toISOString();
    const { error } = await admin
      .from('schools')
      .update({ settings: { ...settings, exam_card: examCard } })
      .eq('id', schoolId);
    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Reset exam card config error:', err);
    return NextResponse.json({ error: 'Gagal mereset desain kartu.' }, { status: 500 });
  }
}
