-- CANDIDATE / NOT EXECUTED. READ ONLY readback for a later, separate Go.
-- Reports every deviation from V8 with its class and the exact values the
-- contract still lacks. A class is a label: it accepts nothing. The result is
-- evidence for a review, not an approval. Reads catalog metadata, the V8 baseline
-- and three guard counters. No user, traveller or owner operation row is read.
-- Run the unchanged file as postgres in one session. Any error means STOP.
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL search_path=pg_catalog;
SET LOCAL statement_timeout='20s';
SET LOCAL lock_timeout='3s';
SET LOCAL idle_in_transaction_session_timeout='25s';
-- Stops before the first call into project code unless the context is read-only
-- and the only project function called is still the reviewed, STABLE body.
DO $preflight_gate$
BEGIN
 IF current_setting('transaction_read_only')<>'on'
 OR current_setting('transaction_isolation')<>'repeatable read'
 OR session_user<>'postgres' OR current_user<>session_user
 OR current_setting('server_version_num')::integer/10000<>17
 THEN RAISE EXCEPTION 'BG1_PROVIDER_PREFLIGHT_CONTEXT' USING ERRCODE='P7996'; END IF;
 IF to_regclass('official_v3_guard_private.bg1_prod_ch_at_stage3_v8') IS NULL
 OR NOT EXISTS(SELECT 1 FROM pg_proc p
  WHERE p.oid=to_regprocedure('official_v3_guard_private.catalog_status_v1()')
  AND p.provolatile='s' AND 'search_path=pg_catalog'=ANY(p.proconfig)
  AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='@CATALOG_PIN@')
 THEN RAISE EXCEPTION 'BG1_PROVIDER_PREFLIGHT_CATALOG_FUNCTION' USING ERRCODE='P7996'; END IF;
END $preflight_gate$;
WITH contract AS MATERIALIZED (
 SELECT $contract$@CONTRACT_TEXT@$contract$::jsonb AS doc
), provider_object(identity) AS (VALUES
@PROVIDER_OBJECTS@
), jetnity_schema(name) AS (VALUES
@JETNITY_SCHEMAS@
), jetnity_public(name) AS (VALUES
@JETNITY_PUBLIC@
), base AS MATERIALIZED (
 SELECT v8.catalog AS pinned,official_v3_guard_private.catalog_status_v1() AS live
 FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 v8 WHERE v8.singleton
), deviation AS MATERIALIZED (
 SELECT coalesce(o.key,n.key) AS key,o.value AS pinned,
  CASE WHEN o.key IS NULL THEN 'added' WHEN n.key IS NULL THEN 'removed' ELSE 'changed' END AS state
 FROM (SELECT e.key,e.value FROM base CROSS JOIN LATERAL jsonb_each(base.pinned) AS e) AS o
 FULL JOIN (SELECT e.key,e.value FROM base CROSS JOIN LATERAL jsonb_each(base.live) AS e) AS n ON n.key=o.key
 WHERE o.value IS DISTINCT FROM n.value
), consumer AS MATERIALIZED (
 SELECT coalesce(o.value->>'oid',n.value->>'oid') AS object_oid,o.value AS pinned,n.value AS live,
  CASE WHEN o.value IS NULL THEN 'added' WHEN n.value IS NULL THEN 'removed'
   WHEN o.value IS DISTINCT FROM n.value THEN 'changed' ELSE 'equal' END AS state
 FROM (SELECT e.value FROM base CROSS JOIN LATERAL jsonb_array_elements(base.pinned#>'{@TRANSPORT_KEY@,native,stored_transport_consumers}') AS e(value)) AS o
 FULL JOIN (SELECT e.value FROM base CROSS JOIN LATERAL jsonb_array_elements(base.live#>'{@TRANSPORT_KEY@,native,stored_transport_consumers}') AS e(value)) AS n
  ON n.value->>'oid'=o.value->>'oid'
), named(scope,key,state,object) AS (
 SELECT 'catalog',d.key,d.state,CASE split_part(d.key,':',1)
   WHEN 'function' THEN (d.pinned->>'oid')::oid::regprocedure::text
   WHEN 'relation' THEN (d.pinned->>'oid')::oid::regclass::text
   WHEN 'attribute' THEN (d.pinned->>'attrelid')::oid::regclass::text
   WHEN 'constraint' THEN (d.pinned->>'conrelid')::oid::regclass::text
   WHEN 'trigger' THEN (d.pinned->>'tgrelid')::oid::regclass::text
   WHEN 'policy' THEN (d.pinned->>'polrelid')::oid::regclass::text
   WHEN 'default' THEN (d.pinned->>'adrelid')::oid::regclass::text
   WHEN 'index' THEN (d.pinned->>'indexrelid')::oid::regclass::text
   WHEN 'namespace' THEN (d.pinned->>'nspname')||'.*' END
 FROM deviation d
 UNION ALL SELECT 'transport_consumer',c.object_oid,c.state,c.object_oid::oid::regprocedure::text
 FROM consumer c WHERE c.state<>'equal'
), classified AS (
 SELECT named.scope,named.key,named.state,named.object,CASE
   WHEN named.state='added' OR named.object IS NULL THEN 'UNCLASSIFIED'
   WHEN named.object IN (SELECT p.identity FROM provider_object p) THEN 'PROVIDER_MANAGED'
   WHEN split_part(named.object,'.',1) IN (SELECT j.name FROM jetnity_schema j)
    OR split_part(named.object,'(',1) IN (SELECT 'public.'||j.name FROM jetnity_public j) THEN 'JETNITY_MANAGED'
   ELSE 'UNCLASSIFIED' END AS class
 FROM named
), transport_path(path) AS (
 SELECT 'native.'||k FROM base CROSS JOIN LATERAL jsonb_object_keys(
   (base.pinned#>'{@TRANSPORT_KEY@,native}')||(base.live#>'{@TRANSPORT_KEY@,native}')) AS k
  WHERE base.pinned#>ARRAY['@TRANSPORT_KEY@','native',k] IS DISTINCT FROM base.live#>ARRAY['@TRANSPORT_KEY@','native',k]
 UNION ALL SELECT k FROM base CROSS JOIN LATERAL jsonb_object_keys(
   (base.pinned->'@TRANSPORT_KEY@')||(base.live->'@TRANSPORT_KEY@')) AS k
  WHERE k<>'native' AND base.pinned#>ARRAY['@TRANSPORT_KEY@',k] IS DISTINCT FROM base.live#>ARRAY['@TRANSPORT_KEY@',k]
), target AS (
 SELECT t.oid,c.pinned,c.live
 FROM (SELECT to_regprocedure(contract.doc#>>'{object,identity}')::oid AS oid FROM contract) AS t
 LEFT JOIN consumer c ON c.object_oid=t.oid::text
)
SELECT jsonb_pretty(jsonb_build_object(
 'decision','STOP_UNTIL_REVIEWED_AND_SEPARATE_PO_GO',
 'contract_digest','@CONTRACT_DIGEST@',
 'v7_present',to_regclass('official_v3_guard_private.bg1_prod_ch_at_source_rollback_v7') IS NOT NULL,
 'unknown_successors',(SELECT coalesce(jsonb_agg(c.relname ORDER BY c.relname),'[]'::jsonb) FROM pg_class c
  WHERE c.relnamespace='official_v3_guard_private'::regnamespace AND c.relkind='r' AND starts_with(c.relname::text,'bg1_prod_')
  AND c.relname::text NOT IN (SELECT known.name FROM (VALUES @KNOWN_BASELINES@) AS known(name))),
 'parent_function_drift',(SELECT coalesce(jsonb_agg(expected.signature),'[]'::jsonb) FROM (VALUES
@V8_PINS@
  ) AS expected(signature,body_sha)
  WHERE (SELECT encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') FROM pg_proc p
   WHERE p.oid=to_regprocedure(expected.signature)) IS DISTINCT FROM expected.body_sha),
 'guard_state',(SELECT jsonb_build_object('generation',s.generation,'incident_generation',s.incident_generation,
   'resumed_generation',s.resumed_generation,'incident_open',s.incident_generation>s.resumed_generation) FROM official_v3_guard_private.state_v1 s WHERE s.singleton),
 'expected_keys',(SELECT count(*) FROM base CROSS JOIN LATERAL jsonb_object_keys(base.pinned)),
 'actual_keys',(SELECT count(*) FROM base CROSS JOIN LATERAL jsonb_object_keys(base.live)),
 'deviating_keys',(SELECT count(*) FROM deviation),
 'deviations',(SELECT coalesce(jsonb_agg(to_jsonb(shown) ORDER BY shown.scope,shown.key),'[]'::jsonb)
  FROM (SELECT * FROM classified ORDER BY scope,key LIMIT 100) AS shown),
 'transport_paths_changed',(SELECT coalesce(jsonb_agg(p.path ORDER BY p.path),'[]'::jsonb) FROM transport_path p),
 'changed_fields',(SELECT coalesce(jsonb_agg(f.key ORDER BY f.key),'[]'::jsonb) FROM target
  CROSS JOIN LATERAL jsonb_object_keys(target.pinned||target.live) AS f(key)
  WHERE target.pinned->f.key IS DISTINCT FROM target.live->f.key),
 'contract_values',(SELECT jsonb_build_object(
   'guardIncidentGeneration',(SELECT s.incident_generation FROM official_v3_guard_private.state_v1 s WHERE s.singleton),
   'unchanged',jsonb_build_object('owner',pg_get_userbyid((target.live->>'proowner')::oid),'acl',target.live->'proacl',
    'securityDefiner',target.live->'prosecdef','language',(SELECT l.lanname FROM pg_language l WHERE l.oid=(target.live->>'prolang')::oid)),
   'predecessor',jsonb_build_object('catalogSha256',(SELECT encode(sha256(convert_to(base.pinned::text,'UTF8')),'hex') FROM base),
    'elementSha256',encode(sha256(convert_to(target.pinned::text,'UTF8')),'hex'),
    'definitionSha256',target.pinned->'definition','proconfig',target.pinned->'proconfig'),
   'successor',jsonb_build_object('elementSha256',encode(sha256(convert_to(target.live::text,'UTF8')),'hex'),
    'definitionSha256',target.live->'definition','proconfig',target.live->'proconfig')) FROM target),
 'pinned_definition_text','NOT_AVAILABLE_DIGEST_ONLY',
 'pinned_element',(SELECT target.pinned FROM target),
 'live_element',(SELECT target.live FROM target),
 'live_definition',(SELECT pg_get_functiondef(target.oid) FROM target)
)) AS bg1_provider_preflight;
ROLLBACK;
