import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { generateNomorUjian } from '@/lib/utils';
import { DEFAULT_SCHOOL_ID } from '@/lib/auth';
import { recordViolation } from '@/lib/violations';
import { publicSecurityPolicy } from '@/lib/policy';

const DEFAULT_LATE_ENTRY_GRACE_MINUTES = 15;

// Escape wildcard ILIKE agar nama seperti "100%" dicocokkan apa adanya
function escapeLike(value) {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}

function normalizeName(value) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim();
}

function normalizeClass(value) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

// Bandingkan versi semver sederhana: -1 jika a < b, 0 jika sama, 1 jika a > b
function compareVersions(a, b) {
  const pa = String(a).split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b).split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff < 0 ? -1 : 1;
  }
  return 0;
}

// Verifikasi Cloudflare Turnstile (aktif hanya bila TURNSTILE_SECRET_KEY diisi)
async function verifyTurnstile(token, remoteIp) {
  if (!token) return false;
  const form = new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY, response: String(token) });
  if (remoteIp) form.set('remoteip', remoteIp);
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: form,
    });
    const data = await res.json();
    return Boolean(data.success);
  } catch (err) {
    console.error('Turnstile verify error:', err);
    return false;
  }
}

function detectDeviceType(body, userAgent) {
  if (['web', 'android', 'ios'].includes(body.deviceType)) return body.deviceType;
  if (/android/i.test(userAgent)) return 'android';
  if (/iPad|iPhone|iPod/.test(userAgent)) return 'ios';
  return 'web';
}

/**
 * Cocokkan siswa dengan data Manajemen Kelas.
 * Prioritas: studentId dari klien (harus milik sekolah ujian) → nama unik di sekolah → nama di kelas yang dipilih.
 */
async function findRosterStudent(supabase, { schoolId, studentId, studentName, studentClass }) {
  if (studentId) {
    const { data } = await supabase
      .from('students')
      .select('id, full_name, nis, class_id, is_active, classes(name)')
      .eq('id', studentId)
      .eq('school_id', schoolId)
      .maybeSingle();
    if (data && data.is_active !== false) return data;
  }

  const { data: candidates } = await supabase
    .from('students')
    .select('id, full_name, nis, class_id, is_active, classes(name)')
    .eq('school_id', schoolId)
    .ilike('full_name', escapeLike(studentName))
    .limit(10);

  const active = (candidates || []).filter((s) => s.is_active !== false);
  if (active.length === 1) return active[0];

  const inClass = active.filter((s) => s.classes?.name && normalizeClass(s.classes.name) === normalizeClass(studentClass));
  return inClass.length === 1 ? inClass[0] : null;
}

// Buat kredensial login sementara untuk akun auth siswa (baru atau yang sudah ada)
async function issueStudentCredentials(supabase, existingAuthId, metadata) {
  const password = `temp_${crypto.randomUUID()}`;

  if (existingAuthId) {
    const { data: existing } = await supabase.auth.admin.getUserById(existingAuthId);
    if (existing?.user?.email) {
      const { error } = await supabase.auth.admin.updateUserById(existingAuthId, { password });
      if (!error) {
        return { authId: existingAuthId, email: existing.user.email, password, created: false };
      }
    }
  }

  const email = `student_${Date.now()}_${crypto.randomUUID().slice(0, 8)}@cbt.local`;
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { is_student: true, ...metadata },
  });
  if (error) return { error };
  return { authId: data.user.id, email, password, created: true };
}

function sessionResponse(examSession, studentSession, credentials, extra = {}) {
  return NextResponse.json({
    sessionId: studentSession.id,
    examSessionId: examSession.id,
    examTitle: examSession.title,
    googleFormUrl: examSession.google_form_url,
    securityPolicy: publicSecurityPolicy(examSession.security_policy),
    status: studentSession.status,
    authCredentials: {
      email: credentials.email,
      password: credentials.password,
    },
    ...extra,
  });
}

/**
 * Lanjutkan sesi siswa yang sudah ada (HP mati, refresh, atau pindah perangkat).
 * Status & jumlah pelanggaran tetap, sehingga siswa terkunci tidak bisa "reset" dengan masuk ulang.
 */
async function resumeSession(supabase, { examSession, existing, deviceId, deviceType, userAgent, studentName, studentClass }) {
  if (existing.status === 'completed') {
    return NextResponse.json(
      { error: 'Anda sudah menyelesaikan ujian ini.' },
      { status: 409 }
    );
  }

  const credentials = await issueStudentCredentials(supabase, existing.student_auth_id, {
    student_name: studentName,
    student_class: studentClass,
  });
  if (credentials.error) {
    console.error('Resume auth error:', credentials.error);
    return NextResponse.json({ error: 'Gagal melanjutkan sesi siswa.' }, { status: 500 });
  }

  const previousInfo = existing.device_info || {};
  const deviceChanged = Boolean(deviceId && previousInfo.device_id && previousInfo.device_id !== deviceId);

  const { data: updated, error: updateError } = await supabase
    .from('student_sessions')
    .update({
      student_auth_id: credentials.authId,
      device_type: deviceType,
      device_info: {
        ...previousInfo,
        device_id: deviceId || previousInfo.device_id || null,
        user_agent: userAgent,
        resume_count: (parseInt(previousInfo.resume_count, 10) || 0) + 1,
        last_resumed_at: new Date().toISOString(),
      },
      last_seen_at: new Date().toISOString(),
    })
    .eq('id', existing.id)
    .select('id, status')
    .single();

  if (updateError) {
    console.error('Resume session error:', updateError);
    return NextResponse.json({ error: 'Gagal melanjutkan sesi siswa.' }, { status: 500 });
  }

  let status = updated.status;
  if (deviceChanged) {
    const result = await recordViolation(supabase, {
      studentSessionId: existing.id,
      examSessionId: examSession.id,
      type: 'other',
      description: 'Masuk ulang dari perangkat lain (perangkat sebelumnya diputus)',
      deviceType,
    });
    if (result.locked) status = 'locked';
  }

  return sessionResponse(examSession, { ...updated, status }, credentials, {
    resumed: true,
    deviceChanged,
    studentName: existing.student_name || studentName,
    studentClass: existing.student_class || studentClass,
    studentNis: existing.student_nis || '',
  });
}

export async function POST(request) {
  try {
    const body = await request.json();
    const examCode = String(body.examCode || '').trim();
    let studentName = String(body.studentName || body.name || '').trim();
    let studentClass = String(body.studentClass || body.kelas || '').trim();
    let studentNis = String(body.studentNis || body.nis || body.nomorUjian || body.examNumber || '').trim();
    const deviceId = String(body.deviceId || '').trim().slice(0, 64);
    const studentId = typeof body.studentId === 'string' ? body.studentId : null;

    if (!examCode || !studentName || !studentClass) {
      return NextResponse.json(
        { error: 'Kode ujian, nama, dan kelas wajib diisi.' },
        { status: 400 }
      );
    }

    if (studentName.length > 100 || studentClass.length > 50 || studentNis.length > 30 || examCode.length > 12) {
      return NextResponse.json(
        { error: 'Data yang dimasukkan terlalu panjang.' },
        { status: 400 }
      );
    }

    const userAgent = request.headers.get('user-agent') || '';
    const deviceType = detectDeviceType(body, userAgent);
    // Aplikasi Android resmi mengirim header X-CBT-Client: android/<versi>
    const clientHeader = request.headers.get('x-cbt-client') || '';
    const isAndroidApp = deviceType === 'android' && clientHeader.startsWith('android/');

    // Anti-bot/spam untuk akses web (setiap masuk membuat akun auth). Aplikasi Android dilewati.
    const turnstileSecret = process.env.TURNSTILE_SECRET_KEY || '';
    if (turnstileSecret && !turnstileSecret.startsWith('your_') && !isAndroidApp) {
      const remoteIp = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
      if (!(await verifyTurnstile(body.turnstileToken, remoteIp))) {
        return NextResponse.json(
          { error: 'Verifikasi keamanan gagal. Muat ulang halaman lalu coba lagi.', turnstileFailed: true },
          { status: 403 }
        );
      }
    }

    const supabase = createAdminClient();

    // 1. Cari sesi ujian
    const { data: examSession, error: examError } = await supabase
      .from('exam_sessions')
      .select('id, school_id, title, status, google_form_url, security_policy, start_time, class_ids')
      .eq('exam_code', examCode.toUpperCase())
      .single();

    if (examError || !examSession) {
      return NextResponse.json(
        { error: 'Kode ujian tidak ditemukan.' },
        { status: 404 }
      );
    }

    if (examSession.status !== 'active') {
      return NextResponse.json(
        { error: 'Ujian tidak sedang berlangsung.' },
        { status: 403 }
      );
    }

    const policy = examSession.security_policy || {};
    const schoolId = examSession.school_id || DEFAULT_SCHOOL_ID;
    const { data: school } = await supabase
      .from('schools')
      .select('settings')
      .eq('id', schoolId)
      .maybeSingle();
    const schoolSettings = school?.settings || {};

    // Versi minimum aplikasi Android (FR-20). Aplikasi lama tanpa header dianggap versi 0.0.0.
    const minAndroidVersion = String(schoolSettings.min_android_version || '').trim();
    if (minAndroidVersion && body.deviceType === 'android') {
      const appVersion = isAndroidApp ? clientHeader.slice('android/'.length) : '0.0.0';
      if (compareVersions(appVersion, minAndroidVersion) < 0) {
        return NextResponse.json(
          {
            error: `Versi aplikasi Anda (${appVersion}) sudah tidak didukung. Perbarui ke versi ${minAndroidVersion} atau lebih baru.`,
            updateRequired: true,
            androidAppUrl: schoolSettings.android_app_url || null,
          },
          { status: 426 }
        );
      }
    }

    // Kebijakan wajib aplikasi Android. Catatan: header bisa dipalsukan; verifikasi kuat butuh Play Integrity.
    if (policy.require_android && !isAndroidApp) {
      return NextResponse.json(
        {
          error: 'Ujian ini wajib dikerjakan melalui aplikasi Android CBT E School.',
          requireAndroid: true,
          androidAppUrl: schoolSettings.android_app_url || null,
        },
        { status: 403 }
      );
    }

    // 2. Cocokkan dengan data Manajemen Kelas untuk identitas yang stabil
    const rosterStudent = await findRosterStudent(supabase, { schoolId, studentId, studentName, studentClass });

    // Kebijakan daftar hadir ketat: hanya siswa terdaftar (dan di kelas peserta, bila ditentukan)
    if (policy.strict_roster) {
      const allowedClassIds = Array.isArray(examSession.class_ids) ? examSession.class_ids : [];
      if (!rosterStudent) {
        return NextResponse.json(
          { error: 'Nama Anda tidak ditemukan di daftar siswa. Pilih nama dari daftar kelas atau hubungi guru pengawas.' },
          { status: 403 }
        );
      }
      if (allowedClassIds.length > 0 && !allowedClassIds.includes(rosterStudent.class_id)) {
        return NextResponse.json(
          { error: 'Anda tidak terdaftar sebagai peserta ujian ini. Hubungi guru pengawas.' },
          { status: 403 }
        );
      }
    }

    if (rosterStudent) {
      // Gunakan data resmi agar nama di dashboard & laporan konsisten
      studentName = rosterStudent.full_name;
      studentClass = rosterStudent.classes?.name || studentClass;
      studentNis = studentNis || rosterStudent.nis || '';
    }

    // Jika Nomor Ujian belum diisi, otomatis buatkan Nomor Ujian resmi standar nasional
    if (!studentNis) {
      studentNis = generateNomorUjian({ studentName, className: studentClass });
    }

    const identityKey = rosterStudent
      ? `s:${rosterStudent.id}`
      : `n:${normalizeName(studentName)}|${normalizeClass(studentClass)}`;

    // 3. Satu sesi per siswa per ujian: lanjutkan sesi yang sudah ada
    const sessionColumns = 'id, status, student_auth_id, device_info, student_name, student_class, student_nis';
    let { data: existing } = await supabase
      .from('student_sessions')
      .select(sessionColumns)
      .eq('exam_session_id', examSession.id)
      .eq('identity_key', identityKey)
      .maybeSingle();

    // Sesi yang tertaut ke siswa master yang sama tetap dianggap satu identitas
    if (!existing && rosterStudent) {
      const { data: byStudent } = await supabase
        .from('student_sessions')
        .select(sessionColumns)
        .eq('exam_session_id', examSession.id)
        .eq('student_id', rosterStudent.id)
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();
      existing = byStudent;
    }

    const resumeArgs = { examSession, deviceId, deviceType, userAgent, studentName, studentClass };
    if (existing) {
      return await resumeSession(supabase, { ...resumeArgs, existing });
    }

    // 4. Kebijakan terlambat masuk (FR-11) — hanya untuk siswa yang belum pernah masuk
    if (!policy.late_entry_allowed && examSession.start_time) {
      const graceMinutes = Number.isFinite(Number(policy.late_entry_grace_minutes))
        ? Number(policy.late_entry_grace_minutes)
        : DEFAULT_LATE_ENTRY_GRACE_MINUTES;
      const deadline = new Date(examSession.start_time).getTime() + graceMinutes * 60 * 1000;
      if (Date.now() > deadline) {
        return NextResponse.json(
          { error: `Batas waktu masuk ujian sudah lewat (${graceMinutes} menit setelah ujian dimulai). Hubungi guru pengawas.` },
          { status: 403 }
        );
      }
    }

    // 5. Buat akun auth siswa & sesi baru
    const credentials = await issueStudentCredentials(supabase, null, {
      student_name: studentName,
      student_class: studentClass,
    });
    if (credentials.error) {
      console.error('Auth error:', credentials.error);
      return NextResponse.json(
        { error: 'Gagal membuat sesi siswa.' },
        { status: 500 }
      );
    }

    const { data: studentSession, error: sessionError } = await supabase
      .from('student_sessions')
      .insert({
        exam_session_id: examSession.id,
        student_auth_id: credentials.authId,
        student_name: studentName,
        student_class: studentClass,
        student_nis: studentNis,
        identity_key: identityKey,
        student_id: rosterStudent?.id || null,
        device_type: deviceType,
        device_info: { user_agent: userAgent, device_id: deviceId || null },
        status: 'active',
      })
      .select('id, status')
      .single();

    if (sessionError) {
      // Hapus akun auth siswa yang tidak jadi dipakai agar tidak menumpuk
      await supabase.auth.admin.deleteUser(credentials.authId);

      // Bentrok identitas (misal tombol masuk ditekan dua kali) → lanjutkan sesi yang baru saja dibuat
      if (sessionError.code === '23505') {
        const { data: raced } = await supabase
          .from('student_sessions')
          .select(sessionColumns)
          .eq('exam_session_id', examSession.id)
          .eq('identity_key', identityKey)
          .maybeSingle();
        if (raced) {
          return await resumeSession(supabase, { ...resumeArgs, existing: raced });
        }
      }

      console.error('Session error:', sessionError);
      return NextResponse.json(
        { error: 'Gagal membuat sesi ujian.' },
        { status: 500 }
      );
    }

    // 6. Tambahkan siswa baru ke data master agar tampil di Manajemen Kelas.
    // Data siswa yang sudah ada TIDAK diubah: isian siswa tidak boleh memindahkan kelas siswa lain.
    if (!rosterStudent) {
      try {
        const { data: matchedClass } = await supabase
          .from('classes')
          .select('id')
          .eq('school_id', schoolId)
          .ilike('name', escapeLike(studentClass))
          .limit(1)
          .maybeSingle();

        const { data: inserted } = await supabase
          .from('students')
          .insert({
            school_id: schoolId,
            class_id: matchedClass?.id || null,
            nis: studentNis,
            full_name: studentName,
            is_active: true,
          })
          .select('id')
          .single();

        if (inserted) {
          // Masuk berikutnya akan cocok dengan data master ini (kunci s:<id>), jadi samakan kuncinya
          await supabase
            .from('student_sessions')
            .update({ student_id: inserted.id, identity_key: `s:${inserted.id}` })
            .eq('id', studentSession.id);
        }
      } catch (syncErr) {
        console.warn('Sync student master warning:', syncErr);
      }
    }

    return sessionResponse(examSession, studentSession, credentials, {
      resumed: false,
      studentName,
      studentClass,
      studentNis,
    });
  } catch (err) {
    console.error('Masuk ujian error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan server.' },
      { status: 500 }
    );
  }
}
