import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

// POST: Validasi dan gunakan token
export async function POST(request) {
  try {
    const supabase = createAdminClient();
    const { code, studentSessionId, examSessionId } = await request.json();

    if (!code) {
      return NextResponse.json(
        { error: 'Kode token wajib diisi.' },
        { status: 400 }
      );
    }

    const cleanCode = code.trim().toUpperCase();

    // 1. Cari token di database
    let query = supabase
      .from('tokens')
      .select('*')
      .eq('code', cleanCode)
      .eq('is_used', false);

    if (examSessionId) {
      query = query.eq('exam_session_id', examSessionId);
    }

    const { data: token, error: tokenError } = await query.maybeSingle();

    if (tokenError || !token) {
      return NextResponse.json(
        { error: 'Token tidak valid atau sudah digunakan.' },
        { status: 404 }
      );
    }

    // 2. Cek apakah token sudah kadaluarsa
    const expiresAt = new Date(token.expires_at);
    if (new Date() > expiresAt) {
      return NextResponse.json(
        { error: 'Token telah kadaluarsa. Minta token baru kepada guru.' },
        { status: 400 }
      );
    }

    // 3. Cek spesifisitas studentSessionId jika token ditujukan ke siswa tertentu
    if (token.student_session_id && studentSessionId && token.student_session_id !== studentSessionId) {
      return NextResponse.json(
        { error: 'Token ini bukan untuk sesi Anda.' },
        { status: 403 }
      );
    }

    const targetStudentId = studentSessionId || token.student_session_id;

    // 4. Pastikan sesi siswa memang terdaftar pada ujian yang sama dengan token
    let targetSession = null;
    if (targetStudentId) {
      const { data: found } = await supabase
        .from('student_sessions')
        .select('id, status, exam_session_id, device_info')
        .eq('id', targetStudentId)
        .maybeSingle();

      if (!found || found.exam_session_id !== token.exam_session_id) {
        return NextResponse.json(
          { error: 'Token ini bukan untuk ujian Anda.' },
          { status: 403 }
        );
      }
      targetSession = found;
    }

    // 5. Tandai token sudah digunakan secara atomik (cegah satu token dipakai bersamaan oleh dua siswa)
    const { data: claimed, error: updateTokenErr } = await supabase
      .from('tokens')
      .update({
        is_used: true,
        used_at: new Date().toISOString(),
        student_session_id: targetStudentId || null,
      })
      .eq('id', token.id)
      .eq('is_used', false)
      .select('id');

    if (updateTokenErr || !claimed || claimed.length === 0) {
      if (updateTokenErr) console.error('Error marking token used:', updateTokenErr);
      return NextResponse.json(
        { error: 'Token tidak valid atau sudah digunakan.' },
        { status: 409 }
      );
    }

    // 6. Eksekusi aksi berdasarkan jenis token
    if (targetStudentId) {
      if (token.type === 'unlock') {
        // Buka kunci sesi siswa dan reset status menjadi active
        await supabase
          .from('student_sessions')
          .update({
            status: 'active',
            violation_count: 0,
            last_seen_at: new Date().toISOString(),
          })
          .eq('id', targetStudentId);

        // Catat log reset
        await supabase
          .from('reset_logs')
          .insert({
            student_session_id: targetStudentId,
            exam_session_id: token.exam_session_id,
            teacher_id: token.teacher_id,
            reason: 'Dibuka via token guru: ' + cleanCode,
            previous_status: targetSession?.status || 'locked',
          });
      } else if (token.type === 'copy_paste_allow') {
        // Izin salin-tempel individual, berlaku sampai ujian siswa ini selesai (FR-16)
        await supabase
          .from('student_sessions')
          .update({
            device_info: {
              ...(targetSession?.device_info || {}),
              copy_paste_allowed: true,
              copy_paste_allowed_at: new Date().toISOString(),
            },
          })
          .eq('id', targetStudentId);

        await supabase
          .from('reset_logs')
          .insert({
            student_session_id: targetStudentId,
            exam_session_id: token.exam_session_id,
            teacher_id: token.teacher_id,
            reason: 'COPY_PASTE_ALLOW: Izin salin-tempel via token guru ' + cleanCode,
            previous_status: targetSession?.status || 'active',
          });
      } else if (token.type === 'exit') {
        // Izinkan keluar dan tandai selesai
        await supabase
          .from('student_sessions')
          .update({
            status: 'completed',
            completed_at: new Date().toISOString(),
          })
          .eq('id', targetStudentId);
      }
    }

    return NextResponse.json({
      success: true,
      message: `Token ${token.type} berhasil divalidasi.`,
      tokenType: token.type,
      tokenId: token.id,
    });
  } catch (err) {
    console.error('Token validate error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan saat memvalidasi token.' },
      { status: 500 }
    );
  }
}
