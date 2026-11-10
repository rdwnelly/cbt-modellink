'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import styles from './layout.module.css';

import {
  LogoSVG,
  LogoutIcon,
  DashboardIcon,
  ExamIcon,
  ReportIcon,
  CardIcon,
  UserIcon,
  ClassIcon,
  SettingsIcon,
  HamburgerIcon,
  CloseIcon,
} from '@/components/dashboardIcons';
import MobileBottomNav from '@/components/MobileBottomNav';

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
      if (typeof window !== 'undefined') {
        try {
          localStorage.clear();
          sessionStorage.clear();
        } catch {}
      }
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

        <MobileBottomNav
          pathname={pathname}
          role={profile.role}
          onOpenMenu={() => setDrawerOpen(true)}
        />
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
