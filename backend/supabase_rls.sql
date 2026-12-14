-- Run this in Supabase SQL Editor to lock down all tables & storage.
-- Because the Python backend uses SUPABASE_SERVICE_ROLE_KEY after verifying
-- Firebase ID tokens, client-side anon/authenticated roles need ZERO direct access.

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mood_logs ENABLE ROW LEVEL SECURITY;

-- Remove any existing permissive policies if present
DROP POLICY IF EXISTS "Allow all" ON public.users;
DROP POLICY IF EXISTS "Allow all" ON public.exams;
DROP POLICY IF EXISTS "Allow all" ON public.daily_schedules;
DROP POLICY IF EXISTS "Allow all" ON public.mood_logs;

-- Revoke direct table privileges from anon and authenticated roles
REVOKE ALL ON public.users FROM anon, authenticated;
REVOKE ALL ON public.exams FROM anon, authenticated;
REVOKE ALL ON public.daily_schedules FROM anon, authenticated;
REVOKE ALL ON public.mood_logs FROM anon, authenticated;

-- Lock down profile_images bucket uploads to service_role only (public read optional for avatars)
DROP POLICY IF EXISTS "Public Upload" ON storage.objects;
DROP POLICY IF EXISTS "Public Update" ON storage.objects;
DROP POLICY IF EXISTS "Public Delete" ON storage.objects;
