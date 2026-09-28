# 📚 CBT E School - Dokumentasi API (Application Programming Interface)

Dokumentasi ini mencakup seluruh rute API yang tersedia pada aplikasi **CBT E School** untuk web dan mobile application.

---

## 1. Autentikasi (`/api/auth/`)

### 1.1 Masuk Ujian Siswa
- **Endpoint**: `POST /api/auth/masuk-ujian`
- **Akses**: Publik / Siswa
- **Deskripsi**: Memvalidasi kode sesi ujian, mendaftarkan sesi siswa (anonymous auth), dan menghasilkan ID sesi.
- **Request Body**:
```json
{
  "examCode": "MAT01A",
  "name": "Budi Santoso",
  "studentClass": "XII-IPA-1",
  "nis": "12345678",
  "deviceType": "web" // atau "android"
}
```
- **Response Success (200 OK)**:
```json
{
  "success": true,
  "studentSessionId": "uuid-student-session",
  "examSessionId": "uuid-exam-session",
  "examTitle": "Ujian Matematika Akhir Semester",
  "googleFormUrl": "https://docs.google.com/forms/d/e/.../viewform",
  "securityPolicy": {
    "max_violations": 5,
    "allow_copy_paste": false,
    "auto_lock_on_limit": true
  }
}
```

### 1.2 Validasi Kode Ujian
- **Endpoint**: `GET /api/auth/check-exam?code=MAT01A`
- **Akses**: Publik
- **Deskripsi**: Memeriksa apakah kode ujian valid dan berstatus aktif sebelum siswa mengisi data diri.

### 1.3 Registrasi Akun Guru / Admin
- **Endpoint**: `POST /api/auth/register`
- **Akses**: Admin Sekolah
- **Request Body**:
```json
{
  "email": "guru@sekolah.sch.id",
  "password": "Password123!",
  "fullName": "Dra. Siti Aminah",
  "role": "guru" // "guru" atau "admin"
}
```

---

## 2. Sesi Ujian (`/api/sesi/`)

### 2.1 Daftar Sesi & Buat Sesi Baru
- **Endpoint**: `GET /api/sesi` (Daftar sesi guru)
- **Endpoint**: `POST /api/sesi` (Buat sesi baru)
- **Akses**: Guru & Admin
- **Request Body (POST)**:
```json
{
  "title": "Penilaian Harian Fisika Gelombang",
  "googleFormUrl": "https://docs.google.com/forms/d/e/.../viewform",
  "durationMinutes": 90,
  "classIds": ["uuid-kelas-1", "uuid-kelas-2"],
  "securityPolicy": {
    "max_violations": 5,
    "allow_copy_paste": false,
    "auto_lock_on_limit": true
  }
}
```

### 2.2 Kelola Status Sesi
- **Endpoint**: `PUT /api/sesi/[id]`
- **Akses**: Guru Pemilik Sesi
- **Request Body**:
```json
{
  "status": "active" // "draft" | "active" | "paused" | "ended"
}
```

---

## 3. Deteksi Pelanggaran (`/api/pelanggaran/`)

### 3.1 Catat Pelanggaran Baru
- **Endpoint**: `POST /api/pelanggaran`
- **Akses**: Siswa (Web / Android)
- **Deskripsi**: Mencatat kejadian pelanggaran integritas ujian ke database. Database trigger akan otomatis meningkatkan hitungan pelanggaran dan memancarkan event realtime ke dashboard guru.
- **Request Body**:
```json
{
  "studentSessionId": "uuid-student-session",
  "examSessionId": "uuid-exam-session",
  "type": "tab_switch", // "tab_switch" | "exit_fullscreen" | "app_switch" | "split_screen" | "copy_paste" | "text_search" | "screen_capture" | "window_resize"
  "description": "Siswa berpindah ke aplikasi lain",
  "deviceType": "android"
}
```

### 3.2 Ambil Daftar Pelanggaran
- **Endpoint**: `GET /api/pelanggaran?examSessionId=uuid&studentSessionId=uuid`
- **Akses**: Guru & Admin

---

## 4. Token Pengawas (`/api/token/`)

### 4.1 Buat Token Baru
- **Endpoint**: `POST /api/token`
- **Akses**: Guru
- **Request Body**:
```json
{
  "examSessionId": "uuid-exam-session",
  "studentSessionId": "uuid-student-session", // opsional jika spesifik
  "type": "unlock", // "unlock" | "exit" | "copy_paste_allow"
  "expiresInMinutes": 15
}
```
- **Response**: Mengembalikan kode acak 8 karakter (misal: `X8K2P9Q1`).

### 4.2 Validasi dan Tebus Token
- **Endpoint**: `POST /api/token/validate`
- **Akses**: Siswa (Web / Android)
- **Request Body**:
```json
{
  "code": "X8K2P9Q1",
  "studentSessionId": "uuid-student-session",
  "examSessionId": "uuid-exam-session"
}
```

---

## 5. Manajemen Siswa (`/api/siswa/`)

### 5.1 Reset Sesi Siswa
- **Endpoint**: `POST /api/siswa/reset`
- **Akses**: Guru Pengawas
- **Request Body**:
```json
{
  "studentSessionId": "uuid-student-session",
  "examSessionId": "uuid-exam-session",
  "reason": "Gangguan perangkat tidak disengaja"
}
```

### 5.2 Impor Siswa Masal (CSV/JSON)
- **Endpoint**: `POST /api/siswa/import`
- **Akses**: Guru & Admin
- **Request Body**:
```json
{
  "students": [
    { "nis": "1001", "fullName": "Ahmad Dani", "classId": "uuid-kelas" },
    { "nis": "1002", "fullName": "Bunga Citra", "classId": "uuid-kelas" }
  ]
}
```
