import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff } from '@/lib/auth';
import { generateCode } from '@/lib/utils';
import { DEFAULT_SESSION_POLICY, sanitizeSecurityPolicy } from '@/lib/policy';
import { extractGoogleFormId, normalizeIntegration } from '@/lib/googleForm';

// GET: Daftar sesi ujian untuk seluruh guru & admin di sekolah yang sama
export async function GET(request) {
  try {
    const auth = await requireStaff(request);
    if (auth.error) return auth.error;
    const { schoolId } = auth;
    const admin = createAdminClient();

    // Samakan & sinkronkan semua sesi ujian di sekolah yang sama
    const { data: sessions, error } = await admin
      .from('exam_sessions')
      .select(`
        *,
        teacher:profiles(full_name, email),
        student_sessions (
          id,
          student_name,
          student_class,
          student_nis,
          status,
          violation_count,
          joined_at
        )
      `)
      .eq('school_id', schoolId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Get sessions error:', error);
      return NextResponse.json({ error: 'Gagal mengambil data sesi.' }, { status: 500 });
    }

    return NextResponse.json({ sessions: sessions || [] });
  } catch (err) {
    console.error('Sessions error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}

// POST: Buat sesi ujian baru
export async function POST(request) {
  try {
    const auth = await requireStaff(request);
    if (auth.error) return auth.error;
    const { user, schoolId } = auth;
    const admin = createAdminClient();

    const body = await request.json();
    const {
      title,
      googleFormUrl,
      classIds,
      durationMinutes,
      securityPolicy,
    } = body;

    if (!title || !googleFormUrl) {
      return NextResponse.json(
        { error: 'Judul ujian dan URL Google Form wajib diisi.' },
        { status: 400 }
      );
    }

    // Integrasi otomatis: pakai pemetaan kolom bila Google Form ini sudah didaftarkan sekolah
    let autoPrefill = null;
    const newFormId = extractGoogleFormId(googleFormUrl.trim());
    if (newFormId) {
      const { data: school } = await admin
        .from('schools')
        .select('settings')
        .eq('id', schoolId)
        .maybeSingle();
      autoPrefill = normalizeIntegration(school?.settings).forms[newFormId]?.prefill || null;
    }

    // Generate kode ujian unik (coba ulang bila bentrok dengan kode yang sudah ada)
    let examCode = generateCode(6);
    for (let attempt = 0; attempt < 5; attempt++) {
      const { data: existing } = await admin
        .from('exam_sessions')
        .select('id')
        .eq('exam_code', examCode)
        .maybeSingle();
      if (!existing) break;
      examCode = generateCode(6);
    }

    // Buat sesi ujian
    const { data: session, error } = await admin
      .from('exam_sessions')
      .insert({
        school_id: schoolId,
        teacher_id: user.id,
        title: title.trim(),
        google_form_url: googleFormUrl.trim(),
        exam_code: examCode,
        class_ids: classIds || [],
        duration_minutes: durationMinutes || 60,
        security_policy: {
          ...DEFAULT_SESSION_POLICY,
          ...sanitizeSecurityPolicy(securityPolicy),
          // Secret webhook Apps Script (deteksi pengiriman Google Form), selalu dibuat server
          webhook_secret: generateCode(24),
          ...(autoPrefill ? { form_prefill: autoPrefill } : {}),
        },
        status: 'draft',
      })
      .select(`
        *,
        teacher:profiles(full_name, email),
        student_sessions (
          id,
          student_name,
          student_class,
          student_nis,
          status,
          violation_count,
          joined_at
        )
      `)
      .single();

    if (error) {
      console.error('Create session error:', error);
      return NextResponse.json({ error: 'Gagal membuat sesi ujian.' }, { status: 500 });
    }

    return NextResponse.json({ session }, { status: 201 });
  } catch (err) {
    console.error('Create session error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}

// DELETE: Hapus sesi ujian massal
export async function DELETE(request) {
  try {
    const auth = await requireStaff(request);
    if (auth.error) return auth.error;
    const { schoolId } = auth;
    const admin = createAdminClient();

    const body = await request.json();
    const { sessionIds } = body;

    if (!Array.isArray(sessionIds) || sessionIds.length === 0) {
      return NextResponse.json({ error: 'Daftar ID sesi ujian wajib diisi.' }, { status: 400 });
    }

    const { error } = await admin
      .from('exam_sessions')
      .delete()
      .in('id', sessionIds)
      .eq('school_id', schoolId);

    if (error) {
      console.error('Bulk delete sessions error:', error);
      return NextResponse.json({ error: 'Gagal menghapus sesi ujian terpilih.' }, { status: 500 });
    }

    return NextResponse.json({ success: true, count: sessionIds.length });
  } catch (err) {
    console.error('Delete sessions error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
