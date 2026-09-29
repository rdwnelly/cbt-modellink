'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { EXAM_STATUS_LABELS } from '@/lib/constants';
import { formatDateTime, formatDuration, isValidGoogleFormUrl, copyToClipboard } from '@/lib/utils';
import QRCodeModal from '@/components/QRCodeModal';
import styles from './page.module.css';

export default function SesiPage() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedQR, setSelectedQR] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    googleFormUrl: '',
    durationMinutes: 60,
    maxViolations: 5,
    allowCopyPaste: false,
    autoLockOnLimit: true,
  });
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    fetchSessions();
  }, []);

  const fetchSessions = async () => {
    try {
      const res = await fetch('/api/sesi');
      const data = await res.json();
      if (data.sessions) {
        setSessions(data.sessions);
      }
    } catch (err) {
      console.error('Fetch sessions error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateSession = async (e) => {
    e.preventDefault();
    setCreating(true);
    setFormError('');

    if (!isValidGoogleFormUrl(formData.googleFormUrl)) {
      setFormError('URL Google Form tidak valid. Pastikan URL dari docs.google.com/forms/');
      setCreating(false);
      return;
    }

    try {
      const res = await fetch('/api/sesi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: formData.title,
          googleFormUrl: formData.googleFormUrl,
          durationMinutes: parseInt(formData.durationMinutes),
          securityPolicy: {
            max_violations: parseInt(formData.maxViolations),
            allow_copy_paste: formData.allowCopyPaste,
            auto_lock_on_limit: formData.autoLockOnLimit,
            late_entry_allowed: false,
          },
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setSessions(prev => [data.session, ...prev]);
        setShowCreateModal(false);
        setFormData({
          title: '', googleFormUrl: '', durationMinutes: 60,
          maxViolations: 5, allowCopyPaste: false, autoLockOnLimit: true,
        });
      } else {
        setFormError(data.error || 'Gagal membuat sesi.');
      }
    } catch (err) {
      setFormError('Terjadi kesalahan. Coba lagi.');
    } finally {
      setCreating(false);
    }
  };

  const handleStatusChange = async (sessionId, newStatus) => {
    try {
      const res = await fetch(`/api/sesi/${sessionId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });

      const data = await res.json();
      if (res.ok) {
        setSessions(prev =>
          prev.map(s => s.id === sessionId ? data.session : s)
        );
      }
    } catch (err) {
      console.error('Status change error:', err);
    }
  };

  const handleDelete = async (sessionId) => {
    if (!confirm('Yakin ingin menghapus sesi ini? Data akan hilang permanen.')) return;

    try {
      const res = await fetch(`/api/sesi/${sessionId}`, { method: 'DELETE' });
      if (res.ok) {
        setSessions(prev => prev.filter(s => s.id !== sessionId));
      }
    } catch (err) {
      console.error('Delete error:', err);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <div className="spinner spinner--xl"></div>
      </div>
    );
  }

  return (
    <div className={styles.sesiPage}>
      <header className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Sesi Ujian</h1>
          <p className={styles.pageSubtitle}>Kelola sesi ujian dan pantau peserta</p>
        </div>
        <button className="btn btn--primary" onClick={() => setShowCreateModal(true)}>
          ➕ Buat Sesi Baru
        </button>
      </header>

      {sessions.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state__icon">📝</div>
            <div className="empty-state__title">Belum ada sesi ujian</div>
            <div className="empty-state__description">
              Buat sesi ujian pertama Anda dengan menautkan Google Form.
            </div>
            <button
              className="btn btn--primary"
              style={{ marginTop: 'var(--space-4)' }}
              onClick={() => setShowCreateModal(true)}
            >
              ➕ Buat Sesi Baru
            </button>
          </div>
        </div>
      ) : (
        <div className={styles.sessionGrid}>
          {sessions.map(session => (
            <div key={session.id} className="card">
              <div className="card__header">
                <div className={styles.sessionHeader}>
                  <h3 className={styles.sessionTitle}>{session.title}</h3>
                  <span className={`badge badge--${session.status}`}>
                    <span className="badge__dot"></span>
                    {EXAM_STATUS_LABELS[session.status]}
                  </span>
                </div>
              </div>
              <div className="card__body">
                <div className={styles.sessionDetails}>
                  <div className={styles.sessionDetail}>
                    <span className={styles.sessionLabel}>Kode Ujian</span>
                    <span className={styles.sessionCode}>
                      {session.exam_code}
                      <button
                        className={styles.copyBtn}
                        onClick={() => copyToClipboard(session.exam_code)}
                        title="Salin kode"
                      >
                        📋
                      </button>
                      <button
                        className={styles.copyBtn}
                        onClick={() => setSelectedQR(session)}
                        title="Tampilkan QR Code"
                      >
                        📱
                      </button>
                    </span>
                  </div>
                  <div className={styles.sessionDetail}>
                    <span className={styles.sessionLabel}>Durasi</span>
                    <span>{formatDuration(session.duration_minutes)}</span>
                  </div>
                  <div className={styles.sessionDetail}>
                    <span className={styles.sessionLabel}>Peserta</span>
                    <span>{session.student_sessions?.[0]?.count || 0} siswa</span>
                  </div>
                  {session.start_time && (
                    <div className={styles.sessionDetail}>
                      <span className={styles.sessionLabel}>Dimulai</span>
                      <span>{formatDateTime(session.start_time)}</span>
                    </div>
                  )}
                  <div className={styles.sessionDetail}>
                    <span className={styles.sessionLabel}>Dibuat</span>
                    <span>{formatDateTime(session.created_at)}</span>
                  </div>
                </div>
              </div>
              <div className="card__footer">
                <div className={styles.sessionActions}>
                  <button
                    className="btn btn--secondary btn--sm"
                    onClick={() => setSelectedQR(session)}
                    title="Tampilkan QR Code Ujian"
                  >
                    📱 QR Code
                  </button>
                  {session.status === 'draft' && (
                    <>
                      <button
                        className="btn btn--accent btn--sm"
                        onClick={() => handleStatusChange(session.id, 'active')}
                      >
                        ▶️ Mulai
                      </button>
                      <button
                        className="btn btn--danger btn--sm"
                        onClick={() => handleDelete(session.id)}
                      >
                        🗑 Hapus
                      </button>
                    </>
                  )}
                  {session.status === 'active' && (
                    <>
                      <Link href="/guru/dashboard" className="btn btn--primary btn--sm">
                        📊 Dashboard
                      </Link>
                      <button
                        className="btn btn--warning btn--sm"
                        onClick={() => handleStatusChange(session.id, 'paused')}
                      >
                        ⏸ Jeda
                      </button>
                      <button
                        className="btn btn--danger btn--sm"
                        onClick={() => handleStatusChange(session.id, 'ended')}
                      >
                        ⏹ Akhiri
                      </button>
                    </>
                  )}
                  {session.status === 'paused' && (
                    <>
                      <button
                        className="btn btn--accent btn--sm"
                        onClick={() => handleStatusChange(session.id, 'active')}
                      >
                        ▶️ Lanjutkan
                      </button>
                      <button
                        className="btn btn--danger btn--sm"
                        onClick={() => handleStatusChange(session.id, 'ended')}
                      >
                        ⏹ Akhiri
                      </button>
                    </>
                  )}
                  {session.status === 'ended' && (
                    <Link href="/guru/laporan" className="btn btn--ghost btn--sm">
                      📊 Lihat Laporan
                    </Link>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Session Modal */}
      {showCreateModal && (
        <div className="modal-backdrop" onClick={() => setShowCreateModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '540px' }}>
            <div className="modal__header">
              <h3 className="modal__title">Buat Sesi Ujian Baru</h3>
              <button className="modal__close" onClick={() => setShowCreateModal(false)}>✕</button>
            </div>
            <form onSubmit={handleCreateSession}>
              <div className="modal__body">
                {formError && (
                  <div style={{
                    padding: 'var(--space-3) var(--space-4)',
                    background: 'var(--danger-50)',
                    border: '1px solid var(--danger-200)',
                    borderRadius: 'var(--radius-md)',
                    color: 'var(--danger-700)',
                    fontSize: 'var(--text-sm)',
                    marginBottom: 'var(--space-4)',
                  }}>
                    {formError}
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                  <div className="form-group">
                    <label className="form-label" htmlFor="create-title">Nama Ujian *</label>
                    <input
                      id="create-title"
                      type="text"
                      className="form-input"
                      placeholder="Contoh: Ujian Tengah Semester Matematika"
                      value={formData.title}
                      onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="create-url">URL Google Form *</label>
                    <input
                      id="create-url"
                      type="url"
                      className="form-input"
                      placeholder="https://docs.google.com/forms/d/e/..."
                      value={formData.googleFormUrl}
                      onChange={(e) => setFormData(prev => ({ ...prev, googleFormUrl: e.target.value }))}
                      required
                    />
                    <span className="form-hint">
                      Tempel tautan Google Form yang sudah Anda buat
                    </span>
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="create-duration">Durasi (menit)</label>
                    <input
                      id="create-duration"
                      type="number"
                      className="form-input"
                      min="10"
                      max="300"
                      value={formData.durationMinutes}
                      onChange={(e) => setFormData(prev => ({ ...prev, durationMinutes: e.target.value }))}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="create-max-violations">Batas Pelanggaran</label>
                    <input
                      id="create-max-violations"
                      type="number"
                      className="form-input"
                      min="1"
                      max="50"
                      value={formData.maxViolations}
                      onChange={(e) => setFormData(prev => ({ ...prev, maxViolations: e.target.value }))}
                    />
                    <span className="form-hint">
                      Siswa akan dikunci otomatis setelah mencapai batas ini
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: 'var(--space-4)' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', fontSize: 'var(--text-sm)', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={formData.autoLockOnLimit}
                        onChange={(e) => setFormData(prev => ({ ...prev, autoLockOnLimit: e.target.checked }))}
                      />
                      Kunci otomatis saat batas terlampaui
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', fontSize: 'var(--text-sm)', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={formData.allowCopyPaste}
                        onChange={(e) => setFormData(prev => ({ ...prev, allowCopyPaste: e.target.checked }))}
                      />
                      Izinkan salin-tempel
                    </label>
                  </div>
                </div>
              </div>
              <div className="modal__footer">
                <button type="button" className="btn btn--ghost" onClick={() => setShowCreateModal(false)}>
                  Batal
                </button>
                <button type="submit" className="btn btn--primary" disabled={creating}>
                  {creating ? (
                    <>
                      <span className="spinner spinner--sm"></span>
                      Membuat...
                    </>
                  ) : (
                    '✅ Buat Sesi'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* QR Code Modal */}
      <QRCodeModal
        isOpen={!!selectedQR}
        onClose={() => setSelectedQR(null)}
        session={selectedQR}
      />
    </div>
  );
}
