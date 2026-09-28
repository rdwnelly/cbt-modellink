// Konstanta Aplikasi CBT E School

export const APP_NAME = 'CBT E School';
export const APP_DESCRIPTION = 'Aplikasi Ujian Online Berbasis Computer Based Test dengan Pengamanan Kiosk Mode dan Live Dashboard';

// Status Sesi Ujian
export const EXAM_STATUS = {
  DRAFT: 'draft',
  ACTIVE: 'active',
  PAUSED: 'paused',
  ENDED: 'ended',
};

export const EXAM_STATUS_LABELS = {
  draft: 'Draf',
  active: 'Aktif',
  paused: 'Dijeda',
  ended: 'Selesai',
};

// Status Sesi Siswa
export const STUDENT_STATUS = {
  JOINED: 'joined',
  ACTIVE: 'active',
  LOCKED: 'locked',
  COMPLETED: 'completed',
  DISCONNECTED: 'disconnected',
};

export const STUDENT_STATUS_LABELS = {
  joined: 'Bergabung',
  active: 'Sedang Ujian',
  locked: 'Terkunci',
  completed: 'Selesai',
  disconnected: 'Terputus',
};

// Jenis Pelanggaran
export const VIOLATION_TYPES = {
  TAB_SWITCH: 'tab_switch',
  APP_SWITCH: 'app_switch',
  EXIT_FULLSCREEN: 'exit_fullscreen',
  SPLIT_SCREEN: 'split_screen',
  COPY_PASTE: 'copy_paste',
  TEXT_SEARCH: 'text_search',
  SCREEN_CAPTURE: 'screen_capture',
  WINDOW_RESIZE: 'window_resize',
  OTHER: 'other',
};

export const VIOLATION_LABELS = {
  tab_switch: 'Pindah Tab',
  app_switch: 'Pindah Aplikasi',
  exit_fullscreen: 'Keluar Layar Penuh',
  split_screen: 'Split Screen',
  copy_paste: 'Salin/Tempel',
  text_search: 'Menelusuri Teks',
  screen_capture: 'Tangkap Layar',
  window_resize: 'Ubah Ukuran Jendela',
  other: 'Lainnya',
};

export const VIOLATION_ICONS = {
  tab_switch: '🔀',
  app_switch: '📱',
  exit_fullscreen: '🔲',
  split_screen: '📐',
  copy_paste: '📋',
  text_search: '🔍',
  screen_capture: '📸',
  window_resize: '↔️',
  other: '⚠️',
};

// Jenis Token
export const TOKEN_TYPES = {
  UNLOCK: 'unlock',
  EXIT: 'exit',
  COPY_PASTE_ALLOW: 'copy_paste_allow',
};

export const TOKEN_TYPE_LABELS = {
  unlock: 'Buka Kunci',
  exit: 'Izin Keluar',
  copy_paste_allow: 'Izin Salin/Tempel',
};

// Jenis Perangkat
export const DEVICE_TYPES = {
  ANDROID: 'android',
  WEB: 'web',
  IOS: 'ios',
};

// User Roles
export const ROLES = {
  ADMIN: 'admin',
  GURU: 'guru',
};

// Default Security Policy
export const DEFAULT_SECURITY_POLICY = {
  max_violations: 5,
  allow_copy_paste: false,
  auto_lock_on_limit: true,
  late_entry_allowed: false,
};
