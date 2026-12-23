-- CANDIDATE / NOT EXECUTED. READ ONLY preflight for a later, separate Go.
-- The catalog inventory of 2026-12-23 proves relations, columns and signatures.
-- It proves no rows, no function bodies and no state of Unsplash V9. This
-- query reads exactly these open facts. No personal column is returned.
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL search_path=pg_catalog;
SET LOCAL statement_timeout='20s';
WITH pin(source_id,sha,bytes) AS (VALUES
@DECEMBER_PINS@
), latest AS (
 SELECT batch_id,started_at FROM official_v3_at_production_private.watch_batches_v1 ORDER BY batch_id DESC LIMIT 1
)
SELECT jsonb_pretty(jsonb_build_object(
 'decision','STOP_UNTIL_REVIEWED_AND_SEPARATE_PO_GO',
 'bg1_alarm',public.official_v3_guard_alarm_status_v1()->>'status',
 'v7_present',to_regclass('official_v3_guard_private.bg1_prod_ch_at_source_rollback_v7') IS NOT NULL,
 'v9_unsplash_present',to_regclass('official_v3_guard_private.bg1_prod_unsplash_budget_v9') IS NOT NULL,
 'v10_present',to_regclass('official_v3_guard_private.bg1_prod_ch_at_source_v10') IS NOT NULL,
 'unknown_successors',(SELECT coalesce(jsonb_agg(c.relname ORDER BY c.relname),'[]'::jsonb) FROM pg_class c
  WHERE c.relnamespace='official_v3_guard_private'::regnamespace AND c.relkind='r' AND starts_with(c.relname::text,'bg1_prod_')
  AND c.relname::text NOT IN (SELECT known.name FROM (VALUES @KNOWN_BASELINES@) AS known(name))),
 'v8_catalog_digest',(SELECT encode(sha256(convert_to(catalog::text,'UTF8')),'hex')
  FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 WHERE singleton),
 'v8_catalog_equals_live',(SELECT catalog=official_v3_guard_private.catalog_status_v1()
  FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 WHERE singleton),
 'parent_function_drift',(SELECT coalesce(jsonb_agg(expected.signature),'[]'::jsonb) FROM (VALUES
@V8_PINS@
  ) AS expected(signature,body_sha)
  WHERE (SELECT encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') FROM pg_proc p
   WHERE p.oid=to_regprocedure(expected.signature)) IS DISTINCT FROM expected.body_sha),
 'method_head',(SELECT jsonb_build_object('revision',h.revision,'epoch',h.epoch,'status',h.status,
   'method_digest',h.method_digest,'package_digest',h.package_digest,
   'approval_mode',to_jsonb(h)->'approval_mode','approval_until',to_jsonb(h)->'approval_until')
  FROM official_v3_method_private.heads_v1 h WHERE h.method_id='jetnity-destination-primary-at-visa'),
 'december_originals',(SELECT jsonb_object_agg(pin.source_id,jsonb_build_object(
   'archived',body.source_id IS NOT NULL,'bytes_match',body.raw_bytes IS NOT DISTINCT FROM pin.bytes,
   'bmeia_asset_rule_applies',CASE WHEN pin.source_id='bmeia-bern-how-to-apply' AND body.source_id IS NOT NULL
    THEN official_v3_at_production_private.bmeia_theme_assets_v3(convert_from(body.raw_body,'UTF8'),convert_from(body.raw_body,'UTF8')) END))
  FROM pin LEFT JOIN official_v3_at_production_private.ch_source_http_bodies_v3 body
   ON body.source_id=pin.source_id AND body.raw_sha=pin.sha),
 'latest_batch',(SELECT jsonb_build_object('batch_id',latest.batch_id,'started_at',latest.started_at,
   'sources',(SELECT jsonb_object_agg(o.source_id,jsonb_build_object('http_status',o.http_status,'state',o.source_status,
     'december_exact',o.body_sha=pin.sha AND o.bytes=pin.bytes,'observed_at',o.observed_at))
    FROM official_v3_at_production_private.watch_observations_v1 o JOIN pin USING(source_id) WHERE o.batch_id=latest.batch_id))
  FROM latest),
 'v3_lane',jsonb_build_object(
  'qualifications',(SELECT count(*) FROM official_v3_at_production_private.ch_source_qualifications_v3),
  'originals',(SELECT count(*) FROM official_v3_at_production_private.ch_source_originals_v3),
  'owner_decisions',(SELECT count(*) FROM official_v3_at_production_private.ch_source_owner_decisions_v3),
  'facts',(SELECT count(*) FROM official_v3_at_production_private.ch_visa_facts_v3),
  'latest_publication_decision',(SELECT decision FROM official_v3_at_production_private.ch_visa_publication_v3 ORDER BY decision_seq DESC LIMIT 1),
  'renewal_holds',(SELECT count(*) FROM official_v3_at_production_private.ch_stage3_renewal_hold_v1)),
 'highest_fact_version',(SELECT max(v) FROM (
   SELECT max(version_id) AS v FROM official_v3_at_production_private.ch_visa_facts_v1
   UNION ALL SELECT max(version_id) FROM official_v3_at_production_private.ch_visa_facts_v2
   UNION ALL SELECT max(version_id) FROM official_v3_at_production_private.ch_visa_facts_v3) AS versions),
 'renewal_jobs',(SELECT coalesce(jsonb_agg(jsonb_build_object('job',jobname,'active',active) ORDER BY jobname),'[]'::jsonb)
  FROM cron.job WHERE jobname LIKE 'jetnity-at-production-source-%')
)) AS at_source_v4_preflight;
ROLLBACK;
