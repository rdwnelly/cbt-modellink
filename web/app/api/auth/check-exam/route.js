import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(request) {
  try {
    const { examCode } = await request.json();

    if (!examCode || examCode.length < 4) {
      return NextResponse.json(
        { error: 'Kode ujian tidak valid.' },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();

    // Cari sesi ujian berdasarkan kode
    const { data: session, error } = await supabase
      .from('exam_sessions')
      .select('id, title, duration_minutes, status, start_time, school_id, class_ids')
      .eq('exam_code', examCode.toUpperCase())
      .single();

    if (error || !session) {
      return NextResponse.json(
        { error: 'Kode ujian tidak ditemukan. Periksa kembali kode yang Anda masukkan.' },
        { status: 404 }
      );
    }

    if (session.status === 'draft') {
      return NextResponse.json(
        { error: 'Ujian belum dimulai. Tunggu instruksi dari guru Anda.' },
        { status: 403 }
      );
    }

    if (session.status === 'ended') {
      return NextResponse.json(
        { error: 'Ujian sudah berakhir.' },
        { status: 403 }
      );
    }

    if (session.status === 'paused') {
      return NextResponse.json(
        { error: 'Ujian sedang dijeda. Tunggu guru melanjutkan ujian.' },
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

    return NextResponse.json({
      id: session.id,
      title: session.title,
      duration: session.duration_minutes,
      status: session.status,
      classes: classes,
    });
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
    const examCode = searchParams.get('code') || searchParams.get('examCode');

    if (!examCode || examCode.length < 4) {
      return NextResponse.json(
        { error: 'Kode ujian tidak valid.' },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();

    const { data: session, error } = await supabase
      .from('exam_sessions')
      .select('id, title, duration_minutes, status, start_time, school_id, class_ids')
      .eq('exam_code', examCode.toUpperCase())
      .single();

    if (error || !session) {
      return NextResponse.json(
        { error: 'Kode ujian tidak ditemukan. Periksa kembali kode yang Anda masukkan.' },
        { status: 404 }
      );
    }

    if (session.status === 'draft') {
      return NextResponse.json(
        { error: 'Ujian belum dimulai. Tunggu instruksi dari guru Anda.' },
        { status: 403 }
      );
    }

    if (session.status === 'ended') {
      return NextResponse.json(
        { error: 'Ujian sudah berakhir.' },
        { status: 403 }
      );
    }

    if (session.status === 'paused') {
      return NextResponse.json(
        { error: 'Ujian sedang dijeda. Tunggu guru melanjutkan ujian.' },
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

    return NextResponse.json({
      id: session.id,
      title: session.title,
      duration: session.duration_minutes,
      status: session.status,
      classes: classes,
    });
  } catch (err) {
    console.error('Check exam GET error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan server.' },
      { status: 500 }
    );
  }
}

