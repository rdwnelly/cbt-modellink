import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff } from '@/lib/auth';

// GET: Ambil daftar kelas terdaftar untuk dropdown pilihan siswa & administrasi
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const examCode = searchParams.get('examCode') || searchParams.get('code');

    const supabase = createAdminClient();

    let targetSchoolId = null;
    let allowedClassIds = null;

    if (examCode) {
      // Akses publik (siswa): hanya kelas yang ditugaskan ke ujian aktif dengan kode tersebut
      const { data: exam } = await supabase
        .from('exam_sessions')
        .select('id, school_id, class_ids, status')
        .eq('exam_code', examCode.toUpperCase().trim())
        .maybeSingle();

      if (!exam || !['active', 'paused'].includes(exam.status)) {
        return NextResponse.json({ classes: [] });
      }

      targetSchoolId = exam.school_id;
      if (Array.isArray(exam.class_ids) && exam.class_ids.length > 0) {
        allowedClassIds = exam.class_ids;
      }
    } else {
      // Tanpa kode ujian, data kelas & siswa hanya untuk guru / admin di sekolahnya sendiri
      const auth = await requireStaff(request);
      if (auth.error) return auth.error;
      targetSchoolId = auth.schoolId;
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
