/** @type {import('next').NextConfig} */
const nextConfig = {
  // Hanya berlaku saat `npm run dev`: izinkan HP di Wi-Fi yang sama (alamat
  // jaringan lokal 192.168.x.x / 10.x.x.x) memuat halaman dev + live-reload.
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '*.local'],

  // Mengizinkan Google Form di-embed via iframe
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
