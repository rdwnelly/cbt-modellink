'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Plus, Trash2, X, Check } from 'lucide-react';
import styles from '../../guru/sesi/page.module.css';

export default function KelasPage() {
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [formData, setFormData] = useState({ name: '', grade: '', academicYear: '2026/2027' });
  const [creating, setCreating] = useState(false);

  const supabase = createClient();

  useEffect(() => {
    fetchClasses();
  }, []);

  const fetchClasses = async () => {
    try {
      const { data } = await supabase
        .from('classes')
        .select('*, students(count)')
        .order('name');
      if (data) setClasses(data);
    } catch (err) {
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddClass = async (e) => {
    e.preventDefault();
    setCreating(true);

    try {
      // Get school_id dari profil user
      const { data: { user } } = await supabase.auth.getUser();
      const { data: profile } = await supabase
        .from('profiles')
        .select('school_id')
        .eq('id', user.id)
        .single();

      const { error } = await supabase
        .from('classes')
        .insert({
          school_id: profile.school_id,
          name: formData.name,
          grade: formData.grade,
          academic_year: formData.academicYear,
        });

      if (!error) {
        fetchClasses();
        setShowAddModal(false);
        setFormData({ name: '', grade: '', academicYear: '2026/2027' });
      }
    } catch (err) {
      console.error('Error:', err);
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteClass = async (id) => {
    if (!confirm('Yakin ingin menghapus kelas ini?')) return;
    await supabase.from('classes').delete().eq('id', id);
    fetchClasses();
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
          <h1 className={styles.pageTitle}>Manajemen Kelas</h1>
          <p className={styles.pageSubtitle}>Kelola daftar kelas dan siswa per kelas</p>
        </div>
        <button className="btn btn--primary inline-flex items-center gap-1.5" onClick={() => setShowAddModal(true)}>
          <Plus className="w-4 h-4" />
          <span>Tambah Kelas</span>
        </button>
      </header>

      <div className="card">
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>Nama Kelas</th>
                <th>Tingkat</th>
                <th>Tahun Ajaran</th>
                <th>Jumlah Siswa</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {classes.map(cls => (
                <tr key={cls.id}>
                  <td style={{ fontWeight: 600 }}>{cls.name}</td>
                  <td>{cls.grade || '-'}</td>
                  <td>{cls.academic_year || '-'}</td>
                  <td>{cls.students?.[0]?.count || 0} siswa</td>
                  <td>
                    <button
                      className="btn btn--danger btn--sm inline-flex items-center gap-1"
                      onClick={() => handleDeleteClass(cls.id)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus</span>
                    </button>
                  </td>
                </tr>
              ))}
              {classes.length === 0 && (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-tertiary)', padding: 'var(--space-8)' }}>
                    Belum ada kelas. Tambah kelas baru untuk memulai.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showAddModal && (
        <div className="modal-backdrop" onClick={() => setShowAddModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal__header">
              <h3 className="modal__title">Tambah Kelas</h3>
              <button className="modal__close" onClick={() => setShowAddModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddClass}>
              <div className="modal__body">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                  <div className="form-group">
                    <label className="form-label">Nama Kelas *</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Contoh: XII IPA 1"
                      value={formData.name}
                      onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Tingkat</label>
                    <select
                      className="form-select"
                      value={formData.grade}
                      onChange={(e) => setFormData(prev => ({ ...prev, grade: e.target.value }))}
                    >
                      <option value="">Pilih tingkat</option>
                      <option value="10">Kelas 10</option>
                      <option value="11">Kelas 11</option>
                      <option value="12">Kelas 12</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Tahun Ajaran</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="2026/2027"
                      value={formData.academicYear}
                      onChange={(e) => setFormData(prev => ({ ...prev, academicYear: e.target.value }))}
                    />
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
