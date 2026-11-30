'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import TutWuriLogo from './logos/TutWuriLogo';
import MadrasahLogo from './logos/MadrasahLogo';
import SignatureSVG from './SignatureSVG';
import styles from './KartuUjianCard.module.css';

// Ukuran kotak pas foto (dalam cm) per pilihan di desain kartu
const PHOTO_SIZES = {
  '2x3': { w: 2, h: 3 },
  '3x4': { w: 3, h: 4 },
};

/**
 * Kartu Peserta Ujian resmi — ukuran baku cetak.
 *
 * Kartu berukuran 90 × 86 mm di petak 95 × 92,2 mm; 6 petak per A4 (2 × 3)
 * dengan batas aman 10 mm di setiap sisi kertas. Di layar kartu menyesuaikan
 * lebar wadahnya, tetapi proporsi dan isinya sama persis dengan hasil cetak.
 *
 * Isi (atas → bawah): kop dengan logo ganda + garis ganda, nama ujian, biodata
 * (Nama, Kelas, Nomor Ujian, Ruang), lalu di paling bawah kotak pas foto berukuran
 * asli (2 × 3 / 3 × 4 cm) di kiri dan pengesahan + tanda tangan di kanan.
 */
export default function KartuUjianCard({ student = {}, config = {}, className = '' }) {
  const {
    schoolName = 'SMK MODELLINK KABUPATEN SORONG',
    cardTitle = 'KARTU PESERTA UJIAN',
    academicYear = 'TAHUN PELAJARAN 2026/2027',
    examType = 'UJIAN SEMESTER GANJIL',
    signerRole = 'Kepala Sekolah',
    signerCityDate = '',
    signerName = '',
    signatureMode = 'blue_ink',
    customSignatureUrl = '',
    leftLogoType = 'tutwuri',
    rightLogoType = 'tutwuri',
    customLeftLogoUrl = '',
    customRightLogoUrl = '',
    showQrCode = false,
    examCode = '',
    photoSize = '2x3',
  } = config || {};
  const photo = PHOTO_SIZES[photoSize] || null;

  const studentName = student.full_name || student.student_name || 'Nama Peserta';
  const studentClass = student.class_name || student.student_class || '-';
  const examNumber = student.exam_number || student.nis || student.student_nis || '-';
  const roomNumber = student.room || 'Ruang 01';

  // QR berisi tautan masuk ujian yang sudah terisi (kode, nomor, nama, kelas)
  const [qrDataUrl, setQrDataUrl] = useState('');
  useEffect(() => {
    if (!showQrCode) return;
    const params = new URLSearchParams();
    if (examCode) params.append('code', examCode);
    if (examNumber && examNumber !== '-') params.append('nomorUjian', examNumber);
    if (studentName && studentName !== 'Nama Peserta') params.append('nama', studentName);
    if (studentClass && studentClass !== '-') params.append('kelas', studentClass);
    const query = params.toString();
    QRCode.toDataURL(query ? `/masuk-ujian?${query}` : '/masuk-ujian', {
      width: 160,
      margin: 0,
      color: { dark: '#000000', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch((err) => console.warn('QR generate error:', err));
  }, [showQrCode, examCode, examNumber, studentName, studentClass]);

  const renderLogo = (type, customUrl, fallback) => {
    if (type === 'none') return null;
    if (type === 'custom' && customUrl) {
      // Logo kustom berupa data URL / URL bebas; next/image tidak mendukung sumber ini
      // eslint-disable-next-line @next/next/no-img-element
      return <img src={customUrl} alt="" />;
    }
    const kind = type === 'madrasah' || type === 'tutwuri' ? type : fallback;
    return kind === 'madrasah' ? <MadrasahLogo size={56} /> : <TutWuriLogo size={56} />;
  };

  return (
    <div className={`cbt-kartu-ujian ${styles.root} ${className}`}>
      <div className={styles.card}>
        {/* 1. Kop */}
        <div className={styles.kop}>
          <div className={styles.logo}>{renderLogo(leftLogoType, customLeftLogoUrl, 'tutwuri')}</div>
          <div className={styles.kopText}>
            <div className={styles.school}>{schoolName}</div>
            <div className={styles.cardTitle}>{cardTitle}</div>
            <div className={styles.year}>{academicYear}</div>
          </div>
          <div className={styles.logo}>{renderLogo(rightLogoType, customRightLogoUrl, 'madrasah')}</div>
        </div>

        {/* 2. Nama ujian */}
        <div className={styles.examType}>{examType}</div>

        {/* 3. Biodata (lebar penuh) */}
        <div className={styles.bio}>
          <span className={styles.bioLabel}>Nama</span>
          <span className={styles.bioColon}>:</span>
          <span className={`${styles.bioValue} ${styles.bioName}`}>{studentName}</span>

          <span className={styles.bioLabel}>Kelas</span>
          <span className={styles.bioColon}>:</span>
          <span className={styles.bioValue}>{studentClass}</span>

          <span className={styles.bioLabel}>Nomor Ujian</span>
          <span className={styles.bioColon}>:</span>
          <span className={`${styles.bioValue} ${styles.examNumber}`}>{examNumber}</span>

          <span className={styles.bioLabel}>Ruang</span>
          <span className={styles.bioColon}>:</span>
          <span className={styles.bioValue}>{roomNumber}</span>
        </div>

        {/* 4. Paling bawah: pas foto (kiri), QR opsional, pengesahan (kanan) */}
        <div className={styles.footRow}>
          {photo && (
            <div
              className={`${styles.photo} ${photoSize === '3x4' ? styles.photo3x4 : ''}`}
              aria-label={`Kotak pas foto ${photo.w} × ${photo.h} cm`}
            >
              <span className={styles.photoLabel}>Tempel<br />Pas Foto</span>
              <span className={styles.photoSize}>
                {photo.w}×{photo.h}
              </span>
              <span className={styles.photoUnit}>cm</span>
              <span className={styles.dimW}>← {photo.w} cm →</span>
              <span className={styles.dimH}>← {photo.h} cm →</span>
            </div>
          )}

          {showQrCode && (
            <div className={styles.qr}>
              {qrDataUrl ? (
                // QR berupa data URL hasil pustaka qrcode
                // eslint-disable-next-line @next/next/no-img-element
                <img src={qrDataUrl} alt="QR masuk ujian" />
              ) : (
                <svg viewBox="0 0 10 10" aria-hidden="true" />
              )}
              <span className={styles.qrCaption}>Pindai untuk masuk</span>
            </div>
          )}

          <div className={styles.sign}>
            <div className={styles.signRole}>{signerRole}</div>
            {signerCityDate && <div className={styles.signDate}>{signerCityDate}</div>}
            <div className={styles.signArea}>
              {signatureMode === 'blue_ink' && <SignatureSVG width={105} height={44} />}
              {signatureMode === 'custom' && customSignatureUrl && (
                // Tanda tangan kustom berupa data URL / URL bebas
                // eslint-disable-next-line @next/next/no-img-element
                <img src={customSignatureUrl} alt="Tanda tangan" />
              )}
            </div>
            <div className={styles.signName}>{signerName || '\u00A0'}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
