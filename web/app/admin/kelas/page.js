'use client';

import { useState, useEffect, useMemo } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  Plus,
  Trash2,
  Pencil,
  Copy,
  Users,
  GraduationCap,
  Search,
  X,
  Check,
  AlertCircle,
  Filter,
  ArrowUpDown,
  UserPlus,
  FileUp,
  RefreshCw,
  MoveRight,
  BookOpen,
  Calendar,
  Layers,
  Printer
} from 'lucide-react';
import styles from './page.module.css';

export default function KelasPage() {
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [schoolId, setSchoolId] = useState(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGrade, setSelectedGrade] = useState('all');
  const [selectedYear, setSelectedYear] = useState('all');
  const [sortBy, setSortBy] = useState('name_asc');

  // Bulk Selection
  const [selectedIds, setSelectedIds] = useState([]);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);
  const [showBulkYearModal, setShowBulkYearModal] = useState(false);
  const [bulkYearValue, setBulkYearValue] = useState('2026/2027');

  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [addFormData, setAddFormData] = useState({ name: '', grade: '10', academicYear: '2026/2027' });
  const [creating, setCreating] = useState(false);

  const [showEditModal, setShowEditModal] = useState(false);
  const [editFormData, setEditFormData] = useState({ id: '', name: '', grade: '10', academicYear: '2026/2027' });
  const [updating, setUpdating] = useState(false);

  const [showDuplicateModal, setShowDuplicateModal] = useState(false);
  const [duplicateFormData, setDuplicateFormData] = useState({ originalName: '', newName: '', grade: '10', academicYear: '2026/2027' });
  const [duplicating, setDuplicating] = useState(false);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [classToDelete, setClassToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Drawer (Class Detail & Student Management)
  const [drawerClassId, setDrawerClassId] = useState(null);
  const [drawerTab, setDrawerTab] = useState('students'); // 'students' | 'add_student' | 'quick_import'
  const [newStudentData, setNewStudentData] = useState({ nis: '', fullName: '' });
  const [addingStudent, setAddingStudent] = useState(false);
  const [importText, setImportText] = useState('');
  const [importing, setImporting] = useState(false);

  // Move student modal
  const [studentToMove, setStudentToMove] = useState(null);
  const [targetClassId, setTargetClassId] = useState('');
  const [moving, setMoving] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState([]);

  const supabase = createClient();

  const showToast = (type, message) => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  const fetchInitialData = async () => {
    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('school_id')
          .eq('id', user.id)
          .single();
        if (profile?.school_id) {
          setSchoolId(profile.school_id);
        }
      }
      await fetchClasses();
    } catch (err) {
      console.error('Error fetching initial data:', err);
      showToast('error', 'Gagal memuat data kelas.');
    } finally {
      setLoading(false);
    }
  };

  const fetchClasses = async () => {
    try {
      const { data, error } = await supabase
        .from('classes')
        .select('*, students(id, nis, full_name, is_active)')
        .order('name');

      if (error) throw error;
      if (data) setClasses(data);
    } catch (err) {
      console.error('Error fetching classes:', err);
    }
  };

  // Muat data saat halaman dibuka
  useEffect(() => {
    // Pemuatan data awal dari server (setState utama terjadi setelah await)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchInitialData();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Currently active drawer class object
  const activeClass = useMemo(() => {
    if (!drawerClassId) return null;
    return classes.find(c => c.id === drawerClassId) || null;
  }, [classes, drawerClassId]);

  // Derived KPI Stats
  const totalClasses = classes.length;
  const totalStudents = useMemo(() => {
    return classes.reduce((sum, c) => sum + (c.students?.length || 0), 0);
  }, [classes]);

  const avgStudentsPerClass = totalClasses > 0 ? (totalStudents / totalClasses).toFixed(1) : 0;

  const academicYearsList = useMemo(() => {
    const set = new Set(['2025/2026', '2026/2027', '2027/2028']);
    classes.forEach(c => {
      if (c.academic_year) set.add(c.academic_year);
    });
    return Array.from(set).sort();
  }, [classes]);

  // Filtered & Sorted Classes
  const filteredClasses = useMemo(() => {
    return classes
      .filter(c => {
        // Search query
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchName = c.name?.toLowerCase().includes(q);
          const matchYear = c.academic_year?.toLowerCase().includes(q);
          const matchGrade = c.grade?.toLowerCase().includes(q);
          if (!matchName && !matchYear && !matchGrade) return false;
        }

        // Grade filter
        if (selectedGrade !== 'all') {
          if (selectedGrade === 'other') {
            if (['10', '11', '12'].includes(String(c.grade))) return false;
          } else if (String(c.grade) !== String(selectedGrade)) {
            return false;
          }
        }

        // Year filter
        if (selectedYear !== 'all') {
          if (c.academic_year !== selectedYear) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'name_asc') return a.name.localeCompare(b.name, undefined, { numeric: true });
        if (sortBy === 'name_desc') return b.name.localeCompare(a.name, undefined, { numeric: true });
        if (sortBy === 'students_desc') return (b.students?.length || 0) - (a.students?.length || 0);
        if (sortBy === 'students_asc') return (a.students?.length || 0) - (b.students?.length || 0);
        if (sortBy === 'newest') return new Date(b.created_at || 0) - new Date(a.created_at || 0);
        return 0;
      });
  }, [classes, searchQuery, selectedGrade, selectedYear, sortBy]);

  // Bulk Selection Handlers
  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedIds(filteredClasses.map(c => c.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleToggleSelect = (id) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  // Add Class
  const handleAddClass = async (e) => {
    e.preventDefault();
    if (!addFormData.name.trim()) return;
    setCreating(true);

    try {
      const activeSchoolId = schoolId || 'a0000000-0000-0000-0000-000000000001';
      const { data, error } = await supabase
        .from('classes')
        .insert({
          school_id: activeSchoolId,
          name: addFormData.name.trim(),
          grade: addFormData.grade,
          academic_year: addFormData.academicYear.trim() || '2026/2027',
        })
        .select('*, students(id, nis, full_name, is_active)');

      if (error) throw error;

      await fetchClasses();
      setShowAddModal(false);
      setAddFormData({ name: '', grade: '10', academicYear: '2026/2027' });
      showToast('success', `Kelas "${addFormData.name.trim()}" berhasil ditambahkan.`);
    } catch (err) {
      console.error('Error adding class:', err);
      showToast('error', `Gagal menambah kelas: ${err.message || 'Terjadi kesalahan'}`);
    } finally {
      setCreating(false);
    }
  };

  // Edit Class
  const openEditModal = (cls) => {
    setEditFormData({
      id: cls.id,
      name: cls.name,
      grade: cls.grade || '10',
      academicYear: cls.academic_year || '2026/2027',
    });
    setShowEditModal(true);
  };

  const handleEditClass = async (e) => {
    e.preventDefault();
    if (!editFormData.name.trim()) return;
    setUpdating(true);

    try {
      const { error } = await supabase
        .from('classes')
        .update({
          name: editFormData.name.trim(),
          grade: editFormData.grade,
          academic_year: editFormData.academicYear.trim() || '2026/2027',
        })
        .eq('id', editFormData.id);

      if (error) throw error;

      await fetchClasses();
      setShowEditModal(false);
      showToast('success', `Perubahan kelas "${editFormData.name}" berhasil disimpan.`);
    } catch (err) {
      console.error('Error updating class:', err);
      showToast('error', `Gagal mengubah kelas: ${err.message || 'Terjadi kesalahan'}`);
    } finally {
      setUpdating(false);
    }
  };

  // Duplicate Class
  const openDuplicateModal = (cls) => {
    // Generate suggested new name (e.g., "X IPA 1" -> "X IPA 2")
    const match = cls.name.match(/^(.*?)(\d+)$/);
    let suggestedName = `${cls.name} (Salinan)`;
    if (match) {
      const prefix = match[1];
      const num = parseInt(match[2], 10);
      suggestedName = `${prefix}${num + 1}`;
    }

    setDuplicateFormData({
      originalName: cls.name,
      newName: suggestedName,
      grade: cls.grade || '10',
      academicYear: cls.academic_year || '2026/2027',
    });
    setShowDuplicateModal(true);
  };

  const handleDuplicateClass = async (e) => {
    e.preventDefault();
    if (!duplicateFormData.newName.trim()) return;
    setDuplicating(true);

    try {
      const activeSchoolId = schoolId || 'a0000000-0000-0000-0000-000000000001';
      const { error } = await supabase
        .from('classes')
        .insert({
          school_id: activeSchoolId,
          name: duplicateFormData.newName.trim(),
          grade: duplicateFormData.grade,
          academic_year: duplicateFormData.academicYear.trim() || '2026/2027',
        });

      if (error) throw error;

      await fetchClasses();
      setShowDuplicateModal(false);
      showToast('success', `Kelas baru "${duplicateFormData.newName.trim()}" berhasil dibuat.`);
    } catch (err) {
      console.error('Error duplicating class:', err);
      showToast('error', `Gagal menduplikasi kelas: ${err.message || 'Terjadi kesalahan'}`);
    } finally {
      setDuplicating(false);
    }
  };

  // Delete Single Class
  const openDeleteModal = (cls) => {
    setClassToDelete(cls);
    setShowDeleteModal(true);
  };

  const handleDeleteClass = async () => {
    if (!classToDelete) return;
    setDeleting(true);

    try {
      const { error } = await supabase
        .from('classes')
        .delete()
        .eq('id', classToDelete.id);

      if (error) throw error;

      if (drawerClassId === classToDelete.id) {
        setDrawerClassId(null);
      }
      setSelectedIds(prev => prev.filter(id => id !== classToDelete.id));

      await fetchClasses();
      setShowDeleteModal(false);
      showToast('success', `Kelas "${classToDelete.name}" berhasil dihapus.`);
      setClassToDelete(null);
    } catch (err) {
      console.error('Error deleting class:', err);
      showToast('error', `Gagal menghapus kelas: ${err.message || 'Terjadi kesalahan'}`);
    } finally {
      setDeleting(false);
    }
  };

  // Bulk Delete
  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setDeleting(true);

    try {
      const { error } = await supabase
        .from('classes')
        .delete()
        .in('id', selectedIds);

      if (error) throw error;

      if (selectedIds.includes(drawerClassId)) {
        setDrawerClassId(null);
      }

      await fetchClasses();
      showToast('success', `${selectedIds.length} kelas berhasil dihapus.`);
      setSelectedIds([]);
      setShowBulkDeleteModal(false);
    } catch (err) {
      console.error('Error bulk deleting classes:', err);
      showToast('error', `Gagal menghapus kelas massal: ${err.message || 'Terjadi kesalahan'}`);
    } finally {
      setDeleting(false);
    }
  };

  // Bulk Change Academic Year
  const handleBulkChangeYear = async (e) => {
    e.preventDefault();
    if (selectedIds.length === 0 || !bulkYearValue.trim()) return;
    setUpdating(true);

    try {
      const { error } = await supabase
        .from('classes')
        .update({ academic_year: bulkYearValue.trim() })
        .in('id', selectedIds);

      if (error) throw error;

      await fetchClasses();
      showToast('success', `Tahun ajaran ${selectedIds.length} kelas berhasil diubah ke ${bulkYearValue.trim()}.`);
      setSelectedIds([]);
      setShowBulkYearModal(false);
    } catch (err) {
      console.error('Error bulk updating academic year:', err);
      showToast('error', `Gagal mengubah tahun ajaran massal: ${err.message || 'Terjadi kesalahan'}`);
    } finally {
      setUpdating(false);
    }
  };

  // Drawer: Add Single Student Directly to Class
  const handleAddStudentToClass = async (e) => {
    e.preventDefault();
    if (!newStudentData.fullName.trim() || !activeClass) return;
    setAddingStudent(true);

    try {
      const activeSchoolId = schoolId || 'a0000000-0000-0000-0000-000000000001';
      const { error } = await supabase
        .from('students')
        .insert({
          school_id: activeSchoolId,
          class_id: activeClass.id,
          nis: newStudentData.nis.trim() || null,
          full_name: newStudentData.fullName.trim(),
          is_active: true,
        });

      if (error) throw error;

      await fetchClasses();
      setNewStudentData({ nis: '', fullName: '' });
      setDrawerTab('students');
      showToast('success', `Siswa "${newStudentData.fullName.trim()}" berhasil ditambahkan ke kelas ${activeClass.name}.`);
    } catch (err) {
      console.error('Error adding student:', err);
      showToast('error', `Gagal menambahkan siswa: ${err.message || 'Terjadi kesalahan'}`);
    } finally {
      setAddingStudent(false);
    }
  };

  // Drawer: Remove Student from Class
  const handleRemoveStudentFromClass = async (studentId, studentName) => {
    try {
      const { error } = await supabase
        .from('students')
        .delete()
        .eq('id', studentId);

      if (error) throw error;

      await fetchClasses();
      showToast('success', `Siswa "${studentName}" berhasil dihapus.`);
    } catch (err) {
      console.error('Error removing student:', err);
      showToast('error', `Gagal menghapus siswa: ${err.message || 'Terjadi kesalahan'}`);
    }
  };

  // Drawer: Move Student to Another Class
  const handleMoveStudent = async (e) => {
    e.preventDefault();
    if (!studentToMove || !targetClassId) return;
    setMoving(true);

    try {
      const { error } = await supabase
        .from('students')
        .update({ class_id: targetClassId })
        .eq('id', studentToMove.id);

      if (error) throw error;

      await fetchClasses();
      const targetClass = classes.find(c => c.id === targetClassId);
      showToast('success', `Siswa "${studentToMove.full_name}" dipindahkan ke kelas ${targetClass?.name || 'tujuan'}.`);
      setStudentToMove(null);
      setTargetClassId('');
    } catch (err) {
      console.error('Error moving student:', err);
      showToast('error', `Gagal memindahkan siswa: ${err.message || 'Terjadi kesalahan'}`);
    } finally {
      setMoving(false);
    }
  };

  // Drawer: Quick Import Students from Text
  const handleQuickImportStudents = async (e) => {
    e.preventDefault();
    if (!importText.trim() || !activeClass) return;

    // Parse lines: "NIS, Nama" or just "Nama"
    const lines = importText.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    if (lines.length === 0) {
      showToast('error', 'Masukkan setidaknya 1 baris data siswa.');
      return;
    }

    const studentsToInsert = [];
    const activeSchoolId = schoolId || 'a0000000-0000-0000-0000-000000000001';

    for (const line of lines) {
      const parts = line.split(/[,;\t]/).map(p => p.trim());
      let nis = null;
      let fullName = '';

      if (parts.length >= 2) {
        nis = parts[0];
        fullName = parts.slice(1).join(' ');
      } else {
        fullName = parts[0];
      }

      if (fullName) {
        studentsToInsert.push({
          school_id: activeSchoolId,
          class_id: activeClass.id,
          nis: nis || null,
          full_name: fullName,
          is_active: true,
        });
      }
    }

    if (studentsToInsert.length === 0) {
      showToast('error', 'Format data tidak valid.');
      return;
    }

    setImporting(true);
    try {
      const { error } = await supabase
        .from('students')
        .insert(studentsToInsert);

      if (error) throw error;

      await fetchClasses();
      setImportText('');
      setDrawerTab('students');
      showToast('success', `Berhasil mengimpor ${studentsToInsert.length} siswa ke kelas ${activeClass.name}!`);
    } catch (err) {
      console.error('Error importing students:', err);
      showToast('error', `Gagal mengimpor siswa: ${err.message || 'Terjadi kesalahan'}`);
    } finally {
      setImporting(false);
    }
  };

  // Quick helper to get badge class for grade
  const getGradeBadgeClass = (grade) => {
    if (grade === '10') return styles['gradeBadge--10'];
    if (grade === '11') return styles['gradeBadge--11'];
    if (grade === '12') return styles['gradeBadge--12'];
    return styles['gradeBadge--other'];
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', gap: 12 }}>
        <div className="spinner spinner--xl"></div>
        <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)' }}>Memuat data manajemen kelas...</p>
      </div>
    );
  }

  return (
    <div className={styles.kelasPage}>
      {/* Toast Notifications */}
      <div className={styles.toastContainer}>
        {toasts.map(toast => (
          <div key={toast.id} className={`${styles.toast} ${styles[`toast--${toast.type}`]}`}>
            {toast.type === 'success' && <Check className="w-4 h-4 text-emerald-600 flex-shrink-0" />}
            {toast.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />}
            {toast.type === 'info' && <AlertCircle className="w-4 h-4 text-sky-600 flex-shrink-0" />}
            <span>{toast.message}</span>
          </div>
        ))}
      </div>

      {/* Page Header */}
      <header className={styles.pageHeader}>
        <div className={styles.headerLeft}>
          <div className={styles.titleRow}>
            <h1 className={styles.pageTitle}>Manajemen Kelas</h1>
            <span className={styles.counterBadge}>
              <Layers className="w-3.5 h-3.5" />
              <span>{classes.length} Rombel Terdaftar</span>
            </span>
          </div>
          <p className={styles.pageSubtitle}>
            Kelola struktur rombongan belajar, tingkat pendidikan, tahun ajaran, dan distribusi siswa
          </p>
        </div>

        <div className={styles.headerActions}>
          <button
            type="button"
            className="btn btn--outline inline-flex items-center gap-1.5"
            onClick={fetchClasses}
            title="Muat Ulang Data"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Segarkan</span>
          </button>
          <button
            type="button"
            className="btn btn--primary inline-flex items-center gap-1.5"
            onClick={() => setShowAddModal(true)}
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Kelas</span>
          </button>
        </div>
      </header>

      {/* KPI Metric Summary Cards */}
      {/* Ringkasan rombel — bento asimetris */}
      <div className="bento">
        <div className="bento-tile bento-tile--primary bento-col-5 bento-full-sm">
          <span className="bento-tile__head">
            <span className="bento-tile__icon"><BookOpen /></span>
            <span className="bento-tile__label">Total Kelas / Rombel</span>
          </span>
          <span className="bento-tile__value">{totalClasses}</span>
          <span className="bento-tile__hint">Rombongan belajar terdaftar</span>
        </div>

        <div className="bento-tile bento-tile--accent bento-col-7">
          <span className="bento-tile__head">
            <span className="bento-tile__icon"><Users /></span>
            <span className="bento-tile__label">Total Siswa Terdaftar</span>
          </span>
          <span className="bento-tile__value">{totalStudents}</span>
          <span className="bento-tile__hint">Seluruh siswa di semua rombel</span>
        </div>

        <div className="bento-tile bento-tile--violet bento-col-6">
          <span className="bento-tile__head">
            <span className="bento-tile__icon"><GraduationCap /></span>
            <span className="bento-tile__label">Rata-rata Siswa / Kelas</span>
          </span>
          <span className="bento-tile__value">{avgStudentsPerClass}</span>
          <span className="bento-tile__hint">Sebaran siswa per rombel</span>
        </div>

        <div className="bento-tile bento-tile--warning bento-col-6">
          <span className="bento-tile__head">
            <span className="bento-tile__icon"><Calendar /></span>
            <span className="bento-tile__label">Tahun Ajaran Aktif</span>
          </span>
          <span className="bento-tile__value" style={{ fontSize: 'var(--text-xl)' }}>
            {academicYearsList[0] || '2026/2027'}
          </span>
          <span className="bento-tile__hint">Dipakai pada kartu & laporan</span>
        </div>
      </div>

      {/* Search, Filter & Sort Toolbar */}
      <div className={styles.toolbarCard}>
        <div className={styles.toolbarTop}>
          <div className={styles.searchWrapper}>
            <Search className={`w-4 h-4 ${styles.searchIcon}`} />
            <input
              type="text"
              className={styles.searchInput}
              placeholder="Cari nama kelas atau tahun ajaran..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className={styles.toolbarFilters}>
            {/* Filter by Academic Year */}
            <select
              className={styles.filterSelect}
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
            >
              <option value="all">Semua Thn Ajaran</option>
              {academicYearsList.map(yr => (
                <option key={yr} value={yr}>{yr}</option>
              ))}
            </select>

            {/* Sort by */}
            <select
              className={styles.filterSelect}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="name_asc">Nama (A - Z)</option>
              <option value="name_desc">Nama (Z - A)</option>
              <option value="students_desc">Siswa Terbanyak</option>
              <option value="students_asc">Siswa Tersedikit</option>
              <option value="newest">Baru Ditambahkan</option>
            </select>
          </div>
        </div>

        {/* Grade Filter Pills */}
        <div className={styles.pillGroup}>
          <span style={{ fontSize: 'var(--text-xs)', fontWeight: 700, color: 'var(--text-tertiary)', marginRight: 4 }}>
            Tingkat:
          </span>
          <button
            type="button"
            className={`${styles.filterPill} ${selectedGrade === 'all' ? styles['filterPill--active'] : ''}`}
            onClick={() => setSelectedGrade('all')}
          >
            Semua ({classes.length})
          </button>
          <button
            type="button"
            className={`${styles.filterPill} ${selectedGrade === '10' ? styles['filterPill--active'] : ''}`}
            onClick={() => setSelectedGrade('10')}
          >
            Kelas 10 ({classes.filter(c => String(c.grade) === '10').length})
          </button>
          <button
            type="button"
            className={`${styles.filterPill} ${selectedGrade === '11' ? styles['filterPill--active'] : ''}`}
            onClick={() => setSelectedGrade('11')}
          >
            Kelas 11 ({classes.filter(c => String(c.grade) === '11').length})
          </button>
          <button
            type="button"
            className={`${styles.filterPill} ${selectedGrade === '12' ? styles['filterPill--active'] : ''}`}
            onClick={() => setSelectedGrade('12')}
          >
            Kelas 12 ({classes.filter(c => String(c.grade) === '12').length})
          </button>
        </div>
      </div>

      {/* Classes Table */}
      <div className={styles.tableCard}>
        <div className={styles.tableWrapper}>
          <table className={`${styles.classTable} ${styles.classTableBento}`}>
            <thead>
              <tr>
                <th style={{ width: 44, textAlign: 'center' }}>
                  <input
                    type="checkbox"
                    checked={filteredClasses.length > 0 && selectedIds.length === filteredClasses.length}
                    onChange={handleSelectAll}
                    title="Pilih Semua"
                  />
                </th>
                <th>Nama Kelas</th>
                <th>Tingkat</th>
                <th>Tahun Ajaran</th>
                <th>Jumlah Siswa</th>
                <th style={{ textAlign: 'right', paddingRight: 24 }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredClasses.map((cls) => {
                const isSelected = selectedIds.includes(cls.id);
                const studentCount = cls.students?.length || 0;

                return (
                  <tr
                    key={cls.id}
                    data-tone={isSelected ? 'primary' : studentCount > 0 ? 'accent' : 'muted'}
                  >
                    <td data-corner style={{ textAlign: 'center' }}>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleToggleSelect(cls.id)}
                        aria-label={`Pilih kelas ${cls.name}`}
                      />
                    </td>
                    <td>
                      <div className={styles.classNameCell}>
                        <span className={styles.classNameText}>{cls.name}</span>
                        <span className={styles.classMetaText}>
                          Dibuat {new Date(cls.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </span>
                      </div>
                    </td>
                    <td data-label="Tingkat">
                      <span className={`${styles.gradeBadge} ${getGradeBadgeClass(cls.grade)}`}>
                        {cls.grade ? `Kelas ${cls.grade}` : 'Umum'}
                      </span>
                    </td>
                    <td data-label="Tahun ajaran">
                      <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>
                        {cls.academic_year || '-'}
                      </span>
                    </td>
                    <td data-label="Siswa">
                      <button
                        type="button"
                        className={`${styles.studentCountBadge} ${studentCount > 0 ? styles['studentCountBadge--active'] : ''}`}
                        onClick={() => {
                          setDrawerClassId(cls.id);
                          setDrawerTab('students');
                        }}
                        title="Klik untuk kelola siswa di kelas ini"
                      >
                        <Users className="w-3.5 h-3.5" />
                        <span>{studentCount} Siswa</span>
                      </button>
                    </td>
                    <td data-label="Aksi" data-span="full">
                      <div className={styles.actionGroup} style={{ justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          className={`${styles.actionBtn} ${styles['actionBtn--primary']}`}
                          onClick={() => {
                            setDrawerClassId(cls.id);
                            setDrawerTab('students');
                          }}
                          title="Kelola Siswa"
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>Kelola Siswa</span>
                        </button>

                        <button
                          type="button"
                          className={styles.actionBtn}
                          onClick={() => openEditModal(cls)}
                          title="Edit Kelas"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>

                        <button
                          type="button"
                          className={styles.actionBtn}
                          onClick={() => openDuplicateModal(cls)}
                          title="Duplikasi Kelas"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span className="hidden md:inline">Duplikasi</span>
                        </button>

                        <button
                          type="button"
                          className={`${styles.actionBtn} ${styles['actionBtn--danger']}`}
                          onClick={() => openDeleteModal(cls)}
                          title="Hapus Kelas"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredClasses.length === 0 && (
                <tr>
                  <td colSpan={6}>
                    <div className={styles.emptyState}>
                      <div className={styles.emptyIconBox}>
                        <BookOpen className="w-7 h-7" />
                      </div>
                      <h3 className={styles.emptyTitle}>
                        {searchQuery ? 'Kelas Tidak Ditemukan' : 'Belum Ada Kelas'}
                      </h3>
                      <p className={styles.emptyDesc}>
                        {searchQuery
                          ? `Tidak ada rombongan belajar yang cocok dengan kata kunci "${searchQuery}". Coba ganti filter atau kata kunci.`
                          : 'Mulai dengan menambahkan rombongan belajar pertama untuk siswa Anda.'}
                      </p>
                      {!searchQuery && (
                        <button
                          type="button"
                          className="btn btn--primary inline-flex items-center gap-1.5"
                          onClick={() => setShowAddModal(true)}
                          style={{ marginTop: 8 }}
                        >
                          <Plus className="w-4 h-4" />
                          <span>Tambah Kelas Sekarang</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Floating Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className={styles.bulkBar}>
          <div className={styles.bulkInfo}>
            <span>{selectedIds.length} kelas terpilih</span>
          </div>
          <div className={styles.bulkActions}>
            <button
              type="button"
              className="btn btn--secondary btn--sm inline-flex items-center gap-1.5"
              onClick={() => setShowBulkYearModal(true)}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Ubah Thn Ajaran</span>
            </button>
            <button
              type="button"
              className="btn btn--danger btn--sm inline-flex items-center gap-1.5"
              onClick={() => setShowBulkDeleteModal(true)}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus Massal ({selectedIds.length})</span>
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setSelectedIds([])}
              style={{ color: '#cbd5e1' }}
            >
              Batal
            </button>
          </div>
        </div>
      )}

      {/* Modal: Tambah Kelas */}
      {showAddModal && (
        <div className={styles.modalOverlay} onClick={() => setShowAddModal(false)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Tambah Kelas Baru</h3>
              <button type="button" className={styles.modalCloseBtn} onClick={() => setShowAddModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddClass}>
              <div className={styles.modalBody}>
                <div className="form-group">
                  <label className="form-label">Nama Kelas / Rombel *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Contoh: XII IPA 1 atau X TKJ 2"
                    value={addFormData.name}
                    onChange={(e) => setAddFormData(prev => ({ ...prev, name: e.target.value }))}
                    required
                    autoFocus
                  />
                  <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', marginTop: 4 }}>
                    Gunakan penamaan yang konsisten agar mudah dikenali siswa saat memilih sesi ujian.
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
                  <div className="form-group">
                    <label className="form-label">Tingkat Pendidikan</label>
                    <select
                      className="form-select"
                      value={addFormData.grade}
                      onChange={(e) => setAddFormData(prev => ({ ...prev, grade: e.target.value }))}
                    >
                      <option value="10">Kelas 10 (Fase E)</option>
                      <option value="11">Kelas 11 (Fase F)</option>
                      <option value="12">Kelas 12 (Fase F)</option>
                      <option value="7">Kelas 7 (SMP)</option>
                      <option value="8">Kelas 8 (SMP)</option>
                      <option value="9">Kelas 9 (SMP)</option>
                      <option value="other">Lainnya / Umum</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Tahun Ajaran</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="2026/2027"
                      value={addFormData.academicYear}
                      onChange={(e) => setAddFormData(prev => ({ ...prev, academicYear: e.target.value }))}
                    />
                  </div>
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className="btn btn--ghost" onClick={() => setShowAddModal(false)}>
                  Batal
                </button>
                <button type="submit" className="btn btn--primary inline-flex items-center gap-1.5" disabled={creating}>
                  {creating ? (
                    <>
                      <span className="spinner spinner--sm"></span>
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Simpan Kelas</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Kelas */}
      {showEditModal && (
        <div className={styles.modalOverlay} onClick={() => setShowEditModal(false)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Edit Data Kelas</h3>
              <button type="button" className={styles.modalCloseBtn} onClick={() => setShowEditModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleEditClass}>
              <div className={styles.modalBody}>
                <div className="form-group">
                  <label className="form-label">Nama Kelas / Rombel *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={editFormData.name}
                    onChange={(e) => setEditFormData(prev => ({ ...prev, name: e.target.value }))}
                    required
                    autoFocus
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
                  <div className="form-group">
                    <label className="form-label">Tingkat Pendidikan</label>
                    <select
                      className="form-select"
                      value={editFormData.grade}
                      onChange={(e) => setEditFormData(prev => ({ ...prev, grade: e.target.value }))}
                    >
                      <option value="10">Kelas 10 (Fase E)</option>
                      <option value="11">Kelas 11 (Fase F)</option>
                      <option value="12">Kelas 12 (Fase F)</option>
                      <option value="7">Kelas 7 (SMP)</option>
                      <option value="8">Kelas 8 (SMP)</option>
                      <option value="9">Kelas 9 (SMP)</option>
                      <option value="other">Lainnya / Umum</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Tahun Ajaran</label>
                    <input
                      type="text"
                      className="form-input"
                      value={editFormData.academicYear}
                      onChange={(e) => setEditFormData(prev => ({ ...prev, academicYear: e.target.value }))}
                    />
                  </div>
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className="btn btn--ghost" onClick={() => setShowEditModal(false)}>
                  Batal
                </button>
                <button type="submit" className="btn btn--primary inline-flex items-center gap-1.5" disabled={updating}>
                  {updating ? (
                    <>
                      <span className="spinner spinner--sm"></span>
                      <span>Menyimpan Perubahan...</span>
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

      {/* Modal: Duplikasi Kelas */}
      {showDuplicateModal && (
        <div className={styles.modalOverlay} onClick={() => setShowDuplicateModal(false)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Duplikasi Kelas</h3>
              <button type="button" className={styles.modalCloseBtn} onClick={() => setShowDuplicateModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleDuplicateClass}>
              <div className={styles.modalBody}>
                <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', margin: 0 }}>
                  Buat rombel paralel baru berdasarkan pengaturan dari <strong>{duplicateFormData.originalName}</strong>.
                </p>

                <div className="form-group">
                  <label className="form-label">Nama Kelas Baru *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={duplicateFormData.newName}
                    onChange={(e) => setDuplicateFormData(prev => ({ ...prev, newName: e.target.value }))}
                    required
                    autoFocus
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
                  <div className="form-group">
                    <label className="form-label">Tingkat</label>
                    <select
                      className="form-select"
                      value={duplicateFormData.grade}
                      onChange={(e) => setDuplicateFormData(prev => ({ ...prev, grade: e.target.value }))}
                    >
                      <option value="10">Kelas 10</option>
                      <option value="11">Kelas 11</option>
                      <option value="12">Kelas 12</option>
                      <option value="other">Lainnya</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Tahun Ajaran</label>
                    <input
                      type="text"
                      className="form-input"
                      value={duplicateFormData.academicYear}
                      onChange={(e) => setDuplicateFormData(prev => ({ ...prev, academicYear: e.target.value }))}
                    />
                  </div>
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className="btn btn--ghost" onClick={() => setShowDuplicateModal(false)}>
                  Batal
                </button>
                <button type="submit" className="btn btn--primary inline-flex items-center gap-1.5" disabled={duplicating}>
                  {duplicating ? (
                    <>
                      <span className="spinner spinner--sm"></span>
                      <span>Menduplikasi...</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Buat Kelas Duplikat</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Konfirmasi Hapus Satu Kelas */}
      {showDeleteModal && classToDelete && (
        <div className={styles.modalOverlay} onClick={() => setShowDeleteModal(false)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle} style={{ color: 'var(--danger-600)' }}>
                Hapus Kelas {classToDelete.name}?
              </h3>
              <button type="button" className={styles.modalCloseBtn} onClick={() => setShowDeleteModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className={styles.modalBody}>
              <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', margin: 0 }}>
                Apakah Anda yakin ingin menghapus rombel <strong>{classToDelete.name}</strong>?
              </p>
              {classToDelete.students?.length > 0 && (
                <div style={{
                  background: 'var(--warning-50)',
                  border: '1px solid var(--warning-200)',
                  padding: 'var(--space-3) var(--space-4)',
                  borderRadius: 'var(--radius-lg)',
                  fontSize: 'var(--text-xs)',
                  color: 'var(--warning-800)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8
                }}>
                  <AlertCircle className="w-4 h-4 flex-shrink-0 text-warning-600" />
                  <span>
                    Kelas ini memiliki <strong>{classToDelete.students.length} siswa</strong>. Siswa yang terhubung tidak akan terhapus, tetapi kolom kelasnya akan menjadi kosong (unassigned).
                  </span>
                </div>
              )}
            </div>
            <div className={styles.modalFooter}>
              <button type="button" className="btn btn--ghost" onClick={() => setShowDeleteModal(false)}>
                Batal
              </button>
              <button
                type="button"
                className="btn btn--danger inline-flex items-center gap-1.5"
                onClick={handleDeleteClass}
                disabled={deleting}
              >
                {deleting ? (
                  <>
                    <span className="spinner spinner--sm"></span>
                    <span>Menghapus...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    <span>Ya, Hapus Kelas</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Konfirmasi Hapus Massal */}
      {showBulkDeleteModal && (
        <div className={styles.modalOverlay} onClick={() => setShowBulkDeleteModal(false)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle} style={{ color: 'var(--danger-600)' }}>
                Hapus {selectedIds.length} Kelas?
              </h3>
              <button type="button" className={styles.modalCloseBtn} onClick={() => setShowBulkDeleteModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className={styles.modalBody}>
              <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', margin: 0 }}>
                Tindakan ini akan menghapus <strong>{selectedIds.length} kelas terpilih</strong> secara permanen.
              </p>
            </div>
            <div className={styles.modalFooter}>
              <button type="button" className="btn btn--ghost" onClick={() => setShowBulkDeleteModal(false)}>
                Batal
              </button>
              <button
                type="button"
                className="btn btn--danger inline-flex items-center gap-1.5"
                onClick={handleBulkDelete}
                disabled={deleting}
              >
                {deleting ? (
                  <>
                    <span className="spinner spinner--sm"></span>
                    <span>Menghapus...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    <span>Hapus {selectedIds.length} Kelas</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Ubah Tahun Ajaran Massal */}
      {showBulkYearModal && (
        <div className={styles.modalOverlay} onClick={() => setShowBulkYearModal(false)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Ubah Tahun Ajaran Massal</h3>
              <button type="button" className={styles.modalCloseBtn} onClick={() => setShowBulkYearModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleBulkChangeYear}>
              <div className={styles.modalBody}>
                <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', margin: 0 }}>
                  Perbarui tahun ajaran untuk <strong>{selectedIds.length} kelas</strong> yang dipilih sekaligus.
                </p>

                <div className="form-group">
                  <label className="form-label">Tahun Ajaran Baru *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="2026/2027"
                    value={bulkYearValue}
                    onChange={(e) => setBulkYearValue(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
              </div>
              <div className={styles.modalFooter}>
                <button type="button" className="btn btn--ghost" onClick={() => setShowBulkYearModal(false)}>
                  Batal
                </button>
                <button type="submit" className="btn btn--primary inline-flex items-center gap-1.5" disabled={updating}>
                  {updating ? (
                    <>
                      <span className="spinner spinner--sm"></span>
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Terapkan ke {selectedIds.length} Kelas</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Pindah Siswa ke Kelas Lain */}
      {studentToMove && (
        <div className={styles.modalOverlay} onClick={() => setStudentToMove(null)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Pindahkan Siswa</h3>
              <button type="button" className={styles.modalCloseBtn} onClick={() => setStudentToMove(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleMoveStudent}>
              <div className={styles.modalBody}>
                <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', margin: 0 }}>
                  Pindahkan <strong>{studentToMove.full_name}</strong> (NIS: {studentToMove.nis || '-'}) ke rombel lain:
                </p>

                <div className="form-group">
                  <label className="form-label">Pilih Kelas Tujuan *</label>
                  <select
                    className="form-select"
                    value={targetClassId}
                    onChange={(e) => setTargetClassId(e.target.value)}
                    required
                    autoFocus
                  >
                    <option value="">Pilih rombel tujuan...</option>
                    {classes
                      .filter(c => c.id !== drawerClassId)
                      .map(c => (
                        <option key={c.id} value={c.id}>
                          {c.name} (Tingkat {c.grade || '-'}, {c.academic_year || '-'})
                        </option>
                      ))}
                  </select>
                </div>
              </div>
              <div className={styles.modalFooter}>
                <button type="button" className="btn btn--ghost" onClick={() => setStudentToMove(null)}>
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn btn--primary inline-flex items-center gap-1.5"
                  disabled={moving || !targetClassId}
                >
                  {moving ? (
                    <>
                      <span className="spinner spinner--sm"></span>
                      <span>Memindahkan...</span>
                    </>
                  ) : (
                    <>
                      <MoveRight className="w-4 h-4" />
                      <span>Pindahkan Sekarang</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Drawer: Detail Kelas & Kelola Siswa */}
      {activeClass && (
        <div className={styles.drawerOverlay} onClick={() => setDrawerClassId(null)}>
          <div className={styles.drawer} onClick={(e) => e.stopPropagation()}>
            {/* Drawer Header */}
            <div className={styles.drawerHeader}>
              <div className={styles.drawerTitleBlock}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <h2 className={styles.drawerTitle}>{activeClass.name}</h2>
                  <span className={`${styles.gradeBadge} ${getGradeBadgeClass(activeClass.grade)}`}>
                    Kelas {activeClass.grade || '-'}
                  </span>
                </div>
                <div className={styles.drawerBadges}>
                  <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
                    Tahun Ajaran: <strong>{activeClass.academic_year || '-'}</strong>
                  </span>
                  <span style={{ color: 'var(--border-default)' }}>•</span>
                  <span style={{ fontSize: 'var(--text-xs)', color: 'var(--primary-700)', fontWeight: 700 }}>
                    {activeClass.students?.length || 0} Siswa Terdaftar
                  </span>
                </div>
              </div>
              <button
                type="button"
                className={styles.modalCloseBtn}
                onClick={() => setDrawerClassId(null)}
                title="Tutup Panel"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Drawer Tabs */}
            <div className={styles.drawerTabs}>
              <button
                type="button"
                className={`${styles.drawerTabBtn} ${drawerTab === 'students' ? styles['drawerTabBtn--active'] : ''}`}
                onClick={() => setDrawerTab('students')}
              >
                <Users className="w-4 h-4" />
                <span>Daftar Siswa ({activeClass.students?.length || 0})</span>
              </button>
              <button
                type="button"
                className={`${styles.drawerTabBtn} ${drawerTab === 'add_student' ? styles['drawerTabBtn--active'] : ''}`}
                onClick={() => setDrawerTab('add_student')}
              >
                <UserPlus className="w-4 h-4" />
                <span>Tambah Siswa</span>
              </button>
              <button
                type="button"
                className={`${styles.drawerTabBtn} ${drawerTab === 'quick_import' ? styles['drawerTabBtn--active'] : ''}`}
                onClick={() => setDrawerTab('quick_import')}
              >
                <FileUp className="w-4 h-4" />
                <span>Impor Cepat (Paste)</span>
              </button>
            </div>

            {/* Drawer Body */}
            <div className={styles.drawerBody}>
              {/* Tab 1: Daftar Siswa di Kelas */}
              {drawerTab === 'students' && (
                <div>
                  {activeClass.students && activeClass.students.length > 0 ? (
                    <div style={{ border: '1px solid var(--border-default)', borderRadius: 'var(--radius-xl)', overflow: 'hidden' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 'var(--text-sm)' }}>
                        <thead>
                          <tr style={{ background: 'var(--surface-ground)', borderBottom: '1px solid var(--border-default)' }}>
                            <th style={{ padding: '10px 14px', fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>No</th>
                            <th style={{ padding: '10px 14px', fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>NIS</th>
                            <th style={{ padding: '10px 14px', fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>Nama Lengkap</th>
                            <th style={{ padding: '10px 14px', fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', textTransform: 'uppercase', textAlign: 'right' }}>Aksi</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeClass.students.map((student, idx) => (
                            <tr key={student.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                              <td style={{ padding: '10px 14px', color: 'var(--text-tertiary)', fontSize: 'var(--text-xs)' }}>
                                {idx + 1}
                              </td>
                              <td style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                                {student.nis || '-'}
                              </td>
                              <td style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                                {student.full_name}
                              </td>
                              <td style={{ padding: '10px 14px', textAlign: 'right' }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}>
                                  <button
                                    type="button"
                                    className={styles.actionBtn}
                                    style={{ padding: '4px 8px', fontSize: '11px' }}
                                    onClick={() => setStudentToMove(student)}
                                    title="Pindahkan Siswa ke Kelas Lain"
                                  >
                                    <MoveRight className="w-3 h-3" />
                                    <span>Pindah</span>
                                  </button>
                                  <button
                                    type="button"
                                    className={`${styles.actionBtn} ${styles['actionBtn--danger']}`}
                                    style={{ padding: '4px 8px', fontSize: '11px' }}
                                    onClick={() => handleRemoveStudentFromClass(student.id, student.full_name)}
                                    title="Hapus Siswa dari Kelas Ini"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div style={{ textAlign: 'center', padding: 'var(--space-8) var(--space-4)', background: 'var(--surface-ground)', borderRadius: 'var(--radius-xl)' }}>
                      <Users className="w-8 h-8 text-slate-400" style={{ margin: '0 auto 8px auto' }} />
                      <h4 style={{ margin: '0 0 4px 0', fontSize: 'var(--text-base)', color: 'var(--text-primary)' }}>
                        Belum Ada Siswa di Kelas Ini
                      </h4>
                      <p style={{ margin: '0 0 16px 0', fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
                        Tambahkan siswa secara manual atau gunakan fitur Impor Cepat (Paste) untuk menambahkan banyak siswa sekaligus.
                      </p>
                      <button
                        type="button"
                        className="btn btn--primary btn--sm inline-flex items-center gap-1.5"
                        onClick={() => setDrawerTab('quick_import')}
                      >
                        <FileUp className="w-3.5 h-3.5" />
                        <span>Impor Siswa Cepat</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2: Tambah Siswa Satu Per Satu */}
              {drawerTab === 'add_student' && (
                <form onSubmit={handleAddStudentToClass} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                  <div style={{ background: 'var(--surface-ground)', padding: 'var(--space-4)', borderRadius: 'var(--radius-xl)' }}>
                    <h4 style={{ margin: '0 0 4px 0', fontSize: 'var(--text-sm)', color: 'var(--text-primary)' }}>
                      Tambah Siswa ke {activeClass.name}
                    </h4>
                    <p style={{ margin: 0, fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
                      Siswa yang ditambahkan akan otomatis terdaftar pada rombel ini.
                    </p>
                  </div>

                  <div className="form-group">
                    <label className="form-label">NIS / Nomor Induk Siswa</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Contoh: 10421 atau kosongkan jika belum ada"
                      value={newStudentData.nis}
                      onChange={(e) => setNewStudentData(prev => ({ ...prev, nis: e.target.value }))}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Nama Lengkap Siswa *</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Contoh: Muhammad Rizky Pratama"
                      value={newStudentData.fullName}
                      onChange={(e) => setNewStudentData(prev => ({ ...prev, fullName: e.target.value }))}
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn btn--primary inline-flex items-center justify-center gap-1.5"
                    disabled={addingStudent || !newStudentData.fullName.trim()}
                    style={{ marginTop: 8 }}
                  >
                    {addingStudent ? (
                      <>
                        <span className="spinner spinner--sm"></span>
                        <span>Menambahkan...</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-4 h-4" />
                        <span>Tambahkan Siswa ke Kelas</span>
                      </>
                    )}
                  </button>
                </form>
              )}

              {/* Tab 3: Impor Siswa Cepat (Paste) */}
              {drawerTab === 'quick_import' && (
                <form onSubmit={handleQuickImportStudents} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                  <div className={styles.importGuideBox}>
                    <strong>Format mudah (salin dari Excel atau catatan):</strong>
                    <div style={{ marginTop: 4, fontFamily: 'monospace', fontSize: '11px', color: 'var(--primary-800)' }}>
                      NIS, Nama Lengkap Siswa<br />
                      2001, Amanda Putri<br />
                      2002, Bagas Septian<br />
                      2003, Citra Kirana
                    </div>
                    <div style={{ marginTop: 6, fontSize: '11px', color: 'var(--primary-700)' }}>
                      *Bisa juga hanya menuliskan nama lengkap saja per baris jika belum memiliki NIS.
                    </div>
                  </div>

                  <div className="form-group">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <label className="form-label" style={{ margin: 0 }}>Daftar Siswa (1 Baris per Siswa) *</label>
                      <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
                        {importText.split('\n').filter(l => l.trim().length > 0).length} Baris Terdeteksi
                      </span>
                    </div>
                    <textarea
                      className={styles.importTextarea}
                      placeholder={`001, Ahmad Fauzi\n002, Budi Santoso\n003, Citra Lestari`}
                      value={importText}
                      onChange={(e) => setImportText(e.target.value)}
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn btn--primary inline-flex items-center justify-center gap-1.5"
                    disabled={importing || !importText.trim()}
                  >
                    {importing ? (
                      <>
                        <span className="spinner spinner--sm"></span>
                        <span>Memproses Impor...</span>
                      </>
                    ) : (
                      <>
                        <FileUp className="w-4 h-4" />
                        <span>Impor Siswa Sekarang</span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>

            {/* Drawer Footer */}
            <div className={styles.drawerFooter}>
              <a
                href={`/guru/kartu-ujian?classId=${activeClass.id}`}
                className="btn btn--outline btn--sm inline-flex items-center gap-1.5"
                title="Cetak kartu peserta ujian untuk seluruh siswa di kelas ini"
              >
                <Printer className="w-3.5 h-3.5 text-primary-600" />
                <span>Cetak Kartu Ujian</span>
              </a>
              <button
                type="button"
                className={styles.actionBtn}
                onClick={() => openEditModal(activeClass)}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Ubah Data Kelas</span>
              </button>
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={() => setDrawerClassId(null)}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
