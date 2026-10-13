'use client';

import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Users } from 'lucide-react';
import styles from './page.module.css';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTarget = searchParams.get('redirect') || '';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const supabase = createClient();
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (authError) {
        if (
          authError.status === 0 ||
          authError.name === 'AuthRetryableFetchError' ||
          authError.message?.toLowerCase().includes('fetch failed') ||
          authError.message?.toLowerCase().includes('network')
        ) {
          setError('Gagal terhubung ke database. Periksa URL Supabase di file .env.local.');
        } else if (authError.message?.toLowerCase().includes('email not confirmed')) {
          setError('Email belum dikonfirmasi. Cek kotak masuk email Anda atau matikan konfirmasi email di Supabase.');
        } else {
          setError('Email atau kata sandi salah. Silakan coba lagi.');
        }
        return;
      }

      // Cek profile untuk mendapatkan role
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', data.user.id)
        .single();

      if (profileError || !profile) {
        setError('Akun tidak terdaftar sebagai guru atau admin.');
        await supabase.auth.signOut();
        return;
      }

      // Redirect berdasarkan role atau tujuan yang diminta
      if (redirectTarget && (redirectTarget.startsWith('/guru') || redirectTarget.startsWith('/admin'))) {
        window.location.href = redirectTarget;
      } else if (profile.role === 'admin') {
        window.location.href = '/admin/pengguna';
      } else {
        window.location.href = '/guru/dashboard';
      }
    } catch (err) {
      setError('Terjadi kesalahan. Silakan coba lagi.');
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
                <rect width="28" height="28" rx="8" fill="url(#gradLogin)" />
                <path d="M8 10h12M8 14h8M8 18h10" stroke="white" strokeWidth="2" strokeLinecap="round" />
                <defs>
                  <linearGradient id="gradLogin" x1="0" y1="0" x2="28" y2="28">
                    <stop stopColor="#1a7fd4" />
                    <stop offset="1" stopColor="#14c4a0" />
                  </linearGradient>
                </defs>
              </svg>
              <span>CBT E School</span>
            </Link>
            <h1 className={styles.authTitle}>Masuk Dashboard</h1>
            <p className={styles.authSubtitle}>
              Masuk sebagai guru atau admin untuk mengelola ujian
            </p>
          </div>

          <form onSubmit={handleLogin} className={styles.authForm}>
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
              <label className="form-label" htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                className="form-input"
                placeholder="guru@sekolah.sch.id"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="password">Kata Sandi</label>
              <input
                id="password"
                type="password"
                className="form-input"
                placeholder="Masukkan kata sandi"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>

            <button
              type="submit"
              className="btn btn--primary btn--lg"
              disabled={loading}
              style={{ width: '100%' }}
            >
              {loading ? (
                <>
                  <span className="spinner spinner--sm"></span>
                  Memproses...
                </>
              ) : (
                'Masuk'
              )}
            </button>
          </form>

          <div className={styles.authFooter}>
            <Link href="/masuk-ujian" className={`${styles.authLink} inline-flex items-center gap-1.5`}>
              <Users className="w-4 h-4 text-sky-600" />
              <span>Siswa? Masuk ke ujian di sini</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', backgroundColor: '#0f172a' }}>
          <div className="spinner spinner--xl"></div>
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
