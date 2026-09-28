# 📱 CBT E School - Mobile Android App (React Native / Expo)

Aplikasi klien ujian siswa berbasis Android dengan pengamanan **Kiosk Mode**, pencegahan kecurangan, dan integrasi Google Form secara real-time.

---

## 🚀 Fitur Utama

- **Kiosk Mode (Screen Pinning / Lock Task)**: Mengunci navigasi sistem Android sehingga tombol Home, Recent Apps, dan Panel Notifikasi tidak dapat disalahgunakan.
- **Blokir Screenshot & Recording**: Mengaktifkan `FLAG_SECURE` (`expo-screen-capture`) untuk mencegah tangkapan layar.
- **Keep Awake**: Mencegah layar mati saat ujian sedang berjalan (`expo-keep-awake`).
- **Anti Copy-Paste & Seleksi Teks**: Injeksi JavaScript ke WebView Google Form untuk menonaktifkan seleksi teks, klik kanan, pencarian Google Lens/Circle to Search, dan salin-tempel.
- **Deteksi Pelanggaran Real-time**: Memantau perpindahan aplikasi (`AppState`), split-screen, dan melaporkannya langsung ke Live Dashboard Guru.
- **Penyimpanan Pelanggaran Offline**: Menyimpan catatan pelanggaran secara lokal jika internet terputus dan melakukan sinkronisasi otomatis saat online kembali.
- **Deteksi Otomatis Selesai**: Mendeteksi konfirmasi pengiriman respons formulir Google Form untuk mengakhiri sesi secara aman.
- **Token Buka Kunci & Izin Keluar**: Mekanisme pembukaan kunci jika siswa terkunci atau meminta izin keluar lebih awal menggunakan token 8-karakter dari guru pengawas.

---

## 🛠️ Cara Menjalankan

### 1. Menjalankan di Expo Go (Development)
```bash
cd mobile
npm start
```
- Pindai QR Code menggunakan aplikasi **Expo Go** di HP Android (tersedia di Google Play Store).
- Pastikan HP Android dan laptop berada di jaringan Wi-Fi yang sama.
- Masukkan URL server Next.js (misal: `http://192.168.1.100:3000`) melalui ikon gerigi ⚙️ di pojok kanan atas aplikasi.

### 2. Membangun APK Standalone (Production)
Untuk memanfaatkan penuh native Lock Task Android di perangkat sekolah:
```bash
# Generate project Android native
npx expo prebuild

# Build APK debug langsung
cd android && ./gradlew assembleDebug
```
File APK akan berada di: `android/app/build/outputs/apk/debug/app-debug.apk`.
