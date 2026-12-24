-- CANDIDATE / UNAPPLIED. BG1 V11, BG1 Provider Change Contract V1. Atomic probe, ROLLBACK only.
-- The release sets both approvals for exactly this contract digest first:
-- SET jetnity.bg1_provider_approvals='[{"role":..,"scope":..,"contractDigest":..,
--  "packageHead":"<40 hex>","reference":"https://..","approvedAt":"YYYY-MM-DDTHH:MM:SSZ"},..]';
-- These statements are only checked for shape, consistency and age. The SQL
-- authenticates no person and cannot know the commit or the hash of this file.
-- Exact head and file SHA-256 are checked outside, before execution (README.md).
-- The provider's support answer is evidence. It is never one of these approvals.
-- This package never resumes Incident 109 and never changes the provider function.
BEGIN;
SET LOCAL search_path=pg_catalog;
SET LOCAL statement_timeout='25s';
SET LOCAL lock_timeout='3s';
SET LOCAL idle_in_transaction_session_timeout='25s';
SET LOCAL jetnity.bg1_provider_assembler='package';
-- CANDIDATE / UNAPPLIED install gate for BG1 V11. Requires the exact V8 parent, a
-- complete contract and consistent approval statements for this contract digest. V8's own assert
-- cannot run first: it fails on precisely the drift under review.
CREATE TEMP TABLE bg1_provider_input ON COMMIT DROP AS
 SELECT $contract${"schema":"jetnity.bg1-provider-change-contract","contractName":"BG1 Provider Change Contract V1","contractId":"BG1-PROVIDER-INC109","contractVersion":1,"status":"CANDIDATE_UNAPPLIED","successorBaseline":{"version":"BG1 V11","table":"official_v3_guard_private.bg1_prod_provider_change_inc109_v11"},"incident":{"number":109,"supportTicket":"SU-597069","expectedKeys":8472,"actualKeys":8472,"deviatingKeys":1,"guardIncidentGeneration":109},"object":{"identity":"extensions.grant_pg_net_access()","classification":"PROVIDER_MANAGED","catalogKey":"transport:production_http_id_allocator_v4","catalogPath":["native","stored_transport_consumers"]},"unchanged":{"owner":"supabase_admin","acl":["=X/supabase_admin","supabase_admin=X*/supabase_admin","dashboard_user=X/supabase_admin","postgres=X*/supabase_admin"],"securityDefiner":false,"language":"plpgsql"},"change":{"operation":"CREATE OR REPLACE FUNCTION","fields":["definition","proconfig"],"predecessor":{"baseline":"official_v3_guard_private.bg1_prod_ch_at_stage3_v8","catalogSha256":"27e80e7265cf64a0b9cdb55fabb235ec2361de8ee94d242f2a069cd87d20e1d0","elementSha256":"4198aa67d156520140012f4e87b6549379ad6da96159c0438c898dda153a0fbb","definitionSha256":"e38c4060751c9695123350596f1cb0d0c943015f3267a2a455d8efe02c711184","definitionTextAvailable":false,"proconfig":["search_path=\"\""]},"successor":{"elementSha256":"1b2ae0d0ad9585e6a97a732ae0e90d18577c5cb514f6b126bccb35756964f102","definitionSha256":"5fabbc974bd72f16ccdc5a57c5237554774222c6d85d3a25895e1b0390f24b54","definitionReviewReference":"https://github.com/Jetnity/jetnity/issues/1319#issuecomment-8036410897","proconfig":["search_path=pg_catalog, pg_temp"]}},"evidence":[{"source":"Supabase Support, SU-597069","receivedAt":"2026-12-24T09:24:00+01:00","transmittedBy":"TL-Auftrag Jetnity Hauptplan 112","originalInRepository":false,"originalSha256":"d9be115fb68eab8fad10dee164bc71d0e700789a24f57bcf4bd00566efd2811c","originalReviewReference":"https://github.com/Jetnity/jetnity/issues/1319#issuecomment-8036410897","statement":"Vorgesehene plattformverwaltete Sicherheitshärtung per CREATE OR REPLACE FUNCTION. Eigentümer und Rechte unverändert. search_path = pg_catalog, pg_temp soll unverändert bleiben.","authorizes":[]}],"requiredApprovals":[{"role":"TECHNICAL_LEAD","scope":"CONTRACT_REVIEW"},{"role":"PRODUCT_OWNER","scope":"PRODUCTION_INSTALL"}],"approvalMaxAgeHours":24}$contract$::text AS contract_text;
DO $provider_gate$
DECLARE contract_text text; contract jsonb; approvals_text text; approvals jsonb; held bigint; resumed bigint;
BEGIN
 IF current_setting('jetnity.bg1_provider_assembler',true) IS DISTINCT FROM 'package'
 OR session_user<>'postgres' OR current_user<>session_user
 OR current_setting('server_version_num')::integer/10000<>17
 OR current_setting('transaction_isolation')<>'read committed'
 THEN RAISE EXCEPTION 'BG1_PROVIDER_INSTALL_FORBIDDEN' USING ERRCODE='P7996'; END IF;
 SELECT input.contract_text INTO STRICT contract_text FROM bg1_provider_input AS input;
 IF encode(sha256(convert_to(contract_text,'UTF8')),'hex') IS DISTINCT FROM 'f315fce8a58ae6f0da68d67b1d880b244095313d1f19b0558188fa564895d40e'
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
   AND given.value->>'contractDigest'='f315fce8a58ae6f0da68d67b1d880b244095313d1f19b0558188fa564895d40e'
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
  AND c.relname::text NOT IN (SELECT known.name FROM (VALUES ('bg1_prod_ch_at_qualified_v5'),('bg1_prod_ch_at_source_v6'),('bg1_prod_ch_at_stage3_v8')) AS known(name)))
 THEN RAISE EXCEPTION 'BG1_PROVIDER_V8_PARENT_REQUIRED' USING ERRCODE='P7996'; END IF;
 -- 771106,1 is the lock of audit_v1 and of every Owner operation.
 PERFORM pg_advisory_xact_lock(771106,1);
 PERFORM pg_advisory_xact_lock(771112,1);
 IF EXISTS(SELECT 1 FROM (VALUES
  ('official_v3_guard_private.catalog_status_v1()','aaf93dcd12350720cac4ce76e557043908760034d353851e9de6c6094bea3086'),
  ('official_v3_guard_private.assert_catalog_v1()','e2bfd58ca4c95fe9cfea8415499ee3c60f37fd15a4e203acd63703e1c47826ca'),
  ('official_v3_guard_private.require_open_v1()','64f17bdc60ac235373882b9ef80f8d4172d45bf2c86873178083006f9d417d22'),
  ('public.official_v3_guard_alarm_status_v1()','956d8f73c04b5e0eea67925cee1a010464368666b93097cdfa907c29a3d5b6f5'),
  ('jetnity_ot_auth.require_current_owner_session_v1()','ba3667edd483f0a0abcf53f70f4dc71906f0ffdbc192ee569232c78dd359635b'),
  ('official_v3_at_production_private.bmeia_theme_assets_v3(text,text)','d075703f0ab35f0a51e438f77b435fef52e80b2ec4da525ae55fe29cdd3ed6e9'),
  ('public.jetnity_source_bound_at_visa_v1(text)','fe1fae7da0bbb63bdc9a781026aa05fe7623aae268358cfc645b70cbaba9591b'),
  ('official_v3_guard_private.stage3_added_key_allowed_v1(text,oid[])','83205489fbc1ac51f609d2320bfe3e319e73e360ffe7ec86935a18c6046edf08')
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
 encode(sha256(convert_to(concat_ws('#',
  (SELECT to_jsonb(t)::text FROM official_v3_guard_private.state_v1 t WHERE t.singleton),
  (SELECT string_agg(to_jsonb(t)::text,'|' ORDER BY t.due_at,t.generation) FROM official_v3_guard_private.runs_v1 t),
  (SELECT string_agg(to_jsonb(t)::text,'|' ORDER BY t.generation) FROM official_v3_guard_private.incidents_v1 t),
  (SELECT string_agg(to_jsonb(t)::text,'|' ORDER BY t.operation_id COLLATE "C") FROM official_v3_guard_private.owner_operations_v1 t),
  (SELECT encode(sha256(convert_to(to_jsonb(t)::text,'UTF8')),'hex') FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 t WHERE t.singleton)
 ),'UTF8')),'hex') AS history;
-- True only if the reviewed element replaces exactly one array element and
-- every other byte of the transport entry equals the predecessor. No wildcard,
-- no tolerance list. The contract names the object, never a schema or owner.
CREATE FUNCTION official_v3_guard_private.bg1_provider_change_exact_v1(pre jsonb,post jsonb,contract jsonb)
 RETURNS boolean LANGUAGE plpgsql STABLE SET search_path TO 'pg_catalog' AS $exact$
DECLARE target oid; hits bigint; pos integer; old_element jsonb; new_element jsonb;
 list_path constant text[]:=ARRAY['native','stored_transport_consumers'];
BEGIN
 target:=to_regprocedure(contract#>>'{object,identity}')::oid;
 IF target IS NULL OR jsonb_typeof(pre#>list_path) IS DISTINCT FROM 'array'
 OR jsonb_typeof(post#>list_path) IS DISTINCT FROM 'array' THEN RETURN false; END IF;
 SELECT count(*),min(item.ord)::integer-1 INTO hits,pos
 FROM jsonb_array_elements(pre#>list_path) WITH ORDINALITY AS item(value,ord)
 WHERE item.value->>'oid'=target::text;
 IF hits<>1 THEN RETURN false; END IF;
 old_element:=(pre#>list_path)->pos;
 new_element:=(post#>list_path)->pos;
 IF new_element IS NULL OR new_element->>'oid' IS DISTINCT FROM target::text
 OR encode(sha256(convert_to(old_element::text,'UTF8')),'hex') IS DISTINCT FROM contract#>>'{change,predecessor,elementSha256}'
 OR encode(sha256(convert_to(new_element::text,'UTF8')),'hex') IS DISTINCT FROM contract#>>'{change,successor,elementSha256}'
 OR old_element->>'definition' IS DISTINCT FROM contract#>>'{change,predecessor,definitionSha256}'
 OR new_element->>'definition' IS DISTINCT FROM contract#>>'{change,successor,definitionSha256}'
 OR old_element->'proconfig' IS DISTINCT FROM contract#>'{change,predecessor,proconfig}'
 OR new_element->'proconfig' IS DISTINCT FROM contract#>'{change,successor,proconfig}'
 OR old_element-ARRAY['definition','proconfig'] IS DISTINCT FROM new_element-ARRAY['definition','proconfig']
 OR pg_get_userbyid((new_element->>'proowner')::oid)::text IS DISTINCT FROM contract#>>'{unchanged,owner}'
 OR new_element->'proacl' IS DISTINCT FROM contract#>'{unchanged,acl}'
 OR new_element->'prosecdef' IS DISTINCT FROM contract#>'{unchanged,securityDefiner}'
 OR (SELECT l.lanname::text FROM pg_language l WHERE l.oid=(new_element->>'prolang')::oid) IS DISTINCT FROM contract#>>'{unchanged,language}'
 THEN RETURN false; END IF;
 RETURN jsonb_set(pre,list_path||pos::text,new_element,false) IS NOT DISTINCT FROM post;
END $exact$;
REVOKE ALL ON FUNCTION official_v3_guard_private.bg1_provider_change_exact_v1(jsonb,jsonb,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;
-- The live catalog may differ from V8 in the one contracted element only.
DO $provider_drift$
DECLARE pinned jsonb; live jsonb; contract jsonb; foreign_key text; deviating bigint;
BEGIN
 SELECT v8.catalog INTO STRICT pinned FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 v8 WHERE v8.singleton;
 SELECT b.catalog INTO STRICT live FROM bg1_provider_before AS b;
 SELECT input.contract_text::jsonb INTO STRICT contract FROM bg1_provider_input AS input;
 SELECT min(coalesce(o.key,n.key)) FILTER(WHERE coalesce(o.key,n.key)<>'transport:production_http_id_allocator_v4'),count(*)
  INTO foreign_key,deviating
 FROM jsonb_each(pinned) AS o FULL JOIN jsonb_each(live) AS n ON n.key=o.key
 WHERE o.value IS DISTINCT FROM n.value;
 IF foreign_key IS NOT NULL
 THEN RAISE EXCEPTION 'BG1_PROVIDER_ADDITIONAL_DRIFT %',foreign_key USING ERRCODE='P7996'; END IF;
 IF official_v3_guard_private.bg1_provider_change_exact_v1(
  pinned->'transport:production_http_id_allocator_v4',live->'transport:production_http_id_allocator_v4',contract) IS DISTINCT FROM true
 THEN RAISE EXCEPTION 'BG1_PROVIDER_CHANGE_NOT_EXACT' USING ERRCODE='P7996'; END IF;
 IF deviating IS DISTINCT FROM (contract#>>'{incident,deviatingKeys}')::bigint
 OR (SELECT count(*) FROM jsonb_object_keys(pinned)) IS DISTINCT FROM (contract#>>'{incident,expectedKeys}')::bigint
 OR (SELECT count(*) FROM jsonb_object_keys(live)) IS DISTINCT FROM (contract#>>'{incident,actualKeys}')::bigint
 THEN RAISE EXCEPTION 'BG1_PROVIDER_INCIDENT_EVIDENCE_MISMATCH' USING ERRCODE='P7996'; END IF;
END $provider_drift$;
CREATE TABLE official_v3_guard_private.bg1_prod_provider_change_inc109_v11(
 singleton boolean PRIMARY KEY CHECK(singleton),
 predecessor_catalog_digest text NOT NULL CHECK(predecessor_catalog_digest~'^[a-f0-9]{64}$'),
 predecessor_baseline_digest text NOT NULL CHECK(predecessor_baseline_digest~'^[a-f0-9]{64}$'),
 source_digest text NOT NULL CHECK(source_digest~'^[a-f0-9]{64}$'),
 required_generation bigint NOT NULL CHECK(required_generation>0),
 proof_not_before timestamptz NOT NULL,
 catalog jsonb NOT NULL,
 contract_digest text NOT NULL CHECK(contract_digest='f315fce8a58ae6f0da68d67b1d880b244095313d1f19b0558188fa564895d40e'),
 contract_text text NOT NULL,
 approvals jsonb NOT NULL CHECK(jsonb_typeof(approvals)='array')
);
ALTER TABLE official_v3_guard_private.bg1_prod_provider_change_inc109_v11 ENABLE ROW LEVEL SECURITY;
ALTER TABLE official_v3_guard_private.bg1_prod_provider_change_inc109_v11 FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE official_v3_guard_private.bg1_prod_provider_change_inc109_v11
 FROM PUBLIC,anon,authenticated,service_role;
CREATE POLICY postgres_only ON official_v3_guard_private.bg1_prod_provider_change_inc109_v11
 FOR ALL TO postgres USING(true) WITH CHECK(true);
CREATE TRIGGER immutable_rows BEFORE UPDATE OR DELETE ON
 official_v3_guard_private.bg1_prod_provider_change_inc109_v11 FOR EACH ROW
 EXECUTE FUNCTION official_v3_guard_private.immutable_v1();
CREATE TRIGGER immutable_truncate BEFORE TRUNCATE ON
 official_v3_guard_private.bg1_prod_provider_change_inc109_v11 FOR EACH STATEMENT
 EXECUTE FUNCTION official_v3_guard_private.immutable_v1();
-- Append-only guard extension on V8. Historical pins and predicates stay.
-- catalog_status_v1 stays the exact V6 body: the provider object stays visible.
CREATE OR REPLACE FUNCTION official_v3_guard_private.assert_catalog_v1()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE at_source_v6 official_v3_guard_private.bg1_prod_ch_at_source_v6%ROWTYPE;
 ch_at_v5 official_v3_guard_private.bg1_prod_ch_at_qualified_v5%ROWTYPE;
 allocator_v4 official_v3_guard_private.bg1_production_http_allocator_v4%ROWTYPE;
 optimized official_v3_guard_private.query_cost_baseline_v1%ROWTYPE;
 bg1_v3 official_v3_guard_private.bg1_transient_baseline_v3%ROWTYPE;
 switch_v2 official_v3_guard_private.at_batch_switch_baseline_v2%ROWTYPE;
 at_prod official_v3_guard_private.at_source_monitor_baseline_v1%ROWTYPE;
 weather official_v3_guard_private.weather_quota_baseline_v1%ROWTYPE;
  offers official_v3_guard_private.saved_offers_baseline_v1%ROWTYPE;
  admin official_v3_guard_private.admin_runtime_baseline_v1%ROWTYPE;
  predecessor official_v3_guard_private.status_baseline_v1%ROWTYPE;
  rolling official_v3_guard_private.rolling_quota_baseline_v1%ROWTYPE; old_baselines jsonb;
  stage3_v8 official_v3_guard_private.bg1_prod_ch_at_stage3_v8%ROWTYPE;
  provider_v11 official_v3_guard_private.bg1_prod_provider_change_inc109_v11%ROWTYPE;
BEGIN
  IF pg_catalog.current_setting('session_replication_role') NOT IN('origin','local') THEN
    RAISE EXCEPTION 'bg1 transport session context unavailable' USING ERRCODE='P7905'; END IF;
  SELECT * INTO STRICT at_source_v6 FROM official_v3_guard_private.bg1_prod_ch_at_source_v6 WHERE singleton;
  SELECT * INTO STRICT stage3_v8 FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 WHERE singleton;
  SELECT * INTO STRICT provider_v11 FROM official_v3_guard_private.bg1_prod_provider_change_inc109_v11 WHERE singleton;
  SELECT * INTO STRICT ch_at_v5 FROM official_v3_guard_private.bg1_prod_ch_at_qualified_v5 WHERE singleton;
  SELECT * INTO STRICT allocator_v4 FROM official_v3_guard_private.bg1_production_http_allocator_v4 WHERE singleton;
  SELECT * INTO STRICT optimized FROM official_v3_guard_private.query_cost_baseline_v1 WHERE singleton;
  SELECT * INTO STRICT bg1_v3 FROM official_v3_guard_private.bg1_transient_baseline_v3 WHERE singleton;
  SELECT * INTO STRICT weather FROM official_v3_guard_private.weather_quota_baseline_v1 WHERE singleton;
  SELECT * INTO STRICT at_prod FROM official_v3_guard_private.at_source_monitor_baseline_v1 WHERE singleton;
  SELECT * INTO STRICT switch_v2 FROM official_v3_guard_private.at_batch_switch_baseline_v2 WHERE singleton;
  SELECT * INTO STRICT offers FROM official_v3_guard_private.saved_offers_baseline_v1 WHERE singleton;
  SELECT * INTO STRICT admin FROM official_v3_guard_private.admin_runtime_baseline_v1 WHERE singleton;
  SELECT * INTO STRICT predecessor FROM official_v3_guard_private.status_baseline_v1 WHERE singleton;
  SELECT * INTO STRICT rolling FROM official_v3_guard_private.rolling_quota_baseline_v1 WHERE singleton;
  SELECT jsonb_agg(to_jsonb(b)||jsonb_build_object('installed_at',extract(epoch FROM b.installed_at)) ORDER BY b.component COLLATE "C")
    INTO old_baselines FROM official_v3_guard_private.baselines_v1 b;
  IF jsonb_array_length(old_baselines) IS DISTINCT FROM 3
    OR predecessor.provider_digest<>'9edecdaad322ca8beceabac8a7d09962167ad3c7beba655531583a8bc2fdf62e'
    OR predecessor.predecessor_catalog_digest IS DISTINCT FROM (SELECT encode(sha256(convert_to(catalog::text,'UTF8')),'hex')
      FROM official_v3_guard_private.baselines_v1 WHERE component='all')
    OR predecessor.predecessor_baselines_digest IS DISTINCT FROM encode(sha256(convert_to(old_baselines::text,'UTF8')),'hex')
    OR rolling.predecessor_provider_digest<>'ac8612bde7fb4b418ee7df565e388fa52bf2b1db22cf2035393b5854151e5ddc'
    OR rolling.predecessor_catalog_digest IS DISTINCT FROM encode(sha256(convert_to(predecessor.catalog::text,'UTF8')),'hex')
    OR rolling.predecessor_status_digest IS DISTINCT FROM encode(sha256(convert_to((to_jsonb(predecessor)
      ||jsonb_build_object('proof_not_before',extract(epoch FROM predecessor.proof_not_before)))::text,'UTF8')),'hex')
    OR rolling.policy IS DISTINCT FROM (SELECT to_jsonb(p)||jsonb_build_object('installed_at',extract(epoch FROM p.installed_at))
      FROM official_v3_jobs_private.rolling_policy_v2 p)
    OR admin.predecessor_provider_digest<>'2804ccfd293752a9c4a7cb3259e71940d02c5019e89ee987ffd7d37c1da7ac4a'
    OR admin.definition_digest<>'7bb12b91b5932e772c48e4aa87787e9f7b05badd405035ed78462e9517b3f6de'
    OR admin.predecessor_catalog_digest IS DISTINCT FROM encode(sha256(convert_to(rolling.catalog::text,'UTF8')),'hex')
    OR admin.predecessor_rolling_digest IS DISTINCT FROM encode(sha256(convert_to((to_jsonb(rolling)||jsonb_build_object('proof_not_before',extract(epoch FROM rolling.proof_not_before)))::text,'UTF8')),'hex')
    OR offers.migration_blob IS DISTINCT FROM '667766f5455ff2460f4eb56f04c7a62c84ca9e05'
    OR offers.predecessor_catalog_digest IS DISTINCT FROM encode(sha256(convert_to(admin.catalog::text,'UTF8')),'hex')
    OR offers.predecessor_admin_digest IS DISTINCT FROM encode(sha256(convert_to((to_jsonb(admin)||jsonb_build_object('proof_not_before',extract(epoch FROM admin.proof_not_before)))::text,'UTF8')),'hex')
    OR weather.candidate_sha256 IS DISTINCT FROM '9cea63adc4f9bfbdc2bac0bb3a7a48da4dbf5aa83db971a3de47ff5c1d01f7ae'
    OR weather.predecessor_sha256 IS DISTINCT FROM encode(sha256(convert_to((to_jsonb(offers)||jsonb_build_object('proof_not_before',extract(epoch FROM offers.proof_not_before)))::text,'UTF8')),'hex')
    OR at_prod.predecessor_catalog_digest IS DISTINCT FROM encode(sha256(convert_to(weather.catalog::text,'UTF8')),'hex')
    OR at_prod.predecessor_weather_digest IS DISTINCT FROM encode(sha256(convert_to((to_jsonb(weather)||jsonb_build_object('proof_not_before',extract(epoch FROM weather.proof_not_before)))::text,'UTF8')),'hex')
    OR switch_v2.predecessor_catalog_digest IS DISTINCT FROM
      encode(sha256(convert_to(at_prod.catalog::text,'UTF8')),'hex')
    OR switch_v2.predecessor_baseline_digest IS DISTINCT FROM
      encode(sha256(convert_to((to_jsonb(at_prod)||jsonb_build_object(
        'proof_not_before',extract(epoch FROM at_prod.proof_not_before)))::text,'UTF8')),'hex')
    OR switch_v2.required_generation<=at_prod.required_generation
    OR switch_v2.proof_not_before<at_prod.proof_not_before
    OR bg1_v3.predecessor_catalog_digest IS DISTINCT FROM encode(sha256(convert_to(switch_v2.catalog::text,'UTF8')),'hex')
 OR bg1_v3.predecessor_baseline_digest IS DISTINCT FROM encode(sha256(convert_to((to_jsonb(switch_v2)||jsonb_build_object('proof_not_before',extract(epoch FROM switch_v2.proof_not_before)))::text,'UTF8')),'hex')
 OR bg1_v3.required_generation<=switch_v2.required_generation OR bg1_v3.proof_not_before<=switch_v2.proof_not_before
 OR optimized.algorithm IS DISTINCT FROM 'jsonb_unique_narrow_dependency_distinct_v1'
 OR optimized.predecessor_catalog_digest IS DISTINCT FROM encode(sha256(convert_to(bg1_v3.catalog::text,'UTF8')),'hex')
 OR optimized.predecessor_baseline_digest IS DISTINCT FROM encode(sha256(convert_to((to_jsonb(bg1_v3)
   ||jsonb_build_object('proof_not_before',extract(epoch FROM bg1_v3.proof_not_before)))::text,'UTF8')),'hex')
 OR encode(sha256(convert_to(bg1_v3.catalog::text,'UTF8')),'hex')<>'7b9418dfeec3bb21d0c23f8689c8e19c2151a1a4d11901c727980373e30eab9e'
 OR encode(sha256(convert_to(optimized.catalog::text,'UTF8')),'hex')<>'ef4dcbe4d5c17bcdc339ef159a8fe26f352dbc8057943bc035ed3b79340e2a24'
 OR allocator_v4.predecessor_catalog_digest IS DISTINCT FROM encode(sha256(convert_to(optimized.catalog::text,'UTF8')),'hex')
 OR allocator_v4.predecessor_baseline_digest IS DISTINCT FROM encode(sha256(convert_to(to_jsonb(optimized)::text,'UTF8')),'hex')
 OR allocator_v4.required_generation<=bg1_v3.required_generation
 OR allocator_v4.proof_not_before<=bg1_v3.proof_not_before
 OR allocator_v4.publisher_function_digest IS DISTINCT FROM encode(sha256(convert_to(pg_get_functiondef('official_v3_at_production_private.renew_ch_v1()'::pg_catalog.regprocedure),'UTF8')),'hex')
 OR allocator_v4.transport_metadata_digest IS DISTINCT FROM encode(sha256(convert_to(allocator_v4.transport_metadata::text,'UTF8')),'hex')
 OR allocator_v4.transport_metadata IS DISTINCT FROM (allocator_v4.catalog->'transport:production_http_id_allocator_v4')
 OR ch_at_v5.predecessor_catalog_digest IS DISTINCT FROM encode(sha256(convert_to(allocator_v4.catalog::text,'UTF8')),'hex')
 OR ch_at_v5.predecessor_baseline_digest IS DISTINCT FROM encode(sha256(convert_to((to_jsonb(allocator_v4)
       ||jsonb_build_object('proof_not_before',extract(epoch FROM allocator_v4.proof_not_before)))::text,'UTF8')),'hex')
 OR ch_at_v5.required_generation<=allocator_v4.required_generation
 OR ch_at_v5.proof_not_before<=allocator_v4.proof_not_before
 OR ch_at_v5.qualified_source_digest IS DISTINCT FROM (
    SELECT encode(sha256(convert_to(string_agg(source_id||':'||accepted_sha||':'||accepted_bytes::text||':'||
      expected_watch_state,'|' ORDER BY source_id COLLATE "C"),'UTF8')),'hex')
    FROM official_v3_at_production_private.ch_source_qualifications_v2)
 OR (SELECT count(*) FROM official_v3_at_production_private.ch_source_qualifications_v2)<>3
 OR at_source_v6.predecessor_catalog_digest IS DISTINCT FROM
   encode(sha256(convert_to(ch_at_v5.catalog::text,'UTF8')),'hex')
 OR at_source_v6.predecessor_baseline_digest IS DISTINCT FROM
   encode(sha256(convert_to((to_jsonb(ch_at_v5)||
       jsonb_build_object('proof_not_before',extract(epoch FROM ch_at_v5.proof_not_before)))::text,'UTF8')),'hex')
 OR at_source_v6.source_digest IS DISTINCT FROM
    (SELECT encode(sha256(convert_to(string_agg(source_id||':'||original_sha||':'||
       original_bytes::text,'|' ORDER BY source_id COLLATE "C"),'UTF8')),'hex')
     FROM official_v3_at_production_private.ch_source_qualifications_v3)
 OR at_source_v6.required_generation<=ch_at_v5.required_generation
 OR at_source_v6.proof_not_before<=ch_at_v5.proof_not_before
 OR (SELECT count(*) FROM official_v3_at_production_private.ch_source_qualifications_v3)<>3
 OR (SELECT count(*) FROM official_v3_at_production_private.ch_source_originals_v3)<>3
 OR stage3_v8.predecessor_catalog_digest IS DISTINCT FROM
   encode(sha256(convert_to(at_source_v6.catalog::text,'UTF8')),'hex')
 OR stage3_v8.predecessor_baseline_digest IS DISTINCT FROM
   encode(sha256(convert_to((to_jsonb(at_source_v6)||
       jsonb_build_object('proof_not_before',extract(epoch FROM at_source_v6.proof_not_before)))::text,'UTF8')),'hex')
 OR stage3_v8.required_generation<=at_source_v6.required_generation
 OR stage3_v8.proof_not_before<=at_source_v6.proof_not_before
 OR stage3_v8.source_digest IS DISTINCT FROM at_source_v6.source_digest
 OR to_regclass('official_v3_guard_private.bg1_prod_ch_at_source_rollback_v7') IS NOT NULL
 OR provider_v11.predecessor_catalog_digest IS DISTINCT FROM
   encode(sha256(convert_to(stage3_v8.catalog::text,'UTF8')),'hex')
 OR provider_v11.predecessor_baseline_digest IS DISTINCT FROM
   encode(sha256(convert_to((to_jsonb(stage3_v8)||
       jsonb_build_object('proof_not_before',extract(epoch FROM stage3_v8.proof_not_before)))::text,'UTF8')),'hex')
 OR provider_v11.required_generation<=stage3_v8.required_generation
 OR provider_v11.proof_not_before<=stage3_v8.proof_not_before
 OR provider_v11.source_digest IS DISTINCT FROM stage3_v8.source_digest
 OR provider_v11.contract_digest IS DISTINCT FROM 'f315fce8a58ae6f0da68d67b1d880b244095313d1f19b0558188fa564895d40e'
 OR encode(sha256(convert_to(provider_v11.contract_text,'UTF8')),'hex') IS DISTINCT FROM provider_v11.contract_digest
 OR official_v3_guard_private.bg1_provider_change_exact_v1(
   stage3_v8.catalog->'transport:production_http_id_allocator_v4',
   provider_v11.catalog->'transport:production_http_id_allocator_v4',
   provider_v11.contract_text::jsonb) IS DISTINCT FROM true
 OR provider_v11.catalog IS DISTINCT FROM official_v3_guard_private.catalog_status_v1() THEN
    RAISE EXCEPTION 'production rolling protected catalog changed' USING ERRCODE='P7905'; END IF;
END $function$
;
CREATE OR REPLACE FUNCTION official_v3_guard_private.require_open_v1()
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE s official_v3_guard_private.state_v1%ROWTYPE; instant timestamptz;
  required_proof bigint; earliest_proof timestamptz;
BEGIN
  IF pg_catalog.current_setting('session_replication_role') NOT IN('origin','local') THEN
    RAISE EXCEPTION 'bg1 transport session context unavailable' USING ERRCODE='P7902'; END IF;
  SELECT * INTO s FROM official_v3_guard_private.state_v1 WHERE singleton FOR SHARE;
  instant:=clock_timestamp();
  IF NOT FOUND OR s.generation=0 OR s.incident_generation<>s.resumed_generation
    OR instant<s.last_observed OR instant<s.last_finished OR instant>=s.valid_until
    OR s.last_finished>s.last_started+interval '30 seconds' OR s.valid_until<>s.last_due+interval '5 minutes 30 seconds' THEN
    RAISE EXCEPTION 'bg1 integrity unavailable' USING ERRCODE='P7902'; END IF;
  SELECT greatest(switch_v2.required_generation,at_prod.required_generation,weather.required_generation,offers.required_generation,a.required_generation,q.required_generation,b.required_generation),greatest(switch_v2.proof_not_before,at_prod.proof_not_before,weather.proof_not_before,offers.proof_not_before,a.proof_not_before,q.proof_not_before,b.proof_not_before)
    INTO STRICT required_proof,earliest_proof FROM official_v3_guard_private.rolling_quota_baseline_v1 q
      CROSS JOIN official_v3_guard_private.status_baseline_v1 b CROSS JOIN official_v3_guard_private.admin_runtime_baseline_v1 a CROSS JOIN official_v3_guard_private.saved_offers_baseline_v1 offers CROSS JOIN official_v3_guard_private.weather_quota_baseline_v1 weather CROSS JOIN official_v3_guard_private.at_source_monitor_baseline_v1 at_prod CROSS JOIN official_v3_guard_private.at_batch_switch_baseline_v2 switch_v2 WHERE at_prod.singleton AND switch_v2.singleton AND weather.singleton AND q.singleton AND b.singleton AND a.singleton AND offers.singleton;
  SELECT greatest(required_proof,v.required_generation),greatest(earliest_proof,v.proof_not_before)
    INTO STRICT required_proof,earliest_proof
    FROM official_v3_guard_private.bg1_transient_baseline_v3 v WHERE v.singleton;
  SELECT greatest(required_proof,v.required_generation),greatest(earliest_proof,v.proof_not_before)
    INTO STRICT required_proof,earliest_proof FROM official_v3_guard_private.bg1_production_http_allocator_v4 v WHERE v.singleton;
  SELECT greatest(required_proof,v.required_generation),greatest(earliest_proof,v.proof_not_before)
    INTO STRICT required_proof,earliest_proof FROM official_v3_guard_private.bg1_prod_ch_at_qualified_v5 v WHERE v.singleton;
  SELECT greatest(required_proof,v.required_generation),greatest(earliest_proof,v.proof_not_before)
    INTO STRICT required_proof,earliest_proof
    FROM official_v3_guard_private.bg1_prod_ch_at_source_v6 v WHERE v.singleton;
  SELECT greatest(required_proof,v.required_generation),greatest(earliest_proof,v.proof_not_before)
    INTO STRICT required_proof,earliest_proof
    FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 v WHERE v.singleton;
  SELECT greatest(required_proof,v.required_generation),greatest(earliest_proof,v.proof_not_before)
    INTO STRICT required_proof,earliest_proof
    FROM official_v3_guard_private.bg1_prod_provider_change_inc109_v11 v WHERE v.singleton;
  IF to_regclass('official_v3_guard_private.bg1_prod_ch_at_source_rollback_v7') IS NOT NULL THEN
    RAISE EXCEPTION 'bg1 integrity unavailable' USING ERRCODE='P7902'; END IF;
  IF s.generation<required_proof OR s.last_proof_started<earliest_proof OR instant<earliest_proof
    OR NOT EXISTS(SELECT 1 FROM official_v3_guard_private.runs_v1 run WHERE run.outcome='complete' AND run.generation=s.generation
      AND run.due_at=s.last_due AND run.started_at=s.last_started AND run.proof_started_at=s.last_proof_started AND run.finished_at=s.last_finished) THEN
    RAISE EXCEPTION 'bg1 recovery fresh full proof required' USING ERRCODE='P7902'; END IF;
  RETURN s.incident_generation;
END $function$
;
CREATE OR REPLACE FUNCTION public.official_v3_guard_alarm_status_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE required_proof bigint; earliest_proof timestamptz; current_state official_v3_guard_private.state_v1%ROWTYPE;
  unavailable_value jsonb:=jsonb_build_object('schema',1,'status','unavailable');
BEGIN
  IF pg_catalog.current_setting('session_replication_role') NOT IN('origin','local') THEN RETURN unavailable_value; END IF;
  IF official_v3_guard_private.alarm_status_v1() IS DISTINCT FROM jsonb_build_object('schema',1,'status','current') THEN RETURN unavailable_value; END IF;
  SELECT greatest(switch_v2.required_generation,at_prod.required_generation,weather.required_generation,offers.required_generation,a.required_generation,q.required_generation,b.required_generation),greatest(switch_v2.proof_not_before,at_prod.proof_not_before,weather.proof_not_before,offers.proof_not_before,a.proof_not_before,q.proof_not_before,b.proof_not_before)
    INTO STRICT required_proof,earliest_proof FROM official_v3_guard_private.rolling_quota_baseline_v1 q
      CROSS JOIN official_v3_guard_private.status_baseline_v1 b CROSS JOIN official_v3_guard_private.admin_runtime_baseline_v1 a CROSS JOIN official_v3_guard_private.saved_offers_baseline_v1 offers CROSS JOIN official_v3_guard_private.weather_quota_baseline_v1 weather CROSS JOIN official_v3_guard_private.at_source_monitor_baseline_v1 at_prod CROSS JOIN official_v3_guard_private.at_batch_switch_baseline_v2 switch_v2 WHERE at_prod.singleton AND switch_v2.singleton AND weather.singleton AND q.singleton AND b.singleton AND a.singleton AND offers.singleton;
  SELECT * INTO STRICT current_state FROM official_v3_guard_private.state_v1 WHERE singleton;
  SELECT greatest(required_proof,v.required_generation),greatest(earliest_proof,v.proof_not_before)
    INTO STRICT required_proof,earliest_proof
    FROM official_v3_guard_private.bg1_transient_baseline_v3 v WHERE v.singleton;
  SELECT greatest(required_proof,v.required_generation),greatest(earliest_proof,v.proof_not_before)
    INTO STRICT required_proof,earliest_proof FROM official_v3_guard_private.bg1_production_http_allocator_v4 v WHERE v.singleton;
  SELECT greatest(required_proof,v.required_generation),greatest(earliest_proof,v.proof_not_before)
    INTO STRICT required_proof,earliest_proof
    FROM official_v3_guard_private.bg1_prod_ch_at_source_v6 v WHERE v.singleton;
  SELECT greatest(required_proof,v.required_generation),greatest(earliest_proof,v.proof_not_before)
    INTO STRICT required_proof,earliest_proof
    FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 v WHERE v.singleton;
  SELECT greatest(required_proof,v.required_generation),greatest(earliest_proof,v.proof_not_before)
    INTO STRICT required_proof,earliest_proof
    FROM official_v3_guard_private.bg1_prod_provider_change_inc109_v11 v WHERE v.singleton;
  IF to_regclass('official_v3_guard_private.bg1_prod_ch_at_source_rollback_v7') IS NOT NULL
  OR current_state.generation<required_proof OR current_state.last_proof_started<earliest_proof
    OR current_state.incident_generation<>current_state.resumed_generation
    OR current_state.last_finished>current_state.last_started+interval '30 seconds'
    OR current_state.valid_until<>current_state.last_due+interval '5 minutes 30 seconds'
    OR NOT EXISTS(SELECT 1 FROM official_v3_guard_private.runs_v1 run
      WHERE run.due_at=current_state.last_due AND run.outcome='complete' AND run.generation=current_state.generation
        AND run.started_at=current_state.last_started AND run.proof_started_at=current_state.last_proof_started AND run.finished_at=current_state.last_finished)
    OR clock_timestamp()<greatest(current_state.last_observed,current_state.last_finished,earliest_proof)
    OR clock_timestamp()>=current_state.valid_until THEN RETURN unavailable_value; END IF;
  RETURN jsonb_build_object('schema',1,'status','current');
EXCEPTION WHEN query_canceled OR OTHERS THEN RETURN unavailable_value;
END $function$
;
-- Every catalog difference made by this package must be its own object.
-- The transport entry is not in the list, so the provider function is untouched.
DO $provider_delta$
DECLARE pre jsonb; post jsonb; k text; own oid[]; rels oid[]; replaced text[];
BEGIN
 SELECT b.catalog INTO STRICT pre FROM bg1_provider_before AS b;
 post:=official_v3_guard_private.catalog_status_v1();
 rels:=ARRAY['official_v3_guard_private.bg1_prod_provider_change_inc109_v11'::regclass::oid];
 SELECT array_agg('function:'||name::regprocedure::oid::text) INTO STRICT replaced FROM unnest(ARRAY[
  'official_v3_guard_private.assert_catalog_v1()',
  'official_v3_guard_private.require_open_v1()',
  'public.official_v3_guard_alarm_status_v1()']::text[]) AS name;
 rels:=rels||coalesce((SELECT array_agg(reltoastrelid) FROM pg_class WHERE oid=ANY(rels) AND reltoastrelid<>0),ARRAY[]::oid[]);
 rels:=rels||coalesce((SELECT array_agg(indexrelid) FROM pg_index WHERE indrelid=ANY(rels)),ARRAY[]::oid[]);
 SELECT array_agg(id) INTO STRICT own FROM (
  SELECT unnest(rels) AS id
  UNION SELECT 'official_v3_guard_private.bg1_provider_change_exact_v1(jsonb,jsonb,jsonb)'::regprocedure::oid
  UNION SELECT oid FROM pg_type WHERE typrelid=ANY(rels)
  UNION SELECT typarray FROM pg_type WHERE typrelid=ANY(rels) AND typarray<>0
  UNION SELECT oid FROM pg_constraint WHERE conrelid=ANY(rels)
  UNION SELECT oid FROM pg_policy WHERE polrelid=ANY(rels)
  UNION SELECT oid FROM pg_trigger WHERE tgrelid=ANY(rels)
 ) AS owned;
 FOR k IN SELECT key FROM jsonb_object_keys(pre) AS key WHERE NOT post ? key LOOP
  RAISE EXCEPTION 'BG1_PROVIDER_FOREIGN_INSTALL_DELTA removed %',k USING ERRCODE='P7996';
 END LOOP;
 FOR k IN SELECT key FROM jsonb_object_keys(post) AS key WHERE NOT pre ? key LOOP
  IF official_v3_guard_private.stage3_added_key_allowed_v1(k,own) IS DISTINCT FROM true
  THEN RAISE EXCEPTION 'BG1_PROVIDER_FOREIGN_INSTALL_DELTA added %',k USING ERRCODE='P7996'; END IF;
 END LOOP;
 FOR k IN SELECT e.key FROM jsonb_each(post) e WHERE pre ? e.key AND e.value IS DISTINCT FROM pre->e.key LOOP
  IF k=ANY(replaced) AND (post->k)-'definition'=(pre->k)-'definition' THEN CONTINUE; END IF;
  RAISE EXCEPTION 'BG1_PROVIDER_FOREIGN_INSTALL_DELTA changed %',k USING ERRCODE='P7996';
 END LOOP;
END $provider_delta$;
INSERT INTO official_v3_guard_private.bg1_prod_provider_change_inc109_v11(
 singleton,predecessor_catalog_digest,predecessor_baseline_digest,
 source_digest,required_generation,proof_not_before,catalog,contract_digest,contract_text,approvals)
SELECT true,
 encode(sha256(convert_to(v8.catalog::text,'UTF8')),'hex'),
 encode(sha256(convert_to((to_jsonb(v8)||
  jsonb_build_object('proof_not_before',extract(epoch FROM v8.proof_not_before)))::text,'UTF8')),'hex'),
 v8.source_digest,greatest(v8.required_generation,s.generation)+1,clock_timestamp(),
 official_v3_guard_private.catalog_status_v1(),'f315fce8a58ae6f0da68d67b1d880b244095313d1f19b0558188fa564895d40e',input.contract_text,
 current_setting('jetnity.bg1_provider_approvals')::jsonb
FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 v8
CROSS JOIN official_v3_guard_private.state_v1 s
CROSS JOIN bg1_provider_input AS input
WHERE v8.singleton AND s.singleton;
DO $provider_close$
DECLARE n text;
BEGIN
 IF (SELECT b.history FROM bg1_provider_before AS b) IS DISTINCT FROM (SELECT encode(sha256(convert_to(concat_ws('#',
  (SELECT to_jsonb(t)::text FROM official_v3_guard_private.state_v1 t WHERE t.singleton),
  (SELECT string_agg(to_jsonb(t)::text,'|' ORDER BY t.due_at,t.generation) FROM official_v3_guard_private.runs_v1 t),
  (SELECT string_agg(to_jsonb(t)::text,'|' ORDER BY t.generation) FROM official_v3_guard_private.incidents_v1 t),
  (SELECT string_agg(to_jsonb(t)::text,'|' ORDER BY t.operation_id COLLATE "C") FROM official_v3_guard_private.owner_operations_v1 t),
  (SELECT encode(sha256(convert_to(to_jsonb(t)::text,'UTF8')),'hex') FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 t WHERE t.singleton)
 ),'UTF8')),'hex'))
 THEN RAISE EXCEPTION 'BG1_PROVIDER_HISTORY_DRIFT' USING ERRCODE='P7996'; END IF;
 IF (SELECT count(*) FROM official_v3_guard_private.bg1_prod_provider_change_inc109_v11)<>1
 OR (SELECT s.incident_generation<=s.resumed_generation FROM official_v3_guard_private.state_v1 s WHERE s.singleton)
 THEN RAISE EXCEPTION 'BG1_PROVIDER_NOT_HELD' USING ERRCODE='P7996'; END IF;
 FOREACH n IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
  IF has_table_privilege(n,'official_v3_guard_private.bg1_prod_provider_change_inc109_v11','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
  OR has_function_privilege(n,'official_v3_guard_private.bg1_provider_change_exact_v1(jsonb,jsonb,jsonb)','EXECUTE')
  THEN RAISE EXCEPTION 'BG1_PROVIDER_ACL_DRIFT %',n USING ERRCODE='P7996'; END IF;
 END LOOP;
 IF (SELECT c.relrowsecurity AND c.relforcerowsecurity FROM pg_class c WHERE c.oid='official_v3_guard_private.bg1_prod_provider_change_inc109_v11'::regclass) IS DISTINCT FROM true
 THEN RAISE EXCEPTION 'BG1_PROVIDER_ACL_DRIFT rls' USING ERRCODE='P7996'; END IF;
 -- The full historical chain, now ending in the successor.
 PERFORM official_v3_guard_private.assert_catalog_v1();
 -- Neither the install nor an old proof opens the guard.
 BEGIN
  PERFORM official_v3_guard_private.require_open_v1();
  RAISE EXCEPTION 'BG1_PROVIDER_PREMATURE_GUARD_OPEN' USING ERRCODE='P7996';
 EXCEPTION WHEN SQLSTATE 'P7902' THEN NULL;
 END;
 IF public.official_v3_guard_alarm_status_v1()->>'status' IS DISTINCT FROM 'unavailable'
 THEN RAISE EXCEPTION 'BG1_PROVIDER_PREMATURE_ALARM_CURRENT' USING ERRCODE='P7996'; END IF;
END $provider_close$;
ROLLBACK;
DO $provider_probe_clean$
BEGIN
 IF to_regclass('official_v3_guard_private.bg1_prod_provider_change_inc109_v11') IS NOT NULL
 OR to_regprocedure('official_v3_guard_private.bg1_provider_change_exact_v1(jsonb,jsonb,jsonb)') IS NOT NULL
 THEN RAISE EXCEPTION 'BG1_PROVIDER_ROLLBACK_LEAK' USING ERRCODE='P7996'; END IF;
END $provider_probe_clean$;
SELECT 'BG1_PROVIDER_ROLLBACK_PROBE_CLEAN' AS proof;
