import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff, DEFAULT_SCHOOL_ID } from '@/lib/auth';
import { generateCode } from '@/lib/utils';

// Pastikan sesi ujian berada di sekolah yang sama dengan guru / admin pemanggil
async function findExamInSchool(admin, examSessionId, schoolId) {
  const { data: exam } = await admin
    .from('exam_sessions')
    .select('id, school_id')
    .eq('id', examSessionId)
    .maybeSingle();

  if (!exam || (exam.school_id || DEFAULT_SCHOOL_ID) !== schoolId) return null;
  return exam;
}

// GET: Daftar token untuk sesi ujian
export async function GET(request) {
  try {
    const auth = await requireStaff(request);
    if (auth.error) return auth.error;
    const { user, schoolId } = auth;

    const admin = createAdminClient();
    const { searchParams } = new URL(request.url);
    const examSessionId = searchParams.get('examSessionId');

    let query = admin
      .from('tokens')
      .select('*, student_sessions(student_name, student_class)')
      .order('created_at', { ascending: false });

    if (examSessionId) {
      if (!(await findExamInSchool(admin, examSessionId, schoolId))) {
        return NextResponse.json({ error: 'Sesi ujian tidak ditemukan.' }, { status: 404 });
      }
      query = query.eq('exam_session_id', examSessionId);
    } else {
      query = query.eq('teacher_id', user.id);
    }

    const { data: tokens, error } = await query;

    if (error) {
      console.error('Get tokens error:', error);
      return NextResponse.json({ error: 'Gagal mengambil data token.' }, { status: 500 });
    }

    return NextResponse.json({ tokens: tokens || [] });
  } catch (err) {
    console.error('Tokens error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}

// POST: Generate token baru
export async function POST(request) {
  try {
    const auth = await requireStaff(request);
    if (auth.error) return auth.error;
    const { user, schoolId } = auth;

    const admin = createAdminClient();
    const { examSessionId, studentSessionId, type, expiresInMinutes } = await request.json();

    if (!examSessionId || !type) {
      return NextResponse.json(
        { error: 'Sesi ujian dan jenis token wajib diisi.' },
        { status: 400 }
      );
    }

    const validTypes = ['unlock', 'exit', 'copy_paste_allow'];
    if (!validTypes.includes(type)) {
      return NextResponse.json(
        { error: 'Jenis token tidak valid.' },
        { status: 400 }
      );
    }

    if (!(await findExamInSchool(admin, examSessionId, schoolId))) {
      return NextResponse.json({ error: 'Sesi ujian tidak ditemukan.' }, { status: 404 });
    }

    if (studentSessionId) {
      const { data: studentSession } = await admin
        .from('student_sessions')
        .select('id')
        .eq('id', studentSessionId)
        .eq('exam_session_id', examSessionId)
        .maybeSingle();

      if (!studentSession) {
        return NextResponse.json({ error: 'Sesi siswa tidak ditemukan pada ujian ini.' }, { status: 404 });
      }
    }

    const validMinutes = Math.max(1, Math.min(1440, parseInt(expiresInMinutes, 10) || 10));
    const code = generateCode(8);
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + validMinutes);

    const { data: token, error } = await admin
      .from('tokens')
      .insert({
        exam_session_id: examSessionId,
        teacher_id: user.id,
        student_session_id: studentSessionId || null,
        code,
        type,
        expires_at: expiresAt.toISOString(),
      })
      .select()
      .single();

    if (error) {
      console.error('Create token error:', error);
      return NextResponse.json({ error: 'Gagal membuat token.' }, { status: 500 });
    }

    return NextResponse.json({ token }, { status: 201 });
  } catch (err) {
    console.error('Create token error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
