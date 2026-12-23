-- CANDIDATE / NOT EXECUTED. READ ONLY shape after a separately approved commit.
-- The file itself is no evidence. The guard must stay unavailable until the
-- next natural full proof.
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL search_path=pg_catalog;
SET LOCAL statement_timeout='20s';
SELECT jsonb_pretty(jsonb_build_object(
 'v10_present',to_regclass('official_v3_guard_private.bg1_prod_ch_at_source_v10') IS NOT NULL,
 'v7_present',to_regclass('official_v3_guard_private.bg1_prod_ch_at_source_rollback_v7') IS NOT NULL,
 'source_digest_match',(SELECT source_digest='12dd861251695a5f69cf49cd388b8e10a1ba0fda8c45e581e45d775f89bc9a41' FROM official_v3_guard_private.bg1_prod_ch_at_source_v10 WHERE singleton),
 'v10_catalog_equals_live',(SELECT catalog=official_v3_guard_private.catalog_status_v1() FROM official_v3_guard_private.bg1_prod_ch_at_source_v10 WHERE singleton),
 'required_generation',(SELECT required_generation FROM official_v3_guard_private.bg1_prod_ch_at_source_v10 WHERE singleton),
 'current_generation',(SELECT generation FROM official_v3_guard_private.state_v1 WHERE singleton),
 'bg1_alarm',public.official_v3_guard_alarm_status_v1()->>'status',
 'qualifications_v4',(SELECT count(*) FROM official_v3_at_production_private.ch_source_qualifications_v4),
 'owner_decisions_v4',(SELECT count(*) FROM official_v3_at_production_private.ch_source_owner_decisions_v4),
 'renewal_go_v4',(SELECT count(*) FROM official_v3_at_production_private.ch_renewal_go_v4),
 'facts_v4',(SELECT count(*) FROM official_v3_at_production_private.ch_visa_facts_v4),
 'publication_v4',(SELECT count(*) FROM official_v3_at_production_private.ch_visa_publication_v4),
 'renewal_holds',(SELECT count(*) FROM official_v3_at_production_private.ch_stage3_renewal_hold_v1)
)) AS at_source_v4_readback;
ROLLBACK;
