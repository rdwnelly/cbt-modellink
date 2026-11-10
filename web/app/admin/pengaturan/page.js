'use client';

import { useState, useEffect } from 'react';
import {
  Building2,
  ShieldAlert,
  Server,
  Database,
  Save,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Download,
  Phone,
  Mail,
  MapPin,
  Globe,
  Sliders,
  Users,
  GraduationCap,
  Calendar,
  Volume2,
  Lock,
  Layers,
  FileSpreadsheet,
  Activity,
  Wifi,
  Clock,
  ShieldCheck,
  Check,
  RefreshCw,
  Link2,
} from 'lucide-react';
import GoogleFormIntegrationPanel from '@/components/GoogleFormIntegrationPanel';
import styles from './page.module.css';

export default function PengaturanPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  // 'school' | 'security' | 'integrasi' | 'system' | 'stats'
  const [activeTab, setActiveTab] = useState('school');
  const [stats, setStats] = useState({ classes: 0, students: 0, sessions: 0, teachers: 0 });
  const [toast, setToast] = useState(null);
  const [hasChanges, setHasChanges] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    settings: {
      academic_year: '2026/2027',
      semester: 'Ganjil',
      level: 'SMA/MA',
      principal_name: '',
      address: '',
      phone: '',
      email: '',
      website: '',
      default_security_policy: {
        max_violations: 5,
        allow_copy_paste: false,
        auto_lock_on_limit: true,
        late_entry_allowed: false,
        sound_alert: true,
        strict_fullscreen: true,
      },
      api_server_url: 'https://cbt-modellink.vercel.app',
      heartbeat_interval_sec: 10,
      auto_archive_days: 30,
    },
  });

  const [initialData, setInitialData] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/pengaturan');
      const data = await res.json();

      if (res.ok && data.school) {
        const loadedData = {
          name: data.school.name || '',
          code: data.school.code || '',
          settings: data.school.settings || {},
        };
        setFormData(loadedData);
        setInitialData(JSON.parse(JSON.stringify(loadedData)));
        if (data.stats) setStats(data.stats);
        setHasChanges(false);
      } else {
        showToast(data.error || 'Gagal memuat pengaturan', 'error');
      }
    } catch (err) {
      console.error('Fetch settings error:', err);
      showToast('Gagal terhubung ke server', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Muat data saat halaman dibuka
  useEffect(() => {
    // Pemuatan data awal dari server (setState utama terjadi setelah await)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchSettings();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const updateSetting = (key, value) => {
    setFormData((prev) => {
      const updated = {
        ...prev,
        settings: {
          ...prev.settings,
          [key]: value,
        },
      };
      setHasChanges(true);
      return updated;
    });
  };

  const updateSecurityPolicy = (key, value) => {
    setFormData((prev) => {
      const updated = {
        ...prev,
        settings: {
          ...prev.settings,
          default_security_policy: {
            ...prev.settings.default_security_policy,
            [key]: value,
          },
        },
      };
      setHasChanges(true);
      return updated;
    });
  };

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    setSaving(true);

    try {
      const res = await fetch('/api/admin/pengaturan', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const result = await res.json();

      if (res.ok && result.success) {
        showToast('Pengaturan sekolah & sistem berhasil disimpan!', 'success');
        setInitialData(JSON.parse(JSON.stringify(formData)));
        setHasChanges(false);
      } else {
        showToast(result.error || 'Gagal menyimpan pengaturan', 'error');
      }
    } catch (err) {
      console.error('Save error:', err);
      showToast('Terjadi kesalahan jaringan saat menyimpan', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (initialData) {
      setFormData(JSON.parse(JSON.stringify(initialData)));
      setHasChanges(false);
      showToast('Perubahan dibatalkan', 'info');
    }
  };

  const handleExportConfig = () => {
    const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(
      JSON.stringify(formData, null, 2)
    )}`;
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', jsonString);
    downloadAnchor.setAttribute(
      'download',
      `cbt_config_${formData.code || 'school'}_${new Date().toISOString().slice(0, 10)}.json`
    );
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    showToast('Berkas konfigurasi berhasil diunduh', 'success');
  };

  if (loading) {
    return (
      <div className={styles.settingsPage} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', gap: 'var(--space-3)' }}>
        <div className="spinner spinner--xl"></div>
        <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', fontWeight: 500 }}>
          Memuat Pengaturan Sekolah & Sistem...
        </p>
      </div>
    );
  }

  const secPolicy = formData.settings.default_security_policy || {};

  return (
    <div className={styles.settingsPage}>
      {/* Toast Notification */}
      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: '76px',
            right: '20px',
            zIndex: 100,
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '12px 18px',
            borderRadius: 'var(--radius-md)',
            color: '#fff',
            fontSize: 'var(--text-sm)',
            fontWeight: 600,
            boxShadow: 'var(--shadow-xl)',
            background:
              toast.type === 'error'
                ? 'linear-gradient(135deg, var(--danger-600), var(--danger-700))'
                : toast.type === 'info'
                ? 'linear-gradient(135deg, var(--primary-600), var(--primary-700))'
                : 'linear-gradient(135deg, var(--success-600), var(--success-700))',
          }}
        >
          {toast.type === 'error' ? (
            <AlertCircle style={{ width: 18, height: 18, flexShrink: 0 }} />
          ) : (
            <CheckCircle2 style={{ width: 18, height: 18, flexShrink: 0 }} />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Page Header */}
      <header className={styles.pageHeader}>
        <div className={styles.headerLeft}>
          <div className={styles.titleRow}>
            <h1 className={styles.pageTitle}>Pengaturan Sistem & Sekolah</h1>
            {hasChanges && (
              <span className={styles.changeBadge}>
                <span className={styles.changeDot}></span>
                Ada perubahan
              </span>
            )}
          </div>
          <p className={styles.pageSubtitle}>
            Konfigurasi profil instansi sekolah, kebijakan default keamanan ujian, serta parameter Kiosk Mobile.
          </p>
        </div>

        <div className={styles.headerActions}>
          {hasChanges && (
            <button
              type="button"
              onClick={handleReset}
              disabled={saving}
              className="btn btn--ghost btn--sm"
              title="Kembalikan nilai sebelum diedit"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Batal</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExportConfig}
            className="btn btn--ghost"
            title="Simpan konfigurasi ke format file JSON"
          >
            <Download className="w-4 h-4" />
            <span>Ekspor JSON</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className={`btn btn--primary ${styles.saveBtnMobile}`}
          >
            {saving ? (
              <>
                <span className="spinner spinner--sm"></span>
                <span>Menyimpan...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Simpan Perubahan</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Segmented Control Tabs */}
      <nav className={styles.tabNav} aria-label="Tab Pengaturan">
        <button
          type="button"
          onClick={() => setActiveTab('school')}
          className={`${styles.tabBtn} ${activeTab === 'school' ? styles.active : ''}`}
          title="Identitas Sekolah"
          aria-label="Identitas Sekolah"
        >
          <Building2 className="w-4 h-4" />
          <span>Identitas Sekolah</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('security')}
          className={`${styles.tabBtn} ${activeTab === 'security' ? styles.active : ''}`}
          title="Kebijakan Keamanan"
          aria-label="Kebijakan Keamanan"
        >
          <ShieldAlert className="w-4 h-4" />
          <span>Kebijakan Keamanan</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('integrasi')}
          className={`${styles.tabBtn} ${activeTab === 'integrasi' ? styles.active : ''}`}
          title="Integrasi Google Form"
          aria-label="Integrasi Google Form"
        >
          <Link2 className="w-4 h-4" />
          <span>Integrasi Google Form</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('system')}
          className={`${styles.tabBtn} ${activeTab === 'system' ? styles.active : ''}`}
          title="Sistem & Kiosk"
          aria-label="Sistem & Kiosk"
        >
          <Server className="w-4 h-4" />
          <span>Sistem & Kiosk</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('stats')}
          className={`${styles.tabBtn} ${activeTab === 'stats' ? styles.active : ''}`}
          title="Ringkasan Database"
          aria-label="Ringkasan Database"
        >
          <Database className="w-4 h-4" />
          <span>Ringkasan Database</span>
        </button>
      </nav>

      {/* Tab 1: Identitas Sekolah */}
      {activeTab === 'school' && (
        <div className={styles.twoColLayout}>
          <div className="card card--bento tone-primary">
            <div className="card__header">
              <div className={styles.cardTitleRow}>
                <div className={styles.cardIconWrap}>
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className={styles.cardTitle}>Profil Lembaga & Sekolah</h2>
                  <p className={styles.cardSubtitle}>
                    Data identitas resmi sekolah untuk kartu ujian, kop laporan, dan administrasi.
                  </p>
                </div>
              </div>
            </div>

            <div className="card__body">
              <form onSubmit={handleSave} className="space-y-4">
                {/* Section: Data Pokok */}
                <div className={styles.formGrid}>
                  <div className="form-group">
                    <label className="form-label">
                      Nama Resmi Sekolah <span style={{ color: 'var(--danger-500)' }}>*</span>
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Contoh: SMA Negeri 1 Jakarta"
                      value={formData.name}
                      onChange={(e) => {
                        setFormData((p) => ({ ...p, name: e.target.value }));
                        setHasChanges(true);
                      }}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">
                      Kode Unik Sekolah <span style={{ color: 'var(--danger-500)' }}>*</span>
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, textTransform: 'uppercase' }}
                      placeholder="Contoh: SMAN1"
                      value={formData.code}
                      onChange={(e) => {
                        setFormData((p) => ({ ...p, code: e.target.value.toUpperCase() }));
                        setHasChanges(true);
                      }}
                      maxLength={12}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Jenjang Pendidikan</label>
                    <select
                      className="form-select"
                      value={formData.settings.level || 'SMA/MA'}
                      onChange={(e) => updateSetting('level', e.target.value)}
                    >
                      <option value="SD/MI">SD / MI (Tingkat Dasar)</option>
                      <option value="SMP/MTs">SMP / MTs (Tingkat Pertama)</option>
                      <option value="SMA/MA">SMA / MA (Tingkat Menengah Atas)</option>
                      <option value="SMK">SMK (Tingkat Menengah Kejuruan)</option>
                      <option value="Perguruan Tinggi">Perguruan Tinggi / Akademi</option>
                      <option value="Bimbel/Umum">Bimbel / Lembaga Kursus Umum</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Nama Kepala Sekolah</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Drs. H. Mulyadi, M.Pd."
                      value={formData.settings.principal_name || ''}
                      onChange={(e) => updateSetting('principal_name', e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Tahun Ajaran Aktif</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="2026/2027"
                      value={formData.settings.academic_year || '2026/2027'}
                      onChange={(e) => updateSetting('academic_year', e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Semester Berjalan</label>
                    <select
                      className="form-select"
                      value={formData.settings.semester || 'Ganjil'}
                      onChange={(e) => updateSetting('semester', e.target.value)}
                    >
                      <option value="Ganjil">Semester Ganjil</option>
                      <option value="Genap">Semester Genap</option>
                      <option value="Pendek">Semester Pendek / Remedial</option>
                    </select>
                  </div>
                </div>

                {/* Section Divider: Kontak & Alamat */}
                <div className={styles.sectionDivider}>
                  <div className={styles.sectionHeading}>
                    <MapPin className="w-4 h-4" />
                    <span>Lokasi & Kontak Resmi</span>
                  </div>

                  <div className="space-y-4">
                    <div className="form-group">
                      <label className="form-label">Alamat Lengkap Sekolah</label>
                      <textarea
                        rows={2}
                        className="form-input"
                        placeholder="Jl. Pendidikan No. 1, Jakarta Pusat"
                        value={formData.settings.address || ''}
                        onChange={(e) => updateSetting('address', e.target.value)}
                      />
                    </div>

                    <div className={styles.formGrid}>
                      <div className="form-group">
                        <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <Phone className="w-3.5 h-3.5" style={{ color: 'var(--text-tertiary)' }} />
                          <span>No. Telepon</span>
                        </label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="(021) 555-0199"
                          value={formData.settings.phone || ''}
                          onChange={(e) => updateSetting('phone', e.target.value)}
                        />
                      </div>

                      <div className="form-group">
                        <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <Mail className="w-3.5 h-3.5" style={{ color: 'var(--text-tertiary)' }} />
                          <span>Email Resmi</span>
                        </label>
                        <input
                          type="email"
                          className="form-input"
                          placeholder="info@cbt-eschool.sch.id"
                          value={formData.settings.email || ''}
                          onChange={(e) => updateSetting('email', e.target.value)}
                        />
                      </div>

                      <div className={`${styles.fullWidth} form-group`}>
                        <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <Globe className="w-3.5 h-3.5" style={{ color: 'var(--text-tertiary)' }} />
                          <span>Website Resmi</span>
                        </label>
                        <input
                          type="url"
                          className="form-input"
                          placeholder="https://cbt-eschool.sch.id"
                          value={formData.settings.website || ''}
                          onChange={(e) => updateSetting('website', e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </form>
            </div>
          </div>

          {/* Right Column: Identity Preview & Info */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            <div className={styles.previewCard}>
              <div className={styles.previewHeader}>
                <div className={styles.previewLogoBadge}>
                  <Building2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className={styles.previewSchoolName}>{formData.name || 'Nama Sekolah'}</h3>
                  <span className={styles.previewSchoolCode}>KODE: {formData.code || '-'}</span>
                </div>
              </div>

              <div className={styles.previewList}>
                <div className={styles.previewRow}>
                  <span>Jenjang:</span>
                  <span className={styles.previewRowVal}>{formData.settings.level || '-'}</span>
                </div>
                <div className={styles.previewRow}>
                  <span>Tahun Ajaran:</span>
                  <span className={styles.previewRowVal}>{formData.settings.academic_year || '-'}</span>
                </div>
                <div className={styles.previewRow}>
                  <span>Semester:</span>
                  <span className={styles.previewRowVal}>{formData.settings.semester || '-'}</span>
                </div>
                <div className={styles.previewRow}>
                  <span>Kepala Sekolah:</span>
                  <span className={styles.previewRowVal}>{formData.settings.principal_name || '-'}</span>
                </div>
              </div>
            </div>

            <div className={styles.securityNoteCard}>
              <div className={styles.securityNoteTitle}>
                <ShieldCheck className="w-4 h-4" style={{ color: 'var(--success-600)' }} />
                <span>Multi-Tenant & RLS Terisolasi</span>
              </div>
              <p className={styles.securityNoteText}>
                Data sekolah Anda terisolasi dengan aman menggunakan Row Level Security (RLS) PostgreSQL. Soal, peserta, dan hasil ujian terjaga secara eksklusif.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Kebijakan Keamanan Ujian */}
      {activeTab === 'security' && (
        <div className="card card--bento tone-accent" style={{ maxWidth: 860 }}>
          <div className="card__header">
            <div className={styles.cardTitleRow}>
              <div className={`${styles.cardIconWrap}`} style={{ background: 'var(--danger-50)', color: 'var(--danger-600)' }}>
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h2 className={styles.cardTitle}>Kebijakan Default Keamanan Ujian</h2>
                <p className={styles.cardSubtitle}>
                  Standar proteksi ini otomatis diaplikasikan pada setiap sesi ujian baru yang dibuat oleh guru.
                </p>
              </div>
            </div>
          </div>

          <div className="card__body">
            <div className={styles.policyList}>
              {/* Toleransi Pelanggaran */}
              <div className={styles.policyCard}>
                <div className={styles.policyInfo}>
                  <div className={`${styles.policyIcon} ${styles['policyIcon--primary']}`}>
                    <Sliders className="w-5 h-5" />
                  </div>
                  <div className={styles.policyDetails}>
                    <h4 className={styles.policyTitle}>Batas Toleransi Pelanggaran</h4>
                    <p className={styles.policyDesc}>
                      Jumlah maksimal peringatan keluar layar sebelum perangkat siswa terkunci otomatis.
                    </p>
                  </div>
                </div>

                <div className={styles.policyControl}>
                  <div className={styles.sliderWrap}>
                    <input
                      type="range"
                      min="1"
                      max="15"
                      value={secPolicy.max_violations ?? 5}
                      onChange={(e) => updateSecurityPolicy('max_violations', parseInt(e.target.value, 10))}
                      className={styles.sliderInput}
                    />
                    <span className={styles.sliderBadge}>
                      {secPolicy.max_violations ?? 5}x
                    </span>
                  </div>
                </div>
              </div>

              {/* Auto Lock */}
              <div className={styles.policyCard}>
                <div className={styles.policyInfo}>
                  <div className={`${styles.policyIcon} ${styles['policyIcon--danger']}`}>
                    <Lock className="w-5 h-5" />
                  </div>
                  <div className={styles.policyDetails}>
                    <h4 className={styles.policyTitle}>Kunci Otomatis (Auto-Lock) Saat Batas Tercapai</h4>
                    <p className={styles.policyDesc}>
                      Kunci layar siswa secara otomatis ketika pelanggaran mencapai ambang batas toleransi.
                    </p>
                  </div>
                </div>

                <div className={styles.policyControl}>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(secPolicy.auto_lock_on_limit)}
                    onClick={() => updateSecurityPolicy('auto_lock_on_limit', !secPolicy.auto_lock_on_limit)}
                    className={`${styles.switchBtn} ${styles.switchDanger} ${secPolicy.auto_lock_on_limit ? styles.switchOn : ''}`}
                  >
                    <span className={styles.switchThumb} />
                  </button>
                  <span className={`${styles.switchLabel} ${secPolicy.auto_lock_on_limit ? styles.active : ''}`}>
                    {secPolicy.auto_lock_on_limit ? 'Aktif' : 'Nonaktif'}
                  </span>
                </div>
              </div>

              {/* Sound Alert Pelanggaran */}
              <div className={styles.policyCard}>
                <div className={styles.policyInfo}>
                  <div className={`${styles.policyIcon} ${styles['policyIcon--warning']}`}>
                    <Volume2 className="w-5 h-5" />
                  </div>
                  <div className={styles.policyDetails}>
                    <h4 className={styles.policyTitle}>Audio Alarm & Getaran Siswa</h4>
                    <p className={styles.policyDesc}>
                      Bunyikan alarm frekuensi tinggi (Web Audio API) dan getaran pada ponsel siswa ketika pelanggaran terdeteksi.
                    </p>
                  </div>
                </div>

                <div className={styles.policyControl}>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(secPolicy.sound_alert)}
                    onClick={() => updateSecurityPolicy('sound_alert', !secPolicy.sound_alert)}
                    className={`${styles.switchBtn} ${styles.switchWarning} ${secPolicy.sound_alert ? styles.switchOn : ''}`}
                  >
                    <span className={styles.switchThumb} />
                  </button>
                  <span className={`${styles.switchLabel} ${secPolicy.sound_alert ? styles.active : ''}`}>
                    {secPolicy.sound_alert ? 'Aktif' : 'Nonaktif'}
                  </span>
                </div>
              </div>

              {/* Fullscreen Strict */}
              <div className={styles.policyCard}>
                <div className={styles.policyInfo}>
                  <div className={`${styles.policyIcon} ${styles['policyIcon--primary']}`}>
                    <ShieldAlert className="w-5 h-5" />
                  </div>
                  <div className={styles.policyDetails}>
                    <h4 className={styles.policyTitle}>Wajibkan Mode Layar Penuh (Fullscreen Strict)</h4>
                    <p className={styles.policyDesc}>
                      Siswa harus berada dalam mode fullscreen penuh untuk melihat soal dan memilih jawaban ujian.
                    </p>
                  </div>
                </div>

                <div className={styles.policyControl}>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(secPolicy.strict_fullscreen)}
                    onClick={() => updateSecurityPolicy('strict_fullscreen', !secPolicy.strict_fullscreen)}
                    className={`${styles.switchBtn} ${secPolicy.strict_fullscreen ? styles.switchOn : ''}`}
                  >
                    <span className={styles.switchThumb} />
                  </button>
                  <span className={`${styles.switchLabel} ${secPolicy.strict_fullscreen ? styles.active : ''}`}>
                    {secPolicy.strict_fullscreen ? 'Aktif' : 'Nonaktif'}
                  </span>
                </div>
              </div>

              {/* Copy Paste */}
              <div className={styles.policyCard}>
                <div className={styles.policyInfo}>
                  <div className={`${styles.policyIcon} ${styles['policyIcon--neutral']}`}>
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <div className={styles.policyDetails}>
                    <h4 className={styles.policyTitle}>Izinkan Salin / Tempel (Copy-Paste)</h4>
                    <p className={styles.policyDesc}>
                      Mencegah siswa menempel contekan dari luar ke formulir jawaban ujian (Disarankan: Nonaktif).
                    </p>
                  </div>
                </div>

                <div className={styles.policyControl}>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(secPolicy.allow_copy_paste)}
                    onClick={() => updateSecurityPolicy('allow_copy_paste', !secPolicy.allow_copy_paste)}
                    className={`${styles.switchBtn} ${secPolicy.allow_copy_paste ? styles.switchOn : ''}`}
                  >
                    <span className={styles.switchThumb} />
                  </button>
                  <span className={`${styles.switchLabel} ${secPolicy.allow_copy_paste ? styles.active : ''}`}>
                    {secPolicy.allow_copy_paste ? 'Aktif' : 'Nonaktif'}
                  </span>
                </div>
              </div>

              {/* Late Entry */}
              <div className={styles.policyCard}>
                <div className={styles.policyInfo}>
                  <div className={`${styles.policyIcon} ${styles['policyIcon--accent']}`}>
                    <Clock className="w-5 h-5" />
                  </div>
                  <div className={styles.policyDetails}>
                    <h4 className={styles.policyTitle}>Izinkan Siswa Masuk Terlambat</h4>
                    <p className={styles.policyDesc}>
                      Izinkan siswa bergabung setelah waktu mulai sesi telah lewat dengan sisa waktu yang tersedia.
                    </p>
                  </div>
                </div>

                <div className={styles.policyControl}>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(secPolicy.late_entry_allowed)}
                    onClick={() => updateSecurityPolicy('late_entry_allowed', !secPolicy.late_entry_allowed)}
                    className={`${styles.switchBtn} ${secPolicy.late_entry_allowed ? styles.switchOn : ''}`}
                  >
                    <span className={styles.switchThumb} />
                  </button>
                  <span className={`${styles.switchLabel} ${secPolicy.late_entry_allowed ? styles.active : ''}`}>
                    {secPolicy.late_entry_allowed ? 'Aktif' : 'Nonaktif'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Integrasi Google Form Otomatis */}
      {activeTab === 'integrasi' && (
        <div className="card card--bento tone-violet" style={{ maxWidth: 980 }}>
          <div className="card__header">
            <div className={styles.cardTitleRow}>
              <div className={styles.cardIconWrap}>
                <Link2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className={styles.cardTitle}>Integrasi Google Form Otomatis</h3>
                <p className={styles.cardSubtitle}>
                  Pasang sekali per Google Form: identitas siswa terisi otomatis dan status ujian langsung
                  selesai saat siswa mengirim jawaban.
                </p>
              </div>
            </div>
          </div>
          <div className="card__body">
            <GoogleFormIntegrationPanel
              integration={formData.settings.google_form}
              onRefresh={fetchSettings}
              showToast={showToast}
            />
          </div>
        </div>
      )}

      {/* Tab 4: Sistem & Koneksi Kiosk */}
      {activeTab === 'system' && (
        <div className="card card--bento tone-warning" style={{ maxWidth: 860 }}>
          <div className="card__header">
            <div className={styles.cardTitleRow}>
              <div className={styles.cardIconWrap}>
                <Server className="w-5 h-5" />
              </div>
              <div>
                <h2 className={styles.cardTitle}>Parameter Server & Kiosk Mobile</h2>
                <p className={styles.cardSubtitle}>
                  Konfigurasi host backend dan frekuensi deteksi detak jantung realtime perangkat siswa.
                </p>
              </div>
            </div>
          </div>

          <div className="card__body space-y-5">
            <div className="form-group">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                <label className="form-label">Alamat Server API / Backend Host</label>
                <span style={{ fontSize: 'var(--text-xs)', color: 'var(--success-700)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span className={styles.liveDot}></span> Live Server
                </span>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  type="url"
                  className="form-input"
                  style={{ fontFamily: 'var(--font-mono)', flex: 1 }}
                  placeholder="https://cbt-modellink.vercel.app"
                  value={formData.settings.api_server_url || ''}
                  onChange={(e) => updateSetting('api_server_url', e.target.value)}
                />
                {typeof window !== 'undefined' && window.location.origin && (
                  <button
                    type="button"
                    onClick={() => updateSetting('api_server_url', window.location.origin)}
                    className="btn btn--secondary btn--sm"
                    style={{ whiteSpace: 'nowrap', fontSize: '12px' }}
                    title="Klik untuk mengisi otomatis dengan domain yang sedang Anda buka"
                  >
                    Gunakan Domain Ini
                  </button>
                )}
              </div>
              <span className="form-hint" style={{ marginTop: '6px', display: 'block' }}>
                Jika menggunakan server Vercel, isi dengan URL domain Vercel Anda (contoh: <code>https://nama-proyek.vercel.app</code>) atau domain resmi sekolah. Alamat ini digunakan oleh siswa dan aplikasi mobile untuk terhubung ke server ujian.
              </span>
            </div>

            <div className="form-group">
              <label className="form-label">Versi Minimum Aplikasi Android</label>
              <input
                type="text"
                className="form-input"
                style={{ fontFamily: 'var(--font-mono)', maxWidth: 200 }}
                placeholder="1.0.0"
                value={formData.settings.min_android_version || ''}
                onChange={(e) => updateSetting('min_android_version', e.target.value.replace(/[^0-9.]/g, ''))}
              />
              <span className="form-hint">
                Siswa dengan aplikasi lebih lama dari versi ini diminta memperbarui sebelum masuk ujian. Kosongkan untuk menonaktifkan.
              </span>
            </div>

            <div className={styles.formGrid}>
              <div className="form-group">
                <label className="form-label">Interval Detak Jantung Siswa (Heartbeat)</label>
                <select
                  className="form-select"
                  value={formData.settings.heartbeat_interval_sec || 10}
                  onChange={(e) => updateSetting('heartbeat_interval_sec', parseInt(e.target.value, 10))}
                >
                  <option value={5}>5 Detik (Skala Kecil / Sangat Responsif)</option>
                  <option value={10}>10 Detik (Standar Rekomendasi)</option>
                  <option value={15}>15 Detik (Hemat Bandwidth)</option>
                  <option value={30}>30 Detik (Jaringan Terbatas)</option>
                </select>
                <span className="form-hint">
                  Frekuensi ping ke server untuk memastikan siswa tidak menutup paksa aplikasi.
                </span>
              </div>

              <div className="form-group">
                <label className="form-label">Retensi Log Pelanggaran Selesai</label>
                <select
                  className="form-select"
                  value={formData.settings.auto_archive_days || 30}
                  onChange={(e) => updateSetting('auto_archive_days', parseInt(e.target.value, 10))}
                >
                  <option value={7}>7 Hari</option>
                  <option value={30}>30 Hari (1 Bulan - Standar)</option>
                  <option value={90}>90 Hari (1 Semester)</option>
                  <option value={365}>1 Tahun Ajaran Penuh</option>
                </select>
                <span className="form-hint">
                  Laporan dan rekaman pelanggaran diarsipkan secara otomatis setelah periode ini.
                </span>
              </div>
            </div>

            <div className={styles.sectionDivider}>
              <div className={styles.sectionHeading}>
                <Activity className="w-4 h-4" />
                <span>Status Layanan Sub-Sistem Realtime</span>
              </div>

              <div className={styles.systemGrid}>
                <div className={styles.statusCard}>
                  <span className={styles.statusCardLabel}>Database Core</span>
                  <div className={styles.statusCardVal}>
                    <Database className="w-3.5 h-3.5" style={{ color: 'var(--success-600)' }} />
                    <span>Supabase Postgres</span>
                  </div>
                </div>

                <div className={styles.statusCard}>
                  <span className={styles.statusCardLabel}>WebSocket Stream</span>
                  <div className={styles.statusCardVal}>
                    <Wifi className="w-3.5 h-3.5" style={{ color: 'var(--success-600)' }} />
                    <span>Realtime Channel Aktif</span>
                  </div>
                </div>

                <div className={styles.statusCard}>
                  <span className={styles.statusCardLabel}>Client Audio Engine</span>
                  <div className={styles.statusCardVal} style={{ color: 'var(--primary-600)' }}>
                    <Volume2 className="w-3.5 h-3.5" style={{ color: 'var(--primary-600)' }} />
                    <span>Web Audio Ready</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Ringkasan Database & Agregat */}
      {activeTab === 'stats' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)', maxWidth: 1000 }}>
          {/* Ringkasan isi database — bento asimetris */}
          <div className="bento">
            <div className="bento-tile bento-tile--primary bento-col-5 bento-full-sm">
              <span className="bento-tile__head">
                <span className="bento-tile__icon"><Layers /></span>
                <span className="bento-tile__label">Total Kelas</span>
              </span>
              <span className="bento-tile__value">{stats.classes}</span>
              <span className="bento-tile__hint">Rombongan belajar terdaftar</span>
            </div>

            <div className="bento-tile bento-tile--accent bento-col-7">
              <span className="bento-tile__head">
                <span className="bento-tile__icon"><GraduationCap /></span>
                <span className="bento-tile__label">Siswa Terdaftar</span>
              </span>
              <span className="bento-tile__value">{stats.students}</span>
              <span className="bento-tile__hint">Data master peserta ujian</span>
            </div>

            <div className="bento-tile bento-tile--success bento-col-6">
              <span className="bento-tile__head">
                <span className="bento-tile__icon"><Users /></span>
                <span className="bento-tile__label">Guru Pengawas</span>
              </span>
              <span className="bento-tile__value">{stats.teachers}</span>
              <span className="bento-tile__hint">Akun berperan guru</span>
            </div>

            <div className="bento-tile bento-tile--warning bento-col-6">
              <span className="bento-tile__head">
                <span className="bento-tile__icon"><Calendar /></span>
                <span className="bento-tile__label">Sesi Ujian</span>
              </span>
              <span className="bento-tile__value">{stats.sessions}</span>
              <span className="bento-tile__hint">Seluruh sesi yang dibuat</span>
            </div>
          </div>

          <div className="card card--bento tone-neutral">
            <div className="card__header">
              <div className={styles.cardTitleRow}>
                <div className={styles.cardIconWrap}>
                  <Database className="w-5 h-5" />
                </div>
                <div>
                  <h3 className={styles.cardTitle}>Pemeliharaan & Cadangan Konfigurasi</h3>
                  <p className={styles.cardSubtitle}>
                    Simpan salinan data berkala untuk keamanan operasional dan audit ujian sekolah.
                  </p>
                </div>
              </div>
            </div>

            <div className="card__body">
              <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={handleExportConfig}
                  className="btn btn--primary btn--sm"
                >
                  <Download className="w-4 h-4" />
                  <span>Unduh File Konfigurasi (.json)</span>
                </button>

                <button
                  type="button"
                  onClick={() => fetchSettings()}
                  className="btn btn--ghost btn--sm"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Segarkan Statistik Database</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
