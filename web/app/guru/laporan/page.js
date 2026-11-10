'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  EXAM_STATUS_LABELS,
  VIOLATION_LABELS,
  STUDENT_STATUS_LABELS,
} from '@/lib/constants';
import {
  formatDateTime,
  formatDate,
  formatTime,
  formatDuration,
  copyToClipboard,
} from '@/lib/utils';
import DeviceIcon from '@/components/DeviceIcon';
import {
  BarChart2,
  FileText,
  Search,
  RefreshCw,
  Printer,
  Download,
  Users,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  Clock,
  Laptop,
  Smartphone,
  ChevronRight,
  Filter,
  ArrowUpDown,
  ExternalLink,
  X,
  History,
  Info,
  Calendar,
  Layers,
  GraduationCap,
  Sparkles,
  KeyRound,
  User,
} from 'lucide-react';
import styles from './page.module.css';

export default function LaporanPage() {
  const [sessions, setSessions] = useState([]);
  const [selectedSession, setSelectedSession] = useState(null);
  const [sessionDetail, setSessionDetail] = useState(null);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);

  // Left Sidebar: Session Filtering
  const [sessionSearch, setSessionSearch] = useState('');
  const [sessionStatusFilter, setSessionStatusFilter] = useState('all');

  // Report Content: Tab Navigation
  const [activeTab, setActiveTab] = useState('participants'); // 'participants' | 'feed' | 'audit'

  // Student Table Controls
  const [studentSearch, setStudentSearch] = useState('');
  const [studentClassFilter, setStudentClassFilter] = useState('all');
  const [studentStatusFilter, setStudentStatusFilter] = useState('all');
  const [studentSortBy, setStudentSortBy] = useState('violations_desc');

  // Student Detail Drawer
  const [selectedStudent, setSelectedStudent] = useState(null);

  // Toast
  const [toast, setToast] = useState(null);
  const showToast = (message) => {
    setToast(message);
    setTimeout(() => setToast(null), 3000);
  };

  const fetchInitialData = async () => {
    setLoading(true);
    try {
      const [resSessions, resClasses] = await Promise.all([
        fetch('/api/sesi'),
        fetch('/api/kelas'),
      ]);

      const dataSessions = await resSessions.json();
      const dataClasses = await resClasses.json();

      const loadedSessions = dataSessions.sessions || [];
      setSessions(loadedSessions);

      if (dataClasses.classes) {
        setClasses(dataClasses.classes);
      }

      // Check query param ?sessionId=
      let initialSessionId = null;
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        initialSessionId = params.get('sessionId');
      }

      if (loadedSessions.length > 0) {
        const target = initialSessionId
          ? loadedSessions.find(s => s.id === initialSessionId) || loadedSessions[0]
          : loadedSessions[0];
        handleSelectSession(target);
      }
    } catch (err) {
      console.error('Error fetching initial data:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchSessionDetail = async (sessionId) => {
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/sesi/${sessionId}`);
      const data = await res.json();
      if (data.session) {
        setSessionDetail(data.session);
      }
    } catch (err) {
      console.error('Error fetching session detail:', err);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSelectSession = (session) => {
    setSelectedSession(session);
    fetchSessionDetail(session.id);
  };

  // Muat data saat halaman dibuka
  useEffect(() => {
    // Pemuatan data awal dari server (setState utama terjadi setelah await)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchInitialData();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Filtered Sessions for Left Selector
  const filteredSessions = useMemo(() => {
    return sessions.filter(session => {
      if (sessionSearch.trim()) {
        const q = sessionSearch.toLowerCase();
        const matchTitle = session.title?.toLowerCase().includes(q);
        const matchCode = session.exam_code?.toLowerCase().includes(q);
        if (!matchTitle && !matchCode) return false;
      }
      if (sessionStatusFilter !== 'all' && session.status !== sessionStatusFilter) {
        return false;
      }
      return true;
    });
  }, [sessions, sessionSearch, sessionStatusFilter]);

  // Analytics & KPIs
  const analytics = useMemo(() => {
    if (!sessionDetail) return null;

    const students = sessionDetail.student_sessions || [];
    const allViolations = sessionDetail.violations || [];
    const resetLogs = sessionDetail.reset_logs || [];

    const totalStudents = students.length;
    const completedStudents = students.filter(s => s.status === 'completed').length;
    const cleanStudents = students.filter(s => (s.violation_count || 0) === 0).length;
    const lockedStudents = students.filter(s => s.status === 'locked' || (resetLogs.some(r => r.student_session_id === s.id))).length;

    const completionRate = totalStudents > 0 ? Math.round((completedStudents / totalStudents) * 100) : 0;
    const integrityScore = totalStudents > 0 ? Math.round((cleanStudents / totalStudents) * 100) : 100;
    const totalViolations = allViolations.length || students.reduce((sum, s) => sum + (s.violation_count || 0), 0);

    // Violation Type Breakdown
    const typeCounts = {};
    allViolations.forEach(v => {
      const type = v.type || 'other';
      typeCounts[type] = (typeCounts[type] || 0) + 1;
    });

    const violationBreakdown = Object.entries(typeCounts).map(([type, count]) => {
      const label = VIOLATION_LABELS[type] || type;
      const percent = totalViolations > 0 ? Math.round((count / totalViolations) * 100) : 0;
      return { type, label, count, percent };
    }).sort((a, b) => b.count - a.count);

    // Device Breakdown
    const deviceCounts = { web: 0, android: 0, ios: 0 };
    students.forEach(s => {
      const dev = (s.device_type || 'web').toLowerCase();
      if (dev.includes('android')) deviceCounts.android++;
      else if (dev.includes('ios')) deviceCounts.ios++;
      else deviceCounts.web++;
    });

    return {
      totalStudents,
      completedStudents,
      completionRate,
      cleanStudents,
      integrityScore,
      lockedStudents,
      totalViolations,
      violationBreakdown,
      deviceCounts,
    };
  }, [sessionDetail]);

  // Unique Classes present in this session
  const availableClasses = useMemo(() => {
    if (!sessionDetail?.student_sessions) return [];
    const set = new Set();
    sessionDetail.student_sessions.forEach(s => {
      if (s.student_class) set.add(s.student_class);
    });
    return Array.from(set).sort();
  }, [sessionDetail]);

  // Filtered & Sorted Student List
  const filteredStudents = useMemo(() => {
    if (!sessionDetail?.student_sessions) return [];

    return sessionDetail.student_sessions.filter(student => {
      // Search by Name or NIS
      if (studentSearch.trim()) {
        const q = studentSearch.toLowerCase();
        const matchName = student.student_name?.toLowerCase().includes(q);
        const matchNis = student.student_nis?.toLowerCase().includes(q);
        if (!matchName && !matchNis) return false;
      }

      // Filter by Class
      if (studentClassFilter !== 'all' && student.student_class !== studentClassFilter) {
        return false;
      }

      // Filter by Status
      if (studentStatusFilter === 'completed' && student.status !== 'completed') return false;
      if (studentStatusFilter === 'active' && student.status !== 'active') return false;
      if (studentStatusFilter === 'locked' && student.status !== 'locked') return false;
      if (studentStatusFilter === 'clean' && (student.violation_count || 0) > 0) return false;
      if (studentStatusFilter === 'violated' && (student.violation_count || 0) === 0) return false;

      return true;
    }).sort((a, b) => {
      if (studentSortBy === 'violations_desc') {
        return (b.violation_count || 0) - (a.violation_count || 0);
      }
      if (studentSortBy === 'name_asc') {
        return (a.student_name || '').localeCompare(b.student_name || '');
      }
      if (studentSortBy === 'joined_asc') {
        return new Date(a.joined_at || 0) - new Date(b.joined_at || 0);
      }
      if (studentSortBy === 'duration_desc') {
        const aDur = a.completed_at && a.joined_at ? new Date(a.completed_at) - new Date(a.joined_at) : 0;
        const bDur = b.completed_at && b.joined_at ? new Date(b.completed_at) - new Date(b.joined_at) : 0;
        return bDur - aDur;
      }
      return 0;
    });
  }, [sessionDetail, studentSearch, studentClassFilter, studentStatusFilter, studentSortBy]);

  // Export CSV Handler
  const handleExportCSV = () => {
    if (!sessionDetail) return;
    const students = sessionDetail.student_sessions || [];

    const headers = [
      'No',
      'Nama Siswa',
      'NIS',
      'Kelas',
      'Perangkat',
      'Status Ujian',
      'Jumlah Pelanggaran',
      'Waktu Bergabung',
      'Waktu Selesai',
      'Durasi Pengerjaan (Menit)',
    ];

    const rows = students.map((s, idx) => {
      let durationMinutes = '-';
      if (s.joined_at && s.completed_at) {
        const diffMs = new Date(s.completed_at) - new Date(s.joined_at);
        durationMinutes = Math.max(1, Math.round(diffMs / 60000));
      }

      return [
        idx + 1,
        `"${(s.student_name || '').replace(/"/g, '""')}"`,
        `"${s.student_nis || '-'}"`,
        `"${s.student_class || '-'}"`,
        s.device_type === 'android' ? 'Android' : s.device_type === 'ios' ? 'iOS' : 'Web Browser',
        STUDENT_STATUS_LABELS[s.status] || s.status,
        s.violation_count || 0,
        s.joined_at ? formatDateTime(s.joined_at) : '-',
        s.completed_at ? formatDateTime(s.completed_at) : '-',
        durationMinutes,
      ];
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Rekap_Ujian_${sessionDetail.exam_code}_${sessionDetail.title.replace(/\s+/g, '_')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Rekap data ujian berhasil diunduh dalam format CSV.');
  };

  // Print Official Berita Acara Handler
  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <div className="spinner spinner--xl"></div>
      </div>
    );
  }

  return (
    <div className={styles.laporanPage}>
      {/* Toast Notification */}
      {toast && (
        <div className="toast-container">
          <div className="toast toast--success">
            <div className="toast__body">
              <div className="toast__title">Berhasil</div>
              <div className="toast__message">{toast}</div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          OFFICIAL PRINT / BERITA ACARA SECTION (Only visible during print)
         ========================================================================= */}
      {sessionDetail && (
        <div className={styles.printOnly}>
          <div className={styles.printKop}>
            <h2>KEMENTERIAN PENDIDIKAN, KEBUDAYAAN, RISET, DAN TEKNOLOGI</h2>
            <h2>SMA NEGERI 1 DEMO • CBT ONLINE SYSTEM</h2>
            <p>Jl. Pendidikan No. 1, Telp: (021) 123456 • Website: cbt.demo.sch.id</p>
          </div>

          <div className={styles.printDocTitle}>
            BERITA ACARA PELAKSANAAN UJIAN ONLINE
          </div>

          <table className={styles.printMetaTable}>
            <tbody>
              <tr>
                <td style={{ width: '160pt', fontWeight: 'bold' }}>Mata Pelajaran / Ujian</td>
                <td>: {sessionDetail.title}</td>
                <td style={{ width: '140pt', fontWeight: 'bold' }}>Kode Ujian</td>
                <td>: {sessionDetail.exam_code}</td>
              </tr>
              <tr>
                <td style={{ fontWeight: 'bold' }}>Hari / Tanggal</td>
                <td>: {formatDate(sessionDetail.created_at)}</td>
                <td style={{ fontWeight: 'bold' }}>Alokasi Durasi</td>
                <td>: {sessionDetail.duration_minutes} Menit</td>
              </tr>
              <tr>
                <td style={{ fontWeight: 'bold' }}>Guru / Pengawas</td>
                <td>: {sessionDetail.teacher?.full_name || 'Admin'}</td>
                <td style={{ fontWeight: 'bold' }}>Status Pelaksanaan</td>
                <td>: {EXAM_STATUS_LABELS[sessionDetail.status]}</td>
              </tr>
            </tbody>
          </table>

          <div style={{ marginBottom: '10pt', fontSize: '10pt', fontWeight: 'bold' }}>
            I. REKAPITULASI KEHADIRAN & INTEGRITAS PESERTA
          </div>
          <table className="table" style={{ width: '100%', marginBottom: '12pt' }}>
            <thead>
              <tr>
                <th>Total Terdaftar</th>
                <th>Selesai Mengerjakan</th>
                <th>Peserta Tertib (0 Pelanggaran)</th>
                <th>Peserta Terindikasi Curang</th>
                <th>Total Insiden Pelanggaran</th>
                <th>Indeks Kejujuran</th>
              </tr>
            </thead>
            <tbody>
              <tr style={{ textAlign: 'center', fontWeight: 'bold' }}>
                <td>{analytics?.totalStudents || 0} Siswa</td>
                <td>{analytics?.completedStudents || 0} Siswa</td>
                <td>{analytics?.cleanStudents || 0} Siswa</td>
                <td>{(analytics?.totalStudents || 0) - (analytics?.cleanStudents || 0)} Siswa</td>
                <td>{analytics?.totalViolations || 0}x</td>
                <td>{analytics?.integrityScore || 100}%</td>
              </tr>
            </tbody>
          </table>

          <div style={{ marginBottom: '8pt', fontSize: '10pt', fontWeight: 'bold' }}>
            II. DAFTAR HASIL PENGAWASAN PESERTA UJIAN
          </div>
          <table className="table" style={{ width: '100%', fontSize: '8.5pt' }}>
            <thead>
              <tr>
                <th style={{ width: '25pt' }}>No</th>
                <th>Nama Peserta</th>
                <th>NIS</th>
                <th>Kelas</th>
                <th>Perangkat</th>
                <th>Status</th>
                <th>Pelanggaran</th>
                <th>Mulai</th>
                <th>Selesai</th>
              </tr>
            </thead>
            <tbody>
              {sessionDetail.student_sessions?.map((s, idx) => (
                <tr key={s.id}>
                  <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                  <td style={{ fontWeight: 'bold' }}>{s.student_name}</td>
                  <td>{s.student_nis || '-'}</td>
                  <td>{s.student_class}</td>
                  <td>{s.device_type === 'android' ? 'Android' : s.device_type === 'ios' ? 'iOS' : 'Web Browser'}</td>
                  <td>{STUDENT_STATUS_LABELS[s.status] || s.status}</td>
                  <td style={{ textAlign: 'center', fontWeight: s.violation_count > 0 ? 'bold' : 'normal' }}>
                    {s.violation_count || 0}x
                  </td>
                  <td>{s.joined_at ? formatTime(s.joined_at) : '-'}</td>
                  <td>{s.completed_at ? formatTime(s.completed_at) : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className={styles.printSignatures}>
            <div className={styles.signBox}>
              <div>Mengetahui,</div>
              <div>Kepala Sekolah</div>
              <div className={styles.signSpace}></div>
              <div className={styles.signName}>Dr. H. Ahmad Dahlan, M.Pd</div>
              <div>NIP. 19750812 200003 1 002</div>
            </div>

            <div className={styles.signBox}>
              <div>Pengawas Ujian,</div>
              <div>Guru Mata Pelajaran</div>
              <div className={styles.signSpace}></div>
              <div className={styles.signName}>{sessionDetail.teacher?.full_name || 'Guru Pengawas'}</div>
              <div>NIP / ID: {sessionDetail.teacher_id?.substring(0, 12)}...</div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          SCREEN UI: HEADER
         ========================================================================= */}
      <header className={styles.pageHeader}>
        <div className={styles.headerLeft}>
          <div className={styles.titleRow}>
            <h1 className={styles.pageTitle}>Laporan & Analisis Ujian</h1>
            <span className={styles.counterBadge}>
              <BarChart2 className="w-3.5 h-3.5" />
              <span>{sessions.length} Sesi Terdata</span>
            </span>
          </div>
          <p className={styles.pageSubtitle}>
            Pantau rekapitulasi kehadiran, indeks integritas, rincian pelanggaran, serta cetak Berita Acara resmi.
          </p>
        </div>

        <div className={styles.headerActions}>
          <button
            className="btn btn--secondary inline-flex items-center gap-1.5"
            onClick={() => {
              if (selectedSession) fetchSessionDetail(selectedSession.id);
            }}
            disabled={detailLoading}
            title="Segarkan data laporan"
          >
            <RefreshCw className={`w-4 h-4 ${detailLoading ? 'animate-spin' : ''}`} />
            <span>Segarkan</span>
          </button>

          {sessionDetail && (
            <>
              <button
                className="btn btn--secondary inline-flex items-center gap-1.5"
                onClick={handleExportCSV}
                title="Unduh rekap peserta format CSV"
              >
                <Download className="w-4 h-4 text-accent-600" />
                <span>Ekspor CSV</span>
              </button>

              <button
                className="btn btn--primary inline-flex items-center gap-1.5"
                onClick={handlePrint}
                title="Cetak Berita Acara resmi"
              >
                <Printer className="w-4 h-4" />
                <span>Cetak Berita Acara</span>
              </button>
            </>
          )}
        </div>
      </header>

      {/* =========================================================================
          MAIN LAYOUT: 2 COLUMNS (Left: Session Picker, Right: Detailed Report)
         ========================================================================= */}
      <div className={styles.layoutGrid}>
        {/* Left Sidebar: Session Selector */}
        <aside className={styles.sessionSelector}>
          <div className={styles.selectorHeader}>
            <div className={styles.selectorTitleRow}>
              <span className={styles.selectorTitle}>
                <Layers className="w-4 h-4 text-primary-600" />
                <span>Pilih Sesi Ujian</span>
              </span>
              <span style={{ fontSize: '10px', color: 'var(--text-tertiary)', fontWeight: 700 }}>
                {filteredSessions.length} sesi
              </span>
            </div>

            {/* Session Search */}
            <div className={styles.searchBox}>
              <Search className={`w-3.5 h-3.5 ${styles.searchIcon}`} />
              <input
                type="text"
                className={styles.searchInput}
                placeholder="Cari sesi atau kode..."
                value={sessionSearch}
                onChange={(e) => setSessionSearch(e.target.value)}
              />
              {sessionSearch && (
                <button className={styles.clearBtn} onClick={() => setSessionSearch('')}>
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Status Filter Pills */}
            <div className={styles.filterPillsRow}>
              {['all', 'ended', 'active', 'draft'].map(st => (
                <button
                  key={st}
                  className={`${styles.miniPill} ${sessionStatusFilter === st ? styles.miniPillActive : ''}`}
                  onClick={() => setSessionStatusFilter(st)}
                >
                  {st === 'all' ? 'Semua' : EXAM_STATUS_LABELS[st] || st}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.sessionList}>
            {filteredSessions.map(s => {
              const isSelected = selectedSession?.id === s.id;
              const count = s.student_sessions?.length ?? 0;
              return (
                <div
                  key={s.id}
                  className={`${styles.sessionItem} ${isSelected ? styles.sessionItemActive : ''}`}
                  onClick={() => handleSelectSession(s)}
                >
                  <div className={styles.itemTitle}>{s.title}</div>
                  <div className={styles.itemMeta}>
                    <span className={styles.itemCode}>{s.exam_code}</span>
                    <span className={`badge badge--${s.status}`} style={{ fontSize: '10px', padding: '1px 6px' }}>
                      {EXAM_STATUS_LABELS[s.status]}
                    </span>
                    <span style={{ fontSize: '10px', color: 'var(--text-tertiary)', fontWeight: 600 }}>
                      <Users className="w-3.5 h-3.5 inline mr-1" />{count}
                    </span>
                  </div>
                  <div className={styles.itemTime}>
                    {formatDate(s.created_at)}
                  </div>
                </div>
              );
            })}

            {filteredSessions.length === 0 && (
              <div style={{ padding: 'var(--space-6)', textAlign: 'center', fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)' }}>
                Tidak ada sesi yang cocok.
              </div>
            )}
          </div>
        </aside>

        {/* Right Panel: Report Details */}
        <main className={styles.reportContent}>
          {detailLoading ? (
            <div className="card" style={{ padding: 'var(--space-12)', textAlign: 'center' }}>
              <div className="spinner spinner--lg mx-auto mb-3"></div>
              <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
                Memuat riwayat sesi & data pelanggaran...
              </p>
            </div>
          ) : sessionDetail ? (
            <>
              {/* Banner Header Card */}
              <div className={styles.reportBanner}>
                <div className={styles.bannerTop}>
                  <div className={styles.bannerTitleBlock}>
                    <h2 className={styles.bannerTitle}>{sessionDetail.title}</h2>
                    <div className={styles.bannerMetaRow}>
                      <span className={`${styles.bannerTag} ${styles.bannerTagPrimary}`}>
                        <KeyRound className="w-3.5 h-3.5 inline mr-1" />Kode <strong style={{ fontFamily: 'var(--font-mono)' }}>{sessionDetail.exam_code}</strong>
                      </span>
                      <span className={`${styles.bannerTag} ${styles.bannerTagAccent}`}>
                        <User className="w-3.5 h-3.5 inline mr-1" />{sessionDetail.teacher?.full_name || 'Admin'}
                      </span>
                      <span className={styles.bannerTag}>
                        <Clock className="w-3.5 h-3.5 inline mr-1" />{sessionDetail.duration_minutes} menit
                      </span>
                      <span className={`badge badge--${sessionDetail.status}`}>
                        <span className="badge__dot"></span>
                        {EXAM_STATUS_LABELS[sessionDetail.status]}
                      </span>
                    </div>
                  </div>

                  <div className={styles.bannerActions}>
                    <Link
                      href={`/guru/sesi`}
                      className="btn btn--ghost btn--sm inline-flex items-center gap-1"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Kelola Sesi</span>
                    </Link>
                    {sessionDetail.status === 'active' && (
                      <Link
                        href="/guru/dashboard"
                        className="btn btn--accent btn--sm inline-flex items-center gap-1.5"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Live Dashboard</span>
                      </Link>
                    )}
                  </div>
                </div>

                {/* Ringkasan KPI — bento asimetris, warna sesuai arti angka */}
                <div className="bento">
                  <div className="bento-tile bento-tile--primary bento-col-4 bento-full-sm">
                    <span className="bento-tile__head">
                      <span className="bento-tile__icon"><Users /></span>
                      <span className="bento-tile__label">Total Peserta</span>
                    </span>
                    <span className="bento-tile__value">{analytics?.totalStudents || 0}</span>
                    <span className="bento-tile__hint">Siswa tergabung</span>
                  </div>

                  <div className="bento-tile bento-tile--accent bento-col-4">
                    <span className="bento-tile__head">
                      <span className="bento-tile__icon"><CheckCircle2 /></span>
                      <span className="bento-tile__label">Tingkat Selesai</span>
                    </span>
                    <span className="bento-tile__value">{analytics?.completionRate || 0}%</span>
                    <span className="bento-tile__hint">{analytics?.completedStudents || 0} siswa selesai</span>
                  </div>

                  <div
                    className={`bento-tile bento-col-4 ${
                      (analytics?.integrityScore || 100) >= 80
                        ? 'bento-tile--success'
                        : (analytics?.integrityScore || 100) >= 60
                        ? 'bento-tile--warning'
                        : 'bento-tile--danger'
                    }`}
                  >
                    <span className="bento-tile__head">
                      <span className="bento-tile__icon"><ShieldCheck /></span>
                      <span className="bento-tile__label">Skor Integritas</span>
                    </span>
                    <span className="bento-tile__value">{analytics?.integrityScore || 100}%</span>
                    <span className="bento-tile__hint">{analytics?.cleanStudents || 0} siswa bebas curang</span>
                  </div>

                  <div className="bento-tile bento-tile--danger bento-col-6">
                    <span className="bento-tile__head">
                      <span className="bento-tile__icon"><AlertTriangle /></span>
                      <span className="bento-tile__label">Total Insiden</span>
                    </span>
                    <span className="bento-tile__value">{analytics?.totalViolations || 0}</span>
                    <span className="bento-tile__hint">Pelanggaran tercatat</span>
                  </div>

                  <div className="bento-tile bento-tile--warning bento-col-6">
                    <span className="bento-tile__head">
                      <span className="bento-tile__icon"><ShieldAlert /></span>
                      <span className="bento-tile__label">Pernah Terkunci</span>
                    </span>
                    <span className="bento-tile__value">{analytics?.lockedStudents || 0}</span>
                    <span className="bento-tile__hint">Intervensi pengawas</span>
                  </div>
                </div>
              </div>

              {/* Analytics Row: Violation Breakdown & Devices */}
              <div className={styles.analyticsRow}>
                {/* Violation Breakdown */}
                <div className={styles.analyticsCard}>
                  <h3 className={styles.analyticsCardTitle}>
                    <span>Rincian Jenis Pelanggaran</span>
                    <span style={{ fontSize: '11px', color: 'var(--text-tertiary)', fontWeight: 600 }}>
                      {analytics?.totalViolations || 0} Insiden
                    </span>
                  </h3>

                  {(!analytics?.violationBreakdown || analytics.violationBreakdown.length === 0) ? (
                    <div style={{ textAlign: 'center', padding: 'var(--space-6)', color: 'var(--text-tertiary)', fontSize: 'var(--text-xs)' }}>
                      <ShieldCheck className="w-8 h-8 text-accent-500 mx-auto mb-1.5" />
                      Tidak ada catatan pelanggaran pada sesi ini. Integritas sempurna!
                    </div>
                  ) : (
                    <div className={styles.breakdownList}>
                      {analytics.violationBreakdown.map(item => (
                        <div key={item.type} className={styles.breakdownItem}>
                          <div className={styles.breakdownHeader}>
                            <span>{item.label}</span>
                            <span>{item.count}x ({item.percent}%)</span>
                          </div>
                          <div className={styles.barTrack}>
                            <div
                              className={styles.barFill}
                              style={{
                                width: `${item.percent}%`,
                                background: item.type === 'tab_switch' || item.type === 'app_switch'
                                  ? 'var(--danger-500)'
                                  : item.type === 'copy_paste'
                                  ? 'var(--warning-500)'
                                  : 'var(--primary-500)',
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Device Distribution */}
                <div className={styles.analyticsCard}>
                  <h3 className={styles.analyticsCardTitle}>
                    <span>Distribusi Perangkat</span>
                    <span style={{ fontSize: '11px', color: 'var(--text-tertiary)', fontWeight: 600 }}>
                      {analytics?.totalStudents || 0} Peserta
                    </span>
                  </h3>

                  <div className={styles.deviceList}>
                    <div className={styles.deviceItem}>
                      <span className="inline-flex items-center gap-2">
                        <Laptop className="w-4 h-4 text-primary-600" />
                        <span>Web Browser (Laptop/PC)</span>
                      </span>
                      <strong style={{ color: 'var(--primary-700)' }}>
                        {analytics?.deviceCounts.web || 0} siswa
                      </strong>
                    </div>

                    <div className={styles.deviceItem}>
                      <span className="inline-flex items-center gap-2">
                        <Smartphone className="w-4 h-4 text-accent-600" />
                        <span>Aplikasi Android CBT</span>
                      </span>
                      <strong style={{ color: 'var(--accent-700)' }}>
                        {analytics?.deviceCounts.android || 0} siswa
                      </strong>
                    </div>

                    <div className={styles.deviceItem}>
                      <span className="inline-flex items-center gap-2">
                        <Smartphone className="w-4 h-4 text-purple-600" />
                        <span>Aplikasi iOS CBT</span>
                      </span>
                      <strong style={{ color: '#7c3aed' }}>
                        {analytics?.deviceCounts.ios || 0} siswa
                      </strong>
                    </div>
                  </div>
                </div>
              </div>

              {/* Tab Navigation for Detailed Data */}
              <div className={styles.tabNav}>
                <button
                  className={`${styles.tabBtn} ${activeTab === 'participants' ? styles.tabBtnActive : ''}`}
                  onClick={() => setActiveTab('participants')}
                >
                  <Users className="w-4 h-4" />
                  <span>Daftar Peserta & Integritas ({filteredStudents.length})</span>
                </button>

                <button
                  className={`${styles.tabBtn} ${activeTab === 'feed' ? styles.tabBtnActive : ''}`}
                  onClick={() => setActiveTab('feed')}
                >
                  <History className="w-4 h-4" />
                  <span>Feed Log Pelanggaran ({sessionDetail.violations?.length || 0})</span>
                </button>

                <button
                  className={`${styles.tabBtn} ${activeTab === 'audit' ? styles.tabBtnActive : ''}`}
                  onClick={() => setActiveTab('audit')}
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Log Aksi Pengawas / Reset ({sessionDetail.reset_logs?.length || 0})</span>
                </button>
              </div>

              {/* TAB 1: DAFTAR PESERTA */}
              {activeTab === 'participants' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                  {/* Table Controls Bar */}
                  <div className={styles.tableControls}>
                    <div className={styles.searchBox} style={{ maxWidth: '280px' }}>
                      <Search className={`w-3.5 h-3.5 ${styles.searchIcon}`} />
                      <input
                        type="text"
                        className={styles.searchInput}
                        placeholder="Cari siswa atau NIS..."
                        value={studentSearch}
                        onChange={(e) => setStudentSearch(e.target.value)}
                      />
                      {studentSearch && (
                        <button className={styles.clearBtn} onClick={() => setStudentSearch('')}>
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>

                    <div className={styles.tableFilters}>
                      {/* Class Filter */}
                      {availableClasses.length > 0 && (
                        <select
                          className={styles.selectInput}
                          value={studentClassFilter}
                          onChange={(e) => setStudentClassFilter(e.target.value)}
                        >
                          <option value="all">Semua Rombel</option>
                          {availableClasses.map(cls => (
                            <option key={cls} value={cls}>{cls}</option>
                          ))}
                        </select>
                      )}

                      {/* Status Filter */}
                      <select
                        className={styles.selectInput}
                        value={studentStatusFilter}
                        onChange={(e) => setStudentStatusFilter(e.target.value)}
                      >
                        <option value="all">Semua Status</option>
                        <option value="completed">Selesai</option>
                        <option value="active">Sedang Ujian</option>
                        <option value="locked">Terkunci</option>
                        <option value="violated">Melanggar (≥1x)</option>
                        <option value="clean">Bersih (0x)</option>
                      </select>

                      {/* Sort Dropdown */}
                      <select
                        className={styles.selectInput}
                        value={studentSortBy}
                        onChange={(e) => setStudentSortBy(e.target.value)}
                      >
                        <option value="violations_desc">Pelanggaran Terbanyak</option>
                        <option value="name_asc">Nama Siswa (A-Z)</option>
                        <option value="joined_asc">Waktu Masuk Terawal</option>
                        <option value="duration_desc">Durasi Pengerjaan</option>
                      </select>
                    </div>
                  </div>

                  {/* Student Table */}
                  <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                    <div className="table-wrapper">
                      <table className="table">
                        <thead>
                          <tr>
                            <th style={{ width: '40px' }}>No</th>
                            <th>Nama Siswa</th>
                            <th>Kelas</th>
                            <th>Status Ujian</th>
                            <th>Perangkat</th>
                            <th>Pelanggaran</th>
                            <th>Waktu Pengerjaan</th>
                            <th style={{ textAlign: 'right' }}>Aksi</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredStudents.map((st, idx) => {
                            const isViolated = (st.violation_count || 0) > 0;
                            return (
                              <tr key={st.id}>
                                <td style={{ textAlign: 'center', color: 'var(--text-tertiary)', fontSize: '11px' }}>
                                  {idx + 1}
                                </td>
                                <td>
                                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                                    <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                                      {st.student_name}
                                    </span>
                                    <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
                                      NIS: {st.student_nis || '-'}
                                    </span>
                                  </div>
                                </td>
                                <td>
                                  <span className="badge badge--neutral" style={{ fontSize: '11px' }}>
                                    {st.student_class}
                                  </span>
                                </td>
                                <td>
                                  <span className={`badge badge--${st.status}`}>
                                    {STUDENT_STATUS_LABELS[st.status] || st.status}
                                  </span>
                                </td>
                                <td>
                                  <span className="inline-flex items-center gap-1.5" style={{ fontSize: '11px' }}>
                                    <DeviceIcon type={st.device_type} className="w-3.5 h-3.5 text-slate-500" />
                                    <span>
                                      {st.device_type === 'android' ? 'Android' : st.device_type === 'ios' ? 'iOS' : 'Web Browser'}
                                    </span>
                                  </span>
                                </td>
                                <td>
                                  <span
                                    style={{
                                      padding: '2px 8px',
                                      borderRadius: 'var(--radius-full)',
                                      fontWeight: 800,
                                      fontSize: '11px',
                                      background: (st.violation_count || 0) >= 3
                                        ? 'var(--danger-50)'
                                        : (st.violation_count || 0) > 0
                                        ? 'var(--warning-50)'
                                        : 'var(--accent-50)',
                                      color: (st.violation_count || 0) >= 3
                                        ? 'var(--danger-700)'
                                        : (st.violation_count || 0) > 0
                                        ? 'var(--warning-700)'
                                        : 'var(--accent-700)',
                                    }}
                                  >
                                    {st.violation_count || 0}x
                                  </span>
                                </td>
                                <td>
                                  <div style={{ display: 'flex', flexDirection: 'column', fontSize: '11px' }}>
                                    <span>Masuk: {st.joined_at ? formatTime(st.joined_at) : '-'}</span>
                                    <span style={{ color: 'var(--text-tertiary)' }}>
                                      Selesai: {st.completed_at ? formatTime(st.completed_at) : (st.status === 'active' ? 'Sedang Mengerjakan' : '-')}
                                    </span>
                                  </div>
                                </td>
                                <td style={{ textAlign: 'right' }}>
                                  <button
                                    className="btn btn--secondary btn--sm inline-flex items-center gap-1"
                                    onClick={() => setSelectedStudent(st)}
                                    title="Lihat riwayat dan detail siswa ini"
                                  >
                                    <span>Detail</span>
                                    <ChevronRight className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}

                          {filteredStudents.length === 0 && (
                            <tr>
                              <td colSpan={8} style={{ textAlign: 'center', padding: 'var(--space-8)', color: 'var(--text-tertiary)' }}>
                                Tidak ada data siswa yang cocok dengan filter.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: FEED LOG PELANGGARAN KRONOLOGIS */}
              {activeTab === 'feed' && (
                <div className={styles.feedList}>
                  {(!sessionDetail.violations || sessionDetail.violations.length === 0) ? (
                    <div className="card" style={{ padding: 'var(--space-10)', textAlign: 'center' }}>
                      <ShieldCheck className="w-10 h-10 text-accent-500 mx-auto mb-2" />
                      <div style={{ fontWeight: 700, fontSize: 'var(--text-sm)' }}>
                        Nol Pelanggaran Terdeteksi
                      </div>
                      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', marginTop: '4px' }}>
                        Seluruh siswa mematuhi protokol ujian dengan tertib.
                      </div>
                    </div>
                  ) : (
                    sessionDetail.violations
                      .slice()
                      .sort((a, b) => new Date(b.timestamp || b.created_at) - new Date(a.timestamp || a.created_at))
                      .map((v, idx) => {
                        const student = sessionDetail.student_sessions?.find(s => s.id === v.student_session_id);
                        const label = VIOLATION_LABELS[v.type] || v.type;
                        return (
                          <div key={v.id || idx} className={styles.feedItem}>
                            <div className={styles.feedLeft}>
                              <div className={styles.feedIconBox}>
                                <AlertTriangle className="w-4 h-4" />
                              </div>
                              <div className={styles.feedInfo}>
                                <div className={styles.feedTitle}>
                                  <span>{student?.student_name || 'Peserta'}</span>
                                  <span style={{ fontWeight: 400, color: 'var(--text-tertiary)', marginLeft: '6px' }}>
                                    ({student?.student_class || 'Rombel'})
                                  </span>
                                  <span className="badge badge--danger" style={{ fontSize: '10px', marginLeft: '8px' }}>
                                    {label}
                                  </span>
                                </div>
                                <div className={styles.feedDesc}>
                                  {v.description || 'Terdeteksi meninggalkan lembar ujian'}
                                </div>
                              </div>
                            </div>
                            <div className={styles.feedTime}>
                              {v.timestamp ? formatTime(v.timestamp) : '-'}
                            </div>
                          </div>
                        );
                      })
                  )}
                </div>
              )}

              {/* TAB 3: LOG AKSI PENGAWAS / RESET AUDIT */}
              {activeTab === 'audit' && (
                <div className={styles.feedList}>
                  {(!sessionDetail.reset_logs || sessionDetail.reset_logs.length === 0) ? (
                    <div className="card" style={{ padding: 'var(--space-10)', textAlign: 'center' }}>
                      <Info className="w-10 h-10 text-slate-400 mx-auto mb-2" />
                      <div style={{ fontWeight: 700, fontSize: 'var(--text-sm)' }}>
                        Belum Ada Tindakan Intervensi
                      </div>
                      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', marginTop: '4px' }}>
                        Tidak ada catatan buka kunci atau tambahan waktu khusus pada sesi ujian ini.
                      </div>
                    </div>
                  ) : (
                    sessionDetail.reset_logs
                      .slice()
                      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
                      .map((log, idx) => {
                        const student = sessionDetail.student_sessions?.find(s => s.id === log.student_session_id);
                        return (
                          <div key={log.id || idx} className={styles.feedItem}>
                            <div className={styles.feedLeft}>
                              <div className={styles.feedIconBox} style={{ background: 'var(--primary-50)', color: 'var(--primary-600)' }}>
                                <ShieldCheck className="w-4 h-4" />
                              </div>
                              <div className={styles.feedInfo}>
                                <div className={styles.feedTitle}>
                                  <span>{log.reason || 'Tindakan Pengawas'}</span>
                                </div>
                                <div className={styles.feedDesc}>
                                  Sasaran: <strong>{student?.student_name || 'Peserta'}</strong> ({student?.student_class}) •
                                  Eksekutor: <strong>{log.teacher?.full_name || 'Pengawas'}</strong>
                                </div>
                              </div>
                            </div>
                            <div className={styles.feedTime}>
                              {log.created_at ? formatDateTime(log.created_at) : '-'}
                            </div>
                          </div>
                        );
                      })
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="card" style={{ padding: 'var(--space-12)', textAlign: 'center' }}>
              <BarChart2 className="w-12 h-12 text-slate-300 mx-auto mb-2" />
              <div style={{ fontWeight: 700, fontSize: 'var(--text-base)', color: 'var(--text-primary)' }}>
                Pilih Sesi Ujian
              </div>
              <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', marginTop: '4px' }}>
                Pilih salah satu sesi ujian di panel sebelah kiri untuk menampilkan analisis komprehensif.
              </div>
            </div>
          )}
        </main>
      </div>

      {/* =========================================================================
          STUDENT AUDIT DRAWER (Individual student timeline & details)
         ========================================================================= */}
      {selectedStudent && (
        <div className={styles.drawerBackdrop} onClick={() => setSelectedStudent(null)}>
          <div className={styles.drawer} onClick={(e) => e.stopPropagation()}>
            <div className={styles.drawerHeader}>
              <div>
                <h3 className={styles.drawerTitle}>Riwayat Detail Peserta</h3>
                <p className={styles.drawerSubtitle}>
                  {selectedStudent.student_name} • NIS: {selectedStudent.student_nis || '-'}
                </p>
              </div>
              <button className="modal__close" onClick={() => setSelectedStudent(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className={styles.drawerBody}>
              {/* Profile Card */}
              <div className={styles.drawerProfileBox}>
                <div>
                  <span style={{ color: 'var(--text-tertiary)', fontWeight: 600 }}>Rombel / Kelas:</span>
                  <div style={{ fontWeight: 700 }}>{selectedStudent.student_class}</div>
                </div>
                <div>
                  <span style={{ color: 'var(--text-tertiary)', fontWeight: 600 }}>Status Saat Ini:</span>
                  <div>
                    <span className={`badge badge--${selectedStudent.status}`}>
                      {STUDENT_STATUS_LABELS[selectedStudent.status] || selectedStudent.status}
                    </span>
                  </div>
                </div>
                <div>
                  <span style={{ color: 'var(--text-tertiary)', fontWeight: 600 }}>Perangkat Ujian:</span>
                  <div style={{ fontWeight: 700 }}>
                    {selectedStudent.device_type === 'android' ? 'Android App' : selectedStudent.device_type === 'ios' ? 'iOS App' : 'Web Browser'}
                  </div>
                </div>
                <div>
                  <span style={{ color: 'var(--text-tertiary)', fontWeight: 600 }}>Total Pelanggaran:</span>
                  <div style={{ fontWeight: 800, color: (selectedStudent.violation_count || 0) > 0 ? 'var(--danger-600)' : 'var(--accent-600)' }}>
                    {selectedStudent.violation_count || 0} Kali
                  </div>
                </div>
                <div>
                  <span style={{ color: 'var(--text-tertiary)', fontWeight: 600 }}>Waktu Bergabung:</span>
                  <div>{selectedStudent.joined_at ? formatDateTime(selectedStudent.joined_at) : '-'}</div>
                </div>
                <div>
                  <span style={{ color: 'var(--text-tertiary)', fontWeight: 600 }}>Waktu Selesai:</span>
                  <div>{selectedStudent.completed_at ? formatDateTime(selectedStudent.completed_at) : (selectedStudent.status === 'active' ? 'Sedang Mengerjakan' : '-')}</div>
                </div>
              </div>

              {/* Extra Time Info if any */}
              {selectedStudent.device_info?.extra_time_minutes > 0 && (
                <div style={{
                  padding: 'var(--space-3)',
                  background: 'var(--accent-50)',
                  borderRadius: 'var(--radius-lg)',
                  border: '1px solid var(--accent-200)',
                  fontSize: 'var(--text-xs)',
                  color: 'var(--accent-800)',
                }}>
                  <Clock className="w-3.5 h-3.5 inline mr-1" /><strong>Kompensasi Waktu Ekstra:</strong> +{selectedStudent.device_info.extra_time_minutes} Menit telah diberikan pengawas (Alasan: {selectedStudent.device_info.extra_time_reason || '-'}).
                </div>
              )}

              {/* Timeline of Violations */}
              <div>
                <div className={styles.drawerSectionTitle}>Log Kronologis Pelanggaran Siswa</div>
                {(() => {
                  const studentViolations = (sessionDetail?.violations || []).filter(
                    v => v.student_session_id === selectedStudent.id
                  );

                  if (studentViolations.length === 0) {
                    return (
                      <div style={{ padding: 'var(--space-4)', background: 'var(--bg-primary)', borderRadius: 'var(--radius-md)', textAlign: 'center', fontSize: 'var(--text-xs)', color: 'var(--accent-700)' }}>
                        <CheckCircle2 className="w-5 h-5 text-accent-500 inline mr-1.5" />
                        Siswa ini tidak melakukan pelanggaran apapun selama ujian berlangsung.
                      </div>
                    );
                  }

                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {studentViolations
                        .slice()
                        .sort((a, b) => new Date(a.timestamp || a.created_at) - new Date(b.timestamp || b.created_at))
                        .map((v, i) => (
                          <div
                            key={v.id || i}
                            style={{
                              padding: 'var(--space-2) var(--space-3)',
                              borderRadius: 'var(--radius-md)',
                              background: 'var(--bg-primary)',
                              borderLeft: '3px solid var(--danger-500)',
                              fontSize: 'var(--text-xs)',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                            }}
                          >
                            <div>
                              <div style={{ fontWeight: 700, color: 'var(--danger-700)' }}>
                                #{i + 1} {VIOLATION_LABELS[v.type] || v.type}
                              </div>
                              <div style={{ color: 'var(--text-secondary)', fontSize: '11px' }}>
                                {v.description || 'Keluar dari jendela ujian'}
                              </div>
                            </div>
                            <div style={{ fontWeight: 600, color: 'var(--text-tertiary)', fontSize: '10px' }}>
                              {v.timestamp ? formatTime(v.timestamp) : '-'}
                            </div>
                          </div>
                        ))}
                    </div>
                  );
                })()}
              </div>

              {/* Interventions / Reset Logs for this Student */}
              <div>
                <div className={styles.drawerSectionTitle}>Catatan Aksi Pengawas Terhadap Siswa</div>
                {(() => {
                  const studentResets = (sessionDetail?.reset_logs || []).filter(
                    r => r.student_session_id === selectedStudent.id
                  );

                  if (studentResets.length === 0) {
                    return (
                      <div style={{ padding: 'var(--space-3)', background: 'var(--bg-primary)', borderRadius: 'var(--radius-md)', textAlign: 'center', fontSize: '11px', color: 'var(--text-tertiary)' }}>
                        Belum ada catatan reset manual oleh pengawas.
                      </div>
                    );
                  }

                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {studentResets.map((r, i) => (
                        <div
                          key={r.id || i}
                          style={{
                            padding: 'var(--space-2) var(--space-3)',
                            borderRadius: 'var(--radius-md)',
                            background: 'var(--bg-primary)',
                            borderLeft: '3px solid var(--primary-500)',
                            fontSize: '11px',
                          }}
                        >
                          <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                            {r.reason}
                          </div>
                          <div style={{ color: 'var(--text-tertiary)', fontSize: '10px' }}>
                            Oleh: {r.teacher?.full_name || 'Pengawas'} • {r.created_at ? formatDateTime(r.created_at) : '-'}
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            </div>

            <div className={styles.drawerFooter}>
              <button className="btn btn--primary" onClick={() => setSelectedStudent(null)}>
                Tutup Pratinjau
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
