import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff, DEFAULT_SCHOOL_ID, SUPERADMIN_EMAIL } from '@/lib/auth';

// PUT: Perbarui data profil, ganti peran, ubah status aktif/nonaktif, atau ganti kata sandi
export async function PUT(request, { params }) {
  try {
    const { id } = await params;
    const auth = await requireStaff(request, { adminOnly: true });

    if (auth.error) return auth.error;

    const admin = createAdminClient();

    // Cek target user
    const { data: targetUser, error: findError } = await admin
      .from('profiles')
      .select('*')
      .eq('id', id)
      .single();

    if (findError || !targetUser || (targetUser.school_id || DEFAULT_SCHOOL_ID) !== auth.schoolId) {
      return NextResponse.json({ error: 'Pengguna tidak ditemukan.' }, { status: 404 });
    }

    const body = await request.json();
    const fullName = body.fullName !== undefined ? body.fullName.trim() : (body.full_name !== undefined ? body.full_name.trim() : targetUser.full_name);
    const email = body.email !== undefined ? body.email.trim().toLowerCase() : targetUser.email;
    let role = body.role !== undefined ? body.role : targetUser.role;
    if (!['guru', 'admin'].includes(role)) {
      return NextResponse.json({ error: 'Peran tidak valid.' }, { status: 400 });
    }
    let isActive = body.isActive !== undefined ? Boolean(body.isActive) : (body.is_active !== undefined ? Boolean(body.is_active) : targetUser.is_active);
    const newPassword = body.password ? String(body.password).trim() : null;

    if (!fullName || !email) {
      return NextResponse.json({ error: 'Nama lengkap dan email wajib diisi.' }, { status: 400 });
    }

    // Admin tidak boleh menurunkan peran atau menonaktifkan akunnya sendiri (cegah terkunci dari sistem)
    if (id === auth.user.id) {
      role = 'admin';
      isActive = true;
    }

    // Proteksi akun Superadmin
    if (targetUser.email === SUPERADMIN_EMAIL) {
      role = 'admin'; // Superadmin tidak boleh di-downgrade
      isActive = true; // Superadmin tidak boleh dinonaktifkan

      // Email superadmin adalah identitas proteksinya, sehingga tidak boleh diubah
      if (email !== targetUser.email) {
        return NextResponse.json({ error: 'Email akun Super Admin tidak dapat diubah.' }, { status: 403 });
      }
      // Hanya Super Admin sendiri yang boleh mengganti kata sandinya
      if (newPassword && auth.user.id !== targetUser.id) {
        return NextResponse.json({ error: 'Kata sandi Super Admin hanya dapat diganti oleh pemilik akun.' }, { status: 403 });
      }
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
        is_superadmin: updatedProfile.email === SUPERADMIN_EMAIL,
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
    const auth = await requireStaff(request, { adminOnly: true });

    if (auth.error) return auth.error;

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

    if (findError || !targetUser || (targetUser.school_id || DEFAULT_SCHOOL_ID) !== auth.schoolId) {
      return NextResponse.json({ error: 'Pengguna tidak ditemukan.' }, { status: 404 });
    }

    // Proteksi akun Superadmin
    if (targetUser.email === SUPERADMIN_EMAIL) {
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
