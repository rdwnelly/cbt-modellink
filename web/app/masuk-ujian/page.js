'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import styles from '../login/page.module.css';

export default function MasukUjianPage() {
  const router = useRouter();
  const [kodeUjian, setKodeUjian] = useState('');
  const [nama, setNama] = useState('');
  const [kelas, setKelas] = useState('');
  const [nis, setNis] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [examInfo, setExamInfo] = useState(null);
  const [step, setStep] = useState(1); // 1: kode ujian, 2: data diri

  const handleCheckCode = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/check-exam', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ examCode: kodeUjian.toUpperCase().trim() }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Kode ujian tidak valid.');
        return;
      }

      setExamInfo(data);
      setStep(2);
    } catch (err) {
      setError('Terjadi kesalahan. Periksa koneksi internet Anda.');
    } finally {
      setLoading(false);
    }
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
                ? 'Masukkan kode ujian yang diberikan guru Anda'
                : 'Lengkapi data diri Anda untuk memulai ujian'}
            </p>
          </div>

          {step === 1 ? (
            <form onSubmit={handleCheckCode} className={styles.authForm}>
              {error && (
                <div className={styles.authError}>
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5" />
                    <path d="M8 5v3M8 10.5v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                  {error}
                </div>
              )}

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
                style={{ width: '100%' }}
              >
                {loading ? (
                  <>
                    <span className="spinner spinner--sm"></span>
                    Memeriksa...
                  </>
                ) : (
                  'Lanjutkan →'
                )}
              </button>
            </form>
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

              {examInfo && (
                <div className={styles.authExamInfo}>
                  <span className={styles.authExamTitle}>📝 {examInfo.title}</span>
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
                <label className="form-label" htmlFor="kelas">Kelas</label>
                <input
                  id="kelas"
                  type="text"
                  className="form-input"
                  placeholder="Contoh: XII IPA 1"
                  value={kelas}
                  onChange={(e) => setKelas(e.target.value)}
                  required
                />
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
                  onClick={() => { setStep(1); setError(''); }}
                  style={{ flex: 1 }}
                >
                  ← Kembali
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
                    '🚀 Mulai Ujian'
                  )}
                </button>
              </div>
            </form>
          )}

          <div className={styles.authFooter}>
            <Link href="/login" className={styles.authLink}>
              🏫 Guru? Login ke dashboard di sini
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
