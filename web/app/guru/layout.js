import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import GuruLayoutClient from './layout-client';

export const metadata = {
  title: 'Dashboard Guru — CBT E School',
};

export default async function GuruLayout({ children }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login?redirect=/guru/dashboard');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, role, email')
    .eq('id', user.id)
    .single();

  if (!profile) {
    redirect('/login');
  }

  const initials = profile.full_name
    ? profile.full_name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)
    : '??';

  return (
    <GuruLayoutClient profile={profile} initials={initials}>
      {children}
    </GuruLayoutClient>
  );
}
