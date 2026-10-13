'use client';

import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import TutWuriLogo from './logos/TutWuriLogo';
import MadrasahLogo from './logos/MadrasahLogo';
import SignatureSVG from './SignatureSVG';

/**
 * KartuUjianCard
 * Komponen kartu peserta ujian resmi dengan desain yang persis sesuai gambar contoh:
 * - Kop Lembaga dengan logo ganda (Tut Wuri Handayani & Madrasah/Kemenag)
 * - Garis pembatas kop ganda (double line)
 * - Judul jenis ujian (contoh: UJIAN SEMESTER GANJIL)
 * - Biodata Peserta: Nama, Kelas, Nomor Ujian, Ruang (titik dua sejajar rata)
 * - Blok Catatan "NB : KARTU UJIAN WAJIB DIBAWA SELAMA UJIAN BERLANGSUNG!!!"
 * - Blok Pengesahan Kepala Madrasah/Sekolah dengan tanda tangan biru persis seperti foto
 */
export default function KartuUjianCard({
  student = {
    full_name: 'Ahmad Fauzi',
    class_name: 'IX-A',
    nis: '09-001-023-4',
    room: 'Ruang 01',
    exam_number: '09-001-023-4',
  },
  config = {
    schoolName: 'MTs AMIN DARUSSALAM',
    cardTitle: 'KARTU PESERTA UJIAN',
    academicYear: 'TAHUN PELAJARAN 2014/2015',
    examType: 'UJIAN SEMESTER GANJIL',
    noticeText: 'NB : KARTU UJIAN\nWAJIB DIBAWA\nSELAMA UJIAN\nBERLANGSUNG!!!',
    signerRole: 'Kepala Madrasah',
    signerCityDate: 'Bandar Setia, 1 Des 2014',
    signerName: 'Jalaluddin, S.H., M.Si.',
    signatureMode: 'blue_ink', // 'blue_ink' | 'blank' | 'custom'
    customSignatureUrl: '',
    leftLogoType: 'tutwuri', // 'tutwuri' | 'madrasah' | 'custom' | 'none'
    rightLogoType: 'madrasah', // 'madrasah' | 'tutwuri' | 'custom' | 'none'
    customLeftLogoUrl: '',
    customRightLogoUrl: '',
    showQrCode: false,
    examCode: '',
  },
  scale = 1,
  className = '',
}) {
  const {
    schoolName = 'MTs AMIN DARUSSALAM',
    cardTitle = 'KARTU PESERTA UJIAN',
    academicYear = 'TAHUN PELAJARAN 2014/2015',
    examType = 'UJIAN SEMESTER GANJIL',
    noticeText = 'NB : KARTU UJIAN\nWAJIB DIBAWA\nSELAMA UJIAN\nBERLANGSUNG!!!',
    signerRole = 'Kepala Madrasah',
    signerCityDate = 'Bandar Setia, 1 Des 2014',
    signerName = 'Jalaluddin, S.H., M.Si.',
    signatureMode = 'blue_ink',
    customSignatureUrl = '',
    leftLogoType = 'tutwuri',
    rightLogoType = 'madrasah',
    customLeftLogoUrl = '',
    customRightLogoUrl = '',
    showQrCode = false,
  } = config || {};

  const studentName = student.full_name || student.student_name || 'Nama Peserta';
  const studentClass = student.class_name || student.student_class || '-';
  const examNumber = student.exam_number || student.nis || student.student_nis || '-';
  const roomNumber = student.room || 'Ruang 01';

  // Dynamic QR Code generation for instant auto-login
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    if (!showQrCode) return;
    try {
      const params = new URLSearchParams();
      if (config?.examCode) params.append('code', config.examCode);
      if (examNumber && examNumber !== '-') params.append('nomorUjian', examNumber);
      if (studentName && studentName !== 'Nama Peserta') params.append('nama', studentName);
      if (studentClass && studentClass !== '-') params.append('kelas', studentClass);

      const queryStr = params.toString();
      // QR contains relative path or full URL for entry
      const payload = queryStr ? `/masuk-ujian?${queryStr}` : '/masuk-ujian';

      QRCode.toDataURL(payload, {
        width: 100,
        margin: 1,
        color: { dark: '#000000', light: '#ffffff' },
      })
        .then((url) => setQrDataUrl(url))
        .catch((err) => console.warn('QR generate error:', err));
    } catch (e) {
      console.warn('QR creation exception:', e);
    }
  }, [showQrCode, config?.examCode, examNumber, studentName, studentClass]);

  // Render Logo Kiri
  const renderLeftLogo = () => {
    if (leftLogoType === 'none') return <div style={{ width: '56px', height: '56px' }} />;
    if (leftLogoType === 'custom' && customLeftLogoUrl) {
      return (
        // Data URL / URL logo kustom untuk cetak; next/image tidak mendukung sumber ini tanpa konfigurasi
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={customLeftLogoUrl}
          alt="Logo Sekolah Kiri"
          style={{ width: '56px', height: '56px', objectFit: 'contain' }}
        />
      );
    }
    if (leftLogoType === 'madrasah') {
      return <MadrasahLogo size={56} />;
    }
    return <TutWuriLogo size={56} />;
  };

  // Render Logo Kanan
  const renderRightLogo = () => {
    if (rightLogoType === 'none') return <div style={{ width: '56px', height: '56px' }} />;
    if (rightLogoType === 'custom' && customRightLogoUrl) {
      return (
        // Data URL / URL logo kustom untuk cetak; next/image tidak mendukung sumber ini tanpa konfigurasi
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={customRightLogoUrl}
          alt="Logo Sekolah Kanan"
          style={{ width: '56px', height: '56px', objectFit: 'contain' }}
        />
      );
    }
    if (rightLogoType === 'tutwuri') {
      return <TutWuriLogo size={56} />;
    }
    return <MadrasahLogo size={56} />;
  };

  return (
    <div
      className={`cbt-kartu-ujian ${className}`}
      style={{
        boxSizing: 'border-box',
        width: '100%',
        maxWidth: '460px',
        border: '2px solid #000000',
        backgroundColor: '#ffffff',
        color: '#000000',
        fontFamily: "'Times New Roman', Times, 'Liberation Serif', serif",
        padding: '10px 14px 12px 14px',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        userSelect: 'none',
        transform: scale !== 1 ? `scale(${scale})` : undefined,
        transformOrigin: 'top left',
      }}
    >
      {/* 1. KOP KARTU */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '3.5px double #000000',
          paddingBottom: '8px',
          gap: '8px',
        }}
      >
        {/* Logo Kiri */}
        <div style={{ flexShrink: 0, width: '56px', display: 'flex', justifyContent: 'center' }}>
          {renderLeftLogo()}
        </div>

        {/* Teks Kop Tengah */}
        <div style={{ flex: 1, textAlign: 'center', padding: '0 4px' }}>
          <div
            style={{
              fontSize: '15px',
              fontWeight: 800,
              letterSpacing: '0.4px',
              lineHeight: 1.25,
              textTransform: 'uppercase',
            }}
          >
            {schoolName}
          </div>
          <div
            style={{
              fontSize: '14px',
              fontWeight: 800,
              letterSpacing: '0.4px',
              lineHeight: 1.25,
              textTransform: 'uppercase',
              marginTop: '2px',
            }}
          >
            {cardTitle}
          </div>
          <div
            style={{
              fontSize: '13px',
              fontWeight: 800,
              letterSpacing: '0.3px',
              lineHeight: 1.25,
              textTransform: 'uppercase',
              marginTop: '2px',
            }}
          >
            {academicYear}
          </div>
        </div>

        {/* Logo Kanan */}
        <div style={{ flexShrink: 0, width: '56px', display: 'flex', justifyContent: 'center' }}>
          {renderRightLogo()}
        </div>
      </div>

      {/* 2. SUB-JUDUL UJIAN */}
      <div
        style={{
          textAlign: 'center',
          fontSize: '13.5px',
          fontWeight: 800,
          letterSpacing: '0.6px',
          textTransform: 'uppercase',
          marginTop: '7px',
          marginBottom: '8px',
        }}
      >
        {examType}
      </div>

      {/* 3. BIODATA PESERTA UJIAN */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '95px 14px 1fr',
          rowGap: '3px',
          fontSize: '14px',
          lineHeight: 1.45,
          marginBottom: '10px',
        }}
      >
        <span style={{ fontWeight: 600 }}>Nama</span>
        <span style={{ textAlign: 'center' }}>:</span>
        <span style={{ fontWeight: 600, wordBreak: 'break-word' }}>{studentName}</span>

        <span style={{ fontWeight: 600 }}>Kelas</span>
        <span style={{ textAlign: 'center' }}>:</span>
        <span>{studentClass}</span>

        <span style={{ fontWeight: 600 }}>Nomor Ujian</span>
        <span style={{ textAlign: 'center' }}>:</span>
        <span style={{ fontFamily: 'monospace, serif', fontWeight: 600, letterSpacing: '0.5px' }}>
          {examNumber}
        </span>

        <span style={{ fontWeight: 600 }}>Ruang</span>
        <span style={{ textAlign: 'center' }}>:</span>
        <span>{roomNumber}</span>
      </div>

      {/* 4. BLOK BAWAH: NB KIRI & TANDA TANGAN KANAN */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          marginTop: 'auto',
          paddingTop: '2px',
        }}
      >
        {/* Kolom Kiri: Catatan NB */}
        <div style={{ maxWidth: '170px' }}>
          <div
            style={{
              fontSize: '11px',
              fontWeight: 800,
              lineHeight: 1.25,
              whiteSpace: 'pre-line',
              textTransform: 'uppercase',
            }}
          >
            {noticeText}
          </div>

          {/* Opsional: QR Code Cepat jika diaktifkan */}
          {showQrCode && (
            <div style={{ marginTop: '6px', display: 'flex', alignItems: 'center', gap: '5px' }}>
              <div
                style={{
                  border: '1px solid #000',
                  padding: '2px',
                  display: 'inline-block',
                  background: '#fff',
                }}
              >
                {qrDataUrl ? (
                  // Data URL / URL logo kustom untuk cetak; next/image tidak mendukung sumber ini tanpa konfigurasi
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={qrDataUrl}
                    alt="QR Masuk Ujian"
                    style={{ width: '42px', height: '42px', display: 'block' }}
                  />
                ) : (
                  /* QR Code Fallback */
                  <svg width="42" height="42" viewBox="0 0 40 40" fill="#000">
                    <rect x="2" y="2" width="10" height="10" fill="#000" />
                    <rect x="4" y="4" width="6" height="6" fill="#fff" />
                    <rect x="6" y="6" width="2" height="2" fill="#000" />

                    <rect x="28" y="2" width="10" height="10" fill="#000" />
                    <rect x="30" y="4" width="6" height="6" fill="#fff" />
                    <rect x="32" y="6" width="2" height="2" fill="#000" />

                    <rect x="2" y="28" width="10" height="10" fill="#000" />
                    <rect x="4" y="30" width="6" height="6" fill="#fff" />
                    <rect x="6" y="32" width="2" height="2" fill="#000" />

                    <rect x="16" y="6" width="4" height="4" fill="#000" />
                    <rect x="18" y="16" width="6" height="4" fill="#000" />
                    <rect x="16" y="26" width="4" height="6" fill="#000" />
                    <rect x="26" y="18" width="6" height="6" fill="#000" />
                    <rect x="28" y="30" width="4" height="4" fill="#000" />
                  </svg>
                )}
              </div>
              <span style={{ fontSize: '7.5px', fontWeight: 700, lineHeight: 1.15 }}>
                Scan Masuk<br />Ujian Otomatis
              </span>
            </div>
          )}
        </div>

        {/* Kolom Kanan: Pengesahan & Tanda Tangan */}
        <div
          style={{
            minWidth: '175px',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          <div style={{ fontSize: '13px', fontWeight: 600 }}>{signerRole}</div>
          <div style={{ fontSize: '12.5px', marginTop: '1px', marginBottom: '2px' }}>
            {signerCityDate}
          </div>

          {/* Area Tanda Tangan */}
          <div
            style={{
              height: '46px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '1px 0',
            }}
          >
            {signatureMode === 'blue_ink' && <SignatureSVG width={105} height={44} />}
            {signatureMode === 'custom' && customSignatureUrl && (
              // Data URL / URL logo kustom untuk cetak; next/image tidak mendukung sumber ini tanpa konfigurasi
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={customSignatureUrl}
                alt="Tanda Tangan"
                style={{ maxHeight: '44px', maxWidth: '110px', objectFit: 'contain' }}
              />
            )}
            {signatureMode === 'blank' && (
              <div style={{ height: '44px', width: '100px' }} />
            )}
          </div>

          {/* Nama Penandatangan */}
          <div
            style={{
              fontSize: '13px',
              fontWeight: 700,
              marginTop: '1px',
              lineHeight: 1.2,
            }}
          >
            {signerName}
          </div>
        </div>
      </div>
    </div>
  );
}
