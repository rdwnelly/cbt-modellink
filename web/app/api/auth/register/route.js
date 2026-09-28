import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(request) {
  try {
    // Check the request is from an admin
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 });
    }

    const { data: adminProfile } = await supabase
      .from('profiles')
      .select('role, school_id')
      .eq('id', user.id)
      .single();

    if (!adminProfile || adminProfile.role !== 'admin') {
      return NextResponse.json({ error: 'Hanya admin yang dapat menambah pengguna.' }, { status: 403 });
    }

    const { fullName, email, password, role } = await request.json();

    if (!fullName || !email || !password) {
      return NextResponse.json({ error: 'Semua field wajib diisi.' }, { status: 400 });
    }

    if (!['guru', 'admin'].includes(role)) {
      return NextResponse.json({ error: 'Peran tidak valid.' }, { status: 400 });
    }

    const admin = createAdminClient();

    // Create auth user
    const { data: authData, error: authError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, role },
    });

    if (authError) {
      console.error('Auth error:', authError);
      if (authError.message.includes('already been registered')) {
        return NextResponse.json({ error: 'Email sudah terdaftar.' }, { status: 409 });
      }
      return NextResponse.json({ error: 'Gagal membuat akun.' }, { status: 500 });
    }

    // Create profile
    const { error: profileError } = await admin
      .from('profiles')
      .insert({
        id: authData.user.id,
        school_id: adminProfile.school_id,
        full_name: fullName,
        email,
        role,
        is_active: true,
      });

    if (profileError) {
      console.error('Profile error:', profileError);
      // Rollback: delete auth user
      await admin.auth.admin.deleteUser(authData.user.id);
      return NextResponse.json({ error: 'Gagal membuat profil.' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      user: {
        id: authData.user.id,
        email,
        fullName,
        role,
      },
    }, { status: 201 });
  } catch (err) {
    console.error('Register error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
