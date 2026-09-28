import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// POST: Import batch siswa
export async function POST(request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 });
    }

    // Ambil profile guru/admin untuk mengetahui school_id
    const { data: profile } = await supabase
      .from('profiles')
      .select('school_id, role')
      .eq('id', user.id)
      .single();

    if (!profile) {
      return NextResponse.json({ error: 'Profil tidak ditemukan.' }, { status: 403 });
    }

    const body = await request.json();
    const { students } = body;

    if (!Array.isArray(students) || students.length === 0) {
      return NextResponse.json(
        { error: 'Format data tidak valid. Diperlukan array siswa.' },
        { status: 400 }
      );
    }

    // Siapkan data untuk insert
    const insertData = students.map((s) => ({
      school_id: profile.school_id,
      nis: s.nis ? String(s.nis).trim() : null,
      full_name: String(s.fullName || s.full_name || s.nama || '').trim(),
      class_id: s.classId || s.class_id || null,
      is_active: true,
    })).filter(s => s.full_name.length > 0);

    if (insertData.length === 0) {
      return NextResponse.json(
        { error: 'Tidak ada data siswa yang valid untuk diimpor.' },
        { status: 400 }
      );
    }

    const { data: inserted, error: insertError } = await supabase
      .from('students')
      .insert(insertData)
      .select();

    if (insertError) {
      console.error('Import error:', insertError);
      return NextResponse.json(
        { error: 'Gagal mengimpor data siswa: ' + insertError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Berhasil mengimpor ${inserted.length} data siswa.`,
      count: inserted.length,
      students: inserted,
    });
  } catch (err) {
    console.error('Import students error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan server saat mengimpor siswa.' },
      { status: 500 }
    );
  }
}
