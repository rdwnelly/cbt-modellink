import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

// GET: Ambil daftar kelas terdaftar untuk dropdown pilihan siswa & administrasi
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const examCode = searchParams.get('examCode') || searchParams.get('code');
    const schoolId = searchParams.get('schoolId');

    const supabase = createAdminClient();

    let targetSchoolId = schoolId;
    let allowedClassIds = null;

    // Jika ada kode ujian, prioritaskan kelas yang ditugaskan ke ujian tersebut
    if (examCode) {
      const { data: exam } = await supabase
        .from('exam_sessions')
        .select('id, school_id, class_ids')
        .eq('exam_code', examCode.toUpperCase().trim())
        .single();

      if (exam) {
        targetSchoolId = exam.school_id;
        if (Array.isArray(exam.class_ids) && exam.class_ids.length > 0) {
          allowedClassIds = exam.class_ids;
        }
      }
    }

    // Jika targetSchoolId belum ditentukan, ambil sekolah pertama yang aktif
    if (!targetSchoolId) {
      const { data: defaultSchool } = await supabase
        .from('schools')
        .select('id')
        .limit(1)
        .single();
      targetSchoolId = defaultSchool?.id || 'a0000000-0000-0000-0000-000000000001';
    }

    // Query daftar kelas beserta siswa terdaftar
    let query = supabase
      .from('classes')
      .select('id, name, grade, academic_year, students(id, nis, full_name)')
      .eq('school_id', targetSchoolId)
      .order('name');

    if (allowedClassIds && allowedClassIds.length > 0) {
      query = query.in('id', allowedClassIds);
    }

    const { data: classes, error } = await query;

    if (error) {
      console.error('Error fetching classes:', error);
      return NextResponse.json({ error: 'Gagal mengambil data kelas.' }, { status: 500 });
    }

    return NextResponse.json({
      classes: classes || [],
    });
  } catch (err) {
    console.error('API /api/kelas error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
