-- ADMIN-PROFESSIONAL-SLICE-2 / security_events admin audit rollback.
-- UNAPPLIED. Not a supabase/migrations entry. Do not wire into build, install,
-- deploy, or hosted apply from this slice. No hosted database was queried.
--
-- Removes only the trigger and function installed by
-- 10-prepare-unapplied.sql. Existing public.security_events rows stay.
-- Does not change table grants, RLS, Auth, or other audit writers.

BEGIN;

DROP TRIGGER IF EXISTS profiles_admin_konten_audit_v1 ON public.profiles;
DROP FUNCTION IF EXISTS public.admin_konten_aenderung_auditieren_v1();

COMMIT;
