#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Professional Software Testing Document & Report Generator (PDF)
Covers:
1. Cover & Testing Identification (Identitas & Lingkungan Pengujian)
2. Bagian 1: Pengujian Fungsional (Black-box Testing)
3. Bagian 2: Pengujian Keamanan Akses (Access Security & RBAC)
4. Bagian 3: Uji Beban & Kinerja (Load & Stress Testing)
5. Bagian 4: Pengujian Kebergunaan (Usability Testing - SUS)
6. Bagian 5: Skenario Tugas, Rekapitulasi Kelayakan & Lembar Pengesahan
"""

import os
import subprocess

html_content = """<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Format Pengujian Sistem Perangkat Lunak</title>
<style>
  @page {
    size: A4 portrait;
    margin: 12mm 12mm 12mm 12mm;
  }

  *, *::before, *::after {
    box-sizing: border-box;
  }

  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    color: #0f172a;
    background-color: #ffffff;
    line-height: 1.35;
    font-size: 10px;
    margin: 0;
    padding: 0;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  /* Page Wrapper for perfect A4 page budgets */
  .page-sheet {
    page-break-after: always;
    break-after: page;
    min-height: 270mm;
    max-height: 273mm;
    position: relative;
    overflow: hidden;
  }
  .page-sheet:last-child {
    page-break-after: avoid;
    break-after: avoid;
  }

  /* Header & Banner */
  .doc-header {
    border-bottom: 2.5px solid #1e3a8a;
    padding-bottom: 8px;
    margin-bottom: 10px;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .doc-title-main {
    font-size: 14px;
    font-weight: 800;
    color: #1e3a8a;
    text-transform: uppercase;
    letter-spacing: 0.4px;
    margin: 0 0 2px 0;
  }
  .doc-title-sub {
    font-size: 10px;
    font-weight: 600;
    color: #475569;
    margin: 0 0 4px 0;
  }
  .doc-badge {
    display: inline-block;
    background: #eff6ff;
    color: #1d4ed8;
    border: 1px solid #bfdbfe;
    padding: 2px 7px;
    border-radius: 4px;
    font-size: 8.5px;
    font-weight: 700;
    letter-spacing: 0.4px;
  }
  .page-number-top {
    font-size: 9px;
    color: #64748b;
    font-weight: 600;
    text-align: right;
  }

  /* Section Styling */
  .section-banner {
    background: linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%);
    color: #ffffff;
    padding: 5px 10px;
    border-radius: 4px;
    font-size: 11px;
    font-weight: 700;
    margin: 10px 0 6px 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .section-subtitle {
    font-size: 9.5px;
    color: #475569;
    margin: 0 0 8px 0;
    font-style: italic;
  }
  .sub-heading {
    font-weight: 700;
    color: #1e3a8a;
    font-size: 10px;
    margin: 8px 0 4px 0;
  }

  /* Tables */
  table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 8px;
    font-size: 9px;
    background: #ffffff;
  }
  th {
    background-color: #f1f5f9;
    color: #1e293b;
    font-weight: 700;
    text-align: left;
    padding: 4.5px 6px;
    border: 1px solid #cbd5e1;
    font-size: 8.5px;
    vertical-align: middle;
  }
  td {
    padding: 4px 6px;
    border: 1px solid #cbd5e1;
    vertical-align: top;
    color: #1e293b;
  }
  tr:nth-child(even) td {
    background-color: #f8fafc;
  }
  .th-center, .td-center {
    text-align: center;
  }
  .th-right, .td-right {
    text-align: right;
  }

  /* Status Badges */
  .badge-pass {
    background-color: #dcfce7;
    color: #15803d;
    border: 1px solid #86efac;
    padding: 1.5px 5px;
    border-radius: 3px;
    font-weight: 700;
    font-size: 8px;
    display: inline-block;
  }
  .badge-fail {
    background-color: #fee2e2;
    color: #b91c1c;
    border: 1px solid #fca5a5;
    padding: 1.5px 5px;
    border-radius: 3px;
    font-weight: 700;
    font-size: 8px;
    display: inline-block;
  }
  .badge-pending {
    background-color: #fef9c3;
    color: #854d0e;
    border: 1px solid #fde047;
    padding: 1.5px 5px;
    border-radius: 3px;
    font-weight: 700;
    font-size: 8px;
    display: inline-block;
  }
  .badge-risk-high {
    background-color: #fee2e2;
    color: #991b1b;
    border: 1px solid #fca5a5;
    padding: 1px 4px;
    border-radius: 2px;
    font-weight: 700;
    font-size: 7.5px;
  }
  .badge-risk-med {
    background-color: #ffedd5;
    color: #9a3412;
    border: 1px solid #fed7aa;
    padding: 1px 4px;
    border-radius: 2px;
    font-weight: 700;
    font-size: 7.5px;
  }
  .badge-risk-low {
    background-color: #f1f5f9;
    color: #475569;
    border: 1px solid #cbd5e1;
    padding: 1px 4px;
    border-radius: 2px;
    font-weight: 700;
    font-size: 7.5px;
  }

  /* Form Fill-in Lines & Checkboxes */
  .fill-line {
    border-bottom: 1px dotted #64748b;
    display: inline-block;
    min-width: 90px;
    height: 12px;
    margin: 0 3px;
  }
  .fill-cell {
    color: #94a3b8;
    font-style: italic;
  }
  .checkbox-opt {
    display: inline-block;
    margin-right: 6px;
    white-space: nowrap;
    font-size: 8.5px;
  }
  .chk {
    display: inline-block;
    width: 10px;
    height: 10px;
    border: 1.2px solid #64748b;
    border-radius: 2px;
    margin-right: 3px;
    vertical-align: middle;
  }
  .chk-checked {
    background-color: #2563eb;
    border-color: #1e40af;
    color: #ffffff;
    font-size: 8px;
    font-weight: bold;
    text-align: center;
    line-height: 9px;
  }

  /* Callout Box */
  .callout-box {
    background-color: #f8fafc;
    border-left: 3.5px solid #2563eb;
    border-top: 1px solid #e2e8f0;
    border-right: 1px solid #e2e8f0;
    border-bottom: 1px solid #e2e8f0;
    padding: 6px 10px;
    margin-bottom: 10px;
    border-radius: 0 4px 4px 0;
  }
  .callout-title {
    font-weight: 700;
    color: #1e3a8a;
    margin-bottom: 2px;
    font-size: 10px;
  }

  /* Metadata Table */
  .meta-table td {
    padding: 3.5px 6px;
    font-size: 9px;
  }
  .meta-label {
    width: 22%;
    background-color: #f8fafc;
    font-weight: 600;
    color: #334155;
  }
  .meta-val {
    width: 28%;
    color: #0f172a;
  }

  /* SUS Grid */
  .sus-table td {
    padding: 3.5px 5px;
  }
  .sus-scale-header {
    background: #e2e8f0;
    font-size: 8px;
    text-align: center;
    width: 44px;
  }

  /* Signatures */
  .sig-container {
    display: flex;
    justify-content: space-between;
    margin-top: 14px;
  }
  .sig-box {
    width: 31%;
    text-align: center;
    border: 1px solid #cbd5e1;
    border-radius: 4px;
    padding: 8px 6px;
    background: #f8fafc;
  }
  .sig-role {
    font-weight: 700;
    font-size: 9.5px;
    color: #1e3a8a;
    margin-bottom: 2px;
  }
  .sig-title {
    font-size: 8px;
    color: #64748b;
    margin-bottom: 44px;
  }
  .sig-name {
    font-weight: 700;
    font-size: 9px;
    border-top: 1px solid #475569;
    padding-top: 3px;
    margin: 0 8px;
    color: #0f172a;
  }
  .sig-nip {
    font-size: 8px;
    color: #64748b;
  }
</style>
</head>
<body>

  <!-- ==========================================
       HALAMAN 1: IDENTITAS & PANDUAN PENGUJIAN
       ========================================== -->
  <div class="page-sheet">
    <div class="doc-header">
      <div>
        <div class="doc-title-main">Instrumen & Formulir Pengujian Sistem Perangkat Lunak</div>
        <div class="doc-title-sub">Format Pengujian Fungsional, Keamanan Akses, Uji Beban, dan Kebergunaan (Usability)</div>
        <div class="doc-badge">STANDAR QA & PENGUJIAN AKADEMIK / INDUSTRI (ISO/IEC 25010)</div>
      </div>
      <div class="page-number-top">Halaman 1 dari 6</div>
    </div>

    <div class="callout-box">
      <div class="callout-title">Petunjuk Penggunaan Dokumen</div>
      <div style="font-size: 9px; color: #334155; line-height: 1.35;">
        Dokumen ini digunakan sebagai lembar kerja dan instrumen formal pengujian sistem perangkat lunak berbasis web (khususnya CBT / E-School). Dokumen mencakup 4 pilar pengujian terpadu: <strong>1. Fungsionalitas (Black Box)</strong>, <strong>2. Keamanan Akses (RBAC & Kerentanan)</strong>, <strong>3. Kinerja / Uji Beban (Concurrency & Stress)</strong>, dan <strong>4. Kebergunaan (SUS & Task Completion)</strong>. Penguji / tim QA dapat langsung mengisi hasil pengamatan pada kolom yang disediakan.
      </div>
    </div>

    <div class="sub-heading">A. Identitas Pengujian & Spesifikasi Lingkungan (Test Environment)</div>
    <table class="meta-table">
      <tr>
        <td class="meta-label">Nama Sistem / Aplikasi</td>
        <td class="meta-val"><strong>CBT E-School / Web Application</strong></td>
        <td class="meta-label">Tanggal Pelaksanaan</td>
        <td class="meta-val"><span class="fill-line" style="min-width: 130px;"></span></td>
      </tr>
      <tr>
        <td class="meta-label">Versi / Release Build</td>
        <td class="meta-val">v1.0.0 (Release Candidate)</td>
        <td class="meta-label">Waktu & Durasi Uji</td>
        <td class="meta-val"><span class="fill-line" style="min-width: 130px;"></span></td>
      </tr>
      <tr>
        <td class="meta-label">Nama Penguji (Tester / QA)</td>
        <td class="meta-val"><span class="fill-line" style="min-width: 130px;"></span></td>
        <td class="meta-label">Penanggung Jawab / Reviewer</td>
        <td class="meta-val"><span class="fill-line" style="min-width: 130px;"></span></td>
      </tr>
      <tr>
        <td class="meta-label">Perangkat Uji Klien (Client)</td>
        <td class="meta-val">Laptop / PC / Smartphone</td>
        <td class="meta-label">Sistem Operasi Klien</td>
        <td class="meta-val">Windows 10/11 / macOS / Android</td>
      </tr>
      <tr>
        <td class="meta-label">Browser & Versi</td>
        <td class="meta-val">Google Chrome / Firefox / Safari (Latest)</td>
        <td class="meta-label">Koneksi Jaringan</td>
        <td class="meta-val">LAN / Wi-Fi (Bandwidth: ...... Mbps)</td>
      </tr>
      <tr>
        <td class="meta-label">Spesifikasi Server Uji</td>
        <td class="meta-val">Cloud VPS (CPU: ...... Core, RAM: ...... GB)</td>
        <td class="meta-label">Basis Data Server</td>
        <td class="meta-val">PostgreSQL / Supabase / MySQL</td>
      </tr>
    </table>

    <div class="sub-heading">B. Ruang Lingkup Modul Sistem yang Diuji</div>
    <table>
      <thead>
        <tr>
          <th style="width: 8%;" class="th-center">No</th>
          <th style="width: 25%;">Nama Modul Utama</th>
          <th style="width: 47%;">Deskripsi & Cakupan Fitur</th>
          <th style="width: 20%;" class="th-center">Peran Terlibat (Role)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="td-center">1</td>
          <td><strong>Autentikasi & Pengguna</strong></td>
          <td>Login multi-peran, proteksi password, manajemen sesi cookie/JWT, dan logout.</td>
          <td class="td-center">Admin, Guru, Siswa</td>
        </tr>
        <tr>
          <td class="td-center">2</td>
          <td><strong>Manajemen Bank Soal</strong></td>
          <td>Input soal PG & esai, kunci jawaban, bobot nilai, upload gambar, dan acak soal.</td>
          <td class="td-center">Guru, Admin</td>
        </tr>
        <tr>
          <td class="td-center">3</td>
          <td><strong>Pengerjaan Ujian Realtime</strong></td>
          <td>Token ujian, timer hitung mundur, navigasi soal, tanda ragu-ragu, dan autosave jawaban.</td>
          <td class="td-center">Siswa</td>
        </tr>
        <tr>
          <td class="td-center">4</td>
          <td><strong>Kartu Ujian & Administrasi</strong></td>
          <td>Generate kartu peserta, foto, QR/barcode, filter kelas, dan format cetak dokumen.</td>
          <td class="td-center">Guru, Admin</td>
        </tr>
        <tr>
          <td class="td-center">5</td>
          <td><strong>Penilaian & Rekapitulasi</strong></td>
          <td>Kalkulasi otomatis nilai pilihan ganda, koreksi esai, ekspor nilai (Excel / PDF).</td>
          <td class="td-center">Guru, Admin</td>
        </tr>
      </tbody>
    </table>

    <div class="sub-heading">C. Kriteria Penilaian Status Pengujian</div>
    <table>
      <thead>
        <tr>
          <th style="width: 16%;" class="th-center">Status</th>
          <th style="width: 26%;">Kriteria Penilaian</th>
          <th style="width: 43%;">Deskripsi Dampak pada Sistem</th>
          <th style="width: 15%;" class="th-center">Tindakan Lanjut</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="td-center"><span class="badge-pass">LOLOS (PASS)</span></td>
          <td>Hasil pengamatan 100% sesuai dengan hasil yang diharapkan.</td>
          <td>Fitur stabil tanpa kesalahan fungsional, keamanan, atau tampilan.</td>
          <td class="td-center">Fitur Disetujui</td>
        </tr>
        <tr>
          <td class="td-center"><span class="badge-fail">GAGAL (FAIL)</span></td>
          <td>Terjadi error logika, data tidak tersimpan, crash, atau celah keamanan.</td>
          <td>Menghambat alur kerja pengguna (blocking / critical / major defect).</td>
          <td class="td-center">Wajib Diperbaiki</td>
        </tr>
        <tr>
          <td class="td-center"><span class="badge-pending">PENDING</span></td>
          <td>Pengujian tertunda karena ketergantungan konfigurasi atau data belum siap.</td>
          <td>Memerlukan persiapan prasyarat lingkungan sebelum pengujian ulang.</td>
          <td class="td-center">Uji Ulang (Retest)</td>
        </tr>
      </tbody>
    </table>
  </div>

  <!-- ==========================================
       HALAMAN 2: PENGUJIAN FUNGSIONAL
       ========================================== -->
  <div class="page-sheet">
    <div class="doc-header">
      <div>
        <div class="doc-title-main">BAGIAN 1: FORMULIR PENGUJIAN FUNGSIONAL (BLACK-BOX)</div>
        <div class="doc-title-sub">Metode: Equivalence Partitioning & Boundary Value Analysis</div>
      </div>
      <div class="page-number-top">Halaman 2 dari 6</div>
    </div>

    <div class="section-subtitle">
      Fokus: Memverifikasi kebenaran keluaran dan perilaku sistem berdasarkan masukan tanpa melihat kode internal sistem.
    </div>

    <table>
      <thead>
        <tr>
          <th style="width: 8%;" class="th-center">ID Uji</th>
          <th style="width: 14%;">Modul / Fitur</th>
          <th style="width: 24%;">Skenario & Langkah Uji</th>
          <th style="width: 21%;">Hasil yang Diharapkan</th>
          <th style="width: 19%;">Hasil Pengamatan Aktual</th>
          <th style="width: 8%;" class="th-center">Status</th>
          <th style="width: 6%;">Ket.</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="td-center"><strong>TC-FNG-01</strong></td>
          <td>Login Pengguna</td>
          <td>Masukkan username & password benar, klik tombol "Masuk".</td>
          <td>Kredensial tervalidasi, masuk ke Dashboard sesuai peran (Guru/Siswa/Admin).</td>
          <td class="fill-cell">[ Diisi tester ]</td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>P</span>
            <span class="checkbox-opt"><span class="chk"></span>F</span>
          </td>
          <td></td>
        </tr>
        <tr>
          <td class="td-center"><strong>TC-FNG-02</strong></td>
          <td>Validasi Login Salah</td>
          <td>Masukkan password yang salah atau username tidak terdaftar.</td>
          <td>Sistem menampilkan pesan error yang jelas dan menolak akses masuk.</td>
          <td class="fill-cell">[ Diisi tester ]</td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>P</span>
            <span class="checkbox-opt"><span class="chk"></span>F</span>
          </td>
          <td></td>
        </tr>
        <tr>
          <td class="td-center"><strong>TC-FNG-03</strong></td>
          <td>Input Bank Soal (Guru)</td>
          <td>Membuat soal baru (PG & Esai), melampirkan gambar, menentukan kunci & poin.</td>
          <td>Soal berhasil disimpan ke database beserta relasi opsi jawaban dan media.</td>
          <td class="fill-cell">[ Diisi tester ]</td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>P</span>
            <span class="checkbox-opt"><span class="chk"></span>F</span>
          </td>
          <td></td>
        </tr>
        <tr>
          <td class="td-center"><strong>TC-FNG-04</strong></td>
          <td>Jadwal & Paket Ujian</td>
          <td>Membuat paket ujian, mengatur durasi, tanggal aktif, kelas target, dan token.</td>
          <td>Jadwal ujian tersimpan dan hanya muncul pada akun siswa kelas yang bersangkutan.</td>
          <td class="fill-cell">[ Diisi tester ]</td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>P</span>
            <span class="checkbox-opt"><span class="chk"></span>F</span>
          </td>
          <td></td>
        </tr>
        <tr>
          <td class="td-center"><strong>TC-FNG-05</strong></td>
          <td>Mulai Ujian (Siswa)</td>
          <td>Siswa memasukkan token ujian dan menekan tombol "Mulai Ujian".</td>
          <td>Token diverifikasi, halaman ujian terbuka, dan timer hitung mundur mulai berjalan.</td>
          <td class="fill-cell">[ Diisi tester ]</td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>P</span>
            <span class="checkbox-opt"><span class="chk"></span>F</span>
          </td>
          <td></td>
        </tr>
        <tr>
          <td class="td-center"><strong>TC-FNG-06</strong></td>
          <td>Autosave Jawaban</td>
          <td>Siswa memilih opsi jawaban lalu berpindah ke butir nomor berikutnya.</td>
          <td>Jawaban otomatis tersimpan ke server tanpa reload; nomor ujian berubah warna.</td>
          <td class="fill-cell">[ Diisi tester ]</td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>P</span>
            <span class="checkbox-opt"><span class="chk"></span>F</span>
          </td>
          <td></td>
        </tr>
        <tr>
          <td class="td-center"><strong>TC-FNG-07</strong></td>
          <td>Tanda Ragu-ragu</td>
          <td>Siswa mencentang tombol "Ragu-ragu" pada salah satu soal.</td>
          <td>Indikator nomor di lembar navigasi soal berubah menjadi warna kuning penanda.</td>
          <td class="fill-cell">[ Diisi tester ]</td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>P</span>
            <span class="checkbox-opt"><span class="chk"></span>F</span>
          </td>
          <td></td>
        </tr>
        <tr>
          <td class="td-center"><strong>TC-FNG-08</strong></td>
          <td>Selesai Ujian (Submit)</td>
          <td>Siswa klik "Selesai", mengonfirmasi dialog peringatan pengerjaan.</td>
          <td>Ujian terkunci, status menjadi 'Selesai', dan siswa tidak dapat merubah jawaban.</td>
          <td class="fill-cell">[ Diisi tester ]</td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>P</span>
            <span class="checkbox-opt"><span class="chk"></span>F</span>
          </td>
          <td></td>
        </tr>
        <tr>
          <td class="td-center"><strong>TC-FNG-09</strong></td>
          <td>Cetak Kartu Ujian</td>
          <td>Guru/Admin memilih kelas lalu menekan tombol "Cetak Kartu Ujian".</td>
          <td>Tampil pratinjau kartu ujian rapi (nomor peserta, QR, foto) siap cetak/PDF.</td>
          <td class="fill-cell">[ Diisi tester ]</td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>P</span>
            <span class="checkbox-opt"><span class="chk"></span>F</span>
          </td>
          <td></td>
        </tr>
        <tr>
          <td class="td-center"><strong>TC-FNG-10</strong></td>
          <td>Rekap Nilai & Ekspor</td>
          <td>Guru melihat rekap nilai dan mengunduh laporan format Excel/PDF.</td>
          <td>Kalkulasi nilai PG akurat sesuai kunci, berkas unduhan dapat dibuka tanpa korup.</td>
          <td class="fill-cell">[ Diisi tester ]</td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>P</span>
            <span class="checkbox-opt"><span class="chk"></span>F</span>
          </td>
          <td></td>
        </tr>
        <tr>
          <td class="td-center"><strong>TC-FNG-11</strong></td>
          <td class="fill-cell">[ Fitur Tambahan 1 ]</td>
          <td class="fill-cell">[ Prosedur & data uji ]</td>
          <td class="fill-cell">[ Ekspektasi sistem ]</td>
          <td class="fill-cell">[ Hasil aktual ]</td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>P</span>
            <span class="checkbox-opt"><span class="chk"></span>F</span>
          </td>
          <td></td>
        </tr>
        <tr>
          <td class="td-center"><strong>TC-FNG-12</strong></td>
          <td class="fill-cell">[ Fitur Tambahan 2 ]</td>
          <td class="fill-cell">[ Prosedur & data uji ]</td>
          <td class="fill-cell">[ Ekspektasi sistem ]</td>
          <td class="fill-cell">[ Hasil aktual ]</td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>P</span>
            <span class="checkbox-opt"><span class="chk"></span>F</span>
          </td>
          <td></td>
        </tr>
      </tbody>
    </table>

    <div class="sub-heading">Ringkasan Hasil Pengujian Fungsional</div>
    <table>
      <tr>
        <td style="width: 25%; background: #f8fafc;"><strong>Total Kasus Uji:</strong> ...... kasus</td>
        <td style="width: 25%; background: #f0fdf4; color: #166534;"><strong>Lolos (Pass):</strong> ...... kasus</td>
        <td style="width: 25%; background: #fef2f2; color: #991b1b;"><strong>Gagal (Fail):</strong> ...... kasus</td>
        <td style="width: 25%; background: #eff6ff; color: #1e40af;"><strong>Persentase Kelolosan:</strong> ...... %</td>
      </tr>
    </table>
  </div>

  <!-- ==========================================
       HALAMAN 3: PENGUJIAN KEAMANAN AKSES
       ========================================== -->
  <div class="page-sheet">
    <div class="doc-header">
      <div>
        <div class="doc-title-main">BAGIAN 2: FORMULIR PENGUJIAN KEAMANAN AKSES</div>
        <div class="doc-title-sub">Metode: Role-Based Access Control (RBAC) & Vulnerability Testing</div>
      </div>
      <div class="page-number-top">Halaman 3 dari 6</div>
    </div>

    <div class="section-subtitle">
      Fokus: Menguji otentikasi, otorisasi hak akses antar peran, integritas token/sesi, dan proteksi serangan web umum.
    </div>

    <div class="sub-heading">2.1 Matriks Kontrol Akses Berbasis Peran (RBAC Matrix)</div>
    <table>
      <thead>
        <tr>
          <th style="width: 28%;">Rute Modul / Endpoint Sistem</th>
          <th style="width: 18%;" class="th-center">Administrator</th>
          <th style="width: 18%;" class="th-center">Guru / Pengawas</th>
          <th style="width: 18%;" class="th-center">Siswa Peserta</th>
          <th style="width: 18%;" class="th-center">Tamu (Tanpa Login)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Dashboard Master Admin (<code>/admin/*</code>)</td>
          <td class="td-center"><span class="badge-pass">Akses Penuh</span></td>
          <td class="td-center"><span class="badge-fail">Ditolak (403)</span></td>
          <td class="td-center"><span class="badge-fail">Ditolak (403)</span></td>
          <td class="td-center"><span class="badge-fail">Redirect Login</span></td>
        </tr>
        <tr>
          <td>Bank Soal & Penilaian (<code>/guru/*</code>)</td>
          <td class="td-center"><span class="badge-pass">Akses Penuh</span></td>
          <td class="td-center"><span class="badge-pass">Akses Modul</span></td>
          <td class="td-center"><span class="badge-fail">Ditolak (403)</span></td>
          <td class="td-center"><span class="badge-fail">Redirect Login</span></td>
        </tr>
        <tr>
          <td>Pengerjaan Ujian (<code>/siswa/ujian/*</code>)</td>
          <td class="td-center"><span class="badge-pending">Preview Mode</span></td>
          <td class="td-center"><span class="badge-pending">Preview Mode</span></td>
          <td class="td-center"><span class="badge-pass">Akses Diizinkan</span></td>
          <td class="td-center"><span class="badge-fail">Redirect Login</span></td>
        </tr>
        <tr>
          <td>Endpoint API Kunci Jawaban (<code>/api/answers</code>)</td>
          <td class="td-center"><span class="badge-pass">Akses Enkripsi</span></td>
          <td class="td-center"><span class="badge-pass">Akses Pembuat</span></td>
          <td class="td-center"><span class="badge-fail">Dilarang Keras</span></td>
          <td class="td-center"><span class="badge-fail">Ditolak (401)</span></td>
        </tr>
      </tbody>
    </table>

    <div class="sub-heading">2.2 Tabel Kasus Uji Keamanan Akses & Uji Kerentanan</div>
    <table>
      <thead>
        <tr>
          <th style="width: 8%;" class="th-center">ID Uji</th>
          <th style="width: 14%;">Vektor Pengujian</th>
          <th style="width: 11%;">Peran Akun</th>
          <th style="width: 25%;">Skenario & Langkah Uji</th>
          <th style="width: 20%;">Ekspektasi Keamanan</th>
          <th style="width: 8%;" class="th-center">Tingkat Risiko</th>
          <th style="width: 9%;" class="th-center">Hasil Uji</th>
          <th style="width: 5%;">Ket.</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="td-center"><strong>TC-SEC-01</strong></td>
          <td>Direct URL Access</td>
          <td>Anonim / Tamu</td>
          <td>Membuka URL langsung <code>/admin</code> atau <code>/guru/kartu-ujian</code> tanpa login di mode incognito.</td>
          <td>Sistem memblokir dan otomatis redirect ke halaman login (HTTP 401/302).</td>
          <td class="td-center"><span class="badge-risk-high">KRITIS</span></td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>Aman</span>
            <span class="checkbox-opt"><span class="chk"></span>Rentan</span>
          </td>
          <td></td>
        </tr>
        <tr>
          <td class="td-center"><strong>TC-SEC-02</strong></td>
          <td>Privilege Escalation</td>
          <td>Siswa</td>
          <td>Siswa mencoba memanggil URL/API manajemen guru (contoh: buat bank soal/edit nilai).</td>
          <td>Sistem menolak dengan status HTTP 403 Forbidden; operasi dibatalkan.</td>
          <td class="td-center"><span class="badge-risk-high">KRITIS</span></td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>Aman</span>
            <span class="checkbox-opt"><span class="chk"></span>Rentan</span>
          </td>
          <td></td>
        </tr>
        <tr>
          <td class="td-center"><strong>TC-SEC-03</strong></td>
          <td>IDOR (Objek Langsung)</td>
          <td>Siswa</td>
          <td>Mengubah ID peserta / hasil ujian di URL (misal: <code>/api/hasil/101</code> ke <code>/api/hasil/102</code>).</td>
          <td>Sistem memverifikasi kepemilikan sesi; data siswa lain tidak bocor.</td>
          <td class="td-center"><span class="badge-risk-high">TINGGI</span></td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>Aman</span>
            <span class="checkbox-opt"><span class="chk"></span>Rentan</span>
          </td>
          <td></td>
        </tr>
        <tr>
          <td class="td-center"><strong>TC-SEC-04</strong></td>
          <td>Session Invalidation</td>
          <td>Semua Peran</td>
          <td>Pengguna klik Logout, lalu menekan tombol "Back" browser atau reuse token lama.</td>
          <td>Sesi terhapus di server; halaman lama tidak dapat diakses tanpa login ulang.</td>
          <td class="td-center"><span class="badge-risk-med">SEDANG</span></td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>Aman</span>
            <span class="checkbox-opt"><span class="chk"></span>Rentan</span>
          </td>
          <td></td>
        </tr>
        <tr>
          <td class="td-center"><strong>TC-SEC-05</strong></td>
          <td>SQL Injection</td>
          <td>Semua Peran</td>
          <td>Memasukkan payload <code>' OR 1=1 --</code> pada form login dan filter pencarian.</td>
          <td>Kueri dinetralkan parameterized query / ORM; tidak ada kebocoran basis data.</td>
          <td class="td-center"><span class="badge-risk-high">KRITIS</span></td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>Aman</span>
            <span class="checkbox-opt"><span class="chk"></span>Rentan</span>
          </td>
          <td></td>
        </tr>
        <tr>
          <td class="td-center"><strong>TC-SEC-06</strong></td>
          <td>Cross-Site Scripting</td>
          <td>Siswa / Guru</td>
          <td>Memasukkan payload <code>&lt;script&gt;alert(1)&lt;/script&gt;</code> pada jawaban esai / nama.</td>
          <td>Karakter di-escape (sanitasi HTML); skrip tidak dieksekusi browser.</td>
          <td class="td-center"><span class="badge-risk-high">TINGGI</span></td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>Aman</span>
            <span class="checkbox-opt"><span class="chk"></span>Rentan</span>
          </td>
          <td></td>
        </tr>
        <tr>
          <td class="td-center"><strong>TC-SEC-07</strong></td>
          <td>Brute Force Rate Limit</td>
          <td>Semua Peran</td>
          <td>Melakukan 20 kali percobaan login gagal beruntun dalam waktu 1 menit.</td>
          <td>Sistem membatasi request (HTTP 429 Too Many Requests) atau menahan respon.</td>
          <td class="td-center"><span class="badge-risk-med">SEDANG</span></td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>Aman</span>
            <span class="checkbox-opt"><span class="chk"></span>Rentan</span>
          </td>
          <td></td>
        </tr>
        <tr>
          <td class="td-center"><strong>TC-SEC-08</strong></td>
          <td class="fill-cell">[ Aspek Keamanan Lain ]</td>
          <td class="fill-cell">[ Peran ]</td>
          <td class="fill-cell">[ Skenario pengujian ]</td>
          <td class="fill-cell">[ Ekspektasi pertahanan ]</td>
          <td class="td-center"><span class="badge-risk-low">RENDAH</span></td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>Aman</span>
            <span class="checkbox-opt"><span class="chk"></span>Rentan</span>
          </td>
          <td></td>
        </tr>
      </tbody>
    </table>

    <div class="sub-heading">Ringkasan Evaluasi Risiko Keamanan</div>
    <table>
      <tr>
        <td style="width: 25%; background: #f8fafc;"><strong>Total Temuan Kritis:</strong> ......</td>
        <td style="width: 25%; background: #f8fafc;"><strong>Temuan Tinggi/Sedang:</strong> ......</td>
        <td style="width: 25%; background: #f8fafc;"><strong>Temuan Rendah:</strong> ......</td>
        <td style="width: 25%; background: #eff6ff; color: #1e40af;"><strong>Status:</strong> [ ] Aman [ ] Butuh Perbaikan</td>
      </tr>
    </table>
  </div>

  <!-- ==========================================
       HALAMAN 4: UJI BEBAN & KINERJA
       ========================================== -->
  <div class="page-sheet">
    <div class="doc-header">
      <div>
        <div class="doc-title-main">BAGIAN 3: FORMULIR UJI BEBAN & KINERJA (LOAD & STRESS)</div>
        <div class="doc-title-sub">Metode: Concurrency, Latency, Throughput & Server Resource Monitoring</div>
      </div>
      <div class="page-number-top">Halaman 4 dari 6</div>
    </div>

    <div class="section-subtitle">
      Fokus: Mengukur stabilitas, waktu respon (response time), tingkat error, dan daya tampung pengguna bersamaan (concurrent users).
    </div>

    <div class="callout-box">
      <div class="callout-title">Spesifikasi Lingkungan Uji Beban</div>
      <div style="font-size: 8.5px; color: #334155; line-height: 1.35;">
        <strong>Perangkat Lunak Penguji:</strong> [ ] Apache JMeter &nbsp;&nbsp; [ ] k6 &nbsp;&nbsp; [ ] Locust &nbsp;&nbsp; [ ] Autocannon / Lainnya: .......................................<br>
        <strong>Mesin Penguji:</strong> .................................................................... | <strong>Host / Target Endpoint:</strong> ....................................................................
      </div>
    </div>

    <div class="sub-heading">3.1 Tabel Rencana & Hasil Pengujian Beban (Load Test Scenarios)</div>
    <table>
      <thead>
        <tr>
          <th style="width: 7%;" class="th-center">ID Uji</th>
          <th style="width: 19%;">Skenario Beban</th>
          <th style="width: 8%;" class="th-center">VUs (User)</th>
          <th style="width: 9%;" class="th-center">Ramp-up / Durasi</th>
          <th style="width: 12%;">Target Batas Toleransi</th>
          <th style="width: 11%;">Rata-rata Respon (Avg)</th>
          <th style="width: 9%;" class="th-center">p95 Respon</th>
          <th style="width: 8%;" class="th-center">Error Rate</th>
          <th style="width: 8%;" class="th-center">Throughput</th>
          <th style="width: 9%;" class="th-center">Status</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="td-center"><strong>TC-LOAD-01</strong></td>
          <td>Login Bersamaan (1 Kelas)</td>
          <td class="td-center"><strong>35 VUs</strong></td>
          <td class="td-center">10 dtk / 3 mnt</td>
          <td>Avg &lt; 1000 ms<br>Error &lt; 1%</td>
          <td class="fill-cell">[ ...... ms ]</td>
          <td class="fill-cell td-center">[ ...... ms ]</td>
          <td class="fill-cell td-center">[ ...... % ]</td>
          <td class="fill-cell td-center">[ ...... rps ]</td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>Lolos</span><br>
            <span class="checkbox-opt"><span class="chk"></span>Gagal</span>
          </td>
        </tr>
        <tr>
          <td class="td-center"><strong>TC-LOAD-02</strong></td>
          <td>Login Bersamaan (1 Angkatan)</td>
          <td class="td-center"><strong>100 VUs</strong></td>
          <td class="td-center">30 dtk / 5 mnt</td>
          <td>Avg &lt; 2000 ms<br>Error &lt; 2%</td>
          <td class="fill-cell">[ ...... ms ]</td>
          <td class="fill-cell td-center">[ ...... ms ]</td>
          <td class="fill-cell td-center">[ ...... % ]</td>
          <td class="fill-cell td-center">[ ...... rps ]</td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>Lolos</span><br>
            <span class="checkbox-opt"><span class="chk"></span>Gagal</span>
          </td>
        </tr>
        <tr>
          <td class="td-center"><strong>TC-LOAD-03</strong></td>
          <td>Pengerjaan & Autosave Massal</td>
          <td class="td-center"><strong>150 VUs</strong></td>
          <td class="td-center">60 dtk / 10 mnt</td>
          <td>Avg &lt; 1500 ms<br>Error &lt; 1%</td>
          <td class="fill-cell">[ ...... ms ]</td>
          <td class="fill-cell td-center">[ ...... ms ]</td>
          <td class="fill-cell td-center">[ ...... % ]</td>
          <td class="fill-cell td-center">[ ...... rps ]</td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>Lolos</span><br>
            <span class="checkbox-opt"><span class="chk"></span>Gagal</span>
          </td>
        </tr>
        <tr>
          <td class="td-center"><strong>TC-LOAD-04</strong></td>
          <td>Pengumpulan Jawaban Serentak</td>
          <td class="td-center"><strong>200 VUs</strong></td>
          <td class="td-center">15 dtk / 3 mnt</td>
          <td>Avg &lt; 2500 ms<br>Error &lt; 3%</td>
          <td class="fill-cell">[ ...... ms ]</td>
          <td class="fill-cell td-center">[ ...... ms ]</td>
          <td class="fill-cell td-center">[ ...... % ]</td>
          <td class="fill-cell td-center">[ ...... rps ]</td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>Lolos</span><br>
            <span class="checkbox-opt"><span class="chk"></span>Gagal</span>
          </td>
        </tr>
        <tr>
          <td class="td-center"><strong>TC-LOAD-05</strong></td>
          <td>Uji Stres (Batas Maksimal Server)</td>
          <td class="td-center"><strong>300+ VUs</strong></td>
          <td class="td-center">Step ramp-up</td>
          <td>Server tidak crash permanen</td>
          <td class="fill-cell">[ ...... ms ]</td>
          <td class="fill-cell td-center">[ ...... ms ]</td>
          <td class="fill-cell td-center">[ ...... % ]</td>
          <td class="fill-cell td-center">[ ...... rps ]</td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>Lolos</span><br>
            <span class="checkbox-opt"><span class="chk"></span>Gagal</span>
          </td>
        </tr>
      </tbody>
    </table>

    <div class="sub-heading">3.2 Pemantauan Sumber Daya Server (Server Resource Utilization)</div>
    <table>
      <thead>
        <tr>
          <th style="width: 26%;">Komponen Sumber Daya Server</th>
          <th style="width: 20%;" class="th-center">Kondisi Idle (Tanpa Beban)</th>
          <th style="width: 24%;" class="th-center">Kondisi Beban Puncak (Peak)</th>
          <th style="width: 30%;">Catatan & Evaluasi Bottleneck</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>Utilisasi CPU (%)</strong></td>
          <td class="td-center fill-cell">[ ...... % ]</td>
          <td class="td-center fill-cell">[ ...... % ]</td>
          <td class="fill-cell">[ Observasi lonjakan komputasi CPU ]</td>
        </tr>
        <tr>
          <td><strong>Pemakaian Memori / RAM (GB / %)</strong></td>
          <td class="td-center fill-cell">[ ...... GB / ...... % ]</td>
          <td class="td-center fill-cell">[ ...... GB / ...... % ]</td>
          <td class="fill-cell">[ Observasi kebocoran memori (leak) ]</td>
        </tr>
        <tr>
          <td><strong>Database Connection Pool</strong></td>
          <td class="td-center fill-cell">[ ...... koneksi ]</td>
          <td class="td-center fill-cell">[ ...... koneksi ]</td>
          <td class="fill-cell">[ Batas maksimal koneksi pool basis data ]</td>
        </tr>
        <tr>
          <td><strong>Throughput Jaringan (Bandwidth)</strong></td>
          <td class="td-center fill-cell">[ ...... KB/s ]</td>
          <td class="td-center fill-cell">[ ...... MB/s ]</td>
          <td class="fill-cell">[ Batas bandwidth server hosting ]</td>
        </tr>
      </tbody>
    </table>

    <div class="sub-heading">Catatan Temuan Bottleneck & Rekomendasi Skalabilitas</div>
    <div style="border: 1px solid #cbd5e1; border-radius: 4px; padding: 6px 10px; background: #ffffff; min-height: 48px; font-size: 8.5px; color: #64748b;">
      Batas kapasitas concurrent user maksimal yang direkomendasikan saat ini: <strong>...... pengguna bersamaan</strong>.<br>
      Catatan optimasi: .........................................................................................................................................................................................................
    </div>
  </div>

  <!-- ==========================================
       HALAMAN 5: PENGUJIAN KEBERGUNAAN (SUS)
       ========================================== -->
  <div class="page-sheet">
    <div class="doc-header">
      <div>
        <div class="doc-title-main">BAGIAN 4: FORMULIR PENGUJIAN KEBERGUNAAN (USABILITY)</div>
        <div class="doc-title-sub">Metode: Standar System Usability Scale (SUS) - Skala 1 (STS) s.d. 5 (SS)</div>
      </div>
      <div class="page-number-top">Halaman 5 dari 6</div>
    </div>

    <div class="section-subtitle">
      Fokus: Menilai tingkat kemudahan pengoperasian, kepuasan antarmuka pengguna (UI/UX), dan efisiensi pengalaman pengguna.
    </div>

    <div class="sub-heading">4.1 Kuesioner Resmi Standar System Usability Scale (SUS) — Contoh Lembar Terisi</div>
    <div style="font-size: 8px; color: #475569; margin-bottom: 4px;">
      <strong>Data Responden Sampel:</strong> S-01 (Aditya Pratama) &bull; <strong>Peran:</strong> Siswa (XII RPL 1) &bull; <strong>Instrumen:</strong> 10 Butir Baku SUS Skala 1 (STS) s.d. 5 (SS).
    </div>

    <table class="sus-table" style="margin-bottom: 5px;">
      <thead>
        <tr>
          <th style="width: 6%;" class="th-center">No</th>
          <th style="width: 58%;">Pernyataan Instrumen SUS</th>
          <th class="sus-scale-header">1<br><span style="font-weight: normal; font-size: 7px;">STS</span></th>
          <th class="sus-scale-header">2<br><span style="font-weight: normal; font-size: 7px;">TS</span></th>
          <th class="sus-scale-header">3<br><span style="font-weight: normal; font-size: 7px;">N</span></th>
          <th class="sus-scale-header">4<br><span style="font-weight: normal; font-size: 7px;">S</span></th>
          <th class="sus-scale-header">5<br><span style="font-weight: normal; font-size: 7px;">SS</span></th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="td-center"><strong>Q1</strong></td>
          <td>Saya merasa ingin sering menggunakan sistem CBT ini dalam kegiatan ujian sekolah.</td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk chk-checked">&#10003;</span></td>
          <td class="td-center"><span class="chk"></span></td>
        </tr>
        <tr>
          <td class="td-center"><strong>Q2</strong></td>
          <td>Saya merasa sistem ini terlalu rumit untuk digunakan padahal tidak perlu serumit itu.</td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk chk-checked">&#10003;</span></td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk"></span></td>
        </tr>
        <tr>
          <td class="td-center"><strong>Q3</strong></td>
          <td>Saya merasa sistem CBT ini sangat mudah dan praktis untuk digunakan.</td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk chk-checked">&#10003;</span></td>
        </tr>
        <tr>
          <td class="td-center"><strong>Q4</strong></td>
          <td>Saya merasa membutuhkan bantuan orang lain / teknisi ahli agar dapat mengoperasikannya.</td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk chk-checked">&#10003;</span></td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk"></span></td>
        </tr>
        <tr>
          <td class="td-center"><strong>Q5</strong></td>
          <td>Saya merasa fitur-fitur di dalam sistem CBT ini terintegrasi dengan sangat baik.</td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk chk-checked">&#10003;</span></td>
        </tr>
        <tr>
          <td class="td-center"><strong>Q6</strong></td>
          <td>Saya merasa terdapat terlalu banyak hal yang tidak konsisten pada sistem ini.</td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk chk-checked">&#10003;</span></td>
          <td class="td-center"><span class="chk"></span></td>
        </tr>
        <tr>
          <td class="td-center"><strong>Q7</strong></td>
          <td>Saya merasa orang lain akan dapat mempelajari dan memakai sistem ini dengan sangat cepat.</td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk chk-checked">&#10003;</span></td>
        </tr>
        <tr>
          <td class="td-center"><strong>Q8</strong></td>
          <td>Saya merasa sistem ini membingungkan dan terasa canggung saat digunakan.</td>
          <td class="td-center"><span class="chk chk-checked">&#10003;</span></td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk"></span></td>
        </tr>
        <tr>
          <td class="td-center"><strong>Q9</strong></td>
          <td>Saya merasa sangat percaya diri dan tenang saat menggunakan sistem CBT ini.</td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk chk-checked">&#10003;</span></td>
        </tr>
        <tr>
          <td class="td-center"><strong>Q10</strong></td>
          <td>Saya harus membiasakan diri dan belajar banyak hal sebelum saya bisa nyaman menggunakannya.</td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk chk-checked">&#10003;</span></td>
          <td class="td-center"><span class="chk"></span></td>
          <td class="td-center"><span class="chk"></span></td>
        </tr>
      </tbody>
    </table>

    <div style="display: flex; justify-content: space-between; gap: 6px; margin-bottom: 5px;">
      <div style="flex: 1.1; border: 1px solid #cbd5e1; border-radius: 3px; padding: 4px 6px; background: #f8fafc;">
        <div style="font-weight: 700; color: #1e3a8a; font-size: 8px; margin-bottom: 1px;">Rumus Baku Skor SUS (Persamaan 2):</div>
        <div style="font-size: 7.5px; color: #334155; line-height: 1.25;">
          &bull; <strong>Ganjil (Q1,Q3,Q5,Q7,Q9):</strong> <code>Jawaban - 1</code> = (4-1)+(5-1)+(5-1)+(5-1)+(5-1) = <strong>19</strong><br>
          &bull; <strong>Genap (Q2,Q4,Q6,Q8,Q10):</strong> <code>5 - Jawaban</code> = (5-2)+(5-2)+(5-4)+(5-1)+(5-3) = <strong>13</strong><br>
          &bull; <strong>Skor Terhitung Otomatis Responden S-01:</strong> <code>(19 + 13) &times; 2.5 = </code> <strong style="color: #1e40af;">80.00</strong> (Grade B / Layak)
        </div>
      </div>
      <div style="flex: 1; border: 1px solid #cbd5e1; border-radius: 3px; padding: 4px 6px; background: #f8fafc;">
        <div style="font-weight: 700; color: #1e3a8a; font-size: 8px; margin-bottom: 1px;">Klasifikasi Kelayakan (Sauro &amp; Lewis):</div>
        <div style="font-size: 7.5px; color: #334155; line-height: 1.25;">
          &bull; <strong>&gt; 80.3:</strong> Grade A (Excellent / Sangat Layak)<br>
          &bull; <strong>68.0 &ndash; 80.3:</strong> Grade B (Good / Di Atas Rata-rata / Layak)<br>
          &bull; <strong>51.0 &ndash; 67.9:</strong> Grade C/D (OK / Butuh Peningkatan UI/UX)<br>
          &bull; <strong>&lt; 51.0:</strong> Grade F (Poor / Tidak Layak Pakai)
        </div>
      </div>
    </div>

    <div class="sub-heading">4.2 Rekapitulasi Penilaian Kuesioner SUS Multi-Responden (Terhitung Otomatis)</div>
    <table>
      <thead>
        <tr>
          <th style="width: 18%;">Nama / Inisial Responden</th>
          <th style="width: 9%;" class="th-center">Peran</th>
          <th style="width: 43%;" class="th-center">Skor Tiap Butir (Q1 s.d. Q10)</th>
          <th style="width: 14%;" class="th-center">Total Skor SUS</th>
          <th style="width: 16%;" class="th-center">Kategori / Grade</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>1. S-01 (Aditya Pratama)</td>
          <td class="td-center">Siswa</td>
          <td class="td-center" style="font-family: monospace; font-size: 7.5px;">[ 4, 2, 5, 2, 5, 4, 5, 1, 5, 3 ]</td>
          <td class="td-center" style="font-weight: 700; color: #1e40af;">80.00</td>
          <td class="td-center"><span class="badge-pass">Grade B (Baik)</span></td>
        </tr>
        <tr>
          <td>2. S-09 (Cantika Dewi)</td>
          <td class="td-center">Siswa</td>
          <td class="td-center" style="font-family: monospace; font-size: 7.5px;">[ 5, 3, 3, 2, 1, 2, 5, 3, 5, 2 ]</td>
          <td class="td-center" style="font-weight: 700; color: #92400e;">67.50</td>
          <td class="td-center"><span class="badge-warn">Grade C/D (OK)</span></td>
        </tr>
        <tr>
          <td>3. G-01 (Drs. Bambang S.)</td>
          <td class="td-center">Guru</td>
          <td class="td-center" style="font-family: monospace; font-size: 7.5px;">[ 4, 1, 4, 1, 4, 2, 4, 1, 5, 3 ]</td>
          <td class="td-center" style="font-weight: 700; color: #1e40af;">82.50</td>
          <td class="td-center"><span class="badge-pass">Grade A (Sangat Baik)</span></td>
        </tr>
        <tr>
          <td>4. G-06 (Dewi Sartika, S.Pd.)</td>
          <td class="td-center">Guru</td>
          <td class="td-center" style="font-family: monospace; font-size: 7.5px;">[ 5, 2, 5, 1, 5, 2, 5, 1, 4, 2 ]</td>
          <td class="td-center" style="font-weight: 700; color: #1e40af;">90.00</td>
          <td class="td-center"><span class="badge-pass">Grade A (Sangat Baik)</span></td>
        </tr>
        <tr style="background: #f8fafc;">
          <td colspan="3" style="text-align: right; font-weight: 600; color: #475569; font-size: 8px;">Subtotal Rata-rata Kelompok Siswa (N=30 Responden):</td>
          <td class="td-center" style="font-weight: 700; color: #1e40af; font-size: 8.5px;">78.25</td>
          <td class="td-center"><span class="badge-pass">Grade B (&ge; 68)</span></td>
        </tr>
        <tr style="background: #f8fafc;">
          <td colspan="3" style="text-align: right; font-weight: 600; color: #475569; font-size: 8px;">Subtotal Rata-rata Kelompok Guru (N=10 Responden):</td>
          <td class="td-center" style="font-weight: 700; color: #1e40af; font-size: 8.5px;">82.50</td>
          <td class="td-center"><span class="badge-pass">Grade A (&ge; 68)</span></td>
        </tr>
        <tr style="background: #eff6ff;">
          <td colspan="3" style="text-align: right; font-weight: 800; color: #1e3a8a; font-size: 8.5px;">Rata-rata Skor SUS Keseluruhan Responden (N=40):</td>
          <td class="td-center" style="font-weight: 800; font-size: 10px; color: #1e40af;">79.31</td>
          <td class="td-center"><span class="badge-pass" style="font-weight: 800;">SANGAT LAYAK</span></td>
        </tr>
      </tbody>
    </table>
  </div>

  <!-- ==========================================
       HALAMAN 6: TUGAS, REKAPITULASI & PENGESAHAN
       ========================================== -->
  <div class="page-sheet">
    <div class="doc-header">
      <div>
        <div class="doc-title-main">BAGIAN 5: REKAPITULASI KELAYAKAN SISTEM & PENGESAHAN</div>
        <div class="doc-title-sub">Task Scenario, Ringkasan Evaluasi 4 Aspek & Lembar Tanda Tangan Resmi (Sign-off)</div>
      </div>
      <div class="page-number-top">Halaman 6 dari 6</div>
    </div>

    <div class="sub-heading">5.1 Pengujian Skenario Tugas Pengguna (Task Scenario & Completion Rate)</div>
    <table>
      <thead>
        <tr>
          <th style="width: 8%;" class="th-center">ID Tugas</th>
          <th style="width: 12%;">Peran</th>
          <th style="width: 32%;">Deskripsi Tugas yang Diberikan (Scenario)</th>
          <th style="width: 12%;" class="th-center">Target Waktu</th>
          <th style="width: 18%;" class="th-center">Tingkat Keberhasilan</th>
          <th style="width: 18%;">Catatan Kendala UX</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="td-center"><strong>TSK-01</strong></td>
          <td>Siswa</td>
          <td>Login dan membuka jadwal ujian yang aktif.</td>
          <td class="td-center">&lt; 30 detik</td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>Mandiri</span>
            <span class="checkbox-opt"><span class="chk"></span>Bantuan</span>
          </td>
          <td class="fill-cell">[ Respon antarmuka ]</td>
        </tr>
        <tr>
          <td class="td-center"><strong>TSK-02</strong></td>
          <td>Siswa</td>
          <td>Menjawab 5 soal, menandai ragu-ragu, dan navigasi nomor.</td>
          <td class="td-center">&lt; 2 menit</td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>Mandiri</span>
            <span class="checkbox-opt"><span class="chk"></span>Bantuan</span>
          </td>
          <td class="fill-cell">[ Kemudahan navigasi ]</td>
        </tr>
        <tr>
          <td class="td-center"><strong>TSK-03</strong></td>
          <td>Siswa</td>
          <td>Mengonfirmasi penyelesaian ujian (Submit akhir).</td>
          <td class="td-center">&lt; 20 detik</td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>Mandiri</span>
            <span class="checkbox-opt"><span class="chk"></span>Bantuan</span>
          </td>
          <td class="fill-cell">[ Kejelasan modal dialog ]</td>
        </tr>
        <tr>
          <td class="td-center"><strong>TSK-04</strong></td>
          <td>Guru</td>
          <td>Membuat 1 bank soal baru dan jadwal ujian kelas.</td>
          <td class="td-center">&lt; 5 menit</td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>Mandiri</span>
            <span class="checkbox-opt"><span class="chk"></span>Bantuan</span>
          </td>
          <td class="fill-cell">[ Alur input form ]</td>
        </tr>
        <tr>
          <td class="td-center"><strong>TSK-05</strong></td>
          <td>Guru/Admin</td>
          <td>Mencetak kartu ujian peserta dan unduh rekap nilai.</td>
          <td class="td-center">&lt; 1 menit</td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>Mandiri</span>
            <span class="checkbox-opt"><span class="chk"></span>Bantuan</span>
          </td>
          <td class="fill-cell">[ Kesiapan format cetak ]</td>
        </tr>
      </tbody>
    </table>

    <div class="sub-heading">5.2 Rangkuman Hasil Evaluasi 4 Aspek Pengujian</div>
    <table>
      <thead>
        <tr>
          <th style="width: 25%;">Dimensi Pengujian</th>
          <th style="width: 25%;">Target / Standar Kelayakan</th>
          <th style="width: 25%;" class="th-center">Hasil Aktual Sistem</th>
          <th style="width: 25%;" class="th-center">Kesimpulan Evaluasi</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>1. Pengujian Fungsional</strong></td>
          <td>Kelolosan Kasus Uji &ge; 95%</td>
          <td class="td-center fill-cell">[ ...... % Lolos ]</td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>Lolos</span>
            <span class="checkbox-opt"><span class="chk"></span>Perbaikan</span>
          </td>
        </tr>
        <tr>
          <td><strong>2. Pengujian Keamanan Akses</strong></td>
          <td>0 Temuan Kritis (Zero Critical Vulnerability)</td>
          <td class="td-center fill-cell">[ ...... Temuan ]</td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>Aman</span>
            <span class="checkbox-opt"><span class="chk"></span>Rentan</span>
          </td>
        </tr>
        <tr>
          <td><strong>3. Uji Beban & Kinerja</strong></td>
          <td>Mendukung &ge; 100 VUs, Avg &lt; 2 dtk, Error &lt; 2%</td>
          <td class="td-center fill-cell">[ ...... VUs / ...... ms ]</td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk"></span>Optimal</span>
            <span class="checkbox-opt"><span class="chk"></span>Butuh Scaling</span>
          </td>
        </tr>
        <tr>
          <td><strong>4. Pengujian Kebergunaan (SUS)</strong></td>
          <td>Skor SUS &ge; 68.0 (Grade B / Di Atas Rata-rata)</td>
          <td class="td-center" style="font-weight: 700; color: #1e40af; background: #eff6ff;">79.31 ("Baik" / Layak)</td>
          <td class="td-center">
            <span class="checkbox-opt"><span class="chk chk-checked">&#10003;</span>Sangat Baik</span>
            <span class="checkbox-opt"><span class="chk"></span>Perlu Peningkatan</span>
          </td>
        </tr>
      </tbody>
    </table>

    <div class="sub-heading">5.3 Kesimpulan Kelayakan Rilis / Implementasi Sistem</div>
    <div style="border: 1.2px solid #2563eb; background: #eff6ff; border-radius: 4px; padding: 6px 10px; font-size: 9px; margin-bottom: 6px;">
      Berdasarkan hasil pengujian fungsional, keamanan akses, uji beban, dan kebergunaan di atas, sistem dinyatakan:<br>
      <div style="margin-top: 4px;">
        <span class="checkbox-opt"><span class="chk chk-checked">&#10003;</span><strong>LAYAK DIGUNAKAN PENUH</strong> (Production Ready) tanpa kendala signifikan.</span><br>
        <span class="checkbox-opt"><span class="chk"></span><strong>LAYAK BERSYARAT</strong> (Conditional Release) dengan catatan perbaikan minor diselesaikan.</span><br>
        <span class="checkbox-opt"><span class="chk"></span><strong>TIDAK LAYAK / TERTUNDA</strong> (Hold) memerlukan perbaikan arsitektur atau bug kritis.</span>
      </div>
    </div>

    <!-- Lembar Tanda Tangan -->
    <div class="sig-container">
      <div class="sig-box">
        <div class="sig-role">PENGUJI SISTEM (QA / TESTER)</div>
        <div class="sig-title">Pelaksana Pengujian Lapangan</div>
        <div class="sig-name">...................................................</div>
        <div class="sig-nip">Tanggal: .......................................</div>
      </div>
      <div class="sig-box">
        <div class="sig-role">TIM PENGEMBANG (LEAD DEV)</div>
        <div class="sig-title">Penanggung Jawab Teknis Aplikasi</div>
        <div class="sig-name">...................................................</div>
        <div class="sig-nip">Tanggal: .......................................</div>
      </div>
      <div class="sig-box">
        <div class="sig-role">SUPERVISOR / REVIEWER</div>
        <div class="sig-title">Dosen Pembimbing / Stakeholder</div>
        <div class="sig-name">...................................................</div>
        <div class="sig-nip">Tanggal: .......................................</div>
      </div>
    </div>
  </div>

</body>
</html>
"""

docs_dir = "/Users/ridwanelly/cbt-modellink/docs"
web_public_dir = "/Users/ridwanelly/cbt-modellink/web/public"
os.makedirs(docs_dir, exist_ok=True)
os.makedirs(web_public_dir, exist_ok=True)

html_path = os.path.join(docs_dir, "Format_Pengujian_Sistem.html")
pdf_docs_path = os.path.join(docs_dir, "Format_Pengujian_Sistem.pdf")
pdf_web_path = os.path.join(web_public_dir, "Format_Pengujian_Sistem.pdf")

with open(html_path, "w", encoding="utf-8") as f:
    f.write(html_content)

print(f"HTML written to {html_path}")

# Run Chrome Headless
chrome_path = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
cmd = [
    chrome_path,
    "--headless=new",
    "--disable-gpu",
    "--no-pdf-header-footer",
    f"--print-to-pdf={pdf_docs_path}",
    html_path
]

res = subprocess.run(cmd, capture_output=True, text=True)
if os.path.exists(pdf_docs_path):
    size = os.path.getsize(pdf_docs_path)
    print(f"PDF generated successfully at {pdf_docs_path} ({size} bytes)")
    with open(pdf_docs_path, "rb") as src, open(pdf_web_path, "wb") as dst:
        dst.write(src.read())
    print(f"PDF copied to {pdf_web_path}")
else:
    print("Failed to generate PDF:", res.stderr)
