-- UNEXECUTED read-only postcheck. Run only after a separate install go, inside READ ONLY.
-- It does not decide a legal pass. expected_total_bytes is the ten-pin sum 7756026.
BEGIN READ ONLY;
SET LOCAL statement_timeout = '5s';
SELECT count(*) AS originals,
  coalesce(sum(body_bytes), 0) AS total_bytes,
  count(*) = 10 AND coalesce(sum(body_bytes), 0) = 7756026 AS ten_pin_bytes_match,
  (SELECT count(*) FROM official_v3_at_private.original_batch_seals_v3) AS seals,
  (SELECT count(*) FROM official_v3_at_private.original_revocations_v3) AS revocations,
  (SELECT total_bytes FROM official_v3_at_private.original_batch_seals_v3 LIMIT 1) AS sealed_bytes
FROM official_v3_at_private.whole_originals_v3;
ROLLBACK;
