'use client';

import { useState, useEffect, useRef, useSyncExternalStore } from 'react';
import {
  Smartphone,
  Download,
  X,
  Share2,
  MoreVertical,
  CheckCircle2,
  ShieldCheck,
  Zap,
  Laptop,
} from 'lucide-react';

const DISMISS_KEY = 'cbt_install_banner_dismissed_at';
const DISMISS_DAYS = 3;

function isMobileDevice() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isMobileUA = /Android|iPhone|iPad|iPod|Mobile|webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const isSmallScreen = typeof window !== 'undefined' && window.innerWidth <= 768;
  return isMobileUA || isSmallScreen;
}

function isInWebView() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /wv|WebView/i.test(ua) || (/iPhone|iPad|iPod/.test(ua) && !/Safari/i.test(ua));
}

function isIOS() {
  if (typeof navigator === 'undefined') return false;
  return /iPhone|iPad|iPod/i.test(navigator.userAgent);
}

function isStandalone() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

function wasDismissedRecently() {
  if (typeof localStorage === 'undefined') return false;
  try {
    const ts = localStorage.getItem(DISMISS_KEY);
    if (!ts) return false;
    const elapsed = Date.now() - parseInt(ts, 10);
    return elapsed < DISMISS_DAYS * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

// Tidak ada sumber eksternal yang perlu di-subscribe; hanya untuk membedakan server vs browser
const subscribeNoop = () => () => {};

export default function InstallAppBanner({
  isOpen,
  onClose,
  autoShow = true,
  showFloatingButton = true,
}) {
  // true hanya di browser setelah hidrasi (server & render pertama = false), tanpa setState di effect
  const mounted = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const [showPopup, setShowPopup] = useState(isOpen === true);
  const [showGuide, setShowGuide] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [installedByEvent, setInstalledByEvent] = useState(false);

  // Info perangkat dihitung saat render; aman dari selisih hidrasi karena hanya dibaca setelah mounted
  const isMobile = mounted && isMobileDevice();
  const isIOSDevice = mounted && isIOS();
  const isInstalled = installedByEvent || (mounted && (isStandalone() || isInWebView()));

  // Simpan onClose terbaru di ref: induk biasanya mengirim fungsi baru tiap render
  // (mis. onClose={() => ...}), dan itu tidak boleh membuat listener dipasang ulang.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  // Mode terkendali: ikuti prop isOpen. Disesuaikan saat render, bukan di dalam effect.
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (typeof isOpen === 'boolean') {
      setShowPopup(isOpen);
      if (isOpen) setShowGuide(false);
    }
  }

  useEffect(() => {
    // Tangkap event PWA beforeinstallprompt di Android Chrome / Desktop Chrome
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    // Tangkap event saat aplikasi selesai di-install
    const handleAppInstalled = () => {
      setInstalledByEvent(true);
      setShowPopup(false);
      setDeferredPrompt(null);
      onCloseRef.current?.();
    };

    // Dengarkan custom event jika ada tombol eksternal yang memicu
    const handleExternalTrigger = () => {
      setShowPopup(true);
      setShowGuide(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('open-install-app-popup', handleExternalTrigger);

    // Munculkan popup otomatis di mobile jika autoShow aktif dan belum di-dismiss baru-baru ini
    let timer;
    if (autoShow && isMobileDevice() && !wasDismissedRecently() && !isStandalone() && !isInWebView()) {
      timer = setTimeout(() => setShowPopup(true), 1200);
    }

    return () => {
      clearTimeout(timer);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('open-install-app-popup', handleExternalTrigger);
    };
  }, [autoShow]);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setShowPopup(false);
        if (onClose) onClose();
        try {
          localStorage.setItem(DISMISS_KEY, String(Date.now()));
        } catch {}
      }
      setDeferredPrompt(null);
    } else {
      // Jika browser tidak support event otomatis, tampilkan petunjuk manual
      setShowGuide(true);
    }
  };

  const handleDismiss = () => {
    setShowPopup(false);
    setShowGuide(false);
    if (onClose) onClose();
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {}
  };

  const handleOpenManual = () => {
    setShowPopup(true);
    setShowGuide(false);
  };

  if (!mounted) {
    return null;
  }

  return (
    <>
      {/* Floating Trigger Button (hanya di mobile saat popup tertutup dan showFloatingButton aktif) */}
      {showFloatingButton && isMobile && !showPopup && !isInstalled && (
        <div
          style={{
            position: 'fixed',
            bottom: '20px',
            right: '16px',
            zIndex: 9990,
            animation: 'fadeIn 300ms ease-out',
          }}
        >
          <button
            type="button"
            onClick={handleOpenManual}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 16px',
              borderRadius: '9999px',
              background: 'linear-gradient(135deg, #0284c7, #0ea5e9)',
              color: '#ffffff',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              boxShadow: '0 8px 24px rgba(2, 132, 199, 0.4), 0 2px 6px rgba(0, 0, 0, 0.1)',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              transition: 'all 200ms ease',
            }}
          >
            <Download size={16} strokeWidth={2.5} />
            <span>Install Aplikasi</span>
          </button>
        </div>
      )}

      {/* Modal Popup Install Aplikasi */}
      {showPopup && (
        <>
          {/* Backdrop Gelap */}
          <div
            onClick={handleDismiss}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(15, 23, 42, 0.65)',
              backdropFilter: 'blur(4px)',
              WebkitBackdropFilter: 'blur(4px)',
              zIndex: 9998,
              animation: 'fadeIn 250ms ease-out',
            }}
          />

          {/* Modal / Bottom Sheet Container */}
          <div
            style={{
              position: 'fixed',
              bottom: 0,
              left: 0,
              right: 0,
              zIndex: 9999,
              padding: '0 12px 16px',
              display: 'flex',
              justifyContent: 'center',
            }}
          >
            <div
              style={{
                width: '100%',
                maxWidth: '460px',
                background: '#ffffff',
                borderRadius: '24px',
                padding: '22px 20px 20px',
                boxShadow: '0 -10px 40px rgba(0, 0, 0, 0.2), 0 0 0 1px rgba(0, 0, 0, 0.05)',
                animation: 'slideUpSheet 350ms cubic-bezier(0.16, 1, 0.3, 1)',
                color: '#0f172a',
                fontFamily: 'inherit',
              }}
            >
              {/* Header */}
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div
                    style={{
                      width: '48px',
                      height: '48px',
                      borderRadius: '14px',
                      background: 'linear-gradient(135deg, #0284c7 0%, #14b8a6 100%)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 4px 12px rgba(2, 132, 199, 0.25)',
                      flexShrink: 0,
                    }}
                  >
                    {isMobile ? (
                      <Smartphone size={24} color="#ffffff" strokeWidth={2.2} />
                    ) : (
                      <Laptop size={24} color="#ffffff" strokeWidth={2.2} />
                    )}
                  </div>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: '#0f172a', lineHeight: 1.25 }}>
                      Pasang Aplikasi CBT
                    </h3>
                    <p style={{ margin: '3px 0 0', fontSize: '13px', color: '#64748b' }}>
                      CBT E School • Siap Ujian Siswa
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleDismiss}
                  aria-label="Tutup popup"
                  style={{
                    background: '#f1f5f9',
                    border: 'none',
                    borderRadius: '50%',
                    width: '32px',
                    height: '32px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    color: '#64748b',
                    padding: 0,
                    transition: 'background 150ms ease',
                  }}
                >
                  <X size={18} />
                </button>
              </div>

              {!showGuide ? (
                <>
                  {/* Penjelasan Singkat */}
                  <p style={{ margin: '0 0 16px', fontSize: '13.5px', color: '#475569', lineHeight: 1.5 }}>
                    {isMobile
                      ? 'Install aplikasi langsung ke layar utama HP Anda untuk akses ujian yang lebih cepat, stabil, dan layar penuh tanpa gangguan browser.'
                      : 'Pasang aplikasi CBT E School di perangkat Anda untuk akses ujian yang cepat, praktis, dan tampilan mandiri.'}
                  </p>

                  {/* Fitur / Benefit Pills */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '8px',
                      marginBottom: '18px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '9px 12px',
                        borderRadius: '12px',
                        background: '#f0f9ff',
                        color: '#0369a1',
                        fontSize: '12.5px',
                        fontWeight: 600,
                      }}
                    >
                      <ShieldCheck size={16} color="#0284c7" />
                      <span>Mode Ujian Aman</span>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '9px 12px',
                        borderRadius: '12px',
                        background: '#f0fdf4',
                        color: '#15803d',
                        fontSize: '12.5px',
                        fontWeight: 600,
                      }}
                    >
                      <Zap size={16} color="#16a34a" />
                      <span>Akses Lebih Cepat</span>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '9px 12px',
                        borderRadius: '12px',
                        background: '#faf5ff',
                        color: '#7e22ce',
                        fontSize: '12.5px',
                        fontWeight: 600,
                      }}
                    >
                      <CheckCircle2 size={16} color="#9333ea" />
                      <span>Layar Penuh (Full)</span>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '9px 12px',
                        borderRadius: '12px',
                        background: '#fff7ed',
                        color: '#c2410c',
                        fontSize: '12.5px',
                        fontWeight: 600,
                      }}
                    >
                      <Smartphone size={16} color="#ea580c" />
                      <span>Hemat Kuota</span>
                    </div>
                  </div>

                  {/* Tombol Aksi */}
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button
                      type="button"
                      onClick={handleDismiss}
                      style={{
                        flex: '1',
                        padding: '12px 16px',
                        borderRadius: '14px',
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        color: '#64748b',
                        fontSize: '14px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Nanti Saja
                    </button>

                    <button
                      type="button"
                      onClick={handleInstallClick}
                      style={{
                        flex: '1.6',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        padding: '12px 18px',
                        borderRadius: '14px',
                        background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                        color: '#ffffff',
                        border: 'none',
                        fontSize: '14px',
                        fontWeight: 700,
                        boxShadow: '0 4px 14px rgba(2, 132, 199, 0.35)',
                        cursor: 'pointer',
                      }}
                    >
                      <Download size={18} strokeWidth={2.5} />
                      <span>{deferredPrompt ? 'Install Aplikasi' : 'Cara Pasang'}</span>
                    </button>
                  </div>
                </>
              ) : (
                /* Tampilan Panduan Pasang Manual */
                <div style={{ animation: 'fadeIn 200ms ease-out' }}>
                  <div
                    style={{
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: '16px',
                      padding: '14px 16px',
                      marginBottom: '16px',
                    }}
                  >
                    <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a', marginBottom: '10px' }}>
                      {isIOSDevice
                        ? '📱 Cara Pasang di iPhone / iPad (Safari):'
                        : isMobile
                        ? '📱 Cara Pasang di HP Android (Chrome / Browser):'
                        : '💻 Cara Pasang di Laptop / Komputer:'}
                    </div>

                    {isIOSDevice ? (
                      <ol style={{ margin: 0, paddingLeft: '20px', fontSize: '13px', color: '#334155', lineHeight: 1.6 }}>
                        <li style={{ marginBottom: '6px' }}>
                          Ketuk tombol <strong>Bagikan (Share)</strong> <Share2 size={13} style={{ display: 'inline', verticalAlign: 'middle', color: '#0284c7' }} /> di bagian bawah layar.
                        </li>
                        <li style={{ marginBottom: '6px' }}>
                          Gulir ke bawah dan pilih <strong>&quot;Tambahkan ke Layar Utama&quot;</strong>.
                        </li>
                        <li>
                          Ketuk <strong>&quot;Tambah&quot;</strong> di pojok kanan atas.
                        </li>
                      </ol>
                    ) : isMobile ? (
                      <ol style={{ margin: 0, paddingLeft: '20px', fontSize: '13px', color: '#334155', lineHeight: 1.6 }}>
                        <li style={{ marginBottom: '6px' }}>
                          Ketuk ikon menu titik tiga <MoreVertical size={13} style={{ display: 'inline', verticalAlign: 'middle', color: '#0284c7' }} /> di pojok kanan atas browser.
                        </li>
                        <li style={{ marginBottom: '6px' }}>
                          Pilih opsi <strong>&quot;Instal aplikasi&quot;</strong> atau <strong>&quot;Tambahkan ke Layar Utama&quot;</strong>.
                        </li>
                        <li>
                          Konfirmasi dengan ketuk <strong>&quot;Instal&quot;</strong>.
                        </li>
                      </ol>
                    ) : (
                      <ol style={{ margin: 0, paddingLeft: '20px', fontSize: '13px', color: '#334155', lineHeight: 1.6 }}>
                        <li style={{ marginBottom: '6px' }}>
                          Klik ikon <strong>Install Aplikasi (📥)</strong> pada bilah alamat URL di kanan atas browser Chrome / Edge.
                        </li>
                        <li style={{ marginBottom: '6px' }}>
                          Atau klik menu titik tiga (⋮) &gt; <strong>Simpan dan bagikan</strong> &gt; <strong>Pasang CBT E School</strong>.
                        </li>
                        <li>
                          Aplikasi siap dibuka langsung dari desktop atau taskbar.
                        </li>
                      </ol>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button
                      type="button"
                      onClick={() => setShowGuide(false)}
                      style={{
                        flex: '1',
                        padding: '12px 16px',
                        borderRadius: '14px',
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        color: '#64748b',
                        fontSize: '14px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Kembali
                    </button>
                    <button
                      type="button"
                      onClick={handleDismiss}
                      style={{
                        flex: '1.2',
                        padding: '12px 16px',
                        borderRadius: '14px',
                        background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                        color: '#ffffff',
                        border: 'none',
                        fontSize: '14px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      Mengerti
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Keyframe Styling */}
      <style jsx global>{`
        @keyframes slideUpSheet {
          from {
            opacity: 0;
            transform: translateY(100%);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </>
  );
}
