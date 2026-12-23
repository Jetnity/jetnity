-- CANDIDATE / UNAPPLIED install gate. Requires the exact V8 parent.
DO $v4_gate$
DECLARE digest text;
BEGIN
 IF current_setting('jetnity.at_source_v4_assembler',true) IS DISTINCT FROM 'package'
 OR session_user<>'postgres' OR current_user<>session_user
 OR current_setting('server_version_num')::integer/10000<>17
 THEN RAISE EXCEPTION 'AT_SOURCE_V4_MODULE_INSTALL_FORBIDDEN' USING ERRCODE='P7996'; END IF;
 -- V7 emergency stop, Unsplash V9, an earlier V10 or any unknown successor.
 IF to_regclass('official_v3_guard_private.bg1_prod_ch_at_stage3_v8') IS NULL
 OR to_regclass('official_v3_guard_private.bg1_prod_ch_at_source_rollback_v7') IS NOT NULL
 OR EXISTS(SELECT 1 FROM pg_class c WHERE c.relnamespace='official_v3_guard_private'::regnamespace
  AND c.relkind='r' AND starts_with(c.relname::text,'bg1_prod_')
  AND c.relname::text NOT IN (SELECT known.name FROM (VALUES @KNOWN_BASELINES@) AS known(name)))
 THEN RAISE EXCEPTION 'AT_SOURCE_V4_V8_PARENT_REQUIRED' USING ERRCODE='P7996'; END IF;
 PERFORM pg_advisory_xact_lock(771112,1);
 PERFORM pg_advisory_xact_lock(771112,2);
 PERFORM pg_advisory_xact_lock(771112,33);
 PERFORM pg_advisory_xact_lock(771112,34);
 PERFORM pg_advisory_xact_lock(771112,35);
 IF public.official_v3_guard_alarm_status_v1()->>'status' IS DISTINCT FROM 'current'
 THEN RAISE EXCEPTION 'AT_SOURCE_V4_BG1_NOT_CURRENT' USING ERRCODE='P7996'; END IF;
 digest:=current_setting('jetnity.at_source_v4_expected_v8_catalog_digest',true);
 IF digest IS NULL OR digest!~'^[a-f0-9]{64}$'
 OR digest IS DISTINCT FROM (SELECT encode(sha256(convert_to(catalog::text,'UTF8')),'hex')
   FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 WHERE singleton)
 THEN RAISE EXCEPTION 'AT_SOURCE_V4_V8_CATALOG_DIGEST_REQUIRES_FRESH_READBACK' USING ERRCODE='P7996'; END IF;
 IF EXISTS(SELECT 1 FROM (VALUES
@V8_PINS@
  ) AS expected(signature,body_sha)
  WHERE (SELECT encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') FROM pg_proc p
   WHERE p.oid=to_regprocedure(expected.signature)) IS DISTINCT FROM expected.body_sha)
 THEN RAISE EXCEPTION 'AT_SOURCE_V4_V8_PARENT_FUNCTION_DRIFT' USING ERRCODE='P7996'; END IF;
 PERFORM official_v3_guard_private.assert_catalog_v1();
 -- A withdrawn lane or a live V3 release needs its own decision first.
 IF EXISTS(SELECT 1 FROM official_v3_at_production_private.ch_stage3_renewal_hold_v1)
 OR (SELECT decision FROM official_v3_at_production_private.ch_visa_publication_v3
   ORDER BY decision_seq DESC LIMIT 1) IS NOT DISTINCT FROM 'release'
 THEN RAISE EXCEPTION 'AT_SOURCE_V4_V3_LANE_NOT_IDLE' USING ERRCODE='P7996'; END IF;
END $v4_gate$;
CREATE TEMP TABLE at_source_v4_before ON COMMIT DROP AS SELECT
 official_v3_guard_private.catalog_status_v1() AS catalog,
 @HISTORY_SNAPSHOT@ AS history;
CREATE TABLE official_v3_guard_private.bg1_prod_ch_at_source_v10(
 singleton boolean PRIMARY KEY CHECK(singleton),
 predecessor_catalog_digest text NOT NULL CHECK(predecessor_catalog_digest~'^[a-f0-9]{64}$'),
 predecessor_baseline_digest text NOT NULL CHECK(predecessor_baseline_digest~'^[a-f0-9]{64}$'),
 source_digest text NOT NULL CHECK(source_digest='@SOURCE_DIGEST@'),
 required_generation bigint NOT NULL CHECK(required_generation>0),
 proof_not_before timestamptz NOT NULL,
 catalog jsonb NOT NULL
);
ALTER TABLE official_v3_guard_private.bg1_prod_ch_at_source_v10 ENABLE ROW LEVEL SECURITY;
ALTER TABLE official_v3_guard_private.bg1_prod_ch_at_source_v10 FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE official_v3_guard_private.bg1_prod_ch_at_source_v10
 FROM PUBLIC,anon,authenticated,service_role;
CREATE POLICY postgres_only ON official_v3_guard_private.bg1_prod_ch_at_source_v10
 FOR ALL TO postgres USING(true) WITH CHECK(true);
CREATE TRIGGER immutable_rows BEFORE UPDATE OR DELETE ON
 official_v3_guard_private.bg1_prod_ch_at_source_v10 FOR EACH ROW
 EXECUTE FUNCTION official_v3_guard_private.immutable_v1();
CREATE TRIGGER immutable_truncate BEFORE TRUNCATE ON
 official_v3_guard_private.bg1_prod_ch_at_source_v10 FOR EACH STATEMENT
 EXECUTE FUNCTION official_v3_guard_private.immutable_v1();
