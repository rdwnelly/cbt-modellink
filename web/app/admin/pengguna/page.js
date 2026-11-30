'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  GraduationCap,
  Shield,
  ShieldCheck,
  Users,
  Search,
  RefreshCw,
  Edit3,
  Key,
  Trash2,
  Check,
  X,
  UserCheck,
  UserX,
  AlertTriangle,
  Lock,
  Mail,
  User,
  Crown,
  Layers,
  ArrowUpDown,
  FileText,
} from 'lucide-react';
import styles from './page.module.css';

export default function PenggunaPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all'); // 'all' | 'guru' | 'admin' | 'active' | 'inactive'
  const [sortBy, setSortBy] = useState('name_asc');

  // Modals State
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  // Selected User for Edit / Password
  const [selectedUser, setSelectedUser] = useState(null);

  // Form State: Add User
  const [addForm, setAddForm] = useState({
    fullName: '',
    email: '',
    password: '',
    role: 'guru',
  });

  // Form State: Edit User
  const [editForm, setEditForm] = useState({
    fullName: '',
    email: '',
    role: 'guru',
    isActive: true,
  });

  // Form State: Password Reset
  const [passwordForm, setPasswordForm] = useState({
    newPassword: '',
    confirmPassword: '',
  });

  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Toast State
  const [toasts, setToasts] = useState([]);
  const addToast = (type, title, message) => {
    const id = Date.now() + Math.random().toString();
    setToasts(prev => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/pengguna');
      const data = await res.json();
      if (data.users) {
        setUsers(data.users);
      } else if (data.error) {
        addToast('danger', 'Gagal', data.error);
      }
    } catch (err) {
      console.error('Fetch users error:', err);
      addToast('danger', 'Error', 'Terjadi kesalahan saat memuat data pengguna.');
    } finally {
      setLoading(false);
    }
  };

  // Muat data saat halaman dibuka
  useEffect(() => {
    // Pemuatan data awal dari server (setState utama terjadi setelah await)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchUsers();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // KPI Statistics
  const stats = useMemo(() => {
    const total = users.length;
    const guru = users.filter(u => u.role === 'guru').length;
    const admin = users.filter(u => u.role === 'admin').length;
    const active = users.filter(u => u.is_active).length;
    return { total, guru, admin, active };
  }, [users]);

  // Filtered & Sorted Users
  const filteredUsers = useMemo(() => {
    return users.filter(u => {
      // Search by Name or Email
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = u.full_name?.toLowerCase().includes(q);
        const matchEmail = u.email?.toLowerCase().includes(q);
        if (!matchName && !matchEmail) return false;
      }

      // Filter
      if (roleFilter === 'guru' && u.role !== 'guru') return false;
      if (roleFilter === 'admin' && u.role !== 'admin') return false;
      if (roleFilter === 'active' && !u.is_active) return false;
      if (roleFilter === 'inactive' && u.is_active) return false;

      return true;
    }).sort((a, b) => {
      if (sortBy === 'name_asc') {
        return (a.full_name || '').localeCompare(b.full_name || '');
      }
      if (sortBy === 'newest') {
        return new Date(b.created_at) - new Date(a.created_at);
      }
      if (sortBy === 'sessions_desc') {
        return (b.exam_session_count || 0) - (a.exam_session_count || 0);
      }
      return 0;
    });
  }, [users, searchQuery, roleFilter, sortBy]);

  // Handlers
  const handleOpenAddModal = () => {
    setAddForm({ fullName: '', email: '', password: '', role: 'guru' });
    setFormError('');
    setShowAddModal(true);
  };

  const handleAddUser = async (e) => {
    e.preventDefault();
    setFormSubmitting(true);
    setFormError('');

    try {
      const res = await fetch('/api/admin/pengguna', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(addForm),
      });

      const data = await res.json();
      if (res.ok && data.user) {
        setUsers(prev => [data.user, ...prev]);
        setShowAddModal(false);
        addToast('success', 'Akun Dibuat', `Akun ${data.user.full_name} (${data.user.role === 'admin' ? 'Admin' : 'Guru'}) berhasil ditambahkan.`);
      } else {
        setFormError(data.error || 'Gagal menambahkan akun pengguna.');
      }
    } catch (err) {
      setFormError('Terjadi kesalahan jaringan.');
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleOpenEditModal = (user) => {
    setSelectedUser(user);
    setEditForm({
      fullName: user.full_name || '',
      email: user.email || '',
      role: user.role || 'guru',
      isActive: user.is_active ?? true,
    });
    setFormError('');
    setShowEditModal(true);
  };

  const handleEditUser = async (e) => {
    e.preventDefault();
    if (!selectedUser) return;
    setFormSubmitting(true);
    setFormError('');

    try {
      const res = await fetch(`/api/admin/pengguna/${selectedUser.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm),
      });

      const data = await res.json();
      if (res.ok && data.user) {
        setUsers(prev => prev.map(u => (u.id === selectedUser.id ? { ...u, ...data.user } : u)));
        setShowEditModal(false);
        setSelectedUser(null);
        addToast('success', 'Tersimpan', `Data akun ${data.user.full_name} berhasil diperbarui.`);
      } else {
        setFormError(data.error || 'Gagal memperbarui data pengguna.');
      }
    } catch (err) {
      setFormError('Terjadi kesalahan jaringan.');
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleOpenPasswordModal = (user) => {
    setSelectedUser(user);
    setPasswordForm({ newPassword: '', confirmPassword: '' });
    setFormError('');
    setShowPasswordModal(true);
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!selectedUser) return;
    setFormError('');

    if (passwordForm.newPassword.length < 6) {
      setFormError('Kata sandi baru minimal 6 karakter.');
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setFormError('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setFormSubmitting(true);
    try {
      const res = await fetch(`/api/admin/pengguna/${selectedUser.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordForm.newPassword }),
      });

      const data = await res.json();
      if (res.ok) {
        setShowPasswordModal(false);
        setSelectedUser(null);
        addToast('success', 'Kata Sandi Diperbarui', `Kata sandi untuk ${selectedUser.full_name} berhasil diubah.`);
      } else {
        setFormError(data.error || 'Gagal memperbarui kata sandi.');
      }
    } catch (err) {
      setFormError('Terjadi kesalahan jaringan.');
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleToggleActive = async (user) => {
    if (user.is_superadmin) {
      addToast('warning', 'Dilindungi', 'Akun Administrator Utama tidak dapat dinonaktifkan.');
      return;
    }

    const nextState = !user.is_active;
    try {
      const res = await fetch(`/api/admin/pengguna/${user.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: nextState }),
      });

      const data = await res.json();
      if (res.ok) {
        setUsers(prev => prev.map(u => (u.id === user.id ? { ...u, is_active: nextState } : u)));
        addToast('info', 'Status Berubah', `Akun ${user.full_name} kini ${nextState ? 'Aktif' : 'Nonaktif'}.`);
      } else {
        addToast('danger', 'Gagal', data.error || 'Gagal mengubah status akun.');
      }
    } catch (err) {
      addToast('danger', 'Error', 'Terjadi kesalahan server.');
    }
  };

  const handleDeleteUser = async (user) => {
    try {
      const res = await fetch(`/api/admin/pengguna/${user.id}`, {
        method: 'DELETE',
      });

      const data = await res.json();
      if (res.ok) {
        setUsers(prev => prev.filter(u => u.id !== user.id));
        setDeleteConfirm(null);
        addToast('success', 'Terhapus', `Akun ${user.full_name} berhasil dihapus permanen.`);
      } else {
        addToast('warning', 'Gagal', data.error || 'Gagal menghapus pengguna.');
      }
    } catch (err) {
      addToast('danger', 'Error', 'Terjadi kesalahan jaringan.');
    }
  };

  // Helper avatar background colors based on name
  const getAvatarGradient = (name, role) => {
    if (role === 'admin') return 'linear-gradient(135deg, #1e3a8a, #2563eb)';
    const colors = [
      'linear-gradient(135deg, #059669, #10b981)',
      'linear-gradient(135deg, #0891b2, #06b6d4)',
      'linear-gradient(135deg, #7c3aed, #8b5cf6)',
      'linear-gradient(135deg, #d97706, #f59e0b)',
    ];
    let sum = 0;
    for (let i = 0; i < (name || '').length; i++) sum += name.charCodeAt(i);
    return colors[sum % colors.length];
  };

  const getInitials = (name) => {
    if (!name) return 'U';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return parts[0].slice(0, 2).toUpperCase();
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <div className="spinner spinner--xl"></div>
      </div>
    );
  }

  return (
    <div className={styles.penggunaPage}>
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
            <h1 className={styles.pageTitle}>Manajemen Akun Pengguna</h1>
            <span className={styles.counterBadge}>
              <Shield className="w-3.5 h-3.5" />
              <span>{users.length} Akun Guru & Admin</span>
            </span>
          </div>
          <p className={styles.pageSubtitle}>
            Kelola hak akses, tambah akun guru baru, reset kata sandi, dan atur peran administrator sekolah.
          </p>
        </div>

        <div className={styles.headerActions}>
          <button className="btn btn--secondary inline-flex items-center gap-1.5" onClick={fetchUsers}>
            <RefreshCw className="w-4 h-4" />
            <span>Segarkan</span>
          </button>
          <button className="btn btn--primary inline-flex items-center gap-1.5" onClick={handleOpenAddModal}>
            <Plus className="w-4 h-4" />
            <span>Tambah Pengguna</span>
          </button>
        </div>
      </header>

      {/* KPI Stat Cards */}
      {/* Ringkasan akun — bento asimetris */}
      <div className="bento">
        <div className="bento-tile bento-tile--primary bento-col-6 bento-full-sm">
          <span className="bento-tile__head">
            <span className="bento-tile__icon"><Users /></span>
            <span className="bento-tile__label">Total Akun Pengguna</span>
          </span>
          <span className="bento-tile__value">{stats.total}</span>
          <span className="bento-tile__hint">Guru dan administrator sekolah</span>
        </div>

        <div className="bento-tile bento-tile--accent bento-col-6">
          <span className="bento-tile__head">
            <span className="bento-tile__icon"><GraduationCap /></span>
            <span className="bento-tile__label">Guru Terdaftar</span>
          </span>
          <span className="bento-tile__value">{stats.guru}</span>
          <span className="bento-tile__hint">Dapat membuat & mengawasi ujian</span>
        </div>

        <div className="bento-tile bento-tile--violet bento-col-6">
          <span className="bento-tile__head">
            <span className="bento-tile__icon"><ShieldCheck /></span>
            <span className="bento-tile__label">Administrator</span>
          </span>
          <span className="bento-tile__value">{stats.admin}</span>
          <span className="bento-tile__hint">Akses penuh pengaturan sekolah</span>
        </div>

        <div className="bento-tile bento-tile--success bento-col-6">
          <span className="bento-tile__head">
            <span className="bento-tile__icon"><UserCheck /></span>
            <span className="bento-tile__label">Akun Aktif</span>
          </span>
          <span className="bento-tile__value">{stats.active}</span>
          <span className="bento-tile__hint">Bisa login ke dasbor</span>
        </div>
      </div>

      {/* Controls Bar (Search, Role Filter, Sort) */}
      <div className={styles.controlsBar}>
        <div className={styles.controlsTop}>
          {/* Live Search */}
          <div className={styles.searchWrapper}>
            <Search className={`w-4 h-4 ${styles.searchIcon}`} />
            <input
              type="text"
              className={styles.searchInput}
              placeholder="Cari berdasarkan nama atau email pengguna..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button className={styles.clearSearchBtn} onClick={() => setSearchQuery('')}>
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Sort Dropdown */}
          <div className={styles.filterControls}>
            <select
              className={styles.selectInput}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              title="Urutkan Pengguna"
            >
              <option value="name_asc">Nama Lengkap (A-Z)</option>
              <option value="newest">Terbaru Terdaftar</option>
              <option value="sessions_desc">Sesi Ujian Terbanyak</option>
            </select>
          </div>
        </div>

        {/* Filter Pills */}
        <div className={styles.filterPills}>
          <button
            className={`${styles.pillBtn} ${roleFilter === 'all' ? styles.pillActive : ''}`}
            onClick={() => setRoleFilter('all')}
          >
            <span>Semua Akun</span>
            <span className={styles.pillCount}>{users.length}</span>
          </button>
          <button
            className={`${styles.pillBtn} ${roleFilter === 'guru' ? styles.pillActive : ''}`}
            onClick={() => setRoleFilter('guru')}
          >
            <span>Guru</span>
            <span className={styles.pillCount}>{stats.guru}</span>
          </button>
          <button
            className={`${styles.pillBtn} ${roleFilter === 'admin' ? styles.pillActive : ''}`}
            onClick={() => setRoleFilter('admin')}
          >
            <span>Administrator</span>
            <span className={styles.pillCount}>{stats.admin}</span>
          </button>
          <button
            className={`${styles.pillBtn} ${roleFilter === 'active' ? styles.pillActive : ''}`}
            onClick={() => setRoleFilter('active')}
          >
            <span>Aktif</span>
            <span className={styles.pillCount}>{stats.active}</span>
          </button>
          <button
            className={`${styles.pillBtn} ${roleFilter === 'inactive' ? styles.pillActive : ''}`}
            onClick={() => setRoleFilter('inactive')}
          >
            <span>Nonaktif</span>
            <span className={styles.pillCount}>{stats.total - stats.active}</span>
          </button>
        </div>
      </div>

      {/* Daftar pengguna: tiap baris jadi tile bento, jadi tidak perlu bingkai kartu */}
      <div>
        <div className="table-wrapper">
          <table className="table table--bento table--bento-grid">
            <thead>
              <tr>
                <th style={{ width: '48px' }}>Pengguna</th>
                <th>Nama Lengkap</th>
                <th>Email Akun</th>
                <th>Peran</th>
                <th>Sesi Ujian</th>
                <th>Status Akun</th>
                <th style={{ textAlign: 'right' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map(user => {
                const isSuper = user.is_superadmin;
                return (
                  <tr
                    key={user.id}
                    data-tone={!user.is_active ? 'muted' : user.role === 'admin' ? 'violet' : 'accent'}
                  >
                    {/* Judul tile: avatar + nama dalam satu baris */}
                    <td>
                      <div
                        className={styles.userAvatar}
                        style={{ background: getAvatarGradient(user.full_name, user.role) }}
                      >
                        {getInitials(user.full_name)}
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                            {user.full_name}
                          </span>
                          {isSuper && (
                            <span className={styles.superadminBadge} title="Akun Resmi Super Admin">
                              <Crown className="w-3 h-3 text-amber-600 fill-amber-500" />
                              <span>Super Admin</span>
                            </span>
                          )}
                        </div>
                        <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
                          ID: {user.id.substring(0, 8)}...
                        </span>
                      </div>
                    </td>
                    <td data-label="Email" data-span="full">
                      <div className="inline-flex items-center gap-1.5" style={{ fontSize: 'var(--text-xs)' }}>
                        <Mail className="w-3.5 h-3.5 text-slate-400" />
                        <span style={{ fontFamily: 'var(--font-mono)' }}>{user.email}</span>
                      </div>
                    </td>
                    <td data-label="Peran">
                      <span className={`badge badge--${user.role === 'admin' ? 'active' : 'completed'}`}>
                        {user.role === 'admin' ? <><ShieldCheck className="w-3.5 h-3.5 inline mr-1" />Administrator</> : <><GraduationCap className="w-3.5 h-3.5 inline mr-1" />Guru</>}
                      </span>
                    </td>
                    <td data-label="Sesi ujian">
                      <span className="badge badge--neutral" style={{ fontSize: '11px' }}>
                        <FileText className="w-3.5 h-3.5 inline mr-1" />{user.exam_session_count || 0} sesi
                      </span>
                    </td>
                    <td data-label="Status">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <button
                          type="button"
                          className={`${styles.switchToggle} ${user.is_active ? styles.switchToggleActive : ''}`}
                          onClick={() => handleToggleActive(user)}
                          disabled={isSuper}
                          title={isSuper ? 'Akun Superadmin tidak dapat dinonaktifkan' : (user.is_active ? 'Nonaktifkan akun' : 'Aktifkan akun')}
                        >
                          <span className={`${styles.switchThumb} ${user.is_active ? styles.switchThumbActive : ''}`} />
                        </button>
                        <span style={{ fontSize: '11px', fontWeight: 600, color: user.is_active ? 'var(--accent-600)' : 'var(--text-tertiary)' }}>
                          {user.is_active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>
                    </td>
                    <td data-label="Aksi" style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <button
                          className="btn btn--ghost btn--sm p-1.5"
                          onClick={() => handleOpenEditModal(user)}
                          title="Edit Profil Pengguna"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          className="btn btn--ghost btn--sm p-1.5 text-primary-600 hover:bg-primary-50"
                          onClick={() => handleOpenPasswordModal(user)}
                          title="Ganti Kata Sandi"
                        >
                          <Key className="w-3.5 h-3.5" />
                        </button>
                        {!isSuper && (
                          <button
                            className="btn btn--ghost btn--sm p-1.5 text-danger-600 hover:bg-danger-50"
                            onClick={() => setDeleteConfirm(user)}
                            title="Hapus Pengguna"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredUsers.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: 'var(--space-10)', color: 'var(--text-tertiary)' }}>
                    Tidak ada akun pengguna yang cocok dengan kriteria pencarian.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* =========================================================================
          Add User Modal
         ========================================================================= */}
      {showAddModal && (
        <div className="modal-backdrop" onClick={() => setShowAddModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div className="modal__header">
              <div>
                <h3 className="modal__title">Tambah Pengguna Baru</h3>
                <p className="modal__subtitle">Daftarkan akun Guru atau Administrator baru</p>
              </div>
              <button className="modal__close" onClick={() => setShowAddModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddUser}>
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
                    <label className="form-label" htmlFor="add-name">Nama Lengkap *</label>
                    <input
                      id="add-name"
                      type="text"
                      className="form-input"
                      placeholder="Contoh: Dra. Nurhayati, M.Pd"
                      value={addForm.fullName}
                      onChange={(e) => setAddForm(prev => ({ ...prev, fullName: e.target.value }))}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="add-email">Alamat Email *</label>
                    <input
                      id="add-email"
                      type="email"
                      className="form-input"
                      placeholder="email@sekolah.sch.id"
                      value={addForm.email}
                      onChange={(e) => setAddForm(prev => ({ ...prev, email: e.target.value }))}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="add-password">Kata Sandi Awal *</label>
                    <input
                      id="add-password"
                      type="password"
                      className="form-input"
                      placeholder="Minimal 6 karakter"
                      value={addForm.password}
                      onChange={(e) => setAddForm(prev => ({ ...prev, password: e.target.value }))}
                      required
                      minLength={6}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="add-role">Peran / Hak Akses</label>
                    <select
                      id="add-role"
                      className="form-select"
                      value={addForm.role}
                      onChange={(e) => setAddForm(prev => ({ ...prev, role: e.target.value }))}
                    >
                      <option value="guru">Guru (Pembuat & Pengawas Ujian)</option>
                      <option value="admin">Administrator (Akses Penuh Sistem)</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="modal__footer">
                <button type="button" className="btn btn--ghost" onClick={() => setShowAddModal(false)}>
                  Batal
                </button>
                <button type="submit" className="btn btn--primary inline-flex items-center gap-1.5" disabled={formSubmitting}>
                  {formSubmitting ? (
                    <>
                      <span className="spinner spinner--sm"></span>
                      <span>Mendaftarkan...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Buat Akun</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          Edit User Modal
         ========================================================================= */}
      {showEditModal && selectedUser && (
        <div className="modal-backdrop" onClick={() => setShowEditModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div className="modal__header">
              <div>
                <h3 className="modal__title">Edit Data Pengguna</h3>
                <p className="modal__subtitle">Perbarui nama, email, atau hak akses akun</p>
              </div>
              <button className="modal__close" onClick={() => setShowEditModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleEditUser}>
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
                    <label className="form-label" htmlFor="edit-name">Nama Lengkap *</label>
                    <input
                      id="edit-name"
                      type="text"
                      className="form-input"
                      value={editForm.fullName}
                      onChange={(e) => setEditForm(prev => ({ ...prev, fullName: e.target.value }))}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="edit-email">Alamat Email *</label>
                    <input
                      id="edit-email"
                      type="email"
                      className="form-input"
                      value={editForm.email}
                      onChange={(e) => setEditForm(prev => ({ ...prev, email: e.target.value }))}
                      required
                      disabled={selectedUser.is_superadmin}
                    />
                    {selectedUser.is_superadmin && (
                      <span className="form-hint">Email akun Superadmin dilindungi.</span>
                    )}
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="edit-role">Peran / Hak Akses</label>
                    <select
                      id="edit-role"
                      className="form-select"
                      value={editForm.role}
                      onChange={(e) => setEditForm(prev => ({ ...prev, role: e.target.value }))}
                      disabled={selectedUser.is_superadmin}
                    >
                      <option value="guru">Guru (Pembuat & Pengawas Ujian)</option>
                      <option value="admin">Administrator (Akses Penuh Sistem)</option>
                    </select>
                    {selectedUser.is_superadmin && (
                      <span className="form-hint">Peran Superadmin tidak dapat diubah.</span>
                    )}
                  </div>

                  {!selectedUser.is_superadmin && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingTop: '4px' }}>
                      <input
                        id="edit-active"
                        type="checkbox"
                        checked={editForm.isActive}
                        onChange={(e) => setEditForm(prev => ({ ...prev, isActive: e.target.checked }))}
                      />
                      <label htmlFor="edit-active" style={{ fontSize: 'var(--text-sm)', cursor: 'pointer' }}>
                        Akun aktif dan diizinkan masuk ke sistem
                      </label>
                    </div>
                  )}
                </div>
              </div>
              <div className="modal__footer">
                <button type="button" className="btn btn--ghost" onClick={() => setShowEditModal(false)}>
                  Batal
                </button>
                <button type="submit" className="btn btn--primary inline-flex items-center gap-1.5" disabled={formSubmitting}>
                  {formSubmitting ? (
                    <>
                      <span className="spinner spinner--sm"></span>
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Simpan Perubahan</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          Change Password Modal
         ========================================================================= */}
      {showPasswordModal && selectedUser && (
        <div className="modal-backdrop" onClick={() => setShowPasswordModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '440px' }}>
            <div className="modal__header">
              <div>
                <h3 className="modal__title">Ganti Kata Sandi</h3>
                <p className="modal__subtitle">Reset kata sandi untuk akun {selectedUser.full_name}</p>
              </div>
              <button className="modal__close" onClick={() => setShowPasswordModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleChangePassword}>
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
                    <label className="form-label" htmlFor="pass-new">Kata Sandi Baru *</label>
                    <input
                      id="pass-new"
                      type="password"
                      className="form-input"
                      placeholder="Minimal 6 karakter"
                      value={passwordForm.newPassword}
                      onChange={(e) => setPasswordForm(prev => ({ ...prev, newPassword: e.target.value }))}
                      required
                      minLength={6}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="pass-confirm">Ulangi Kata Sandi Baru *</label>
                    <input
                      id="pass-confirm"
                      type="password"
                      className="form-input"
                      placeholder="Masukkan kembali kata sandi"
                      value={passwordForm.confirmPassword}
                      onChange={(e) => setPasswordForm(prev => ({ ...prev, confirmPassword: e.target.value }))}
                      required
                      minLength={6}
                    />
                  </div>
                </div>
              </div>
              <div className="modal__footer">
                <button type="button" className="btn btn--ghost" onClick={() => setShowPasswordModal(false)}>
                  Batal
                </button>
                <button type="submit" className="btn btn--primary inline-flex items-center gap-1.5" disabled={formSubmitting}>
                  {formSubmitting ? (
                    <>
                      <span className="spinner spinner--sm"></span>
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <Key className="w-4 h-4" />
                      <span>Perbarui Kata Sandi</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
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
                <h3 className="modal__title">Hapus Akun Pengguna</h3>
              </div>
              <button className="modal__close" onClick={() => setDeleteConfirm(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="modal__body">
              <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
                Yakin ingin menghapus akun <strong>&quot;{deleteConfirm.full_name}&quot;</strong> ({deleteConfirm.email})?
                Akun ini tidak akan dapat login lagi ke sistem.
              </p>
            </div>
            <div className="modal__footer">
              <button className="btn btn--ghost" onClick={() => setDeleteConfirm(null)}>
                Batal
              </button>
              <button
                className="btn btn--danger inline-flex items-center gap-1.5"
                onClick={() => handleDeleteUser(deleteConfirm)}
              >
                <Trash2 className="w-4 h-4" />
                <span>Hapus Pengguna</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
