import './globals.css';

export const metadata = {
  title: 'CBT E School — Ujian Online Aman dengan Kiosk Mode',
  description:
    'Aplikasi ujian online berbasis Computer Based Test dengan pengamanan Kiosk Mode dan Live Dashboard untuk memantau siswa secara real-time.',
  keywords: 'ujian online, CBT, computer based test, kiosk mode, google form, ujian sekolah',
  authors: [{ name: 'CBT E School' }],
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
