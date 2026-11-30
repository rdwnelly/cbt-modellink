// Logika bersama Kartu Peserta Ujian — dipakai halaman galeri, editor desain,
// input manual, dan API. Aman dipakai di browser maupun server.
import { generateNomorUjian } from '@/lib/utils';

export const DEFAULT_NOTICE = 'NB : KARTU UJIAN\nWAJIB DIBAWA\nSELAMA UJIAN\nBERLANGSUNG!!!';

export const DEFAULT_CARD_CONFIG = {
  schoolName: '',
  cardTitle: 'KARTU PESERTA UJIAN',
  academicYear: '',
  examType: 'UJIAN SEMESTER GANJIL',
  roomMode: 'fixed', // 'fixed' | 'capacity'
  fixedRoomName: 'Ruang 01',
  roomCapacity: 20,
  examNumberMode: 'sample', // 'sample' | 'nis' | 'national' | 'order'
  noticeText: DEFAULT_NOTICE,
  signerRole: '',
  signerCityDate: '',
  signerName: '',
  signatureMode: 'blue_ink', // 'blue_ink' | 'blank'
  leftLogoType: 'tutwuri',
  rightLogoType: 'tutwuri',
  showQrCode: false,
  photoSize: '2x3', // '2x3' | '3x4' | 'none' — kotak pas foto di kartu
};

const ENUMS = {
  photoSize: ['2x3', '3x4', 'none'],
  roomMode: ['fixed', 'capacity'],
  examNumberMode: ['sample', 'nis', 'national', 'order'],
  signatureMode: ['blue_ink', 'blank', 'custom'],
  leftLogoType: ['tutwuri', 'madrasah', 'custom', 'none'],
  rightLogoType: ['tutwuri', 'madrasah', 'custom', 'none'],
};

const TEXT_LIMITS = {
  schoolName: 120,
  cardTitle: 80,
  academicYear: 80,
  examType: 120,
  fixedRoomName: 40,
  noticeText: 200,
  signerRole: 60,
  signerCityDate: 80,
  signerName: 80,
};

export const MAX_ROOM_LENGTH = 40;
export const MAX_EXAM_NUMBER_LENGTH = 40;

/** Bersihkan konfigurasi dari klien: hanya kunci dikenal, tipe & panjang dibatasi. */
export function sanitizeCardConfig(input) {
  const src = input && typeof input === 'object' ? input : {};
  const out = { ...DEFAULT_CARD_CONFIG };

  for (const [key, max] of Object.entries(TEXT_LIMITS)) {
    if (src[key] !== undefined && src[key] !== null) {
      out[key] = String(src[key]).slice(0, max);
    }
  }
  for (const [key, allowed] of Object.entries(ENUMS)) {
    if (allowed.includes(src[key])) out[key] = src[key];
  }
  const cap = parseInt(src.roomCapacity, 10);
  if (Number.isFinite(cap)) out.roomCapacity = Math.min(Math.max(cap, 1), 200);
  out.showQrCode = Boolean(src.showQrCode);
  return out;
}

/** Nomor ujian otomatis untuk urutan ke-`index` (mulai 1) sesuai mode. */
export function autoExamNumber(student, index, mode, schoolCode) {
  if (mode === 'national') return `02-054-${String(index).padStart(3, '0')}-9`;
  if (mode === 'order') return `U-${String(index).padStart(3, '0')}`;
  return generateNomorUjian({
    studentName: student.full_name,
    className: student.class_name,
    index,
    ...(schoolCode ? { schoolCode } : {}),
  });
}

/**
 * Siapkan data tiap kartu: ruang & nomor ujian.
 * Prioritas: isian manual (ruang tersimpan / nomor di data siswa) → aturan otomatis.
 */
export function prepareCards(students, config, rooms = {}) {
  const capacity = Math.max(1, parseInt(config.roomCapacity, 10) || 20);
  return students.map((student, i) => {
    let room = config.fixedRoomName || 'Ruang 01';
    if (config.roomMode === 'capacity') {
      room = `Ruang ${String(Math.floor(i / capacity) + 1).padStart(2, '0')}`;
    }
    const manualRoom = rooms[student.id];

    let examNumber;
    if (config.examNumberMode === 'national' || config.examNumberMode === 'order') {
      examNumber = autoExamNumber(student, i + 1, config.examNumberMode);
    } else if (config.examNumberMode === 'nis') {
      examNumber = student.nis || '';
    } else {
      examNumber = student.nis || autoExamNumber(student, i + 1, 'sample');
    }

    return {
      ...student,
      room: manualRoom || room,
      room_is_manual: Boolean(manualRoom),
      exam_number: examNumber || '-',
    };
  });
}

// ---------- Logo sekolah unggahan ----------
// Disimpan sebagai data URL gambar raster kecil (sudah diperkecil di browser).
// SVG sengaja ditolak; ukuran dibatasi agar settings sekolah tetap ringan.
export const LOGO_SIDES = ['left', 'right'];
export const MAX_LOGO_DATA_URL_LENGTH = 200_000; // ≈ 146 KB berkas gambar
const LOGO_DATA_URL_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

/** Kembalikan data URL bila valid, '' untuk menghapus, atau null bila tidak valid. */
export function sanitizeLogoDataUrl(value) {
  if (value === null || value === '') return '';
  if (typeof value !== 'string') return null;
  if (value.length > MAX_LOGO_DATA_URL_LENGTH) return null;
  return LOGO_DATA_URL_RE.test(value) ? value : null;
}

/** Ambil bagian kartu ujian dari settings sekolah dalam bentuk yang selalu valid. */
export function readExamCardSettings(settings) {
  const raw = settings?.exam_card || {};
  const rooms = raw.rooms && typeof raw.rooms === 'object' ? raw.rooms : {};
  const logos = {};
  for (const side of LOGO_SIDES) {
    const v = sanitizeLogoDataUrl(raw.logos?.[side]);
    if (v) logos[side] = v;
  }
  return {
    config: raw.config ? sanitizeCardConfig(raw.config) : null,
    rooms,
    logos,
    updated_at: raw.updated_at || null,
  };
}
