/**
 * Format tanggal ke format Indonesia
 */
export function formatDate(dateString) {
  if (!dateString) return '-';
  const date = new Date(dateString);
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/**
 * Format tanggal dan waktu ke format Indonesia
 */
export function formatDateTime(dateString) {
  if (!dateString) return '-';
  const date = new Date(dateString);
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Format waktu saja
 */
export function formatTime(dateString) {
  if (!dateString) return '-';
  const date = new Date(dateString);
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

/**
 * Format durasi dari menit ke format yang mudah dibaca
 */
export function formatDuration(minutes) {
  if (!minutes) return '-';
  if (minutes < 60) return `${minutes} menit`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (mins === 0) return `${hours} jam`;
  return `${hours} jam ${mins} menit`;
}

/**
 * Format waktu relatif (misal: "5 detik lalu", "2 menit lalu")
 */
export function formatRelativeTime(dateString) {
  if (!dateString) return '-';
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now - date;
  const diffSeconds = Math.floor(diffMs / 1000);
  const diffMinutes = Math.floor(diffSeconds / 60);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSeconds < 5) return 'baru saja';
  if (diffSeconds < 60) return `${diffSeconds} detik lalu`;
  if (diffMinutes < 60) return `${diffMinutes} menit lalu`;
  if (diffHours < 24) return `${diffHours} jam lalu`;
  if (diffDays < 7) return `${diffDays} hari lalu`;
  return formatDate(dateString);
}

/**
 * Validasi URL Google Form
 */
export function isValidGoogleFormUrl(url) {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return (
      parsed.hostname === 'docs.google.com' &&
      parsed.pathname.includes('/forms/')
    );
  } catch {
    return false;
  }
}

/**
 * Mengubah Google Form URL ke format embeddable
 */
export function getGoogleFormEmbedUrl(url) {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    // Pastikan URL berakhir dengan /viewform
    let path = parsed.pathname;
    if (!path.endsWith('/viewform')) {
      path = path.replace(/\/$/, '') + '/viewform';
    }
    // Tambah parameter embedded
    return `https://docs.google.com${path}?embedded=true`;
  } catch {
    return url;
  }
}

/**
 * Generate warna berdasarkan string (untuk avatar)
 */
export function stringToColor(str) {
  if (!str) return '#94a3b8';
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const colors = [
    '#3b82f6', '#8b5cf6', '#ec4899', '#f97316',
    '#14b8a6', '#06b6d4', '#84cc16', '#f59e0b',
    '#6366f1', '#d946ef', '#0ea5e9', '#10b981',
  ];
  return colors[Math.abs(hash) % colors.length];
}

/**
 * Mendapatkan inisial dari nama
 */
export function getInitials(name) {
  if (!name) return '?';
  const words = name.trim().split(/\s+/);
  if (words.length === 1) return words[0].charAt(0).toUpperCase();
  return (words[0].charAt(0) + words[words.length - 1].charAt(0)).toUpperCase();
}

/**
 * Copy text ke clipboard
 */
export async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
      return true;
    } catch {
      return false;
    } finally {
      document.body.removeChild(textarea);
    }
  }
}

/**
 * Detect device type
 */
export function detectDeviceType() {
  if (typeof window === 'undefined') return 'web';
  const ua = navigator.userAgent;
  if (/android/i.test(ua)) return 'android';
  if (/iPad|iPhone|iPod/.test(ua)) return 'ios';
  return 'web';
}

/**
 * Debounce function
 */
export function debounce(fn, delay = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

/**
 * Generate exam code (client-side fallback)
 */
export function generateCode(length = 6) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  // Gunakan CSPRNG agar kode ujian & token buka kunci tidak dapat ditebak
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  let code = '';
  for (let i = 0; i < length; i++) {
    // 256 habis dibagi 32, sehingga distribusinya tetap merata
    code += chars.charAt(bytes[i] % chars.length);
  }
  return code;
}

/**
 * Generate Nomor Peserta Ujian Siswa Otomatis
 * Format standar resmi: [Rayon]-[Sekolah]-[NoUrut]-[CheckDigit]
 * Contoh: 09-001-023-4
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


/**
 * ID acak perangkat/browser (disimpan di localStorage) untuk mengikat sesi ujian ke satu perangkat.
 * Bukan rahasia: hanya dipakai untuk mendeteksi sesi yang dibuka di perangkat lain.
 */
export function getOrCreateDeviceId() {
  if (typeof window === 'undefined') return '';
  try {
    let id = localStorage.getItem('cbt_device_id');
    if (!id) {
      id = globalThis.crypto?.randomUUID
        ? globalThis.crypto.randomUUID()
        : `${Date.now().toString(36)}-${generateCode(12)}`;
      localStorage.setItem('cbt_device_id', id);
    }
    return id;
  } catch {
    return '';
  }
}
