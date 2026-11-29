-- UNEXECUTED read-only preflight. No CREATE, no INSERT, no UPDATE, no DELETE.
-- Run only in an already authorized postgres session. Do not install from this file.
BEGIN READ ONLY;
SET LOCAL statement_timeout = '5s';
SELECT current_setting('server_version_num') AS server_version_num,
  current_user AS current_user_name,
  to_regclass('official_v3_at_private.whole_originals_v2') IS NOT NULL AS v2_present,
  to_regclass('official_v3_at_private.whole_originals_v3') IS NULL AS v3_absent,
  to_regclass('jetnity_source_dispatch_private.observations_v1') IS NOT NULL AS dispatcher_present,
  to_regprocedure('public.official_v3_guard_alarm_status_v1()') IS NOT NULL AS guard_present;
ROLLBACK;
