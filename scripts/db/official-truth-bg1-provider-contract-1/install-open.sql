-- CANDIDATE / UNAPPLIED install gate for BG1 V11. Requires the exact V8 parent, a
-- complete contract and consistent approval statements for this contract digest. V8's own assert
-- cannot run first: it fails on precisely the drift under review.
CREATE TEMP TABLE bg1_provider_input ON COMMIT DROP AS
 SELECT $contract$@CONTRACT_TEXT@$contract$::text AS contract_text;
DO $provider_gate$
DECLARE contract_text text; contract jsonb; approvals_text text; approvals jsonb; held bigint; resumed bigint;
BEGIN
 IF current_setting('jetnity.bg1_provider_assembler',true) IS DISTINCT FROM 'package'
 OR session_user<>'postgres' OR current_user<>session_user
 OR current_setting('server_version_num')::integer/10000<>17
 OR current_setting('transaction_isolation')<>'read committed'
 THEN RAISE EXCEPTION 'BG1_PROVIDER_INSTALL_FORBIDDEN' USING ERRCODE='P7996'; END IF;
 SELECT input.contract_text INTO STRICT contract_text FROM bg1_provider_input AS input;
 IF encode(sha256(convert_to(contract_text,'UTF8')),'hex') IS DISTINCT FROM '@CONTRACT_DIGEST@'
 THEN RAISE EXCEPTION 'BG1_PROVIDER_CONTRACT_DIGEST_MISMATCH' USING ERRCODE='P7996'; END IF;
 contract:=contract_text::jsonb;
 IF position('"REQUIRES_' IN contract_text)>0
 THEN RAISE EXCEPTION 'BG1_PROVIDER_CONTRACT_INCOMPLETE' USING ERRCODE='P7996'; END IF;
 -- Consistency only. The statements authenticate no person: whoever holds the
 -- postgres session can write them. The actual exact head and file SHA-256
 -- cannot be seen from here and are checked outside before execution.
 approvals_text:=nullif(current_setting('jetnity.bg1_provider_approvals',true),'');
 IF approvals_text IS NULL OR NOT pg_input_is_valid(approvals_text,'jsonb')
 THEN RAISE EXCEPTION 'BG1_PROVIDER_APPROVALS_REQUIRED' USING ERRCODE='P7996'; END IF;
 approvals:=approvals_text::jsonb;
 IF jsonb_typeof(approvals)<>'array'
 THEN RAISE EXCEPTION 'BG1_PROVIDER_APPROVALS_REQUIRED' USING ERRCODE='P7996'; END IF;
 IF jsonb_array_length(approvals)<>jsonb_array_length(contract->'requiredApprovals')
 OR (SELECT count(DISTINCT given.value->>'packageHead') FROM jsonb_array_elements(approvals) AS given(value))<>1
 OR EXISTS(SELECT 1 FROM jsonb_array_elements(contract->'requiredApprovals') AS need(value)
  WHERE (SELECT count(*) FROM jsonb_array_elements(approvals) AS given(value)
   WHERE given.value->>'role'=need.value->>'role' AND given.value->>'scope'=need.value->>'scope'
   AND given.value->>'contractDigest'='@CONTRACT_DIGEST@'
   AND given.value->>'packageHead'~'^[a-f0-9]{40}$'
   AND given.value->>'reference'~'^https://[^[:space:]]+$'
   AND CASE WHEN given.value->>'approvedAt'~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$'
     AND pg_input_is_valid(given.value->>'approvedAt','timestamptz')
    THEN (given.value->>'approvedAt')::timestamptz<=clock_timestamp()
     AND (given.value->>'approvedAt')::timestamptz>clock_timestamp()-make_interval(hours=>(contract->>'approvalMaxAgeHours')::integer)
    ELSE false END)<>1)
 THEN RAISE EXCEPTION 'BG1_PROVIDER_APPROVALS_INVALID' USING ERRCODE='P7996'; END IF;
 -- V7 emergency stop, Unsplash V9, Austria V10 or any unknown successor.
 IF to_regclass('official_v3_guard_private.bg1_prod_ch_at_stage3_v8') IS NULL
 OR to_regclass('official_v3_guard_private.bg1_prod_ch_at_source_rollback_v7') IS NOT NULL
 OR EXISTS(SELECT 1 FROM pg_class c WHERE c.relnamespace='official_v3_guard_private'::regnamespace
  AND c.relkind='r' AND starts_with(c.relname::text,'bg1_prod_')
  AND c.relname::text NOT IN (SELECT known.name FROM (VALUES @KNOWN_BASELINES@) AS known(name)))
 THEN RAISE EXCEPTION 'BG1_PROVIDER_V8_PARENT_REQUIRED' USING ERRCODE='P7996'; END IF;
 -- 771106,1 is the lock of audit_v1 and of every Owner operation.
 PERFORM pg_advisory_xact_lock(771106,1);
 PERFORM pg_advisory_xact_lock(771112,1);
 IF EXISTS(SELECT 1 FROM (VALUES
@V8_PINS@
  ) AS expected(signature,body_sha)
  WHERE (SELECT encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') FROM pg_proc p
   WHERE p.oid=to_regprocedure(expected.signature)) IS DISTINCT FROM expected.body_sha)
 THEN RAISE EXCEPTION 'BG1_PROVIDER_V8_PARENT_FUNCTION_DRIFT' USING ERRCODE='P7996'; END IF;
 IF contract#>>'{change,predecessor,catalogSha256}' IS DISTINCT FROM
  (SELECT encode(sha256(convert_to(catalog::text,'UTF8')),'hex')
   FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 WHERE singleton)
 THEN RAISE EXCEPTION 'BG1_PROVIDER_V8_CATALOG_DIGEST_MISMATCH' USING ERRCODE='P7996'; END IF;
 SELECT s.incident_generation,s.resumed_generation INTO STRICT held,resumed
  FROM official_v3_guard_private.state_v1 s WHERE s.singleton FOR UPDATE;
 IF held IS DISTINCT FROM (contract#>>'{incident,guardIncidentGeneration}')::bigint OR held<=resumed
 THEN RAISE EXCEPTION 'BG1_PROVIDER_INCIDENT_NOT_HELD' USING ERRCODE='P7996'; END IF;
END $provider_gate$;
CREATE TEMP TABLE bg1_provider_before ON COMMIT DROP AS SELECT
 official_v3_guard_private.catalog_status_v1() AS catalog,
 @HISTORY_SNAPSHOT@ AS history;
