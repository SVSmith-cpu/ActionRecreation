/*
# Step 1: profiles table + helper functions

Creates the profiles table with basic own-row policies first,
then creates the helper functions (is_admin, is_super_admin, set_user_role),
then upgrades the profiles SELECT policy to also allow admins.
*/

-- ===== profiles =====
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user','contractor','admin','super_admin')),
  submissions_count int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;

-- basic policies without is_admin() (function doesn't exist yet)
DROP POLICY IF EXISTS "profiles read own" ON public.profiles;
CREATE POLICY "profiles read own" ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles insert self" ON public.profiles;
CREATE POLICY "profiles insert self" ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles update own" ON public.profiles;
CREATE POLICY "profiles update own" ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- ===== helper functions (need profiles table to exist) =====
CREATE OR REPLACE FUNCTION public.current_role_of() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce((SELECT role FROM public.profiles WHERE id = auth.uid()) = 'super_admin', false);
$$;

CREATE OR REPLACE FUNCTION public.is_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce((SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('admin','super_admin'), false);
$$;

CREATE OR REPLACE FUNCTION public.set_user_role(target uuid, new_role text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF coalesce((SELECT role FROM public.profiles WHERE id = auth.uid()), '') <> 'super_admin' THEN
    RAISE EXCEPTION 'Только супер администратор может изменять тип учётной записи';
  END IF;
  IF new_role NOT IN ('user','contractor','admin','super_admin') THEN
    RAISE EXCEPTION 'Недопустимый тип учётной записи';
  END IF;
  UPDATE public.profiles SET role = new_role WHERE id = target;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.set_user_role(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_user_role(uuid, text) TO authenticated;

-- upgrade profiles SELECT policy to allow admins to read all rows
DROP POLICY IF EXISTS "profiles read own" ON public.profiles;
CREATE POLICY "profiles read own" ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = id OR public.is_admin());
