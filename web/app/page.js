import Link from 'next/link';
import {
  LogIn,
  GraduationCap,
  ShieldCheck,
  BarChart2,
  Zap,
  Smartphone,
  Shield,
  Eye,
  BarChart3,
  RotateCcw,
  FileText,
  KeyRound,
  Tablet,
  Laptop,
} from 'lucide-react';
import InstallAppBanner from '@/components/InstallAppBanner';
import styles from './page.module.css';

export default function Home() {
  return (
    <div className={styles.landing}>
      {/* Mobile Install App Popup */}
      <InstallAppBanner />

      {/* Navigation */}
      <nav className={styles.nav}>
        <div className={styles.navInner}>
          <div className={styles.logo}>
            <div className={styles.logoIcon}>
              <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
                <rect width="28" height="28" rx="8" fill="url(#grad1)" />
                <path d="M8 10h12M8 14h8M8 18h10" stroke="white" strokeWidth="2" strokeLinecap="round" />
                <path d="M20 16l2 2-2 2" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <defs>
                  <linearGradient id="grad1" x1="0" y1="0" x2="28" y2="28">
                    <stop stopColor="#1a7fd4" />
                    <stop offset="1" stopColor="#14c4a0" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
            <span className={styles.logoText}>CBT E School</span>
          </div>
          <div className={styles.navLinks}>
            <Link href="/masuk-ujian" className={styles.navLink}>
              Masuk Ujian
            </Link>
            <Link href="/login" className={`btn btn--primary ${styles.navBtn}`}>
              Login Guru
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className={styles.hero}>
        <div className={styles.heroBackground}>
          <div className={styles.heroBlobOne}></div>
          <div className={styles.heroBlobTwo}></div>
          <div className={styles.heroGrid}></div>
        </div>
        <div className={styles.heroContent}>
          <div className={styles.heroBadge}>
            <span className={styles.heroBadgeDot}></span>
            Ujian Online Aman & Terpercaya
          </div>
          <h1 className={styles.heroTitle}>
            Ujian Online dengan
            <span className={styles.heroGradient}> Pengamanan Kiosk Mode</span>
            <br />& Live Dashboard
          </h1>
          <p className={styles.heroSubtitle}>
            Bungkus Google Form yang sudah ada dengan lapisan keamanan canggih.
            Kunci perangkat siswa, deteksi kecurangan real-time,
            dan pantau semua peserta dari satu dashboard.
          </p>
          <div className={styles.heroActions}>
            <Link href="/masuk-ujian" className="btn btn--accent btn--xl inline-flex items-center gap-2">
              <LogIn className="w-5 h-5" />
              <span>Masuk Ujian</span>
            </Link>
            <Link href="/login" className="btn btn--ghost btn--xl inline-flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-sky-400" />
              <span>Dashboard Guru</span>
            </Link>
          </div>
          <div className={styles.heroStats}>
            <div className={styles.heroStat}>
              <span className={styles.heroStatValue}><ShieldCheck className="w-6 h-6 text-sky-400 inline" /></span>
              <span className={styles.heroStatLabel}>Kiosk Mode</span>
            </div>
            <div className={styles.heroStatDivider}></div>
            <div className={styles.heroStat}>
              <span className={styles.heroStatValue}><BarChart2 className="w-6 h-6 text-emerald-400 inline" /></span>
              <span className={styles.heroStatLabel}>Live Dashboard</span>
            </div>
            <div className={styles.heroStatDivider}></div>
            <div className={styles.heroStat}>
              <span className={styles.heroStatValue}><Zap className="w-6 h-6 text-amber-400 inline" /></span>
              <span className={styles.heroStatLabel}>Real-time</span>
            </div>
            <div className={styles.heroStatDivider}></div>
            <div className={styles.heroStat}>
              <span className={styles.heroStatValue}><Smartphone className="w-6 h-6 text-indigo-400 inline" /></span>
              <span className={styles.heroStatLabel}>Multi Device</span>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className={styles.features} id="fitur">
        <div className="container">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>Fitur Unggulan</h2>
            <p className={styles.sectionSubtitle}>
              Semua yang Anda butuhkan untuk menyelenggarakan ujian online yang aman dan efisien
            </p>
          </div>
          <div className={styles.featureGrid}>
            <div className={styles.featureCard}>
              <div className={styles.featureIcon} style={{ background: 'linear-gradient(135deg, #3b82f6, #1d4ed8)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Shield className="w-6 h-6 text-white" />
              </div>
              <h3 className={styles.featureTitle}>Kiosk Mode Android</h3>
              <p className={styles.featureDesc}>
                Kunci layar HP siswa otomatis. Tidak bisa pindah aplikasi,
                split screen, atau keluar dari layar ujian tanpa izin guru.
              </p>
            </div>
            <div className={styles.featureCard}>
              <div className={styles.featureIcon} style={{ background: 'linear-gradient(135deg, #8b5cf6, #6d28d9)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Eye className="w-6 h-6 text-white" />
              </div>
              <h3 className={styles.featureTitle}>Deteksi Kecurangan</h3>
              <p className={styles.featureDesc}>
                Sistem otomatis mendeteksi pindah tab, keluar layar penuh,
                salin-tempel, dan upaya curang lainnya secara real-time.
              </p>
            </div>
            <div className={styles.featureCard}>
              <div className={styles.featureIcon} style={{ background: 'linear-gradient(135deg, #14b8a6, #0d9488)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <BarChart3 className="w-6 h-6 text-white" />
              </div>
              <h3 className={styles.featureTitle}>Live Dashboard</h3>
              <p className={styles.featureDesc}>
                Pantau status dan pelanggaran setiap siswa secara real-time.
                Terima peringatan instan dan ambil tindakan langsung.
              </p>
            </div>
            <div className={styles.featureCard}>
              <div className={styles.featureIcon} style={{ background: 'linear-gradient(135deg, #f59e0b, #d97706)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <RotateCcw className="w-6 h-6 text-white" />
              </div>
              <h3 className={styles.featureTitle}>Reset Jarak Jauh</h3>
              <p className={styles.featureDesc}>
                Reset sesi siswa bermasalah dengan satu klik dari dashboard
                tanpa harus mendatangi meja siswa.
              </p>
            </div>
            <div className={styles.featureCard}>
              <div className={styles.featureIcon} style={{ background: 'linear-gradient(135deg, #ec4899, #be185d)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <FileText className="w-6 h-6 text-white" />
              </div>
              <h3 className={styles.featureTitle}>Google Form Wrapper</h3>
              <p className={styles.featureDesc}>
                Gunakan soal Google Form yang sudah ada. Tidak perlu menyusun ulang.
                Cukup tempel tautan dan siswa langsung bisa ujian.
              </p>
            </div>
            <div className={styles.featureCard}>
              <div className={styles.featureIcon} style={{ background: 'linear-gradient(135deg, #06b6d4, #0284c7)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <KeyRound className="w-6 h-6 text-white" />
              </div>
              <h3 className={styles.featureTitle}>Sistem Token</h3>
              <p className={styles.featureDesc}>
                Berikan token khusus untuk membuka kunci, memberi izin keluar,
                atau mengizinkan salin-tempel kepada siswa tertentu.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className={styles.howItWorks}>
        <div className="container">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>Cara Kerja</h2>
            <p className={styles.sectionSubtitle}>
              Empat langkah sederhana untuk menyelenggarakan ujian yang aman
            </p>
          </div>
          <div className={styles.stepsGrid}>
            <div className={styles.step}>
              <div className={styles.stepNumber}>1</div>
              <div className={styles.stepContent}>
                <h3 className={styles.stepTitle}>Buat Soal di Google Form</h3>
                <p className={styles.stepDesc}>
                  Buat soal ujian di Google Form seperti biasa. Tidak ada perubahan pada cara Anda membuat soal.
                </p>
              </div>
            </div>
            <div className={styles.stepConnector}></div>
            <div className={styles.step}>
              <div className={styles.stepNumber}>2</div>
              <div className={styles.stepContent}>
                <h3 className={styles.stepTitle}>Buat Sesi Ujian</h3>
                <p className={styles.stepDesc}>
                  Login ke dashboard, tempel tautan Google Form, pilih kelas dan atur waktu ujian.
                </p>
              </div>
            </div>
            <div className={styles.stepConnector}></div>
            <div className={styles.step}>
              <div className={styles.stepNumber}>3</div>
              <div className={styles.stepContent}>
                <h3 className={styles.stepTitle}>Bagikan Kode Ujian</h3>
                <p className={styles.stepDesc}>
                  Sistem menghasilkan kode ujian unik. Bagikan kepada siswa untuk masuk ke ujian.
                </p>
              </div>
            </div>
            <div className={styles.stepConnector}></div>
            <div className={styles.step}>
              <div className={styles.stepNumber}>4</div>
              <div className={styles.stepContent}>
                <h3 className={styles.stepTitle}>Pantau Live Dashboard</h3>
                <p className={styles.stepDesc}>
                  Awasi siswa secara real-time. Terima peringatan pelanggaran dan ambil tindakan langsung.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Platform Support */}
      <section className={styles.platforms}>
        <div className="container">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>Mendukung Berbagai Perangkat</h2>
            <p className={styles.sectionSubtitle}>
              Siswa dapat ujian dari perangkat apa pun
            </p>
          </div>
          <div className={styles.platformGrid}>
            <div className={styles.platformCard}>
              <div className={styles.platformIcon} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Smartphone className="w-8 h-8 text-sky-500" />
              </div>
              <h3 className={styles.platformName}>Android</h3>
              <span className={`badge badge--active ${styles.platformBadge}`}>
                Keamanan Tinggi
              </span>
              <p className={styles.platformDesc}>
                Kiosk Mode penuh — kunci perangkat, blokir aplikasi lain dan split screen
              </p>
            </div>
            <div className={styles.platformCard}>
              <div className={styles.platformIcon} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Tablet className="w-8 h-8 text-slate-700" />
              </div>
              <h3 className={styles.platformName}>iPhone & iPad</h3>
              <span className={`badge badge--joined ${styles.platformBadge}`}>
                Deteksi & Lapor
              </span>
              <p className={styles.platformDesc}>
                Akses via browser dengan deteksi pelanggaran dan pelaporan ke dashboard
              </p>
            </div>
            <div className={styles.platformCard}>
              <div className={styles.platformIcon} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Laptop className="w-8 h-8 text-indigo-500" />
              </div>
              <h3 className={styles.platformName}>Laptop & Chromebook</h3>
              <span className={`badge badge--joined ${styles.platformBadge}`}>
                Deteksi & Lapor
              </span>
              <p className={styles.platformDesc}>
                Akses via browser web dengan pengawasan aktif dan mode layar penuh
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className={styles.cta}>
        <div className="container">
          <div className={styles.ctaCard}>
            <h2 className={styles.ctaTitle}>Siap Menyelenggarakan Ujian yang Aman?</h2>
            <p className={styles.ctaSubtitle}>
              Mulai gunakan CBT E School sekarang dan tingkatkan integritas ujian di sekolah Anda.
            </p>
            <div className={styles.ctaActions}>
              <Link href="/login" className="btn btn--primary btn--xl">
                Mulai Sekarang →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className={styles.footer}>
        <div className="container">
          <div className={styles.footerContent}>
            <div className={styles.footerBrand}>
              <div className={styles.logo}>
                <div className={styles.logoIcon}>
                  <svg width="24" height="24" viewBox="0 0 28 28" fill="none">
                    <rect width="28" height="28" rx="8" fill="url(#grad2)" />
                    <path d="M8 10h12M8 14h8M8 18h10" stroke="white" strokeWidth="2" strokeLinecap="round" />
                    <defs>
                      <linearGradient id="grad2" x1="0" y1="0" x2="28" y2="28">
                        <stop stopColor="#1a7fd4" />
                        <stop offset="1" stopColor="#14c4a0" />
                      </linearGradient>
                    </defs>
                  </svg>
                </div>
                <span className={styles.logoText}>CBT E School</span>
              </div>
              <p className={styles.footerDesc}>
                Aplikasi Ujian Online Berbasis Computer Based Test dengan
                Pengamanan Kiosk Mode dan Live Dashboard.
              </p>
            </div>
            <div className={styles.footerLinks}>
              <Link href="/masuk-ujian">Masuk Ujian</Link>
              <Link href="/login">Login Guru</Link>
            </div>
          </div>
          <div className={styles.footerBottom}>
            <p>© {new Date().getFullYear()} CBT E School. Hak cipta dilindungi.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
