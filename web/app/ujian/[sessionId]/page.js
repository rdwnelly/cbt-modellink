'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { VIOLATION_LABELS } from '@/lib/constants';
import {
  AlertCircle,
  AlertTriangle,
  Lock,
  CheckCircle2,
  Clock,
  WifiOff,
  Maximize2,
  KeyRound,
  ShieldCheck,
  PlayCircle,
  Info,
} from 'lucide-react';
import {
  initAudio,
  playViolationBeep,
  playLockedAlarm,
  playUnlockSuccessSound,
  playTimeWarningSound,
  playTimeExpiredSound,
} from '@/lib/audio';
import { getOrCreateDeviceId } from '@/lib/utils';
import { buildPrefilledFormUrl } from '@/lib/googleForm';
import { useExamGuard, canFullscreen, isInFullscreen } from './useExamGuard';
import SecureExamForm from './SecureExamForm';
import styles from './page.module.css';

// Kejadian yang berkaitan (pindah aplikasi → keluar layar penuh → ubah ukuran) yang terjadi
// berdekatan dihitung SATU pelanggaran, bukan dua-tiga sekaligus.
const FOCUS_FAMILY = new Set(['tab_switch', 'app_switch', 'exit_fullscreen', 'window_resize', 'split_screen']);
const FOCUS_INCIDENT_WINDOW_MS = 5000;
const OTHER_COOLDOWN_MS = 2500;

// Interval pengosongan clipboard selama ujian (ms)
const CLIPBOARD_WIPE_INTERVAL = 2000;

// Baca data JSON dari localStorage dengan aman (tidak tersedia saat render di server)
function readStoredJson(key) {
  if (typeof window === 'undefined') return null;
  try {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
}

export default function UjianPage() {
  const params = useParams();
  const sessionId = params.sessionId;

  // Data sesi dari cache lokal untuk render cepat; data resmi tetap diambil dari server
  const [sessionData, setSessionData] = useState(() => readStoredJson(`exam_session_${sessionId}`));
  // Salin-tempel diizinkan oleh kebijakan sesi atau izin individual via token guru (FR-16)
  const copyPasteAllowed = Boolean(sessionData?.copyPasteAllowed || sessionData?.securityPolicy?.allow_copy_paste);
  const [status, setStatus] = useState('loading'); // loading, active, locked, completed, error, moved
  // ID perangkat untuk mendeteksi sesi yang dilanjutkan di perangkat lain
  const [deviceId] = useState(() => getOrCreateDeviceId());
  const [isFullscreen, setIsFullscreen] = useState(false);
  // Siswa sudah menekan "Mulai Ujian" (soal baru tampil & pengawasan aktif setelah ini)
  const [started, setStarted] = useState(false);
  // Mode Soal Aman: null = sedang dimuat, { mode: 'secure' | 'iframe', ... }
  const [secureData, setSecureData] = useState(null);
  const secureFormRef = useRef(null);
  // Pemberitahuan: { kind: 'severe' | 'minor' | 'info', type, message, description }
  const [warning, setWarning] = useState(null);
  const [violationCount, setViolationCount] = useState(0);
  const [maxViolations, setMaxViolations] = useState(
    () => readStoredJson(`exam_session_${sessionId}`)?.securityPolicy?.max_violations || 5
  );
  // Antrean pelanggaran offline dipulihkan dari localStorage (misal halaman dimuat ulang saat offline)
  const [offlineQueue, setOfflineQueue] = useState(() => {
    const stored = readStoredJson(`offline_violations_${sessionId}`);
    return Array.isArray(stored) ? stored : [];
  });
  const [isOnline, setIsOnline] = useState(true);
  const [unlockToken, setUnlockToken] = useState('');
  const [submittingToken, setSubmittingToken] = useState(false);
  const [tokenError, setTokenError] = useState('');
  const [tokenSuccess, setTokenSuccess] = useState('');
  const [showTokenPanel, setShowTokenPanel] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(null);
  const hasWarned5MinRef = useRef(false);
  // Waktu laporan terakhir per kelompok pelanggaran (untuk penggabungan insiden)
  const lastReportRef = useRef({});

  const iframeRef = useRef(null);
  const containerRef = useRef(null);
  const warningTimeoutRef = useRef(null);
  const hasExpiredRef = useRef(false);
  const isSyncingRef = useRef(false);
  const extraTimeRef = useRef(null);

  // Ref ke fungsi terbaru agar event listener yang dipasang sekali tidak memakai closure usang
  const reportViolationRef = useRef(() => {});
  const syncOfflineQueueRef = useRef(() => {});
  const handleTimeExpiredRef = useRef(() => {});
  const showWarningRef = useRef(() => {});

  // Kosongkan clipboard selama ujian.
  // Google Form berada di iframe beda domain sehingga event copy/paste di dalamnya tidak bisa dicegat.
  // Dengan mengosongkan clipboard setiap kali siswa kembali ke tab ujian (dan berkala), teks yang disalin
  // dari luar (contekan / hasil pencarian) sudah terhapus sebelum sempat ditempel ke jawaban.
  useEffect(() => {
    if (status !== 'active' || !started || copyPasteAllowed) return;

    const wipeClipboard = () => {
      if (document.visibilityState !== 'visible' || !navigator.clipboard?.writeText) return;
      // Browser bisa menolak bila dokumen tidak fokus atau tanpa interaksi pengguna; abaikan dan coba lagi nanti
      navigator.clipboard.writeText('').catch(() => {});
    };

    wipeClipboard();
    const interval = setInterval(wipeClipboard, CLIPBOARD_WIPE_INTERVAL);
    document.addEventListener('visibilitychange', wipeClipboard);
    window.addEventListener('focus', wipeClipboard);
    // pointerdown/keydown memberi "user activation" sehingga penulisan clipboard diizinkan di Safari/Firefox
    document.addEventListener('pointerdown', wipeClipboard, true);
    document.addEventListener('keydown', wipeClipboard, true);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', wipeClipboard);
      window.removeEventListener('focus', wipeClipboard);
      document.removeEventListener('pointerdown', wipeClipboard, true);
      document.removeEventListener('keydown', wipeClipboard, true);
    };
  }, [status, started, copyPasteAllowed]);

  // Mode Soal Aman: muat soal sekali saat sesi aktif. Bila form tidak didukung / gagal dimuat,
  // kembali ke iframe Google Form biasa.
  const secureEnabled = sessionData?.securityPolicy?.secure_form !== false;
  const needSecureLoad = status === 'active' && secureData === null;
  useEffect(() => {
    if (!needSecureLoad) return undefined;
    let cancelled = false;
    const done = (value) => {
      if (!cancelled) setSecureData(value);
    };
    if (!secureEnabled) {
      done({ mode: 'iframe', reason: 'Mode Soal Aman dimatikan guru.' });
      return undefined;
    }
    fetch(`/api/ujian/${sessionId}/soal?deviceId=${encodeURIComponent(deviceId)}`)
      .then((res) => (res.ok ? res.json() : { mode: 'iframe', reason: `HTTP ${res.status}` }))
      .then((data) => done(data?.mode === 'secure' && data.form ? data : { mode: 'iframe', reason: data?.reason || '' }))
      .catch(() => done({ mode: 'iframe', reason: 'Gagal memuat soal aman.' }));
    return () => {
      cancelled = true;
    };
  }, [needSecureLoad, secureEnabled, sessionId, deviceId]);

  // Status koneksi (antrean pelanggaran offline dikirim ulang saat kembali online)
  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  // Listen for real-time status changes (locked by teacher, reset, etc.)
  useEffect(() => {
    if (!sessionId || status === 'loading' || status === 'moved') return;

    const supabase = createClient();
    const channel = supabase
      .channel('session-status')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'student_sessions',
          filter: `id=eq.${sessionId}`,
        },
        (payload) => {
          if (payload.new.status === 'locked') {
            setStatus('locked');
          } else if (payload.new.status === 'active' && status === 'locked') {
            // Reset by teacher
            setStatus('active');
            setWarning(null);
          }
          setViolationCount(payload.new.violation_count);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [sessionId, status]);

  const fetchSessionData = async () => {
    try {
      // 1. Data cache lokal sudah dipakai sebagai state awal untuk render cepat
      const localData = readStoredJson(`exam_session_${sessionId}`);

      // 2. Selalu fetch dari API server untuk data resmi terkini
      const res = await fetch(`/api/ujian/${sessionId}?deviceId=${encodeURIComponent(deviceId)}`);
      const data = await res.json();

      if (res.ok && data.deviceMismatch) {
        setStatus('moved');
        return;
      }

      if (!res.ok) {
        if (!localData) {
          setStatus('error');
        }
        return;
      }

      setSessionData(data);
      extraTimeRef.current = Number(data.extraTimeMinutes || 0);
      if (data.securityPolicy?.max_violations) {
        setMaxViolations(data.securityPolicy.max_violations);
      }
      setViolationCount(data.violationCount || 0);

      // Sinkronkan timer ujian dari data server
      if (data.durationMinutes) {
        const start = new Date(data.startTime || data.joinedAt || Date.now()).getTime();
        const end = start + data.durationMinutes * 60 * 1000;
        const serverNow = data.serverTime ? new Date(data.serverTime).getTime() : Date.now();
        const left = Math.max(0, Math.floor((end - serverNow) / 1000));
        setRemainingSeconds(left);

        if (left <= 0 && data.status !== 'completed') {
          handleTimeExpiredRef.current();
          return;
        }
      }

      // Sinkronkan status
      if (data.status === 'locked') {
        setStatus('locked');
      } else if (data.status === 'completed') {
        setStatus('completed');
      } else {
        setStatus('active');
      }

      // Simpan data terbaru ke localStorage
      try {
        localStorage.setItem(`exam_session_${sessionId}`, JSON.stringify(data));
      } catch (e) {
        // Ignore quota error
      }
    } catch (err) {
      console.error('Fetch session error:', err);
      // Jika ada data local, tetap izinkan lanjut
      if (readStoredJson(`exam_session_${sessionId}`)) {
        setStatus('active');
      } else {
        setStatus('error');
      }
    }
  };

  // Heartbeat & status sync interval (fallback jika realtime socket bermasalah di jaringan sekolah)
  useEffect(() => {
    if (!sessionId || ['loading', 'error', 'completed', 'moved'].includes(status)) return;

    const intervalId = setInterval(async () => {
      try {
        const res = await fetch(`/api/ujian/${sessionId}?deviceId=${encodeURIComponent(deviceId)}`);
        if (!res.ok) return;
        const data = await res.json();

        // Siswa masuk lagi dari perangkat lain → hentikan ujian di perangkat ini
        if (data.deviceMismatch) {
          setStatus('moved');
          return;
        }

        if (data.status === 'locked' && status !== 'locked') {
          setStatus('locked');
        } else if (data.status === 'active' && status === 'locked') {
          // Status di-reset atau dibuka kembali oleh guru
          setStatus('active');
          setWarning(null);
        } else if (data.status === 'completed' && status !== 'completed') {
          setStatus('completed');
        }

        if (typeof data.violationCount === 'number') {
          setViolationCount(data.violationCount);
        }

        // Sinkronisasi timer cadangan dari polling & kompensasi waktu individual
        if (data.durationMinutes && data.startTime) {
          const start = new Date(data.startTime).getTime();
          const end = start + data.durationMinutes * 60 * 1000;
          const serverNow = data.serverTime ? new Date(data.serverTime).getTime() : Date.now();
          const left = Math.max(0, Math.floor((end - serverNow) / 1000));

          // Deteksi apakah baru saja diberi tambahan waktu kompensasi
          const currentExtra = Number(data.extraTimeMinutes || 0);
          if (extraTimeRef.current !== null && currentExtra > extraTimeRef.current) {
            const diff = currentExtra - extraTimeRef.current;
            showWarningRef.current('other', `Guru telah memberikan tambahan waktu kompensasi +${diff} menit!`);
          }
          extraTimeRef.current = currentExtra;
          setSessionData(prev => ({ ...prev, ...data }));

          setRemainingSeconds(left);
          if (left <= 0 && status !== 'completed') {
            handleTimeExpiredRef.current();
          }
        }
      } catch (err) {
        // Fallback polling error silently ignored
      }
    }, 8000);

    return () => clearInterval(intervalId);
  }, [sessionId, status, deviceId]);

  // ⏱️ Live Countdown Timer (1 detik)
  useEffect(() => {
    if (status !== 'active' || remainingSeconds === null) return;

    if (remainingSeconds <= 0) {
      handleTimeExpiredRef.current();
      return;
    }

    const timerInterval = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev === null) return null;
        const next = prev - 1;

        // Peringatan sisa 5 menit (300 detik)
        if (next === 300 && !hasWarned5MinRef.current) {
          hasWarned5MinRef.current = true;
          playTimeWarningSound();
          showWarningRef.current('other', 'Perhatian: Waktu ujian tersisa 5 menit lagi!');
        }

        // Waktu habis -> Auto-lock / selesaikan ujian
        if (next <= 0) {
          clearInterval(timerInterval);
          handleTimeExpiredRef.current();
          return 0;
        }

        return next;
      });
    }, 1000);

    return () => clearInterval(timerInterval);
  }, [status, remainingSeconds]);

  const handleTimeExpired = async () => {
    // Cegah pemanggilan ganda (timer, polling, dan fetch awal bisa memicu bersamaan)
    if (hasExpiredRef.current) return;
    hasExpiredRef.current = true;
    playTimeExpiredSound();
    // Mode Soal Aman: kirim otomatis jawaban yang sudah diisi sebelum sesi ditutup
    if (secureFormRef.current) {
      try {
        await secureFormRef.current.submit({ auto: true });
      } catch {
        // tetap lanjut menutup sesi
      }
    }
    setStatus('completed');
    try {
      await fetch(`/api/ujian/${sessionId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'time_expired' }),
      });
    } catch (e) {
      console.warn('Gagal melaporkan waktu habis:', e);
    }
  };

  const formatTimer = (seconds) => {
    if (seconds === null || seconds === undefined) return '--:--';
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    const pad = (n) => String(n).padStart(2, '0');
    if (hrs > 0) {
      return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
    }
    return `${pad(mins)}:${pad(secs)}`;
  };

  // Efek suara sirine jika status berubah menjadi locked
  useEffect(() => {
    if (status === 'locked') {
      playLockedAlarm();
    }
  }, [status]);


  const reportViolation = useCallback(async (type, description, { severe = false, beacon = false } = {}) => {
    // Gabungkan kejadian beruntun: satu insiden = satu pelanggaran
    const now = Date.now();
    const family = FOCUS_FAMILY.has(type) ? 'focus' : type;
    const windowMs = family === 'focus' ? FOCUS_INCIDENT_WINDOW_MS : OTHER_COOLDOWN_MS;
    if (now - (lastReportRef.current[family] || 0) < windowMs) {
      return;
    }
    lastReportRef.current[family] = now;

    // Hitungan lokal langsung naik (server tetap sumber kebenaran, lihat respons di bawah)
    const autoLock = sessionData?.securityPolicy?.auto_lock_on_limit ?? true;
    setViolationCount(prev => {
      const newCount = prev + 1;
      if (autoLock && newCount >= maxViolations) {
        setStatus('locked');
      }
      return newCount;
    });

    showWarningRef.current(type, null, { severe, description });

    const violationData = {
      studentSessionId: sessionId,
      examSessionId: sessionData?.examSessionId || '',
      type,
      description,
      deviceType: 'web',
      deviceId,
    };

    // Halaman sedang ditutup: kirim lewat beacon agar tetap sampai ke server
    if (beacon && typeof navigator !== 'undefined' && navigator.sendBeacon) {
      const sent = navigator.sendBeacon(
        '/api/pelanggaran',
        new Blob([JSON.stringify(violationData)], { type: 'application/json' })
      );
      if (sent) return;
    }

    if (!isOnline) {
      setOfflineQueue(prev => [...prev, { ...violationData, timestamp: new Date().toISOString() }]);
      return;
    }

    try {
      const res = await fetch('/api/pelanggaran', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(violationData),
      });
      if (!res.ok) throw new Error('gagal');
      const data = await res.json();
      if (typeof data.violationCount === 'number') setViolationCount(data.violationCount);
      if (typeof data.maxViolations === 'number') setMaxViolations(data.maxViolations);
      if (data.locked) setStatus('locked');
      if (data.deviceMismatch) setStatus('moved');
    } catch (err) {
      // Simpan untuk dikirim ulang
      setOfflineQueue(prev => [...prev, { ...violationData, timestamp: new Date().toISOString() }]);
    }
  }, [sessionId, sessionData, isOnline, maxViolations, deviceId]);

  const syncOfflineQueue = async () => {
    const queued = offlineQueue;
    if (queued.length === 0 || isSyncingRef.current) return;
    isSyncingRef.current = true;

    try {
      const res = await fetch('/api/pelanggaran', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ violations: queued }),
      });

      if (res.ok) {
        // Hapus hanya item yang sudah terkirim; pelanggaran baru selama sinkronisasi tetap diantre
        setOfflineQueue(prev => prev.slice(queued.length));
      }
    } catch (err) {
      // Will retry later
    } finally {
      isSyncingRef.current = false;
    }
  };

  // Pelanggaran berat → kartu peringatan yang harus dikonfirmasi siswa (sekaligus memasang
  // ulang layar penuh). Pelanggaran ringan & informasi → pemberitahuan singkat di atas.
  const showWarning = (type, customMessage, { severe = false, description = '' } = {}) => {
    const isInfo = Boolean(customMessage);
    if (!isInfo) playViolationBeep();

    clearTimeout(warningTimeoutRef.current);
    const kind = isInfo ? 'info' : severe ? 'severe' : 'minor';
    setWarning({
      kind,
      type,
      message: customMessage || VIOLATION_LABELS[type] || type,
      description,
    });
    if (kind !== 'severe') {
      warningTimeoutRef.current = setTimeout(() => setWarning(null), isInfo ? 4500 : 3500);
    }
  };

  const requestFullscreen = async () => {
    const el = containerRef.current;
    if (!el || !canFullscreen() || isInFullscreen()) return;
    try {
      if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      setIsFullscreen(true);
    } catch (err) {
      console.warn('Fullscreen ditolak:', err);
    }
  };

  // Tombol "Mulai Ujian": aktifkan suara (butuh interaksi), layar penuh, lalu tampilkan soal
  const handleStart = async () => {
    initAudio();
    await requestFullscreen();
    setStarted(true);
  };

  // Siswa menutup kartu peringatan → kembali ke layar penuh & bersihkan clipboard
  const handleAcknowledge = async () => {
    setWarning(null);
    if (!copyPasteAllowed) navigator.clipboard?.writeText?.('').catch(() => {});
    await requestFullscreen();
  };

  // Token unlock handler
  const handleUnlockWithToken = async (e) => {
    e.preventDefault();
    if (!unlockToken.trim()) return;
    setSubmittingToken(true);
    setTokenError('');
    setTokenSuccess('');

    try {
      const res = await fetch('/api/token/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: unlockToken.trim(),
          studentSessionId: sessionId,
          examSessionId: sessionData?.examSessionId,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setTokenError(data.error || 'Token tidak valid.');
      } else {
        // 🎵 Bunyikan nada harmonis berhasil
        playUnlockSuccessSound();

        if (data.tokenType === 'copy_paste_allow') {
          // Izin salin-tempel tidak mengubah status (siswa terkunci tetap terkunci)
          setSessionData(prev => ({ ...prev, copyPasteAllowed: true }));
          setTokenSuccess('Izin salin-tempel aktif sampai ujian selesai.');
          setTimeout(() => {
            setUnlockToken('');
            setTokenSuccess('');
            setShowTokenPanel(false);
          }, 1500);
          return;
        }

        setTokenSuccess(data.tokenType === 'exit' ? 'Izin keluar diterima. Mengakhiri ujian...' : 'Kunci berhasil dibuka! Melanjutkan ujian...');
        setTimeout(() => {
          setStatus(data.tokenType === 'exit' ? 'completed' : 'active');
          setViolationCount(0);
          setUnlockToken('');
          setTokenSuccess('');
          setShowTokenPanel(false);
        }, 1000);
      }
    } catch (err) {
      setTokenError('Gagal memvalidasi token.');
    } finally {
      setSubmittingToken(false);
    }
  };

  // Selalu arahkan ref ke versi fungsi terbaru setelah setiap render
  useEffect(() => {
    reportViolationRef.current = reportViolation;
    syncOfflineQueueRef.current = syncOfflineQueue;
    handleTimeExpiredRef.current = handleTimeExpired;
    showWarningRef.current = showWarning;
  });

  // Pengawas anti-curang: aktif hanya selama ujian berjalan & setelah "Mulai Ujian"
  useExamGuard({
    active: status === 'active' && started,
    copyPasteAllowed,
    iframeRef,
    onViolation: (type, description, extra) => reportViolationRef.current(type, description, extra),
    onInfo: (message) => showWarningRef.current('other', message),
    onFullscreenChange: setIsFullscreen,
  });

  // Fetch session data
  useEffect(() => {
    hasExpiredRef.current = false;
    // Seluruh setState di fetchSessionData terjadi setelah await (bukan sinkron di dalam effect)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchSessionData();
  }, [sessionId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Simpan antrean offline ke localStorage & sinkronkan begitu kembali online
  useEffect(() => {
    try {
      if (offlineQueue.length > 0) {
        localStorage.setItem(`offline_violations_${sessionId}`, JSON.stringify(offlineQueue));
      } else {
        localStorage.removeItem(`offline_violations_${sessionId}`);
      }
    } catch (e) {
      // Abaikan error kuota
    }

    if (offlineQueue.length > 0 && isOnline) {
      syncOfflineQueueRef.current();
    }
  }, [offlineQueue, isOnline, sessionId]);

  // Determine Google Form URL
  // URL Google Form: mode embedded + pra-isi identitas siswa (bila guru mengatur tautan pra-isi)
  const getFormUrl = () => buildPrefilledFormUrl(sessionData?.googleFormUrl, sessionData?.securityPolicy?.form_prefill, {
    name: sessionData?.studentName,
    class: sessionData?.studentClass,
    nis: sessionData?.studentNis,
    session: sessionId,
  });

  if (status === 'loading') {
    return (
      <div className={styles.loadingScreen}>
        <div className="spinner spinner--xl"></div>
        <p className={styles.loadingText}>Mempersiapkan ujian...</p>
      </div>
    );
  }

  if (status === 'moved') {
    return (
      <div className={styles.errorScreen}>
        <div className={styles.errorIcon}>
          <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto" />
        </div>
        <h2>Sesi Dipindahkan ke Perangkat Lain</h2>
        <p>
          Akun ujian Anda baru saja dibuka di perangkat lain, sehingga ujian di perangkat ini dihentikan.
          Kejadian ini tercatat di dashboard guru pengawas.
        </p>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className={styles.errorScreen}>
        <div className={styles.errorIcon}>
          <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
        </div>
        <h2>Sesi Tidak Ditemukan</h2>
        <p>Sesi ujian tidak valid atau sudah berakhir.</p>
        <a href="/masuk-ujian" className="btn btn--primary">
          Kembali ke Halaman Masuk
        </a>
      </div>
    );
  }

  if (status === 'locked') {
    return (
      <div className={styles.lockedScreen}>
        <div className={styles.statusCard}>
          <div className={`${styles.statusIcon} ${styles.statusIconDanger}`}>
            <Lock className="w-7 h-7" />
          </div>
          <h2 className={styles.statusTitle}>Sesi Anda terkunci</h2>
          <p className={styles.statusText}>
            Anda mencapai batas pelanggaran (<strong>{violationCount}/{maxViolations}</strong>).
            Angkat tangan dan minta <strong>token buka kunci</strong> kepada guru pengawas,
            atau tunggu guru membuka kunci dari dashboard.
          </p>

          <form onSubmit={handleUnlockWithToken} className={styles.unlockForm}>
            <label htmlFor="unlock-token" className="form-label">Token dari guru</label>
            <div className={styles.unlockRow}>
              <input
                id="unlock-token"
                type="text"
                placeholder="8 karakter"
                value={unlockToken}
                onChange={(e) => setUnlockToken(e.target.value.toUpperCase())}
                maxLength={8}
                autoComplete="off"
                className={`form-input ${styles.tokenInput}`}
              />
              <button type="submit" className="btn btn--primary" disabled={submittingToken || !unlockToken.trim()}>
                {submittingToken ? <span className="spinner spinner--sm"></span> : 'Buka Kunci'}
              </button>
            </div>
            {tokenError && (
              <p className={styles.formFeedbackError} role="alert">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{tokenError}</span>
              </p>
            )}
            {tokenSuccess && (
              <p className={styles.formFeedbackSuccess} role="status">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{tokenSuccess}</span>
              </p>
            )}
          </form>

          <div className={styles.waitingNote}>
            <span className="spinner spinner--sm"></span>
            <span>Halaman akan terbuka otomatis bila guru membuka kunci.</span>
          </div>
        </div>
      </div>
    );
  }

  if (status === 'completed') {
    return (
      <div className={styles.completedScreen}>
        <div className={styles.statusCard}>
          <div className={`${styles.statusIcon} ${styles.statusIconSuccess}`}>
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <h2 className={styles.statusTitle}>Ujian selesai</h2>
          <p className={styles.statusText}>
            Waktu ujian telah berakhir atau jawaban Anda sudah tersimpan. Anda boleh menutup halaman ini.
          </p>

          <dl className={styles.summaryList}>
            <div><dt>Peserta</dt><dd>{sessionData?.studentName || '-'}</dd></div>
            <div><dt>Kelas</dt><dd>{sessionData?.studentClass || '-'}</dd></div>
            <div><dt>Ujian</dt><dd>{sessionData?.examTitle || '-'}</dd></div>
            <div>
              <dt>Catatan pelanggaran</dt>
              <dd className={violationCount > 0 ? styles.summaryDanger : styles.summarySuccess}>
                {violationCount === 0 ? 'Tidak ada' : `${violationCount} kali`}
              </dd>
            </div>
          </dl>

          <a href="/masuk-ujian" className="btn btn--primary btn--block">
            Kembali ke halaman masuk
          </a>
        </div>
      </div>
    );
  }

  const examTitle = sessionData?.examTitle || 'Ujian CBT E School';
  const remainingChances = Math.max(0, maxViolations - violationCount);
  const fullscreenSupported = canFullscreen();

  return (
    <div ref={containerRef} className={styles.examContainer}>
      {/* ---------- Pemberitahuan singkat (pelanggaran ringan / informasi) ---------- */}
      {warning && warning.kind !== 'severe' && (
        <div className={styles.warningOverlay} role="alert">
          <div className={`${styles.warningContent} ${warning.kind === 'info' ? styles.warningInfo : ''}`}>
            {warning.kind === 'info' ? <Info className="w-5 h-5 shrink-0" /> : <AlertTriangle className="w-5 h-5 shrink-0" />}
            <span className={styles.warningText}>
              {warning.kind === 'info' ? warning.message : `Pelanggaran: ${warning.message}`}
            </span>
            {warning.kind !== 'info' && (
              <span className={styles.warningCount}>{violationCount}/{maxViolations}</span>
            )}
          </div>
        </div>
      )}

      {/* ---------- Kartu peringatan pelanggaran berat (wajib dikonfirmasi) ---------- */}
      {warning?.kind === 'severe' && (
        <div className={styles.modalLayer} role="alertdialog" aria-modal="true" aria-labelledby="violation-title">
          <div className={`${styles.modalCard} ${styles.modalDanger}`}>
            <div className={styles.modalIcon}>
              <AlertTriangle className="w-8 h-8" />
            </div>
            <h2 id="violation-title" className={styles.modalTitle}>Pelanggaran tercatat</h2>
            <p className={styles.modalLead}>{warning.message}</p>
            {warning.description && <p className={styles.modalDesc}>{warning.description}</p>}

            <div className={styles.strikeRow} aria-label={`Pelanggaran ${violationCount} dari ${maxViolations}`}>
              {Array.from({ length: maxViolations }, (_, i) => (
                <span key={i} className={`${styles.strike} ${i < violationCount ? styles.strikeOn : ''}`} />
              ))}
            </div>
            <p className={styles.modalCount}>
              Pelanggaran <strong>{violationCount}</strong> dari {maxViolations}
              {remainingChances > 0 ? (
                <> · sisa <strong>{remainingChances}</strong> kesempatan sebelum terkunci</>
              ) : (
                <> · sesi akan dikunci</>
              )}
            </p>
            <p className={styles.modalNote}>Kejadian ini terlihat di dashboard guru pengawas.</p>

            <button type="button" className={`btn btn--danger btn--block ${styles.modalBtn}`} onClick={handleAcknowledge}>
              {fullscreenSupported ? 'Saya mengerti, kembali ke ujian' : 'Saya mengerti'}
            </button>
          </div>
        </div>
      )}

      {/* ---------- Layar pembuka: aturan + mulai (soal tersembunyi sampai dimulai) ---------- */}
      {!started && (
        <div className={styles.modalLayer} role="dialog" aria-modal="true" aria-labelledby="start-title">
          <div className={styles.modalCard}>
            <div className={`${styles.modalIcon} ${styles.modalIconPrimary}`}>
              <ShieldCheck className="w-8 h-8" />
            </div>
            <h2 id="start-title" className={styles.modalTitle}>{examTitle}</h2>
            {(sessionData?.studentName || sessionData?.studentClass) && (
              <p className={styles.modalDesc}>
                {[sessionData?.studentName, sessionData?.studentClass].filter(Boolean).join(' · ')}
              </p>
            )}

            <ul className={styles.rules}>
              <li>Tetap di halaman ini sampai ujian selesai. <strong>Pindah aplikasi/tab</strong> dicatat sebagai pelanggaran.</li>
              <li>Jangan keluar dari <strong>layar penuh</strong>, membagi layar, atau memakai jendela mengambang.</li>
              <li>Salin-tempel, tangkapan layar, dan pencarian teks <strong>tidak diizinkan</strong>.</li>
              <li>Batas pelanggaran: <strong>{maxViolations} kali</strong>. Setelah itu ujian terkunci dan perlu token guru.</li>
            </ul>

            <button type="button" className={`btn btn--primary btn--block ${styles.modalBtn}`} onClick={handleStart}>
              <PlayCircle className="w-5 h-5" />
              <span>{fullscreenSupported ? 'Mulai Ujian (Layar Penuh)' : 'Mulai Ujian'}</span>
            </button>
          </div>
        </div>
      )}

      {/* ---------- Header ---------- */}
      <header className={styles.examHeader}>
        <div className={styles.examInfo}>
          <h1 className={styles.examTitle}>{examTitle}</h1>
          {(sessionData?.studentName || sessionData?.studentClass) && (
            <span className={styles.examStudent}>
              {[sessionData?.studentName, sessionData?.studentClass].filter(Boolean).join(' · ')}
            </span>
          )}
        </div>

        <div className={styles.examStatus}>
          {remainingSeconds !== null && (
            <div
              className={`${styles.timerPill} ${
                remainingSeconds <= 300 ? styles.timerCritical : remainingSeconds <= 600 ? styles.timerWarning : ''
              }`}
              role="timer"
              aria-label={`Sisa waktu ${formatTimer(remainingSeconds)}`}
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span className={styles.timerLabel}>Sisa</span>
              <span className={styles.timerValue}>{formatTimer(remainingSeconds)}</span>
              {Boolean(sessionData?.extraTimeMinutes > 0) && (
                <span className={styles.extraTime}>+{sessionData.extraTimeMinutes}m</span>
              )}
            </div>
          )}

          <div
            className={`${styles.violationPill} ${
              violationCount === 0
                ? styles.violationSafe
                : violationCount >= maxViolations - 1
                ? styles.violationDanger
                : styles.violationWarn
            }`}
            title="Jumlah pelanggaran / batas sebelum terkunci"
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span className={styles.violationLabel}>Pelanggaran</span>
            <strong>{violationCount}/{maxViolations}</strong>
          </div>

          {!isOnline && (
            <span className={styles.offlineBadge}>
              <WifiOff className="w-4 h-4" />
              <span>Offline</span>
            </span>
          )}
        </div>

        <div className={styles.examActions}>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => { setShowTokenPanel(v => !v); setTokenError(''); }}
            aria-expanded={showTokenPanel}
          >
            <KeyRound className="w-4 h-4" />
            <span>Token Guru</span>
          </button>
          {started && fullscreenSupported && !isFullscreen && (
            <button type="button" className="btn btn--accent" onClick={requestFullscreen}>
              <Maximize2 className="w-4 h-4" />
              <span>Layar Penuh</span>
            </button>
          )}
        </div>
      </header>

      {/* Panel token guru: izin salin-tempel, izin keluar, atau buka kunci */}
      {showTokenPanel && (
        <form onSubmit={handleUnlockWithToken} className={styles.tokenPanel}>
          <input
            type="text"
            inputMode="text"
            placeholder="KODE TOKEN"
            value={unlockToken}
            onChange={(e) => setUnlockToken(e.target.value.toUpperCase())}
            maxLength={8}
            autoComplete="off"
            className={`form-input ${styles.tokenInput}`}
            aria-label="Kode token guru"
          />
          <button type="submit" className="btn btn--primary" disabled={submittingToken || !unlockToken.trim()}>
            {submittingToken ? '...' : 'Gunakan Token'}
          </button>
          {tokenError && <span className={styles.tokenMsgError}>{tokenError}</span>}
          {tokenSuccess && <span className={styles.tokenMsgSuccess}>{tokenSuccess}</span>}
        </form>
      )}

      {/* Soal: Mode Soal Aman (tanpa iframe) atau Google Form biasa — tersembunyi sampai "Mulai Ujian" */}
      <div className={`${styles.examFrame} ${started ? '' : styles.frameHidden}`} aria-hidden={!started}>
        {secureData === null ? (
          <div className={styles.noForm}>
            <span className="spinner" />
            <p>Menyiapkan soal…</p>
          </div>
        ) : secureData.mode === 'secure' ? (
          <SecureExamForm
            ref={secureFormRef}
            data={secureData}
            sessionId={sessionId}
            deviceId={deviceId}
            copyPasteAllowed={copyPasteAllowed}
            onViolation={(type, description) => reportViolationRef.current(type, description)}
            onSubmitted={() => setStatus('completed')}
          />
        ) : getFormUrl() ? (
          <iframe
            ref={iframeRef}
            src={getFormUrl()}
            className={styles.iframe}
            title="Lembar soal ujian"
            sandbox="allow-scripts allow-forms allow-same-origin allow-popups"
            allow={copyPasteAllowed ? 'fullscreen' : "fullscreen; clipboard-read 'none'; clipboard-write 'none'"}
          />
        ) : (
          <div className={styles.noForm}>
            <p>Google Form tidak tersedia. Hubungi guru pengawas.</p>
          </div>
        )}
      </div>

      {/* Bilah aksi bawah (hanya layar HP) — aksi utama dalam jangkauan ibu jari */}
      <nav className={styles.examBottomBar} aria-label="Aksi ujian">
        <button
          type="button"
          className={styles.examBottomBtn}
          onClick={() => { setShowTokenPanel(v => !v); setTokenError(''); }}
          aria-expanded={showTokenPanel}
        >
          <KeyRound className="w-5 h-5" />
          <span>Token Guru</span>
        </button>
        {started && fullscreenSupported && !isFullscreen && (
          <button
            type="button"
            className={`${styles.examBottomBtn} ${styles.examBottomBtnPrimary}`}
            onClick={requestFullscreen}
          >
            <Maximize2 className="w-5 h-5" />
            <span>Layar Penuh</span>
          </button>
        )}
      </nav>
    </div>
  );
}
