-- CANDIDATE / UNAPPLIED withdrawal. Append-only hold for the V4 lane and the
-- shared renewal lane. No DROP, DELETE or TRUNCATE. V8, V10 and all rows stay.
-- The session must set jetnity.at_source_v4_withdrawal first.
BEGIN;
SET LOCAL search_path=pg_catalog;
SET LOCAL statement_timeout='20s';
SET LOCAL lock_timeout='3s';
DO $v4_withdraw$
BEGIN
 IF current_setting('jetnity.at_source_v4_withdrawal',true) IS DISTINCT FROM
    'production:qscbgcdmivbbnzrcyegn:AT-SOURCE-V4-WITHDRAWAL'
 OR session_user<>'postgres' OR current_user<>session_user
 OR to_regclass('official_v3_guard_private.bg1_prod_ch_at_source_v10') IS NULL
 THEN RAISE EXCEPTION 'AT_SOURCE_V4_WITHDRAWAL_PREDECESSOR_STOP' USING ERRCODE='P7997'; END IF;
 PERFORM pg_advisory_xact_lock(771112,1);
 PERFORM pg_advisory_xact_lock(771112,2);
 PERFORM pg_advisory_xact_lock(771112,34);
 INSERT INTO official_v3_at_production_private.ch_visa_publication_v4(decision) VALUES('hold');
 -- The Stage 3 withdrawal may already have written the shared hold.
 INSERT INTO official_v3_at_production_private.ch_stage3_renewal_hold_v1(reason)
 SELECT 'append_only_withdrawal'
 WHERE NOT EXISTS(SELECT 1 FROM official_v3_at_production_private.ch_stage3_renewal_hold_v1);
 IF (SELECT decision FROM official_v3_at_production_private.ch_visa_publication_v4 ORDER BY decision_seq DESC LIMIT 1) IS DISTINCT FROM 'hold'
 OR NOT EXISTS(SELECT 1 FROM official_v3_at_production_private.ch_stage3_renewal_hold_v1)
 OR public.jetnity_source_bound_at_visa_v1('CH')->>'status' IS DISTINCT FROM 'unavailable'
 THEN RAISE EXCEPTION 'AT_SOURCE_V4_WITHDRAWAL_INCOMPLETE' USING ERRCODE='P7997'; END IF;
END $v4_withdraw$;
ROLLBACK;
SELECT 'AT_SOURCE_V4_WITHDRAWAL_REHEARSAL_ROLLED_BACK' AS proof;
