-- =============================================
-- Fix: Infinite recursion in profiles RLS policy
-- The original policy queried profiles to check school_id,
-- but that triggers the same policy, causing recursion.
-- Solution: Use a security definer function in public schema.
-- =============================================

-- Drop the recursive policies
DROP POLICY IF EXISTS "profiles_select_own_school" ON profiles;
DROP POLICY IF EXISTS "profiles_update_own" ON profiles;

-- Drop recursive policies on other tables that reference profiles
DROP POLICY IF EXISTS "schools_select_own" ON schools;
DROP POLICY IF EXISTS "classes_select" ON classes;
DROP POLICY IF EXISTS "classes_insert" ON classes;
DROP POLICY IF EXISTS "classes_update" ON classes;
DROP POLICY IF EXISTS "classes_delete" ON classes;
DROP POLICY IF EXISTS "students_select" ON students;
DROP POLICY IF EXISTS "students_insert" ON students;
DROP POLICY IF EXISTS "students_update" ON students;
DROP POLICY IF EXISTS "exam_sessions_select" ON exam_sessions;

-- Create a security definer function in public schema that bypasses RLS
CREATE OR REPLACE FUNCTION public.get_my_school_id()
RETURNS UUID
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT school_id FROM profiles WHERE id = auth.uid()
$$;

-- Recreate profiles policies without recursion
-- Users can see their own profile
CREATE POLICY "profiles_select_own" ON profiles
  FOR SELECT USING (id = auth.uid());

-- Users can see profiles in the same school (using the function)
CREATE POLICY "profiles_select_same_school" ON profiles
  FOR SELECT USING (school_id = public.get_my_school_id());

-- Users can update their own profile
CREATE POLICY "profiles_update_own" ON profiles
  FOR UPDATE USING (id = auth.uid());

-- Recreate schools policy
CREATE POLICY "schools_select_own" ON schools
  FOR SELECT USING (id = public.get_my_school_id());

-- Recreate classes policies
CREATE POLICY "classes_select" ON classes
  FOR SELECT USING (school_id = public.get_my_school_id());

CREATE POLICY "classes_insert" ON classes
  FOR INSERT WITH CHECK (school_id = public.get_my_school_id());

CREATE POLICY "classes_update" ON classes
  FOR UPDATE USING (school_id = public.get_my_school_id());

CREATE POLICY "classes_delete" ON classes
  FOR DELETE USING (school_id = public.get_my_school_id());

-- Recreate students policies
CREATE POLICY "students_select" ON students
  FOR SELECT USING (school_id = public.get_my_school_id());

CREATE POLICY "students_insert" ON students
  FOR INSERT WITH CHECK (school_id = public.get_my_school_id());

CREATE POLICY "students_update" ON students
  FOR UPDATE USING (school_id = public.get_my_school_id());

-- Recreate exam_sessions select policy
CREATE POLICY "exam_sessions_select" ON exam_sessions
  FOR SELECT USING (
    teacher_id = auth.uid() OR
    school_id = public.get_my_school_id()
  );
