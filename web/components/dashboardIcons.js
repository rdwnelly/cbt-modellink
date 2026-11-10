// Ikon navigasi dasbor guru & admin.
// Dikumpulkan di satu berkas agar sidebar, header, dan bilah navigasi bawah
// selalu memakai ikon yang sama untuk tujuan yang sama.

export const LogoSVG = ({ id = 'gradDash' }) => (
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

export const LogoutIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <polyline points="16 17 21 12 16 7" />
    <line x1="21" y1="12" x2="9" y2="12" />
  </svg>
);

export const DashboardIcon = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
    <rect x="2" y="2" width="7" height="7" rx="1.5" />
    <rect x="11" y="2" width="7" height="7" rx="1.5" />
    <rect x="2" y="11" width="7" height="7" rx="1.5" />
    <rect x="11" y="11" width="7" height="7" rx="1.5" />
  </svg>
);

export const ExamIcon = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
    <rect x="3" y="3" width="14" height="14" rx="2" />
    <path d="M3 7h14M7 7v10" strokeLinecap="round" />
  </svg>
);

export const ReportIcon = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
    <path d="M5 15V9M10 15V4M15 15V8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const CardIcon = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
    <rect x="2.5" y="4" width="15" height="12" rx="2" />
    <path d="M2.5 8h15M6 12h3M12 12h2" strokeLinecap="round" />
  </svg>
);

export const UserIcon = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
    <circle cx="10" cy="7" r="3" />
    <path d="M4 17c0-3.3 2.7-5 6-5s6 1.7 6 5" strokeLinecap="round" />
  </svg>
);

export const ClassIcon = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
    <path d="M3 5l7-3 7 3v8l-7 3-7-3V5z" />
    <path d="M10 8v7M3 5l7 3 7-3" strokeLinecap="round" />
  </svg>
);

export const SettingsIcon = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
    <circle cx="10" cy="10" r="3" />
    <path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.6 4.6l1.4 1.4M14 14l1.4 1.4M4.6 15.4l1.4-1.4M14 6l1.4-1.4" strokeLinecap="round" />
  </svg>
);

export const HamburgerIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <path d="M2 4h14M2 9h14M2 14h14" />
  </svg>
);

export const CloseIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M3 3l10 10M13 3L3 13" />
  </svg>
);
