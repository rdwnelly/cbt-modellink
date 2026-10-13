// Mobile App Constants
import Constants from 'expo-constants';

// Versi aplikasi dari app.json; dikirim ke server untuk kebijakan "wajib Android" & versi minimum
export const APP_VERSION = Constants.expoConfig?.version || '0.0.0';
export const CLIENT_HEADER = `android/${APP_VERSION}`;

// Default Backend URL
// Di Android emulator, 10.0.2.2 merujuk ke host localhost.
// Di perangkat fisik, ganti dengan IP lokal WiFi (misal: http://192.168.1.100:3000)
export const DEFAULT_API_URL = 'https://cbt-modellink.vercel.app';

export const STORAGE_KEYS = {
  API_URL: '@cbt_api_url',
  SESSION_DATA: '@cbt_session_data',
  OFFLINE_VIOLATIONS: '@cbt_offline_violations',
  DEVICE_ID: '@cbt_device_id',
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

/**
 * Generate Nomor Peserta Ujian Siswa Otomatis
 * Format standar: 09-001-023-4
 */
export function generateNomorUjian({ studentName = '', className = '', index = null, schoolCode = '001' } = {}) {
  const rayon = '09';

  let schoolPart = '001';
  if (schoolCode) {
    const digits = String(schoolCode).replace(/\D/g, '');
    if (digits) {
      schoolPart = digits.padStart(3, '0').slice(-3);
    }
  }

  let orderPart = '001';
  if (typeof index === 'number' && index > 0) {
    orderPart = String(index).padStart(3, '0').slice(-3);
  } else if (studentName) {
    let hash = 0;
    for (let i = 0; i < studentName.length; i++) {
      hash = (hash * 31 + studentName.charCodeAt(i)) % 900;
    }
    orderPart = String(Math.abs(hash) + 1).padStart(3, '0');
  } else {
    orderPart = String(Math.floor(Math.random() * 899) + 100);
  }

  let checkDigit = '4';
  if (className) {
    const numInClass = className.replace(/\D/g, '');
    if (numInClass) {
      checkDigit = String((parseInt(numInClass, 10) % 9) || 4);
    }
  }

  return `${rayon}-${schoolPart}-${orderPart}-${checkDigit}`;
}
