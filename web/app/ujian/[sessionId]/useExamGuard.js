'use client';

import { useEffect, useRef } from 'react';

/**
 * Pengawas anti-curang halaman ujian siswa.
 *
 * Prinsip:
 *  - Hanya aktif setelah siswa menekan "Mulai Ujian" (`active`).
 *  - SATU KEJADIAN = SATU PELANGGARAN. Penggabungan kejadian beruntun dilakukan
 *    oleh `onViolation` di halaman (jendela insiden), di sini cukup melapor.
 *  - Hindari pelanggaran palsu: keyboard virtual HP, mengetik di Google Form
 *    (iframe), menekan tombol agak lama, dan klik kanan di header TIDAK dihitung.
 *
 * Google Form berada di iframe beda domain sehingga isi soal tidak bisa disentuh;
 * yang diawasi adalah perilaku di sekitar soal: meninggalkan halaman, layar penuh,
 * layar terpisah, pintasan keyboard, screenshot, cetak, dan clipboard.
 *
 * Callback:
 *  onViolation(type, description, { severe, beacon })
 *  onInfo(message)
 *  onFullscreenChange(isFullscreen)
 */

// Jeda sebelum kepergian dari halaman dilaporkan tanpa menunggu siswa kembali
const HIDDEN_REPORT_AFTER_MS = 8000;
// Desktop: fokus hilang selama ini (tanpa halaman tersembunyi) = membuka aplikasi/jendela lain
const FOCUS_LOST_REPORT_MS = 1500;

export function isTouchDevice() {
  return typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
}

export function canFullscreen() {
  if (typeof document === 'undefined') return false;
  return Boolean(document.fullscreenEnabled || document.webkitFullscreenEnabled);
}

export function isInFullscreen() {
  if (typeof document === 'undefined') return false;
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}

function isEditable(el) {
  if (!el) return false;
  const tag = (el.tagName || '').toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || Boolean(el.isContentEditable);
}

// Fokus berada di lembar soal (iframe) atau kolom isian → keyboard virtual wajar muncul
function isFocusInExam(iframe) {
  const el = document.activeElement;
  return el === iframe || el?.tagName === 'IFRAME' || isEditable(el);
}

export function useExamGuard({ active, copyPasteAllowed, iframeRef, onViolation, onInfo, onFullscreenChange }) {
  // Callback terbaru tanpa memasang ulang semua listener di setiap render
  const cb = useRef({ onViolation, onInfo, onFullscreenChange });
  useEffect(() => {
    cb.current = { onViolation, onInfo, onFullscreenChange };
  });

  useEffect(() => {
    if (!active) return undefined;

    const touch = isTouchDevice();
    const cleanups = [];
    const on = (target, event, handler, options) => {
      target.addEventListener(event, handler, options);
      cleanups.push(() => target.removeEventListener(event, handler, options));
    };
    const violation = (type, description, extra) => cb.current.onViolation?.(type, description, extra);
    const leaveType = touch ? 'app_switch' : 'tab_switch';

    // ---------------------------------------------------------------
    // 1. Meninggalkan halaman (pindah tab/aplikasi, layar dimatikan)
    //    Dilaporkan saat siswa kembali beserta lamanya; bila tidak kembali
    //    dalam 8 detik dilaporkan langsung, dan saat tab ditutup via beacon.
    // ---------------------------------------------------------------
    let hiddenAt = 0;
    let hiddenReported = false;
    let hiddenTimer;

    const onVisibility = () => {
      if (document.hidden) {
        hiddenAt = Date.now();
        hiddenReported = false;
        clearTimeout(hiddenTimer);
        hiddenTimer = setTimeout(() => {
          hiddenReported = true;
          violation(leaveType, 'Meninggalkan halaman ujian (lebih dari 8 detik)', { severe: true });
        }, HIDDEN_REPORT_AFTER_MS);
        return;
      }
      clearTimeout(hiddenTimer);
      if (hiddenAt && !hiddenReported) {
        const secs = Math.max(1, Math.round((Date.now() - hiddenAt) / 1000));
        violation(leaveType, `Meninggalkan halaman ujian selama ${secs} detik`, { severe: true });
      }
      hiddenAt = 0;
    };
    on(document, 'visibilitychange', onVisibility);

    // Tab/aplikasi ditutup saat masih tersembunyi → kirim lewat beacon agar tidak hilang
    const onPageHide = () => {
      if (hiddenAt && !hiddenReported) {
        hiddenReported = true;
        violation(leaveType, 'Menutup atau meninggalkan halaman ujian', { severe: true, beacon: true });
      }
    };
    on(window, 'pagehide', onPageHide);
    cleanups.push(() => clearTimeout(hiddenTimer));

    // ---------------------------------------------------------------
    // 2. Desktop: fokus pindah ke aplikasi/jendela lain tanpa menyembunyikan
    //    halaman (jendela mengambang, Alt+Tab dari dalam Google Form).
    //    document.hasFocus() tetap true saat fokus di iframe soal.
    // ---------------------------------------------------------------
    if (!touch) {
      let lostSince = 0;
      let reportedLoss = false;
      const focusPoll = setInterval(() => {
        if (document.hidden) {
          lostSince = 0;
          return;
        }
        if (!document.hasFocus()) {
          if (!lostSince) lostSince = Date.now();
          if (!reportedLoss && Date.now() - lostSince >= FOCUS_LOST_REPORT_MS) {
            reportedLoss = true;
            violation('tab_switch', 'Fokus pindah ke aplikasi atau jendela lain', { severe: true });
          }
        } else {
          lostSince = 0;
          reportedLoss = false;
        }
      }, 500);
      cleanups.push(() => clearInterval(focusPoll));
    }

    // ---------------------------------------------------------------
    // 3. Keluar layar penuh (abaikan keyboard virtual HP & halaman tersembunyi)
    // ---------------------------------------------------------------
    let fsTimer;
    const onFullscreen = () => {
      const fs = isInFullscreen();
      cb.current.onFullscreenChange?.(fs);
      clearTimeout(fsTimer);
      if (fs) return;
      fsTimer = setTimeout(() => {
        if (document.hidden || isInFullscreen()) return;
        const vv = window.visualViewport;
        const keyboardOpen = Boolean(vv && vv.height < window.innerHeight * 0.85);
        if (touch && (keyboardOpen || isFocusInExam(iframeRef.current))) return;
        violation('exit_fullscreen', 'Keluar dari mode layar penuh', { severe: true });
      }, 700);
    };
    on(document, 'fullscreenchange', onFullscreen);
    on(document, 'webkitfullscreenchange', onFullscreen);
    cleanups.push(() => clearTimeout(fsTimer));

    // ---------------------------------------------------------------
    // 4. Ukuran jendela / layar terpisah (split-screen) / jendela mengambang
    // ---------------------------------------------------------------
    let resizeTimer;
    let lastW = window.innerWidth;
    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (document.hidden) return;
        const w = window.innerWidth;
        const h = window.innerHeight;
        const sw = window.screen.availWidth || window.screen.width || w;
        const sh = window.screen.availHeight || window.screen.height || h;
        const widthChanged = Math.abs(w - lastW) >= 20;
        lastW = w;

        if (touch) {
          // Keyboard virtual hanya memperkecil tinggi saat siswa mengetik di soal → bukan pelanggaran
          if (isFocusInExam(iframeRef.current)) return;
          const landscape = w > h;
          const splitSide = w < sw * 0.7;
          // Pada mode lanskap tinggi memang kecil, jadi cek tinggi hanya saat potret
          const splitTopBottom = !landscape && h < sh * 0.6;
          if (splitSide || splitTopBottom) {
            violation('split_screen', 'Layar terpisah / jendela mengambang terdeteksi', { severe: true });
          }
          return;
        }

        if (isInFullscreen() || !widthChanged) return;
        violation('window_resize', 'Ukuran jendela ujian diubah', { severe: true });
      }, 450);
    };
    on(window, 'resize', onResize);
    cleanups.push(() => clearTimeout(resizeTimer));

    // ---------------------------------------------------------------
    // 5. Salin / tempel / potong di halaman ujian
    // ---------------------------------------------------------------
    if (!copyPasteAllowed) {
      const onCopy = (e) => {
        e.preventDefault();
        e.clipboardData?.setData('text/plain', '');
        violation('copy_paste', e.type === 'cut' ? 'Mencoba memotong teks' : 'Mencoba menyalin teks');
      };
      const onPaste = (e) => {
        e.preventDefault();
        violation('copy_paste', 'Mencoba menempel teks');
      };
      on(document, 'copy', onCopy, true);
      on(document, 'cut', onCopy, true);
      on(document, 'paste', onPaste, true);

      // Seleksi teks, seret, klik kanan & tekan lama: CUKUP DICEGAH (tidak dihitung pelanggaran),
      // karena di luar iframe tidak ada isi soal yang bisa disalin dan sering terjadi tak sengaja.
      const clearSelection = () => window.getSelection?.()?.removeAllRanges();
      on(document, 'selectstart', (e) => {
        if (!isEditable(e.target)) {
          e.preventDefault();
          clearSelection();
        }
      }, true);
      on(document, 'dragstart', (e) => {
        if (!isEditable(e.target)) e.preventDefault();
      }, true);
      on(document, 'contextmenu', (e) => {
        if (!isEditable(e.target)) {
          e.preventDefault();
          clearSelection();
        }
      }, true);
    }

    // ---------------------------------------------------------------
    // 6. Pintasan keyboard: cari teks, cetak, simpan, sumber, DevTools, screenshot
    // ---------------------------------------------------------------
    const onKeyDown = (e) => {
      const key = (e.key || '').toLowerCase();
      const mod = e.ctrlKey || e.metaKey;

      if (mod && !e.shiftKey && ['c', 'v', 'x'].includes(key) && !copyPasteAllowed) {
        e.preventDefault();
        violation('copy_paste', `Pintasan salin/tempel (Ctrl+${key.toUpperCase()})`);
        return;
      }
      if (mod && key === 'a' && !isEditable(e.target)) {
        e.preventDefault();
        return;
      }
      if ((mod && (key === 'f' || key === 'g')) || key === 'f3') {
        e.preventDefault();
        violation('text_search', 'Mencoba mencari teks (Ctrl+F)');
        return;
      }
      if (mod && key === 'p') {
        e.preventDefault();
        violation('other', 'Mencoba mencetak halaman ujian (Ctrl+P)', { severe: true });
        return;
      }
      if (mod && (key === 's' || key === 'u')) {
        e.preventDefault();
        violation('other', key === 's' ? 'Mencoba menyimpan halaman ujian' : 'Mencoba melihat sumber halaman');
        return;
      }
      if (key === 'f12' || (mod && e.shiftKey && ['i', 'j', 'c'].includes(key))) {
        e.preventDefault();
        violation('other', 'Mencoba membuka alat pengembang (DevTools)', { severe: true });
        return;
      }
      // Screenshot macOS: Cmd+Shift+3/4/5 (tidak bisa dicegah, hanya dicatat)
      if (e.metaKey && e.shiftKey && ['3', '4', '5'].includes(key)) {
        violation('screen_capture', 'Pintasan tangkapan layar (Cmd+Shift+3/4/5)', { severe: true });
      }
    };
    on(document, 'keydown', onKeyDown, true);

    // PrintScreen hanya muncul di keyup pada banyak browser
    const onKeyUp = (e) => {
      if ((e.key || '') === 'PrintScreen') {
        navigator.clipboard?.writeText?.('').catch(() => {});
        violation('screen_capture', 'Menekan tombol Print Screen', { severe: true });
      }
    };
    on(document, 'keyup', onKeyUp, true);

    // ---------------------------------------------------------------
    // 7. Cetak halaman (menu browser) — isi ujian juga disembunyikan lewat CSS @media print
    // ---------------------------------------------------------------
    on(window, 'beforeprint', () => violation('other', 'Mencoba mencetak halaman ujian', { severe: true }));

    // ---------------------------------------------------------------
    // 8. Tombol kembali browser & menutup halaman tidak sengaja
    // ---------------------------------------------------------------
    try {
      window.history.pushState({ cbtExamGuard: true }, '', window.location.href);
    } catch {
      // abaikan
    }
    const onPopState = () => {
      try {
        window.history.pushState({ cbtExamGuard: true }, '', window.location.href);
      } catch {
        // abaikan
      }
      cb.current.onInfo?.('Tombol kembali dinonaktifkan selama ujian berlangsung.');
    };
    on(window, 'popstate', onPopState);
    on(window, 'beforeunload', (e) => {
      e.preventDefault();
      e.returnValue = '';
    });

    // ---------------------------------------------------------------
    // 9. Monitor tambahan (Chrome/Edge: screen.isExtended)
    // ---------------------------------------------------------------
    let extendedReported = false;
    const checkScreens = () => {
      if (window.screen?.isExtended && !extendedReported) {
        extendedReported = true;
        violation('other', 'Monitor tambahan terdeteksi (layar ganda)', { severe: true });
      } else if (!window.screen?.isExtended) {
        extendedReported = false;
      }
    };
    checkScreens();
    if (window.screen?.addEventListener) on(window.screen, 'change', checkScreens);

    // ---------------------------------------------------------------
    // 10. Layar tetap menyala selama ujian (Wake Lock), dipasang ulang saat kembali
    // ---------------------------------------------------------------
    let wakeLock = null;
    const requestWakeLock = async () => {
      try {
        if ('wakeLock' in navigator && document.visibilityState === 'visible') {
          wakeLock = await navigator.wakeLock.request('screen');
        }
      } catch {
        // tidak didukung / ditolak
      }
    };
    requestWakeLock();
    on(document, 'visibilitychange', requestWakeLock);
    cleanups.push(() => wakeLock?.release?.().catch?.(() => {}));

    return () => cleanups.forEach((fn) => fn());
  }, [active, copyPasteAllowed, iframeRef]);
}
