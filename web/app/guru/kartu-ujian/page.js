'use client';

import { useState, useEffect, useMemo, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Printer,
  RotateCcw,
  Search,
  CheckSquare,
  Square,
  Building,
  User,
  Sliders,
  Sparkles,
  Info,
  Calendar,
  Layers,
  FileText,
  BadgeCheck,
  Wand2,
  CheckCircle2,
} from 'lucide-react';
import KartuUjianCard from '@/components/KartuUjianCard';
import { generateNomorUjian } from '@/lib/utils';
import styles from './page.module.css';

// Default konfigurasi kartu ujian resmi sekolah
const DEFAULT_CARD_CONFIG = {
  schoolName: '',
  cardTitle: 'KARTU PESERTA UJIAN',
  academicYear: '',
  examType: 'UJIAN SEMESTER GANJIL',
  roomMode: 'fixed', // 'fixed' | 'capacity'
  fixedRoomName: 'Ruang 01',
  roomCapacity: 20,
  examNumberMode: 'sample', // 'sample' | 'nis' | 'national' | 'order'
  noticeText: 'NB : KARTU UJIAN\nWAJIB DIBAWA\nSELAMA UJIAN\nBERLANGSUNG!!!',
  signerRole: '',
  signerCityDate: '',
  signerName: '',
  signatureMode: 'blue_ink', // 'blue_ink' | 'blank' | 'custom'
  leftLogoType: 'tutwuri',
  rightLogoType: 'tutwuri',
  showQrCode: false,
};

function KartuUjianContent() {
  const searchParams = useSearchParams();
  const initialClassId = searchParams.get('classId') || 'all';
  const initialSessionId = searchParams.get('sessionId') || 'all';

  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [students, setStudents] = useState([]);
  const [schoolData, setSchoolData] = useState(null);

  // Filter state
  const [selectedClassId, setSelectedClassId] = useState(initialClassId);
  const [selectedSessionId, setSelectedSessionId] = useState(initialSessionId);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudentIds, setSelectedStudentIds] = useState(new Set());
  const [serverDefaults, setServerDefaults] = useState(null);

  // Configuration state
  const [cardConfig, setCardConfig] = useState(DEFAULT_CARD_CONFIG);

  // Tab accordion pengaturan aktif
  const [activeConfigTab, setActiveConfigTab] = useState('kop'); // 'kop' | 'format' | 'signature'

  const [generating, setGenerating] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchKartuData = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (selectedClassId && selectedClassId !== 'all') params.append('classId', selectedClassId);
      if (selectedSessionId && selectedSessionId !== 'all') params.append('sessionId', selectedSessionId);

      const res = await fetch(`/api/kartu-ujian?${params.toString()}`);
      const data = await res.json();

      if (res.ok) {
        setSchoolData(data.school);
        setClasses(data.classes || []);
        setSessions(data.sessions || []);
        setStudents(data.students || []);
        setServerDefaults(data.defaults || null);

        // Pilih semua siswa secara default
        const allIds = new Set((data.students || []).map((s) => s.id));
        setSelectedStudentIds(allIds);

        // Otomatis terapkan data sekolah ke konfigurasi kartu ujian
        if (data.defaults) {
          setCardConfig((prev) => ({
            ...prev,
            schoolName: prev.schoolName || data.defaults.schoolName || data.school?.name || '',
            cardTitle: prev.cardTitle || data.defaults.cardTitle || 'KARTU PESERTA UJIAN',
            academicYear: prev.academicYear || data.defaults.academicYear || '',
            examType: data.activeSession?.title
              ? data.activeSession.title.toUpperCase()
              : (prev.examType || data.defaults.examType || 'UJIAN SEMESTER GANJIL'),
            signerRole: prev.signerRole || data.defaults.signerRole || 'Kepala Sekolah',
            signerCityDate: prev.signerCityDate || data.defaults.signerCityDate || '',
            signerName: prev.signerName || data.defaults.signerName || '',
            rightLogoType: prev.rightLogoType || data.defaults.rightLogoType || 'tutwuri',
            leftLogoType: prev.leftLogoType || data.defaults.leftLogoType || 'tutwuri',
          }));
        }
      }
    } catch (err) {
      console.error('Error fetching kartu data:', err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch data awal
  useEffect(() => {
    // Pemuatan data awal dari server (setState utama terjadi setelah await)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchKartuData();
  }, [selectedClassId, selectedSessionId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sesi ujian aktif yang dipilih
  const activeSession = useMemo(() => {
    return sessions.find((s) => s.id === selectedSessionId) || null;
  }, [sessions, selectedSessionId]);

  // Filter siswa berdasarkan pencarian teks
  const filteredStudents = useMemo(() => {
    if (!searchQuery.trim()) return students;
    const q = searchQuery.toLowerCase().trim();
    return students.filter(
      (s) =>
        s.full_name?.toLowerCase().includes(q) ||
        s.nis?.toLowerCase().includes(q) ||
        s.class_name?.toLowerCase().includes(q)
    );
  }, [students, searchQuery]);

  // Siswa terpilih yang akan dicetak
  const studentsToPrint = useMemo(() => {
    return filteredStudents.filter((s) => selectedStudentIds.has(s.id));
  }, [filteredStudents, selectedStudentIds]);

  // Hitung nomor ujian dan ruang untuk masing-masing siswa berdasarkan pengaturan
  const preparedStudents = useMemo(() => {
    return studentsToPrint.map((student, index) => {
      // 1. Tentukan Ruang
      let room = cardConfig.fixedRoomName || 'Ruang 01';
      if (cardConfig.roomMode === 'capacity') {
        const capacity = Math.max(1, parseInt(cardConfig.roomCapacity, 10) || 20);
        const roomIndex = Math.floor(index / capacity) + 1;
        room = `Ruang ${String(roomIndex).padStart(2, '0')}`;
      }

      // 2. Tentukan Nomor Ujian
      let examNumber = student.nis || '';
      if (cardConfig.examNumberMode === 'sample') {
        // Format contoh persis: 09-001-023-4
        examNumber = student.nis || generateNomorUjian({
          studentName: student.full_name,
          className: student.class_name,
          index: index + 1,
        });
      } else if (cardConfig.examNumberMode === 'national') {
        const orderPart = String(index + 1).padStart(3, '0');
        examNumber = `02-054-${orderPart}-9`;
      } else if (cardConfig.examNumberMode === 'order') {
        examNumber = `U-${String(index + 1).padStart(3, '0')}`;
      }

      return {
        ...student,
        room,
        exam_number: examNumber || student.nis || '-',
      };
    });
  }, [studentsToPrint, cardConfig]);

  // Handler toggle pilih semua
  const handleToggleSelectAll = () => {
    if (selectedStudentIds.size === filteredStudents.length) {
      setSelectedStudentIds(new Set());
    } else {
      setSelectedStudentIds(new Set(filteredStudents.map((s) => s.id)));
    }
  };

  const handleToggleStudent = (id) => {
    const next = new Set(selectedStudentIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedStudentIds(next);
  };

  // Handler reset konfigurasi kartu ke data sekolah resmi
  const handleResetToSchoolData = () => {
    if (!serverDefaults) return;
    setCardConfig((prev) => ({
      ...prev,
      schoolName: serverDefaults.schoolName || '',
      cardTitle: serverDefaults.cardTitle || 'KARTU PESERTA UJIAN',
      academicYear: serverDefaults.academicYear || '',
      examType: serverDefaults.examType || 'UJIAN SEMESTER GANJIL',
      roomMode: 'fixed',
      fixedRoomName: 'Ruang 01',
      roomCapacity: 20,
      examNumberMode: 'sample',
      noticeText: 'NB : KARTU UJIAN\nWAJIB DIBAWA\nSELAMA UJIAN\nBERLANGSUNG!!!',
      signerRole: serverDefaults.signerRole || 'Kepala Sekolah',
      signerCityDate: serverDefaults.signerCityDate || '',
      signerName: serverDefaults.signerName || '',
      signatureMode: 'blue_ink',
      leftLogoType: serverDefaults.leftLogoType || 'tutwuri',
      rightLogoType: serverDefaults.rightLogoType || 'tutwuri',
      showQrCode: false,
    }));
    showToast('Konfigurasi kartu berhasil direset ke data sekolah resmi.', 'success');
  };

  // Handler cetak
  const handlePrint = () => {
    window.print();
  };

  // Handler untuk men-generate nomor ujian otomatis dan menyimpannya ke database siswa
  const handleGenerateExamNumbers = async () => {
    if (studentsToPrint.length === 0) {
      showToast('Pilih setidaknya satu siswa untuk membuat nomor ujian otomatis.', 'error');
      return;
    }

    setGenerating(true);
    try {
      const schoolCode = schoolData?.code || '001';
      const updates = studentsToPrint.map((student, idx) => {
        let genNum = '';
        if (cardConfig.examNumberMode === 'national') {
          const orderPart = String(idx + 1).padStart(3, '0');
          genNum = `02-054-${orderPart}-9`;
        } else if (cardConfig.examNumberMode === 'order') {
          genNum = `U-${String(idx + 1).padStart(3, '0')}`;
        } else {
          genNum = generateNomorUjian({
            studentName: student.full_name,
            className: student.class_name,
            index: idx + 1,
            schoolCode,
          });
        }

        return {
          id: student.id,
          examNumber: genNum,
        };
      });

      const res = await fetch('/api/kartu-ujian', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updates }),
      });

      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Gagal menyimpan nomor ujian otomatis.', 'error');
        return;
      }

      // Update state siswa di kartu ujian
      const updateMap = new Map(updates.map((u) => [u.id, u.examNumber]));
      setStudents((prev) =>
        prev.map((s) => {
          if (updateMap.has(s.id)) {
            const newNum = updateMap.get(s.id);
            return {
              ...s,
              nis: newNum,
              exam_number: newNum,
            };
          }
          return s;
        })
      );

      showToast(`Berhasil men-generate & menyimpan ${updates.length} nomor ujian ke data siswa!`, 'success');
    } catch (err) {
      console.error('Error generating exam numbers:', err);
      showToast('Terjadi kesalahan saat men-generate nomor ujian.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className={styles.container}>
      {/* Toast Alert Notification */}
      {toast && (
        <div
          className="noPrint mb-4"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '12px 18px',
            borderRadius: '12px',
            background: toast.type === 'error' ? '#fef2f2' : '#f0fdf4',
            border: `1px solid ${toast.type === 'error' ? '#fecaca' : '#bbf7d0'}`,
            color: toast.type === 'error' ? '#991b1b' : '#166534',
            fontSize: '13.5px',
            fontWeight: 600,
            boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
            animation: 'fadeIn 200ms ease-out',
          }}
        >
          <div className="flex items-center gap-2">
            {toast.type === 'error' ? (
              <span>⚠️</span>
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            )}
            <span>{toast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '15px', color: 'inherit', padding: '0 4px' }}
          >
            ✕
          </button>
        </div>
      )}
      {/* 1. Header Halaman */}
      <div className={styles.pageHeader}>
        <div className={styles.headerLeft}>
          <div className="flex items-center gap-2">
            <h1 className={styles.pageTitle}>
              <BadgeCheck className="w-7 h-7 text-primary-600" />
              <span>Cetak Kartu Peserta Ujian</span>
            </h1>
            <span className={styles.referenceBadge}>
              <Sparkles className="w-3.5 h-3.5" />
              Format Resmi Sekolah
            </span>
          </div>
          <p className={styles.pageSubtitle}>
            Generate otomatis kartu peserta ujian sekolah lengkap dengan kop ganda, tanda tangan kepala sekolah, dan nomor ruang.
          </p>
        </div>

        <div className={styles.headerActions}>
          <button
            type="button"
            className="btn btn--secondary btn--sm inline-flex items-center gap-1.5"
            onClick={handleGenerateExamNumbers}
            disabled={generating || studentsToPrint.length === 0}
            title="Generate nomor peserta ujian resmi berurutan untuk siswa terpilih dan simpan ke database"
          >
            {generating ? (
              <span className="spinner spinner--sm" />
            ) : (
              <Wand2 className="w-4 h-4 text-amber-500" />
            )}
            <span>{generating ? 'Membuat...' : 'Generate Nomor Ujian Otomatis'}</span>
          </button>

          <button
            type="button"
            className="btn btn--outline btn--sm inline-flex items-center gap-1.5"
            onClick={handleResetToSchoolData}
            title="Kembalikan teks dan pengaturan ke data sekolah resmi dari sistem"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset Data Sekolah</span>
          </button>

          <button
            type="button"
            className="btn btn--primary inline-flex items-center gap-2 px-5 py-2.5 shadow-sm"
            onClick={handlePrint}
            disabled={preparedStudents.length === 0}
          >
            <Printer className="w-5 h-5" />
            <span className="font-bold">Cetak {preparedStudents.length} Kartu (A4)</span>
          </button>
        </div>
      </div>

      {/* 2. Layout Grid: Sidebar Pengaturan & Preview Kartu */}
      <div className={styles.layoutGrid}>
        {/* Kolom Kiri: Sidebar Pengaturan Desain & Kop */}
        <aside className={`${styles.configSidebar} noPrint`}>
          {/* Tab Pemilih Pengaturan */}
          <div className={styles.toggleGroup}>
            <button
              type="button"
              className={`${styles.toggleBtn} ${activeConfigTab === 'kop' ? styles.active : ''}`}
              onClick={() => setActiveConfigTab('kop')}
            >
              <Building className="w-3.5 h-3.5 inline mr-1" />
              Kop & Judul
            </button>
            <button
              type="button"
              className={`${styles.toggleBtn} ${activeConfigTab === 'format' ? styles.active : ''}`}
              onClick={() => setActiveConfigTab('format')}
            >
              <Sliders className="w-3.5 h-3.5 inline mr-1" />
              Ruang & No
            </button>
            <button
              type="button"
              className={`${styles.toggleBtn} ${activeConfigTab === 'signature' ? styles.active : ''}`}
              onClick={() => setActiveConfigTab('signature')}
            >
              <User className="w-3.5 h-3.5 inline mr-1" />
              Tanda Tangan
            </button>
          </div>

          {/* TAB 1: KOP & IDENTITAS LEMBAGA */}
          {activeConfigTab === 'kop' && (
            <div className={styles.configCard} data-tone="primary">
              <div className={styles.cardSectionHeader}>
                <span className={styles.cardSectionTitle}>
                  <Building className="w-4 h-4 text-primary-600" />
                  Identitas Kop Madrasah / Sekolah
                </span>
              </div>

              <div className={styles.configFormGroup}>
                <label className={styles.configLabel}>Nama Madrasah / Sekolah</label>
                <input
                  type="text"
                  className={styles.configInput}
                  value={cardConfig.schoolName}
                  onChange={(e) => setCardConfig({ ...cardConfig, schoolName: e.target.value })}
                  placeholder="Contoh: SMK MODELLINK KABUPATEN SORONG"
                />
              </div>

              <div className={styles.configFormGroup}>
                <label className={styles.configLabel}>Judul Kartu</label>
                <input
                  type="text"
                  className={styles.configInput}
                  value={cardConfig.cardTitle}
                  onChange={(e) => setCardConfig({ ...cardConfig, cardTitle: e.target.value })}
                  placeholder="KARTU PESERTA UJIAN"
                />
              </div>

              <div className={styles.configFormGroup}>
                <label className={styles.configLabel}>Tahun Pelajaran</label>
                <input
                  type="text"
                  className={styles.configInput}
                  value={cardConfig.academicYear}
                  onChange={(e) => setCardConfig({ ...cardConfig, academicYear: e.target.value })}
                  placeholder="Contoh: TAHUN PELAJARAN 2026/2027"
                />
              </div>

              <div className={styles.configFormGroup}>
                <label className={styles.configLabel}>Jenis / Nama Ujian (Sub-Judul)</label>
                <input
                  type="text"
                  className={styles.configInput}
                  value={cardConfig.examType}
                  onChange={(e) => setCardConfig({ ...cardConfig, examType: e.target.value })}
                  placeholder="UJIAN SEMESTER GANJIL"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className={styles.configFormGroup}>
                  <label className={styles.configLabel}>Logo Kiri</label>
                  <select
                    className={styles.configSelect}
                    value={cardConfig.leftLogoType}
                    onChange={(e) => setCardConfig({ ...cardConfig, leftLogoType: e.target.value })}
                  >
                    <option value="tutwuri">Tut Wuri Handayani (Kemendikbud)</option>
                    <option value="madrasah">Madrasah / Kemenag</option>
                    <option value="none">Sembunyikan</option>
                  </select>
                </div>

                <div className={styles.configFormGroup}>
                  <label className={styles.configLabel}>Logo Kanan</label>
                  <select
                    className={styles.configSelect}
                    value={cardConfig.rightLogoType}
                    onChange={(e) => setCardConfig({ ...cardConfig, rightLogoType: e.target.value })}
                  >
                    <option value="madrasah">Madrasah / Kemenag</option>
                    <option value="tutwuri">Tut Wuri Handayani</option>
                    <option value="none">Sembunyikan</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: FORMAT PENOMORAN & RUANG */}
          {activeConfigTab === 'format' && (
            <div className={styles.configCard} data-tone="violet">
              <div className={styles.cardSectionHeader}>
                <span className={styles.cardSectionTitle}>
                  <Sliders className="w-4 h-4 text-primary-600" />
                  Pengaturan Ruang & Nomor Ujian
                </span>
              </div>

              <div className={styles.configFormGroup}>
                <label className={styles.configLabel}>Format Nomor Ujian</label>
                <select
                  className={styles.configSelect}
                  value={cardConfig.examNumberMode}
                  onChange={(e) => setCardConfig({ ...cardConfig, examNumberMode: e.target.value })}
                >
                  <option value="sample">Format Contoh (09-001-023-4)</option>
                  <option value="nis">Sesuai NIS / Data Siswa</option>
                  <option value="national">Format Standar (02-054-001-9)</option>
                  <option value="order">Nomor Urut Ujian (U-001, U-002)</option>
                </select>
              </div>

              {/* Box Aksi Generate Nomor Ujian Otomatis */}
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-950 text-xs mb-3">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold flex items-center gap-1.5">
                    <Wand2 className="w-4 h-4 text-amber-600" />
                    Penomoran Otomatis Siswa
                  </span>
                </div>
                <p className="text-[11.5px] text-amber-800 mb-2.5 leading-relaxed">
                  Generate nomor ujian berurutan untuk <strong>{studentsToPrint.length} siswa</strong> terpilih, lalu simpan permanen ke database siswa.
                </p>
                <button
                  type="button"
                  onClick={handleGenerateExamNumbers}
                  disabled={generating || studentsToPrint.length === 0}
                  className="btn btn--primary btn--xs w-full inline-flex items-center justify-center gap-1.5 py-2 font-semibold"
                >
                  {generating ? (
                    <>
                      <span className="spinner spinner--xs" />
                      <span>Menyimpan ke Data Siswa...</span>
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>Generate & Simpan Nomor Ujian</span>
                    </>
                  )}
                </button>
              </div>

              <div className={styles.configFormGroup}>
                <label className={styles.configLabel}>Metode Pembagian Ruang</label>
                <div className={styles.toggleGroup}>
                  <button
                    type="button"
                    className={`${styles.toggleBtn} ${cardConfig.roomMode === 'fixed' ? styles.active : ''}`}
                    onClick={() => setCardConfig({ ...cardConfig, roomMode: 'fixed' })}
                  >
                    Ruang Tetap
                  </button>
                  <button
                    type="button"
                    className={`${styles.toggleBtn} ${cardConfig.roomMode === 'capacity' ? styles.active : ''}`}
                    onClick={() => setCardConfig({ ...cardConfig, roomMode: 'capacity' })}
                  >
                    Bagi Otomatis
                  </button>
                </div>
              </div>

              {cardConfig.roomMode === 'fixed' ? (
                <div className={styles.configFormGroup}>
                  <label className={styles.configLabel}>Nama Ruang</label>
                  <input
                    type="text"
                    className={styles.configInput}
                    value={cardConfig.fixedRoomName}
                    onChange={(e) => setCardConfig({ ...cardConfig, fixedRoomName: e.target.value })}
                    placeholder="Contoh: Ruang 01 / Lab Komputer"
                  />
                </div>
              ) : (
                <div className={styles.configFormGroup}>
                  <label className={styles.configLabel}>Kapasitas Siswa per Ruang</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    className={styles.configInput}
                    value={cardConfig.roomCapacity}
                    onChange={(e) => setCardConfig({ ...cardConfig, roomCapacity: parseInt(e.target.value, 10) || 20 })}
                    placeholder="20 siswa per ruang"
                  />
                  <span className="text-[11px] text-gray-500 mt-1 block">
                    Siswa 1-{cardConfig.roomCapacity} = Ruang 01, {cardConfig.roomCapacity + 1}-{cardConfig.roomCapacity * 2} = Ruang 02, dst.
                  </span>
                </div>
              )}

              <div className={styles.configFormGroup}>
                <label className={styles.configLabel}>Teks Catatan (NB Bawah Kiri)</label>
                <textarea
                  rows="4"
                  className={styles.configTextarea}
                  value={cardConfig.noticeText}
                  onChange={(e) => setCardConfig({ ...cardConfig, noticeText: e.target.value })}
                  placeholder="NB : KARTU UJIAN..."
                />
              </div>

              <div className="pt-2 border-t border-gray-200">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={cardConfig.showQrCode}
                    onChange={(e) => setCardConfig({ ...cardConfig, showQrCode: e.target.checked })}
                    className="rounded text-primary-600"
                  />
                  <span>Sertakan Mini QR Code untuk Cepat Masuk Ujian</span>
                </label>
              </div>
            </div>
          )}

          {/* TAB 3: TANDA TANGAN & PENGESAHAN */}
          {activeConfigTab === 'signature' && (
            <div className={styles.configCard} data-tone="accent">
              <div className={styles.cardSectionHeader}>
                <span className={styles.cardSectionTitle}>
                  <User className="w-4 h-4 text-primary-600" />
                  Pengesahan & Tanda Tangan
                </span>
              </div>

              <div className={styles.configFormGroup}>
                <label className={styles.configLabel}>Jabatan Penandatangan</label>
                <input
                  type="text"
                  className={styles.configInput}
                  value={cardConfig.signerRole}
                  onChange={(e) => setCardConfig({ ...cardConfig, signerRole: e.target.value })}
                  placeholder="Kepala Madrasah / Kepala Sekolah"
                />
              </div>

              <div className={styles.configFormGroup}>
                <label className={styles.configLabel}>Tempat & Tanggal Pengesahan</label>
                <input
                  type="text"
                  className={styles.configInput}
                  value={cardConfig.signerCityDate}
                  onChange={(e) => setCardConfig({ ...cardConfig, signerCityDate: e.target.value })}
                  placeholder="Contoh: Kabupaten Sorong, 14 Okt 2026"
                />
              </div>

              <div className={styles.configFormGroup}>
                <label className={styles.configLabel}>Nama Kepala Madrasah / Sekolah</label>
                <input
                  type="text"
                  className={styles.configInput}
                  value={cardConfig.signerName}
                  onChange={(e) => setCardConfig({ ...cardConfig, signerName: e.target.value })}
                  placeholder="Contoh: Maskuri"
                />
              </div>

              <div className={styles.configFormGroup}>
                <label className={styles.configLabel}>Tipe Tanda Tangan</label>
                <div className={styles.toggleGroup}>
                  <button
                    type="button"
                    className={`${styles.toggleBtn} ${cardConfig.signatureMode === 'blue_ink' ? styles.active : ''}`}
                    onClick={() => setCardConfig({ ...cardConfig, signatureMode: 'blue_ink' })}
                  >
                    Tinta Biru (Contoh)
                  </button>
                  <button
                    type="button"
                    className={`${styles.toggleBtn} ${cardConfig.signatureMode === 'blank' ? styles.active : ''}`}
                    onClick={() => setCardConfig({ ...cardConfig, signatureMode: 'blank' })}
                  >
                    Cap Basah Fisik
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Quick Help Card */}
          <div className="card p-3 bg-sky-50 border border-sky-200 rounded-lg text-sky-900 text-xs">
            <div className="flex items-start gap-2">
              <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
              <div>
                <strong className="block font-semibold">Petunjuk Cetak A4:</strong>
                Saat dialog print terbuka, pilih ukuran kertas <strong>A4</strong> dan pastikan opsi <em>Background graphics</em> / <em>Grafik latar belakang</em> dicentang. Kartu otomatis tersusun 4 kartu per lembar dengan garis gunting putus-putus.
              </div>
            </div>
          </div>
        </aside>

        {/* Kolom Kanan: Toolbar Seleksi Siswa & Live Preview Kartu Ujian */}
        <main className={styles.cardsPreviewContainer}>
          {/* Toolbar Pemilihan Kelas, Sesi & Pencarian */}
          <div className={`${styles.selectionToolbar} noPrint`}>
            <div className={styles.filterControls}>
              {/* Filter Kelas */}
              <div>
                <select
                  className={styles.configSelect}
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  style={{ minWidth: '150px' }}
                >
                  <option value="all">Semua Kelas</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      Kelas {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Filter Sesi Ujian */}
              <div>
                <select
                  className={styles.configSelect}
                  value={selectedSessionId}
                  onChange={(e) => {
                    const sId = e.target.value;
                    setSelectedSessionId(sId);
                    if (sId !== 'all') {
                      const session = sessions.find((s) => s.id === sId);
                      if (session?.title) {
                        setCardConfig((p) => ({ ...p, examType: session.title.toUpperCase() }));
                      }
                    }
                  }}
                  style={{ minWidth: '180px' }}
                >
                  <option value="all">Semua Sesi Ujian</option>
                  {sessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </div>

              {/* Search Box */}
              <div className={styles.searchBox}>
                <Search className={`w-3.5 h-3.5 ${styles.searchIcon}`} />
                <input
                  type="text"
                  placeholder="Cari siswa atau NIS..."
                  className={styles.searchInput}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>

            {/* Selection Status & Check All */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                className="btn btn--ghost btn--sm inline-flex items-center gap-1.5"
                onClick={handleToggleSelectAll}
              >
                {selectedStudentIds.size === filteredStudents.length && filteredStudents.length > 0 ? (
                  <CheckSquare className="w-4 h-4 text-primary-600" />
                ) : (
                  <Square className="w-4 h-4 text-gray-400" />
                )}
                <span>{selectedStudentIds.size === filteredStudents.length ? 'Lepas Semua' : 'Pilih Semua'}</span>
              </button>

              <span className={styles.studentCounterBadge}>
                {selectedStudentIds.size} / {filteredStudents.length} Siswa
              </span>
            </div>
          </div>

          {/* Grid Render Kartu Ujian */}
          {loading ? (
            <div className={styles.emptyState}>
              <div className="spinner mx-auto mb-3" />
              <p className="font-semibold text-sm">Menyiapkan kartu peserta ujian...</p>
            </div>
          ) : preparedStudents.length === 0 ? (
            <div className={styles.emptyState}>
              <FileText className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <h3 className="font-bold text-base text-gray-700">Tidak ada siswa yang dipilih</h3>
              <p className="text-xs text-gray-500 max-w-md mx-auto mt-1 mb-4">
                Pilih setidaknya satu siswa dari daftar atau centang &ldquo;Pilih Semua&rdquo; untuk menampilkan dan mencetak kartu ujian.
              </p>
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={handleToggleSelectAll}
              >
                Pilih Semua Siswa
              </button>
            </div>
          ) : (
            <div className={styles.cardsGrid}>
              {preparedStudents.map((student) => (
                <div key={student.id} className={styles.cardWrapper}>
                  {/* Checkbox Overlay (Hanya di layar, sembunyi saat diprint) */}
                  <label className={`${styles.cardCheckboxOverlay} noPrint`}>
                    <input
                      type="checkbox"
                      checked={selectedStudentIds.has(student.id)}
                      onChange={() => handleToggleStudent(student.id)}
                    />
                    <span>{student.class_name}</span>
                  </label>

                  {/* Kartu Ujian Resmi */}
                  <KartuUjianCard
                    student={student}
                    config={{
                      ...cardConfig,
                      examCode: activeSession?.exam_code || '',
                    }}
                  />
                </div>
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default function KartuUjianPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center">
          <div className="spinner mx-auto mb-2" />
          <p className="text-sm text-gray-500">Memuat halaman kartu ujian...</p>
        </div>
      }
    >
      <KartuUjianContent />
    </Suspense>
  );
}
