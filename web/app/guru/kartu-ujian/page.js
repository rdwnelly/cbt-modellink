'use client';

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  BadgeCheck,
  Printer,
  Palette,
  PencilLine,
  Search,
  CheckSquare,
  Square,
  IdCard,
  Layers,
  Hash,
  DoorOpen,
  FileText,
  Info,
  Scissors,
} from 'lucide-react';
import KartuUjianCard from '@/components/KartuUjianCard';
import { prepareCards } from '@/lib/examCard';
import { useKartuData, EXAM_NUMBER_MODE_LABELS } from './useKartuData';
import styles from './kartu.module.css';

// Standar cetak: A4 (21 × 29,7 cm), batas aman 1 cm, 6 petak 9,5 × 9,22 cm (2 kolom × 3 baris)
const CARDS_PER_SHEET = 6;
// Posisi jalur gunting (mm dari tepi kertas): batas aman 10 mm, petak 95 × 92,1667 mm
const CUT_X_MM = [10, 105, 200];
const CUT_Y_MM = [10, 102.1667, 194.3333, 286.5];

function KartuUjianGallery() {
  const searchParams = useSearchParams();
  const [classId, setClassId] = useState(searchParams.get('classId') || 'all');
  const [sessionId, setSessionId] = useState(searchParams.get('sessionId') || 'all');
  const [search, setSearch] = useState('');
  // Siswa yang TIDAK dicetak (default: semua dicetak) — tetap benar saat filter berubah
  const [excluded, setExcluded] = useState(() => new Set());

  const {
    loading,
    error,
    classes,
    sessions,
    students,
    rooms,
    activeSession,
    hasSavedConfig,
    configUpdatedAt,
    config: savedOrSchoolConfig,
  } = useKartuData({ classId, sessionId });

  // Bila sesi dipilih, judul ujian di kartu mengikuti nama sesi
  const config = useMemo(
    () =>
      activeSession?.title
        ? { ...savedOrSchoolConfig, examType: activeSession.title.toUpperCase() }
        : savedOrSchoolConfig,
    [savedOrSchoolConfig, activeSession]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.full_name?.toLowerCase().includes(q) ||
        s.nis?.toLowerCase().includes(q) ||
        s.class_name?.toLowerCase().includes(q)
    );
  }, [students, search]);

  // Nomor & ruang dihitung dari seluruh siswa terfilter agar urutan stabil
  const cards = useMemo(() => prepareCards(filtered, config, rooms), [filtered, config, rooms]);
  const selectedCards = useMemo(() => cards.filter((c) => !excluded.has(c.id)), [cards, excluded]);

  // Kelompokkan per kelas (urut nama kelas) untuk tampilan galeri
  const groups = useMemo(() => {
    const map = new Map();
    for (const card of cards) {
      const key = card.class_id || 'none';
      if (!map.has(key)) map.set(key, { id: key, name: card.class_name || 'Tanpa Kelas', cards: [] });
      map.get(key).cards.push(card);
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'id', { numeric: true }));
  }, [cards]);

  const printSheets = useMemo(() => {
    const sheets = [];
    for (let i = 0; i < selectedCards.length; i += CARDS_PER_SHEET) {
      sheets.push(selectedCards.slice(i, i + CARDS_PER_SHEET));
    }
    return sheets;
  }, [selectedCards]);

  const stats = useMemo(() => {
    const withNumber = students.filter((s) => s.nis).length;
    const manualRooms = students.filter((s) => rooms[s.id]).length;
    const classCount = new Set(students.map((s) => s.class_id)).size;
    return { withNumber, manualRooms, classCount };
  }, [students, rooms]);

  const allSelected = cards.length > 0 && selectedCards.length === cards.length;

  const toggleCard = (id) => {
    setExcluded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    setExcluded(allSelected ? new Set(cards.map((c) => c.id)) : new Set());
  };

  const toggleGroup = (group) => {
    const ids = group.cards.map((c) => c.id);
    const groupAllOn = ids.every((id) => !excluded.has(id));
    setExcluded((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => (groupAllOn ? next.add(id) : next.delete(id)));
      return next;
    });
  };

  const cardConfigFor = { ...config, examCode: activeSession?.exam_code || '' };
  const photoLabel = { '2x3': '2 × 3 cm', '3x4': '3 × 4 cm' }[config.photoSize || '2x3'] || '';

  return (
    <div className={styles.page}>
      {/* ---------- Header ---------- */}
      <header className={`${styles.header} ${styles.screenOnly}`}>
        <div className={styles.headerText}>
          <div className={styles.titleRow}>
            <span className={styles.titleIcon}><BadgeCheck /></span>
            <h1 className={styles.title}>Kartu Peserta Ujian</h1>
          </div>
          <p className={styles.subtitle}>
            Semua kartu ujian siswa, dikelompokkan per kelas. Klik kartu untuk memilih atau melewatkannya saat mencetak.
          </p>
        </div>
        <div className={styles.headerActions}>
          <Link href="/guru/kartu-ujian/input" className="btn btn--secondary inline-flex items-center gap-1.5">
            <PencilLine className="w-4 h-4" />
            <span>Input Manual</span>
          </Link>
          <Link href="/guru/kartu-ujian/edit" className="btn btn--outline inline-flex items-center gap-1.5">
            <Palette className="w-4 h-4" />
            <span>Edit Desain</span>
          </Link>
          <button
            type="button"
            className="btn btn--primary inline-flex items-center gap-1.5"
            onClick={() => window.print()}
            disabled={selectedCards.length === 0}
          >
            <Printer className="w-4 h-4" />
            <span>
              Cetak {selectedCards.length} Kartu · {printSheets.length} Lembar A4
            </span>
          </button>
        </div>
      </header>

      {/* ---------- Ringkasan bento ---------- */}
      <div className={`bento ${styles.screenOnly}`}>
        <div className="bento-tile bento-tile--primary bento-col-3 bento-full-sm">
          <span className="bento-tile__head">
            <span className="bento-tile__icon"><IdCard /></span>
            <span className="bento-tile__label">Total Kartu</span>
          </span>
          <span className="bento-tile__value">{loading ? '…' : students.length}</span>
          <span className="bento-tile__hint">{selectedCards.length} dipilih untuk dicetak</span>
        </div>
        <div className="bento-tile bento-tile--accent bento-col-3">
          <span className="bento-tile__head">
            <span className="bento-tile__icon"><Layers /></span>
            <span className="bento-tile__label">Kelas</span>
          </span>
          <span className="bento-tile__value">{loading ? '…' : stats.classCount}</span>
          <span className="bento-tile__hint">rombel tampil</span>
        </div>
        <div className={`bento-tile bento-col-3 ${stats.withNumber < students.length ? 'bento-tile--warning' : 'bento-tile--success'}`}>
          <span className="bento-tile__head">
            <span className="bento-tile__icon"><Hash /></span>
            <span className="bento-tile__label">Nomor Ujian Terisi</span>
          </span>
          <span className="bento-tile__value">{loading ? '…' : `${stats.withNumber}/${students.length}`}</span>
          <span className="bento-tile__hint">
            {stats.withNumber < students.length ? 'Sisanya memakai nomor otomatis' : 'Semua siswa punya nomor'}
          </span>
        </div>
        <div className="bento-tile bento-tile--violet bento-col-3">
          <span className="bento-tile__head">
            <span className="bento-tile__icon"><DoorOpen /></span>
            <span className="bento-tile__label">Ruang Manual</span>
          </span>
          <span className="bento-tile__value">{loading ? '…' : stats.manualRooms}</span>
          <span className="bento-tile__hint">
            {config.roomMode === 'capacity' ? `Lainnya: ${config.roomCapacity}/ruang` : `Lainnya: ${config.fixedRoomName}`}
          </span>
        </div>
      </div>

      {/* ---------- Desain aktif ---------- */}
      <div className={`${styles.designStrip} ${styles.screenOnly}`}>
        <div className={styles.designStripText}>
          <span className={styles.designStripTitle}>
            {config.schoolName || 'Nama sekolah belum diisi'} · {config.examType}
          </span>
          <div className={styles.designStripMeta}>
            <span className={styles.chip}>{config.academicYear || 'Tahun pelajaran belum diisi'}</span>
            <span className={styles.chip}>
              Nomor: {EXAM_NUMBER_MODE_LABELS[config.examNumberMode]?.split(' (')[0]}
            </span>
            <span className={styles.chip}>
              TTD: {config.signerName || '-'}
            </span>
            {hasSavedConfig ? (
              <span className={styles.chip}>
                Desain tersimpan{configUpdatedAt ? ` · ${new Date(configUpdatedAt).toLocaleDateString('id-ID')}` : ''}
              </span>
            ) : (
              <span className={`${styles.chip} ${styles.chipWarn}`}>Memakai data sekolah (belum disimpan)</span>
            )}
          </div>
        </div>
        <Link href="/guru/kartu-ujian/edit" className="btn btn--secondary btn--sm inline-flex items-center gap-1.5">
          <Palette className="w-3.5 h-3.5" />
          <span>Ubah Desain</span>
        </Link>
      </div>

      {/* ---------- Filter ---------- */}
      <div className={`${styles.panel} ${styles.toolbar} ${styles.screenOnly}`}>
        <select
          className={styles.select}
          value={classId}
          onChange={(e) => {
            setClassId(e.target.value);
            setExcluded(new Set());
          }}
          aria-label="Filter kelas"
        >
          <option value="all">Semua Kelas</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <select
          className={styles.select}
          value={sessionId}
          onChange={(e) => {
            setSessionId(e.target.value);
            setExcluded(new Set());
          }}
          aria-label="Filter sesi ujian"
        >
          <option value="all">Semua Sesi Ujian</option>
          {sessions.map((s) => (
            <option key={s.id} value={s.id}>{s.title}</option>
          ))}
        </select>
        <div className={styles.searchWrap}>
          <Search />
          <input
            type="search"
            className={styles.input}
            placeholder="Cari nama, NIS, atau kelas…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className={styles.selectAll}>
          <button type="button" className="btn btn--ghost btn--sm inline-flex items-center gap-1.5" onClick={toggleAll}>
            {allSelected ? <CheckSquare className="w-4 h-4 text-primary-600" /> : <Square className="w-4 h-4" />}
            <span>{allSelected ? 'Lepas Semua' : 'Pilih Semua'}</span>
          </button>
          <span className={styles.counter}>{selectedCards.length}/{cards.length}</span>
        </div>
      </div>

      {/* ---------- Galeri ---------- */}
      {error ? (
        <div className={`${styles.panel} ${styles.empty} ${styles.screenOnly}`}>
          <FileText />
          <span className={styles.emptyTitle}>Data kartu gagal dimuat</span>
          <span>{error}</span>
        </div>
      ) : loading && students.length === 0 ? (
        <div className={`${styles.panel} ${styles.empty} ${styles.screenOnly}`}>
          <span className="spinner" />
          <span>Menyiapkan kartu peserta ujian…</span>
        </div>
      ) : cards.length === 0 ? (
        <div className={`${styles.panel} ${styles.empty} ${styles.screenOnly}`}>
          <FileText />
          <span className={styles.emptyTitle}>Belum ada kartu untuk ditampilkan</span>
          <span>Tambahkan siswa ke kelas, atau ubah filter dan kata kunci pencarian.</span>
          <Link href="/guru/kartu-ujian/input" className="btn btn--primary btn--sm">
            Tambah Siswa Manual
          </Link>
        </div>
      ) : (
        groups.map((group) => {
          const onCount = group.cards.filter((c) => !excluded.has(c.id)).length;
          return (
            <section key={group.id} className={`${styles.classGroup} ${styles.screenOnly}`}>
              <div className={styles.classHead}>
                <span className={styles.classHeadTitle}>
                  <Layers className="w-4 h-4 text-teal-700" />
                  {group.name}
                  <span className={styles.classHeadCount}>{onCount}/{group.cards.length} kartu</span>
                </span>
                <span className={styles.classHeadActions}>
                  {group.id !== 'none' && (
                    <Link
                      href={`/guru/kartu-ujian/input?classId=${group.id}`}
                      className="btn btn--ghost btn--sm inline-flex items-center gap-1"
                    >
                      <PencilLine className="w-3.5 h-3.5" />
                      <span>Input</span>
                    </Link>
                  )}
                  <button type="button" className="btn btn--ghost btn--sm" onClick={() => toggleGroup(group)}>
                    {onCount === group.cards.length ? 'Lepas kelas' : 'Pilih kelas'}
                  </button>
                </span>
              </div>

              <div className={styles.cardsGrid}>
                {group.cards.map((card) => {
                  const on = !excluded.has(card.id);
                  return (
                    <div
                      key={card.id}
                      className={`${styles.cardTile} ${on ? styles.cardTileSelected : styles.cardTileOff}`}
                      onClick={() => toggleCard(card.id)}
                      role="checkbox"
                      aria-checked={on}
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === ' ' || e.key === 'Enter') {
                          e.preventDefault();
                          toggleCard(card.id);
                        }
                      }}
                      aria-label={`Kartu ${card.full_name}`}
                    >
                      <div className={styles.cardTileBar}>
                        <span className={styles.cardTileName}>
                          {card.full_name}
                          {card.room_is_manual && <span className={styles.manualBadge}>Ruang manual</span>}
                        </span>
                        <span className={styles.cardCheck} aria-hidden="true">
                          <input type="checkbox" checked={on} readOnly tabIndex={-1} />
                          {on ? 'Dicetak' : 'Dilewati'}
                        </span>
                      </div>
                      <KartuUjianCard student={card} config={cardConfigFor} />
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })
      )}

      {/* ---------- Ketentuan cetak ---------- */}
      <section className={`${styles.panel} ${styles.screenOnly}`} aria-labelledby="ketentuan-cetak">
        <div className={styles.panelHead}>
          <span className={styles.panelTitle} id="ketentuan-cetak">
            <Info className="w-4 h-4 text-primary-600" />
            Ketentuan Cetak Kartu
          </span>
          <span className={styles.panelHint}>
            {selectedCards.length} kartu → {printSheets.length} lembar A4
          </span>
        </div>
        <div className={styles.printGuide}>
          <div>
            <div className={styles.sheetDiagram} aria-hidden="true">
              {Array.from({ length: CARDS_PER_SHEET }, (_, i) => (
                <span key={i}><i>{i + 1}</i></span>
              ))}
            </div>
            <div className={styles.sheetCaption}>1 lembar A4 = 6 kartu</div>
          </div>
          <div>
            <div className={styles.specRow}>
              <span className={styles.spec}>Kertas A4 · 21 × 29,7 cm · potret</span>
              <span className={styles.spec}>Batas aman 1 cm tiap sisi</span>
              <span className={styles.spec}>6 petak · 2 × 3 · 9,5 × 9,22 cm</span>
              <span className={styles.spec}>Kartu 9 × 8,6 cm</span>
              {photoLabel && <span className={styles.spec}>Pas foto {photoLabel}</span>}
            </div>
            <ol className={styles.guideList}>
              <li>
                <span className={styles.guideNum}>1</span>
                <span>Klik <strong>Cetak</strong>, lalu pilih ukuran kertas <strong>A4</strong> dan tata letak <strong>Potret (Portrait)</strong>.</span>
              </li>
              <li>
                <span className={styles.guideNum}>2</span>
                <span>Skala <strong>100% / Ukuran sebenarnya</strong>. Jangan pilih &ldquo;Sesuaikan dengan halaman&rdquo; (Fit to page).</span>
              </li>
              <li>
                <span className={styles.guideNum}>3</span>
                <span>
                  Margin <strong>Tidak ada (None)</strong> — batas aman 1 cm sudah disiapkan di halaman. Matikan{' '}
                  <strong>Header &amp; footer</strong>, nyalakan <strong>Grafik latar belakang</strong>.
                </span>
              </li>
              <li>
                <span className={styles.guideNum}>4</span>
                <span>
                  <Scissors className="w-3.5 h-3.5" style={{ display: 'inline', verticalAlign: '-2px' }} /> Gunting mengikuti
                  <strong> garis putus-putus</strong> dan <strong>tanda potong</strong> di tepi kertas, menjadi 6 kartu.
                </span>
              </li>
              {photoLabel && (
                <li>
                  <span className={styles.guideNum}>5</span>
                  <span>
                    Tempel <strong>pas foto {photoLabel}</strong> tepat di kotak foto. Ukuran kotak sudah sama dengan ukuran
                    foto sebenarnya bila dicetak dengan skala 100%.
                  </span>
                </li>
              )}
            </ol>
          </div>
        </div>
      </section>

      {/* ---------- Area cetak: 6 kartu per lembar A4, batas aman 1 cm ---------- */}
      <div className={styles.printArea} aria-hidden="true">
        {printSheets.map((sheet, i) => (
          <div key={i} className={styles.printSheet}>
            <div className={styles.printGrid}>
              {sheet.map((card) => (
                <div key={card.id} className={styles.printCell}>
                  <KartuUjianCard student={card} config={cardConfigFor} />
                </div>
              ))}
            </div>

            {/* Tanda potong di margin, sejajar setiap jalur gunting */}
            {CUT_X_MM.map((x) => (
              <span key={`t${x}`} className={`${styles.cropMark} ${styles.cropV}`} style={{ left: `${x}mm`, top: '2mm' }} />
            ))}
            {CUT_X_MM.map((x) => (
              <span key={`b${x}`} className={`${styles.cropMark} ${styles.cropV}`} style={{ left: `${x}mm`, top: '288.5mm' }} />
            ))}
            {CUT_Y_MM.map((y) => (
              <span key={`l${y}`} className={`${styles.cropMark} ${styles.cropH}`} style={{ top: `${y}mm`, left: '2mm' }} />
            ))}
            {CUT_Y_MM.map((y) => (
              <span key={`r${y}`} className={`${styles.cropMark} ${styles.cropH}`} style={{ top: `${y}mm`, left: '202mm' }} />
            ))}
            <span className={styles.printScissors}>✂</span>
            <div className={styles.printFooter}>
              <span>Kartu Peserta Ujian · Lembar {i + 1}/{printSheets.length}</span>
              <span>A4 · skala 100% · gunting di garis putus-putus</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function KartuUjianPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center">
          <div className="spinner mx-auto mb-2" />
          <p className="text-sm text-gray-500">Memuat kartu ujian…</p>
        </div>
      }
    >
      <KartuUjianGallery />
    </Suspense>
  );
}
