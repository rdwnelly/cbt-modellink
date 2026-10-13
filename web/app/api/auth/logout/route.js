import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(request) {
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } catch (error) {
    console.error('Logout error on server:', error);
  }

  const response = NextResponse.json({ success: true, message: 'Berhasil keluar.' });

  // Hapus semua cookies sesi Supabase / auth pada response headers
  const allCookies = request.cookies.getAll();
  allCookies.forEach((c) => {
    if (
      c.name.startsWith('sb-') ||
      c.name.includes('auth') ||
      c.name.includes('token') ||
      c.name.includes('session')
    ) {
      response.cookies.delete(c.name);
      response.cookies.set({
        name: c.name,
        value: '',
        path: '/',
        maxAge: 0,
        expires: new Date(0),
      });
    }
  });

  return response;
}
