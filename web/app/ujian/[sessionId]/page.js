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
  Sparkles,
  Clock,
  Volume2,
  WifiOff,
  Maximize2,
  KeyRound,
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
import styles from './page.module.css';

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
  const lastViolationTimeRef = useRef(0);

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

  // Setup violation detection
  useEffect(() => {
    if (status !== 'active') return;

    const handlers = [];

    // Helper cek apakah sedang di perangkat sentuh / mobile
    const isTouchDevice = 
      typeof window !== 'undefined' && 
      ('ontouchstart' in window || navigator.maxTouchPoints > 0);

    // 1. Tab Switch / Visibility Change Detection (Sangat akurat untuk ganti tab/minimize/split)
    const handleVisibilityChange = () => {
      if (document.hidden) {
        reportViolationRef.current('tab_switch', 'Siswa meninggalkan tab ujian');
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    handlers.push(() => document.removeEventListener('visibilitychange', handleVisibilityChange));

    // 2. Window Blur / Focus Detection
    // PENTING: Saat siswa mengetik di iframe Google Form atau saat keyboard virtual muncul di HP,
    // window akan kehilangan fokus (blur). Kita harus membedakannya dengan siswa yang sengaja keluar.
    let blurTimeout;
    const handleBlur = () => {
      clearTimeout(blurTimeout);
      blurTimeout = setTimeout(() => {
        // Cek apakah fokus saat ini berada di dalam iframe lembar ujian
        const isExamIframeActive = 
          document.activeElement === iframeRef.current || 
          document.activeElement?.tagName === 'IFRAME';

        if (isExamIframeActive) {
          // Siswa sedang aktif berinteraksi atau mengetik di lembar ujian -> BUKAN pelanggaran
          return;
        }

        // Di perangkat sentuh (HP/tablet), kemunculan keyboard virtual (IME) memicu blur pada window
        // Jika dokumen masih tampak (document.hidden === false), jangan anggap sebagai pelanggaran
        if (!document.hidden && isTouchDevice) {
          return;
        }

        // Jika dokumen benar-benar tersembunyi, visibilitychange yang akan menanganinya
        if (document.hidden) {
          return;
        }

        // Untuk desktop: jika window benar-benar tidak memiliki fokus dan dokumen tidak aktif
        if (!document.hasFocus()) {
          reportViolationRef.current('tab_switch', 'Jendela ujian kehilangan fokus');
        }
      }, 300);
    };
    window.addEventListener('blur', handleBlur);
    handlers.push(() => {
      window.removeEventListener('blur', handleBlur);
      clearTimeout(blurTimeout);
    });

    // 3. Fullscreen Exit Detection
    // Di browser HP (seperti Android Chrome), saat keyboard virtual muncul, Android sering
    // membatalkan atau menunda mode fullscreen agar keyboard bisa ditampilkan.
    let fullscreenTimeout;
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);

        clearTimeout(fullscreenTimeout);
        fullscreenTimeout = setTimeout(() => {
          // Deteksi apakah keyboard virtual HP sedang terbuka
          // visualViewport.height akan menyusut signifikan saat keyboard muncul
          const isKeyboardOpen = 
            typeof window !== 'undefined' && 
            window.visualViewport && 
            window.visualViewport.height < window.innerHeight * 0.88;

          const isInteractingWithForm = 
            document.activeElement === iframeRef.current || 
            document.activeElement?.tagName === 'IFRAME' ||
            document.activeElement?.tagName === 'INPUT' ||
            document.activeElement?.tagName === 'TEXTAREA';

          // Jika di perangkat sentuh dan keyboard terbuka atau siswa sedang aktif di formulir ujian,
          // jangan laporkan pelanggaran!
          if (isTouchDevice && (isKeyboardOpen || isInteractingWithForm)) {
            return;
          }

          // Jika dokumen tersembunyi (berpindah aplikasi/tab), biarkan visibilitychange yang mencatat
          if (document.hidden) {
            return;
          }

          // Siswa benar-benar keluar dari mode fullscreen
          reportViolationRef.current('exit_fullscreen', 'Siswa keluar dari mode layar penuh');
        }, 700);
      } else {
        clearTimeout(fullscreenTimeout);
        setIsFullscreen(true);
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    handlers.push(() => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      clearTimeout(fullscreenTimeout);
    });

    // 4. Window Resize Detection
    // Di HP, saat keyboard muncul/tutup, tinggi (height) berubah drastis namun lebar (width) tetap.
    let lastWidth = typeof window !== 'undefined' ? window.innerWidth : 0;
    let resizeTimeout;
    const handleResize = () => {
      clearTimeout(resizeTimeout);
      resizeTimeout = setTimeout(() => {
        const currentWidth = window.innerWidth;

        // Di HP / perangkat sentuh:
        // Kemunculan keyboard virtual HANYA mengubah tinggi (height), lebar (width) tetap sama!
        const widthDiff = Math.abs(currentWidth - lastWidth);
        if (isTouchDevice && widthDiff < 20) {
          // Hanya tinggi yang berubah -> ini adalah kemunculan/penutupan keyboard HP, BUKAN pelanggaran!
          return;
        }

        lastWidth = currentWidth;

        // Jika sedang dalam mode fullscreen resmi, abaikan perubahan ukuran internal
        if (document.fullscreenElement) {
          return;
        }

        // Di HP, hanya laporkan jika terdeteksi split-screen nyata (lebar berkurang drastis)
        if (isTouchDevice) {
          const screenW = window.screen.availWidth || window.screen.width || currentWidth;
          const isSplitScreen = currentWidth < screenW * 0.7;
          if (isSplitScreen && !document.hidden) {
            reportViolationRef.current('window_resize', 'Mode layar terpisah (split-screen) terdeteksi');
          }
          return;
        }

        // Di desktop (PC / laptop): laporkan jika ukuran jendela diubah tanpa fullscreen
        reportViolationRef.current('window_resize', 'Ukuran jendela diubah');
      }, 400);
    };
    window.addEventListener('resize', handleResize);
    handlers.push(() => {
      window.removeEventListener('resize', handleResize);
      clearTimeout(resizeTimeout);
    });

    // Helper: cek apakah elemen target adalah input / textarea isian
    const isInputElement = (el) => {
      if (!el) return false;
      const tag = (el.tagName || '').toUpperCase();
      return tag === 'INPUT' || tag === 'TEXTAREA' || Boolean(el.isContentEditable);
    };

    // 5. Copy/Paste Prevention
    const handleCopy = (e) => {
      if (!copyPasteAllowed) {
        e.preventDefault();
        e.clipboardData?.setData('text/plain', '');
        reportViolationRef.current('copy_paste', 'Upaya menyalin teks');
      }
    };
    const handlePaste = (e) => {
      if (!copyPasteAllowed) {
        e.preventDefault();
        reportViolationRef.current('copy_paste', 'Upaya menempel teks');
      }
    };
    document.addEventListener('copy', handleCopy, true);
    document.addEventListener('paste', handlePaste, true);
    document.addEventListener('cut', handleCopy, true);
    handlers.push(() => {
      document.removeEventListener('copy', handleCopy, true);
      document.removeEventListener('paste', handlePaste, true);
      document.removeEventListener('cut', handleCopy, true);
    });

    // 6. Right-click & Context Menu / Long Press Prevention
    const handleContextMenu = (e) => {
      if (isInputElement(e.target)) return;
      if (!copyPasteAllowed) {
        e.preventDefault();
        e.stopPropagation();
        if (window.getSelection) {
          window.getSelection().removeAllRanges();
        }
        reportViolationRef.current('copy_paste', 'Percobaan penekanan lama (long-press) / menu konteks pada soal');
      }
    };
    document.addEventListener('contextmenu', handleContextMenu, true);
    handlers.push(() => document.removeEventListener('contextmenu', handleContextMenu, true));

    // 7. Text Selection & Cursor Dragging Prevention
    const handleSelectStart = (e) => {
      if (!copyPasteAllowed) {
        if (!isInputElement(e.target)) {
          e.preventDefault();
          if (window.getSelection) {
            window.getSelection().removeAllRanges();
          }
        }
      }
    };
    document.addEventListener('selectstart', handleSelectStart, true);
    handlers.push(() => document.removeEventListener('selectstart', handleSelectStart, true));

    const handleSelectionChange = () => {
      if (!copyPasteAllowed) {
        const active = document.activeElement;
        if (!isInputElement(active)) {
          const sel = window.getSelection();
          if (sel && !sel.isCollapsed) {
            sel.removeAllRanges();
          }
        }
      }
    };
    document.addEventListener('selectionchange', handleSelectionChange, true);
    handlers.push(() => document.removeEventListener('selectionchange', handleSelectionChange, true));

    const handleDragStart = (e) => {
      if (!copyPasteAllowed) {
        if (!isInputElement(e.target)) {
          e.preventDefault();
        }
      }
    };
    document.addEventListener('dragstart', handleDragStart, true);
    handlers.push(() => document.removeEventListener('dragstart', handleDragStart, true));

    // 8. Pencegahan Penekanan Lama (Touch Long-Press untuk geser kursor / salin teks soal)
    let longPressTimer = null;
    let touchStartX = 0;
    let touchStartY = 0;
    let isScrolling = false;

    const handleTouchStart = (e) => {
      if (copyPasteAllowed) return;
      if (isInputElement(e.target)) return;

      if (e.touches && e.touches[0]) {
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
      }
      isScrolling = false;

      clearTimeout(longPressTimer);
      // 350ms adalah ambang batas waktu penekanan lama sebelum OS memicu magnifier / selection handle
      longPressTimer = setTimeout(() => {
        if (!isScrolling) {
          if (window.getSelection) {
            window.getSelection().removeAllRanges();
          }
          reportViolationRef.current('copy_paste', 'Percobaan penekanan lama (long-press) untuk geser kursor atau salin teks soal');
        }
      }, 350);
    };

    const handleTouchMove = (e) => {
      if (e.touches && e.touches[0]) {
        const dx = Math.abs(e.touches[0].clientX - touchStartX);
        const dy = Math.abs(e.touches[0].clientY - touchStartY);
        // Jika jari bergeser lebih dari 10px, ini adalah aktivitas scroll membaca soal yang sah
        if (dx > 10 || dy > 10) {
          isScrolling = true;
          clearTimeout(longPressTimer);
        }
      }
    };

    const handleTouchEnd = () => {
      clearTimeout(longPressTimer);
    };

    document.addEventListener('touchstart', handleTouchStart, { capture: true, passive: true });
    document.addEventListener('touchmove', handleTouchMove, { capture: true, passive: true });
    document.addEventListener('touchend', handleTouchEnd, { capture: true, passive: true });
    document.addEventListener('touchcancel', handleTouchEnd, { capture: true, passive: true });
    handlers.push(() => {
      clearTimeout(longPressTimer);
      document.removeEventListener('touchstart', handleTouchStart, true);
      document.removeEventListener('touchmove', handleTouchMove, true);
      document.removeEventListener('touchend', handleTouchEnd, true);
      document.removeEventListener('touchcancel', handleTouchEnd, true);
    });

    // 8. Keyboard Shortcut Prevention
    const handleKeyDown = (e) => {
      // Prevent Ctrl+C, Ctrl+V, Ctrl+X, Ctrl+A
      if ((e.ctrlKey || e.metaKey) && ['c', 'v', 'x', 'a'].includes(e.key.toLowerCase())) {
        if (!copyPasteAllowed) {
          e.preventDefault();
          reportViolationRef.current('copy_paste', `Pintasan keyboard: Ctrl+${e.key.toUpperCase()}`);
        }
      }
      // Prevent F12 (DevTools)
      if (e.key === 'F12') {
        e.preventDefault();
      }
      // Prevent Ctrl+Shift+I (DevTools)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'I') {
        e.preventDefault();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    handlers.push(() => document.removeEventListener('keydown', handleKeyDown));

    // 9. Online/Offline Detection
    const handleOnline = () => {
      // Sinkronisasi antrean dipicu oleh effect offlineQueue/isOnline
      setIsOnline(true);
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    handlers.push(() => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    });

    // 10. Keep screen awake (via Wake Lock API if available)
    let wakeLock = null;
    const requestWakeLock = async () => {
      try {
        if ('wakeLock' in navigator) {
          wakeLock = await navigator.wakeLock.request('screen');
        }
      } catch (err) {
        // Wake Lock not supported or failed
      }
    };
    requestWakeLock();
    handlers.push(() => {
      if (wakeLock) wakeLock.release();
    });

    // Cleanup
    return () => {
      handlers.forEach(cleanup => cleanup());
    };
  }, [status, sessionData, copyPasteAllowed]);

  // Kosongkan clipboard selama ujian.
  // Google Form berada di iframe beda domain sehingga event copy/paste di dalamnya tidak bisa dicegat.
  // Dengan mengosongkan clipboard setiap kali siswa kembali ke tab ujian (dan berkala), teks yang disalin
  // dari luar (contekan / hasil pencarian) sudah terhapus sebelum sempat ditempel ke jawaban.
  useEffect(() => {
    if (status !== 'active' || copyPasteAllowed) return;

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
  }, [status, copyPasteAllowed]);

  // Deteksi monitor tambahan (Chrome/Edge: window.screen.isExtended). Dicatat sekali per kemunculan.
  useEffect(() => {
    if (status !== 'active' || typeof window === 'undefined' || !window.screen) return undefined;
    let reported = false;

    const checkScreens = () => {
      if (window.screen.isExtended && !reported) {
        reported = true;
        reportViolationRef.current('other', 'Monitor tambahan terdeteksi (layar ganda)');
      } else if (!window.screen.isExtended) {
        reported = false;
      }
    };

    checkScreens();
    window.screen.addEventListener?.('change', checkScreens);
    return () => window.screen.removeEventListener?.('change', checkScreens);
  }, [status]);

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


  const reportViolation = useCallback(async (type, description) => {
    // Cooldown 1.5s untuk mencegah spam pelanggaran beruntun dari event browser/keyboard
    const now = Date.now();
    if (now - lastViolationTimeRef.current < 1500) {
      return;
    }
    lastViolationTimeRef.current = now;

    // Tambah violation count lokal (kunci lokal hanya jika kebijakan auto-lock aktif)
    const autoLock = sessionData?.securityPolicy?.auto_lock_on_limit ?? true;
    setViolationCount(prev => {
      const newCount = prev + 1;
      if (autoLock && newCount >= maxViolations) {
        setStatus('locked');
      }
      return newCount;
    });

    // Tampilkan warning
    showWarningRef.current(type);

    const violationData = {
      studentSessionId: sessionId,
      examSessionId: sessionData?.examSessionId || '',
      type,
      description,
      deviceType: 'web',
      deviceId,
    };

    if (!isOnline) {
      // Queue offline
      setOfflineQueue(prev => [...prev, { ...violationData, timestamp: new Date().toISOString() }]);
      return;
    }

    try {
      const res = await fetch('/api/pelanggaran', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(violationData),
      });

      const data = await res.json();
      if (data.locked) {
        setStatus('locked');
      }
    } catch (err) {
      // Queue for retry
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

  const showWarning = (type, customMessage) => {
    // 🔊 Alarm pelanggaran hanya untuk pelanggaran; pesan informasi (sisa waktu, tambahan waktu) tanpa alarm
    if (!customMessage) {
      playViolationBeep();
    }

    setWarning({
      type,
      message: customMessage || VIOLATION_LABELS[type] || type,
    });

    clearTimeout(warningTimeoutRef.current);
    warningTimeoutRef.current = setTimeout(() => {
      setWarning(null);
    }, 3000);
  };

  const requestFullscreen = async () => {
    try {
      if (containerRef.current) {
        await containerRef.current.requestFullscreen();
        setIsFullscreen(true);
      }
    } catch (err) {
      console.error('Fullscreen error:', err);
    }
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
        <div className={styles.lockedIcon}>
          <Lock className="w-12 h-12 text-amber-500 mx-auto" />
        </div>
        <h2 className={styles.lockedTitle}>Sesi Anda Terkunci</h2>
        <p className={styles.lockedMessage}>
          Anda telah mencapai batas pelanggaran ({violationCount}/{maxViolations}).
          Silakan minta token buka kunci ke guru pengawas atau tunggu reset dari dashboard.
        </p>

        <form onSubmit={handleUnlockWithToken} style={{ marginTop: '1.25rem', width: '100%', maxWidth: '380px' }}>
          <div style={{ display: 'flex', gap: '8px' }}>
            <input
              type="text"
              placeholder="KODE TOKEN GURU"
              value={unlockToken}
              onChange={(e) => setUnlockToken(e.target.value.toUpperCase())}
              maxLength={8}
              className="form-input"
              style={{ textTransform: 'uppercase', letterSpacing: '3px', textAlign: 'center', fontWeight: 'bold' }}
            />
            <button type="submit" className="btn btn--primary" disabled={submittingToken || !unlockToken.trim()}>
              {submittingToken ? '...' : 'Buka Kunci'}
            </button>
          </div>
          {tokenError && (
            <p style={{ color: '#ef4444', fontSize: '0.875rem', marginTop: '8px', fontWeight: 500 }} className="inline-flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
              <span>{tokenError}</span>
            </p>
          )}
          {tokenSuccess && (
            <p style={{ color: '#10b981', fontSize: '0.875rem', marginTop: '8px', fontWeight: 500 }} className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>{tokenSuccess}</span>
            </p>
          )}
        </form>

        <div className={styles.lockedInfo}>
          <span>Menunggu respon guru secara langsung...</span>
          <div className="spinner"></div>
        </div>
      </div>
    );
  }

  if (status === 'completed') {
    return (
      <div className={styles.completedScreen}>
        <div className={styles.completedIcon}>
          <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
        </div>
        <h2 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', marginBottom: '8px' }}>
          Ujian Telah Selesai
        </h2>
        <p style={{ color: '#475569', fontSize: '0.95rem', maxWidth: '440px', lineHeight: 1.5, marginBottom: '20px' }}>
          Waktu ujian telah berakhir atau lembar jawaban Anda telah tersimpan secara resmi.
        </p>

        <div style={{
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: '16px',
          padding: '20px',
          width: '100%',
          maxWidth: '420px',
          textAlign: 'left',
          marginBottom: '24px',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
            <span style={{ color: '#64748b', fontSize: '0.85rem' }}>Peserta:</span>
            <span style={{ fontWeight: 700, color: '#0f172a' }}>{sessionData?.studentName || '-'}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
            <span style={{ color: '#64748b', fontSize: '0.85rem' }}>Kelas:</span>
            <span style={{ fontWeight: 600, color: '#0f172a' }}>{sessionData?.studentClass || '-'}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
            <span style={{ color: '#64748b', fontSize: '0.85rem' }}>Ujian:</span>
            <span style={{ fontWeight: 600, color: '#0284c7' }}>{sessionData?.examTitle || '-'}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: '#64748b', fontSize: '0.85rem' }}>Catatan Pelanggaran:</span>
            <span style={{
              fontWeight: 700,
              color: violationCount > 0 ? '#ef4444' : '#10b981',
            }}>
              {violationCount === 0 ? (
                <span className="inline-flex items-center gap-1">
                  <span>0 (Jujur & Tertib)</span>
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                </span>
              ) : (
                `${violationCount} kali`
              )}
            </span>
          </div>
        </div>

        <a href="/masuk-ujian" className="btn btn--primary" style={{ minWidth: '200px', textAlign: 'center' }}>
          Kembali ke Beranda
        </a>
      </div>
    );
  }

  return (
    <div ref={containerRef} className={styles.examContainer}>
      {/* Warning Overlay */}
      {warning && (
        <div className={styles.warningOverlay}>
          <div className={styles.warningContent}>
            <span className={styles.warningIcon}>
              <AlertTriangle className="w-5 h-5 text-amber-500 inline" />
            </span>
            <span className={styles.warningText}>
              Pelanggaran Terdeteksi: {warning.message}
            </span>
            <span className={styles.warningCount}>
              {violationCount}/{maxViolations}
            </span>
          </div>
        </div>
      )}

      {/* Exam Header */}
      <div className={styles.examHeader}>
        <div className={styles.examInfo}>
          <span className={`${styles.examTitle} inline-flex items-center gap-1.5`}>
            <Lock className="w-4 h-4 text-sky-400 shrink-0" />
            <span>{sessionData?.examTitle || 'Ujian CBT E School'}</span>
          </span>
          <div className={styles.examMeta}>
            {/* Countdown Timer Badge */}
            {remainingSeconds !== null && (
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-all ${
                remainingSeconds <= 300
                  ? 'bg-rose-50 text-rose-700 border-rose-300 animate-pulse'
                  : remainingSeconds <= 600
                  ? 'bg-amber-50 text-amber-800 border-amber-300'
                  : 'bg-sky-50 text-sky-800 border-sky-200'
              }`}>
                <span>{remainingSeconds <= 300 ? <AlertCircle className="w-3.5 h-3.5 text-rose-600" /> : <Clock className="w-3.5 h-3.5" />}</span>
                <span>Sisa: {formatTimer(remainingSeconds)}</span>
              </span>
            )}

            {/* Kompensasi Waktu Tambahan Badge */}
            {Boolean(sessionData?.extraTimeMinutes > 0) && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 shadow-xs animate-fadeIn">
                <span>+{sessionData.extraTimeMinutes}m Kompensasi</span>
              </span>
            )}

            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>Audio Alert</span>
            </span>

            {!isOnline && (
              <span className={`${styles.offlineBadge} inline-flex items-center gap-1`}>
                <WifiOff className="w-3.5 h-3.5" />
                <span>Offline</span>
              </span>
            )}
            <span className={styles.violationCounter}>
              Pelanggaran: <strong>{violationCount}/{maxViolations}</strong>
            </span>
          </div>
        </div>
        <div className="inline-flex items-center gap-2">
          <button
            type="button"
            className="btn btn--ghost btn--sm inline-flex items-center gap-1.5"
            onClick={() => { setShowTokenPanel(v => !v); setTokenError(''); }}
          >
            <KeyRound className="w-4 h-4" />
            <span>Token Guru</span>
          </button>
          {!isFullscreen && (
            <button className="btn btn--accent btn--sm inline-flex items-center gap-1.5" onClick={() => { initAudio(); requestFullscreen(); }}>
              <Maximize2 className="w-4 h-4" />
              <span>Layar Penuh</span>
            </button>
          )}
        </div>
      </div>

      {/* Panel token guru: izin salin-tempel, izin keluar, atau buka kunci */}
      {showTokenPanel && (
        <form onSubmit={handleUnlockWithToken} className={styles.examHeader} style={{ justifyContent: 'flex-start', gap: '8px', flexWrap: 'wrap' }}>
          <input
            type="text"
            placeholder="KODE TOKEN GURU"
            value={unlockToken}
            onChange={(e) => setUnlockToken(e.target.value.toUpperCase())}
            maxLength={8}
            className="form-input"
            style={{ maxWidth: '200px', textTransform: 'uppercase', letterSpacing: '3px', textAlign: 'center', fontWeight: 'bold' }}
          />
          <button type="submit" className="btn btn--primary btn--sm" disabled={submittingToken || !unlockToken.trim()}>
            {submittingToken ? '...' : 'Gunakan Token'}
          </button>
          {tokenError && <span className="text-xs text-rose-500">{tokenError}</span>}
          {tokenSuccess && <span className="text-xs text-emerald-500">{tokenSuccess}</span>}
        </form>
      )}

      {/* Google Form Iframe */}
      <div className={styles.examFrame}>
        {getFormUrl() ? (
          <iframe
            ref={iframeRef}
            src={getFormUrl()}
            className={styles.iframe}
            title="Ujian Google Form"
            sandbox="allow-scripts allow-forms allow-same-origin allow-popups"
            allow={
              copyPasteAllowed
                ? 'fullscreen'
                : "fullscreen; clipboard-read 'none'; clipboard-write 'none'"
            }
          />
        ) : (
          <div className={styles.noForm}>
            <p>Google Form tidak tersedia. Hubungi guru pengawas.</p>
          </div>
        )}
      </div>
    </div>
  );
}
