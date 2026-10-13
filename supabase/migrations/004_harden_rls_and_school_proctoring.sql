-- =============================================
-- 004: Pengetatan RLS & dukungan pengawasan lintas guru dalam satu sekolah
-- =============================================
-- 1. Siswa tidak lagi boleh mengubah / membuat student_sessions langsung via Supabase client.
--    Sebelumnya siswa yang login dengan kredensial dari /api/auth/masuk-ujian bisa menjalankan
--    supabase.from('student_sessions').update({ status: 'active', violation_count: 0 })
--    untuk membuka kunci dirinya sendiri. Semua perubahan status kini hanya lewat API (service role).
-- 2. Trigger penghitung pelanggaran dijadikan SECURITY DEFINER agar tidak bergantung pada policy UPDATE siswa.
-- 3. Guru/admin di sekolah yang sama dapat melihat student_sessions & violations
--    (dibutuhkan Live Dashboard + Realtime saat mengawasi sesi milik guru lain).
-- 4. Tambah policy DELETE untuk students (sebelumnya hapus siswa dari Manajemen Kelas diam-diam gagal).

-- 1. Cabut hak tulis siswa atas student_sessions
DROP POLICY IF EXISTS "student_sessions_update_student" ON student_sessions;
DROP POLICY IF EXISTS "student_sessions_insert" ON student_sessions;

-- 2. Trigger increment pelanggaran berjalan dengan hak pemilik fungsi
CREATE OR REPLACE FUNCTION increment_violation_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE student_sessions
  SET violation_count = violation_count + 1
  WHERE id = NEW.student_session_id;
  RETURN NEW;
END;
$$;

-- Helper: apakah user saat ini guru/admin aktif
CREATE OR REPLACE FUNCTION public.is_active_staff()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid()
      AND role IN ('guru', 'admin')
      AND is_active IS NOT FALSE
  )
$$;

-- 3. Pengawasan lintas guru dalam satu sekolah
DROP POLICY IF EXISTS "student_sessions_select_school_staff" ON student_sessions;
CREATE POLICY "student_sessions_select_school_staff" ON student_sessions
  FOR SELECT USING (
    public.is_active_staff() AND
    exam_session_id IN (
      SELECT id FROM exam_sessions WHERE school_id = public.get_my_school_id()
    )
  );

DROP POLICY IF EXISTS "violations_select_school_staff" ON violations;
CREATE POLICY "violations_select_school_staff" ON violations
  FOR SELECT USING (
    public.is_active_staff() AND
    exam_session_id IN (
      SELECT id FROM exam_sessions WHERE school_id = public.get_my_school_id()
    )
  );

-- 4. Hapus siswa dari Manajemen Kelas
DROP POLICY IF EXISTS "students_delete" ON students;
CREATE POLICY "students_delete" ON students
  FOR DELETE USING (school_id = public.get_my_school_id());
