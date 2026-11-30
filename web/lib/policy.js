// Kebijakan keamanan per sesi ujian (kolom exam_sessions.security_policy)

export const DEFAULT_SESSION_POLICY = {
  max_violations: 5,
  allow_copy_paste: false,
  auto_lock_on_limit: true,
  late_entry_allowed: false,
  late_entry_grace_minutes: 15,
  strict_roster: false,
  require_android: false,
  // Mode Soal Aman: soal Google Form ditampilkan ulang oleh aplikasi (tanpa iframe) sehingga
  // teks soal tidak bisa diseleksi/disalin/dicari, termasuk di iPhone. Bawaan aktif.
  secure_form: true,
};

const BOOLEAN_KEYS = [
  'allow_copy_paste',
  'auto_lock_on_limit',
  'late_entry_allowed',
  'strict_roster',
  'require_android',
  'secure_form',
];

function clampInt(value, min, max, fallback) {
  const n = parseInt(value, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

/**
 * Ambil hanya kunci kebijakan yang boleh diatur guru, dengan tipe yang benar.
 * Kunci yang dikelola server (misal webhook_secret) tidak pernah diterima dari klien.
 */
export function sanitizeSecurityPolicy(input) {
  if (!input || typeof input !== 'object') return {};
  const out = {};

  for (const key of BOOLEAN_KEYS) {
    if (key in input) out[key] = Boolean(input[key]);
  }
  if ('max_violations' in input) {
    out.max_violations = clampInt(input.max_violations, 1, 100, DEFAULT_SESSION_POLICY.max_violations);
  }
  if ('late_entry_grace_minutes' in input) {
    out.late_entry_grace_minutes = clampInt(input.late_entry_grace_minutes, 0, 240, DEFAULT_SESSION_POLICY.late_entry_grace_minutes);
  }

  return out;
}

// Versi kebijakan yang aman dikirim ke siswa (tanpa rahasia yang dikelola server)
export function publicSecurityPolicy(policy) {
  if (!policy || typeof policy !== 'object') return {};
  const rest = { ...policy };
  delete rest.webhook_secret;
  return rest;
}
