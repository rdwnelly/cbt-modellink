'use client';

import { useRef, useState } from 'react';
import { ImagePlus, Trash2, RefreshCw } from 'lucide-react';
import { MAX_LOGO_DATA_URL_LENGTH } from '@/lib/examCard';
import styles from '../kartu.module.css';

const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_FILE_BYTES = 5 * 1024 * 1024; // berkas asli; nanti diperkecil
const MAX_SIDE_PX = 320; // logo di kartu ±1 cm → 320 px ≈ 770 dpi, tetap tajam saat dicetak

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Gambar tidak dapat dibaca.'));
    };
    img.src = url;
  });
}

/**
 * Perkecil gambar ke maks. 320 px di browser lalu ubah ke data URL.
 * PNG dipertahankan (latar transparan); bila masih terlalu besar, turun ke WebP lalu JPEG.
 */
async function toLogoDataUrl(file) {
  const img = await loadImage(file);
  const scale = Math.min(1, MAX_SIDE_PX / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);

  let dataUrl = canvas.toDataURL('image/png');
  if (dataUrl.length > MAX_LOGO_DATA_URL_LENGTH) {
    const webp = canvas.toDataURL('image/webp', 0.9);
    // Browser tanpa dukungan WebP mengembalikan PNG; pakai hanya bila benar WebP & lebih kecil
    if (webp.startsWith('data:image/webp') && webp.length < dataUrl.length) dataUrl = webp;
  }
  if (dataUrl.length > MAX_LOGO_DATA_URL_LENGTH) {
    // JPEG tidak mendukung transparansi → beri latar putih agar tidak menjadi hitam
    const flat = document.createElement('canvas');
    flat.width = w;
    flat.height = h;
    const fctx = flat.getContext('2d');
    fctx.fillStyle = '#fff';
    fctx.fillRect(0, 0, w, h);
    fctx.drawImage(canvas, 0, 0);
    dataUrl = flat.toDataURL('image/jpeg', 0.88);
  }
  return dataUrl;
}

export default function LogoUploader({ label, value, onChange }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (file) => {
    setError('');
    if (!file) return;
    if (!ACCEPTED.includes(file.type)) {
      setError('Gunakan gambar PNG, JPG, atau WebP.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError('Berkas terlalu besar (maks. 5 MB).');
      return;
    }
    setBusy(true);
    try {
      const dataUrl = await toLogoDataUrl(file);
      if (dataUrl.length > MAX_LOGO_DATA_URL_LENGTH) {
        setError('Logo terlalu rumit untuk diperkecil. Coba gambar yang lebih sederhana.');
        return;
      }
      onChange(dataUrl);
    } catch (err) {
      setError(err.message || 'Gagal memproses gambar.');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className={styles.logoUpload}>
      <div className={styles.logoThumb} aria-hidden={!value}>
        {value ? (
          // Data URL logo unggahan pengguna
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt={`Pratinjau ${label}`} />
        ) : (
          <ImagePlus className="w-6 h-6" />
        )}
      </div>
      <div className={styles.logoUploadBody}>
        <span className={styles.logoUploadHint}>
          {value ? 'Logo sekolah terpasang' : 'PNG/JPG/WebP, latar transparan lebih baik'}
        </span>
        <div className={styles.logoUploadActions}>
          <button
            type="button"
            className="btn btn--secondary btn--sm inline-flex items-center gap-1.5"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
          >
            {busy ? (
              <span className="spinner spinner--sm" />
            ) : value ? (
              <RefreshCw className="w-3.5 h-3.5" />
            ) : (
              <ImagePlus className="w-3.5 h-3.5" />
            )}
            <span>{busy ? 'Memproses…' : value ? 'Ganti' : 'Unggah Logo'}</span>
          </button>
          {value && (
            <button
              type="button"
              className="btn btn--ghost btn--sm inline-flex items-center gap-1.5"
              onClick={() => onChange('')}
              disabled={busy}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus</span>
            </button>
          )}
        </div>
        {error && <span className={styles.logoUploadError}>{error}</span>}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED.join(',')}
        hidden
        onChange={(e) => handleFile(e.target.files?.[0])}
        aria-label={`Unggah ${label}`}
      />
    </div>
  );
}
