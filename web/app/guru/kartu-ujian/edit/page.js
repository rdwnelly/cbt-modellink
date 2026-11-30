'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Palette,
  Building,
  Sliders,
  PenLine,
  Save,
  RotateCcw,
  Eye,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import KartuUjianCard from '@/components/KartuUjianCard';
import { prepareCards } from '@/lib/examCard';
import { useKartuData, EXAM_NUMBER_MODE_LABELS } from '../useKartuData';
import LogoUploader from './LogoUploader';
import styles from '../kartu.module.css';

const TABS = [
  { id: 'kop', label: 'Kop & Judul', icon: Building },
  { id: 'format', label: 'Ruang & Nomor', icon: Sliders },
  { id: 'signature', label: 'Tanda Tangan', icon: PenLine },
];

const SAMPLE_STUDENT = {
  id: 'contoh',
  full_name: 'Ahmad Fauzi',
  class_name: 'XII IPA 1',
  nis: '',
};

export default function EditDesainKartuPage() {
  const { loading, error, students, rooms, config: storedConfig, schoolConfig, hasSavedConfig, reload } =
    useKartuData();

  // Draf lokal; null = belum diubah (ikut konfigurasi tersimpan)
  const [draft, setDraft] = useState(null);
  const [tab, setTab] = useState('kop');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const config = draft || storedConfig;
  const dirty = draft !== null && JSON.stringify(draft) !== JSON.stringify(storedConfig);

  const set = (key, value) => setDraft((prev) => ({ ...(prev || storedConfig), [key]: value }));

  // Peringatkan bila meninggalkan halaman dengan perubahan belum disimpan
  useEffect(() => {
    if (!dirty) return undefined;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  // Pratinjau memakai siswa nyata pertama (bila ada) agar terasa seperti hasil cetak
  const previewCard = useMemo(() => {
    const sample = students[0] || SAMPLE_STUDENT;
    return prepareCards([sample], config, rooms)[0];
  }, [students, config, rooms]);

  const notify = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/kartu-ujian/pengaturan', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config,
          // Kirim logo hanya bila berubah agar permintaan tetap ringan
          logos: {
            ...(config.customLeftLogoUrl !== storedConfig.customLeftLogoUrl && { left: config.customLeftLogoUrl || '' }),
            ...(config.customRightLogoUrl !== storedConfig.customRightLogoUrl && { right: config.customRightLogoUrl || '' }),
          },
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Gagal menyimpan desain kartu.');
      setDraft(null);
      reload();
      notify('Desain kartu tersimpan dan langsung dipakai semua kartu.');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleResetToSchool = async () => {
    if (!window.confirm('Kembalikan desain kartu ke data resmi sekolah? Ruang manual per siswa tidak ikut terhapus.')) {
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/kartu-ujian/pengaturan', { method: 'DELETE' });
      if (!res.ok) throw new Error('Gagal mereset desain kartu.');
      setDraft(null);
      reload();
      notify('Desain dikembalikan ke data resmi sekolah.');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const capacity = parseInt(config.roomCapacity, 10) || 20;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerText}>
          <Link href="/guru/kartu-ujian" className={styles.backLink}>
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke semua kartu
          </Link>
          <div className={styles.titleRow}>
            <span className={styles.titleIcon}><Palette /></span>
            <h1 className={styles.title}>Edit Desain Kartu</h1>
            {dirty ? (
              <span className={styles.unsaved}><AlertCircle className="w-3.5 h-3.5" />Belum disimpan</span>
            ) : hasSavedConfig ? (
              <span className={styles.saved}><CheckCircle2 className="w-3.5 h-3.5" />Tersimpan</span>
            ) : null}
          </div>
          <p className={styles.subtitle}>
            Atur kop, nomor ujian, ruang, dan tanda tangan. Desain disimpan untuk seluruh sekolah dan dipakai semua kartu.
          </p>
        </div>
        <div className={styles.headerActions}>
          <button
            type="button"
            className="btn btn--outline inline-flex items-center gap-1.5"
            onClick={handleResetToSchool}
            disabled={saving || loading}
          >
            <RotateCcw className="w-4 h-4" />
            <span>Pakai Data Sekolah</span>
          </button>
          <button
            type="button"
            className="btn btn--primary inline-flex items-center gap-1.5"
            onClick={handleSave}
            disabled={saving || loading || (!dirty && hasSavedConfig)}
          >
            {saving ? <span className="spinner spinner--sm" /> : <Save className="w-4 h-4" />}
            <span>{saving ? 'Menyimpan…' : 'Simpan Desain'}</span>
          </button>
        </div>
      </header>

      {toast && (
        <div className={`${styles.toast} ${toast.type === 'error' ? styles.toastError : ''}`} role="status">
          {toast.type === 'error' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
          <span>{toast.message}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Tutup">×</button>
        </div>
      )}

      {error && (
        <div className={`${styles.toast} ${styles.toastError}`}>
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}

      <div className={styles.editorGrid}>
        {/* ---------- Formulir ---------- */}
        <section className={`${styles.panel} card--bento tone-primary`}>
          <div className={styles.panelBody} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className={styles.tabs} role="tablist">
              {TABS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  className={`${styles.tab} ${tab === id ? styles.tabActive : ''}`}
                  onClick={() => setTab(id)}
                >
                  <Icon />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {tab === 'kop' && (
              <div className={styles.formGrid}>
                <label className={`${styles.field} ${styles.span2}`}>
                  <span className={styles.label}>Nama Sekolah / Madrasah</span>
                  <input
                    className={styles.input}
                    value={config.schoolName}
                    onChange={(e) => set('schoolName', e.target.value)}
                    placeholder={schoolConfig.schoolName || 'SMK MODELLINK KABUPATEN SORONG'}
                    maxLength={120}
                  />
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>Judul Kartu</span>
                  <input
                    className={styles.input}
                    value={config.cardTitle}
                    onChange={(e) => set('cardTitle', e.target.value)}
                    placeholder="KARTU PESERTA UJIAN"
                    maxLength={80}
                  />
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>Tahun Pelajaran</span>
                  <input
                    className={styles.input}
                    value={config.academicYear}
                    onChange={(e) => set('academicYear', e.target.value)}
                    placeholder="TAHUN PELAJARAN 2026/2027"
                    maxLength={80}
                  />
                </label>
                <label className={`${styles.field} ${styles.span2}`}>
                  <span className={styles.label}>Nama Ujian (sub-judul)</span>
                  <input
                    className={styles.input}
                    value={config.examType}
                    onChange={(e) => set('examType', e.target.value)}
                    placeholder="UJIAN SEMESTER GANJIL"
                    maxLength={120}
                  />
                  <span className={styles.help}>
                    Saat mencetak per sesi ujian, nama ujian otomatis mengikuti judul sesi tersebut.
                  </span>
                </label>
                {[
                  { side: 'left', label: 'Logo Kiri', typeKey: 'leftLogoType', urlKey: 'customLeftLogoUrl' },
                  { side: 'right', label: 'Logo Kanan', typeKey: 'rightLogoType', urlKey: 'customRightLogoUrl' },
                ].map(({ side, label, typeKey, urlKey }) => (
                  <div key={side} className={styles.field}>
                    <label className={styles.label} htmlFor={`logo-${side}`}>{label}</label>
                    <select
                      id={`logo-${side}`}
                      className={styles.select}
                      value={config[typeKey]}
                      onChange={(e) => set(typeKey, e.target.value)}
                    >
                      <option value="custom">Logo sekolah (unggah)</option>
                      <option value="tutwuri">Tut Wuri Handayani</option>
                      <option value="madrasah">Madrasah / Kemenag</option>
                      <option value="none">Tanpa logo</option>
                    </select>
                    {config[typeKey] === 'custom' && (
                      <LogoUploader
                        label={label}
                        value={config[urlKey]}
                        onChange={(dataUrl) => set(urlKey, dataUrl)}
                      />
                    )}
                  </div>
                ))}
              </div>
            )}

            {tab === 'format' && (
              <div className={styles.formGrid}>
                <label className={`${styles.field} ${styles.span2}`}>
                  <span className={styles.label}>Format Nomor Ujian</span>
                  <select
                    className={styles.select}
                    value={config.examNumberMode}
                    onChange={(e) => set('examNumberMode', e.target.value)}
                  >
                    {Object.entries(EXAM_NUMBER_MODE_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                  <span className={styles.help}>
                    Nomor yang diisi lewat <Link href="/guru/kartu-ujian/input">Input Manual</Link> dipakai pada format
                    &ldquo;Sesuai data siswa&rdquo; dan &ldquo;Sesuai NIS&rdquo;.
                  </span>
                </label>

                <div className={`${styles.field} ${styles.span2}`}>
                  <span className={styles.label}>Pembagian Ruang (untuk siswa tanpa ruang manual)</span>
                  <div className={styles.segmented}>
                    <button
                      type="button"
                      className={`${styles.segment} ${config.roomMode === 'fixed' ? styles.segmentActive : ''}`}
                      onClick={() => set('roomMode', 'fixed')}
                    >
                      Satu ruang
                    </button>
                    <button
                      type="button"
                      className={`${styles.segment} ${config.roomMode === 'capacity' ? styles.segmentActive : ''}`}
                      onClick={() => set('roomMode', 'capacity')}
                    >
                      Bagi per kapasitas
                    </button>
                  </div>
                </div>

                {config.roomMode === 'fixed' ? (
                  <label className={`${styles.field} ${styles.span2}`}>
                    <span className={styles.label}>Nama Ruang</span>
                    <input
                      className={styles.input}
                      value={config.fixedRoomName}
                      onChange={(e) => set('fixedRoomName', e.target.value)}
                      placeholder="Ruang 01 / Lab Komputer"
                      maxLength={40}
                    />
                  </label>
                ) : (
                  <label className={`${styles.field} ${styles.span2}`}>
                    <span className={styles.label}>Kapasitas per Ruang</span>
                    <input
                      type="number"
                      min="1"
                      max="200"
                      className={styles.input}
                      value={config.roomCapacity}
                      onChange={(e) => set('roomCapacity', parseInt(e.target.value, 10) || 1)}
                    />
                    <span className={styles.help}>
                      Siswa 1–{capacity} → Ruang 01, {capacity + 1}–{capacity * 2} → Ruang 02, dan seterusnya.
                    </span>
                  </label>
                )}

                <div className={`${styles.field} ${styles.span2}`}>
                  <span className={styles.label}>Kotak Pas Foto (kiri kartu)</span>
                  <div className={styles.segmented3}>
                    {[
                      ['2x3', '2 × 3 cm'],
                      ['3x4', '3 × 4 cm'],
                      ['none', 'Tanpa foto'],
                    ].map(([value, text]) => (
                      <button
                        key={value}
                        type="button"
                        className={`${styles.segment} ${(config.photoSize || '2x3') === value ? styles.segmentActive : ''}`}
                        onClick={() => set('photoSize', value)}
                      >
                        {text}
                      </button>
                    ))}
                  </div>
                  <span className={styles.help}>
                    Kotak tercetak dengan ukuran sebenarnya (skala 100%) beserta tanda ukurannya, siap ditempel pas foto.
                  </span>
                </div>

                <label className={`${styles.checkRow} ${styles.span2}`}>
                  <input
                    type="checkbox"
                    checked={Boolean(config.showQrCode)}
                    onChange={(e) => set('showQrCode', e.target.checked)}
                  />
                  <span>Tampilkan QR kode masuk ujian (saat mencetak per sesi)</span>
                </label>
              </div>
            )}

            {tab === 'signature' && (
              <div className={styles.formGrid}>
                <label className={styles.field}>
                  <span className={styles.label}>Jabatan Penandatangan</span>
                  <input
                    className={styles.input}
                    value={config.signerRole}
                    onChange={(e) => set('signerRole', e.target.value)}
                    placeholder="Kepala Sekolah"
                    maxLength={60}
                  />
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>Nama Penandatangan</span>
                  <input
                    className={styles.input}
                    value={config.signerName}
                    onChange={(e) => set('signerName', e.target.value)}
                    placeholder="Nama kepala sekolah"
                    maxLength={80}
                  />
                </label>
                <label className={`${styles.field} ${styles.span2}`}>
                  <span className={styles.label}>Tempat & Tanggal</span>
                  <input
                    className={styles.input}
                    value={config.signerCityDate}
                    onChange={(e) => set('signerCityDate', e.target.value)}
                    placeholder="Kabupaten Sorong, 1 Des 2026"
                    maxLength={80}
                  />
                </label>
                <div className={`${styles.field} ${styles.span2}`}>
                  <span className={styles.label}>Tanda Tangan</span>
                  <div className={styles.segmented}>
                    <button
                      type="button"
                      className={`${styles.segment} ${config.signatureMode === 'blue_ink' ? styles.segmentActive : ''}`}
                      onClick={() => set('signatureMode', 'blue_ink')}
                    >
                      Tinta biru (cetak)
                    </button>
                    <button
                      type="button"
                      className={`${styles.segment} ${config.signatureMode === 'blank' ? styles.segmentActive : ''}`}
                      onClick={() => set('signatureMode', 'blank')}
                    >
                      Kosong (tanda tangan basah)
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* ---------- Pratinjau langsung ---------- */}
        <aside className={`${styles.panel} ${styles.previewPane}`}>
          <div className={styles.panelHead}>
            <span className={styles.panelTitle}>
              <Eye className="w-4 h-4 text-primary-600" />
              Pratinjau Langsung
            </span>
            <span className={styles.panelHint}>Ukuran cetak 9 × 8,6 cm · 6 kartu per A4</span>
          </div>
          <div className={styles.previewStage}>
            {loading ? (
              <div className={styles.empty}>
                <span className="spinner" />
              </div>
            ) : (
              <KartuUjianCard student={previewCard} config={config} />
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
