'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { DEFAULT_CARD_CONFIG } from '@/lib/examCard';

/**
 * Data bersama halaman Kartu Ujian (galeri, editor desain, input manual).
 * Memuat /api/kartu-ujian sesuai filter dan menyusun konfigurasi kartu:
 * desain tersimpan di server → bila belum ada, data resmi sekolah.
 */
export function useKartuData({ classId = 'all', sessionId = 'all' } = {}) {
  const key = `${classId}|${sessionId}`;
  const [result, setResult] = useState({ key: null, data: null, error: '' });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (classId && classId !== 'all') params.append('classId', classId);
    if (sessionId && sessionId !== 'all') params.append('sessionId', sessionId);

    fetch(`/api/kartu-ujian?${params.toString()}`)
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error || 'Gagal memuat data kartu ujian.');
        return body;
      })
      .then((data) => {
        if (!cancelled) setResult({ key, data, error: '' });
      })
      .catch((err) => {
        if (!cancelled) setResult({ key, data: null, error: err.message });
      });
    return () => {
      cancelled = true;
    };
  }, [classId, sessionId, key, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  // Perbarui data lokal tanpa memuat ulang (mis. setelah menyimpan nomor/ruang)
  const patchData = useCallback((fn) => {
    setResult((prev) => (prev.data ? { ...prev, data: fn(prev.data) } : prev));
  }, []);

  const data = result.data;
  const schoolConfig = useMemo(() => defaultsToConfig(data?.defaults), [data?.defaults]);
  // Logo unggahan ikut dimasukkan ke konfigurasi agar langsung dipakai komponen kartu
  const config = useMemo(
    () => ({
      ...schoolConfig,
      ...(data?.savedConfig || {}),
      customLeftLogoUrl: data?.logos?.left || '',
      customRightLogoUrl: data?.logos?.right || '',
    }),
    [schoolConfig, data?.savedConfig, data?.logos]
  );

  return {
    loading: result.key !== key,
    error: result.key === key ? result.error : '',
    school: data?.school || null,
    classes: data?.classes || [],
    sessions: data?.sessions || [],
    students: data?.students || [],
    rooms: data?.rooms || {},
    logos: data?.logos || {},
    activeSession: data?.activeSession || null,
    hasSavedConfig: Boolean(data?.savedConfig),
    configUpdatedAt: data?.configUpdatedAt || null,
    schoolConfig,
    config,
    reload,
    patchData,
  };
}

/** Ubah `defaults` dari API (data resmi sekolah) menjadi konfigurasi kartu lengkap. */
export function defaultsToConfig(defaults) {
  if (!defaults) return { ...DEFAULT_CARD_CONFIG };
  return {
    ...DEFAULT_CARD_CONFIG,
    schoolName: defaults.schoolName || '',
    cardTitle: defaults.cardTitle || DEFAULT_CARD_CONFIG.cardTitle,
    academicYear: defaults.academicYear || '',
    examType: defaults.examType || DEFAULT_CARD_CONFIG.examType,
    fixedRoomName: defaults.roomName || DEFAULT_CARD_CONFIG.fixedRoomName,
    noticeText: defaults.noticeText || DEFAULT_CARD_CONFIG.noticeText,
    signerRole: defaults.signerRole || 'Kepala Sekolah',
    signerCityDate: defaults.signerCityDate || '',
    signerName: defaults.signerName || '',
    signatureMode: defaults.signatureMode || 'blue_ink',
    leftLogoType: defaults.leftLogoType || 'tutwuri',
    rightLogoType: defaults.rightLogoType || 'tutwuri',
    showQrCode: Boolean(defaults.showQrCode),
  };
}

export const EXAM_NUMBER_MODE_LABELS = {
  sample: 'Sesuai data siswa (otomatis 09-001-023-4 bila kosong)',
  nis: 'Sesuai NIS / data siswa saja',
  national: 'Format standar berurutan (02-054-001-9)',
  order: 'Nomor urut ujian (U-001, U-002, …)',
};
