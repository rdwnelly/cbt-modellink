import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export const DEFAULT_SCHOOL_ID = 'a0000000-0000-0000-0000-000000000001';
export const SUPERADMIN_EMAIL = 'superadmin@gmail.com';

/**
 * Ambil user yang sedang login dari header Bearer (mobile / script) atau cookie sesi (web).
 */
export async function getAuthUser(request) {
  const authHeader = request?.headers?.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7).trim();
    const { data: userData } = await createAdminClient().auth.getUser(token);
    if (userData?.user) return userData.user;
  }

  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  return userData?.user || null;
}

/**
 * Pastikan pemanggil adalah Guru / Admin aktif.
 * Akun siswa (dibuat otomatis saat masuk ujian) tidak memiliki profil, sehingga ditolak di sini.
 *
 * Mengembalikan { user, profile, schoolId, isAdmin } jika lolos,
 * atau { error: NextResponse } jika ditolak.
 */
export async function requireStaff(request, { adminOnly = false } = {}) {
  const user = await getAuthUser(request);
  if (!user) {
    return { error: NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 }) };
  }

  const { data: profile } = await createAdminClient()
    .from('profiles')
    .select('id, school_id, role, full_name, email, is_active')
    .eq('id', user.id)
    .single();

  if (!profile || !['guru', 'admin'].includes(profile.role) || profile.is_active === false) {
    return { error: NextResponse.json({ error: 'Akses ditolak. Hanya guru atau admin aktif.' }, { status: 403 }) };
  }

  if (adminOnly && profile.role !== 'admin') {
    return { error: NextResponse.json({ error: 'Akses ditolak. Peran administrator diperlukan.' }, { status: 403 }) };
  }

  return {
    user,
    profile,
    schoolId: profile.school_id || DEFAULT_SCHOOL_ID,
    isAdmin: profile.role === 'admin',
  };
}
