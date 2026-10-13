import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  AppState,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  BackHandler,
  ActivityIndicator,
  Modal,
  TextInput,
  Vibration,
} from 'react-native';
import { WebView } from 'react-native-webview';
import * as Clipboard from 'expo-clipboard';
import { StatusBar } from 'expo-status-bar';
import { kiosk } from '../services/kiosk';
import { violationService } from '../services/violation';
import { api } from '../services/api';
import ViolationOverlay from '../components/ViolationOverlay';
import TokenModal from '../components/TokenModal';
import { THEME, VIOLATION_TYPES } from '../utils/constants';

// Interval pengosongan clipboard perangkat selama ujian (ms)
const CLIPBOARD_WIPE_INTERVAL = 2000;

// Injected JavaScript untuk memblokir penekanan lama (long-press), seleksi teks, pergeseran kursor, copy/paste, dan klik kanan di dalam soal.
// Jika guru mengizinkan salin/tempel (security_policy.allow_copy_paste), hanya deteksi pengiriman form yang aktif.
const buildSecurityJs = (allowCopyPaste) => `
  (function() {
    // Flag runtime: bisa diaktifkan tanpa reload lewat izin token guru (window.__CBT_ENABLE_COPY_PASTE)
    window.__CBT_ALLOW_CP = window.__CBT_ALLOW_CP || ${allowCopyPaste ? 'true' : 'false'};

    function report(desc) {
      window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'copy_paste', desc: desc }));
    }

    // Semua proteksi dipasang lewat on(): otomatis nonaktif saat salin-tempel diizinkan
    function on(type, handler, options) {
      document.addEventListener(type, function(e) {
        if (window.__CBT_ALLOW_CP) return true;
        return handler(e);
      }, options);
    }

    window.__CBT_ENABLE_COPY_PASTE = function() {
      window.__CBT_ALLOW_CP = true;
      var st = document.getElementById('cbt-security-style');
      if (st) st.remove();
    };

    {
    // 1. Suntikkan CSS Anti Seleksi & Anti Long-Press Callout
    function applySecurityStyles() {
      if (window.__CBT_ALLOW_CP) return;
      var existing = document.getElementById('cbt-security-style');
      if (!existing) {
        var style = document.createElement('style');
        style.id = 'cbt-security-style';
        style.innerHTML = [
          '*, *::before, *::after {',
          '  -webkit-user-select: none !important;',
          '  -moz-user-select: none !important;',
          '  -ms-user-select: none !important;',
          '  user-select: none !important;',
          '  -webkit-touch-callout: none !important;',
          '  -webkit-user-drag: none !important;',
          '}',
          'input[type="text"], input[type="number"], input[type="email"], textarea {',
          '  -webkit-user-select: text !important;',
          '  -moz-user-select: text !important;',
          '  -ms-user-select: text !important;',
          '  user-select: text !important;',
          '  -webkit-touch-callout: none !important;',
          '}'
        ].join('\\n');
        (document.head || document.documentElement).appendChild(style);
      }
    }
    applySecurityStyles();

    // Pastikan style tetap ada jika Google Form memuat ulang DOM atau bagian halaman baru
    if (window.MutationObserver) {
      var observer = new MutationObserver(function() {
        applySecurityStyles();
      });
      if (document.head) {
        observer.observe(document.head, { childList: true, subtree: true });
      }
      if (document.body) {
        observer.observe(document.body, { childList: true });
      }
    }

    // Helper: cek apakah elemen target adalah input / textarea isian siswa
    function isInputElement(el) {
      if (!el) return false;
      var tag = (el.tagName || '').toUpperCase();
      return tag === 'INPUT' || tag === 'TEXTAREA' || Boolean(el.isContentEditable);
    }

    // 2. Blokir Context Menu / Klik Kanan / Long-Press Menu pada Soal
    on('contextmenu', function(e) {
      if (isInputElement(e.target)) {
        return true;
      }
      e.preventDefault();
      e.stopPropagation();
      if (window.getSelection) {
        window.getSelection().removeAllRanges();
      }
      report('Percobaan penekanan lama (long-press) atau menu teks pada soal');
      return false;
    }, true);

    // 3. Blokir Event SelectStart (Mencegah kursor seleksi muncul pada teks soal)
    on('selectstart', function(e) {
      if (isInputElement(e.target)) {
        return true;
      }
      e.preventDefault();
      if (window.getSelection) {
        window.getSelection().removeAllRanges();
      }
      return false;
    }, true);

    // 4. Pantau SelectionChange (Jika sistem Android/iOS mencoba membuat rentang seleksi di luar input, langsung reset)
    on('selectionchange', function() {
      var active = document.activeElement;
      if (!isInputElement(active)) {
        var sel = window.getSelection();
        if (sel && !sel.isCollapsed) {
          sel.removeAllRanges();
        }
      }
    }, true);

    // 5. Blokir Drag & Drop Teks / Geser Kursor (dragstart)
    on('dragstart', function(e) {
      if (isInputElement(e.target)) {
        return true;
      }
      e.preventDefault();
      return false;
    }, true);

    // 6. Pencegahan Penekanan Lama (Touch Long-Press) pada Teks Soal
    var longPressTimer = null;
    var touchStartX = 0;
    var touchStartY = 0;
    var isScrolling = false;

    on('touchstart', function(e) {
      if (isInputElement(e.target)) return;

      if (e.touches && e.touches[0]) {
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
      }
      isScrolling = false;

      clearTimeout(longPressTimer);
      // 350ms adalah ambang batas waktu penekanan lama sebelum OS memicu magnifier / kursor geser
      longPressTimer = setTimeout(function() {
        if (!isScrolling) {
          if (window.getSelection) {
            window.getSelection().removeAllRanges();
          }
          report('Percobaan penekanan lama (long-press) untuk geser kursor atau salin teks soal');
        }
      }, 350);
    }, { capture: true, passive: true });

    on('touchmove', function(e) {
      if (e.touches && e.touches[0]) {
        var dx = Math.abs(e.touches[0].clientX - touchStartX);
        var dy = Math.abs(e.touches[0].clientY - touchStartY);
        // Jika ada pergerakan jari lebih dari 10px, ini adalah aktivitas scroll membaca soal yang sah
        if (dx > 10 || dy > 10) {
          isScrolling = true;
          clearTimeout(longPressTimer);
        }
      }
    }, { capture: true, passive: true });

    on('touchend', function() {
      clearTimeout(longPressTimer);
    }, { capture: true, passive: true });

    on('touchcancel', function() {
      clearTimeout(longPressTimer);
    }, { capture: true, passive: true });

    // 7. Blokir Copy, Cut, Paste Secara Mutlak
    on('copy', function(e) {
      e.preventDefault();
      report('Percobaan menyalin (copy) teks');
      return false;
    }, true);

    on('cut', function(e) {
      e.preventDefault();
      report('Percobaan memotong (cut) teks');
      return false;
    }, true);

    on('paste', function(e) {
      e.preventDefault();
      report('Percobaan menempel (paste) teks');
      return false;
    }, true);

    // 8. Blokir tempel lewat jalur input lain (menu keyboard, drag & drop, middle-click Linux)
    on('beforeinput', function(e) {
      var t = e.inputType || '';
      if (t === 'insertFromPaste' || t === 'insertFromPasteAsQuotation' || t === 'insertFromDrop' || t === 'insertFromYank') {
        e.preventDefault();
        report('Percobaan menempel teks ke kolom jawaban');
      }
    }, true);

    on('dragover', function(e) {
      e.preventDefault();
    }, true);

    on('drop', function(e) {
      e.preventDefault();
      e.stopPropagation();
      report('Percobaan menjatuhkan (drag & drop) teks ke kolom jawaban');
      return false;
    }, true);
    }

    // 9. Deteksi Submission Google Form
    var pollTimer = setInterval(function() {
      var bodyText = document.body ? (document.body.innerText || '') : '';
      if (
        bodyText.indexOf('Tanggapan Anda telah direkam') !== -1 ||
        bodyText.indexOf('Your response has been recorded') !== -1 ||
        bodyText.indexOf('Terima kasih telah mengisi formulir') !== -1 ||
        bodyText.indexOf('Jawaban Anda telah terkirim') !== -1
      ) {
        clearInterval(pollTimer);
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'form_submitted' }));
      }
    }, 1000);
  })();
  true;
`;

export default function ExamScreen({ sessionData, onExamCompleted }) {
  // Izin salin-tempel individual dari token guru (FR-16), selain kebijakan sesi
  const [copyPasteGranted, setCopyPasteGranted] = useState(false);
  const allowCopyPaste = Boolean(sessionData?.securityPolicy?.allow_copy_paste || copyPasteGranted);
  // Dipakai untuk halaman form berikutnya; halaman yang sedang terbuka diaktifkan via injectJavaScript
  const securityJs = useMemo(() => buildSecurityJs(allowCopyPaste), [allowCopyPaste]);
  const [violationCount, setViolationCount] = useState(0);
  const [maxViolations, setMaxViolations] = useState(
    sessionData?.securityPolicy?.max_violations || 5
  );
  // Sesi yang dilanjutkan dalam keadaan terkunci tetap terkunci
  const [isLocked, setIsLocked] = useState(sessionData?.status === 'locked');
  const [isMoved, setIsMoved] = useState(false);
  const [activeViolation, setActiveViolation] = useState(null);
  const [showExitModal, setShowExitModal] = useState(false);
  const [webViewLoading, setWebViewLoading] = useState(true);

  // Locked unlock token state
  const [unlockCode, setUnlockCode] = useState('');
  const [unlockLoading, setUnlockLoading] = useState(false);
  const [unlockError, setUnlockError] = useState('');

  // Synchronized countdown timer
  const [remainingSeconds, setRemainingSeconds] = useState(() => {
    const duration = sessionData?.durationMinutes || 60;
    const start = new Date(sessionData?.startTime || Date.now()).getTime();
    const end = start + duration * 60 * 1000;
    return Math.max(0, Math.floor((end - Date.now()) / 1000));
  });

  const webViewRef = useRef(null);
  const overlayTimer = useRef(null);

  // Setup Kiosk Mode & Security monitoring
  useEffect(() => {
    // 1. Nyalakan Kiosk Mode
    kiosk.enableKioskMode();

    // 2. Mulai deteksi pelanggaran sistem (AppState, screenshot)
    violationService.startMonitoring({
      studentSessionId: sessionData?.studentSessionId,
      examSessionId: sessionData?.examSessionId,
      onViolation: (type, desc) => {
        handleViolationTriggered(type, desc);
      },
      onLocked: () => setIsLocked(true),
    });

    // 3. Intercept Android Hardware Back Button
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      violationService.triggerViolation(
        VIOLATION_TYPES.OTHER,
        'Percobaan menekan tombol kembali (Back)'
      );
      return true; // Cegah keluar
    });

    return () => {
      backHandler.remove();
      violationService.stopMonitoring();
      if (overlayTimer.current) clearTimeout(overlayTimer.current);
    };
  }, [sessionData]);

  // Kosongkan clipboard perangkat selama ujian agar teks dari luar (termasuk chip clipboard
  // keyboard yang tidak memicu event paste) tidak bisa ditempel ke kolom jawaban
  useEffect(() => {
    if (allowCopyPaste) return;

    const wipeClipboard = () => {
      Clipboard.setStringAsync('').catch(() => {});
    };

    wipeClipboard();
    const interval = setInterval(wipeClipboard, CLIPBOARD_WIPE_INTERVAL);
    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') wipeClipboard();
    });

    return () => {
      clearInterval(interval);
      appStateSub.remove();
    };
  }, [allowCopyPaste]);

  // Helper memutar audio alert & getaran pada hp siswa
  const playDeviceAlertSound = (isLockAlert = false) => {
    try {
      if (isLockAlert) {
        Vibration.vibrate([0, 400, 150, 400, 150, 600]);
        const lockSirenJs = `
          (function() {
            try {
              var ctx = new (window.AudioContext || window.webkitAudioContext)();
              var now = ctx.currentTime;
              for (var i = 0; i < 3; i++) {
                var osc = ctx.createOscillator();
                var g = ctx.createGain();
                osc.type = 'square';
                osc.frequency.setValueAtTime(950, now + i * 0.2);
                osc.frequency.exponentialRampToValueAtTime(450, now + i * 0.2 + 0.18);
                g.gain.setValueAtTime(0.4, now + i * 0.2);
                g.gain.exponentialRampToValueAtTime(0.01, now + i * 0.2 + 0.18);
                osc.connect(g);
                g.connect(ctx.destination);
                osc.start(now + i * 0.2);
                osc.stop(now + i * 0.2 + 0.18);
              }
            } catch(e) {}
          })();
          true;
        `;
        webViewRef.current?.injectJavaScript(lockSirenJs);
      } else {
        Vibration.vibrate([0, 200, 80, 200]);
        const beepJs = `
          (function() {
            try {
              var ctx = new (window.AudioContext || window.webkitAudioContext)();
              var now = ctx.currentTime;
              var osc = ctx.createOscillator();
              var g = ctx.createGain();
              osc.type = 'sawtooth';
              osc.frequency.setValueAtTime(880, now);
              osc.frequency.exponentialRampToValueAtTime(660, now + 0.25);
              g.gain.setValueAtTime(0.4, now);
              g.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
              osc.connect(g);
              g.connect(ctx.destination);
              osc.start(now);
              osc.stop(now + 0.25);
            } catch(e) {}
          })();
          true;
        `;
        webViewRef.current?.injectJavaScript(beepJs);
      }
    } catch (e) {
      console.warn('Audio alert error:', e);
    }
  };

  // Handler saat terjadi pelanggaran
  // Update UI lokal (dipanggil oleh violationService setelah lolos cooldown)
  const handleViolationTriggered = (type, desc) => {
    const autoLock = sessionData?.securityPolicy?.auto_lock_on_limit ?? true;
    setViolationCount((prev) => {
      const nextCount = prev + 1;
      if (autoLock && nextCount >= maxViolations) {
        setIsLocked(true);
        playDeviceAlertSound(true); // Sirene terkunci
      } else {
        playDeviceAlertSound(false); // Bip peringatan
      }
      return nextCount;
    });

    setActiveViolation({ type, desc });
    if (overlayTimer.current) clearTimeout(overlayTimer.current);
    overlayTimer.current = setTimeout(() => {
      setActiveViolation(null);
    }, 3000);
  };

  // Handler pesan dari WebView (JavaScript injected)
  const handleWebViewMessage = (event) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'form_submitted') {
        // Google Form selesai dikirim
        handleCompleteExam();
      } else if (data.type === 'copy_paste' || data.type === 'text_search') {
        // Lewat violationService agar tercatat di server (bukan hanya tampil di layar siswa)
        violationService.triggerViolation(data.type, data.desc);
      }
    } catch (e) {
      console.warn('Error parsing WebView message:', e);
    }
  };

  const handleCompleteExam = () => {
    kiosk.disableKioskMode();
    violationService.stopMonitoring();
    if (onExamCompleted) {
      onExamCompleted();
    }
  };

  // Aktifkan salin-tempel di halaman form yang sedang terbuka tanpa reload (jawaban tidak hilang)
  const grantCopyPaste = () => {
    setCopyPasteGranted(true);
    webViewRef.current?.injectJavaScript(
      'window.__CBT_ALLOW_CP = true; if (window.__CBT_ENABLE_COPY_PASTE) window.__CBT_ENABLE_COPY_PASTE(); true;'
    );
  };

  // Sinkronisasi status dari server tiap 8 detik: buka kunci dari dashboard guru,
  // penyelesaian oleh guru, dan sesi yang dilanjutkan di perangkat lain
  useEffect(() => {
    if (isMoved || !sessionData?.studentSessionId) return undefined;

    const interval = setInterval(async () => {
      try {
        const data = await api.getSessionStatus(sessionData.studentSessionId);

        if (data.deviceMismatch) {
          setIsMoved(true);
          violationService.stopMonitoring();
          kiosk.disableKioskMode();
          return;
        }

        if (data.status === 'completed') {
          handleCompleteExam();
          return;
        }

        setIsLocked(data.status === 'locked');
        if (data.copyPasteAllowed) {
          setCopyPasteGranted((granted) => {
            if (!granted) {
              webViewRef.current?.injectJavaScript(
                'window.__CBT_ALLOW_CP = true; if (window.__CBT_ENABLE_COPY_PASTE) window.__CBT_ENABLE_COPY_PASTE(); true;'
              );
            }
            return true;
          });
        }
        if (typeof data.violationCount === 'number') {
          setViolationCount(data.violationCount);
        }
      } catch (e) {
        // Jaringan bermasalah: coba lagi di interval berikutnya
      }
    }, 8000);

    return () => clearInterval(interval);
  }, [isMoved, sessionData?.studentSessionId]);

  // Countdown timer effect
  useEffect(() => {
    if (isLocked || isMoved) return;

    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          playDeviceAlertSound(true);
          handleCompleteExam();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isLocked, isMoved]);

  const formatTimer = (secs) => {
    if (!secs && secs !== 0) return '--:--';
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Validasi token buka kunci saat sesi terkunci
  const handleUnlockExam = async () => {
    if (!unlockCode.trim()) return;
    setUnlockLoading(true);
    setUnlockError('');

    try {
      await api.validateToken({
        code: unlockCode.trim(),
        studentSessionId: sessionData?.studentSessionId,
        examSessionId: sessionData?.examSessionId,
      });

      // Berhasil dibuka
      setIsLocked(false);
      setViolationCount(0);
      setUnlockCode('');
    } catch (err) {
      setUnlockError(err.message || 'Token tidak valid.');
    } finally {
      setUnlockLoading(false);
    }
  };

  // Validasi token guru: Izin Keluar, Izin Salin-Tempel, atau Buka Kunci
  const handleTeacherTokenSubmit = async (code) => {
    const res = await api.validateToken({
      code,
      studentSessionId: sessionData?.studentSessionId,
      examSessionId: sessionData?.examSessionId,
    });

    if (res.tokenType === 'exit') {
      handleCompleteExam();
    } else if (res.tokenType === 'copy_paste_allow') {
      grantCopyPaste();
    } else if (res.tokenType === 'unlock') {
      setIsLocked(false);
      setViolationCount(0);
    }
  };

  // URL Google Form
  // URL Google Form: mode embedded + pra-isi identitas siswa (bila guru mengatur tautan pra-isi).
  // Query dibangun manual karena URLSearchParams di React Native tidak lengkap.
  const getGoogleFormUrl = () => {
    let url = sessionData?.googleFormUrl || '';
    if (!url) return '';
    const params = [];
    if (!url.includes('embedded=true')) params.push('embedded=true');

    const prefill = sessionData?.securityPolicy?.form_prefill || {};
    const values = {
      name: sessionData?.studentName,
      class: sessionData?.studentClass,
      nis: sessionData?.studentNis,
      session: sessionData?.studentSessionId,
    };
    let hasPrefill = false;
    Object.keys(prefill).forEach((field) => {
      const entryKey = prefill[field];
      if (/^entry\.\d+$/.test(entryKey) && values[field]) {
        params.push(`${entryKey}=${encodeURIComponent(String(values[field]))}`);
        hasPrefill = true;
      }
    });
    if (hasPrefill && !url.includes('usp=pp_url')) params.push('usp=pp_url');

    if (params.length > 0) {
      url += (url.includes('?') ? '&' : '?') + params.join('&');
    }
    return url;
  };

  return (
    <View style={styles.container}>
      <StatusBar hidden />

      {/* Violation Floating Alert */}
      <ViolationOverlay
        visible={!!activeViolation && !isLocked}
        type={activeViolation?.type}
        count={violationCount}
        max={maxViolations}
      />

      {/* Top Exam Navigation Bar */}
      <View style={styles.topBar}>
        <View style={styles.topInfo}>
          <Text style={styles.examTitle} numberOfLines={1}>
            {sessionData?.examTitle || 'Ujian CBT E School'}
          </Text>
          <View style={styles.metaRow}>
            <View style={styles.kioskBadge}>
              <Text style={styles.kioskBadgeText}>🔒 KIOSK AKTIF</Text>
            </View>
            <View
              style={[
                styles.timerBadge,
                remainingSeconds <= 300 && styles.timerBadgeAlert,
              ]}
            >
              <Text
                style={[
                  styles.timerBadgeText,
                  remainingSeconds <= 300 && styles.timerBadgeTextAlert,
                ]}
              >
                {remainingSeconds <= 300 ? '🚨' : '⏱️'} {formatTimer(remainingSeconds)}
              </Text>
            </View>
            <View
              style={[
                styles.violationBadge,
                violationCount > 0 && styles.violationBadgeAlert,
              ]}
            >
              <Text style={styles.violationBadgeText}>
                Pelanggaran: {violationCount}/{maxViolations}
              </Text>
            </View>
          </View>
        </View>

        <TouchableOpacity
          style={styles.exitBtn}
          onPress={() => setShowExitModal(true)}
        >
          <Text style={styles.exitBtnText}>Token Guru</Text>
        </TouchableOpacity>
      </View>

      {/* Google Form WebView */}
      <View style={styles.webViewContainer}>
        {getGoogleFormUrl() ? (
          <WebView
            ref={webViewRef}
            source={{ uri: getGoogleFormUrl() }}
            injectedJavaScriptBeforeContentLoaded={securityJs}
            injectedJavaScript={securityJs}
            onMessage={handleWebViewMessage}
            onLoadEnd={() => setWebViewLoading(false)}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            allowsFullscreenVideo={false}
            overScrollMode="never"
            bounces={false}
            style={styles.webView}
          />
        ) : (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>URL Formulir Ujian Tidak Tersedia.</Text>
          </View>
        )}

        {webViewLoading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={THEME.primary} />
            <Text style={styles.loadingText}>Memuat Soal Ujian...</Text>
          </View>
        )}
      </View>

      {/* Locked Screen Modal */}
      <Modal visible={isLocked} transparent={false} animationType="fade">
        <View style={styles.lockedContainer}>
          <View style={styles.lockedCard}>
            <Text style={styles.lockedIcon}>🔒</Text>
            <Text style={styles.lockedTitle}>Sesi Anda Terkunci</Text>
            <Text style={styles.lockedDesc}>
              Batas pelanggaran telah tercapai ({violationCount}/{maxViolations}).
              Hubungi guru pengawas untuk meminta kode token buka kunci.
            </Text>

            <TextInput
              style={styles.unlockInput}
              placeholder="KODE TOKEN GURU"
              placeholderTextColor="#94a3b8"
              value={unlockCode}
              onChangeText={(t) => setUnlockCode(t.toUpperCase())}
              autoCapitalize="characters"
              maxLength={8}
            />

            {unlockError ? (
              <Text style={styles.unlockErrorText}>⚠️ {unlockError}</Text>
            ) : null}

            <TouchableOpacity
              style={[
                styles.unlockBtn,
                (!unlockCode.trim() || unlockLoading) && styles.unlockBtnDisabled,
              ]}
              onPress={handleUnlockExam}
              disabled={!unlockCode.trim() || unlockLoading}
            >
              {unlockLoading ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <Text style={styles.unlockBtnText}>Buka Kunci Sesi</Text>
              )}
            </TouchableOpacity>

            <View style={styles.waitingTeacherBox}>
              <ActivityIndicator size="small" color="#64748b" />
              <Text style={styles.waitingTeacherText}>
                Menunggu guru mereset dari Dashboard...
              </Text>
            </View>
          </View>
        </View>
      </Modal>

      {/* Sesi dipindahkan ke perangkat lain */}
      <Modal visible={isMoved} transparent={false} animationType="fade">
        <View style={styles.lockedContainer}>
          <View style={styles.lockedCard}>
            <Text style={styles.lockedIcon}>📵</Text>
            <Text style={styles.lockedTitle}>Sesi Dipindahkan</Text>
            <Text style={styles.lockedDesc}>
              Akun ujian Anda baru saja dibuka di perangkat lain, sehingga ujian di perangkat ini dihentikan.
              Kejadian ini tercatat di dashboard guru pengawas.
            </Text>
          </View>
        </View>
      </Modal>

      {/* Token Guru: izin keluar, izin salin-tempel, atau buka kunci */}
      <TokenModal
        visible={showExitModal}
        onClose={() => setShowExitModal(false)}
        onSubmit={handleTeacherTokenSubmit}
        title="Token Guru"
        subtitle="Masukkan token dari guru pengawas: Izin Keluar, Izin Salin-Tempel, atau Buka Kunci."
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1e293b',
    paddingTop: 12,
    paddingBottom: 10,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  topInfo: {
    flex: 1,
    marginRight: 12,
  },
  examTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#ffffff',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  kioskBadge: {
    backgroundColor: '#0369a1',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  kioskBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
  },
  timerBadge: {
    backgroundColor: '#0f172a',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#334155',
  },
  timerBadgeAlert: {
    backgroundColor: '#fee2e2',
    borderColor: '#fca5a5',
  },
  timerBadgeText: {
    color: '#f8fafc',
    fontSize: 10,
    fontWeight: '700',
  },
  timerBadgeTextAlert: {
    color: '#dc2626',
    fontWeight: '800',
  },
  violationBadge: {
    backgroundColor: '#334155',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  violationBadgeAlert: {
    backgroundColor: '#dc2626',
  },
  violationBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '700',
  },
  exitBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  exitBtnText: {
    color: '#f8fafc',
    fontSize: 12,
    fontWeight: '700',
  },
  webViewContainer: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  webView: {
    flex: 1,
  },
  loadingContainer: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#f8fafc',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 13,
    color: '#64748b',
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  emptyText: {
    color: '#64748b',
    fontSize: 14,
    textAlign: 'center',
  },
  lockedContainer: {
    flex: 1,
    backgroundColor: '#fee2e2',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  lockedCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    shadowColor: '#dc2626',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 10,
  },
  lockedIcon: {
    fontSize: 48,
    marginBottom: 8,
  },
  lockedTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#991b1b',
    marginBottom: 8,
  },
  lockedDesc: {
    fontSize: 13,
    color: '#b91c1c',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20,
  },
  unlockInput: {
    width: '100%',
    height: 52,
    borderWidth: 1.5,
    borderColor: '#fca5a5',
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 4,
    textAlign: 'center',
    color: '#991b1b',
    backgroundColor: '#fef2f2',
    marginBottom: 12,
  },
  unlockErrorText: {
    color: '#dc2626',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 12,
  },
  unlockBtn: {
    width: '100%',
    height: 50,
    backgroundColor: '#dc2626',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  unlockBtnDisabled: {
    opacity: 0.6,
  },
  unlockBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  waitingTeacherBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 20,
  },
  waitingTeacherText: {
    color: '#64748b',
    fontSize: 12,
  },
});
