import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff, DEFAULT_SCHOOL_ID, SUPERADMIN_EMAIL } from '@/lib/auth';

// GET: Ambil seluruh daftar pengguna (Guru & Admin)
export async function GET(request) {
  try {
    const auth = await requireStaff(request, { adminOnly: true });
    if (auth.error) return auth.error;

    const admin = createAdminClient();
    const schoolId = auth.schoolId;

    // Ambil data profil
    const { data: profiles, error } = await admin
      .from('profiles')
      .select(`
        id,
        school_id,
        full_name,
        email,
        role,
        is_active,
        created_at,
        updated_at
      `)
      .eq('school_id', schoolId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Fetch profiles error:', error);
      return NextResponse.json({ error: 'Gagal memuat daftar pengguna.' }, { status: 500 });
    }

    // Ambil jumlah sesi ujian yang dibuat masing-masing guru
    const { data: sessions } = await admin
      .from('exam_sessions')
      .select('id, teacher_id')
      .eq('school_id', schoolId);

    const sessionCountMap = new Map();
    (sessions || []).forEach(s => {
      if (s.teacher_id) {
        sessionCountMap.set(s.teacher_id, (sessionCountMap.get(s.teacher_id) || 0) + 1);
      }
    });

    const usersWithStats = (profiles || []).map(p => ({
      ...p,
      exam_session_count: sessionCountMap.get(p.id) || 0,
      is_superadmin: p.email === SUPERADMIN_EMAIL,
    }));

    return NextResponse.json({ users: usersWithStats });
  } catch (err) {
    console.error('User management GET error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}

// POST: Buat akun Guru / Administrator baru
export async function POST(request) {
  try {
    const auth = await requireStaff(request, { adminOnly: true });
    if (auth.error) return auth.error;

    const body = await request.json();
    const fullName = (body.fullName || body.full_name || '').trim();
    const email = (body.email || '').trim().toLowerCase();
    const password = (body.password || '').trim();
    const role = body.role === 'admin' ? 'admin' : 'guru';

    if (!fullName || !email || !password) {
      return NextResponse.json({ error: 'Nama lengkap, email, dan kata sandi wajib diisi.' }, { status: 400 });
    }

    if (password.length < 6) {
      return NextResponse.json({ error: 'Kata sandi minimal 6 karakter.' }, { status: 400 });
    }

    const admin = createAdminClient();
    const schoolId = auth.schoolId;

    // 1. Buat pengguna di Supabase Auth
    const { data: authData, error: authError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, role },
    });

    if (authError) {
      console.error('Create user auth error:', authError);
      if (authError.message.includes('already been registered')) {
        return NextResponse.json({ error: 'Email sudah terdaftar di sistem.' }, { status: 409 });
      }
      return NextResponse.json({ error: 'Gagal membuat akun: ' + authError.message }, { status: 500 });
    }

    // 2. Buat profil di tabel profiles
    const { data: newProfile, error: profileError } = await admin
      .from('profiles')
      .insert({
        id: authData.user.id,
        school_id: schoolId,
        full_name: fullName,
        email,
        role,
        is_active: true,
      })
      .select()
      .single();

    if (profileError) {
      console.error('Create user profile error:', profileError);
      // Rollback: hapus akun auth agar email dapat didaftarkan ulang
      await admin.auth.admin.deleteUser(authData.user.id);
      return NextResponse.json({ error: 'Gagal menyimpan profil pengguna.' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      user: {
        ...newProfile,
        exam_session_count: 0,
        is_superadmin: false,
      },
    }, { status: 201 });
  } catch (err) {
    console.error('User management POST error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
