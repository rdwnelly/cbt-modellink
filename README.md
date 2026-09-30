# 🎓 CBT E School

Aplikasi ujian daring (**Computer Based Test**) berbasis web dan Android yang membungkus **Google Form** dengan lapisan keamanan tinggi: **Kiosk Mode**, deteksi kecurangan real-time, dan **Live Dashboard** interaktif untuk guru pengawas.

---

## 🏛️ Arsitektur Proyek

```
cbt-modellink/
├── web/                  # Next.js 15 (App Router) Web Application
│   ├── app/              # Halaman, Layout & API Routes
│   │   ├── (auth)/       # Login Guru/Admin & Masuk Ujian Siswa
│   │   ├── guru/         # Live Dashboard, Manajemen Sesi, Laporan Pelanggaran
│   │   ├── admin/        # Manajemen Pengguna (Guru/Siswa), Kelas
│   │   ├── ujian/        # Halaman Ujian Siswa Web (Fullscreen, Anti-cheat)
│   │   └── api/          # REST API endpoints (Auth, Sesi, Pelanggaran, Token)
│   └── lib/              # Supabase Client, SSR utilities, Helpers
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
│   ├── migrations/       # Skema database lengkap (001_initial_schema.sql)
│   ├── seed.sql          # Seed data demo (Sekolah, Kelas, Siswa)
│   └── config.toml       # Konfigurasi Supabase local CLI
│
└── docs/                 # Dokumentasi
    └── api.md            # Dokumentasi lengkap seluruh REST API
```

---

## ⚡ Panduan Menjalankan Proyek

### 1. Database (Supabase)
1. Salin isi file `supabase/migrations/001_initial_schema.sql` ke **SQL Editor** pada dashboard proyek Supabase Anda (atau gunakan Supabase CLI: `supabase db push`).
2. Masukkan data awal dengan menjalankan script `supabase/seed.sql`.
3. Aktifkan **Anonymous Sign-Ins** di Supabase Dashboard: `Authentication > Providers > Anonymous Sign-Ins`.
4. Aktifkan **Realtime** untuk tabel `student_sessions`, `violations`, dan `exam_sessions`.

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
- **Kata Sandi**: `superadmin123`
- *Catatan: Akun demo bawaan (guru & siswa) telah dibersihkan.*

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
