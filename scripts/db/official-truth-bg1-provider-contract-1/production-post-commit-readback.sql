-- CANDIDATE / NOT EXECUTED. READ ONLY shape after a separately approved commit.
-- Run it once after the commit and again after the next natural full proof.
-- It never resumes: that stays with the Owner session (AAL2) and
-- public.official_v3_guard_resume_v1.
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL search_path=pg_catalog;
SET LOCAL statement_timeout='20s';
SELECT jsonb_pretty(jsonb_build_object(
 'v7_present',to_regclass('official_v3_guard_private.bg1_prod_ch_at_source_rollback_v7') IS NOT NULL,
 'contract_digest_match',p.contract_digest='45f5c37d82a044fd6f33a87452c09863a512476bbfb2855bd6c16d231220df99'
  AND encode(sha256(convert_to(p.contract_text,'UTF8')),'hex')=p.contract_digest,
 'v8_catalog_digest_match',p.predecessor_catalog_digest=(SELECT encode(sha256(convert_to(v8.catalog::text,'UTF8')),'hex')
  FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 v8 WHERE v8.singleton),
 'catalog_equals_live',p.catalog=official_v3_guard_private.catalog_status_v1(),
 'provider_definition_match',(SELECT encode(sha256(convert_to(pg_get_functiondef(f.oid),'UTF8')),'hex') FROM pg_proc f
  WHERE f.oid=to_regprocedure(p.contract_text::jsonb#>>'{object,identity}'))
  =p.contract_text::jsonb#>>'{change,successor,definitionSha256}',
 'required_generation',p.required_generation,
 'current_generation',s.generation,
 'incident_generation',s.incident_generation,
 'resumed_generation',s.resumed_generation,
 'fresh_full_proof',s.generation>=p.required_generation AND s.last_proof_started>=p.proof_not_before
  AND EXISTS(SELECT 1 FROM official_v3_guard_private.runs_v1 run WHERE run.outcome='complete'
   AND run.generation=s.generation AND run.incident_generation=s.incident_generation
   AND run.proof_started_at=s.last_proof_started),
 'owner_resume_required',s.incident_generation>s.resumed_generation,
 'bg1_alarm',public.official_v3_guard_alarm_status_v1()->>'status'
)) AS bg1_provider_readback
FROM official_v3_guard_private.bg1_prod_provider_change_inc109_v11 p CROSS JOIN official_v3_guard_private.state_v1 s WHERE p.singleton AND s.singleton;
ROLLBACK;
