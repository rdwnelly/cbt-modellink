-- =============================================
-- CBT E School - Seed Data untuk Development
-- =============================================

-- Sekolah demo
INSERT INTO schools (id, name, code) VALUES
  ('a0000000-0000-0000-0000-000000000001', 'SMA Negeri 1 Demo', 'SMA01');

-- Kelas demo
INSERT INTO classes (id, school_id, name, grade, academic_year) VALUES
  ('b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'XII IPA 1', '12', '2026/2027'),
  ('b0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'XII IPA 2', '12', '2026/2027'),
  ('b0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'XII IPS 1', '12', '2026/2027');

-- Siswa demo (opsional, untuk validasi nama)
INSERT INTO students (school_id, class_id, nis, full_name) VALUES
  ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', '001', 'Budi Santoso'),
  ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', '002', 'Siti Aminah'),
  ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', '003', 'Ahmad Fauzi'),
  ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002', '004', 'Dewi Lestari'),
  ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002', '005', 'Eko Prasetyo'),
  ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000003', '006', 'Fitriani Wulandari'),
  ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000003', '007', 'Galih Pratama');

-- NOTE: Untuk akun guru/admin, buat melalui Supabase Auth:
-- 1. Buat user di Supabase Dashboard > Authentication > Users
-- 2. Kemudian insert ke tabel profiles:
--
-- INSERT INTO profiles (id, school_id, full_name, email, role) VALUES
--   ('<supabase_auth_user_id>', 'a0000000-0000-0000-0000-000000000001', 'Admin Demo', 'admin@demo.sch.id', 'admin');
--
-- INSERT INTO profiles (id, school_id, full_name, email, role) VALUES
--   ('<supabase_auth_user_id>', 'a0000000-0000-0000-0000-000000000001', 'Guru Demo', 'guru@demo.sch.id', 'guru');
