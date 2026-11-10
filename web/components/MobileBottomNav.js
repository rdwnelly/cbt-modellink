'use client';

import Link from 'next/link';
import {
  DashboardIcon,
  ExamIcon,
  ReportIcon,
  CardIcon,
  UserIcon,
  ClassIcon,
  HamburgerIcon,
} from '@/components/dashboardIcons';
import styles from '@/app/guru/layout.module.css';

/**
 * Bilah navigasi bawah (hanya tampil di layar HP).
 *
 * Isinya empat tujuan yang paling sering dibuka sesuai peran, ditambah tombol
 * "Menu" yang membuka laci navigasi untuk halaman selebihnya. Komponen ini
 * dipakai layout guru dan admin agar navigasinya persis sama di kedua sisi.
 */
const ITEMS = {
  guru: [
    { href: '/guru/dashboard', label: 'Dasbor', icon: DashboardIcon },
    { href: '/guru/sesi', label: 'Sesi', icon: ExamIcon },
    { href: '/guru/kartu-ujian', label: 'Kartu', icon: CardIcon },
    { href: '/guru/laporan', label: 'Laporan', icon: ReportIcon },
  ],
  admin: [
    { href: '/guru/dashboard', label: 'Dasbor', icon: DashboardIcon },
    { href: '/guru/sesi', label: 'Sesi', icon: ExamIcon },
    { href: '/admin/pengguna', label: 'Pengguna', icon: UserIcon },
    { href: '/admin/kelas', label: 'Kelas', icon: ClassIcon },
  ],
};

function isActive(pathname, href) {
  return pathname === href || pathname?.startsWith(`${href}/`);
}

export default function MobileBottomNav({ pathname, role, onOpenMenu }) {
  const items = ITEMS[role === 'admin' ? 'admin' : 'guru'];
  // "Menu" ikut tersorot saat halaman terbuka tidak ada di empat tujuan utama
  const onPrimary = items.some((item) => isActive(pathname, item.href));

  return (
    <nav className={styles.mobileBottomNav} aria-label="Navigasi utama">
      {items.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            className={`${styles.mobileNavItem} ${active ? styles.active : ''}`}
            aria-current={active ? 'page' : undefined}
          >
            <span className={styles.mobileNavIconWrap}>
              <Icon />
            </span>
            <span className={styles.mobileNavLabel}>{label}</span>
          </Link>
        );
      })}

      <button
        type="button"
        onClick={onOpenMenu}
        className={`${styles.mobileNavItem} ${!onPrimary ? styles.active : ''}`}
        aria-haspopup="menu"
      >
        <span className={styles.mobileNavIconWrap}>
          <HamburgerIcon />
        </span>
        <span className={styles.mobileNavLabel}>Menu</span>
      </button>
    </nav>
  );
}
