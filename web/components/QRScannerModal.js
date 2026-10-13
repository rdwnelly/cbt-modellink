'use client';

import { useState, useEffect, useRef } from 'react';
import { Camera, X, AlertCircle } from 'lucide-react';

export default function QRScannerModal({ isOpen, onClose, onScanSuccess }) {
  const [cameraError, setCameraError] = useState('');
  const [scanning, setScanning] = useState(false);
  const scannerRef = useRef(null);
  const isStartedRef = useRef(false);
  // Ref ke handler terbaru agar callback kamera tidak memakai closure usang
  const onDecodedRef = useRef(() => {});

  useEffect(() => {
    if (!isOpen) return;

    let html5QrCodeInstance = null;
    let cancelled = false;

    const startScanner = async () => {
      setCameraError('');
      setScanning(true);
      try {
        const { Html5Qrcode } = await import('html5-qrcode');

        if (cancelled || !document.getElementById('qr-reader')) return;

        html5QrCodeInstance = new Html5Qrcode('qr-reader');
        scannerRef.current = html5QrCodeInstance;

        const config = {
          fps: 15,
          qrbox: { width: 240, height: 240 },
          aspectRatio: 1.0,
        };

        await html5QrCodeInstance.start(
          { facingMode: 'environment' }, // Gunakan kamera belakang
          config,
          (decodedText) => {
            // Berhasil scan!
            onDecodedRef.current(decodedText);
          },
          () => {
            // Parsing frame error (normal jika belum ada QR di depan kamera)
          }
        );

        isStartedRef.current = true;

        // Modal sudah ditutup saat kamera masih menyala -> matikan agar kamera tidak tertinggal aktif
        if (cancelled) {
          isStartedRef.current = false;
          html5QrCodeInstance.stop().then(() => html5QrCodeInstance.clear()).catch(() => {});
        }
      } catch (err) {
        if (cancelled) return;
        console.warn('Gagal memulai scanner kamera:', err);
        setCameraError(
          'Tidak dapat mengakses kamera. Pastikan izin kamera telah diberikan di browser atau masukkan kode ujian secara manual.'
        );
        setScanning(false);
      }
    };

    // Delay sedikit agar DOM div reader ter-mount
    const timeout = setTimeout(startScanner, 150);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
      const scanner = scannerRef.current;
      if (scanner && isStartedRef.current) {
        scanner
          .stop()
          .then(() => scanner.clear())
          .catch(() => {});
        isStartedRef.current = false;
      }
    };
  }, [isOpen]);

  const handleDecodedText = (text) => {
    if (!text) return;

    // Haptic vibration feedback saat scan sukses
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(100);
    }

    let code = text.trim();

    // Jika hasil scan berupa URL (misal https://.../masuk-ujian?code=ABC123)
    try {
      if (code.includes('?')) {
        const url = new URL(code, 'http://dummy.com');
        const paramCode = url.searchParams.get('code') || url.searchParams.get('examCode');
        if (paramCode) {
          code = paramCode;
        }
      }
    } catch (e) {
      // Abaikan jika bukan URL standar
    }

    // Bersihkan karakter
    code = code.replace(/[^A-Za-z0-9]/g, '').toUpperCase();

    if (code.length >= 4) {
      // Hentikan kamera
      if (scannerRef.current && isStartedRef.current) {
        scannerRef.current
          .stop()
          .then(() => scannerRef.current.clear())
          .catch(() => {});
        isStartedRef.current = false;
      }

      onScanSuccess(code);
      onClose();
    }
  };

  useEffect(() => {
    onDecodedRef.current = handleDecodedText;
  });

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        backgroundColor: 'rgba(15, 23, 42, 0.8)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '440px',
          backgroundColor: '#ffffff',
          borderRadius: '24px',
          padding: '24px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          position: 'relative',
        }}
      >
        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold bg-slate-100 text-slate-500 hover:bg-slate-200 transition-colors cursor-pointer"
          style={{ position: 'absolute', top: '16px', right: '16px' }}
        >
          <X className="w-4 h-4" />
        </button>

        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider mb-2 bg-sky-50 text-sky-700">
          <Camera className="w-3.5 h-3.5" />
          <span>Pemindai Kamera</span>
        </div>
        <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', marginBottom: '6px' }}>
          Scan QR Code Ujian
        </h3>
        <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '16px' }}>
          Arahkan kamera ke QR Code yang ditampilkan pengawas di depan kelas
        </p>

        {/* Camera Viewport */}
        <div
          style={{
            width: '100%',
            maxWidth: '300px',
            minHeight: '260px',
            backgroundColor: '#0f172a',
            borderRadius: '16px',
            overflow: 'hidden',
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div id="qr-reader" style={{ width: '100%' }}></div>

          {cameraError && (
            <div style={{ padding: '20px', color: '#fca5a5', fontSize: '0.85rem' }}>
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '8px' }}>
                <AlertCircle className="w-8 h-8 text-rose-400" />
              </div>
              <p>{cameraError}</p>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 inline-flex items-center gap-1.5 px-6 py-2 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
          <span>Tutup & Ketik Manual</span>
        </button>
      </div>
    </div>
  );
}
