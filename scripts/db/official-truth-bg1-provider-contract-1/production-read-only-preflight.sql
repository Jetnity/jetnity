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
  AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='aaf93dcd12350720cac4ce76e557043908760034d353851e9de6c6094bea3086')
 THEN RAISE EXCEPTION 'BG1_PROVIDER_PREFLIGHT_CATALOG_FUNCTION' USING ERRCODE='P7996'; END IF;
END $preflight_gate$;
WITH contract AS MATERIALIZED (
 SELECT $contract${"schema":"jetnity.bg1-provider-change-contract","contractName":"BG1 Provider Change Contract V1","contractId":"BG1-PROVIDER-INC109","contractVersion":1,"status":"CANDIDATE_UNAPPLIED","successorBaseline":{"version":"BG1 V11","table":"official_v3_guard_private.bg1_prod_provider_change_inc109_v11"},"incident":{"number":109,"supportTicket":"SU-597069","expectedKeys":8472,"actualKeys":8472,"deviatingKeys":1,"guardIncidentGeneration":109},"object":{"identity":"extensions.grant_pg_net_access()","classification":"PROVIDER_MANAGED","catalogKey":"transport:production_http_id_allocator_v4","catalogPath":["native","stored_transport_consumers"]},"unchanged":{"owner":"supabase_admin","acl":["=X/supabase_admin","supabase_admin=X*/supabase_admin","dashboard_user=X/supabase_admin","postgres=X*/supabase_admin"],"securityDefiner":false,"language":"plpgsql"},"change":{"operation":"CREATE OR REPLACE FUNCTION","fields":["definition","proconfig"],"predecessor":{"baseline":"official_v3_guard_private.bg1_prod_ch_at_stage3_v8","catalogSha256":"27e80e7265cf64a0b9cdb55fabb235ec2361de8ee94d242f2a069cd87d20e1d0","elementSha256":"4198aa67d156520140012f4e87b6549379ad6da96159c0438c898dda153a0fbb","definitionSha256":"e38c4060751c9695123350596f1cb0d0c943015f3267a2a455d8efe02c711184","definitionTextAvailable":false,"proconfig":["search_path=\"\""]},"successor":{"elementSha256":"1b2ae0d0ad9585e6a97a732ae0e90d18577c5cb514f6b126bccb35756964f102","definitionSha256":"5fabbc974bd72f16ccdc5a57c5237554774222c6d85d3a25895e1b0390f24b54","definitionReviewReference":"https://github.com/Jetnity/jetnity/issues/1319#issuecomment-8036410897","proconfig":["search_path=pg_catalog, pg_temp"]}},"evidence":[{"source":"Supabase Support, SU-597069","receivedAt":"2026-12-24T09:24:00+01:00","transmittedBy":"TL-Auftrag Jetnity Hauptplan 112","originalInRepository":false,"originalSha256":"d9be115fb68eab8fad10dee164bc71d0e700789a24f57bcf4bd00566efd2811c","originalReviewReference":"https://github.com/Jetnity/jetnity/issues/1319#issuecomment-8036410897","statement":"Vorgesehene plattformverwaltete Sicherheitshärtung per CREATE OR REPLACE FUNCTION. Eigentümer und Rechte unverändert. search_path = pg_catalog, pg_temp soll unverändert bleiben.","authorizes":[]}],"requiredApprovals":[{"role":"TECHNICAL_LEAD","scope":"CONTRACT_REVIEW"},{"role":"PRODUCT_OWNER","scope":"PRODUCTION_INSTALL"}],"approvalMaxAgeHours":24}$contract$::jsonb AS doc
), provider_object(identity) AS (VALUES
  ('extensions.grant_pg_net_access()'),
  ('auth.uid()'),
  ('auth.jwt()'),
  ('auth.role()'),
  ('auth.users'),
  ('auth.sessions')
), jetnity_schema(name) AS (VALUES
  ('jetnity_ot_auth'),
  ('official_v3_method_private'),
  ('official_v3_method_api'),
  ('official_v3_intake_private'),
  ('official_v3_intake_api'),
  ('official_v3_jobs_private'),
  ('official_v3_jobs_api'),
  ('official_v3_result_private'),
  ('official_v3_result_api'),
  ('official_v3_guard_private'),
  ('jetnity_reporting'),
  ('jetnity_cms_private'),
  ('jetnity_marketing_private'),
  ('jetnity_weather_private'),
  ('official_v3_at_production_private'),
  ('jetnity_pgnet_allocator_private')
), jetnity_public(name) AS (VALUES
  ('aktuelle_rolle'),
  ('aktuelles_admin_aal2'),
  ('hat_rolle_mindestens'),
  ('profil_kerndaten_aus_auth'),
  ('profil_rollenwechsel_pruefen'),
  ('rollenrang'),
  ('darf_konten_verwalten'),
  ('profil_autoritaet_integritaet_pruefen_v1'),
  ('official_v3_method_stage_draft_v1'),
  ('official_v3_method_approve_v1'),
  ('official_v3_method_revoke_v1'),
  ('official_v3_method_confirm_operation_v1'),
  ('official_v3_guard_review_v1'),
  ('official_v3_guard_retire_v1'),
  ('official_v3_guard_resume_v1'),
  ('official_v3_guard_confirm_v1'),
  ('official_v3_guard_alarm_status_v1'),
  ('jetnity_bg1_alarm_kind_v2'),
  ('admin_account_counts_v1'),
  ('admin_cms_inspiration_command_v1'),
  ('admin_cms_inspiration_read_v1'),
  ('admin_cms_inspiration_confirm_v1'),
  ('cms_inspiration_published_v1'),
  ('admin_marketing_drafts_apply_v1'),
  ('admin_marketing_drafts_read_v1'),
  ('darf_inhalte_moderieren'),
  ('reisewetter_reservieren_v1'),
  ('jetnity_source_bound_at_visa_v1'),
  ('official_v3_at_ch_source_approve_v3'),
  ('official_v3_at_ch_source_confirm_v3'),
  ('profiles'),
  ('saved_offers')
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
 FROM (SELECT e.value FROM base CROSS JOIN LATERAL jsonb_array_elements(base.pinned#>'{transport:production_http_id_allocator_v4,native,stored_transport_consumers}') AS e(value)) AS o
 FULL JOIN (SELECT e.value FROM base CROSS JOIN LATERAL jsonb_array_elements(base.live#>'{transport:production_http_id_allocator_v4,native,stored_transport_consumers}') AS e(value)) AS n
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
   (base.pinned#>'{transport:production_http_id_allocator_v4,native}')||(base.live#>'{transport:production_http_id_allocator_v4,native}')) AS k
  WHERE base.pinned#>ARRAY['transport:production_http_id_allocator_v4','native',k] IS DISTINCT FROM base.live#>ARRAY['transport:production_http_id_allocator_v4','native',k]
 UNION ALL SELECT k FROM base CROSS JOIN LATERAL jsonb_object_keys(
   (base.pinned->'transport:production_http_id_allocator_v4')||(base.live->'transport:production_http_id_allocator_v4')) AS k
  WHERE k<>'native' AND base.pinned#>ARRAY['transport:production_http_id_allocator_v4',k] IS DISTINCT FROM base.live#>ARRAY['transport:production_http_id_allocator_v4',k]
), target AS (
 SELECT t.oid,c.pinned,c.live
 FROM (SELECT to_regprocedure(contract.doc#>>'{object,identity}')::oid AS oid FROM contract) AS t
 LEFT JOIN consumer c ON c.object_oid=t.oid::text
)
SELECT jsonb_pretty(jsonb_build_object(
 'decision','STOP_UNTIL_REVIEWED_AND_SEPARATE_PO_GO',
 'contract_digest','f315fce8a58ae6f0da68d67b1d880b244095313d1f19b0558188fa564895d40e',
 'v7_present',to_regclass('official_v3_guard_private.bg1_prod_ch_at_source_rollback_v7') IS NOT NULL,
 'unknown_successors',(SELECT coalesce(jsonb_agg(c.relname ORDER BY c.relname),'[]'::jsonb) FROM pg_class c
  WHERE c.relnamespace='official_v3_guard_private'::regnamespace AND c.relkind='r' AND starts_with(c.relname::text,'bg1_prod_')
  AND c.relname::text NOT IN (SELECT known.name FROM (VALUES ('bg1_prod_ch_at_qualified_v5'),('bg1_prod_ch_at_source_v6'),('bg1_prod_ch_at_stage3_v8')) AS known(name))),
 'parent_function_drift',(SELECT coalesce(jsonb_agg(expected.signature),'[]'::jsonb) FROM (VALUES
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
