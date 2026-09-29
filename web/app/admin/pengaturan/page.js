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
  Check,
  Activity,
  Wifi,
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
      showToast('Perubahan dibatalkan, formulir dikembalikan ke nilai awal', 'info');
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
    <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-2xl text-sm font-semibold transition-all duration-300 ${
            toast.type === 'error'
              ? 'bg-rose-600 text-white shadow-rose-200'
              : toast.type === 'info'
              ? 'bg-sky-600 text-white shadow-sky-200'
              : 'bg-emerald-600 text-white shadow-emerald-200'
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

      {/* Header Panel */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Pengaturan Sistem & Sekolah</h1>
            {hasChanges && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300 animate-pulse">
                Ada perubahan
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Konfigurasi profil instansi sekolah, kebijakan default keamanan ujian, serta parameter Kiosk Mobile.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {hasChanges && (
            <button
              type="button"
              onClick={handleReset}
              disabled={saving}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 bg-white hover:bg-slate-50 text-sm font-bold flex items-center gap-1.5 transition-all shadow-sm"
            >
              <RotateCcw className="w-4 h-4 text-slate-500" /> Batal
            </button>
          )}

          <button
            type="button"
            onClick={handleExportConfig}
            className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 bg-slate-100 hover:bg-slate-200 text-sm font-bold flex items-center gap-1.5 transition-all"
          >
            <Download className="w-4 h-4 text-slate-500" /> Ekspor JSON
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-bold flex items-center gap-2 transition-all shadow-md shadow-sky-600/20 disabled:opacity-50"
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
      </div>

      {/* Segmented Control Tabs */}
      <div className="flex bg-slate-200/70 p-1.5 rounded-2xl gap-1.5 overflow-x-auto border border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('school')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${
            activeTab === 'school'
              ? 'bg-white text-sky-700 shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Identitas Sekolah</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('security')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${
            activeTab === 'security'
              ? 'bg-white text-sky-700 shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
          }`}
        >
          <ShieldAlert className="w-4 h-4" />
          <span>Kebijakan Keamanan</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('system')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${
            activeTab === 'system'
              ? 'bg-white text-sky-700 shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
          }`}
        >
          <Server className="w-4 h-4" />
          <span>Sistem & Koneksi Kiosk</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('stats')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${
            activeTab === 'stats'
              ? 'bg-white text-sky-700 shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
          }`}
        >
          <Database className="w-4 h-4" />
          <span>Ringkasan Database</span>
        </button>
      </div>

      {/* Tab 1: Identitas Sekolah */}
      {activeTab === 'school' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 lg:p-8 shadow-sm space-y-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Building2 className="w-5 h-5 text-sky-600" /> Profil Lembaga / Sekolah
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Data identitas sekolah yang tertera pada kartu ujian, kop laporan resmi, dan parameter administrasi.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">Nama Resmi Sekolah *</label>
                <input
                  type="text"
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium text-slate-900 focus:bg-white focus:border-sky-500 focus:ring-2 focus:ring-sky-100 transition-all outline-none"
                  placeholder="Contoh: SMA Negeri 1 Demo"
                  value={formData.name}
                  onChange={(e) => {
                    setFormData((p) => ({ ...p, name: e.target.value }));
                    setHasChanges(true);
                  }}
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">Kode Unik Sekolah *</label>
                <input
                  type="text"
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-mono font-bold uppercase text-sky-700 focus:bg-white focus:border-sky-500 focus:ring-2 focus:ring-sky-100 transition-all outline-none"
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

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">Jenjang Pendidikan</label>
                <select
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium text-slate-900 focus:bg-white focus:border-sky-500 focus:ring-2 focus:ring-sky-100 transition-all outline-none"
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

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">Nama Kepala Sekolah</label>
                <input
                  type="text"
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium text-slate-900 focus:bg-white focus:border-sky-500 focus:ring-2 focus:ring-sky-100 transition-all outline-none"
                  placeholder="Drs. H. Mulyadi, M.Pd."
                  value={formData.settings.principal_name || ''}
                  onChange={(e) => updateSetting('principal_name', e.target.value)}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">Tahun Ajaran Aktif</label>
                <input
                  type="text"
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium text-slate-900 focus:bg-white focus:border-sky-500 focus:ring-2 focus:ring-sky-100 transition-all outline-none"
                  placeholder="2026/2027"
                  value={formData.settings.academic_year || '2026/2027'}
                  onChange={(e) => updateSetting('academic_year', e.target.value)}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">Semester Berjalan</label>
                <select
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium text-slate-900 focus:bg-white focus:border-sky-500 focus:ring-2 focus:ring-sky-100 transition-all outline-none"
                  value={formData.settings.semester || 'Ganjil'}
                  onChange={(e) => updateSetting('semester', e.target.value)}
                >
                  <option value="Ganjil">Semester Ganjil</option>
                  <option value="Genap">Semester Genap</option>
                  <option value="Pendek">Semester Pendek / Remedial</option>
                </select>
              </div>
            </div>

            <div className="pt-6 border-t border-slate-200/80 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-sky-600" /> Lokasi & Kontak Resmi
              </h3>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">Alamat Lengkap</label>
                <textarea
                  rows={2}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium text-slate-900 focus:bg-white focus:border-sky-500 focus:ring-2 focus:ring-sky-100 transition-all outline-none"
                  placeholder="Jl. Pendidikan No. 1, Jakarta Pusat"
                  value={formData.settings.address || ''}
                  onChange={(e) => updateSetting('address', e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-slate-400" /> No. Telepon
                  </label>
                  <input
                    type="text"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:bg-white focus:border-sky-500 transition-all outline-none"
                    placeholder="(021) 555-0199"
                    value={formData.settings.phone || ''}
                    onChange={(e) => updateSetting('phone', e.target.value)}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 text-slate-400" /> Email Resmi
                  </label>
                  <input
                    type="email"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:bg-white focus:border-sky-500 transition-all outline-none"
                    placeholder="info@cbt-eschool.sch.id"
                    value={formData.settings.email || ''}
                    onChange={(e) => updateSetting('email', e.target.value)}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1">
                    <Globe className="w-3.5 h-3.5 text-slate-400" /> Website
                  </label>
                  <input
                    type="url"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:bg-white focus:border-sky-500 transition-all outline-none"
                    placeholder="https://cbt-eschool.sch.id"
                    value={formData.settings.website || ''}
                    onChange={(e) => updateSetting('website', e.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right Info Card */}
          <div className="space-y-6">
            <div className="bg-gradient-to-br from-sky-500 to-indigo-600 rounded-2xl p-6 text-white shadow-lg shadow-sky-600/15">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center">
                  <Building2 className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="font-extrabold text-lg leading-tight">{formData.name || 'Nama Sekolah'}</h3>
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-white/20 text-white mt-1 inline-block">
                    Kode: {formData.code || '-'}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5 text-xs text-white/90 pt-3 border-t border-white/20">
                <div className="flex justify-between">
                  <span className="text-white/70">Jenjang:</span>
                  <span className="font-bold">{formData.settings.level}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/70">Tahun Ajaran:</span>
                  <span className="font-bold">{formData.settings.academic_year}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/70">Semester:</span>
                  <span className="font-bold">{formData.settings.semester}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/70">Kepala Sekolah:</span>
                  <span className="font-bold">{formData.settings.principal_name || '-'}</span>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3">
              <h4 className="font-bold text-slate-800 flex items-center gap-2 text-sm">
                <ShieldAlert className="w-4 h-4 text-emerald-600" /> Multi-Tenant PostgreSQL RLS
              </h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Setiap sekolah memiliki ruang lingkup data mandiri yang terisolasi menggunakan Row Level Security (RLS) PostgreSQL, menjamin kerahasiaan soal ujian dan rekapitulasi nilai.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Kebijakan Keamanan Ujian */}
      {activeTab === 'security' && (
        <div className="max-w-4xl bg-white rounded-2xl border border-slate-200 p-6 lg:p-8 shadow-sm space-y-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-indigo-600" /> Kebijakan Keamanan Default Ujian
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Standar keamanan berikut akan diterapkan secara otomatis setiap kali guru membuat sesi ujian baru.
            </p>
          </div>

          <div className="space-y-4">
            {/* Toleransi Pelanggaran */}
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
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
                  className="w-36 accent-indigo-600 cursor-pointer"
                />
                <span className="w-12 text-center font-bold text-sm bg-white border border-slate-300 py-1.5 rounded-xl text-indigo-700 shadow-sm">
                  {formData.settings.default_security_policy?.max_violations || 5}x
                </span>
              </div>
            </div>

            {/* Auto Lock */}
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Lock className="w-4 h-4 text-rose-600" /> Auto-Lock Saat Batas Tercapai
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  Kunci layar ujian siswa secara otomatis jika jumlah pelanggaran mencapai batas toleransi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => updateSecurityPolicy('auto_lock_on_limit', !formData.settings.default_security_policy?.auto_lock_on_limit)}
                className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${
                  formData.settings.default_security_policy?.auto_lock_on_limit ? 'bg-rose-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform shadow-md ${
                    formData.settings.default_security_policy?.auto_lock_on_limit ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Sound Alert Pelanggaran */}
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Volume2 className="w-4 h-4 text-amber-600" /> Audio Alarm & Getaran Siswa
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  Bunyikan alarm frekuensi tinggi (Web Audio API / Native) dan getaran khusus pada HP siswa saat pelanggaran terdeteksi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => updateSecurityPolicy('sound_alert', !formData.settings.default_security_policy?.sound_alert)}
                className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${
                  formData.settings.default_security_policy?.sound_alert ? 'bg-amber-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform shadow-md ${
                    formData.settings.default_security_policy?.sound_alert ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Fullscreen Strict */}
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-sky-600" /> Wajibkan Mode Layar Penuh (Fullscreen Enforcement)
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  Siswa wajib berada dalam mode layar penuh (kiosk) untuk membaca dan menjawab soal ujian.
                </p>
              </div>
              <button
                type="button"
                onClick={() => updateSecurityPolicy('strict_fullscreen', !formData.settings.default_security_policy?.strict_fullscreen)}
                className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${
                  formData.settings.default_security_policy?.strict_fullscreen ? 'bg-sky-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform shadow-md ${
                    formData.settings.default_security_policy?.strict_fullscreen ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Copy Paste */}
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-slate-600" /> Izinkan Salin/Tempel (Copy-Paste)
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  Mencegah siswa menempel contekan dari luar ke formulir ujian (Disarankan: NONAKTIF).
                </p>
              </div>
              <button
                type="button"
                onClick={() => updateSecurityPolicy('allow_copy_paste', !formData.settings.default_security_policy?.allow_copy_paste)}
                className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${
                  formData.settings.default_security_policy?.allow_copy_paste ? 'bg-emerald-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform shadow-md ${
                    formData.settings.default_security_policy?.allow_copy_paste ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Sistem & Koneksi Kiosk */}
      {activeTab === 'system' && (
        <div className="max-w-4xl bg-white rounded-2xl border border-slate-200 p-6 lg:p-8 shadow-sm space-y-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Server className="w-5 h-5 text-indigo-600" /> Parameter Server & Kiosk Mobile
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Konfigurasi host backend dan frekuensi deteksi detak jantung realtime untuk sinkronisasi perangkat siswa.
            </p>
          </div>

          <div className="space-y-5">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Alamat Server API / Backend Host
                </label>
                <span className="text-xs text-emerald-600 font-bold flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span> Live Online
                </span>
              </div>
              <input
                type="url"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-mono text-slate-900 focus:bg-white focus:border-sky-500 transition-all outline-none"
                placeholder="http://172.20.10.2:3000"
                value={formData.settings.api_server_url || ''}
                onChange={(e) => updateSetting('api_server_url', e.target.value)}
              />
              <p className="text-xs text-slate-500">
                Alamat IP atau domain yang dibaca oleh aplikasi mobile Kiosk untuk menghubungi server ujian.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Interval Detak Jantung Siswa (Heartbeat)
                </label>
                <select
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium text-slate-900 focus:bg-white focus:border-sky-500 transition-all outline-none"
                  value={formData.settings.heartbeat_interval_sec || 10}
                  onChange={(e) => updateSetting('heartbeat_interval_sec', parseInt(e.target.value, 10))}
                >
                  <option value={5}>5 Detik (Skala Kecil / Responsif Tinggi)</option>
                  <option value={10}>10 Detik (Standar Rekomendasi)</option>
                  <option value={15}>15 Detik (Hemat Bandwidth)</option>
                  <option value={30}>30 Detik (Jaringan Terbatas)</option>
                </select>
                <p className="text-xs text-slate-500">
                  Frekuensi ping ke server untuk memastikan siswa tidak menutup paksa aplikasi.
                </p>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Retensi Log Pelanggaran Selesai
                </label>
                <select
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium text-slate-900 focus:bg-white focus:border-sky-500 transition-all outline-none"
                  value={formData.settings.auto_archive_days || 30}
                  onChange={(e) => updateSetting('auto_archive_days', parseInt(e.target.value, 10))}
                >
                  <option value={7}>7 Hari</option>
                  <option value={30}>30 Hari (1 Bulan - Standar)</option>
                  <option value={90}>90 Hari (1 Semester)</option>
                  <option value={365}>1 Tahun Ajaran Penuh</option>
                </select>
                <p className="text-xs text-slate-500">
                  Laporan dan rekaman pelanggaran diarsipkan secara otomatis setelah periode ini.
                </p>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 mt-4 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Status Layanan & Sub-Sistem Realtime
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
                  <span className="text-slate-500 block mb-1">PostgreSQL DB:</span>
                  <span className="font-bold text-emerald-600 flex items-center gap-1.5">
                    <Database className="w-3.5 h-3.5" /> Supabase Connected
                  </span>
                </div>
                <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
                  <span className="text-slate-500 block mb-1">Realtime WebSocket:</span>
                  <span className="font-bold text-emerald-600 flex items-center gap-1.5">
                    <Wifi className="w-3.5 h-3.5" /> Channel Active
                  </span>
                </div>
                <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
                  <span className="text-slate-500 block mb-1">Student Audio Engine:</span>
                  <span className="font-bold text-sky-600 flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5" /> Web Audio API Ready
                  </span>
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
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Layers className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Total Kelas</span>
                <h3 className="text-3xl font-black text-slate-900 mt-0.5">{stats.classes}</h3>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                <GraduationCap className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Siswa Terdaftar</span>
                <h3 className="text-3xl font-black text-slate-900 mt-0.5">{stats.students}</h3>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Guru Pengawas</span>
                <h3 className="text-3xl font-black text-slate-900 mt-0.5">{stats.teachers}</h3>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <Calendar className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Sesi Ujian</span>
                <h3 className="text-3xl font-black text-slate-900 mt-0.5">{stats.sessions}</h3>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 lg:p-8 shadow-sm space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Pemeliharaan & Cadangan Konfigurasi</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Simpan salinan data berkala untuk keamanan operasional dan audit ujian sekolah.
              </p>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={handleExportConfig}
                className="px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold flex items-center gap-2 transition-all"
              >
                <Download className="w-4 h-4 text-sky-600" />
                <span>Unduh File Konfigurasi Sekolah (.json)</span>
              </button>
              <button
                type="button"
                onClick={() => fetchSettings()}
                className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-bold flex items-center gap-2 transition-all shadow-sm"
              >
                <RotateCcw className="w-4 h-4 text-slate-500" />
                <span>Segarkan Statistik Database</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
