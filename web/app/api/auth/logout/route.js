import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST() {
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } catch (error) {
    console.error('Logout error on server:', error);
  }
  return NextResponse.json({ success: true, message: 'Berhasil keluar.' });
}
