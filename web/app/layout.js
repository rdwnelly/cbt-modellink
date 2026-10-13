import { Inter } from 'next/font/google';
import './globals.css';

// Font di-host sendiri oleh Next.js (tanpa @import yang memblokir render)
const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

export const metadata = {
  title: 'CBT E School — Ujian Online Aman dengan Kiosk Mode',
  description:
    'Aplikasi ujian online berbasis Computer Based Test dengan pengamanan Kiosk Mode dan Live Dashboard untuk memantau siswa secara real-time.',
  keywords: 'ujian online, CBT, computer based test, kiosk mode, google form, ujian sekolah',
  authors: [{ name: 'CBT E School' }],
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" className={inter.variable}>
      <body>{children}</body>
    </html>
  );
}
