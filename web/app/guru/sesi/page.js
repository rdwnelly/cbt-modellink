'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { EXAM_STATUS_LABELS } from '@/lib/constants';
import {
  formatDateTime,
  formatDuration,
  isValidGoogleFormUrl,
  copyToClipboard,
} from '@/lib/utils';
import QRCodeModal from '@/components/QRCodeModal';
import StudentDetailModal from '@/components/StudentDetailModal';
import { buildAppsScript, SESSION_QUESTION_TITLE } from '@/lib/googleForm';
import {
  Plus,
  FileText,
  Copy,
  QrCode,
  Play,
  Trash2,
  LayoutDashboard,
  Pause,
  Square,
  BarChart2,
  Check,
  X,
  Search,
  SlidersHorizontal,
  RefreshCw,
  Users,
  Clock,
  Shield,
  Share2,
  ExternalLink,
  Edit3,
  Calendar,
  Layers,
  ArrowUpDown,
  AlertTriangle,
  GraduationCap,
  Sparkles,
  Info,
  CheckSquare,
  Printer,
  User,
  Lock,
  ClipboardX,
} from 'lucide-react';
import styles from './page.module.css';

// Konversi security_policy (DB) <-> state form. Kunci lain di security_policy dipertahankan server.
function policyToForm(policy = {}) {
  return {
    maxViolations: policy.max_violations ?? 5,
    allowCopyPaste: policy.allow_copy_paste ?? false,
    autoLockOnLimit: policy.auto_lock_on_limit ?? true,
    lateEntryAllowed: policy.late_entry_allowed ?? false,
    lateEntryGraceMinutes: policy.late_entry_grace_minutes ?? 15,
    strictRoster: policy.strict_roster ?? false,
    requireAndroid: policy.require_android ?? false,
    secureForm: policy.secure_form ?? true,
  };
}

function formToPolicy(formData) {
  return {
    max_violations: parseInt(formData.maxViolations, 10),
    allow_copy_paste: formData.allowCopyPaste,
    auto_lock_on_limit: formData.autoLockOnLimit,
    late_entry_allowed: formData.lateEntryAllowed,
    late_entry_grace_minutes: Math.max(0, Math.min(240, parseInt(formData.lateEntryGraceMinutes, 10) || 0)),
    strict_roster: formData.strictRoster,
    require_android: formData.requireAndroid,
    secure_form: formData.secureForm,
  };
}

const PREFILL_FIELD_LABELS = { name: 'Nama', class: 'Kelas', nis: 'NIS', session: 'ID Sesi' };

// Panel Integrasi Google Form (modal Edit Sesi): pra-isi identitas siswa & deteksi pengiriman form
function GoogleFormIntegration({ session, formData, setFormData, onSessionUpdated, onToast }) {
  const [regenerating, setRegenerating] = useState(false);
  const prefill = session?.security_policy?.form_prefill || {};
  const secret = session?.security_policy?.webhook_secret || '';
  const endpoint = typeof window !== 'undefined' ? `${window.location.origin}/api/webhook/form-submit` : '';

  const handleRegenerateSecret = async () => {
    setRegenerating(true);
    try {
      const res = await fetch(`/api/sesi/${session.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ regenerateWebhookSecret: true }),
      });
      const data = await res.json();
      if (res.ok && data.session) {
        onSessionUpdated(data.session);
        onToast('success', 'Secret Diperbarui', 'Perbarui juga CBT_SECRET di Apps Script Google Form.');
      } else {
        onToast('warning', 'Gagal', data.error || 'Gagal membuat secret.');
      }
    } catch {
      onToast('warning', 'Gagal', 'Terjadi kesalahan jaringan.');
    } finally {
      setRegenerating(false);
    }
  };

  const handleCopyScript = async () => {
    const ok = await copyToClipboard(buildAppsScript(endpoint, secret));
    onToast(ok ? 'success' : 'warning', ok ? 'Disalin' : 'Gagal', ok ? 'Skrip Apps Script disalin.' : 'Salin manual dari kotak skrip.');
  };

  return (
    <div style={{
      padding: 'var(--space-3)',
      background: 'var(--bg-primary)',
      borderRadius: 'var(--radius-lg)',
      border: '1px solid var(--border-default)',
      display: 'flex',
      flexDirection: 'column',
      gap: 'var(--space-2)',
      fontSize: 'var(--text-sm)',
    }}>
      <span style={{ fontSize: 'var(--text-xs)', fontWeight: 700, color: 'var(--text-primary)' }}>
        Integrasi Google Form (pengaturan manual)
      </span>
      <span className="form-hint">
        Cara termudah: minta admin memasang <strong>Integrasi Google Form Otomatis</strong> di
        Pengaturan &gt; Integrasi Google Form. Setelah terpasang, seluruh sesi yang memakai form tersebut
        otomatis terhubung tanpa langkah di bawah ini.
      </span>

      <span style={{ fontWeight: 600 }}>1. Pra-isi identitas siswa</span>
      <span className="form-hint">
        Di Google Form: menu &#8942; &gt; <em>Dapatkan link pra-isi</em>. Isi pertanyaan nama dengan <code>NAMA</code>,
        kelas dengan <code>KELAS</code>, nomor ujian dengan <code>NIS</code>, dan pertanyaan &ldquo;{SESSION_QUESTION_TITLE}&rdquo;
        dengan <code>SESI</code>, lalu salin tautannya ke sini. Nama di jawaban siswa akan otomatis sama dengan data CBT.
      </span>
      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
        {Object.entries(PREFILL_FIELD_LABELS).map(([field, label]) => (
          <span key={field} className={`badge ${prefill[field] ? 'badge--active' : 'badge--draft'}`}>
            {label}: {prefill[field] ? 'terhubung' : 'belum'}
          </span>
        ))}
      </div>
      <div style={{ display: 'flex', gap: '6px' }}>
        <input
          type="url"
          className="form-input"
          placeholder="https://docs.google.com/forms/d/e/.../viewform?usp=pp_url&entry.123=NAMA..."
          value={formData.prefillLink}
          onChange={(e) => setFormData(prev => ({ ...prev, prefillLink: e.target.value, prefillTouched: true }))}
        />
        {Object.keys(prefill).length > 0 && (
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => setFormData(prev => ({ ...prev, prefillLink: '', prefillTouched: true, prefillCleared: true }))}
          >
            Hapus
          </button>
        )}
      </div>
      {formData.prefillCleared && !formData.prefillLink && (
        <span className="form-hint">Pra-isi akan dihapus saat perubahan disimpan.</span>
      )}

      <span style={{ fontWeight: 600, marginTop: 'var(--space-2)' }}>2. Tandai siswa selesai saat form dikirim (Apps Script)</span>
      <span className="form-hint">
        Butuh pra-isi <code>SESI</code> di atas. Di Google Form: menu &#8942; &gt; <em>Apps Script</em>, tempel skrip berikut,
        lalu tambahkan pemicu <em>onFormSubmit</em> &rarr; &ldquo;Dari formulir&rdquo; &rarr; &ldquo;Saat formulir dikirim&rdquo;.
      </span>
      {!prefill.session && (
        <span className="form-hint" style={{ color: 'var(--warning-700)' }}>
          Pertanyaan &ldquo;{SESSION_QUESTION_TITLE}&rdquo; belum terhubung, sehingga skrip belum bisa mengenali siswa.
        </span>
      )}
      {secret ? (
        <>
          <textarea
            readOnly
            className="form-input"
            rows={5}
            style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)' }}
            value={buildAppsScript(endpoint, secret)}
          />
          <div style={{ display: 'flex', gap: '6px' }}>
            <button type="button" className="btn btn--ghost btn--sm inline-flex items-center gap-1.5" onClick={handleCopyScript}>
              <Copy className="w-4 h-4" />
              <span>Salin Skrip</span>
            </button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={handleRegenerateSecret} disabled={regenerating}>
              {regenerating ? 'Memproses...' : 'Ganti Secret'}
            </button>
          </div>
        </>
      ) : (
        <button type="button" className="btn btn--ghost btn--sm" onClick={handleRegenerateSecret} disabled={regenerating}>
          {regenerating ? 'Memproses...' : 'Buat Secret Webhook'}
        </button>
      )}
    </div>
  );
}

const policyLabelStyle = { display: 'flex', alignItems: 'center', gap: '8px', fontSize: 'var(--text-sm)', cursor: 'pointer' };

// Kotak kebijakan keamanan yang dipakai modal Buat & Edit Sesi
function SecurityPolicyFields({ formData, setFormData }) {
  const toggle = (key) => (e) => setFormData(prev => ({ ...prev, [key]: e.target.checked }));

  return (
    <div style={{
      padding: 'var(--space-3)',
      background: 'var(--bg-primary)',
      borderRadius: 'var(--radius-lg)',
      border: '1px solid var(--border-default)',
      display: 'flex',
      flexDirection: 'column',
      gap: 'var(--space-2)'
    }}>
      <span style={{ fontSize: 'var(--text-xs)', fontWeight: 700, color: 'var(--text-primary)' }}>
        Kebijakan Keamanan & Anti-Curang
      </span>
      <label style={policyLabelStyle}>
        <input type="checkbox" checked={formData.autoLockOnLimit} onChange={toggle('autoLockOnLimit')} />
        <span>Kunci ujian otomatis saat pelanggaran mencapai batas</span>
      </label>
      <label style={policyLabelStyle}>
        <input type="checkbox" checked={formData.allowCopyPaste} onChange={toggle('allowCopyPaste')} />
        <span>Izinkan salin-tempel teks (Copy-Paste)</span>
      </label>
      <label style={policyLabelStyle}>
        <input type="checkbox" checked={formData.lateEntryAllowed} onChange={toggle('lateEntryAllowed')} />
        <span>Izinkan siswa terlambat masuk kapan saja saat ujian berjalan</span>
      </label>
      {!formData.lateEntryAllowed && (
        <label style={{ ...policyLabelStyle, paddingLeft: '24px', cursor: 'default' }}>
          <span>Batas masuk</span>
          <input
            type="number"
            min={0}
            max={240}
            className="form-input"
            style={{ width: '80px', padding: '4px 8px' }}
            value={formData.lateEntryGraceMinutes}
            onChange={(e) => setFormData(prev => ({ ...prev, lateEntryGraceMinutes: e.target.value }))}
          />
          <span>menit setelah ujian dimulai (siswa yang sudah masuk tetap bisa melanjutkan)</span>
        </label>
      )}
      <label style={policyLabelStyle}>
        <input type="checkbox" checked={formData.strictRoster} onChange={toggle('strictRoster')} />
        <span>Hanya siswa terdaftar di Manajemen Kelas yang boleh masuk (cegah nama palsu / joki)</span>
      </label>
      <label style={policyLabelStyle}>
        <input type="checkbox" checked={formData.requireAndroid} onChange={toggle('requireAndroid')} />
        <span>Wajib memakai aplikasi Android CBT (tolak masuk dari browser)</span>
      </label>
      <label style={policyLabelStyle}>
        <input type="checkbox" checked={formData.secureForm ?? true} onChange={toggle('secureForm')} />
        <span>
          Mode Soal Aman: soal ditampilkan langsung oleh aplikasi sehingga tidak bisa diseleksi, disalin, atau
          dicari (termasuk di iPhone). Form yang wajib login Google / unggah file otomatis memakai tampilan biasa.
        </span>
      </label>
    </div>
  );
}

export default function SesiPage() {
  const [sessions, setSessions] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [classFilter, setClassFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');

  // Bulk Selection
  const [selectedIds, setSelectedIds] = useState(new Set());

  // Modals & Drawers
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingSession, setEditingSession] = useState(null);

  const [selectedQR, setSelectedQR] = useState(null);
  const [shareSession, setShareSession] = useState(null);

  const [viewingParticipants, setViewingParticipants] = useState(null);
  // Peserta yang detailnya sedang ditampilkan sebagai popup (dari daftar peserta)
  const [detailStudent, setDetailStudent] = useState(null);

  const [deleteConfirm, setDeleteConfirm] = useState(null); // { type: 'single'|'bulk', id?: string }

  // Form State (Shared for Create & Edit)
  const initialForm = {
    title: '',
    googleFormUrl: '',
    durationMinutes: 60,
    classIds: [],
    ...policyToForm(),
  };
  const [formData, setFormData] = useState(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Toast Notifications
  const [toasts, setToasts] = useState([]);
  const addToast = (type, title, message) => {
    const id = Date.now() + Math.random().toString();
    setToasts(prev => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [resSessions, resClasses] = await Promise.all([
        fetch('/api/sesi'),
        fetch('/api/kelas'),
      ]);

      const dataSessions = await resSessions.json();
      if (dataSessions.sessions) {
        setSessions(dataSessions.sessions);
      }

      const dataClasses = await resClasses.json();
      if (dataClasses.classes) {
        setClasses(dataClasses.classes);
      }
    } catch (err) {
      console.error('Fetch data error:', err);
      addToast('danger', 'Gagal', 'Terjadi kesalahan saat memuat data sesi.');
    } finally {
      setLoading(false);
    }
  };

  // Muat data saat halaman dibuka
  useEffect(() => {
    // Pemuatan data awal dari server (setState utama terjadi setelah await)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchData();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // KPI Statistics
  const stats = useMemo(() => {
    const total = sessions.length;
    const active = sessions.filter(s => s.status === 'active').length;
    const draft = sessions.filter(s => s.status === 'draft').length;
    const totalStudents = sessions.reduce((acc, curr) => {
      const count = Array.isArray(curr.student_sessions) ? curr.student_sessions.length : 0;
      return acc + count;
    }, 0);
    return { total, active, draft, totalStudents };
  }, [sessions]);

  // Map Class IDs to Names helper
  const classMap = useMemo(() => {
    const map = new Map();
    classes.forEach(c => map.set(c.id, c.name));
    return map;
  }, [classes]);

  const getAssignedClassNames = (classIds) => {
    if (!classIds || !Array.isArray(classIds) || classIds.length === 0) {
      return 'Semua Kelas';
    }
    const names = classIds.map(id => classMap.get(id)).filter(Boolean);
    return names.length > 0 ? names.join(', ') : 'Semua Kelas';
  };

  // Filter & Sort Sessions
  const filteredSessions = useMemo(() => {
    return sessions.filter(session => {
      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = session.title?.toLowerCase().includes(q);
        const matchCode = session.exam_code?.toLowerCase().includes(q);
        const matchTeacher = session.teacher?.full_name?.toLowerCase().includes(q);
        if (!matchTitle && !matchCode && !matchTeacher) return false;
      }

      // Status
      if (statusFilter !== 'all' && session.status !== statusFilter) {
        return false;
      }

      // Class Filter
      if (classFilter !== 'all') {
        const assigned = session.class_ids || [];
        if (assigned.length > 0 && !assigned.includes(classFilter)) {
          return false;
        }
      }

      return true;
    }).sort((a, b) => {
      if (sortBy === 'newest') {
        return new Date(b.created_at) - new Date(a.created_at);
      }
      if (sortBy === 'title_asc') {
        return a.title.localeCompare(b.title);
      }
      if (sortBy === 'duration_desc') {
        return (b.duration_minutes || 0) - (a.duration_minutes || 0);
      }
      if (sortBy === 'duration_asc') {
        return (a.duration_minutes || 0) - (b.duration_minutes || 0);
      }
      if (sortBy === 'participants_desc') {
        const aCount = a.student_sessions?.length || 0;
        const bCount = b.student_sessions?.length || 0;
        return bCount - aCount;
      }
      return 0;
    });
  }, [sessions, searchQuery, statusFilter, classFilter, sortBy]);

  // Open Create Modal
  const openCreateModal = () => {
    setFormData(initialForm);
    setFormError('');
    setShowCreateModal(true);
  };

  // Open Edit Modal
  const openEditModal = (session) => {
    setEditingSession(session);
    setFormData({
      title: session.title || '',
      googleFormUrl: session.google_form_url || '',
      durationMinutes: session.duration_minutes || 60,
      classIds: session.class_ids || [],
      ...policyToForm(session.security_policy || {}),
      prefillLink: '',
      prefillTouched: false,
      prefillCleared: false,
    });
    setFormError('');
    setShowEditModal(true);
  };

  // Handle Create Session
  const handleCreateSession = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError('');

    if (!isValidGoogleFormUrl(formData.googleFormUrl)) {
      setFormError('URL Google Form tidak valid. Pastikan tautan dari docs.google.com/forms/');
      setSubmitting(false);
      return;
    }

    try {
      const res = await fetch('/api/sesi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: formData.title.trim(),
          googleFormUrl: formData.googleFormUrl.trim(),
          durationMinutes: parseInt(formData.durationMinutes, 10),
          classIds: formData.classIds,
          securityPolicy: formToPolicy(formData),
        }),
      });

      const data = await res.json();
      if (res.ok && data.session) {
        setSessions(prev => [data.session, ...prev]);
        setShowCreateModal(false);
        addToast('success', 'Berhasil', `Sesi ujian "${data.session.title}" berhasil dibuat!`);
      } else {
        setFormError(data.error || 'Gagal membuat sesi ujian.');
      }
    } catch (err) {
      setFormError('Terjadi kesalahan jaringan. Coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Edit Session
  const handleEditSession = async (e) => {
    e.preventDefault();
    if (!editingSession) return;
    setSubmitting(true);
    setFormError('');

    if (!isValidGoogleFormUrl(formData.googleFormUrl)) {
      setFormError('URL Google Form tidak valid. Pastikan tautan dari docs.google.com/forms/');
      setSubmitting(false);
      return;
    }

    try {
      const res = await fetch(`/api/sesi/${editingSession.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: formData.title.trim(),
          googleFormUrl: formData.googleFormUrl.trim(),
          durationMinutes: parseInt(formData.durationMinutes, 10),
          classIds: formData.classIds,
          securityPolicy: formToPolicy(formData),
          // Hanya kirim bila guru mengubah tautan pra-isi (string kosong = hapus)
          ...(formData.prefillTouched ? { prefillLink: formData.prefillLink.trim() } : {}),
        }),
      });

      const data = await res.json();
      if (res.ok && data.session) {
        setSessions(prev => prev.map(s => (s.id === editingSession.id ? data.session : s)));
        setShowEditModal(false);
        setEditingSession(null);
        addToast('success', 'Tersimpan', `Perubahan sesi "${data.session.title}" berhasil diperbarui.`);
      } else {
        setFormError(data.error || 'Gagal memperbarui sesi ujian.');
      }
    } catch (err) {
      setFormError('Terjadi kesalahan jaringan. Coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Regenerate Exam Code (Draft Sessions only)
  const handleRegenerateCode = async (sessionId) => {
    if (!confirm('Buat kode ujian acak baru? Kode lama tidak akan berlaku lagi.')) return;

    try {
      const res = await fetch(`/api/sesi/${sessionId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ regenerateCode: true }),
      });

      const data = await res.json();
      if (res.ok && data.session) {
        setSessions(prev => prev.map(s => (s.id === sessionId ? data.session : s)));
        if (editingSession?.id === sessionId) {
          setEditingSession(data.session);
        }
        addToast('success', 'Kode Diperbarui', `Kode ujian baru: ${data.session.exam_code}`);
      } else {
        addToast('warning', 'Gagal', data.error || 'Gagal memperbarui kode.');
      }
    } catch (err) {
      addToast('danger', 'Error', 'Terjadi kesalahan jaringan.');
    }
  };

  // Handle Duplicate Session
  const handleDuplicateSession = async (session) => {
    try {
      const res = await fetch('/api/sesi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `${session.title} (Salinan)`,
          googleFormUrl: session.google_form_url,
          durationMinutes: session.duration_minutes,
          classIds: session.class_ids || [],
          securityPolicy: session.security_policy,
        }),
      });

      const data = await res.json();
      if (res.ok && data.session) {
        setSessions(prev => [data.session, ...prev]);
        addToast('success', 'Sesi Digandakan', `Sesi salinan "${data.session.title}" siap dengan kode ${data.session.exam_code}!`);
      } else {
        addToast('warning', 'Gagal', data.error || 'Gagal menggandakan sesi.');
      }
    } catch (err) {
      addToast('danger', 'Error', 'Gagal menduplikasi sesi ujian.');
    }
  };

  // Handle Status Transitions (Start, Pause, Resume, End)
  const handleStatusChange = async (sessionId, newStatus) => {
    const session = sessions.find(s => s.id === sessionId);
    if (newStatus === 'ended') {
      if (!confirm(`Akhiri sesi "${session?.title}" sekarang? Peserta tidak akan bisa mengerjakan lagi.`)) return;
    }

    try {
      const res = await fetch(`/api/sesi/${sessionId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });

      const data = await res.json();
      if (res.ok && data.session) {
        setSessions(prev => prev.map(s => (s.id === sessionId ? data.session : s)));
        const label = EXAM_STATUS_LABELS[newStatus] || newStatus;
        addToast('info', 'Status Berubah', `Status sesi kini: ${label}`);
      } else {
        addToast('warning', 'Gagal', data.error || 'Gagal mengubah status sesi.');
      }
    } catch (err) {
      addToast('danger', 'Error', 'Terjadi kesalahan server.');
    }
  };

  // Handle Single Delete
  const handleDeleteSession = async (sessionId) => {
    try {
      const res = await fetch(`/api/sesi/${sessionId}`, { method: 'DELETE' });
      if (res.ok) {
        setSessions(prev => prev.filter(s => s.id !== sessionId));
        setSelectedIds(prev => {
          const next = new Set(prev);
          next.delete(sessionId);
          return next;
        });
        setDeleteConfirm(null);
        addToast('success', 'Terhapus', 'Sesi ujian berhasil dihapus permanen.');
      } else {
        const data = await res.json();
        addToast('warning', 'Gagal', data.error || 'Gagal menghapus sesi.');
      }
    } catch (err) {
      addToast('danger', 'Error', 'Gagal menghapus sesi ujian.');
    }
  };

  // Handle Bulk Delete
  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    const ids = Array.from(selectedIds);

    try {
      const res = await fetch('/api/sesi', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionIds: ids }),
      });

      const data = await res.json();
      if (res.ok) {
        setSessions(prev => prev.filter(s => !selectedIds.has(s.id)));
        setSelectedIds(new Set());
        setDeleteConfirm(null);
        addToast('success', 'Aksi Massal Selesai', `${data.count} sesi ujian berhasil dihapus.`);
      } else {
        addToast('warning', 'Gagal', data.error || 'Gagal menghapus sesi terpilih.');
      }
    } catch (err) {
      addToast('danger', 'Error', 'Terjadi kesalahan saat menghapus massal.');
    }
  };

  // Handle Bulk End (Akhiri Massal)
  const handleBulkEnd = async () => {
    if (selectedIds.size === 0) return;
    if (!confirm(`Akhiri ${selectedIds.size} sesi terpilih sekaligus?`)) return;

    const ids = Array.from(selectedIds);
    let successCount = 0;

    for (const id of ids) {
      const s = sessions.find(item => item.id === id);
      if (s && (s.status === 'active' || s.status === 'paused')) {
        try {
          const res = await fetch(`/api/sesi/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'ended' }),
          });
          if (res.ok) successCount++;
        } catch (e) {
          console.error('Error ending session:', id, e);
        }
      }
    }

    fetchData();
    setSelectedIds(new Set());
    addToast('success', 'Aksi Massal', `${successCount} sesi ujian berhasil diakhiri.`);
  };

  // Toggle selection
  const toggleSelectSession = (id) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllFiltered = () => {
    if (selectedIds.size === filteredSessions.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredSessions.map(s => s.id)));
    }
  };

  // WhatsApp Broadcast Text Formatter
  const getShareText = (session) => {
    if (!session) return '';
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const link = `${origin}/masuk-ujian?code=${session.exam_code}`;
    const targetClasses = getAssignedClassNames(session.class_ids);

    return `📢 *INFORMASI UJIAN ONLINE*
📝 *Ujian*: ${session.title}
🔑 *Kode Ujian*: \`${session.exam_code}\`
⏱️ *Durasi*: ${session.duration_minutes} Menit
👥 *Kelas Sasaran*: ${targetClasses}
🔗 *Link Masuk*: ${link}

*Ketentuan Ujian:*
1. Masuk menggunakan Link di atas atau input kode ujian.
2. Kerjakan di Google Chrome atau Aplikasi CBT Mobile resmi.
3. Dilarang berpindah aplikasi, membuka tab lain, atau melakukan tangkapan layar. Sistem mencatat pelanggaran secara otomatis!

Selamat mengerjakan & junjung tinggi kejujuran! 🚀`;
  };

  const handleCopyShare = async (session) => {
    const text = getShareText(session);
    await copyToClipboard(text);
    addToast('success', 'Disalin ke Clipboard', 'Teks instruksi ujian siap dikirim ke WhatsApp / grup kelas!');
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
      {/* Toast Notification Container */}
      <div className="toast-container">
        {toasts.map(toast => (
          <div key={toast.id} className={`toast toast--${toast.type}`}>
            <div className="toast__body">
              <div className="toast__title">{toast.title}</div>
              <div className="toast__message">{toast.message}</div>
            </div>
            <button className="toast__close" onClick={() => setToasts(prev => prev.filter(t => t.id !== toast.id))}>
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      {/* Page Header */}
      <header className={styles.pageHeader}>
        <div className={styles.headerLeft}>
          <div className={styles.titleRow}>
            <h1 className={styles.pageTitle}>Kelola Sesi Ujian</h1>
            <span className={styles.counterBadge}>
              <Layers className="w-3.5 h-3.5" />
              <span>{sessions.length} Sesi Terdaftar</span>
            </span>
          </div>
          <p className={styles.pageSubtitle}>
            Atur parameter ujian, tautkan Google Form, kelola kelas sasaran, dan pantau pengawasan secara kolaboratif.
          </p>
        </div>
        <div className={styles.headerActions}>
          <button className="btn btn--secondary inline-flex items-center gap-1.5" onClick={fetchData}>
            <RefreshCw className="w-4 h-4" />
            <span>Segarkan</span>
          </button>
          <button className="btn btn--primary inline-flex items-center gap-1.5" onClick={openCreateModal}>
            <Plus className="w-4 h-4" />
            <span>Buat Sesi Ujian</span>
          </button>
        </div>
      </header>

      {/* KPI Stats Cards */}
      {/* Ringkasan sesi — bento asimetris */}
      <div className="bento">
        <div className="bento-tile bento-tile--primary bento-col-5 bento-full-sm">
          <span className="bento-tile__head">
            <span className="bento-tile__icon"><FileText /></span>
            <span className="bento-tile__label">Total Sesi Ujian</span>
          </span>
          <span className="bento-tile__value">{stats.total}</span>
          <span className="bento-tile__hint">Seluruh sesi yang pernah dibuat</span>
        </div>

        <div className="bento-tile bento-tile--success bento-col-7">
          <span className="bento-tile__head">
            <span className="bento-tile__icon"><Play /></span>
            <span className="bento-tile__label">Sedang Berlangsung</span>
          </span>
          <span className="bento-tile__value">
            {stats.active}
            {stats.active > 0 && <span className={styles.pulseDot} title="Sedang berlangsung" />}
          </span>
          <span className="bento-tile__hint">Siswa dapat masuk sekarang</span>
        </div>

        <div className="bento-tile bento-tile--warning bento-col-6">
          <span className="bento-tile__head">
            <span className="bento-tile__icon"><Clock /></span>
            <span className="bento-tile__label">Siap Dimulai (Draf)</span>
          </span>
          <span className="bento-tile__value">{stats.draft}</span>
          <span className="bento-tile__hint">Menunggu dijalankan guru</span>
        </div>

        <div className="bento-tile bento-tile--violet bento-col-6">
          <span className="bento-tile__head">
            <span className="bento-tile__icon"><Users /></span>
            <span className="bento-tile__label">Total Siswa Tergabung</span>
          </span>
          <span className="bento-tile__value">{stats.totalStudents}</span>
          <span className="bento-tile__hint">Akumulasi seluruh sesi</span>
        </div>
      </div>

      {/* Search & Filter Controls Bar */}
      <div className={styles.controlsBar}>
        <div className={styles.controlsTop}>
          {/* Live Search */}
          <div className={styles.searchWrapper}>
            <Search className={`w-4 h-4 ${styles.searchIcon}`} />
            <input
              type="text"
              className={styles.searchInput}
              placeholder="Cari nama ujian, kode (6 digit), atau guru pembuat..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button className={styles.clearSearchBtn} onClick={() => setSearchQuery('')} title="Hapus pencarian">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Target Class Filter & Sort Dropdowns */}
          <div className={styles.filterControls}>
            <select
              className={styles.selectInput}
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              title="Filter Rombel Sasaran"
            >
              <option value="all">Semua Rombel Sasaran</option>
              {classes.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>

            <select
              className={styles.selectInput}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              title="Urutkan Sesi"
            >
              <option value="newest">Terbaru Dibuat</option>
              <option value="title_asc">Nama Ujian (A-Z)</option>
              <option value="duration_desc">Durasi Terlama</option>
              <option value="duration_asc">Durasi Terpendek</option>
              <option value="participants_desc">Peserta Terbanyak</option>
            </select>
          </div>
        </div>

        {/* Status Pills */}
        <div className={styles.filterPills}>
          <button
            className={`${styles.pillBtn} ${statusFilter === 'all' ? styles.pillActive : ''}`}
            onClick={() => setStatusFilter('all')}
          >
            <span>Semua Sesi</span>
            <span className={styles.pillCount}>{sessions.length}</span>
          </button>
          <button
            className={`${styles.pillBtn} ${statusFilter === 'active' ? styles.pillActive : ''}`}
            onClick={() => setStatusFilter('active')}
          >
            <span>Sedang Ujian</span>
            <span className={styles.pillCount}>{sessions.filter(s => s.status === 'active').length}</span>
          </button>
          <button
            className={`${styles.pillBtn} ${statusFilter === 'draft' ? styles.pillActive : ''}`}
            onClick={() => setStatusFilter('draft')}
          >
            <span>Draft</span>
            <span className={styles.pillCount}>{sessions.filter(s => s.status === 'draft').length}</span>
          </button>
          <button
            className={`${styles.pillBtn} ${statusFilter === 'paused' ? styles.pillActive : ''}`}
            onClick={() => setStatusFilter('paused')}
          >
            <span>Dijeda</span>
            <span className={styles.pillCount}>{sessions.filter(s => s.status === 'paused').length}</span>
          </button>
          <button
            className={`${styles.pillBtn} ${statusFilter === 'ended' ? styles.pillActive : ''}`}
            onClick={() => setStatusFilter('ended')}
          >
            <span>Selesai</span>
            <span className={styles.pillCount}>{sessions.filter(s => s.status === 'ended').length}</span>
          </button>

          {filteredSessions.length > 0 && (
            <button
              className={styles.pillBtn}
              style={{ marginLeft: 'auto', background: selectedIds.size > 0 ? 'var(--primary-50)' : 'transparent' }}
              onClick={selectAllFiltered}
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>{selectedIds.size === filteredSessions.length ? 'Batal Pilih Semua' : 'Pilih Semua'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Session Cards Grid */}
      {filteredSessions.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state__icon">
              <FileText className="w-12 h-12 text-slate-300 mx-auto mb-2" />
            </div>
            <div className="empty-state__title">Tidak ada sesi ujian yang cocok</div>
            <div className="empty-state__description">
              {searchQuery || statusFilter !== 'all' || classFilter !== 'all'
                ? 'Coba atur ulang kata kunci pencarian atau filter status Anda.'
                : 'Buat sesi ujian pertama Anda dengan menautkan Google Form.'}
            </div>
            <button
              className="btn btn--primary inline-flex items-center gap-1.5"
              style={{ marginTop: 'var(--space-4)' }}
              onClick={openCreateModal}
            >
              <Plus className="w-4 h-4" />
              <span>Buat Sesi Ujian Baru</span>
            </button>
          </div>
        </div>
      ) : (
        <div className={styles.sessionGrid}>
          {filteredSessions.map(session => {
            const isSelected = selectedIds.has(session.id);
            const participantCount = session.student_sessions?.length || 0;
            const targetClasses = getAssignedClassNames(session.class_ids);
            const secPolicy = session.security_policy || {};

            return (
              <div
                key={session.id}
                data-status={session.status}
                className={`${styles.sessionCard} ${isSelected ? styles.cardSelected : ''}`}
              >
                {/* Header */}
                <div className={styles.cardHeader}>
                  <div className={styles.cardHeaderLeft}>
                    <input
                      type="checkbox"
                      className={styles.sessionCheckbox}
                      checked={isSelected}
                      onChange={() => toggleSelectSession(session.id)}
                      title="Pilih sesi untuk aksi massal"
                    />
                    <div className={styles.sessionTitleBlock}>
                      <h3 className={styles.sessionTitle} title={session.title}>
                        {session.title}
                      </h3>
                      <div className={styles.metaTagsRow}>
                        <span className={`${styles.tagPill} ${styles.tagTeacher}`} title="Guru pembuat sesi">
                          <User className="w-3.5 h-3.5 shrink-0" />
                          {session.teacher?.full_name || 'Admin'}
                        </span>
                        <span className={`${styles.tagPill} ${styles.tagClasses}`} title="Target Rombel">
                          <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                          {targetClasses}
                        </span>
                      </div>
                    </div>
                  </div>

                  <span className={`badge badge--${session.status}`}>
                    <span className="badge__dot"></span>
                    {EXAM_STATUS_LABELS[session.status]}
                  </span>
                </div>

                {/* Body */}
                <div className={styles.cardBody}>
                  {/* Exam Code Box */}
                  <div className={styles.codeBanner}>
                    <div className={styles.codeInfo}>
                      <span className={styles.codeLabel}>Kode Masuk Ujian</span>
                      <span className={styles.codeValue}>{session.exam_code}</span>
                    </div>
                    <div className={styles.codeActions}>
                      <button
                        className={styles.btnIconMini}
                        onClick={async () => {
                          await copyToClipboard(session.exam_code);
                          addToast('success', 'Kode Disalin', `Kode ${session.exam_code} berhasil disalin!`);
                        }}
                        title="Salin kode ujian"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        className={styles.btnIconMini}
                        onClick={() => setSelectedQR(session)}
                        title="Tampilkan QR Code"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                      </button>
                      <button
                        className={styles.btnIconMini}
                        onClick={() => setShareSession(session)}
                        title="Bagikan Teks Instruksi"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Details List */}
                  <div className={styles.detailsList}>
                    <div className={styles.detailRow}>
                      <span className={styles.detailLabel}>
                        <Clock className="w-3.5 h-3.5" />
                        <span>Durasi Ujian</span>
                      </span>
                      <span className={styles.detailVal}>{formatDuration(session.duration_minutes)}</span>
                    </div>

                    <div className={styles.detailRow}>
                      <span className={styles.detailLabel}>
                        <Users className="w-3.5 h-3.5" />
                        <span>Peserta Bergabung</span>
                      </span>
                      <button
                        className={styles.participantBadge}
                        onClick={() => setViewingParticipants(session)}
                        title="Klik untuk melihat daftar peserta"
                      >
                        <span>{participantCount} Siswa</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    </div>

                    <div className={styles.detailRow}>
                      <span className={styles.detailLabel}>
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Dibuat</span>
                      </span>
                      <span className={styles.detailVal}>{formatDateTime(session.created_at)}</span>
                    </div>
                  </div>

                  {/* Micro Security Policy Tags */}
                  <div className={styles.securityRow}>
                    <span className={styles.secPill} title="Batas pelanggaran">
                      <Shield className="w-3.5 h-3.5 shrink-0" />
                      Maks. {secPolicy.max_violations ?? 5}x pelanggaran
                    </span>
                    <span className={styles.secPill} title="Kunci otomatis">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      Kunci otomatis {secPolicy.auto_lock_on_limit !== false ? 'aktif' : 'nonaktif'}
                    </span>
                    <span className={styles.secPill} title="Salin tempel">
                      <ClipboardX className="w-3.5 h-3.5 shrink-0" />
                      Salin-tempel {secPolicy.allow_copy_paste ? 'diizinkan' : 'dilarang'}
                    </span>
                  </div>
                </div>

                {/* Footer Action Buttons */}
                <div className={styles.cardFooter}>
                  <div className={styles.cardFooterPrimary}>
                    {/* Draft Actions */}
                    {session.status === 'draft' && (
                      <button
                        className="btn btn--accent btn--sm inline-flex items-center gap-1.5"
                        onClick={() => handleStatusChange(session.id, 'active')}
                      >
                        <Play className="w-3.5 h-3.5 fill-white" />
                        <span>Mulai Ujian</span>
                      </button>
                    )}

                    {/* Active Actions */}
                    {session.status === 'active' && (
                      <>
                        <Link
                          href="/guru/dashboard"
                          className="btn btn--primary btn--sm inline-flex items-center gap-1.5"
                        >
                          <LayoutDashboard className="w-3.5 h-3.5" />
                          <span>Pantau Live</span>
                        </Link>
                        <button
                          className="btn btn--ghost btn--sm"
                          onClick={() => handleStatusChange(session.id, 'paused')}
                          title="Jeda ujian sementara"
                        >
                          <Pause className="w-3.5 h-3.5 text-amber-600" />
                          <span>Jeda</span>
                        </button>
                        <button
                          className="btn btn--danger-soft btn--sm"
                          onClick={() => handleStatusChange(session.id, 'ended')}
                          title="Akhiri ujian"
                        >
                          <Square className="w-3.5 h-3.5" />
                          <span>Akhiri</span>
                        </button>
                      </>
                    )}

                    {/* Paused Actions */}
                    {session.status === 'paused' && (
                      <>
                        <button
                          className="btn btn--accent btn--sm inline-flex items-center gap-1"
                          onClick={() => handleStatusChange(session.id, 'active')}
                        >
                          <Play className="w-3.5 h-3.5 fill-white" />
                          <span>Lanjutkan</span>
                        </button>
                        <button
                          className="btn btn--danger-soft btn--sm"
                          onClick={() => handleStatusChange(session.id, 'ended')}
                        >
                          <Square className="w-3.5 h-3.5" />
                          <span>Akhiri</span>
                        </button>
                      </>
                    )}

                    {/* Ended Actions */}
                    {session.status === 'ended' && (
                      <Link
                        href="/guru/laporan"
                        className="btn btn--secondary btn--sm inline-flex items-center gap-1"
                      >
                        <BarChart2 className="w-3.5 h-3.5 text-primary-600" />
                        <span>Lihat Laporan</span>
                      </Link>
                    )}
                  </div>

                  {/* Secondary Context Actions: Edit, Duplicate, Kartu Ujian, Delete */}
                  <div className={styles.cardFooterSecondary}>
                    <Link
                      href={`/guru/kartu-ujian?sessionId=${session.id}`}
                      className="btn btn--ghost btn--sm p-2 text-primary-600"
                      title="Cetak Kartu Peserta Ujian untuk Sesi Ini"
                    >
                      <Printer className="w-3.5 h-3.5" />
                    </Link>
                    <button
                      className="btn btn--ghost btn--sm p-2"
                      onClick={() => openEditModal(session)}
                      title="Edit Sesi Ujian"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      className="btn btn--ghost btn--sm p-2"
                      onClick={() => handleDuplicateSession(session)}
                      title="Duplikat Sesi Ini"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    {(session.status === 'draft' || session.status === 'ended') && (
                      <button
                        className="btn btn--ghost btn--sm p-2 text-danger-600 hover:bg-danger-50"
                        onClick={() => setDeleteConfirm({ type: 'single', id: session.id, title: session.title })}
                        title="Hapus Sesi"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Floating Bulk Toolbar */}
      {selectedIds.size > 0 && (
        <div className={styles.bulkToolbar}>
          <div className={styles.bulkInfo}>
            <CheckSquare className="w-4 h-4 inline mr-2 text-primary-400" />
            <span>{selectedIds.size} Sesi Terpilih</span>
          </div>
          <div className={styles.bulkActions}>
            <button
              className="btn btn--warning btn--sm inline-flex items-center gap-1"
              onClick={handleBulkEnd}
              title="Akhiri sesi aktif yang terpilih"
            >
              <Square className="w-3.5 h-3.5" />
              <span>Akhiri Terpilih</span>
            </button>
            <button
              className="btn btn--danger btn--sm inline-flex items-center gap-1"
              onClick={() => setDeleteConfirm({ type: 'bulk' })}
              title="Hapus sesi terpilih"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus Terpilih</span>
            </button>
            <button
              className="btn btn--ghost btn--sm text-white hover:bg-neutral-800"
              onClick={() => setSelectedIds(new Set())}
            >
              Batal
            </button>
          </div>
        </div>
      )}

      {/* =========================================================================
          Create Session Modal
         ========================================================================= */}
      {showCreateModal && (
        <div className="modal-backdrop" onClick={() => setShowCreateModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '580px' }}>
            <div className="modal__header">
              <div>
                <h3 className="modal__title">Buat Sesi Ujian Baru</h3>
                <p className="modal__subtitle">Atur parameter dan tautkan instrumen Google Form</p>
              </div>
              <button className="modal__close" onClick={() => setShowCreateModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateSession}>
              <div className="modal__body" style={{ maxHeight: '72vh', overflowY: 'auto' }}>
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
                    <label className="form-label" htmlFor="create-title">Nama / Judul Ujian *</label>
                    <input
                      id="create-title"
                      type="text"
                      className="form-input"
                      placeholder="Contoh: Ujian Tengah Semester Matematika Wajib"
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
                      placeholder="https://docs.google.com/forms/d/e/.../viewform"
                      value={formData.googleFormUrl}
                      onChange={(e) => setFormData(prev => ({ ...prev, googleFormUrl: e.target.value }))}
                      required
                    />
                    <span className="form-hint">
                      Salin tautan formulir Google Form yang sudah siap untuk dikerjakan siswa.
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
                    <div className="form-group">
                      <label className="form-label" htmlFor="create-duration">Durasi Pengerjaan (Menit) *</label>
                      <input
                        id="create-duration"
                        type="number"
                        className="form-input"
                        min="5"
                        max="360"
                        value={formData.durationMinutes}
                        onChange={(e) => setFormData(prev => ({ ...prev, durationMinutes: e.target.value }))}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label" htmlFor="create-max-viol">Batas Pelanggaran *</label>
                      <input
                        id="create-max-viol"
                        type="number"
                        className="form-input"
                        min="1"
                        max="50"
                        value={formData.maxViolations}
                        onChange={(e) => setFormData(prev => ({ ...prev, maxViolations: e.target.value }))}
                        required
                      />
                    </div>
                  </div>

                  {/* Target Class Assignment */}
                  <div className="form-group">
                    <label className="form-label">Rombel / Kelas Sasaran</label>
                    <span className="form-hint" style={{ marginBottom: '8px', display: 'block' }}>
                      Pilih kelas yang berhak mengikuti ujian ini (atau kosongkan untuk Semua Kelas).
                    </span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      <button
                        type="button"
                        className={`${styles.pillBtn} ${formData.classIds.length === 0 ? styles.pillActive : ''}`}
                        onClick={() => setFormData(prev => ({ ...prev, classIds: [] }))}
                      >
                        Semua Kelas
                      </button>
                      {classes.map(c => {
                        const isAssigned = formData.classIds.includes(c.id);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            className={`${styles.pillBtn} ${isAssigned ? styles.pillActive : ''}`}
                            onClick={() => {
                              setFormData(prev => {
                                const current = new Set(prev.classIds);
                                if (current.has(c.id)) current.delete(c.id);
                                else current.add(c.id);
                                return { ...prev, classIds: Array.from(current) };
                              });
                            }}
                          >
                            <span>{c.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Security Policy Checkboxes */}
                  <SecurityPolicyFields formData={formData} setFormData={setFormData} />
                </div>
              </div>
              <div className="modal__footer">
                <button type="button" className="btn btn--ghost" onClick={() => setShowCreateModal(false)}>
                  Batal
                </button>
                <button type="submit" className="btn btn--primary" disabled={submitting}>
                  {submitting ? (
                    <>
                      <span className="spinner spinner--sm"></span>
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-1.5">
                      <Check className="w-4 h-4" />
                      <span>Buat Sesi Ujian</span>
                    </span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          Edit Session Modal
         ========================================================================= */}
      {showEditModal && editingSession && (
        <div className="modal-backdrop" onClick={() => setShowEditModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '580px' }}>
            <div className="modal__header">
              <div>
                <h3 className="modal__title">Edit Sesi Ujian</h3>
                <p className="modal__subtitle">Ubah pengaturan, waktu, atau rombel sasaran</p>
              </div>
              <button className="modal__close" onClick={() => setShowEditModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleEditSession}>
              <div className="modal__body" style={{ maxHeight: '72vh', overflowY: 'auto' }}>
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

                {/* Exam Code & Reset Banner */}
                <div style={{
                  padding: 'var(--space-3)',
                  background: 'var(--bg-primary)',
                  borderRadius: 'var(--radius-lg)',
                  border: '1px solid var(--border-default)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 'var(--space-4)'
                }}>
                  <div>
                    <span style={{ fontSize: '10px', textTransform: 'uppercase', fontWeight: 700, color: 'var(--text-tertiary)' }}>
                      Kode Ujian Aktif
                    </span>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-lg)', fontWeight: 800, color: 'var(--primary-600)' }}>
                      {editingSession.exam_code}
                    </div>
                  </div>
                  {editingSession.status === 'draft' && (
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm inline-flex items-center gap-1.5"
                      onClick={() => handleRegenerateCode(editingSession.id)}
                      title="Generate kode ujian baru"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Ganti Kode</span>
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                  <div className="form-group">
                    <label className="form-label" htmlFor="edit-title">Nama / Judul Ujian *</label>
                    <input
                      id="edit-title"
                      type="text"
                      className="form-input"
                      value={formData.title}
                      onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="edit-url">URL Google Form *</label>
                    <input
                      id="edit-url"
                      type="url"
                      className="form-input"
                      value={formData.googleFormUrl}
                      onChange={(e) => setFormData(prev => ({ ...prev, googleFormUrl: e.target.value }))}
                      required
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
                    <div className="form-group">
                      <label className="form-label" htmlFor="edit-duration">Durasi Pengerjaan (Menit) *</label>
                      <input
                        id="edit-duration"
                        type="number"
                        className="form-input"
                        min="5"
                        max="360"
                        value={formData.durationMinutes}
                        onChange={(e) => setFormData(prev => ({ ...prev, durationMinutes: e.target.value }))}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label" htmlFor="edit-max-viol">Batas Pelanggaran *</label>
                      <input
                        id="edit-max-viol"
                        type="number"
                        className="form-input"
                        min="1"
                        max="50"
                        value={formData.maxViolations}
                        onChange={(e) => setFormData(prev => ({ ...prev, maxViolations: e.target.value }))}
                        required
                      />
                    </div>
                  </div>

                  {/* Target Class Assignment */}
                  <div className="form-group">
                    <label className="form-label">Rombel / Kelas Sasaran</label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '6px' }}>
                      <button
                        type="button"
                        className={`${styles.pillBtn} ${formData.classIds.length === 0 ? styles.pillActive : ''}`}
                        onClick={() => setFormData(prev => ({ ...prev, classIds: [] }))}
                      >
                        Semua Kelas
                      </button>
                      {classes.map(c => {
                        const isAssigned = formData.classIds.includes(c.id);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            className={`${styles.pillBtn} ${isAssigned ? styles.pillActive : ''}`}
                            onClick={() => {
                              setFormData(prev => {
                                const current = new Set(prev.classIds);
                                if (current.has(c.id)) current.delete(c.id);
                                else current.add(c.id);
                                return { ...prev, classIds: Array.from(current) };
                              });
                            }}
                          >
                            <span>{c.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Security Policy Checkboxes */}
                  <SecurityPolicyFields formData={formData} setFormData={setFormData} />
                  {editingSession && (
                    <GoogleFormIntegration
                      session={editingSession}
                      formData={formData}
                      setFormData={setFormData}
                      onToast={addToast}
                      onSessionUpdated={(updated) => {
                        setEditingSession(updated);
                        setSessions(prev => prev.map(s => (s.id === updated.id ? updated : s)));
                      }}
                    />
                  )}
                </div>
              </div>
              <div className="modal__footer">
                <button type="button" className="btn btn--ghost" onClick={() => setShowEditModal(false)}>
                  Batal
                </button>
                <button type="submit" className="btn btn--primary" disabled={submitting}>
                  {submitting ? (
                    <>
                      <span className="spinner spinner--sm"></span>
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-1.5">
                      <Check className="w-4 h-4" />
                      <span>Simpan Perubahan</span>
                    </span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          Quick Share to WhatsApp / Clipboard Modal
         ========================================================================= */}
      {shareSession && (
        <div className="modal-backdrop" onClick={() => setShareSession(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '540px' }}>
            <div className="modal__header">
              <div>
                <h3 className="modal__title">Bagikan Instruksi Ujian</h3>
                <p className="modal__subtitle">Format siap kirim untuk WhatsApp, Telegram, atau grup kelas</p>
              </div>
              <button className="modal__close" onClick={() => setShareSession(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="modal__body">
              <div className={styles.shareBox}>
                {getShareText(shareSession)}
              </div>
            </div>
            <div className="modal__footer" style={{ justifyContent: 'space-between' }}>
              <button
                type="button"
                className="btn btn--secondary btn--sm inline-flex items-center gap-1.5"
                onClick={async () => {
                  const origin = typeof window !== 'undefined' ? window.location.origin : '';
                  await copyToClipboard(`${origin}/masuk-ujian?code=${shareSession.exam_code}`);
                  addToast('success', 'Tautan Disalin', 'Tautan masuk ujian langsung berhasil disalin!');
                }}
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Salin Tautan Langsung</span>
              </button>

              <button
                type="button"
                className="btn btn--primary inline-flex items-center gap-1.5"
                onClick={() => handleCopyShare(shareSession)}
              >
                <Copy className="w-4 h-4" />
                <span>Salin Pesan Broadcast</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          Drawer Preview Peserta Ujian
         ========================================================================= */}
      {viewingParticipants && (
        <div className={styles.drawerBackdrop} onClick={() => setViewingParticipants(null)}>
          <div className={styles.drawer} onClick={(e) => e.stopPropagation()}>
            <div className={styles.drawerHeader}>
              <div>
                <h3 className={styles.drawerTitle}>Daftar Peserta Sesi</h3>
                <p className={styles.drawerSubtitle}>
                  {viewingParticipants.title} • Kode: {viewingParticipants.exam_code}
                </p>
              </div>
              <button className="modal__close" onClick={() => setViewingParticipants(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className={styles.drawerBody}>
              {(!viewingParticipants.student_sessions || viewingParticipants.student_sessions.length === 0) ? (
                <div className="empty-state" style={{ padding: 'var(--space-8) 0' }}>
                  <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                  <div className="empty-state__title">Belum ada siswa yang bergabung</div>
                  <div className="empty-state__description">
                    Bagikan kode ujian atau QR Code kepada siswa untuk mulai bergabung.
                  </div>
                </div>
              ) : (
                viewingParticipants.student_sessions.map((st, idx) => (
                  <button
                    type="button"
                    key={st.id || idx}
                    className={`${styles.participantCard} is-clickable`}
                    onClick={() => setDetailStudent(st)}
                    aria-label={`Lihat detail ${st.student_name}`}
                  >
                    <div className={styles.partInfo}>
                      <span className={styles.partName}>{st.student_name}</span>
                      <span className={styles.partMeta}>
                        NIS: {st.student_nis || '-'} • Rombel: {st.student_class}
                      </span>
                      <span className={styles.partMeta} style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
                        Masuk: {st.joined_at ? formatDateTime(st.joined_at) : '-'}
                      </span>
                    </div>
                    <div className={styles.partStatus}>
                      <span className={`badge badge--${st.status || 'active'}`}>
                        {st.status === 'completed' ? 'Selesai' : st.status === 'locked' ? 'Terkunci' : 'Aktif'}
                      </span>
                      {(st.violation_count > 0) && (
                        <span style={{ fontSize: '11px', color: 'var(--danger-600)', fontWeight: 700 }}>
                          <AlertTriangle className="w-3 h-3 inline mr-1" />
                          {st.violation_count}x pelanggaran
                        </span>
                      )}
                    </div>
                  </button>
                ))
              )}
            </div>

            <div className={styles.drawerFooter}>
              {viewingParticipants.status === 'active' && (
                <Link
                  href="/guru/dashboard"
                  className="btn btn--primary inline-flex items-center gap-1.5"
                  onClick={() => setViewingParticipants(null)}
                >
                  <LayoutDashboard className="w-4 h-4" />
                  <span>Buka Live Monitoring</span>
                </Link>
              )}
              <button
                className="btn btn--ghost"
                onClick={() => setViewingParticipants(null)}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Popup detail peserta (di atas laci daftar peserta) */}
      {detailStudent && viewingParticipants?.student_sessions?.some((x) => x.id === detailStudent.id) && (
        <StudentDetailModal
          student={detailStudent}
          sessionId={viewingParticipants.id}
          zIndex={1100}
          onClose={() => setDetailStudent(null)}
        />
      )}

      {/* =========================================================================
          Delete Confirmation Modal
         ========================================================================= */}
      {deleteConfirm && (
        <div className="modal-backdrop" onClick={() => setDeleteConfirm(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '440px' }}>
            <div className="modal__header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{
                  width: '32px', height: '32px', borderRadius: '50%',
                  background: 'var(--danger-50)', color: 'var(--danger-600)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <h3 className="modal__title">Konfirmasi Hapus</h3>
              </div>
              <button className="modal__close" onClick={() => setDeleteConfirm(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="modal__body">
              {deleteConfirm.type === 'bulk' ? (
                <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
                  Yakin ingin menghapus <strong>{selectedIds.size} sesi ujian terpilih</strong> secara permanen?
                  Semua riwayat peserta dan catatan pelanggaran sesi tersebut akan terhapus.
                </p>
              ) : (
                <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
                  Yakin ingin menghapus sesi <strong>&quot;{deleteConfirm.title}&quot;</strong>?
                  Data yang dihapus tidak dapat dikembalikan.
                </p>
              )}
            </div>
            <div className="modal__footer">
              <button className="btn btn--ghost" onClick={() => setDeleteConfirm(null)}>
                Batal
              </button>
              <button
                className="btn btn--danger inline-flex items-center gap-1.5"
                onClick={() => {
                  if (deleteConfirm.type === 'bulk') handleBulkDelete();
                  else handleDeleteSession(deleteConfirm.id);
                }}
              >
                <Trash2 className="w-4 h-4" />
                <span>Hapus Permanen</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          QR Code Modal
         ========================================================================= */}
      <QRCodeModal
        isOpen={Boolean(selectedQR)}
        onClose={() => setSelectedQR(null)}
        session={selectedQR}
      />
    </div>
  );
}
