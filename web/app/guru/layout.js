import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import styles from './layout.module.css';

export const metadata = {
  title: 'Dashboard Guru — CBT E School',
};

export default async function GuruLayout({ children }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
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
    <div className={styles.dashboardLayout}>
      {/* Sidebar */}
      <aside className={styles.sidebar}>
        <div className={styles.sidebarHeader}>
          <Link href="/" className={styles.sidebarLogo}>
            <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
              <rect width="28" height="28" rx="8" fill="url(#gradDash)" />
              <path d="M8 10h12M8 14h8M8 18h10" stroke="white" strokeWidth="2" strokeLinecap="round" />
              <defs>
                <linearGradient id="gradDash" x1="0" y1="0" x2="28" y2="28">
                  <stop stopColor="#1a7fd4" />
                  <stop offset="1" stopColor="#14c4a0" />
                </linearGradient>
              </defs>
            </svg>
            <span>CBT E School</span>
          </Link>
        </div>

        <nav className={styles.sidebarNav}>
          <div className={styles.navSection}>
            <span className={styles.navSectionTitle}>Menu Utama</span>
            <Link href="/guru/dashboard" className={styles.navItem}>
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="2" y="2" width="7" height="7" rx="2" />
                <rect x="11" y="2" width="7" height="7" rx="2" />
                <rect x="2" y="11" width="7" height="7" rx="2" />
                <rect x="11" y="11" width="7" height="7" rx="2" />
              </svg>
              Dashboard
            </Link>
            <Link href="/guru/sesi" className={styles.navItem}>
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M4 4h12v12H4z" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M4 8h12M8 8v8" strokeLinecap="round" />
              </svg>
              Sesi Ujian
            </Link>
            <Link href="/guru/laporan" className={styles.navItem}>
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M6 16V10M10 16V4M14 16V8" strokeLinecap="round" />
              </svg>
              Laporan
            </Link>
          </div>

          {profile.role === 'admin' && (
            <div className={styles.navSection}>
              <span className={styles.navSectionTitle}>Admin</span>
              <Link href="/admin/pengguna" className={styles.navItem}>
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <circle cx="10" cy="7" r="3" />
                  <path d="M4 17c0-3 3-5 6-5s6 2 6 5" />
                </svg>
                Pengguna
              </Link>
              <Link href="/admin/kelas" className={styles.navItem}>
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M3 5l7-3 7 3v8l-7 3-7-3V5z" />
                  <path d="M10 8v7M3 5l7 3 7-3" />
                </svg>
                Kelas
              </Link>
              <Link href="/admin/pengaturan" className={styles.navItem}>
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <circle cx="10" cy="10" r="3" />
                  <path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.2 4.2l1.4 1.4M14.4 14.4l1.4 1.4M4.2 15.8l1.4-1.4M14.4 5.6l1.4-1.4" />
                </svg>
                Pengaturan
              </Link>
            </div>
          )}
        </nav>

        <div className={styles.sidebarFooter}>
          <div className={styles.userInfo}>
            <div className={styles.userAvatar}>{initials}</div>
            <div className={styles.userDetails}>
              <span className={styles.userName}>{profile.full_name}</span>
              <span className={styles.userRole}>
                {profile.role === 'admin' ? 'Administrator' : 'Guru'}
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className={styles.mainContent}>
        {children}
      </main>
    </div>
  );
}
