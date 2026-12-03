-- UNAPPLIED isolated rehearsal. This file ends with COMMIT. It is not a hosted go.
-- It refuses every session that is not the isolated PG17 rehearsal.
-- It does not grant privileges, does not adopt observed hashes, and does not run on a hosted database.
-- The private read_at_v1 adapter is checked first. The empty store witness is second and requires that check.
-- BG1 V16 does not catalogue successor_gate_v3 or the v3 store. A versioned BG1 successor is required
-- before any hosted install. This file does not retarget or exclude a protected object.
-- Atomic composition with install.sql remains a later separate go. install-commit.sql stays unexecuted here.
BEGIN;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '15s';
SET LOCAL search_path = pg_catalog;
DO $successor$
DECLARE
  reader regprocedure := to_regprocedure('official_v3_throughput_read_private.read_at_v1(text,timestamptz)');
  expected text := current_setting('jetnity.v3_reader_definition_sha', true);
  phase text := current_setting('jetnity.v3_successor_phase', true);
BEGIN
  IF current_setting('jetnity.v3_successor_rehearsal', true) IS DISTINCT FROM 'isolated-pg17' THEN
    RAISE EXCEPTION 'SUCCESSOR_STOP rehearsal_only' USING ERRCODE = '55000';
  END IF;
  IF current_setting('server_version_num') NOT LIKE '17%' THEN
    RAISE EXCEPTION 'SUCCESSOR_STOP pg17_required' USING ERRCODE = '55000';
  END IF;
  IF phase IS NULL OR phase NOT IN ('reader', 'store') THEN
    RAISE EXCEPTION 'SUCCESSOR_STOP phase_unbound' USING ERRCODE = '55000';
  END IF;
  IF reader IS NULL THEN
    RAISE EXCEPTION 'SUCCESSOR_STOP reader_absent' USING ERRCODE = '55000';
  END IF;
  IF expected IS NULL OR expected !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'SUCCESSOR_STOP reader_definition_unbound' USING ERRCODE = '55000';
  END IF;
  IF encode(pg_catalog.sha256(convert_to(pg_get_functiondef(reader), 'UTF8')), 'hex') IS DISTINCT FROM expected
     OR EXISTS (
       SELECT 1 FROM pg_proc p
       WHERE p.oid = reader
         AND (p.prosecdef OR p.provolatile IS DISTINCT FROM 's' OR p.prolang IS DISTINCT FROM (SELECT lang.oid FROM pg_language lang WHERE lang.lanname = 'plpgsql'))
     ) THEN
    RAISE EXCEPTION 'SUCCESSOR_STOP reader_definition' USING ERRCODE = '55000';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_proc p
    CROSS JOIN LATERAL aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) AS acl
    WHERE p.oid = reader AND acl.privilege_type = 'EXECUTE'
      AND (acl.grantee = 0 OR acl.grantee IN (SELECT role_row.oid FROM pg_roles role_row WHERE role_row.rolname IN ('anon', 'authenticated', 'service_role')))
  ) OR EXISTS (
    SELECT 1 FROM pg_namespace n
    CROSS JOIN LATERAL aclexplode(coalesce(n.nspacl, acldefault('n', n.nspowner))) AS acl
    WHERE n.nspname = 'official_v3_throughput_read_private' AND acl.privilege_type = 'USAGE'
      AND (acl.grantee = 0 OR acl.grantee IN (SELECT role_row.oid FROM pg_roles role_row WHERE role_row.rolname IN ('anon', 'authenticated', 'service_role')))
  ) THEN
    RAISE EXCEPTION 'SUCCESSOR_STOP reader_privilege' USING ERRCODE = '42501';
  END IF;
  IF to_regclass('official_v3_at_private.contract_constants_v3') IS NOT NULL
     OR to_regclass('official_v3_at_private.whole_originals_v3') IS NOT NULL
     OR to_regclass('official_v3_at_private.successor_gate_v3') IS NOT NULL THEN
    RAISE EXCEPTION 'SUCCESSOR_STOP target_exists' USING ERRCODE = '55000';
  END IF;
  IF phase = 'reader' THEN
    RAISE EXCEPTION 'SUCCESSOR_READER_PASS' USING ERRCODE = 'P0001';
  END IF;
  CREATE TABLE official_v3_at_private.successor_gate_v3 (
    gate_id integer PRIMARY KEY CHECK (gate_id = 1),
    phase text NOT NULL CHECK (phase = 'store'),
    reader_sha256 text NOT NULL CHECK (reader_sha256 ~ '^[0-9a-f]{64}$')
  );
  ALTER TABLE official_v3_at_private.successor_gate_v3 ENABLE ROW LEVEL SECURITY;
  ALTER TABLE official_v3_at_private.successor_gate_v3 FORCE ROW LEVEL SECURITY;
  REVOKE ALL ON TABLE official_v3_at_private.successor_gate_v3 FROM PUBLIC, anon, authenticated, service_role;
  INSERT INTO official_v3_at_private.successor_gate_v3(gate_id, phase, reader_sha256) VALUES (1, 'store', expected);
END
$successor$;
COMMIT;
