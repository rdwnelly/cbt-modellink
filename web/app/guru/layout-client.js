'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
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

const LogoutIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <polyline points="16 17 21 12 16 7" />
    <line x1="21" y1="12" x2="9" y2="12" />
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
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      window.location.href = '/login';
    }
  };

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
            <button
              type="button"
              onClick={() => setShowLogoutModal(true)}
              className={styles.logoutIconBtn}
              title="Keluar dari akun"
              aria-label="Keluar dari akun"
            >
              <LogoutIcon size={16} />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowLogoutModal(true)}
            className={styles.logoutBtn}
            disabled={loggingOut}
          >
            <LogoutIcon size={14} />
            <span>{loggingOut ? 'Memproses...' : 'Keluar Akun'}</span>
          </button>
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div className={styles.userAvatar} style={{ width: 32, height: 32, fontSize: '11px' }}>
              {initials}
            </div>
            <button
              type="button"
              onClick={() => setShowLogoutModal(true)}
              className={styles.mobileLogoutBtn}
              title="Keluar akun"
              aria-label="Keluar akun"
            >
              <LogoutIcon size={16} />
            </button>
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

      {/* Logout Confirmation Modal */}
      {showLogoutModal && (
        <div className="modal-backdrop" onClick={() => !loggingOut && setShowLogoutModal(false)}>
          <div className="modal" style={{ maxWidth: '400px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal__header">
              <h3 className="modal__title">Konfirmasi Keluar</h3>
              <button
                className="modal__close"
                onClick={() => setShowLogoutModal(false)}
                disabled={loggingOut}
                aria-label="Tutup"
              >
                <CloseIcon />
              </button>
            </div>
            <div className="modal__body" style={{ textAlign: 'center', paddingTop: '8px' }}>
              <div className={styles.logoutModalIcon}>
                <LogoutIcon size={24} />
              </div>
              <p style={{ margin: '0 0 8px 0', fontSize: 'var(--text-base)', fontWeight: 600 }}>
                Apakah Anda yakin ingin keluar?
              </p>
              <p style={{ margin: '0 0 24px 0', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
                Sesi Anda sebagai <strong>{profile.full_name}</strong> akan diakhiri.
              </p>
              <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => setShowLogoutModal(false)}
                  disabled={loggingOut}
                  style={{ flex: 1 }}
                >
                  Batal
                </button>
                <button
                  type="button"
                  className="btn btn--danger"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  style={{ flex: 1 }}
                >
                  {loggingOut ? 'Memproses...' : 'Ya, Keluar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
