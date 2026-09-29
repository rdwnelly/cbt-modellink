'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { GraduationCap, ShieldCheck, Users } from 'lucide-react';
import styles from './page.module.css';

export default function LoginPage() {
  const router = useRouter();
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
        setError('Email atau kata sandi salah. Silakan coba lagi.');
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

      // Redirect berdasarkan role
      if (profile.role === 'admin') {
        router.push('/admin/pengguna');
      } else {
        router.push('/guru/dashboard');
      }
      router.refresh();
    } catch (err) {
      setError('Terjadi kesalahan. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    const supabase = createClient();
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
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

            <div className={styles.authDivider}>
              <span>atau</span>
            </div>

            <button
              type="button"
              className="btn btn--ghost btn--lg"
              onClick={handleGoogleLogin}
              style={{ width: '100%' }}
            >
              <svg width="18" height="18" viewBox="0 0 18 18">
                <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 01-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.616z" />
                <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 009 18z" />
                <path fill="#FBBC05" d="M3.964 10.706A5.41 5.41 0 013.682 9c0-.593.102-1.17.282-1.706V4.962H.957A8.996 8.996 0 000 9c0 1.452.348 2.827.957 4.038l3.007-2.332z" />
                <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 00.957 4.962L3.964 7.294C4.672 5.163 6.656 3.58 9 3.58z" />
              </svg>
              Masuk dengan Google
            </button>

            {/* Quick-fill Demo Accounts with Tailwind CSS */}
            <div className="mt-5 p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl text-left">
              <p className="text-xs font-bold text-slate-500 mb-2 uppercase tracking-wider">Akun Demo (Klik untuk Isi Langsung):</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => { setEmail('guru@demo.sch.id'); setPassword('guru123456'); }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-50 text-sky-700 hover:bg-sky-100 border border-sky-200 transition-colors cursor-pointer"
                >
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>Guru Demo</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setEmail('admin@demo.sch.id'); setPassword('admin123456'); }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Admin Demo</span>
                </button>
              </div>
            </div>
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
