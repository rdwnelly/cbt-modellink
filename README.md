# 🎓 CBT E School

Aplikasi ujian daring (**Computer Based Test**) berbasis web dan Android yang membungkus **Google Form** dengan lapisan keamanan tinggi: **Kiosk Mode**, deteksi kecurangan real-time, dan **Live Dashboard** interaktif untuk guru pengawas.

---

## 🏛️ Arsitektur Proyek

```
cbt-modellink/
├── web/                  # Next.js 16 (App Router) Web Application
│   ├── app/              # Halaman, Layout & API Routes
│   │   ├── (auth)/       # Login Guru/Admin & Masuk Ujian Siswa
│   │   ├── guru/         # Live Dashboard, Manajemen Sesi, Laporan Pelanggaran
│   │   ├── admin/        # Manajemen Pengguna (Guru/Siswa), Kelas
│   │   ├── ujian/        # Halaman Ujian Siswa Web (Fullscreen, Anti-cheat)
│   │   └── api/          # REST API endpoints (Auth, Sesi, Pelanggaran, Token)
│   └── lib/              # Supabase Client, otorisasi API (auth.js), Helpers
│
├── mobile/               # React Native (Expo) Android Application
│   ├── src/
│   │   ├── screens/      # LoginScreen, ExamScreen (WebView Kiosk), CompletedScreen
│   │   ├── services/     # Kiosk (FLAG_SECURE, keep-awake), Violation, API Client
│   │   ├── components/   # ViolationOverlay, TokenModal
│   │   └── utils/        # Constants & Theme
│   └── android-native/   # Modul Java native untuk Android LockTask
│
├── supabase/             # Konfigurasi Database & Auth
│   ├── migrations/       # Skema database & RLS (001 – 005, jalankan berurutan)
│   ├── seed.sql          # Seed data demo (Sekolah, Kelas, Siswa)
│   └── config.toml       # Konfigurasi Supabase local CLI
│
└── docs/                 # Dokumentasi
    └── api.md            # Dokumentasi lengkap seluruh REST API
```

---

## ⚡ Panduan Menjalankan Proyek

### 1. Database (Supabase)
1. Jalankan seluruh file di `supabase/migrations/` **secara berurutan** (`001` → `005`) pada **SQL Editor** dashboard Supabase (atau gunakan Supabase CLI: `supabase db push`). Migrasi `004` wajib untuk keamanan: menutup celah siswa membuka kunci sesinya sendiri dan mengaktifkan pengawasan realtime lintas guru. Migrasi `005` wajib untuk fitur "satu sesi per siswa" (siswa terkunci tidak bisa reset dengan masuk ulang).
2. Masukkan data awal dengan menjalankan script `supabase/seed.sql`.
3. Aktifkan **Anonymous Sign-Ins** di Supabase Dashboard: `Authentication > Providers > Anonymous Sign-Ins`.
4. Aktifkan **Realtime** untuk tabel `student_sessions`, `violations`, dan `exam_sessions`.

#### ⚠️ Jaga agar proyek Supabase tidak dijeda
Supabase paket gratis **menjeda proyek setelah 1 minggu tanpa aktivitas**. Proyek yang dijeda membuat
subdomainnya berhenti dikenali DNS, sehingga **login guru/admin dan ujian siswa gagal total** sampai
dipulihkan manual lewat tombol *Restore project* di dashboard.

Repositori ini sudah memuat penjaga aktivitas otomatis di
[`.github/workflows/supabase-keepalive.yml`](.github/workflows/supabase-keepalive.yml): tiap 2 hari ia
menjalankan satu kueri ringan ke database. Agar aktif, tambahkan dua secret di
**GitHub > Settings > Secrets and variables > Actions > New repository secret**:

| Nama secret | Isi |
|---|---|
| `SUPABASE_URL` | `https://xxxxxxxx.supabase.co` (sama dengan `NEXT_PUBLIC_SUPABASE_URL`) |
| `SUPABASE_ANON_KEY` | Kunci **anon public** dari Supabase, bukan `service_role` |

Setelah secret terisi, buka tab **Actions > Penjaga Aktivitas Supabase > Run workflow** untuk menguji
sekali secara manual. Skripnya juga bisa dijalankan dari komputer:

```bash
SUPABASE_URL=https://xxxxxxxx.supabase.co SUPABASE_ANON_KEY=xxx ./scripts/keepalive.sh
```

**Cara mengenali proyek yang sedang dijeda** (bila suatu saat login mati total):
```bash
nslookup <ref>.supabase.co        # NXDOMAIN padahal supabase.com normal = dijeda
supabase projects list            # cari "status":"INACTIVE"
```

Untuk pemakaian ujian sungguhan, paket **Pro ($25/bulan)** tidak pernah menjeda proyek dan menyediakan
cadangan harian — lebih aman daripada mengandalkan penjaga aktivitas saja.

### 2. Web Application (Next.js)

**Menjalankan langsung dari folder utama (Root):**
```bash
# Jalankan server development langsung dari folder utama
npm run dev

# Atau menggunakan script launcher
./start.sh
```

**Atau dari subfolder `web/`:**
```bash
cd web
npm install

# Buat file konfigurasi environment
cp .env.local.example .env.local
# Lengkapi URL Supabase dan API Key pada file .env.local

# Jalankan server development
npm run dev
```

Buka browser di: `http://localhost:3000`
- **Landing Page**: `http://localhost:3000/`
- **Masuk Ujian Siswa**: `http://localhost:3000/masuk-ujian`
- **Login Guru / Admin**: `http://localhost:3000/login`
- **Live Dashboard**: `http://localhost:3000/guru/dashboard`
- **Pengaturan Sistem & Sekolah**: `http://localhost:3000/admin/pengaturan`

**Akun Administrator Resmi:**
- **Email**: `superadmin@gmail.com`
- **Kata Sandi**: diberikan terpisah oleh pengelola sistem (tidak dicantumkan di repositori).
- *Segera ganti kata sandi Super Admin melalui menu Manajemen Pengguna setelah login pertama.*

### 3. Mobile Android App (React Native / Expo)
```bash
cd mobile
npm install

# Jalankan Expo bundler
npx expo start
```
- Pindai QR Code menggunakan aplikasi **Expo Go** pada perangkat Android.
- Sesuaikan alamat server melalui ikon ⚙️ pada aplikasi jika menggunakan perangkat fisik di jaringan Wi-Fi.

---

## 🔒 Fitur Keamanan Integritas Ujian

1. **Android Kiosk Mode**: Mengunci aplikasi di layar depan, mencegah perpindahan aplikasi, tombol Home, Recent Apps, dan split screen.
2. **Anti-Screenshot & Recording**: Penerapan `FLAG_SECURE` pada Android dan pencegahan `PrintScreen` pada web.
3. **Pencegahan Seleksi & Salin-Tempel**: Injeksi JavaScript tingkat DOM menonaktifkan seleksi teks, klik kanan, pencarian Google Lens / Circle to Search, dan copy-cut-paste.
4. **Live Dashboard Real-time**: Guru memantau kehadiran siswa, status aktif/terkunci, dan notifikasi pelanggaran secara langsung tanpa memuat ulang halaman.
5. **Sistem Token Dinamis**: Guru dapat membuat token 8-karakter dengan masa berlaku untuk membuka kunci siswa yang terblokir atau mengizinkan keluar lebih awal.
6. **Antrean Pelanggaran Offline**: Jika koneksi internet siswa terputus, data pelanggaran disimpan di penyimpanan lokal dan disinkronkan otomatis saat kembali online.
7. **Satu Sesi per Siswa**: Siswa yang masuk ulang melanjutkan sesi lama (status & pelanggaran tetap). Membuka akun di perangkat lain menghentikan perangkat lama dan tercatat sebagai pelanggaran.
8. **Deteksi Siswa Terputus**: Dashboard menandai siswa yang tidak mengirim heartbeat > 45 detik (offline / skrip pemantau dimatikan).
9. **Kebijakan per Sesi**: batas terlambat masuk, roster ketat (hanya siswa terdaftar), wajib aplikasi Android, dan token Izin Salin-Tempel individual.
10. **Integrasi Google Form Otomatis**: pasang sekali per Google Form lewat **Pengaturan > Integrasi Google Form**. Identitas siswa (nama, kelas, NIS) terisi otomatis di formulir, dan status siswa langsung menjadi "Selesai" begitu formulir dikirim.

### Integrasi Google Form Otomatis
Admin membuka **Pengaturan > Integrasi Google Form**, lalu mengikuti 4 langkah di halaman tersebut:
1. Buat kode keamanan sekolah (sekali saja).
2. Salin skrip pemasangan yang sudah terisi alamat server dan kode keamanan.
3. Di Google Form: menu titik tiga > **Apps Script**, tempel skrip, pilih fungsi `pasangIntegrasiCBT`, klik **Run**, lalu izinkan akses.
4. Klik **Periksa Sekarang**; formulir yang berhasil dipasang akan muncul di daftar.

Skrip (`docs/apps-script-form-submit.gs`) menambahkan pertanyaan "ID Sesi CBT" di akhir formulir, memasang pemicu kirim formulir, mendeteksi pertanyaan Nama/Kelas/NIS, lalu mendaftarkan formulir ke server. Setiap sesi ujian yang memakai formulir tersebut otomatis terhubung, termasuk sesi yang sudah dibuat sebelumnya. Pengaturan manual per sesi di **Edit Sesi > Integrasi Google Form** tetap tersedia sebagai cadangan.

### Pengaturan Opsional
- **Cloudflare Turnstile** (anti-bot di halaman masuk web): isi `NEXT_PUBLIC_TURNSTILE_SITE_KEY` dan `TURNSTILE_SECRET_KEY` di `.env.local`.
- **Versi minimum aplikasi Android** dan **tautan unduh aplikasi**: Pengaturan > Sistem.
