'use client';

import { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import { QrCode, Maximize2, Minimize2, X, Copy, Check, Download } from 'lucide-react';

export default function QRCodeModal({ isOpen, onClose, session }) {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [isProjectorMode, setIsProjectorMode] = useState(false);
  const [copied, setCopied] = useState(false);
  const modalRef = useRef(null);

  const examCode = session?.exam_code || '';
  const title = session?.title || 'Ujian CBT E School';
  const duration = session?.duration_minutes || 60;

  // Generate QR Code data URL
  useEffect(() => {
    if (!isOpen || !examCode) return;

    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const joinUrl = `${origin}/masuk-ujian?code=${examCode}`;

    QRCode.toDataURL(joinUrl, {
      width: 480,
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
      errorCorrectionLevel: 'H',
    })
      .then((url) => setQrDataUrl(url))
      .catch((err) => console.error('Error generating QR code:', err));
  }, [isOpen, examCode]);

  if (!isOpen || !session) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const joinUrl = `${origin}/masuk-ujian?code=${examCode}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (e) {
      console.warn('Gagal menyalin tautan:', e);
    }
  };

  const handleDownloadQR = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `QR_Ujian_${examCode}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const toggleProjectorMode = () => {
    setIsProjectorMode(!isProjectorMode);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        backgroundColor: isProjectorMode ? '#0f172a' : 'rgba(15, 23, 42, 0.75)',
        backdropFilter: isProjectorMode ? 'none' : 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: isProjectorMode ? 0 : '16px',
        transition: 'all 200ms ease',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isProjectorMode) onClose();
      }}
    >
      <div
        ref={modalRef}
        style={{
          width: isProjectorMode ? '100vw' : '100%',
          maxWidth: isProjectorMode ? '100vw' : '520px',
          height: isProjectorMode ? '100vh' : 'auto',
          backgroundColor: isProjectorMode ? '#0f172a' : '#ffffff',
          color: isProjectorMode ? '#f8fafc' : '#0f172a',
          borderRadius: isProjectorMode ? 0 : '24px',
          padding: isProjectorMode ? '32px 24px' : '28px 24px',
          boxShadow: isProjectorMode ? 'none' : '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          position: 'relative',
          overflowY: 'auto',
        }}
      >
        {/* Close & Mode Buttons */}
        <div
          style={{
            position: 'absolute',
            top: '16px',
            right: '16px',
            display: 'flex',
            gap: '8px',
            zIndex: 10,
          }}
        >
          <button
            type="button"
            onClick={toggleProjectorMode}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer"
            style={{
              backgroundColor: isProjectorMode ? '#334155' : '#f1f5f9',
              color: isProjectorMode ? '#ffffff' : '#334155',
              border: '1px solid ' + (isProjectorMode ? '#475569' : '#cbd5e1'),
            }}
            title={isProjectorMode ? 'Keluar Mode Proyektor' : 'Mode Layar Penuh Proyektor'}
          >
            {isProjectorMode ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Perkecil</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Mode Proyektor</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-colors cursor-pointer"
            style={{
              backgroundColor: isProjectorMode ? '#334155' : '#f1f5f9',
              color: isProjectorMode ? '#ffffff' : '#64748b',
            }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Header */}
        <div style={{ marginBottom: isProjectorMode ? '20px' : '16px', maxWidth: '420px' }}>
          <div
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider mb-2"
            style={{
              backgroundColor: isProjectorMode ? 'rgba(56, 189, 248, 0.15)' : '#e0f2fe',
              color: isProjectorMode ? '#38bdf8' : '#0284c7',
            }}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Scan QR Masuk Ujian Cepat</span>
          </div>
          <h2
            style={{
              fontSize: isProjectorMode ? '1.875rem' : '1.35rem',
              fontWeight: 800,
              lineHeight: 1.25,
              color: isProjectorMode ? '#ffffff' : '#0f172a',
            }}
          >
            {title}
          </h2>
          <p
            style={{
              fontSize: isProjectorMode ? '1rem' : '0.85rem',
              color: isProjectorMode ? '#94a3b8' : '#64748b',
              marginTop: '4px',
            }}
          >
            Arahkan kamera HP ke QR Code di bawah untuk langsung mulai ujian tanpa ketik kode
          </p>
        </div>

        {/* QR Code Container */}
        <div
          style={{
            padding: isProjectorMode ? '20px' : '12px',
            backgroundColor: '#ffffff',
            borderRadius: '20px',
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
            marginBottom: isProjectorMode ? '24px' : '16px',
            border: '2px solid #e2e8f0',
          }}
        >
          {qrDataUrl ? (
            // Data URL / URL logo kustom untuk cetak; next/image tidak mendukung sumber ini tanpa konfigurasi
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={qrDataUrl}
              alt={`QR Code ${examCode}`}
              style={{
                width: isProjectorMode ? '340px' : '230px',
                height: isProjectorMode ? '340px' : '230px',
                display: 'block',
                borderRadius: '12px',
              }}
            />
          ) : (
            <div
              style={{
                width: '230px',
                height: '230px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <div className="spinner"></div>
            </div>
          )}
        </div>

        {/* Big Exam Code Card */}
        <div
          style={{
            backgroundColor: isProjectorMode ? 'rgba(30, 41, 59, 0.8)' : '#f8fafc',
            border: isProjectorMode ? '1.5px solid #334155' : '1.5px solid #e2e8f0',
            borderRadius: '16px',
            padding: isProjectorMode ? '14px 28px' : '10px 20px',
            marginBottom: isProjectorMode ? '24px' : '16px',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <div style={{ textAlign: 'left' }}>
            <div
              style={{
                fontSize: '0.65rem',
                fontWeight: 700,
                color: isProjectorMode ? '#94a3b8' : '#64748b',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
              }}
            >
              Kode Ujian Alternatif
            </div>
            <div
              style={{
                fontSize: isProjectorMode ? '2rem' : '1.5rem',
                fontWeight: 900,
                letterSpacing: '0.15em',
                color: isProjectorMode ? '#38bdf8' : '#0284c7',
                lineHeight: 1.1,
              }}
            >
              {examCode}
            </div>
          </div>
          <div
            style={{
              paddingLeft: '12px',
              borderLeft: isProjectorMode ? '1px solid #334155' : '1px solid #e2e8f0',
              fontSize: '0.75rem',
              color: isProjectorMode ? '#cbd5e1' : '#64748b',
              fontWeight: 600,
            }}
          >
            Durasi: <strong>{duration} Menit</strong>
          </div>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'center' }}>
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-xs"
            style={{
              backgroundColor: copied ? '#10b981' : '#0284c7',
              color: '#ffffff',
            }}
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Tautan Disalin!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Salin Tautan Ujian</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDownloadQR}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-xs"
            style={{
              backgroundColor: isProjectorMode ? '#334155' : '#f1f5f9',
              color: isProjectorMode ? '#f8fafc' : '#334155',
              border: isProjectorMode ? '1px solid #475569' : '1px solid #cbd5e1',
            }}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Unduh Gambar QR (.png)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
