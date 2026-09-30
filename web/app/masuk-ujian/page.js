'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { QrCode, Sparkles, BookOpen, ArrowRight, ArrowLeft, Play, GraduationCap } from 'lucide-react';
import QRScannerModal from '@/components/QRScannerModal';
import styles from '../login/page.module.css';

function MasukUjianContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [kodeUjian, setKodeUjian] = useState('');
  const [nama, setNama] = useState('');
  const [kelas, setKelas] = useState('');
  const [nis, setNis] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [examInfo, setExamInfo] = useState(null);
  const [step, setStep] = useState(1); // 1: kode ujian, 2: data diri
  const [showScannerModal, setShowScannerModal] = useState(false);
  const [fromQR, setFromQR] = useState(false);

  // Daftar kelas resmi dari Manajemen Kelas / Rombel Terdaftar
  const [classesList, setClassesList] = useState([]);
  const [isManualClass, setIsManualClass] = useState(false);

  // Pre-load daftar kelas resmi dari server saat halaman dimuat
  useEffect(() => {
    fetch('/api/kelas')
      .then(res => res.json())
      .then(data => {
        if (data?.classes && Array.isArray(data.classes) && data.classes.length > 0) {
          setClassesList(data.classes);
        }
      })
      .catch(err => console.warn('Could not pre-fetch classes:', err));
  }, []);

  // Helper untuk verifikasi kode ujian dan otomatis lanjut ke langkah 2
  const verifyExamCode = async (codeToVerify, isFromQr = false) => {
    const cleanCode = (codeToVerify || '').toUpperCase().trim();
    if (!cleanCode || cleanCode.length < 4) return;

    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/check-exam', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ examCode: cleanCode }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Kode ujian tidak valid.');
        return;
      }

      setKodeUjian(cleanCode);
      setExamInfo(data);
      if (data.classes && Array.isArray(data.classes) && data.classes.length > 0) {
        setClassesList(data.classes);
      }
      if (isFromQr) setFromQR(true);
      setStep(2);
    } catch (err) {
      setError('Terjadi kesalahan. Periksa koneksi internet Anda.');
    } finally {
      setLoading(false);
    }
  };

  // Deteksi kode dari URL parameter (?code=... atau ?examCode=...)
  useEffect(() => {
    const codeParam = searchParams.get('code') || searchParams.get('examCode');
    if (codeParam) {
      const cleanParam = codeParam.toUpperCase().trim();
      setKodeUjian(cleanParam);
      verifyExamCode(cleanParam, true);
    }
  }, [searchParams]);

  const handleCheckCode = async (e) => {
    e.preventDefault();
    await verifyExamCode(kodeUjian, false);
  };

  const handleScanSuccess = (scannedCode) => {
    setKodeUjian(scannedCode);
    verifyExamCode(scannedCode, true);
  };

  const handleJoinExam = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/masuk-ujian', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          examCode: kodeUjian.toUpperCase().trim(),
          studentName: nama.trim(),
          studentClass: kelas.trim(),
          studentNis: nis.trim() || null,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Gagal masuk ujian.');
        return;
      }

      // Simpan session data ke localStorage untuk akses instan & offline
      try {
        localStorage.setItem(`exam_session_${data.sessionId}`, JSON.stringify(data));
      } catch (e) {
        console.warn('Gagal menyimpan session ke localStorage', e);
      }

      // Login anonymous client jika ada kredensial auth
      if (data.authCredentials?.email && data.authCredentials?.password) {
        try {
          const supabase = createClient();
          await supabase.auth.signInWithPassword({
            email: data.authCredentials.email,
            password: data.authCredentials.password,
          });
        } catch (authErr) {
          console.warn('Student auto-login info:', authErr);
        }
      }

      // Redirect ke halaman ujian
      router.push(`/ujian/${data.sessionId}`);
    } catch (err) {
      setError('Terjadi kesalahan. Periksa koneksi internet Anda.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.authPage}>
      <div className={styles.authBackground}>
        <div className={styles.authBlob1}></div>
        <div className={styles.authBlob2}></div>
      </div>

      <div className={styles.authContainer}>
        <div className={styles.authCard}>
          <div className={styles.authHeader}>
            <Link href="/" className={styles.authLogo}>
              <svg width="36" height="36" viewBox="0 0 28 28" fill="none">
                <rect width="28" height="28" rx="8" fill="url(#gradExam)" />
                <path d="M8 10h12M8 14h8M8 18h10" stroke="white" strokeWidth="2" strokeLinecap="round" />
                <defs>
                  <linearGradient id="gradExam" x1="0" y1="0" x2="28" y2="28">
                    <stop stopColor="#1a7fd4" />
                    <stop offset="1" stopColor="#14c4a0" />
                  </linearGradient>
                </defs>
              </svg>
              <span>CBT E School</span>
            </Link>
            <h1 className={styles.authTitle}>
              {step === 1 ? 'Masuk Ujian' : 'Data Peserta'}
            </h1>
            <p className={styles.authSubtitle}>
              {step === 1
                ? 'Scan QR Code atau masukkan kode ujian dari guru Anda'
                : 'Lengkapi data diri Anda untuk memulai ujian'}
            </p>
          </div>

          {step === 1 ? (
            <div className={styles.authForm}>
              {error && (
                <div className={styles.authError}>
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5" />
                    <path d="M8 5v3M8 10.5v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                  {error}
                </div>
              )}

              {/* Quick Scan QR Code Button */}
              <button
                type="button"
                onClick={() => setShowScannerModal(true)}
                className="w-full flex items-center justify-center gap-2.5 py-3.5 px-4 rounded-2xl border-2 border-sky-400 bg-gradient-to-r from-sky-50 via-blue-50 to-indigo-50 hover:from-sky-100 hover:to-indigo-100 text-sky-800 font-extrabold text-sm transition-all cursor-pointer shadow-sm hover:shadow-md active:scale-[0.98]"
              >
                <QrCode className="w-5 h-5 text-sky-600" />
                <span>Scan QR Code Ujian Cepat</span>
              </button>

              <div style={{ display: 'flex', alignItems: 'center', margin: '18px 0', gap: '10px' }}>
                <div style={{ flex: 1, height: '1px', backgroundColor: '#e2e8f0' }}></div>
                <span style={{ fontSize: '0.75rem', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700 }}>
                  atau ketik manual
                </span>
                <div style={{ flex: 1, height: '1px', backgroundColor: '#e2e8f0' }}></div>
              </div>

              <form onSubmit={handleCheckCode}>
                <div className="form-group">
                  <label className="form-label" htmlFor="kode-ujian">Kode Ujian</label>
                  <input
                    id="kode-ujian"
                    type="text"
                    className="form-input"
                    placeholder="Contoh: ABC123"
                    value={kodeUjian}
                    onChange={(e) => setKodeUjian(e.target.value.toUpperCase())}
                    required
                    maxLength={10}
                    autoFocus
                    style={{
                      fontSize: '1.5rem',
                      fontWeight: 700,
                      textAlign: 'center',
                      letterSpacing: '0.15em',
                      textTransform: 'uppercase',
                    }}
                  />
                  <span className="form-hint">
                    Minta kode ujian dari guru pengawas Anda
                  </span>
                </div>

                <button
                  type="submit"
                  className="btn btn--accent btn--lg"
                  disabled={loading || kodeUjian.length < 4}
                  style={{ width: '100%', marginTop: '12px' }}
                >
                  {loading ? (
                    <>
                      <span className="spinner spinner--sm"></span>
                      Memeriksa...
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 justify-center">
                      <span>Lanjutkan</span>
                      <ArrowRight className="w-4 h-4" />
                    </span>
                  )}
                </button>
              </form>
            </div>
          ) : (
            <form onSubmit={handleJoinExam} className={styles.authForm}>
              {error && (
                <div className={styles.authError}>
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5" />
                    <path d="M8 5v3M8 10.5v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                  {error}
                </div>
              )}

              {fromQR && (
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold mb-2">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Terhubung otomatis via QR Code</span>
                </div>
              )}

              {examInfo && (
                <div className={styles.authExamInfo}>
                  <span className={`${styles.authExamTitle} inline-flex items-center gap-1.5`}>
                    <BookOpen className="w-4 h-4 text-sky-600 shrink-0" />
                    <span>{examInfo.title}</span>
                  </span>
                  <span className={styles.authExamDetail}>
                    Kode: {kodeUjian} • Durasi: {examInfo.duration} menit
                  </span>
                </div>
              )}

              <div className="form-group">
                <label className="form-label" htmlFor="nama">Nama Lengkap</label>
                <input
                  id="nama"
                  type="text"
                  className="form-input"
                  placeholder="Masukkan nama lengkap"
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  required
                  autoFocus
                />
              </div>

              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <label className="form-label" htmlFor="kelas" style={{ margin: 0 }}>
                    Kelas / Rombel Terdaftar <span style={{ color: 'var(--danger-500)' }}>*</span>
                  </label>
                  {classesList.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsManualClass(!isManualClass);
                        if (!isManualClass) setKelas('');
                      }}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--primary-600)',
                        fontSize: '11px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        padding: 0
                      }}
                    >
                      {isManualClass ? '← Pilih dari Dropdown' : 'Ketik Manual?'}
                    </button>
                  )}
                </div>

                {!isManualClass && classesList.length > 0 ? (
                  <div style={{ position: 'relative' }}>
                    <select
                      id="kelas"
                      className="form-select"
                      value={kelas}
                      onChange={(e) => {
                        if (e.target.value === '__manual__') {
                          setIsManualClass(true);
                          setKelas('');
                        } else {
                          setKelas(e.target.value);
                        }
                      }}
                      required
                      style={{ width: '100%', appearance: 'auto', cursor: 'pointer', fontWeight: 600 }}
                    >
                      <option value="">-- Pilih Kelas / Rombel Terdaftar --</option>
                      {classesList.map((cls) => (
                        <option key={cls.id || cls.name} value={cls.name}>
                          {cls.name} {cls.grade ? `(Kelas ${cls.grade})` : ''} {cls.academic_year ? `• ${cls.academic_year}` : ''}
                        </option>
                      ))}
                      <option value="__manual__">➕ Kelas saya tidak tercantum (Ketik manual)</option>
                    </select>
                  </div>
                ) : (
                  <input
                    id="kelas"
                    type="text"
                    className="form-input"
                    placeholder="Contoh: XII IPA 1"
                    value={kelas}
                    onChange={(e) => setKelas(e.target.value)}
                    required
                  />
                )}

                <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', marginTop: 4, display: 'block' }}>
                  {!isManualClass && classesList.length > 0
                    ? 'Pilih rombel resmi yang telah didaftarkan pihak sekolah di Manajemen Kelas.'
                    : 'Ketik nama rombel Anda secara lengkap.'}
                </span>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="nis">NIS (Opsional)</label>
                <input
                  id="nis"
                  type="text"
                  className="form-input"
                  placeholder="Nomor Induk Siswa"
                  value={nis}
                  onChange={(e) => setNis(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
                <button
                  type="button"
                  className="btn btn--ghost btn--lg"
                  onClick={() => { setStep(1); setError(''); setFromQR(false); }}
                  style={{ flex: 1 }}
                >
                  <span className="inline-flex items-center gap-1.5 justify-center">
                    <ArrowLeft className="w-4 h-4" />
                    <span>Kembali</span>
                  </span>
                </button>
                <button
                  type="submit"
                  className="btn btn--accent btn--lg"
                  disabled={loading || !nama || !kelas}
                  style={{ flex: 2 }}
                >
                  {loading ? (
                    <>
                      <span className="spinner spinner--sm"></span>
                      Memproses...
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 justify-center">
                      <Play className="w-4 h-4 fill-white" />
                      <span>Mulai Ujian</span>
                    </span>
                  )}
                </button>
              </div>
            </form>
          )}

          <div className={styles.authFooter}>
            <Link href="/login" className={`${styles.authLink} inline-flex items-center gap-1.5`}>
              <GraduationCap className="w-4 h-4 text-sky-600" />
              <span>Guru? Login ke dashboard di sini</span>
            </Link>
          </div>
        </div>
      </div>

      {/* In-App Camera Scanner Modal */}
      <QRScannerModal
        isOpen={showScannerModal}
        onClose={() => setShowScannerModal(false)}
        onScanSuccess={handleScanSuccess}
      />
    </div>
  );
}

export default function MasukUjianPage() {
  return (
    <Suspense
      fallback={
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', backgroundColor: '#0f172a' }}>
          <div className="spinner spinner--xl"></div>
        </div>
      }
    >
      <MasukUjianContent />
    </Suspense>
  );
}
