-- ADMIN-PROFESSIONAL-SLICE-2 / security_events admin audit.
-- UNAPPLIED. Not a supabase/migrations entry. Do not wire into build, install,
-- deploy, or hosted apply from this slice. No hosted database was queried.
--
-- Purpose: persist data-minimal admin role/status changes into the existing
-- public.security_events contract, in the same database transaction as the
-- profiles UPDATE. This is not a second audit table.
--
-- Actor: (SELECT auth.uid()). A role or status change without that authority
-- proof is refused and rolls the profile UPDATE back. No row is written with
-- a missing or invented actor_id.
--
-- Install (later dedicated assignment only): apply this file once.
-- Rollback: scripts/db/admin-security-events-audit-1/20-rollback-unapplied.sql
-- Existing security_events rows stay after rollback.
--
-- Not claimed:
--   * atomicity with Auth sessions, login, or other systems
--   * complete security-event ingestion
--   * installation on any hosted project
--
-- Forbidden in rows: email, display name, tokens, secrets, raw request bodies.
-- Console lines [admin-rollen] / [admin-konten] stay until a later install.

BEGIN;

CREATE OR REPLACE FUNCTION public.admin_konten_aenderung_auditieren_v1()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $admin_audit$
DECLARE
  handelnder uuid := (SELECT auth.uid());
  rolle_geaendert boolean := new.role IS DISTINCT FROM old.role;
  status_geaendert boolean := new.status IS DISTINCT FROM old.status;
BEGIN
  IF tg_op <> 'UPDATE' THEN
    RETURN new;
  END IF;

  IF NOT rolle_geaendert AND NOT status_geaendert THEN
    RETURN new;
  END IF;

  IF handelnder IS NULL THEN
    RAISE EXCEPTION 'admin_audit_actor_missing'
      USING ERRCODE = '28000';
  END IF;

  IF rolle_geaendert THEN
    INSERT INTO public.security_events (type, user_id, extra)
    VALUES (
      'admin_profile_role_changed',
      new.user_id,
      jsonb_build_object(
        'actor_id', handelnder,
        'from', old.role,
        'to', new.role
      )
    );
  END IF;

  IF status_geaendert THEN
    INSERT INTO public.security_events (type, user_id, extra)
    VALUES (
      'admin_profile_status_changed',
      new.user_id,
      jsonb_build_object(
        'actor_id', handelnder,
        'from', old.status,
        'to', new.status
      )
    );
  END IF;

  RETURN new;
END
$admin_audit$;

REVOKE ALL ON FUNCTION public.admin_konten_aenderung_auditieren_v1() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS profiles_admin_konten_audit_v1 ON public.profiles;
CREATE TRIGGER profiles_admin_konten_audit_v1
  AFTER UPDATE OF role, status ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.admin_konten_aenderung_auditieren_v1();

COMMIT;
