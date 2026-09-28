-- =============================================
-- CBT E School - Database Schema
-- Fase 0 + Fase 1 (MVP)
-- =============================================

-- 1. Tabel Sekolah (untuk multi-tenant masa depan)
CREATE TABLE schools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  code TEXT UNIQUE NOT NULL,
  settings JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Tabel Profiles (guru & admin, terhubung ke auth.users)
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'guru')),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Tabel Kelas
CREATE TABLE classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  grade TEXT,
  academic_year TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Tabel Daftar Siswa (opsional, untuk validasi nama)
CREATE TABLE students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
  class_id UUID REFERENCES classes(id) ON DELETE SET NULL,
  nis TEXT,
  full_name TEXT NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 5. Tabel Sesi Ujian
CREATE TABLE exam_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
  teacher_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  google_form_url TEXT NOT NULL,
  exam_code TEXT UNIQUE NOT NULL,
  class_ids UUID[] DEFAULT '{}',
  start_time TIMESTAMPTZ,
  duration_minutes INTEGER NOT NULL DEFAULT 60,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'active', 'paused', 'ended')),
  security_policy JSONB DEFAULT '{
    "max_violations": 5,
    "allow_copy_paste": false,
    "auto_lock_on_limit": true,
    "late_entry_allowed": false
  }',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 6. Tabel Sesi Siswa (per siswa per ujian)
CREATE TABLE student_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_session_id UUID REFERENCES exam_sessions(id) ON DELETE CASCADE,
  student_auth_id UUID,
  student_name TEXT NOT NULL,
  student_class TEXT NOT NULL,
  student_nis TEXT,
  device_type TEXT CHECK (device_type IN ('android', 'web', 'ios')),
  device_info JSONB DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'joined'
    CHECK (status IN ('joined', 'active', 'locked', 'completed', 'disconnected')),
  violation_count INTEGER DEFAULT 0,
  joined_at TIMESTAMPTZ DEFAULT now(),
  completed_at TIMESTAMPTZ,
  last_seen_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(exam_session_id, student_auth_id)
);

-- 7. Tabel Pelanggaran
CREATE TABLE violations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_session_id UUID REFERENCES student_sessions(id) ON DELETE CASCADE,
  exam_session_id UUID REFERENCES exam_sessions(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN (
    'tab_switch', 'app_switch', 'exit_fullscreen',
    'split_screen', 'copy_paste', 'text_search',
    'screen_capture', 'window_resize', 'other'
  )),
  description TEXT,
  device_type TEXT,
  timestamp TIMESTAMPTZ DEFAULT now(),
  synced BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 8. Tabel Token
CREATE TABLE tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_session_id UUID REFERENCES exam_sessions(id) ON DELETE CASCADE,
  teacher_id UUID REFERENCES profiles(id),
  student_session_id UUID REFERENCES student_sessions(id),
  code TEXT UNIQUE NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('unlock', 'exit', 'copy_paste_allow')),
  is_used BOOLEAN DEFAULT false,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 9. Tabel Log Reset
CREATE TABLE reset_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_session_id UUID REFERENCES student_sessions(id) ON DELETE CASCADE,
  exam_session_id UUID REFERENCES exam_sessions(id) ON DELETE CASCADE,
  teacher_id UUID REFERENCES profiles(id),
  reason TEXT,
  previous_status TEXT,
  previous_violation_count INTEGER,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- =============================================
-- INDEXES
-- =============================================
CREATE INDEX idx_profiles_school ON profiles(school_id);
CREATE INDEX idx_profiles_role ON profiles(role);
CREATE INDEX idx_classes_school ON classes(school_id);
CREATE INDEX idx_students_school ON students(school_id);
CREATE INDEX idx_students_class ON students(class_id);
CREATE INDEX idx_exam_sessions_code ON exam_sessions(exam_code);
CREATE INDEX idx_exam_sessions_teacher ON exam_sessions(teacher_id);
CREATE INDEX idx_exam_sessions_status ON exam_sessions(status);
CREATE INDEX idx_exam_sessions_school ON exam_sessions(school_id);
CREATE INDEX idx_student_sessions_exam ON student_sessions(exam_session_id);
CREATE INDEX idx_student_sessions_auth ON student_sessions(student_auth_id);
CREATE INDEX idx_student_sessions_status ON student_sessions(status);
CREATE INDEX idx_violations_student ON violations(student_session_id);
CREATE INDEX idx_violations_exam ON violations(exam_session_id);
CREATE INDEX idx_violations_timestamp ON violations(timestamp);
CREATE INDEX idx_tokens_code ON tokens(code);
CREATE INDEX idx_tokens_exam ON tokens(exam_session_id);
CREATE INDEX idx_reset_logs_student ON reset_logs(student_session_id);
CREATE INDEX idx_reset_logs_exam ON reset_logs(exam_session_id);

-- =============================================
-- ROW LEVEL SECURITY (RLS)
-- =============================================
ALTER TABLE schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE violations ENABLE ROW LEVEL SECURITY;
ALTER TABLE tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE reset_logs ENABLE ROW LEVEL SECURITY;

-- Schools: guru/admin lihat sekolahnya sendiri
CREATE POLICY "schools_select_own" ON schools
  FOR SELECT USING (
    id = (SELECT school_id FROM profiles WHERE id = auth.uid())
  );

-- Profiles: guru/admin lihat profil di sekolah yang sama
CREATE POLICY "profiles_select_own_school" ON profiles
  FOR SELECT USING (
    school_id = (SELECT school_id FROM profiles WHERE id = auth.uid())
  );

CREATE POLICY "profiles_update_own" ON profiles
  FOR UPDATE USING (id = auth.uid());

-- Classes: semua di sekolah yang sama bisa lihat
CREATE POLICY "classes_select" ON classes
  FOR SELECT USING (
    school_id = (SELECT school_id FROM profiles WHERE id = auth.uid())
  );

CREATE POLICY "classes_insert" ON classes
  FOR INSERT WITH CHECK (
    school_id = (SELECT school_id FROM profiles WHERE id = auth.uid())
  );

CREATE POLICY "classes_update" ON classes
  FOR UPDATE USING (
    school_id = (SELECT school_id FROM profiles WHERE id = auth.uid())
  );

CREATE POLICY "classes_delete" ON classes
  FOR DELETE USING (
    school_id = (SELECT school_id FROM profiles WHERE id = auth.uid())
  );

-- Students: semua di sekolah yang sama bisa lihat
CREATE POLICY "students_select" ON students
  FOR SELECT USING (
    school_id = (SELECT school_id FROM profiles WHERE id = auth.uid())
  );

CREATE POLICY "students_insert" ON students
  FOR INSERT WITH CHECK (
    school_id = (SELECT school_id FROM profiles WHERE id = auth.uid())
  );

CREATE POLICY "students_update" ON students
  FOR UPDATE USING (
    school_id = (SELECT school_id FROM profiles WHERE id = auth.uid())
  );

-- Exam Sessions: guru lihat miliknya, admin lihat semua di sekolah
CREATE POLICY "exam_sessions_select" ON exam_sessions
  FOR SELECT USING (
    teacher_id = auth.uid() OR
    school_id = (SELECT school_id FROM profiles WHERE id = auth.uid())
  );

CREATE POLICY "exam_sessions_insert" ON exam_sessions
  FOR INSERT WITH CHECK (teacher_id = auth.uid());

CREATE POLICY "exam_sessions_update" ON exam_sessions
  FOR UPDATE USING (teacher_id = auth.uid());

CREATE POLICY "exam_sessions_delete" ON exam_sessions
  FOR DELETE USING (teacher_id = auth.uid());

-- Student Sessions: siswa lihat milik sendiri, guru lihat ujian miliknya
CREATE POLICY "student_sessions_select_student" ON student_sessions
  FOR SELECT USING (student_auth_id = auth.uid());

CREATE POLICY "student_sessions_select_teacher" ON student_sessions
  FOR SELECT USING (
    exam_session_id IN (
      SELECT id FROM exam_sessions WHERE teacher_id = auth.uid()
    )
  );

CREATE POLICY "student_sessions_insert" ON student_sessions
  FOR INSERT WITH CHECK (student_auth_id = auth.uid());

CREATE POLICY "student_sessions_update_student" ON student_sessions
  FOR UPDATE USING (student_auth_id = auth.uid());

CREATE POLICY "student_sessions_update_teacher" ON student_sessions
  FOR UPDATE USING (
    exam_session_id IN (
      SELECT id FROM exam_sessions WHERE teacher_id = auth.uid()
    )
  );

-- Violations: siswa hanya insert untuk sesi sendiri
CREATE POLICY "violations_insert_student" ON violations
  FOR INSERT WITH CHECK (
    student_session_id IN (
      SELECT id FROM student_sessions WHERE student_auth_id = auth.uid()
    )
  );

CREATE POLICY "violations_select_teacher" ON violations
  FOR SELECT USING (
    exam_session_id IN (
      SELECT id FROM exam_sessions WHERE teacher_id = auth.uid()
    )
  );

CREATE POLICY "violations_select_student" ON violations
  FOR SELECT USING (
    student_session_id IN (
      SELECT id FROM student_sessions WHERE student_auth_id = auth.uid()
    )
  );

-- Tokens: hanya guru yang bisa buat dan lihat
CREATE POLICY "tokens_select_teacher" ON tokens
  FOR SELECT USING (teacher_id = auth.uid());

CREATE POLICY "tokens_insert_teacher" ON tokens
  FOR INSERT WITH CHECK (teacher_id = auth.uid());

CREATE POLICY "tokens_update_teacher" ON tokens
  FOR UPDATE USING (teacher_id = auth.uid());

-- Reset Logs: hanya guru yang bisa buat dan lihat
CREATE POLICY "reset_logs_select_teacher" ON reset_logs
  FOR SELECT USING (teacher_id = auth.uid());

CREATE POLICY "reset_logs_insert_teacher" ON reset_logs
  FOR INSERT WITH CHECK (teacher_id = auth.uid());

-- =============================================
-- FUNCTIONS & TRIGGERS
-- =============================================

-- Function untuk generate kode ujian unik (6 karakter)
CREATE OR REPLACE FUNCTION generate_exam_code()
RETURNS TEXT AS $$
DECLARE
  new_code TEXT;
  code_exists BOOLEAN;
BEGIN
  LOOP
    new_code := upper(substr(md5(random()::text), 1, 6));
    SELECT EXISTS(SELECT 1 FROM exam_sessions WHERE exam_code = new_code) INTO code_exists;
    EXIT WHEN NOT code_exists;
  END LOOP;
  RETURN new_code;
END;
$$ LANGUAGE plpgsql;

-- Function untuk generate token unik (8 karakter)
CREATE OR REPLACE FUNCTION generate_token_code()
RETURNS TEXT AS $$
DECLARE
  new_code TEXT;
  code_exists BOOLEAN;
BEGIN
  LOOP
    new_code := upper(substr(md5(random()::text), 1, 8));
    SELECT EXISTS(SELECT 1 FROM tokens WHERE code = new_code) INTO code_exists;
    EXIT WHEN NOT code_exists;
  END LOOP;
  RETURN new_code;
END;
$$ LANGUAGE plpgsql;

-- Trigger untuk auto-increment violation_count
CREATE OR REPLACE FUNCTION increment_violation_count()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE student_sessions
  SET violation_count = violation_count + 1
  WHERE id = NEW.student_session_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_increment_violations
  AFTER INSERT ON violations
  FOR EACH ROW
  EXECUTE FUNCTION increment_violation_count();

-- Function untuk updated_at otomatis
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_schools_updated
  BEFORE UPDATE ON schools FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trigger_profiles_updated
  BEFORE UPDATE ON profiles FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trigger_exam_sessions_updated
  BEFORE UPDATE ON exam_sessions FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- =============================================
-- ENABLE REALTIME for dashboard tables
-- =============================================
ALTER PUBLICATION supabase_realtime ADD TABLE student_sessions;
ALTER PUBLICATION supabase_realtime ADD TABLE violations;
ALTER PUBLICATION supabase_realtime ADD TABLE tokens;
