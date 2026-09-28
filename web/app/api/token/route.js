import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { generateCode } from '@/lib/utils';

// GET: Daftar token untuk sesi ujian
export async function GET(request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const examSessionId = searchParams.get('examSessionId');

    let query = supabase
      .from('tokens')
      .select('*, student_sessions(student_name, student_class)')
      .eq('teacher_id', user.id)
      .order('created_at', { ascending: false });

    if (examSessionId) {
      query = query.eq('exam_session_id', examSessionId);
    }

    const { data: tokens, error } = await query;

    if (error) {
      console.error('Get tokens error:', error);
      return NextResponse.json({ error: 'Gagal mengambil data token.' }, { status: 500 });
    }

    return NextResponse.json({ tokens });
  } catch (err) {
    console.error('Tokens error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}

// POST: Generate token baru
export async function POST(request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 });
    }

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

    const code = generateCode(8);
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + (expiresInMinutes || 10));

    const { data: token, error } = await supabase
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
