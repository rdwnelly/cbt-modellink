// Mobile App Constants

// Default Backend URL
// Di Android emulator, 10.0.2.2 merujuk ke host localhost.
// Di perangkat fisik, ganti dengan IP lokal WiFi (misal: http://192.168.1.100:3000)
export const DEFAULT_API_URL = 'http://10.0.2.2:3000';

export const STORAGE_KEYS = {
  API_URL: '@cbt_api_url',
  SESSION_DATA: '@cbt_session_data',
  OFFLINE_VIOLATIONS: '@cbt_offline_violations',
};

export const VIOLATION_TYPES = {
  APP_SWITCH: 'app_switch',
  TAB_SWITCH: 'tab_switch',
  SCREEN_CAPTURE: 'screen_capture',
  SPLIT_SCREEN: 'split_screen',
  COPY_PASTE: 'copy_paste',
  TEXT_SEARCH: 'text_search',
  WINDOW_RESIZE: 'window_resize',
  OTHER: 'other',
};

export const VIOLATION_LABELS = {
  app_switch: 'Pindah ke Aplikasi Lain',
  tab_switch: 'Pindah Tab / Hilang Fokus',
  screen_capture: 'Percobaan Tangkapan Layar',
  split_screen: 'Layar Terbagi / Multi-Window',
  copy_paste: 'Percobaan Salin-Tempel',
  text_search: 'Pencarian Teks / Lens',
  window_resize: 'Ubah Ukuran Layar',
  other: 'Aktivitas Mencurigakan',
};

export const THEME = {
  primary: '#0284c7',
  primaryDark: '#0369a1',
  primaryLight: '#e0f2fe',
  danger: '#ef4444',
  dangerDark: '#dc2626',
  dangerLight: '#fee2e2',
  success: '#10b981',
  warning: '#f59e0b',
  bg: '#f8fafc',
  cardBg: '#ffffff',
  text: '#0f172a',
  textSecondary: '#64748b',
  border: '#e2e8f0',
};
