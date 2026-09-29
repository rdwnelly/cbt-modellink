'use client';

import { useState, useEffect, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  STUDENT_STATUS_LABELS,
  VIOLATION_LABELS,
  TOKEN_TYPE_LABELS,
} from '@/lib/constants';
import { formatRelativeTime, formatTime, copyToClipboard } from '@/lib/utils';
import QRCodeModal from '@/components/QRCodeModal';
import ViolationIcon from '@/components/ViolationIcon';
import DeviceIcon from '@/components/DeviceIcon';
import {
  Copy,
  QrCode,
  Clock,
  Play,
  Pause,
  Square,
  Key,
  Users,
  AlertTriangle,
  RotateCcw,
  Unlock,
  LogOut,
  ClipboardCopy,
  CheckCircle2,
  MousePointerClick,
  X,
} from 'lucide-react';
import styles from './page.module.css';

export default function DashboardPage() {
  const [sessions, setSessions] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [students, setStudents] = useState([]);
  const [violations, setViolations] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [showTokenModal, setShowTokenModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);
  const [sessionRemainingSeconds, setSessionRemainingSeconds] = useState(null);

  const supabase = createClient();

  // Fetch active sessions
  useEffect(() => {
    fetchSessions();
  }, []);

  // Set up realtime subscriptions when active session changes
  useEffect(() => {
    if (!activeSession) return;

    fetchStudents(activeSession.id);
    fetchViolations(activeSession.id);

    // Subscribe to student_sessions changes
    const studentChannel = supabase
      .channel('student-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'student_sessions',
          filter: `exam_session_id=eq.${activeSession.id}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setStudents(prev => [payload.new, ...prev]);
            addToast('info', 'Siswa Bergabung', `${payload.new.student_name} masuk ujian`);
          } else if (payload.eventType === 'UPDATE') {
            setStudents(prev =>
              prev.map(s => s.id === payload.new.id ? payload.new : s)
            );
            if (payload.new.status === 'locked') {
              addToast('violation', 'Siswa Terkunci', `${payload.new.student_name} telah dikunci otomatis`);
            }
          } else if (payload.eventType === 'DELETE') {
            setStudents(prev => prev.filter(s => s.id !== payload.old.id));
          }
        }
      )
      .subscribe();

    // Subscribe to violations
    const violationChannel = supabase
      .channel('violation-changes')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'violations',
          filter: `exam_session_id=eq.${activeSession.id}`,
        },
        (payload) => {
          setViolations(prev => [payload.new, ...prev]);
          // Find student name
          const student = students.find(s => s.id === payload.new.student_session_id);
          const studentName = student?.student_name || 'Siswa';
          addToast(
            'violation',
            `Pelanggaran: ${VIOLATION_LABELS[payload.new.type] || payload.new.type}`,
            `${studentName} — ${VIOLATION_LABELS[payload.new.type]}`
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(studentChannel);
      supabase.removeChannel(violationChannel);
    };
  }, [activeSession?.id]);

  const fetchSessions = async () => {
    try {
      const res = await fetch('/api/sesi');
      const data = await res.json();
      if (data.sessions) {
        setSessions(data.sessions);
        // Auto-select active session
        const active = data.sessions.find(s => s.status === 'active');
        if (active) setActiveSession(active);
        else if (data.sessions.length > 0) setActiveSession(data.sessions[0]);
      }
    } catch (err) {
      console.error('Fetch sessions error:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchStudents = async (sessionId) => {
    try {
      const res = await fetch(`/api/sesi/${sessionId}`);
      const data = await res.json();
      if (data.session?.student_sessions) {
        setStudents(data.session.student_sessions);
      }
    } catch (err) {
      console.error('Fetch students error:', err);
    }
  };

  const fetchViolations = async (sessionId) => {
    try {
      const { data, error } = await supabase
        .from('violations')
        .select('*')
        .eq('exam_session_id', sessionId)
        .order('timestamp', { ascending: false })
        .limit(100);

      if (data) setViolations(data);
    } catch (err) {
      console.error('Fetch violations error:', err);
    }
  };

  const addToast = useCallback((type, title, message) => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 5000);
  }, []);

  const handleResetStudent = async (studentSessionId) => {
    try {
      const res = await fetch('/api/siswa/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentSessionId,
          reason: 'Reset dari Live Dashboard',
        }),
      });

      const data = await res.json();
      if (res.ok) {
        addToast('success', 'Berhasil', data.message);
        setShowResetModal(false);
      } else {
        addToast('warning', 'Gagal', data.error);
      }
    } catch (err) {
      addToast('warning', 'Error', 'Gagal mereset siswa.');
    }
  };

  const handleSessionAction = async (action) => {
    if (!activeSession) return;

    try {
      const res = await fetch(`/api/sesi/${activeSession.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: action }),
      });

      const data = await res.json();
      if (res.ok) {
        setActiveSession(data.session);
        addToast('success', 'Berhasil', `Sesi ${action === 'active' ? 'dimulai' : action === 'paused' ? 'dijeda' : 'diakhiri'}.`);
      } else {
        addToast('warning', 'Gagal', data.error);
      }
    } catch (err) {
      addToast('warning', 'Error', 'Gagal mengubah status sesi.');
    }
  };

  // ⏱️ Live session countdown for teacher
  useEffect(() => {
    if (!activeSession || activeSession.status !== 'active') {
      setSessionRemainingSeconds(null);
      return;
    }

    const calcTime = () => {
      const start = new Date(activeSession.start_time || activeSession.created_at).getTime();
      const end = start + (activeSession.duration_minutes || 60) * 60 * 1000;
      const left = Math.max(0, Math.floor((end - Date.now()) / 1000));
      setSessionRemainingSeconds(left);
    };

    calcTime();
    const interval = setInterval(calcTime, 1000);
    return () => clearInterval(interval);
  }, [activeSession?.id, activeSession?.status, activeSession?.start_time, activeSession?.duration_minutes]);

  // Tambah durasi ujian secara cepat (+5 / +10 menit)
  const handleExtendDuration = async (extraMinutes) => {
    if (!activeSession) return;
    const currentDuration = activeSession.duration_minutes || 60;
    const newDuration = currentDuration + extraMinutes;

    try {
      const res = await fetch(`/api/sesi/${activeSession.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ durationMinutes: newDuration }),
      });
      const data = await res.json();
      if (res.ok) {
        setActiveSession(data.session);
        addToast('success', 'Waktu Ditambahkan', `Durasi diperpanjang +${extraMinutes} menit (Total: ${newDuration} menit).`);
      } else {
        addToast('warning', 'Gagal', data.error || 'Gagal memperpanjang waktu.');
      }
    } catch (e) {
      addToast('warning', 'Error', 'Gagal memperpanjang waktu ujian.');
    }
  };

  const formatTimer = (seconds) => {
    if (seconds === null || seconds === undefined) return '--:--';
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    const pad = (n) => String(n).padStart(2, '0');
    if (hrs > 0) return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
    return `${pad(mins)}:${pad(secs)}`;
  };

  const handleGenerateToken = async (type) => {
    if (!activeSession) return;

    try {
      const res = await fetch('/api/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          examSessionId: activeSession.id,
          studentSessionId: selectedStudent?.id || null,
          type,
          expiresInMinutes: 10,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        copyToClipboard(data.token.code);
        addToast('success', 'Token Dibuat', `Kode: ${data.token.code} (sudah disalin)`);
        setShowTokenModal(false);
      } else {
        addToast('warning', 'Gagal', data.error);
      }
    } catch (err) {
      addToast('warning', 'Error', 'Gagal membuat token.');
    }
  };

  // Filter students
  const filteredStudents = students.filter(s => {
    const matchSearch = !searchQuery ||
      s.student_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.student_class.toLowerCase().includes(searchQuery.toLowerCase());
    const matchStatus = filterStatus === 'all' || s.status === filterStatus;
    return matchSearch && matchStatus;
  });

  // Stats
  const stats = {
    total: students.length,
    active: students.filter(s => s.status === 'active').length,
    locked: students.filter(s => s.status === 'locked').length,
    completed: students.filter(s => s.status === 'completed').length,
    disconnected: students.filter(s => s.status === 'disconnected').length,
    totalViolations: violations.length,
  };

  if (loading) {
    return (
      <div className={styles.loadingScreen}>
        <div className="spinner spinner--xl"></div>
        <p>Memuat dashboard...</p>
      </div>
    );
  }

  return (
    <div className={styles.dashboard}>
      {/* Toast Notifications */}
      <div className="toast-container">
        {toasts.map(toast => (
          <div key={toast.id} className={`toast toast--${toast.type}`}>
            <div className="toast__content">
              <div className="toast__title">{toast.title}</div>
              <div className="toast__message">{toast.message}</div>
            </div>
            <button
              className="toast__close flex items-center justify-center"
              onClick={() => setToasts(prev => prev.filter(t => t.id !== toast.id))}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Header */}
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <h1 className={styles.headerTitle}>Live Dashboard</h1>
          {activeSession && (
            <div className={styles.headerSession}>
              <span className={`badge badge--${activeSession.status}`}>
                <span className="badge__dot"></span>
                {activeSession.status === 'active' ? 'Aktif' :
                 activeSession.status === 'paused' ? 'Dijeda' :
                 activeSession.status === 'draft' ? 'Draf' : 'Selesai'}
              </span>
              <span className={styles.headerSessionName}>{activeSession.title}</span>
              <span className={styles.headerExamCode}>
                Kode: <strong>{activeSession.exam_code}</strong>
                <button
                  className={styles.copyBtn}
                  onClick={() => {
                    copyToClipboard(activeSession.exam_code);
                    addToast('info', 'Disalin', 'Kode ujian disalin ke clipboard');
                  }}
                  title="Salin kode"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  className={styles.copyBtn}
                  onClick={() => setShowQRModal(true)}
                  title="Tampilkan QR Code Ujian"
                >
                  <QrCode className="w-3.5 h-3.5" />
                </button>
              </span>
            </div>
          )}
        </div>
        <div className={styles.headerActions}>
          {activeSession?.status === 'active' && sessionRemainingSeconds !== null && (
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl shadow-xs">
              <span className={`text-xs font-bold font-mono inline-flex items-center gap-1 ${
                sessionRemainingSeconds <= 300
                  ? 'text-rose-600 animate-pulse'
                  : sessionRemainingSeconds <= 600
                  ? 'text-amber-600'
                  : 'text-slate-700'
              }`}>
                <Clock className="w-3.5 h-3.5" />
                <span>{formatTimer(sessionRemainingSeconds)}</span>
              </span>
              <div className="flex items-center gap-1 border-l border-slate-200 pl-2">
                <button
                  type="button"
                  onClick={() => handleExtendDuration(5)}
                  className="px-2 py-0.5 rounded text-[11px] font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-sky-600 transition-colors cursor-pointer"
                  title="Tambah 5 Menit"
                >
                  +5m
                </button>
                <button
                  type="button"
                  onClick={() => handleExtendDuration(10)}
                  className="px-2 py-0.5 rounded text-[11px] font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-sky-600 transition-colors cursor-pointer"
                  title="Tambah 10 Menit"
                >
                  +10m
                </button>
              </div>
            </div>
          )}

          {activeSession?.status === 'draft' && (
            <button className="btn btn--accent inline-flex items-center gap-1.5" onClick={() => handleSessionAction('active')}>
              <Play className="w-4 h-4 fill-white" />
              <span>Mulai Ujian</span>
            </button>
          )}
          {activeSession?.status === 'active' && (
            <>
              <button className="btn btn--warning btn--sm inline-flex items-center gap-1" onClick={() => handleSessionAction('paused')}>
                <Pause className="w-3.5 h-3.5" />
                <span>Jeda</span>
              </button>
              <button className="btn btn--danger btn--sm inline-flex items-center gap-1" onClick={() => handleSessionAction('ended')}>
                <Square className="w-3.5 h-3.5" />
                <span>Akhiri</span>
              </button>
            </>
          )}
          {activeSession?.status === 'paused' && (
            <>
              <button className="btn btn--accent btn--sm inline-flex items-center gap-1" onClick={() => handleSessionAction('active')}>
                <Play className="w-3.5 h-3.5 fill-white" />
                <span>Lanjutkan</span>
              </button>
              <button className="btn btn--danger btn--sm inline-flex items-center gap-1" onClick={() => handleSessionAction('ended')}>
                <Square className="w-3.5 h-3.5" />
                <span>Akhiri</span>
              </button>
            </>
          )}
          <button
            className="btn btn--secondary btn--sm inline-flex items-center gap-1.5"
            onClick={() => setShowQRModal(true)}
            title="Tampilkan QR Code Ujian Cepat"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>QR Code</span>
          </button>
          <button className="btn btn--ghost btn--sm inline-flex items-center gap-1.5" onClick={() => setShowTokenModal(true)}>
            <Key className="w-3.5 h-3.5" />
            <span>Token</span>
          </button>
        </div>
      </header>

      {/* Stats Cards */}
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={styles.statValue}>{stats.total}</div>
          <div className={styles.statLabel}>Total Peserta</div>
        </div>
        <div className={`${styles.statCard} ${styles.statActive}`}>
          <div className={styles.statValue}>{stats.active}</div>
          <div className={styles.statLabel}>Sedang Ujian</div>
        </div>
        <div className={`${styles.statCard} ${styles.statLocked}`}>
          <div className={styles.statValue}>{stats.locked}</div>
          <div className={styles.statLabel}>Terkunci</div>
        </div>
        <div className={`${styles.statCard} ${styles.statCompleted}`}>
          <div className={styles.statValue}>{stats.completed}</div>
          <div className={styles.statLabel}>Selesai</div>
        </div>
        <div className={`${styles.statCard} ${styles.statViolations}`}>
          <div className={styles.statValue}>{stats.totalViolations}</div>
          <div className={styles.statLabel}>Pelanggaran</div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className={styles.contentGrid}>
        {/* Student List */}
        <div className={styles.studentPanel}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>Peserta Ujian</h2>
            <div className={styles.panelFilters}>
              <div className="search-input">
                <svg className="search-input__icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <circle cx="9" cy="9" r="6" />
                  <path d="M13.5 13.5L17 17" strokeLinecap="round" />
                </svg>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Cari siswa..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <select
                className="form-select"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                style={{ minWidth: '140px' }}
              >
                <option value="all">Semua Status</option>
                <option value="active">Sedang Ujian</option>
                <option value="locked">Terkunci</option>
                <option value="completed">Selesai</option>
                <option value="joined">Bergabung</option>
                <option value="disconnected">Terputus</option>
              </select>
            </div>
          </div>

          <div className={styles.studentList}>
            {filteredStudents.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state__icon">
                  <Users className="w-12 h-12 text-slate-300 mx-auto mb-2" />
                </div>
                <div className="empty-state__title">Belum ada peserta</div>
                <div className="empty-state__description">
                  Siswa yang bergabung akan muncul di sini secara otomatis.
                </div>
              </div>
            ) : (
              filteredStudents.map(student => (
                <div
                  key={student.id}
                  className={`${styles.studentCard} ${selectedStudent?.id === student.id ? styles.studentCardSelected : ''} ${student.status === 'locked' ? styles.studentCardLocked : ''}`}
                  onClick={() => setSelectedStudent(student)}
                >
                  <div className={styles.studentAvatar}>
                    {student.student_name.charAt(0).toUpperCase()}
                  </div>
                  <div className={styles.studentInfo}>
                    <div className={styles.studentName}>{student.student_name}</div>
                    <div className={styles.studentMeta}>
                      {student.student_class}
                      {student.device_type && (
                        <span className={styles.deviceBadge}>
                          <DeviceIcon type={student.device_type} className="w-3.5 h-3.5 text-slate-500 inline" />
                        </span>
                      )}
                    </div>
                  </div>
                  <div className={styles.studentStatus}>
                    <span className={`badge badge--${student.status}`}>
                      <span className="badge__dot"></span>
                      {STUDENT_STATUS_LABELS[student.status]}
                    </span>
                    {student.violation_count > 0 && (
                      <span className={styles.violationBadge}>
                        <AlertTriangle className="w-3 h-3 text-rose-500 inline mr-1" />
                        {student.violation_count}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Detail Panel */}
        <div className={styles.detailPanel}>
          {selectedStudent ? (
            <>
              <div className={styles.panelHeader}>
                <h2 className={styles.panelTitle}>Detail Siswa</h2>
                <div className={styles.panelActions}>
                  <button
                    className="btn btn--warning btn--sm inline-flex items-center gap-1"
                    onClick={() => setShowResetModal(true)}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                  <button
                    className="btn btn--ghost btn--sm inline-flex items-center gap-1"
                    onClick={() => {
                      setSelectedStudent(selectedStudent);
                      setShowTokenModal(true);
                    }}
                  >
                    <Key className="w-3.5 h-3.5" />
                    <span>Token</span>
                  </button>
                </div>
              </div>

              <div className={styles.detailInfo}>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>Nama</span>
                  <span className={styles.detailValue}>{selectedStudent.student_name}</span>
                </div>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>Kelas</span>
                  <span className={styles.detailValue}>{selectedStudent.student_class}</span>
                </div>
                {selectedStudent.student_nis && (
                  <div className={styles.detailRow}>
                    <span className={styles.detailLabel}>NIS</span>
                    <span className={styles.detailValue}>{selectedStudent.student_nis}</span>
                  </div>
                )}
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>Status</span>
                  <span className={`badge badge--${selectedStudent.status}`}>
                    <span className="badge__dot"></span>
                    {STUDENT_STATUS_LABELS[selectedStudent.status]}
                  </span>
                </div>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>Perangkat</span>
                  <span className={styles.detailValue}>
                    <span className="inline-flex items-center gap-1.5">
                      <DeviceIcon type={selectedStudent.device_type} className="w-4 h-4 text-slate-500" />
                      <span>
                        {selectedStudent.device_type === 'android' ? 'Android' :
                         selectedStudent.device_type === 'ios' ? 'iOS' : 'Web Browser'}
                      </span>
                    </span>
                  </span>
                </div>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>Pelanggaran</span>
                  <span className={`${styles.detailValue} ${selectedStudent.violation_count > 0 ? styles.detailDanger : ''}`}>
                    {selectedStudent.violation_count} kali
                  </span>
                </div>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>Bergabung</span>
                  <span className={styles.detailValue}>{formatRelativeTime(selectedStudent.joined_at)}</span>
                </div>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>Terakhir Terlihat</span>
                  <span className={styles.detailValue}>{formatRelativeTime(selectedStudent.last_seen_at)}</span>
                </div>
              </div>

              {/* Violation Timeline */}
              <div className={styles.violationSection}>
                <h3 className={styles.violationTitle}>Riwayat Pelanggaran</h3>
                <div className={styles.violationTimeline}>
                  {violations
                    .filter(v => v.student_session_id === selectedStudent.id)
                    .map(v => (
                      <div key={v.id} className={styles.violationItem}>
                        <div className={styles.violationIcon}>
                          <ViolationIcon type={v.type} className="w-4 h-4 text-amber-500" />
                        </div>
                        <div className={styles.violationContent}>
                          <span className={styles.violationType}>
                            {VIOLATION_LABELS[v.type] || v.type}
                          </span>
                          <span className={styles.violationTime}>
                            {formatTime(v.timestamp)}
                          </span>
                          {v.description && (
                            <span className={styles.violationDesc}>{v.description}</span>
                          )}
                        </div>
                      </div>
                    ))
                  }
                  {violations.filter(v => v.student_session_id === selectedStudent.id).length === 0 && (
                    <div className={styles.noViolations}>
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        <span>Tidak ada pelanggaran</span>
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="empty-state">
              <div className="empty-state__icon">
                <MousePointerClick className="w-12 h-12 text-slate-300 mx-auto mb-2" />
              </div>
              <div className="empty-state__title">Pilih Siswa</div>
              <div className="empty-state__description">
                Klik pada siswa di daftar untuk melihat detail dan riwayat pelanggaran.
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Token Modal */}
      {showTokenModal && (
        <div className="modal-backdrop" onClick={() => setShowTokenModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal__header">
              <h3 className="modal__title">Buat Token</h3>
              <button className="modal__close" onClick={() => setShowTokenModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="modal__body">
              <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', marginBottom: 'var(--space-4)' }}>
                {selectedStudent
                  ? `Token untuk: ${selectedStudent.student_name}`
                  : 'Token berlaku untuk semua siswa di sesi ini'}
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                <button className="btn btn--primary" onClick={() => handleGenerateToken('unlock')}>
                  <span className="inline-flex items-center justify-center gap-2">
                    <Unlock className="w-4 h-4 text-emerald-300" />
                    <span>{TOKEN_TYPE_LABELS.unlock}</span>
                  </span>
                </button>
                <button className="btn btn--accent" onClick={() => handleGenerateToken('exit')}>
                  <span className="inline-flex items-center justify-center gap-2">
                    <LogOut className="w-4 h-4 text-sky-200" />
                    <span>{TOKEN_TYPE_LABELS.exit}</span>
                  </span>
                </button>
                <button className="btn btn--ghost" onClick={() => handleGenerateToken('copy_paste_allow')}>
                  <span className="inline-flex items-center justify-center gap-2">
                    <ClipboardCopy className="w-4 h-4 text-slate-600" />
                    <span>{TOKEN_TYPE_LABELS.copy_paste_allow}</span>
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reset Modal */}
      {showResetModal && selectedStudent && (
        <div className="modal-backdrop" onClick={() => setShowResetModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal__header">
              <h3 className="modal__title">Reset Sesi Siswa</h3>
              <button className="modal__close" onClick={() => setShowResetModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="modal__body">
              <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', marginBottom: 'var(--space-4)' }}>
                Reset sesi <strong>{selectedStudent.student_name}</strong>?
                Siswa akan dapat melanjutkan ujian. Riwayat pelanggaran tetap tersimpan.
              </p>
            </div>
            <div className="modal__footer">
              <button className="btn btn--ghost" onClick={() => setShowResetModal(false)}>
                Batal
              </button>
              <button className="btn btn--warning inline-flex items-center gap-1.5" onClick={() => handleResetStudent(selectedStudent.id)}>
                <RotateCcw className="w-4 h-4" />
                <span>Reset Sesi</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* QR Code Modal */}
      <QRCodeModal
        isOpen={showQRModal}
        onClose={() => setShowQRModal(false)}
        session={activeSession}
      />
    </div>
  );
}
