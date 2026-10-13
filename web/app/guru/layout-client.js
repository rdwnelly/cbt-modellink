'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';
import styles from './layout.module.css';

const LogoSVG = ({ id = 'gradDash' }) => (
  <svg width="28" height="28" viewBox="0 0 28 28" fill="none" style={{ flexShrink: 0 }}>
    <rect width="28" height="28" rx="8" fill={`url(#${id})`} />
    <path d="M8 10h12M8 14h8M8 18h10" stroke="white" strokeWidth="2" strokeLinecap="round" />
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="28" y2="28">
        <stop stopColor="#3b82f6" />
        <stop offset="1" stopColor="#14c4a0" />
      </linearGradient>
    </defs>
  </svg>
);

const DashboardIcon = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
    <rect x="2" y="2" width="7" height="7" rx="1.5" />
    <rect x="11" y="2" width="7" height="7" rx="1.5" />
    <rect x="2" y="11" width="7" height="7" rx="1.5" />
    <rect x="11" y="11" width="7" height="7" rx="1.5" />
  </svg>
);

const ExamIcon = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
    <rect x="3" y="3" width="14" height="14" rx="2" />
    <path d="M3 7h14M7 7v10" strokeLinecap="round" />
  </svg>
);

const ReportIcon = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
    <path d="M5 15V9M10 15V4M15 15V8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const CardIcon = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
    <rect x="2.5" y="4" width="15" height="12" rx="2" />
    <path d="M2.5 8h15M6 12h3M12 12h2" strokeLinecap="round" />
  </svg>
);

const UserIcon = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
    <circle cx="10" cy="7" r="3" />
    <path d="M4 17c0-3.3 2.7-5 6-5s6 1.7 6 5" strokeLinecap="round" />
  </svg>
);

const ClassIcon = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
    <path d="M3 5l7-3 7 3v8l-7 3-7-3V5z" />
    <path d="M10 8v7M3 5l7 3 7-3" strokeLinecap="round" />
  </svg>
);

const SettingsIcon = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
    <circle cx="10" cy="10" r="3" />
    <path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.6 4.6l1.4 1.4M14 14l1.4 1.4M4.6 15.4l1.4-1.4M14 6l1.4-1.4" strokeLinecap="round" />
  </svg>
);

const HamburgerIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <path d="M2 4h14M2 9h14M2 14h14" />
  </svg>
);

const CloseIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M3 3l10 10M13 3L3 13" />
  </svg>
);

function NavItem({ href, icon: Icon, children, pathname, onClick }) {
  const isActive = pathname === href || (href.length > 1 && pathname?.startsWith(href));
  return (
    <Link
      href={href}
      className={`${styles.navItem} ${isActive ? styles.active : ''}`}
      onClick={onClick}
      aria-current={isActive ? 'page' : undefined}
    >
      <Icon />
      <span>{children}</span>
    </Link>
  );
}

export default function GuruLayoutClient({ profile, initials, children }) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [prevPathname, setPrevPathname] = useState(pathname);

  // Tutup drawer saat pindah halaman (penyesuaian state saat render, tanpa effect)
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setDrawerOpen(false);
  }

  // Prevent body scroll when drawer open
  useEffect(() => {
    document.body.style.overflow = drawerOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [drawerOpen]);

  return (
    <div className={styles.dashboardLayout}>
      {/* Sidebar (handles both desktop & mobile drawer via CSS) */}
      <aside className={`${styles.sidebar} ${drawerOpen ? styles.open : ''}`}>
        <div className={styles.sidebarHeader}>
          <Link href="/" className={styles.sidebarLogo} onClick={() => setDrawerOpen(false)}>
            <LogoSVG id="gradDashGuru" />
            <span>CBT E School</span>
          </Link>
          <button
            className={styles.sidebarClose}
            onClick={() => setDrawerOpen(false)}
            aria-label="Tutup menu"
          >
            <CloseIcon />
          </button>
        </div>

        <nav className={styles.sidebarNav}>
          <div className={styles.navSection}>
            <span className={styles.navSectionTitle}>Menu Utama</span>
            <NavItem href="/guru/dashboard" icon={DashboardIcon} pathname={pathname} onClick={() => setDrawerOpen(false)}>Dashboard</NavItem>
            <NavItem href="/guru/sesi" icon={ExamIcon} pathname={pathname} onClick={() => setDrawerOpen(false)}>Sesi Ujian</NavItem>
            <NavItem href="/guru/kartu-ujian" icon={CardIcon} pathname={pathname} onClick={() => setDrawerOpen(false)}>Kartu Ujian</NavItem>
            <NavItem href="/guru/laporan" icon={ReportIcon} pathname={pathname} onClick={() => setDrawerOpen(false)}>Laporan</NavItem>
          </div>

          {profile.role === 'admin' && (
            <div className={styles.navSection}>
              <span className={styles.navSectionTitle}>Admin</span>
              <NavItem href="/admin/pengguna" icon={UserIcon} pathname={pathname} onClick={() => setDrawerOpen(false)}>Pengguna</NavItem>
              <NavItem href="/admin/kelas" icon={ClassIcon} pathname={pathname} onClick={() => setDrawerOpen(false)}>Kelas</NavItem>
              <NavItem href="/admin/pengaturan" icon={SettingsIcon} pathname={pathname} onClick={() => setDrawerOpen(false)}>Pengaturan</NavItem>
            </div>
          )}
        </nav>

        <div className={styles.sidebarFooter}>
          <div className={styles.userInfo}>
            <div className={styles.userAvatar}>{initials}</div>
            <div className={styles.userDetails}>
              <span className={styles.userName}>{profile.full_name}</span>
              <span className={styles.userRole}>{profile.role === 'admin' ? 'Administrator' : 'Guru'}</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile overlay backdrop */}
      {drawerOpen && (
        <div
          className={styles.sidebarOverlay}
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Main Content */}
      <main className={styles.mainContent}>
        {/* Mobile Top Bar */}
        <header className={styles.mobileHeader}>
          <button
            className={styles.hamburgerBtn}
            onClick={() => setDrawerOpen(true)}
            aria-label="Buka menu navigasi"
          >
            <HamburgerIcon />
          </button>
          <Link href="/" className={styles.mobileHeaderLogo}>
            <LogoSVG id="gradMobileTop" />
            <span>CBT E School</span>
          </Link>
          <div className={styles.userAvatar} style={{ width: 32, height: 32, fontSize: '11px' }}>
            {initials}
          </div>
        </header>

        {children}

        {/* Mobile Bottom Navigation */}
        <nav className={styles.mobileBottomNav}>
          <Link
            href="/guru/dashboard"
            className={`${styles.mobileNavItem} ${pathname === '/guru/dashboard' ? styles.active : ''}`}
          >
            <div className={styles.mobileNavIconWrap}><DashboardIcon /></div>
            <span>Dashboard</span>
          </Link>
          <Link
            href="/guru/sesi"
            className={`${styles.mobileNavItem} ${pathname?.startsWith('/guru/sesi') ? styles.active : ''}`}
          >
            <div className={styles.mobileNavIconWrap}><ExamIcon /></div>
            <span>Sesi</span>
          </Link>
          <Link
            href="/guru/laporan"
            className={`${styles.mobileNavItem} ${pathname?.startsWith('/guru/laporan') ? styles.active : ''}`}
          >
            <div className={styles.mobileNavIconWrap}><ReportIcon /></div>
            <span>Laporan</span>
          </Link>
          {profile.role === 'admin' && (
            <Link
              href="/admin/pengaturan"
              className={`${styles.mobileNavItem} ${pathname?.startsWith('/admin') ? styles.active : ''}`}
            >
              <div className={styles.mobileNavIconWrap}><SettingsIcon /></div>
              <span>Admin</span>
            </Link>
          )}
        </nav>
      </main>
    </div>
  );
}
