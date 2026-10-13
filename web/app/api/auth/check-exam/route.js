import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

// Cek kode ujian & ambil daftar kelas terdaftar untuk dropdown siswa (dipakai web & mobile)
async function checkExam(examCode) {
  if (!examCode || typeof examCode !== 'string' || examCode.trim().length < 4) {
    return NextResponse.json(
      { error: 'Kode ujian tidak valid.' },
      { status: 400 }
    );
  }

  const supabase = createAdminClient();

  // Cari sesi ujian berdasarkan kode
  const { data: session, error } = await supabase
    .from('exam_sessions')
    .select('id, title, duration_minutes, status, start_time, school_id, class_ids, security_policy')
    .eq('exam_code', examCode.trim().toUpperCase())
    .single();

  if (error || !session) {
    return NextResponse.json(
      { error: 'Kode ujian tidak ditemukan. Periksa kembali kode yang Anda masukkan.' },
      { status: 404 }
    );
  }

  const statusErrors = {
    draft: 'Ujian belum dimulai. Tunggu instruksi dari guru Anda.',
    ended: 'Ujian sudah berakhir.',
    paused: 'Ujian sedang dijeda. Tunggu guru melanjutkan ujian.',
  };

  if (statusErrors[session.status]) {
    return NextResponse.json(
      { error: statusErrors[session.status] },
      { status: 403 }
    );
  }

  // Ambil daftar kelas terdaftar untuk dropdown siswa
  let classes = [];
  if (session.school_id) {
    let classQuery = supabase
      .from('classes')
      .select('id, name, grade, academic_year, students(id, nis, full_name)')
      .eq('school_id', session.school_id)
      .order('name');

    if (Array.isArray(session.class_ids) && session.class_ids.length > 0) {
      classQuery = classQuery.in('id', session.class_ids);
    }

    const { data: classData } = await classQuery;
    if (classData && classData.length > 0) {
      classes = classData;
    }
  }

  // Info kebijakan agar halaman masuk bisa memberi arahan sebelum siswa mengisi data
  const policy = session.security_policy || {};
  let androidAppUrl = null;
  if (policy.require_android && session.school_id) {
    const { data: school } = await supabase
      .from('schools')
      .select('settings')
      .eq('id', session.school_id)
      .maybeSingle();
    androidAppUrl = school?.settings?.android_app_url || null;
  }

  return NextResponse.json({
    id: session.id,
    title: session.title,
    duration: session.duration_minutes,
    status: session.status,
    classes: classes,
    requireAndroid: Boolean(policy.require_android),
    strictRoster: Boolean(policy.strict_roster),
    androidAppUrl,
  });
}

export async function POST(request) {
  try {
    const { examCode } = await request.json();
    return await checkExam(examCode);
  } catch (err) {
    console.error('Check exam error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan server.' },
      { status: 500 }
    );
  }
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    return await checkExam(searchParams.get('code') || searchParams.get('examCode'));
  } catch (err) {
    console.error('Check exam GET error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan server.' },
      { status: 500 }
    );
  }
}
