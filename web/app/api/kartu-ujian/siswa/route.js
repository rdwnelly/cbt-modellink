import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff } from '@/lib/auth';
import { MAX_ROOM_LENGTH, MAX_EXAM_NUMBER_LENGTH } from '@/lib/examCard';

const MAX_NEW_STUDENTS = 100;

// POST: tambah siswa baru secara manual ke satu kelas (dari halaman Input Manual kartu ujian).
// Body: { classId, students: [{ full_name, nis?, room? }] }
export async function POST(request) {
  try {
    const auth = await requireStaff(request);
    if (auth.error) return auth.error;
    const { schoolId } = auth;
    const admin = createAdminClient();

    const body = await request.json().catch(() => ({}));
    const { classId, students } = body || {};

    if (!classId || typeof classId !== 'string') {
      return NextResponse.json({ error: 'Pilih kelas terlebih dahulu.' }, { status: 400 });
    }
    if (!Array.isArray(students) || students.length === 0) {
      return NextResponse.json({ error: 'Isi minimal satu nama siswa.' }, { status: 400 });
    }
    if (students.length > MAX_NEW_STUDENTS) {
      return NextResponse.json({ error: `Maksimal ${MAX_NEW_STUDENTS} siswa sekali simpan.` }, { status: 400 });
    }

    // Kelas harus milik sekolah pengguna
    const { data: cls } = await admin
      .from('classes')
      .select('id, name')
      .eq('id', classId)
      .eq('school_id', schoolId)
      .maybeSingle();
    if (!cls) {
      return NextResponse.json({ error: 'Kelas tidak ditemukan di sekolah Anda.' }, { status: 404 });
    }

    const rows = students
      .map((s) => ({
        full_name: String(s?.full_name || '').trim().replace(/\s+/g, ' ').slice(0, 120),
        nis: String(s?.nis || '').trim().slice(0, MAX_EXAM_NUMBER_LENGTH) || null,
        room: String(s?.room || '').trim().slice(0, MAX_ROOM_LENGTH),
      }))
      .filter((s) => s.full_name.length > 0);

    if (rows.length === 0) {
      return NextResponse.json({ error: 'Nama siswa tidak boleh kosong.' }, { status: 400 });
    }

    const { data: inserted, error } = await admin
      .from('students')
      .insert(rows.map((r) => ({
        school_id: schoolId,
        class_id: cls.id,
        full_name: r.full_name,
        nis: r.nis,
        is_active: true,
      })))
      .select('id, nis, full_name, class_id');
    if (error) throw error;

    // Ruang manual (bila diisi) disimpan bersama ruang siswa lain
    const withRoom = (inserted || [])
      .map((st, i) => ({ id: st.id, room: rows[i]?.room }))
      .filter((r) => r.room);
    if (withRoom.length > 0) {
      const { data: school } = await admin.from('schools').select('settings').eq('id', schoolId).single();
      const settings = school?.settings || {};
      const examCard = { ...(settings.exam_card || {}) };
      examCard.rooms = { ...(examCard.rooms || {}) };
      for (const r of withRoom) examCard.rooms[r.id] = r.room;
      await admin.from('schools').update({ settings: { ...settings, exam_card: examCard } }).eq('id', schoolId);
    }

    return NextResponse.json({
      success: true,
      count: inserted?.length || 0,
      students: (inserted || []).map((s) => ({ ...s, class_name: cls.name })),
      message: `${inserted?.length || 0} siswa baru ditambahkan ke ${cls.name}.`,
    });
  } catch (err) {
    console.error('Manual add students error:', err);
    return NextResponse.json({ error: 'Gagal menambahkan siswa.' }, { status: 500 });
  }
}
