/**
 * Audio Alert Utility untuk CBT E School (Sisi Siswa)
 * Menggunakan Web Audio API sintetis — 100% offline, tanpa file eksternal,
 * dan langsung memicu getaran (haptic vibration) di perangkat mobile.
 */

let audioCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * Inisialisasi AudioContext pada interaksi pertama pengguna (klik/tap)
 * untuk mematuhi kebijakan autoplay browser mobile.
 */
export function initAudio() {
  const ctx = getAudioContext();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
}

/**
 * 1. Bunyi Peringatan Pelanggaran (Bip Keras / Warning Tone)
 * Membunyikan 2 nada peringatan tinggi yang tajam dan menggetarkan hp siswa.
 */
export function playViolationBeep() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    // Trigger haptic vibration di Android / iOS (jika didukung)
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate([200, 80, 200, 80, 300]);
    }

    const now = ctx.currentTime;

    // Beep 1: Nada tajam 880 Hz (A5)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(880, now);
    osc1.frequency.exponentialRampToValueAtTime(700, now + 0.15);

    gain1.gain.setValueAtTime(0.35, now);
    gain1.gain.exponentialRampToValueAtTime(0.01, now + 0.15);

    osc1.connect(gain1);
    gain1.connect(ctx.destination);

    osc1.start(now);
    osc1.stop(now + 0.15);

    // Beep 2: Nada kedua lebih rendah 660 Hz (E5) untuk efek alarm
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sawtooth';
    osc2.frequency.setValueAtTime(660, now + 0.18);
    osc2.frequency.exponentialRampToValueAtTime(880, now + 0.35);

    gain2.gain.setValueAtTime(0.4, now + 0.18);
    gain2.gain.exponentialRampToValueAtTime(0.01, now + 0.35);

    osc2.connect(gain2);
    gain2.connect(ctx.destination);

    osc2.start(now + 0.18);
    osc2.stop(now + 0.35);
  } catch (err) {
    console.warn('Gagal memutar audio alert pelanggaran:', err);
  }
}

/**
 * 2. Bunyi Alarm Sesi Terkunci (Siren Alarm)
 * Dibunyikan saat siswa mencapai batas maksimal pelanggaran dan sesi dikunci.
 */
export function playLockedAlarm() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate([400, 150, 400, 150, 600]);
    }

    const now = ctx.currentTime;
    // 3 siklus sirene cepat
    for (let i = 0; i < 3; i++) {
      const startTime = now + i * 0.22;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(950, startTime);
      osc.frequency.exponentialRampToValueAtTime(450, startTime + 0.18);

      gain.gain.setValueAtTime(0.3, startTime);
      gain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.18);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + 0.18);
    }
  } catch (err) {
    console.warn('Gagal memutar alarm locked:', err);
  }
}

/**
 * 3. Bunyi Buka Kunci Berhasil (Chime Harmonis Positif)
 * Dibunyikan saat token valid atau reset oleh guru.
 */
export function playUnlockSuccessSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(100);
    }

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6

    notes.forEach((freq, index) => {
      const startTime = now + index * 0.08;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.25, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.2);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + 0.2);
    });
  } catch (err) {
    console.warn('Gagal memutar chime sukses:', err);
  }
}

/**
 * 4. Peringatan Waktu Menipis (Time Warning - 5 Menit Terakhir)
 */
export function playTimeWarningSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate([150, 80, 150]);
    }

    const now = ctx.currentTime;
    const notes = [783.99, 1046.5]; // G5 -> C6

    notes.forEach((freq, index) => {
      const startTime = now + index * 0.15;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);
      gain.gain.setValueAtTime(0.2, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.25);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + 0.25);
    });
  } catch (err) {
    console.warn('Gagal memutar time warning:', err);
  }
}

/**
 * 5. Waktu Ujian Habis (Time Expired / Exam Finished)
 */
export function playTimeExpiredSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate([400, 150, 400, 150, 600]);
    }

    const now = ctx.currentTime;
    const notes = [587.33, 440.0, 329.63]; // D5 -> A4 -> E4 (descending completion)

    notes.forEach((freq, index) => {
      const startTime = now + index * 0.25;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startTime);
      gain.gain.setValueAtTime(0.35, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.35);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + 0.35);
    });
  } catch (err) {
    console.warn('Gagal memutar time expired:', err);
  }
}

/**
 * 6. Bunyi Peringatan Pengawas (Proctor Alert Chime)
 * Dibunyikan di laptop guru saat ada siswa yang terkunci atau insiden pelanggaran.
 */
export function playProctorNoticeChime() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Pleasant dual-tone chime (587.33Hz D5 -> 880Hz A5)
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.12);

    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.45);
  } catch (err) {
    console.warn('Gagal memutar proctor chime:', err);
  }
}

