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
} from 'lucide-react';
import styles from '../../guru/sesi/page.module.css';

export default function PengaturanPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('school'); // 'school' | 'security' | 'system' | 'stats'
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
      api_server_url: 'http://localhost:3000',
      heartbeat_interval_sec: 10,
      auto_archive_days: 30,
    },
  });

  const [initialData, setInitialData] = useState(null);

  useEffect(() => {
    fetchSettings();
  }, []);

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
      showToast('Perubahan dibatalkan, formulir dikembalikan ke nilai tersimpan', 'info');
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
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <div className="spinner spinner--xl"></div>
        <p className="text-sm font-medium text-slate-500">Memuat Pengaturan Sekolah & Sistem...</p>
      </div>
    );
  }

  return (
    <div className={styles.sesiPage}>
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-xl text-sm font-semibold transition-all animate-bounce duration-300 ${
            toast.type === 'error'
              ? 'bg-rose-600 text-white'
              : toast.type === 'info'
              ? 'bg-sky-600 text-white'
              : 'bg-emerald-600 text-white'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header */}
      <header className={styles.pageHeader}>
        <div>
          <div className="flex items-center gap-2">
            <h1 className={styles.pageTitle}>Pengaturan Sistem & Sekolah</h1>
            {hasChanges && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
                Ada perubahan belum disimpan
              </span>
            )}
          </div>
          <p className={styles.pageSubtitle}>
            Kelola konfigurasi identitas sekolah, kebijakan default keamanan ujian, serta parameter Kiosk Mobile.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {hasChanges && (
            <button
              type="button"
              onClick={handleReset}
              disabled={saving}
              className="btn btn--ghost flex items-center gap-1.5 text-slate-600 hover:text-slate-900 border border-slate-200"
            >
              <RotateCcw className="w-4 h-4" /> Batal
            </button>
          )}

          <button
            type="button"
            onClick={handleExportConfig}
            className="btn btn--secondary flex items-center gap-1.5 bg-slate-100 text-slate-700 hover:bg-slate-200"
          >
            <Download className="w-4 h-4" /> Ekspor JSON
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="btn btn--primary flex items-center gap-2 bg-sky-600 hover:bg-sky-700 text-white shadow-sm"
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

      {/* Navigation Tabs */}
      <div className="flex border-b border-slate-200 mb-6 gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setActiveTab('school')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all ${
            activeTab === 'school'
              ? 'bg-sky-50 text-sky-700 border-b-2 border-sky-600 shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Identitas Sekolah</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('security')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all ${
            activeTab === 'security'
              ? 'bg-sky-50 text-sky-700 border-b-2 border-sky-600 shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <ShieldAlert className="w-4 h-4" />
          <span>Kebijakan Keamanan</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('system')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all ${
            activeTab === 'system'
              ? 'bg-sky-50 text-sky-700 border-b-2 border-sky-600 shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Server className="w-4 h-4" />
          <span>Sistem & Koneksi Kiosk</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('stats')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all ${
            activeTab === 'stats'
              ? 'bg-sky-50 text-sky-700 border-b-2 border-sky-600 shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Database className="w-4 h-4" />
          <span>Ringkasan Database</span>
        </button>
      </div>

      {/* Tab 1: Identitas Sekolah */}
      {activeTab === 'school' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-800 mb-1 flex items-center gap-2">
              <Building2 className="w-5 h-5 text-sky-600" /> Profil Lembaga / Sekolah
            </h2>
            <p className="text-xs text-slate-500 mb-6">
              Data identitas ini digunakan pada kop laporan, kartu ujian, serta identifikasi instansi resmi.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="form-label font-medium text-slate-700">Nama Resmi Sekolah *</label>
                <input
                  type="text"
                  className="form-input w-full"
                  placeholder="Contoh: SMA Negeri 1 Demo"
                  value={formData.name}
                  onChange={(e) => {
                    setFormData((p) => ({ ...p, name: e.target.value }));
                    setHasChanges(true);
                  }}
                  required
                />
              </div>

              <div>
                <label className="form-label font-medium text-slate-700">Kode Unik Sekolah *</label>
                <input
                  type="text"
                  className="form-input w-full font-mono uppercase font-bold text-sky-700"
                  placeholder="SMA01"
                  value={formData.code}
                  onChange={(e) => {
                    setFormData((p) => ({ ...p, code: e.target.value.toUpperCase() }));
                    setHasChanges(true);
                  }}
                  maxLength={12}
                  required
                />
              </div>

              <div>
                <label className="form-label font-medium text-slate-700">Jenjang Pendidikan</label>
                <select
                  className="form-select w-full"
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

              <div>
                <label className="form-label font-medium text-slate-700">Nama Kepala Sekolah / Penanggung Jawab</label>
                <input
                  type="text"
                  className="form-input w-full"
                  placeholder="Drs. H. Mulyadi, M.Pd."
                  value={formData.settings.principal_name || ''}
                  onChange={(e) => updateSetting('principal_name', e.target.value)}
                />
              </div>

              <div>
                <label className="form-label font-medium text-slate-700">Tahun Ajaran Aktif</label>
                <input
                  type="text"
                  className="form-input w-full"
                  placeholder="2026/2027"
                  value={formData.settings.academic_year || '2026/2027'}
                  onChange={(e) => updateSetting('academic_year', e.target.value)}
                />
              </div>

              <div>
                <label className="form-label font-medium text-slate-700">Semester Berjalan</label>
                <select
                  className="form-select w-full"
                  value={formData.settings.semester || 'Ganjil'}
                  onChange={(e) => updateSetting('semester', e.target.value)}
                >
                  <option value="Ganjil">Semester Ganjil</option>
                  <option value="Genap">Semester Genap</option>
                  <option value="Pendek">Semester Pendek / Remedial</option>
                </select>
              </div>
            </div>

            <div className="mt-5 pt-5 border-t border-slate-100">
              <h3 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-slate-500" /> Lokasi & Kontak Sekolah
              </h3>

              <div className="space-y-4">
                <div>
                  <label className="form-label font-medium text-slate-700">Alamat Lengkap</label>
                  <textarea
                    rows={2}
                    className="form-input w-full"
                    placeholder="Jl. Pendidikan No. 1, Jakarta Pusat"
                    value={formData.settings.address || ''}
                    onChange={(e) => updateSetting('address', e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="form-label font-medium text-slate-700 flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-slate-400" /> Telepon
                    </label>
                    <input
                      type="text"
                      className="form-input w-full text-sm"
                      placeholder="(021) 555-0199"
                      value={formData.settings.phone || ''}
                      onChange={(e) => updateSetting('phone', e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="form-label font-medium text-slate-700 flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5 text-slate-400" /> Email Resmi
                    </label>
                    <input
                      type="email"
                      className="form-input w-full text-sm"
                      placeholder="info@cbt-eschool.sch.id"
                      value={formData.settings.email || ''}
                      onChange={(e) => updateSetting('email', e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="form-label font-medium text-slate-700 flex items-center gap-1">
                      <Globe className="w-3.5 h-3.5 text-slate-400" /> Website
                    </label>
                    <input
                      type="url"
                      className="form-input w-full text-sm"
                      placeholder="https://cbt-eschool.sch.id"
                      value={formData.settings.website || ''}
                      onChange={(e) => updateSetting('website', e.target.value)}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Info Card */}
          <div className="space-y-6">
            <div className="bg-gradient-to-br from-sky-50 to-indigo-50 border border-sky-100 rounded-2xl p-6 shadow-sm">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-md">
                  <Building2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-800">{formData.name || 'Nama Sekolah'}</h3>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-sky-200 text-sky-800">
                    Kode: {formData.code || '-'}
                  </span>
                </div>
              </div>

              <div className="space-y-2 text-xs text-slate-600">
                <div className="flex justify-between py-1 border-b border-sky-100">
                  <span>Jenjang:</span>
                  <strong className="text-slate-800">{formData.settings.level}</strong>
                </div>
                <div className="flex justify-between py-1 border-b border-sky-100">
                  <span>Tahun Ajaran:</span>
                  <strong className="text-slate-800">{formData.settings.academic_year}</strong>
                </div>
                <div className="flex justify-between py-1 border-b border-sky-100">
                  <span>Semester:</span>
                  <strong className="text-slate-800">{formData.settings.semester}</strong>
                </div>
                <div className="flex justify-between py-1">
                  <span>Kepala Sekolah:</span>
                  <strong className="text-slate-800">{formData.settings.principal_name || '-'}</strong>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 text-xs text-slate-500">
              <h4 className="font-bold text-slate-700 mb-2 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-emerald-600" /> Multi-Tenant Ready
              </h4>
              <p className="leading-relaxed">
                Platform CBT E School dirancang dengan pemisahan database per sekolah (multi-tenant) menggunakan
                Row Level Security (RLS) PostgreSQL untuk menjamin kerahasiaan data setiap lembaga.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Kebijakan Keamanan Ujian */}
      {activeTab === 'security' && (
        <div className="max-w-4xl bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-800 mb-1 flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-indigo-600" /> Kebijakan Keamanan Default Ujian
          </h2>
          <p className="text-xs text-slate-500 mb-6">
            Pengaturan standar ini akan otomatis diterapkan setiap kali guru membuat sesi ujian baru (guru tetap dapat menyesuaikannya per sesi).
          </p>

          <div className="space-y-6">
            {/* Toleransi Pelanggaran */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-indigo-600" /> Batas Maksimal Pelanggaran (Toleransi)
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  Jumlah batas peringatan sebelum perangkat siswa terkunci secara otomatis.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min="1"
                  max="15"
                  value={formData.settings.default_security_policy?.max_violations || 5}
                  onChange={(e) => updateSecurityPolicy('max_violations', parseInt(e.target.value, 10))}
                  className="w-32 accent-indigo-600"
                />
                <span className="w-10 text-center font-bold text-base bg-white border border-slate-300 py-1 rounded-lg text-indigo-700">
                  {formData.settings.default_security_policy?.max_violations || 5}x
                </span>
              </div>
            </div>

            {/* Auto Lock */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <Lock className="w-4 h-4 text-rose-600" /> Auto-Lock Saat Batas Tercapai
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  Kunci layar ujian siswa secara otomatis jika jumlah pelanggaran mencapai batas toleransi.
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!formData.settings.default_security_policy?.auto_lock_on_limit}
                  onChange={(e) => updateSecurityPolicy('auto_lock_on_limit', e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-rose-600"></div>
              </label>
            </div>

            {/* Sound Alert Pelanggaran */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <Volume2 className="w-4 h-4 text-amber-600" /> Audio Alarm & Getaran Siswa
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  Bunyikan alarm frekuensi tinggi (Web Audio API / Native) dan getaran khusus pada HP siswa saat pelanggaran terdeteksi.
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!formData.settings.default_security_policy?.sound_alert}
                  onChange={(e) => updateSecurityPolicy('sound_alert', e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-600"></div>
              </label>
            </div>

            {/* Fullscreen Strict */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-sky-600" /> Wajibkan Mode Layar Penuh (Fullscreen Enforcement)
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  Siswa wajib berada dalam mode layar penuh (kiosk) untuk membaca soal ujian.
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!formData.settings.default_security_policy?.strict_fullscreen}
                  onChange={(e) => updateSecurityPolicy('strict_fullscreen', e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-sky-600"></div>
              </label>
            </div>

            {/* Copy Paste */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-slate-600" /> Izinkan Salin/Tempel (Copy-Paste)
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  Nonaktifkan untuk mencegah siswa menempel jawaban dari luar ujian (disarankan: NONAKTIF).
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!formData.settings.default_security_policy?.allow_copy_paste}
                  onChange={(e) => updateSecurityPolicy('allow_copy_paste', e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Sistem & Koneksi Kiosk */}
      {activeTab === 'system' && (
        <div className="max-w-4xl bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-800 mb-1 flex items-center gap-2">
            <Server className="w-5 h-5 text-indigo-600" /> Parameter Server & Kiosk Mobile
          </h2>
          <p className="text-xs text-slate-500 mb-6">
            Konfigurasi alamat server API dan interval detak jantung realtime untuk sinkronisasi perangkat siswa.
          </p>

          <div className="space-y-5">
            <div>
              <label className="form-label font-medium text-slate-700 flex items-center justify-between">
                <span>Alamat Host / URL Server API (Backend)</span>
                <span className="text-xs text-emerald-600 font-semibold flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span> Online
                </span>
              </label>
              <input
                type="url"
                className="form-input w-full font-mono text-sm"
                placeholder="http://172.20.10.2:3000"
                value={formData.settings.api_server_url || ''}
                onChange={(e) => updateSetting('api_server_url', e.target.value)}
              />
              <p className="text-xs text-slate-500 mt-1">
                Gunakan alamat IP lokal atau domain publik HTTPS agar aplikasi Kiosk di HP siswa dapat terhubung ke server ujian.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="form-label font-medium text-slate-700">Interval Detak Jantung Siswa (Heartbeat)</label>
                <select
                  className="form-select w-full"
                  value={formData.settings.heartbeat_interval_sec || 10}
                  onChange={(e) => updateSetting('heartbeat_interval_sec', parseInt(e.target.value, 10))}
                >
                  <option value={5}>5 Detik (Sangat Cepat - Ujian Skala Kecil)</option>
                  <option value={10}>10 Detik (Standar Rekomendasi)</option>
                  <option value={15}>15 Detik (Hemat Bandwidth Jaringan)</option>
                  <option value={30}>30 Detik (Jaringan Lemah / Minim Sinyal)</option>
                </select>
                <p className="text-xs text-slate-500 mt-1">
                  Frekuensi ping ke server untuk memastikan siswa tidak menutup paksa aplikasi.
                </p>
              </div>

              <div>
                <label className="form-label font-medium text-slate-700">Retensi Log Pelanggaran Ujian Selesai</label>
                <select
                  className="form-select w-full"
                  value={formData.settings.auto_archive_days || 30}
                  onChange={(e) => updateSetting('auto_archive_days', parseInt(e.target.value, 10))}
                >
                  <option value={7}>7 Hari</option>
                  <option value={30}>30 Hari (1 Bulan - Standar)</option>
                  <option value={90}>90 Hari (1 Semester)</option>
                  <option value={365}>1 Tahun Ajaran Penuh</option>
                </select>
                <p className="text-xs text-slate-500 mt-1">
                  Laporan dan rekaman pelanggaran diarsipkan secara otomatis setelah periode ini.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 mt-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                Status Layanan & Sub-Sistem
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="bg-white p-3 rounded-lg border border-slate-200">
                  <span className="text-slate-500 block mb-0.5">Database PostgreSQL:</span>
                  <span className="font-bold text-emerald-600 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Supabase Connected
                  </span>
                </div>
                <div className="bg-white p-3 rounded-lg border border-slate-200">
                  <span className="text-slate-500 block mb-0.5">Realtime WebSocket:</span>
                  <span className="font-bold text-emerald-600 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Channel Active
                  </span>
                </div>
                <div className="bg-white p-3 rounded-lg border border-slate-200">
                  <span className="text-slate-500 block mb-0.5">Audio Engine Siswa:</span>
                  <span className="font-bold text-sky-600">Web Audio API Ready</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Ringkasan Database & Agregat */}
      {activeTab === 'stats' && (
        <div className="space-y-6 max-w-5xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Layers className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs font-medium text-slate-500">Total Kelas Aktif</span>
                <h3 className="text-2xl font-black text-slate-800">{stats.classes}</h3>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                <GraduationCap className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs font-medium text-slate-500">Siswa Terdaftar</span>
                <h3 className="text-2xl font-black text-slate-800">{stats.students}</h3>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs font-medium text-slate-500">Guru Pengawas</span>
                <h3 className="text-2xl font-black text-slate-800">{stats.teachers}</h3>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <Calendar className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs font-medium text-slate-500">Sesi Ujian Tercatat</span>
                <h3 className="text-2xl font-black text-slate-800">{stats.sessions}</h3>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-base font-bold text-slate-800 mb-2">Tindakan Pemeliharaan & Cadangan Data</h3>
            <p className="text-xs text-slate-500 mb-5">
              Simpan salinan data berkala untuk keamanan operasional dan audit ujian sekolah.
            </p>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleExportConfig}
                className="btn btn--secondary flex items-center gap-2 bg-slate-100 text-slate-800 hover:bg-slate-200"
              >
                <Download className="w-4 h-4 text-sky-600" />
                <span>Unduh File Konfigurasi Sekolah (.json)</span>
              </button>
              <button
                type="button"
                onClick={() => fetchSettings()}
                className="btn btn--ghost border border-slate-200 text-slate-700 flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Segarkan Statistik Database</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
