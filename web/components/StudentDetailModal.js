'use client';

import { useEffect, useRef, useState } from 'react';
import {
  X,
  Clock,
  AlertTriangle,
  CheckCircle2,
  LogIn,
  Activity,
  Flag,
  ShieldCheck,
} from 'lucide-react';
import ViolationIcon from '@/components/ViolationIcon';
import DeviceIcon from '@/components/DeviceIcon';
import { STUDENT_STATUS_LABELS, VIOLATION_LABELS } from '@/lib/constants';
import { formatDateTime, formatRelativeTime, formatTime, getInitials } from '@/lib/utils';
import styles from './StudentDetailModal.module.css';

// Rona popup mengikuti status siswa (sama dengan arti warna di seluruh aplikasi)
const STATUS_TONE = {
  locked: 'danger',
  disconnected: 'warning',
  active: 'success',
  joined: 'success',
  completed: 'primary',
};

const DEVICE_LABEL = { android: 'Aplikasi Android', ios: 'Aplikasi iOS' };

/**
 * Popup detail peserta ujian — dipakai di semua tempat peserta bisa diklik
 * (Live Dashboard, Laporan, daftar peserta di Sesi Ujian).
 *
 * Props:
 *  - student      : baris student_sessions (minimal id + student_name)
 *  - onClose      : menutup popup
 *  - statusKey    : status tampilan (mis. 'disconnected'); bawaan student.status
 *  - violations   : daftar pelanggaran sesi; bila tidak diberikan dan ada
 *                   `sessionId`, data dimuat sendiri dari /api/sesi/[id]
 *  - resetLogs    : catatan aksi pengawas (opsional)
 *  - sessionId    : id sesi ujian, untuk memuat data yang belum tersedia
 *  - actions      : tombol aksi pengawas (opsional), tampil di bawah header
 *  - zIndex       : lapisan popup bila dibuka di atas laci/panel lain (opsional)
 */
export default function StudentDetailModal({
  student,
  onClose,
  statusKey,
  violations,
  resetLogs,
  sessionId,
  actions,
  zIndex,
}) {
  const closeRef = useRef(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  // Data lengkap yang dimuat sendiri (hanya bila pemanggil tidak menyediakannya)
  const needsFetch = violations === undefined && Boolean(sessionId);
  const [fetched, setFetched] = useState(null);
  const [fetchError, setFetchError] = useState('');

  useEffect(() => {
    if (!needsFetch) return undefined;
    let cancelled = false;
    fetch(`/api/sesi/${sessionId}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Gagal memuat detail'))))
      .then(({ session }) => {
        if (!cancelled) setFetched(session || null);
      })
      .catch(() => {
        if (!cancelled) setFetchError('Riwayat lengkap tidak dapat dimuat. Coba lagi nanti.');
      });
    return () => {
      cancelled = true;
    };
  }, [needsFetch, sessionId]);

  // Tutup dengan Escape; fokus awal ke tombol tutup agar mudah dioperasikan keyboard
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') onCloseRef.current?.();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  if (!student) return null;

  const loading = needsFetch && !fetched && !fetchError;
  // Gabungkan data ringkas dari daftar dengan data lengkap dari server
  const full = {
    ...student,
    ...(fetched?.student_sessions?.find((s) => s.id === student.id) || {}),
  };
  const allViolations = violations ?? fetched?.violations ?? [];
  const allResets = resetLogs ?? fetched?.reset_logs ?? [];

  const myViolations = allViolations
    .filter((v) => v.student_session_id === full.id)
    .slice()
    .sort((a, b) => new Date(a.timestamp || a.created_at) - new Date(b.timestamp || b.created_at));
  const myResets = allResets.filter((r) => r.student_session_id === full.id);

  const status = statusKey || full.status || 'active';
  const tone = STATUS_TONE[status] || 'neutral';
  const violationCount = full.violation_count ?? myViolations.length;
  const extraMinutes = parseInt(full.device_info?.extra_time_minutes, 10) || 0;
  const titleId = `student-detail-${full.id}`;

  return (
    <div className="modal-backdrop" onClick={onClose} style={zIndex ? { zIndex } : undefined}>
      <div
        className={`modal ${styles.modal}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header bergradasi sesuai status */}
        <div className={`${styles.hero} tone-${tone}`}>
          <div className={styles.avatar}>{getInitials(full.student_name || '?')}</div>
          <div className={styles.heroText}>
            <h3 id={titleId} className={styles.name}>{full.student_name}</h3>
            <div className={styles.meta}>
              <span>{full.student_class || '-'}</span>
              {full.student_nis && <span>NIS {full.student_nis}</span>}
            </div>
            <span className={`badge badge--${status}`}>
              <span className="badge__dot"></span>
              {STUDENT_STATUS_LABELS[status] || status}
            </span>
          </div>
          <button
            ref={closeRef}
            type="button"
            className={styles.close}
            onClick={onClose}
            aria-label="Tutup detail siswa"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className={styles.body}>
          {actions && <div className={styles.actions}>{actions}</div>}

          {/* Ringkasan bento */}
          <div className={`bento ${styles.bento}`}>
            <div className={`bento-tile bento-tile--${violationCount > 0 ? 'danger' : 'success'}`}>
              <span className="bento-tile__head">
                <span className="bento-tile__icon"><AlertTriangle /></span>
                <span className="bento-tile__label">Pelanggaran</span>
              </span>
              <span className={styles.value}>{violationCount} kali</span>
            </div>

            <div className="bento-tile bento-tile--violet">
              <span className="bento-tile__head">
                <span className="bento-tile__icon"><DeviceIcon type={full.device_type} /></span>
                <span className="bento-tile__label">Perangkat</span>
              </span>
              <span className={styles.valueSm}>{DEVICE_LABEL[full.device_type] || 'Web Browser'}</span>
            </div>

            <div className={`bento-tile bento-tile--${extraMinutes > 0 ? 'warning' : 'neutral'}`}>
              <span className="bento-tile__head">
                <span className="bento-tile__icon"><Clock /></span>
                <span className="bento-tile__label">Tambahan Waktu</span>
              </span>
              <span className={styles.value}>+{extraMinutes} mnt</span>
            </div>

            <div className="bento-tile bento-tile--primary">
              <span className="bento-tile__head">
                <span className="bento-tile__icon"><LogIn /></span>
                <span className="bento-tile__label">Bergabung</span>
              </span>
              <span className={styles.valueSm}>{full.joined_at ? formatDateTime(full.joined_at) : '-'}</span>
            </div>

            <div className="bento-tile bento-tile--accent">
              <span className="bento-tile__head">
                <span className="bento-tile__icon"><Activity /></span>
                <span className="bento-tile__label">Terakhir Aktif</span>
              </span>
              <span className={styles.valueSm}>
                {full.last_seen_at ? formatRelativeTime(full.last_seen_at) : '-'}
              </span>
            </div>

            <div className={`bento-tile bento-tile--${full.completed_at ? 'success' : 'neutral'}`}>
              <span className="bento-tile__head">
                <span className="bento-tile__icon"><Flag /></span>
                <span className="bento-tile__label">Selesai</span>
              </span>
              <span className={styles.valueSm}>
                {full.completed_at
                  ? formatDateTime(full.completed_at)
                  : status === 'active' ? 'Masih mengerjakan' : '-'}
              </span>
            </div>
          </div>

          {extraMinutes > 0 && full.device_info?.extra_time_reason && (
            <p className={styles.note}>
              <Clock className="w-3.5 h-3.5" />
              <span>Alasan tambahan waktu: {full.device_info.extra_time_reason}</span>
            </p>
          )}

          {/* Riwayat pelanggaran */}
          <section className={styles.section}>
            <h4 className={styles.sectionTitle}>
              Riwayat Pelanggaran
              {myViolations.length > 0 && <span className={styles.count}>{myViolations.length}</span>}
            </h4>

            {loading ? (
              <div className={styles.empty}>
                <span className="spinner spinner--sm"></span>
                <span>Memuat riwayat…</span>
              </div>
            ) : fetchError ? (
              <div className={styles.empty}>{fetchError}</div>
            ) : myViolations.length === 0 ? (
              <div className={`${styles.empty} ${styles.emptyGood}`}>
                <CheckCircle2 className="w-4 h-4" />
                <span>Tidak ada pelanggaran</span>
              </div>
            ) : (
              <ol className={styles.timeline}>
                {myViolations.map((v, i) => (
                  <li key={v.id || i} className={styles.item}>
                    <span className={styles.itemIcon}>
                      <ViolationIcon type={v.type} className="w-3.5 h-3.5" />
                    </span>
                    <div className={styles.itemBody}>
                      <span className={styles.itemType}>
                        #{i + 1} {VIOLATION_LABELS[v.type] || v.type}
                      </span>
                      {v.description && <span className={styles.itemDesc}>{v.description}</span>}
                    </div>
                    <span className={styles.itemTime}>
                      {v.timestamp || v.created_at ? formatTime(v.timestamp || v.created_at) : '-'}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>

          {/* Catatan aksi pengawas (hanya bila datanya tersedia) */}
          {myResets.length > 0 && (
            <section className={styles.section}>
              <h4 className={styles.sectionTitle}>
                Catatan Pengawas
                <span className={styles.count}>{myResets.length}</span>
              </h4>
              <ol className={styles.timeline}>
                {myResets.map((r, i) => (
                  <li key={r.id || i} className={`${styles.item} ${styles.itemInfo}`}>
                    <span className={styles.itemIcon}>
                      <ShieldCheck className="w-3.5 h-3.5" />
                    </span>
                    <div className={styles.itemBody}>
                      <span className={styles.itemType}>{r.reason || 'Reset oleh pengawas'}</span>
                      <span className={styles.itemDesc}>
                        Oleh {r.teacher?.full_name || 'Pengawas'}
                      </span>
                    </div>
                    <span className={styles.itemTime}>
                      {r.created_at ? formatDateTime(r.created_at) : '-'}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>

        <div className={styles.footer}>
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
