'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Plus, GraduationCap, Users, X, Check } from 'lucide-react';
import styles from '../../guru/sesi/page.module.css';

export default function PenggunaPage() {
  const [profiles, setProfiles] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('guru');
  const [showAddModal, setShowAddModal] = useState(false);
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    role: 'guru',
  });
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  const supabase = createClient();

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (profileData) setProfiles(profileData);

      const { data: studentData } = await supabase
        .from('students')
        .select('*, classes(name)')
        .order('created_at', { ascending: false });

      if (studentData) setStudents(studentData);
    } catch (err) {
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddUser = async (e) => {
    e.preventDefault();
    setCreating(true);
    setError('');

    try {
      // Guru/admin registration via API
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (res.ok) {
        fetchData();
        setShowAddModal(false);
        setFormData({ fullName: '', email: '', password: '', role: 'guru' });
      } else {
        setError(data.error || 'Gagal menambah pengguna.');
      }
    } catch (err) {
      setError('Terjadi kesalahan.');
    } finally {
      setCreating(false);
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
          <h1 className={styles.pageTitle}>Manajemen Pengguna</h1>
          <p className={styles.pageSubtitle}>Kelola akun guru, admin, dan data siswa</p>
        </div>
        <button className="btn btn--primary inline-flex items-center gap-1.5" onClick={() => setShowAddModal(true)}>
          <Plus className="w-4 h-4" />
          <span>Tambah {activeTab === 'guru' ? 'Guru/Admin' : 'Siswa'}</span>
        </button>
      </header>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-4)' }}>
        <button
          className={`btn ${activeTab === 'guru' ? 'btn--primary' : 'btn--ghost'} btn--sm inline-flex items-center gap-1.5`}
          onClick={() => setActiveTab('guru')}
        >
          <GraduationCap className="w-4 h-4" />
          <span>Guru & Admin ({profiles.length})</span>
        </button>
        <button
          className={`btn ${activeTab === 'siswa' ? 'btn--primary' : 'btn--ghost'} btn--sm inline-flex items-center gap-1.5`}
          onClick={() => setActiveTab('siswa')}
        >
          <Users className="w-4 h-4" />
          <span>Siswa ({students.length})</span>
        </button>
      </div>

      {activeTab === 'guru' ? (
        <div className="card">
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th>Nama</th>
                  <th>Email</th>
                  <th>Peran</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {profiles.map(profile => (
                  <tr key={profile.id}>
                    <td style={{ fontWeight: 600 }}>{profile.full_name}</td>
                    <td>{profile.email}</td>
                    <td>
                      <span className={`badge badge--${profile.role === 'admin' ? 'active' : 'completed'}`}>
                        {profile.role === 'admin' ? 'Administrator' : 'Guru'}
                      </span>
                    </td>
                    <td>
                      <span className={`badge badge--${profile.is_active ? 'active' : 'disconnected'}`}>
                        {profile.is_active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                  </tr>
                ))}
                {profiles.length === 0 && (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-tertiary)', padding: 'var(--space-8)' }}>
                      Belum ada data guru/admin.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th>Nama</th>
                  <th>NIS</th>
                  <th>Kelas</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {students.map(student => (
                  <tr key={student.id}>
                    <td style={{ fontWeight: 600 }}>{student.full_name}</td>
                    <td>{student.nis || '-'}</td>
                    <td>{student.classes?.name || '-'}</td>
                    <td>
                      <span className={`badge badge--${student.is_active ? 'active' : 'disconnected'}`}>
                        {student.is_active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                  </tr>
                ))}
                {students.length === 0 && (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-tertiary)', padding: 'var(--space-8)' }}>
                      Belum ada data siswa. Impor dari CSV untuk menambahkan.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add User Modal */}
      {showAddModal && (
        <div className="modal-backdrop" onClick={() => setShowAddModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal__header">
              <h3 className="modal__title">Tambah Guru/Admin</h3>
              <button className="modal__close" onClick={() => setShowAddModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddUser}>
              <div className="modal__body">
                {error && (
                  <div style={{
                    padding: 'var(--space-3) var(--space-4)',
                    background: 'var(--danger-50)',
                    border: '1px solid var(--danger-200)',
                    borderRadius: 'var(--radius-md)',
                    color: 'var(--danger-700)',
                    fontSize: 'var(--text-sm)',
                    marginBottom: 'var(--space-4)',
                  }}>
                    {error}
                  </div>
                )}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                  <div className="form-group">
                    <label className="form-label">Nama Lengkap *</label>
                    <input
                      type="text"
                      className="form-input"
                      value={formData.fullName}
                      onChange={(e) => setFormData(prev => ({ ...prev, fullName: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Email *</label>
                    <input
                      type="email"
                      className="form-input"
                      value={formData.email}
                      onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Kata Sandi *</label>
                    <input
                      type="password"
                      className="form-input"
                      value={formData.password}
                      onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                      required
                      minLength={6}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Peran</label>
                    <select
                      className="form-select"
                      value={formData.role}
                      onChange={(e) => setFormData(prev => ({ ...prev, role: e.target.value }))}
                    >
                      <option value="guru">Guru</option>
                      <option value="admin">Administrator</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="modal__footer">
                <button type="button" className="btn btn--ghost" onClick={() => setShowAddModal(false)}>Batal</button>
                <button type="submit" className="btn btn--primary flex items-center justify-center gap-1.5" disabled={creating}>
                  {creating ? <><span className="spinner spinner--sm"></span> Menambah...</> : <><Check className="w-4 h-4" /> Tambah</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
