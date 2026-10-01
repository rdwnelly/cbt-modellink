import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

async function getAuthAdmin(request) {
  const admin = createAdminClient();
  let user = null;

  const authHeader = request.headers.get('Authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.replace('Bearer ', '').trim();
    const { data: userData } = await admin.auth.getUser(token);
    user = userData?.user;
  }

  if (!user) {
    const supabase = await createClient();
    const { data: userData } = await supabase.auth.getUser();
    user = userData?.user;
  }

  if (!user) return null;

  const { data: profile } = await admin
    .from('profiles')
    .select('id, school_id, role, full_name, email')
    .eq('id', user.id)
    .single();

  if (!profile || profile.role !== 'admin') {
    return null;
  }

  return { user, profile };
}

// PUT: Perbarui data profil, ganti peran, ubah status aktif/nonaktif, atau ganti kata sandi
export async function PUT(request, { params }) {
  try {
    const { id } = await params;
    const auth = await getAuthAdmin(request);

    if (!auth) {
      return NextResponse.json(
        { error: 'Akses ditolak. Hanya administrator yang dapat memperbarui pengguna.' },
        { status: 403 }
      );
    }

    const admin = createAdminClient();

    // Cek target user
    const { data: targetUser, error: findError } = await admin
      .from('profiles')
      .select('*')
      .eq('id', id)
      .single();

    if (findError || !targetUser) {
      return NextResponse.json({ error: 'Pengguna tidak ditemukan.' }, { status: 404 });
    }

    const body = await request.json();
    const fullName = body.fullName !== undefined ? body.fullName.trim() : (body.full_name !== undefined ? body.full_name.trim() : targetUser.full_name);
    const email = body.email !== undefined ? body.email.trim().toLowerCase() : targetUser.email;
    let role = body.role !== undefined ? body.role : targetUser.role;
    let isActive = body.isActive !== undefined ? Boolean(body.isActive) : (body.is_active !== undefined ? Boolean(body.is_active) : targetUser.is_active);
    const newPassword = body.password ? String(body.password).trim() : null;

    // Proteksi akun Superadmin
    if (targetUser.email === 'superadmin@gmail.com') {
      role = 'admin'; // Superadmin tidak boleh di-downgrade
      isActive = true; // Superadmin tidak boleh dinonaktifkan
    }

    // 1. Update Auth data jika ada email/password baru
    const authUpdates = {};
    if (email && email !== targetUser.email) {
      authUpdates.email = email;
    }
    if (newPassword) {
      if (newPassword.length < 6) {
        return NextResponse.json({ error: 'Kata sandi baru minimal 6 karakter.' }, { status: 400 });
      }
      authUpdates.password = newPassword;
    }
    authUpdates.user_metadata = { full_name: fullName, role };

    const { error: authUpdateError } = await admin.auth.admin.updateUserById(id, authUpdates);
    if (authUpdateError) {
      console.error('Update auth user error:', authUpdateError);
      return NextResponse.json({ error: 'Gagal memperbarui autentikasi: ' + authUpdateError.message }, { status: 500 });
    }

    // 2. Update tabel profiles
    const { data: updatedProfile, error: profileUpdateError } = await admin
      .from('profiles')
      .update({
        full_name: fullName,
        email,
        role,
        is_active: isActive,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (profileUpdateError) {
      console.error('Update profile error:', profileUpdateError);
      return NextResponse.json({ error: 'Gagal memperbarui profil pengguna.' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      user: {
        ...updatedProfile,
        is_superadmin: updatedProfile.email === 'superadmin@gmail.com',
      },
    });
  } catch (err) {
    console.error('User management PUT error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}

// DELETE: Hapus akun pengguna secara permanen
export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    const auth = await getAuthAdmin(request);

    if (!auth) {
      return NextResponse.json(
        { error: 'Akses ditolak. Hanya administrator yang dapat menghapus pengguna.' },
        { status: 403 }
      );
    }

    // Tidak boleh menghapus diri sendiri
    if (id === auth.user.id) {
      return NextResponse.json(
        { error: 'Anda tidak dapat menghapus akun Anda sendiri yang sedang aktif.' },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    // Cek target user
    const { data: targetUser, error: findError } = await admin
      .from('profiles')
      .select('*')
      .eq('id', id)
      .single();

    if (findError || !targetUser) {
      return NextResponse.json({ error: 'Pengguna tidak ditemukan.' }, { status: 404 });
    }

    // Proteksi akun Superadmin
    if (targetUser.email === 'superadmin@gmail.com') {
      return NextResponse.json(
        { error: 'Akun Administrator Resmi (Super Admin) dilindungi dan tidak dapat dihapus.' },
        { status: 403 }
      );
    }

    // 1. Bersihkan referensi foreign key di tokens dan reset_logs jika ada
    await admin.from('tokens').delete().eq('teacher_id', id);
    await admin.from('reset_logs').delete().eq('teacher_id', id);

    // 2. Hapus profil dari tabel profiles
    const { error: profileDeleteError } = await admin
      .from('profiles')
      .delete()
      .eq('id', id);

    if (profileDeleteError) {
      console.error('Profile delete error:', profileDeleteError);
      return NextResponse.json({ error: 'Gagal menghapus profil: ' + profileDeleteError.message }, { status: 500 });
    }

    // 3. Hapus pengguna dari Supabase Auth
    const { error: authDeleteError } = await admin.auth.admin.deleteUser(id);
    if (authDeleteError) {
      console.error('Auth user delete error:', authDeleteError);
      // Profil sudah terhapus, abaikan jika auth sudah tidak ada
    }

    return NextResponse.json({ success: true, message: `Akun ${targetUser.full_name} berhasil dihapus.` });
  } catch (err) {
    console.error('User management DELETE error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server.' }, { status: 500 });
  }
}
