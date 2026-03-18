-- ============================================================
-- NFX Code Portal – Supabase Schema & RLS Policies
-- Run this in Supabase SQL Editor (Dashboard > SQL Editor)
-- ============================================================

-- --------------------------------------------------------
-- 1. PROFILES TABLE
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id          uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name   text,
  netflix_email text UNIQUE NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.profiles IS 'Extended user profile data';
COMMENT ON COLUMN public.profiles.netflix_email IS 'Netflix account email used to look up OTP emails';

-- --------------------------------------------------------
-- 2. OTP_REQUESTS TABLE
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.otp_requests (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status         text NOT NULL DEFAULT 'pending'
                   CHECK (status IN ('pending', 'success', 'failed')),
  otp_code_masked text,
  requested_at   timestamptz NOT NULL DEFAULT now(),
  resolved_at    timestamptz,
  error_message  text
);

COMMENT ON TABLE public.otp_requests IS 'Audit log of OTP retrieval attempts';
COMMENT ON COLUMN public.otp_requests.otp_code_masked IS 'Partially masked OTP, e.g. **21 for audit only';

-- --------------------------------------------------------
-- 3. UPDATED_AT TRIGGER FOR PROFILES
-- --------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_updated_at ON public.profiles;
CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- --------------------------------------------------------
-- 4. ENABLE ROW LEVEL SECURITY
-- --------------------------------------------------------
ALTER TABLE public.profiles    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.otp_requests ENABLE ROW LEVEL SECURITY;

-- --------------------------------------------------------
-- 5. RLS POLICIES – PROFILES
-- --------------------------------------------------------

-- Users can view only their own profile
CREATE POLICY "profiles_select_own"
  ON public.profiles
  FOR SELECT
  USING (auth.uid() = id);

-- Users can insert their own profile (e.g. first-time upsert)
CREATE POLICY "profiles_insert_own"
  ON public.profiles
  FOR INSERT
  WITH CHECK (auth.uid() = id);

-- Users can update only their own profile
CREATE POLICY "profiles_update_own"
  ON public.profiles
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- --------------------------------------------------------
-- 6. RLS POLICIES – OTP_REQUESTS
-- --------------------------------------------------------

-- Users can view only their own OTP requests
CREATE POLICY "otp_requests_select_own"
  ON public.otp_requests
  FOR SELECT
  USING (auth.uid() = user_id);

-- Users can insert OTP requests for themselves only
CREATE POLICY "otp_requests_insert_own"
  ON public.otp_requests
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- --------------------------------------------------------
-- 7. AUTO-CREATE PROFILE ON SIGN-UP (optional trigger)
-- --------------------------------------------------------
-- NOTE: This trigger creates an empty profile row when a new user
-- signs up. netflix_email defaults to email if you want auto-fill,
-- but it's better to leave it empty and require the user to set it.
--
-- Uncomment if you want auto-profile creation:
--
-- CREATE OR REPLACE FUNCTION public.handle_new_user()
-- RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
-- BEGIN
--   INSERT INTO public.profiles (id, full_name, netflix_email)
--   VALUES (
--     NEW.id,
--     NEW.raw_user_meta_data->>'full_name',
--     ''  -- user must set netflix_email themselves
--   )
--   ON CONFLICT (id) DO NOTHING;
--   RETURN NEW;
-- END;
-- $$;
--
-- DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
-- CREATE TRIGGER on_auth_user_created
--   AFTER INSERT ON auth.users
--   FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
