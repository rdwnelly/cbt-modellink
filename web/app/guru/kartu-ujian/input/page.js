'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  PencilLine,
  Save,
  Wand2,
  DoorOpen,
  UserPlus,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ListOrdered,
  Undo2,
} from 'lucide-react';
import { autoExamNumber, prepareCards } from '@/lib/examCard';
import { useKartuData } from '../useKartuData';
import styles from '../kartu.module.css';

const emptyRow = () => ({ key: Math.random().toString(36).slice(2), full_name: '', nis: '', room: '' });

function InputManualContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const classId = searchParams.get('classId') || '';

  // Muat semua siswa sekolah sekali; kelas terpilih difilter di sini.
  // Semua siswa dibutuhkan agar nomor otomatis berurutan unik se-sekolah.
  const { classes, students, rooms, config, school, loading, error, reload } = useKartuData();
  const loadingClasses = loading && classes.length === 0;

  // Perubahan yang belum disimpan, per id siswa: { examNumber?, room? }
  const [edits, setEdits] = useState({});
  const [bulkRoom, setBulkRoom] = useState('');
  const [newRows, setNewRows] = useState(() => [emptyRow(), emptyRow(), emptyRow()]);
  const [saving, setSaving] = useState(false);
  const [adding, setAdding] = useState(false);
  const [toast, setToast] = useState(null);

  const selectedClass = classes.find((c) => c.id === classId) || null;
  const classStudents = useMemo(
    () => (classId ? students.filter((s) => s.class_id === classId) : []),
    [students, classId]
  );
  // Ruang otomatis (sesuai desain) ditampilkan sebagai petunjuk di kolom kosong
  const autoRooms = useMemo(() => {
    const map = {};
    prepareCards(classStudents, config, {}).forEach((c) => {
      map[c.id] = c.room;
    });
    return map;
  }, [classStudents, config]);

  // Urutan se-sekolah (per kelas, lalu nama) → nomor urut otomatis tidak bentrok antar kelas
  const schoolOrder = useMemo(() => {
    const sorted = [...students].sort(
      (a, b) =>
        (a.class_name || '').localeCompare(b.class_name || '', 'id', { numeric: true }) ||
        (a.full_name || '').localeCompare(b.full_name || '', 'id')
    );
    const map = {};
    sorted.forEach((st, i) => {
      map[st.id] = i + 1;
    });
    return map;
  }, [students]);

  const changedCount = Object.keys(edits).length;

  useEffect(() => {
    if (changedCount === 0) return undefined;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [changedCount]);

  const notify = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4500);
  };

  const chooseClass = (id) => {
    if (changedCount > 0 && !window.confirm('Ada perubahan yang belum disimpan. Pindah kelas dan buang perubahan?')) {
      return;
    }
    setEdits({});
    setBulkRoom('');
    router.replace(id ? `/guru/kartu-ujian/input?classId=${id}` : '/guru/kartu-ujian/input');
  };

  const valueOf = (student, field) => {
    const e = edits[student.id];
    if (e && e[field] !== undefined) return e[field];
    return field === 'examNumber' ? student.nis || '' : rooms[student.id] || '';
  };

  const setField = (student, field, value) => {
    setEdits((prev) => {
      const original = field === 'examNumber' ? student.nis || '' : rooms[student.id] || '';
      const next = { ...prev, [student.id]: { ...(prev[student.id] || {}), [field]: value } };
      if (value === original) {
        delete next[student.id][field];
        if (Object.keys(next[student.id]).length === 0) delete next[student.id];
      }
      return next;
    });
  };

  const applyBulkRoom = () => {
    const room = bulkRoom.trim();
    if (!room) return;
    classStudents.forEach((s) => setField(s, 'room', room));
    notify(`Ruang "${room}" diisikan ke ${classStudents.length} siswa. Klik Simpan untuk menyimpan.`);
  };

  const fillAutoNumbers = () => {
    const missingOnly = classStudents.some((s) => valueOf(s, 'examNumber'));
    const target = missingOnly ? classStudents.filter((s) => !valueOf(s, 'examNumber')) : classStudents;
    if (target.length === 0) {
      notify('Semua siswa di kelas ini sudah punya nomor ujian.');
      return;
    }
    // Format mengikuti desain kartu; mode "nis" tidak punya pola, jadi pakai format contoh
    const mode = ['order', 'national'].includes(config.examNumberMode) ? config.examNumberMode : 'sample';
    classStudents.forEach((s) => {
      if (target.includes(s)) {
        setField(s, 'examNumber', autoExamNumber(s, schoolOrder[s.id] || 1, mode, school?.code));
      }
    });
    notify(`${target.length} nomor ujian dibuat otomatis${missingOnly ? ' (hanya yang masih kosong)' : ''}. Klik Simpan untuk menyimpan.`);
  };

  const handleSave = async () => {
    const updates = Object.entries(edits).map(([id, e]) => ({ id, ...e }));
    if (updates.length === 0) return;
    setSaving(true);
    try {
      const res = await fetch('/api/kartu-ujian', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updates }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Gagal menyimpan.');
      setEdits({});
      reload();
      notify(body.message || 'Perubahan tersimpan.');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const filledNewRows = newRows.filter((r) => r.full_name.trim());

  const handleAddStudents = async () => {
    if (!classId || filledNewRows.length === 0) return;
    setAdding(true);
    try {
      const res = await fetch('/api/kartu-ujian/siswa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classId,
          students: filledNewRows.map(({ full_name, nis, room }) => ({ full_name, nis, room })),
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Gagal menambahkan siswa.');
      setNewRows([emptyRow(), emptyRow(), emptyRow()]);
      reload();
      notify(body.message || 'Siswa baru ditambahkan.');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setAdding(false);
    }
  };

  const updateNewRow = (key, field, value) =>
    setNewRows((rows) => rows.map((r) => (r.key === key ? { ...r, [field]: value } : r)));

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerText}>
          <Link href="/guru/kartu-ujian" className={styles.backLink}>
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke semua kartu
          </Link>
          <div className={styles.titleRow}>
            <span className={styles.titleIcon}><PencilLine /></span>
            <h1 className={styles.title}>Input Manual Kartu</h1>
          </div>
          <p className={styles.subtitle}>
            Pilih kelas, lalu isi nomor ujian dan ruang tiap siswa, atau tambahkan siswa baru yang belum terdaftar.
          </p>
        </div>
        {classId && (
          <div className={styles.headerActions}>
            <Link href={`/guru/kartu-ujian?classId=${classId}`} className="btn btn--outline inline-flex items-center gap-1.5">
              <span>Lihat Kartu Kelas Ini</span>
            </Link>
          </div>
        )}
      </header>

      {toast && (
        <div className={`${styles.toast} ${toast.type === 'error' ? styles.toastError : ''}`} role="status">
          {toast.type === 'error' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
          <span>{toast.message}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Tutup">×</button>
        </div>
      )}

      {/* ---------- Pilih kelas ---------- */}
      <div className={`${styles.panel} card--bento tone-accent`}>
        <div className={styles.classPicker}>
          <label className={styles.field}>
            <span className={styles.label}>Kelas</span>
            <select
              className={styles.select}
              value={classId}
              onChange={(e) => chooseClass(e.target.value)}
              disabled={loadingClasses}
            >
              <option value="">— Pilih kelas —</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </label>
          {selectedClass && (
            <span className={styles.counter}>
              {classStudents.length} siswa{changedCount > 0 ? ` · ${changedCount} diubah` : ''}
            </span>
          )}
        </div>
      </div>

      {!classId ? (
        <div className={`${styles.panel} ${styles.empty}`}>
          <PencilLine />
          <span className={styles.emptyTitle}>Pilih kelas terlebih dahulu</span>
          <span>Daftar siswa kelas itu akan muncul untuk diisi nomor ujian dan ruangnya.</span>
        </div>
      ) : (
        <div className={styles.twoCol}>
          {/* ---------- Nomor ujian & ruang per siswa ---------- */}
          <section className={styles.panel}>
            <div className={styles.panelHead}>
              <span className={styles.panelTitle}>
                <ListOrdered className="w-4 h-4 text-primary-600" />
                Nomor Ujian & Ruang · {selectedClass?.name || ''}
              </span>
              <span className={styles.panelHint}>Kosongkan ruang untuk memakai ruang otomatis</span>
            </div>

            <div className={styles.bulkBar}>
              <label className={styles.field}>
                <span className={styles.label}>Isi ruang untuk semua</span>
                <input
                  className={styles.input}
                  value={bulkRoom}
                  onChange={(e) => setBulkRoom(e.target.value)}
                  placeholder="mis. Ruang 03"
                  maxLength={40}
                  onKeyDown={(e) => e.key === 'Enter' && applyBulkRoom()}
                />
              </label>
              <button
                type="button"
                className="btn btn--secondary inline-flex items-center gap-1.5"
                onClick={applyBulkRoom}
                disabled={!bulkRoom.trim() || classStudents.length === 0}
              >
                <DoorOpen className="w-4 h-4" />
                <span>Terapkan</span>
              </button>
              <button
                type="button"
                className="btn btn--outline inline-flex items-center gap-1.5"
                onClick={fillAutoNumbers}
                disabled={classStudents.length === 0}
                title="Buat nomor ujian berurutan sesuai format di desain kartu"
              >
                <Wand2 className="w-4 h-4 text-amber-500" />
                <span>Nomor Otomatis</span>
              </button>
            </div>

            {error ? (
              <div className={styles.empty}>{error}</div>
            ) : loading ? (
              <div className={styles.empty}><span className="spinner" /></div>
            ) : classStudents.length === 0 ? (
              <div className={styles.empty}>
                <UserPlus />
                <span className={styles.emptyTitle}>Kelas ini belum punya siswa</span>
                <span>Tambahkan siswa lewat panel &ldquo;Tambah Siswa Baru&rdquo;.</span>
              </div>
            ) : (
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>No</th>
                    <th>Nama Siswa</th>
                    <th>Nomor Ujian</th>
                    <th>Ruang</th>
                  </tr>
                </thead>
                <tbody>
                  {classStudents.map((s, i) => {
                    const changed = Boolean(edits[s.id]);
                    return (
                      <tr key={s.id} className={changed ? styles.rowChanged : ''}>
                        <td className={styles.rowNo}>{i + 1}</td>
                        <td className={styles.rowName}>{s.full_name}</td>
                        <td data-label="Nomor ujian">
                          <input
                            className={`${styles.input} ${styles.cellInput} ${edits[s.id]?.examNumber !== undefined ? styles.cellInputChanged : ''}`}
                            value={valueOf(s, 'examNumber')}
                            onChange={(e) => setField(s, 'examNumber', e.target.value)}
                            placeholder="Belum ada"
                            maxLength={40}
                            aria-label={`Nomor ujian ${s.full_name}`}
                          />
                        </td>
                        <td data-label="Ruang">
                          <input
                            className={`${styles.input} ${styles.cellInput} ${edits[s.id]?.room !== undefined ? styles.cellInputChanged : ''}`}
                            value={valueOf(s, 'room')}
                            onChange={(e) => setField(s, 'room', e.target.value)}
                            placeholder={autoRooms[s.id] ? `${autoRooms[s.id]} (otomatis)` : 'Otomatis'}
                            maxLength={40}
                            aria-label={`Ruang ${s.full_name}`}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}

            <div className={styles.panelFoot}>
              <span className={styles.panelHint}>
                {changedCount > 0 ? `${changedCount} siswa diubah, belum disimpan` : 'Tidak ada perubahan'}
              </span>
              <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn--ghost inline-flex items-center gap-1.5"
                  onClick={() => setEdits({})}
                  disabled={changedCount === 0 || saving}
                >
                  <Undo2 className="w-4 h-4" />
                  <span>Batalkan</span>
                </button>
                <button
                  type="button"
                  className="btn btn--primary inline-flex items-center gap-1.5"
                  onClick={handleSave}
                  disabled={changedCount === 0 || saving}
                >
                  {saving ? <span className="spinner spinner--sm" /> : <Save className="w-4 h-4" />}
                  <span>{saving ? 'Menyimpan…' : `Simpan${changedCount ? ` (${changedCount})` : ''}`}</span>
                </button>
              </span>
            </div>
          </section>

          {/* ---------- Tambah siswa baru ---------- */}
          <section className={`${styles.panel} card--bento tone-success`}>
            <div className={styles.panelHead}>
              <span className={styles.panelTitle}>
                <UserPlus className="w-4 h-4 text-emerald-600" />
                Tambah Siswa Baru
              </span>
              <span className={styles.panelHint}>ke {selectedClass?.name || 'kelas ini'}</span>
            </div>
            <div className={styles.panelBody}>
              <div className={styles.newRows}>
                {newRows.map((row, i) => (
                  <div key={row.key} className={styles.newRow}>
                    <span className={styles.newRowNo}>{i + 1}</span>
                    <input
                      className={styles.input}
                      value={row.full_name}
                      onChange={(e) => updateNewRow(row.key, 'full_name', e.target.value)}
                      placeholder="Nama lengkap"
                      maxLength={120}
                      aria-label={`Nama siswa baru ${i + 1}`}
                    />
                    <input
                      className={styles.input}
                      value={row.nis}
                      onChange={(e) => updateNewRow(row.key, 'nis', e.target.value)}
                      placeholder="NIS"
                      maxLength={40}
                      aria-label={`Nomor siswa baru ${i + 1}`}
                    />
                    <input
                      className={styles.input}
                      value={row.room}
                      onChange={(e) => updateNewRow(row.key, 'room', e.target.value)}
                      placeholder="Ruang"
                      maxLength={40}
                      aria-label={`Ruang siswa baru ${i + 1}`}
                    />
                    <button
                      type="button"
                      className={styles.iconBtn}
                      onClick={() => setNewRows((rows) => rows.filter((r) => r.key !== row.key))}
                      disabled={newRows.length === 1}
                      aria-label={`Hapus baris ${i + 1}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                className="btn btn--ghost btn--sm inline-flex items-center gap-1.5"
                style={{ marginTop: 10 }}
                onClick={() => setNewRows((rows) => [...rows, emptyRow()])}
                disabled={newRows.length >= 100}
              >
                <Plus className="w-4 h-4" />
                <span>Tambah baris</span>
              </button>
            </div>
            <div className={styles.panelFoot}>
              <span className={styles.panelHint}>
                {filledNewRows.length} siswa siap ditambahkan
              </span>
              <button
                type="button"
                className="btn btn--accent inline-flex items-center gap-1.5"
                onClick={handleAddStudents}
                disabled={filledNewRows.length === 0 || adding}
              >
                {adding ? <span className="spinner spinner--sm" /> : <UserPlus className="w-4 h-4" />}
                <span>{adding ? 'Menambahkan…' : 'Tambahkan ke Kelas'}</span>
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default function InputManualKartuPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center">
          <div className="spinner mx-auto mb-2" />
        </div>
      }
    >
      <InputManualContent />
    </Suspense>
  );
}
