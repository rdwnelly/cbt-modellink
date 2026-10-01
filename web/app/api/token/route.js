import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { generateCode } from '@/lib/utils';

async function getAuthUser(request) {
  const admin = createAdminClient();
  const authHeader = request?.headers?.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    const { data: userData } = await admin.auth.getUser(token);
    if (userData?.user) return userData.user;
  }

  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  return userData?.user || null;
}

// GET: Daftar token untuk sesi ujian
export async function GET(request) {
  try {
    const user = await getAuthUser(request);

    if (!user) {
      return NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 });
    }

    const admin = createAdminClient();
    const { searchParams } = new URL(request.url);
    const examSessionId = searchParams.get('examSessionId');

    let query = admin
      .from('tokens')
      .select('*, student_sessions(student_name, student_class)')
      .order('created_at', { ascending: false });

    if (examSessionId) {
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
    const user = await getAuthUser(request);

    if (!user) {
      return NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 });
    }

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

    const code = generateCode(8);
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + (expiresInMinutes || 10));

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
