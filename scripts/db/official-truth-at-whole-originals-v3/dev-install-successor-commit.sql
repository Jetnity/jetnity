-- UNAPPLIED. This file ends with COMMIT. It is not a hosted go.
-- A caller-set GUC and a caller-supplied reader SHA are not a server identity
-- and not an authorized pin. BG1 V16 does not cover the new private catalog.
-- Independent predecessor definitions are not in this package, so the gate stops.
-- No hosted execution. No privilege grant. No witness row.
BEGIN;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '15s';
SET LOCAL search_path = pg_catalog;
DO $successor$
DECLARE
  reader regprocedure := to_regprocedure('official_v3_throughput_read_private.read_at_v1(text,timestamptz)');
BEGIN
  IF current_setting('server_version_num') NOT LIKE '17%' THEN
    RAISE EXCEPTION 'SUCCESSOR_STOP pg17_required' USING ERRCODE = '55000';
  END IF;
  IF to_regclass('official_v3_at_private.whole_originals_v2') IS NOT NULL
     AND (
       SELECT pg_get_userbyid(c.relowner)
       FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'official_v3_at_private' AND c.relname = 'whole_originals_v2'
     ) IS DISTINCT FROM 'postgres' THEN
    RAISE EXCEPTION 'SUCCESSOR_STOP owner_drift' USING ERRCODE = '55000';
  END IF;
  IF reader IS NOT NULL AND EXISTS (
    SELECT 1
    FROM pg_proc p
    CROSS JOIN LATERAL aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) AS acl
    JOIN pg_auth_members am ON am.roleid = acl.grantee
    JOIN pg_roles member ON member.oid = am.member
    WHERE p.oid = reader
      AND acl.privilege_type = 'EXECUTE'
      AND member.rolname IN ('anon', 'authenticated', 'service_role')
  ) THEN
    RAISE EXCEPTION 'SUCCESSOR_STOP indirect_privilege' USING ERRCODE = '42501';
  END IF;
  -- jetnity.v3_successor_rehearsal and jetnity.v3_reader_definition_sha are ignored.
  RAISE EXCEPTION 'SUCCESSOR_STOP server_identity_unbound' USING ERRCODE = '55000';
END
$successor$;
COMMIT;
