'use client';

import { useState, useEffect, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  STUDENT_STATUS_LABELS,
  VIOLATION_LABELS,
  TOKEN_TYPE_LABELS,
} from '@/lib/constants';
import { formatRelativeTime, formatTime, copyToClipboard } from '@/lib/utils';
import { playProctorNoticeChime } from '@/lib/audio';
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
  Lock,
  LogOut,
  ClipboardCopy,
  CheckCircle2,
  MousePointerClick,
  Volume2,
  VolumeX,
  X,
  ArrowUpDown,
  Check,
  PlusCircle,
  Hourglass,
} from 'lucide-react';
import styles from './page.module.css';

// Siswa dianggap terputus bila tidak mengirim heartbeat lebih dari 45 detik (heartbeat ±8–20 detik)
const DISCONNECT_THRESHOLD_MS = 45 * 1000;

function isStudentDisconnected(student, now) {
  if (!student || student.status === 'completed') return false;
  if (student.status === 'disconnected') return true;
  const lastSeen = student.last_seen_at ? new Date(student.last_seen_at).getTime() : 0;
  return now - lastSeen > DISCONNECT_THRESHOLD_MS;
}

// Label status untuk badge: siswa aktif yang tidak lagi mengirim heartbeat ditampilkan "Terputus"
function displayStatus(student, now) {
  if (student.status !== 'locked' && isStudentDisconnected(student, now)) return 'disconnected';
  return student.status;
}

export default function DashboardPage() {
  const [sessions, setSessions] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [students, setStudents] = useState([]);
  const [violations, setViolations] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all'); // 'all' | 'locked' | 'at_risk' | 'active' | 'completed' | 'disconnected'
  const [sortBy, setSortBy] = useState('violations'); // 'violations' | 'locked_first' | 'name' | 'last_seen'
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [bulkLoading, setBulkLoading] = useState(false);
  const [proctorAudioEnabled, setProctorAudioEnabled] = useState(true);
  const [showTokenModal, setShowTokenModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);
  const [sessionRemainingSeconds, setSessionRemainingSeconds] = useState(null);

  // Extra time compensation state
  const [showExtraTimeModal, setShowExtraTimeModal] = useState(false);
  const [extraTimeTargetStudent, setExtraTimeTargetStudent] = useState(null);
  const [extraMinutesInput, setExtraMinutesInput] = useState(10);
  const [extraTimeReason, setExtraTimeReason] = useState('Kompensasi kendala teknis / keterlambatan');
  const [extraTimeLoading, setExtraTimeLoading] = useState(false);

  const supabase = createClient();
  const proctorAudioRef = useRef(proctorAudioEnabled);
  // Ref agar handler realtime selalu membaca daftar siswa terbaru (bukan snapshot saat subscribe)
  const studentsRef = useRef(students);
  const toastIdRef = useRef(0);
  // Waktu sekarang (diperbarui tiap 10 detik) untuk menghitung siswa yang terputus
  const [now, setNow] = useState(() => Date.now());
  const disconnectedIdsRef = useRef(new Set());
  // Ref ke addToast terbaru untuk handler realtime yang dipasang sekali per sesi
  const addToastRef = useRef(() => {});

  useEffect(() => {
    proctorAudioRef.current = proctorAudioEnabled;
  }, [proctorAudioEnabled]);

  useEffect(() => {
    studentsRef.current = students;
  }, [students]);

  const fetchSessions = async () => {
    try {
      const res = await fetch('/api/sesi');
      const data = await res.json();
      if (data.sessions) {
        setSessions(data.sessions);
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

  // Ambil siswa & pelanggaran lewat API agar guru pengawas non-pembuat sesi tetap mendapat data
  const fetchSessionDetail = async (sessionId) => {
    try {
      const res = await fetch(`/api/sesi/${sessionId}`);
      const data = await res.json();
      if (data.session?.student_sessions) {
        setStudents(data.session.student_sessions);
      }
      if (Array.isArray(data.session?.violations)) {
        setViolations(
          [...data.session.violations]
            .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
            .slice(0, 100)
        );
      }
    } catch (err) {
      console.error('Fetch session detail error:', err);
    }
  };

  const addToast = (type, title, message) => {
    // Counter menjamin id unik walau beberapa notifikasi realtime tiba di milidetik yang sama
    toastIdRef.current += 1;
    const id = toastIdRef.current;
    setToasts(prev => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 5000);
  };

  useEffect(() => {
    addToastRef.current = addToast;
  });

  // Perbarui deteksi siswa terputus tiap 10 detik & beri tahu guru saat ada siswa baru terputus
  useEffect(() => {
    const interval = setInterval(() => {
      const t = Date.now();
      const current = new Set(
        studentsRef.current.filter(s => isStudentDisconnected(s, t)).map(s => s.id)
      );
      const newlyDisconnected = studentsRef.current.filter(
        s => current.has(s.id) && !disconnectedIdsRef.current.has(s.id)
      );
      disconnectedIdsRef.current = current;
      setNow(t);

      if (newlyDisconnected.length > 0) {
        const names = newlyDisconnected.slice(0, 3).map(s => s.student_name).join(', ');
        const more = newlyDisconnected.length > 3 ? ` dan ${newlyDisconnected.length - 3} lainnya` : '';
        addToastRef.current('warning', 'Siswa Terputus', `${names}${more} tidak lagi terhubung ke ujian`);
        if (proctorAudioRef.current) {
          playProctorNoticeChime();
        }
      }
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  // Fetch active sessions
  useEffect(() => {
    // Pemuatan data awal dari server (setState utama terjadi setelah await)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchSessions();
  }, []);

  // Set up realtime subscriptions when active session changes
  useEffect(() => {
    if (!activeSession) return;

    // Muat siswa & pelanggaran awal; setState terjadi setelah respons API
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchSessionDetail(activeSession.id);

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
            addToastRef.current('info', 'Siswa Bergabung', `${payload.new.student_name} masuk ujian`);
          } else if (payload.eventType === 'UPDATE') {
            setStudents(prev =>
              prev.map(s => s.id === payload.new.id ? payload.new : s)
            );
            setSelectedStudent(prev => (prev?.id === payload.new.id ? payload.new : prev));
            if (payload.new.status === 'locked') {
              addToastRef.current('violation', 'Siswa Terkunci', `${payload.new.student_name} telah dikunci otomatis`);
              if (proctorAudioRef.current) {
                playProctorNoticeChime();
              }
            }
          } else if (payload.eventType === 'DELETE') {
            setStudents(prev => prev.filter(s => s.id !== payload.old.id));
            setSelectedIds(prev => {
              const next = new Set(prev);
              next.delete(payload.old.id);
              return next;
            });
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
          const student = studentsRef.current.find(s => s.id === payload.new.student_session_id);
          const studentName = student?.student_name || 'Siswa';
          addToastRef.current(
            'violation',
            `Pelanggaran: ${VIOLATION_LABELS[payload.new.type] || payload.new.type}`,
            `${studentName} — ${VIOLATION_LABELS[payload.new.type]}`
          );
          if (proctorAudioRef.current) {
            playProctorNoticeChime();
          }
        }
      )
      .subscribe();

    // Cadangan bila Realtime terganggu: segarkan data siswa (termasuk heartbeat) tiap 30 detik
    const refreshInterval = setInterval(() => {
      fetchSessionDetail(activeSession.id);
    }, 30000);

    return () => {
      clearInterval(refreshInterval);
      supabase.removeChannel(studentChannel);
      supabase.removeChannel(violationChannel);
    };
  }, [activeSession?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Single student reset / unlock
  const handleResetStudent = async (studentSessionId) => {
    try {
      const res = await fetch('/api/siswa/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentSessionId,
          reason: 'Reset dari Live Dashboard',
          action: 'unlock',
        }),
      });

      const data = await res.json();
      if (res.ok) {
        addToast('success', 'Berhasil', data.message);
        setStudents(prev =>
          prev.map(s => (s.id === studentSessionId ? { ...s, status: 'active' } : s))
        );
        setShowResetModal(false);
      } else {
        addToast('warning', 'Gagal', data.error);
      }
    } catch (err) {
      addToast('warning', 'Error', 'Gagal mereset siswa.');
    }
  };

  // Bulk Actions: Unlock, Complete, Lock
  const handleBulkAction = async (action) => {
    if (selectedIds.size === 0) return;
    setBulkLoading(true);

    try {
      const idsArray = Array.from(selectedIds);
      const res = await fetch('/api/siswa/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentSessionIds: idsArray,
          action,
          reason: `Aksi massal (${action}) dari Live Dashboard`,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        addToast('success', 'Aksi Massal Berhasil', data.message);
        const newStatus = action === 'complete' ? 'completed' : action === 'lock' ? 'locked' : 'active';
        setStudents(prev =>
          prev.map(s => (selectedIds.has(s.id) ? { ...s, status: newStatus } : s))
        );
        setSelectedIds(new Set());
      } else {
        addToast('warning', 'Gagal', data.error || 'Gagal memproses aksi massal.');
      }
    } catch (err) {
      console.error('Bulk action error:', err);
      addToast('warning', 'Error', 'Terjadi kesalahan jaringan.');
    } finally {
      setBulkLoading(false);
    }
  };

  // Add individual or bulk extra time
  const handleAddExtraTime = async () => {
    setExtraTimeLoading(true);
    try {
      const isSingle = Boolean(extraTimeTargetStudent);
      const payload = {
        extraMinutes: extraMinutesInput,
        reason: extraTimeReason,
      };

      if (isSingle) {
        payload.studentSessionId = extraTimeTargetStudent.id;
      } else {
        payload.studentSessionIds = Array.from(selectedIds);
      }

      const res = await fetch('/api/siswa/extra-time', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.ok) {
        addToast('success', 'Waktu Ditambahkan', data.message);

        // Update local student list
        if (data.updatedSessions && Array.isArray(data.updatedSessions)) {
          const updatedMap = new Map(data.updatedSessions.map(s => [s.id, s]));
          setStudents(prev =>
            prev.map(s => (updatedMap.has(s.id) ? { ...s, ...updatedMap.get(s.id) } : s))
          );
          if (selectedStudent && updatedMap.has(selectedStudent.id)) {
            setSelectedStudent(prev => ({ ...prev, ...updatedMap.get(selectedStudent.id) }));
          }
        }

        setShowExtraTimeModal(false);
        if (!isSingle) {
          setSelectedIds(new Set());
        }
      } else {
        addToast('warning', 'Gagal', data.error || 'Gagal menambahkan waktu.');
      }
    } catch (err) {
      console.error('Error adding extra time:', err);
      addToast('warning', 'Error', 'Terjadi kesalahan jaringan.');
    } finally {
      setExtraTimeLoading(false);
    }
  };

  // Selection handlers
  const toggleSelectStudent = (id) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllFiltered = () => {
    if (filteredStudents.length > 0 && filteredStudents.every(s => selectedIds.has(s.id))) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredStudents.map(s => s.id)));
    }
  };

  const selectOnlyLocked = () => {
    const lockedIds = students.filter(s => s.status === 'locked').map(s => s.id);
    setSelectedIds(new Set(lockedIds));
    setFilterStatus('locked');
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

  // Live session countdown for teacher
  useEffect(() => {
    // Timer hanya ditampilkan saat sesi aktif, jadi tidak perlu mereset state di sini
    if (!activeSession || activeSession.status !== 'active') return;

    const calcTime = () => {
      const start = new Date(activeSession.start_time || activeSession.created_at).getTime();
      const end = start + (activeSession.duration_minutes || 60) * 60 * 1000;
      const left = Math.max(0, Math.floor((end - Date.now()) / 1000));
      setSessionRemainingSeconds(left);
    };

    calcTime();
    const interval = setInterval(calcTime, 1000);
    return () => clearInterval(interval);
  }, [activeSession?.id, activeSession?.status, activeSession?.start_time, activeSession?.duration_minutes]); // eslint-disable-line react-hooks/exhaustive-deps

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

  // Filter & Sort Students
  const filteredStudents = students
    .filter(s => {
      const matchSearch =
        !searchQuery ||
        s.student_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.student_class.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (s.student_nis && s.student_nis.toLowerCase().includes(searchQuery.toLowerCase()));

      let matchStatus = true;
      if (filterStatus === 'all') matchStatus = true;
      else if (filterStatus === 'at_risk') matchStatus = (s.violation_count || 0) >= 3;
      else if (filterStatus === 'disconnected') matchStatus = isStudentDisconnected(s, now);
      else matchStatus = s.status === filterStatus;

      return matchSearch && matchStatus;
    })
    .sort((a, b) => {
      if (sortBy === 'violations') {
        return (b.violation_count || 0) - (a.violation_count || 0);
      } else if (sortBy === 'locked_first') {
        if (a.status === 'locked' && b.status !== 'locked') return -1;
        if (b.status === 'locked' && a.status !== 'locked') return 1;
        return (b.violation_count || 0) - (a.violation_count || 0);
      } else if (sortBy === 'name') {
        return a.student_name.localeCompare(b.student_name);
      } else if (sortBy === 'last_seen') {
        return new Date(b.last_seen_at || 0) - new Date(a.last_seen_at || 0);
      }
      return 0;
    });

  // Stats
  const stats = {
    total: students.length,
    active: students.filter(s => s.status === 'active').length,
    locked: students.filter(s => s.status === 'locked').length,
    completed: students.filter(s => s.status === 'completed').length,
    disconnected: students.filter(s => isStudentDisconnected(s, now)).length,
    atRisk: students.filter(s => (s.violation_count || 0) >= 3).length,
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
                  title="Tambah 5 Menit ke Semua Siswa"
                >
                  +5m
                </button>
                <button
                  type="button"
                  onClick={() => handleExtendDuration(10)}
                  className="px-2 py-0.5 rounded text-[11px] font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-sky-600 transition-colors cursor-pointer"
                  title="Tambah 10 Menit ke Semua Siswa"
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

          {/* Audio Chime Notification Toggle for Teacher */}
          <button
            type="button"
            className="btn btn--ghost btn--sm inline-flex items-center gap-1.5"
            onClick={() => {
              const nextState = !proctorAudioEnabled;
              setProctorAudioEnabled(nextState);
              if (nextState) playProctorNoticeChime();
              addToast('info', 'Audio Pengawas', nextState ? 'Notifikasi suara aktif' : 'Notifikasi suara dibisukan');
            }}
            title={proctorAudioEnabled ? 'Notifikasi Suara Pengawas Aktif' : 'Notifikasi Suara Pengawas Dibisukan'}
          >
            {proctorAudioEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-slate-400" />
            )}
            <span className="hidden sm:inline">{proctorAudioEnabled ? 'Audio Aktif' : 'Bisu'}</span>
          </button>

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
        <div
          className={`${styles.statCard} cursor-pointer`}
          onClick={() => setFilterStatus('all')}
          title="Klik untuk filter semua peserta"
        >
          <div className={styles.statValue}>{stats.total}</div>
          <div className={styles.statLabel}>Total Peserta</div>
        </div>
        <div
          className={`${styles.statCard} ${styles.statActive} cursor-pointer`}
          onClick={() => setFilterStatus('active')}
          title="Klik untuk filter peserta sedang ujian"
        >
          <div className={styles.statValue}>{stats.active}</div>
          <div className={styles.statLabel}>Sedang Ujian</div>
        </div>
        <div
          className={`${styles.statCard} ${styles.statLocked} cursor-pointer`}
          onClick={() => setFilterStatus('locked')}
          title="Klik untuk filter peserta terkunci"
        >
          <div className={styles.statValue}>{stats.locked}</div>
          <div className={styles.statLabel}>Terkunci</div>
        </div>
        <div
          className={`${styles.statCard} ${styles.statCompleted} cursor-pointer`}
          onClick={() => setFilterStatus('completed')}
          title="Klik untuk filter peserta selesai"
        >
          <div className={styles.statValue}>{stats.completed}</div>
          <div className={styles.statLabel}>Selesai</div>
        </div>
        <div
          className={`${styles.statCard} ${styles.statViolations} cursor-pointer`}
          onClick={() => setFilterStatus('at_risk')}
          title="Klik untuk filter peserta rawan"
        >
          <div className={styles.statValue}>{stats.totalViolations}</div>
          <div className={styles.statLabel}>Pelanggaran</div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className={styles.contentGrid}>
        {/* Student List */}
        <div className={styles.studentPanel}>
          <div className={styles.panelHeader}>
            <div className="flex items-center gap-2">
              <h2 className={styles.panelTitle}>Peserta Ujian</h2>
              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-bold">
                {filteredStudents.length} / {students.length}
              </span>
            </div>

            <div className={styles.panelFilters}>
              {/* Search */}
              <div className="search-input">
                <svg className="search-input__icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <circle cx="9" cy="9" r="6" />
                  <path d="M13.5 13.5L17 17" strokeLinecap="round" />
                </svg>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Cari nama, kelas, NIS..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              {/* Sort By Dropdown */}
              <div className="flex items-center gap-1.5 text-xs text-slate-600">
                <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                <select
                  className="form-select py-1.5 text-xs"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  style={{ minWidth: '150px' }}
                >
                  <option value="violations">Pelanggaran Terbanyak</option>
                  <option value="locked_first">Terkunci Dahulu</option>
                  <option value="name">Nama Siswa (A-Z)</option>
                  <option value="last_seen">Terakhir Aktif</option>
                </select>
              </div>
            </div>
          </div>

          {/* Smart Filter Pills */}
          <div className={styles.smartFilterBar}>
            <button
              type="button"
              onClick={() => setFilterStatus('all')}
              className={`${styles.filterPill} ${filterStatus === 'all' ? styles.filterPillActive : ''}`}
            >
              <span>Semua</span>
              <span className={styles.filterCount}>{stats.total}</span>
            </button>

            <button
              type="button"
              onClick={() => setFilterStatus('locked')}
              className={`${styles.filterPill} ${styles.filterPillLocked} ${filterStatus === 'locked' ? styles.filterPillActive : ''}`}
            >
              <span>Terkunci</span>
              <span className={`${styles.filterCount} ${stats.locked > 0 ? styles.filterCountAlert : ''}`}>
                {stats.locked}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setFilterStatus('at_risk')}
              className={`${styles.filterPill} ${filterStatus === 'at_risk' ? styles.filterPillActive : ''}`}
            >
              <span>⚠️ Rawan (≥3x)</span>
              <span className={styles.filterCount}>{stats.atRisk}</span>
            </button>

            <button
              type="button"
              onClick={() => setFilterStatus('active')}
              className={`${styles.filterPill} ${filterStatus === 'active' ? styles.filterPillActive : ''}`}
            >
              <span>🟢 Sedang Ujian</span>
              <span className={styles.filterCount}>{stats.active}</span>
            </button>

            <button
              type="button"
              onClick={() => setFilterStatus('completed')}
              className={`${styles.filterPill} ${filterStatus === 'completed' ? styles.filterPillActive : ''}`}
            >
              <span>Selesai</span>
              <span className={styles.filterCount}>{stats.completed}</span>
            </button>

            <button
              type="button"
              onClick={() => setFilterStatus('disconnected')}
              className={`${styles.filterPill} ${filterStatus === 'disconnected' ? styles.filterPillActive : ''}`}
            >
              <span>Terputus</span>
              <span className={styles.filterCount}>{stats.disconnected}</span>
            </button>
          </div>

          {/* Bulk Selection Bar */}
          <div className={styles.selectionBar}>
            <div className={styles.selectionLeft}>
              <label className={styles.selectAllLabel}>
                <input
                  type="checkbox"
                  checked={
                    filteredStudents.length > 0 &&
                    filteredStudents.every(s => selectedIds.has(s.id))
                  }
                  onChange={selectAllFiltered}
                  className={styles.checkboxInput}
                />
                <span>Pilih Semua ({filteredStudents.length})</span>
              </label>

              {stats.locked > 0 && (
                <button
                  type="button"
                  onClick={selectOnlyLocked}
                  className={styles.quickSelectBtn}
                  title="Pilih semua siswa yang terkunci secara otomatis"
                >
                  <Lock className="w-3 h-3" />
                  <span>Pilih {stats.locked} Terkunci</span>
                </button>
              )}
            </div>

            {selectedIds.size > 0 && (
              <span style={{ fontWeight: 700, color: 'var(--primary-600)' }}>
                {selectedIds.size} siswa terpilih
              </span>
            )}
          </div>

          {/* Student Cards List */}
          <div className={styles.studentList}>
            {filteredStudents.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state__icon">
                  <Users className="w-12 h-12 text-slate-300 mx-auto mb-2" />
                </div>
                <div className="empty-state__title">Tidak ada peserta cocok</div>
                <div className="empty-state__description">
                  Ubah kata kunci pencarian atau filter status untuk melihat peserta lain.
                </div>
              </div>
            ) : (
              filteredStudents.map(student => {
                const isSelected = selectedIds.has(student.id);
                const isRowActive = selectedStudent?.id === student.id;
                const extraMin = parseInt(student.device_info?.extra_time_minutes, 10) || 0;

                return (
                  <div
                    key={student.id}
                    className={`${styles.studentCard} ${isRowActive ? styles.studentCardSelected : ''} ${student.status === 'locked' ? styles.studentCardLocked : ''} ${isSelected ? 'ring-2 ring-sky-500 bg-sky-50/50' : ''}`}
                    onClick={() => setSelectedStudent(student)}
                  >
                    {/* Checkbox Multi-Select */}
                    <div
                      className="flex items-center justify-center pr-1"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleSelectStudent(student.id);
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {}}
                        className={styles.checkboxInput}
                        aria-label={`Pilih ${student.student_name}`}
                      />
                    </div>

                    <div className={styles.studentAvatar}>
                      {student.student_name.charAt(0).toUpperCase()}
                    </div>

                    <div className={styles.studentInfo}>
                      <div className={styles.studentName}>
                        <span>{student.student_name}</span>
                        {extraMin > 0 && (
                          <span className="ml-2 inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300" title={`Mendapat tambahan waktu +${extraMin} menit`}>
                            +{extraMin}m
                          </span>
                        )}
                      </div>
                      <div className={styles.studentMeta}>
                        <span>{student.student_class}</span>
                        {student.student_nis && <span className="text-slate-400">· NIS: {student.student_nis}</span>}
                        {student.device_type && (
                          <span className={styles.deviceBadge}>
                            <DeviceIcon type={student.device_type} className="w-3.5 h-3.5 text-slate-500 inline" />
                          </span>
                        )}
                      </div>
                    </div>

                    <div className={styles.studentStatus}>
                      <span className={`badge badge--${displayStatus(student, now)}`}>
                        <span className="badge__dot"></span>
                        {STUDENT_STATUS_LABELS[displayStatus(student, now)]}
                      </span>
                      {student.violation_count > 0 && (
                        <span className={styles.violationBadge}>
                          <AlertTriangle className="w-3 h-3 text-rose-500 inline mr-1" />
                          {student.violation_count}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Floating Sticky Bulk Actions Bar */}
          {selectedIds.size > 0 && (
            <div className={styles.bulkActionBar}>
              <div className={styles.bulkActionInfo}>
                <span className={styles.bulkSelectedBadge}>
                  {selectedIds.size} Terpilih
                </span>
                <span className="hidden sm:inline">Aksi Massal:</span>
              </div>

              <div className={styles.bulkActionButtons}>
                <button
                  type="button"
                  disabled={bulkLoading}
                  onClick={() => handleBulkAction('unlock')}
                  className={styles.bulkBtnUnlock}
                  title="Buka kunci semua siswa terpilih"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Buka Kunci ({selectedIds.size})</span>
                </button>

                {/* Bulk Extra Time Button */}
                <button
                  type="button"
                  disabled={bulkLoading}
                  onClick={() => {
                    setExtraTimeTargetStudent(null);
                    setExtraMinutesInput(10);
                    setShowExtraTimeModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white transition-all shadow-sm cursor-pointer"
                  title="Beri tambahan waktu kompensasi untuk siswa terpilih"
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>+ Waktu ({selectedIds.size})</span>
                </button>

                <button
                  type="button"
                  disabled={bulkLoading}
                  onClick={() => handleBulkAction('complete')}
                  className={styles.bulkBtnFinish}
                  title="Tandai selesai untuk siswa terpilih"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Selesaikan ({selectedIds.size})</span>
                </button>

                <button
                  type="button"
                  disabled={bulkLoading}
                  onClick={() => setSelectedIds(new Set())}
                  className={styles.bulkBtnGhost}
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Batal</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Detail Panel */}
        <div className={styles.detailPanel}>
          {selectedStudent ? (
            <>
              <div className={styles.panelHeader}>
                <h2 className={styles.panelTitle}>Detail Siswa</h2>
                <div className={styles.panelActions}>
                  {/* Extra time button for selected student */}
                  <button
                    className="btn btn--secondary btn--sm inline-flex items-center gap-1"
                    onClick={() => {
                      setExtraTimeTargetStudent(selectedStudent);
                      setExtraMinutesInput(10);
                      setShowExtraTimeModal(true);
                    }}
                    title="Beri tambahan waktu kompensasi khusus siswa ini"
                  >
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                    <span>+ Waktu</span>
                  </button>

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
                  <span className={`badge badge--${displayStatus(selectedStudent, now)}`}>
                    <span className="badge__dot"></span>
                    {STUDENT_STATUS_LABELS[displayStatus(selectedStudent, now)]}
                  </span>
                </div>

                {/* Kompensasi Waktu Row */}
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>Kompensasi Waktu</span>
                  <span className={styles.detailValue}>
                    {parseInt(selectedStudent.device_info?.extra_time_minutes, 10) > 0 ? (
                      <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-emerald-600" />
                        <span>+{selectedStudent.device_info.extra_time_minutes} Menit</span>
                      </span>
                    ) : (
                      <span className="text-slate-400">0 Menit</span>
                    )}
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

      {/* Modal: Tambah Kompensasi Waktu (Individual / Kelompok) */}
      {showExtraTimeModal && (
        <div className="modal-backdrop" onClick={() => setShowExtraTimeModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <div className="modal__header">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-amber-600" />
                <h3 className="modal__title">Kompensasi Waktu Ujian</h3>
              </div>
              <button className="modal__close" onClick={() => setShowExtraTimeModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="modal__body space-y-4">
              <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
                {extraTimeTargetStudent ? (
                  <>Berikan tambahan waktu khusus untuk <strong>{extraTimeTargetStudent.student_name}</strong> ({extraTimeTargetStudent.student_class}):</>
                ) : (
                  <>Berikan tambahan waktu untuk <strong>{selectedIds.size} siswa terpilih</strong> sekaligus:</>
                )}
              </p>

              {/* Quick Preset Buttons */}
              <div className="space-y-1.5">
                <label className="form-label" style={{ fontSize: 'var(--text-xs)' }}>Pilih Tambahan Durasi:</label>
                <div className="grid grid-cols-4 gap-2">
                  {[5, 10, 15, 20].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setExtraMinutesInput(mins)}
                      className={`py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        extraMinutesInput === mins
                          ? 'bg-amber-500 text-white border-amber-600 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      +{mins} Menit
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom Minutes Input */}
              <div className="form-group">
                <label className="form-label" style={{ fontSize: 'var(--text-xs)' }}>Durasi Kustom (Menit):</label>
                <input
                  type="number"
                  min="1"
                  max="120"
                  value={extraMinutesInput}
                  onChange={(e) => setExtraMinutesInput(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className="form-input text-sm font-bold"
                />
              </div>

              {/* Reason Input */}
              <div className="form-group">
                <label className="form-label" style={{ fontSize: 'var(--text-xs)' }}>Alasan Kompensasi (Audit Log):</label>
                <input
                  type="text"
                  value={extraTimeReason}
                  onChange={(e) => setExtraTimeReason(e.target.value)}
                  className="form-input text-xs"
                  placeholder="Misal: Kendala Wi-Fi / Terlambat izin"
                />
              </div>
            </div>
            <div className="modal__footer">
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setShowExtraTimeModal(false)}
                disabled={extraTimeLoading}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn btn--primary btn--sm inline-flex items-center gap-1.5"
                onClick={handleAddExtraTime}
                disabled={extraTimeLoading}
              >
                {extraTimeLoading ? (
                  <>
                    <span className="spinner spinner--sm"></span>
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Tambahkan +{extraMinutesInput} Menit</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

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
