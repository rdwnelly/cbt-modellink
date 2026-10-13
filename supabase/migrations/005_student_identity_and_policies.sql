-- =============================================
-- 005: Identitas siswa per ujian (satu sesi per siswa)
-- =============================================
-- Sebelumnya setiap kali siswa masuk dibuat akun auth & sesi baru, sehingga
-- UNIQUE(exam_session_id, student_auth_id) tidak pernah bentrok. Siswa yang terkunci
-- bisa masuk ulang dengan nama yang sama dan mendapat sesi bersih (0 pelanggaran).
--
-- identity_key dihitung server (/api/auth/masuk-ujian):
--   s:<students.id>                 jika siswa cocok dengan data Manajemen Kelas
--   n:<nama lowercase>|<kelas lowercase>  jika tidak
-- NIS sengaja tidak dipakai karena bebas diketik siswa.

ALTER TABLE student_sessions
  ADD COLUMN IF NOT EXISTS identity_key TEXT,
  ADD COLUMN IF NOT EXISTS student_id UUID REFERENCES students(id) ON DELETE SET NULL;

-- Satu sesi per identitas per ujian (baris lama tanpa identity_key tidak terpengaruh)
CREATE UNIQUE INDEX IF NOT EXISTS idx_student_sessions_identity
  ON student_sessions(exam_session_id, identity_key)
  WHERE identity_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_student_sessions_student ON student_sessions(student_id);
