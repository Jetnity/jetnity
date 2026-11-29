-- UNEXECUTED read-only preflight. A wrong catalog raises PREFLIGHT_STOP.
-- It does not install anything. Hosted free space, WAL, backup and billing stay OFFEN.
BEGIN READ ONLY;
SET LOCAL statement_timeout = '5s';
DO $preflight$
BEGIN
  IF current_setting('server_version_num') NOT LIKE '17%' THEN
    RAISE EXCEPTION 'PREFLIGHT_STOP pg17_required' USING ERRCODE = '55000';
  END IF;
  IF current_user <> 'postgres' OR session_user <> 'postgres' THEN
    RAISE EXCEPTION 'PREFLIGHT_STOP role_refused' USING ERRCODE = '42501';
  END IF;
  IF to_regprocedure('public.official_v3_guard_alarm_status_v1()') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_STOP bg1_alarm_absent' USING ERRCODE = '55000';
  END IF;
  IF coalesce(pg_get_functiondef(to_regprocedure('public.official_v3_guard_alarm_status_v1()')), '')
     NOT LIKE '%official_v3_guard_private.alarm_status_v1()%' THEN
    RAISE EXCEPTION 'PREFLIGHT_STOP bg1_alarm_not_catalog_guard' USING ERRCODE = '55000';
  END IF;
  IF (public.official_v3_guard_alarm_status_v1()->>'status') IS DISTINCT FROM 'current' THEN
    RAISE EXCEPTION 'PREFLIGHT_STOP bg1_not_current' USING ERRCODE = '55000';
  END IF;
  IF to_regclass('official_v3_at_private.whole_originals_v2') IS NULL
     OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'at_whole_source_v2_complete')
     OR NOT EXISTS (
       SELECT 1 FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'official_v3_at_private' AND c.relname = 'whole_originals_v2'
         AND c.relrowsecurity AND c.relforcerowsecurity
     )
     OR NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'at_whole_originals_v2_immutable') THEN
    RAISE EXCEPTION 'PREFLIGHT_STOP v2_legacy_pin_changed' USING ERRCODE = '55000';
  END IF;
  IF to_regclass('official_v3_at_private.whole_originals_v3') IS NOT NULL
     OR to_regclass('official_v3_at_private.original_batches_v3') IS NOT NULL
     OR to_regclass('official_v3_at_private.original_batch_seals_v3') IS NOT NULL
     OR to_regclass('official_v3_at_private.original_revocations_v3') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.intake_batch_v3(text,bytea,bytea,bytea,bytea,bytea,bytea,bytea,bytea,bytea,bytea)') IS NOT NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_STOP v3_already_present' USING ERRCODE = '55000';
  END IF;
  IF to_regclass('jetnity_source_dispatch_private.observations_v1') IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM pg_constraint
       WHERE conname = 'observations_v1_check' AND pg_get_constraintdef(oid) LIKE '%1048576%'
     ) THEN
    RAISE EXCEPTION 'PREFLIGHT_STOP dispatcher_capacity_pin_not_in_this_catalog' USING ERRCODE = '55000';
  END IF;
END
$preflight$;
SELECT 'PREFLIGHT_PASS' AS result,
  7756026::bigint AS logical_original_bytes,
  5801920::integer AS sgk_bytes,
  340857::integer AS dispatcher_k4_03_duplicate_retained_bytes,
  8096883::bigint AS logical_bytes_with_retained_duplicate,
  'planning_arithmetic_not_a_hosted_measurement'::text AS capacity_note,
  'OFFEN'::text AS hosted_wal_backup_billing;
ROLLBACK;
