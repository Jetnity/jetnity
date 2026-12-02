-- UNEXECUTED read-only readback for after read_at_v1 is installed.
-- It calls the same adapter the candidate installs. It does not contain a second fact query
-- and it does not name whole_originals_v3. Before that function exists, this file fails closed.
-- statement_timeout stays 5 seconds.
BEGIN READ ONLY;
SET LOCAL statement_timeout = '5s';
SELECT read_window.passport, read_window.as_of,
  official_v3_throughput_read_private.read_at_v1(read_window.passport, read_window.as_of) AS reading
FROM (VALUES
  ('CH'::text, timestamptz '2026-11-29 00:00:00+00'),
  ('DE'::text, timestamptz '2026-11-29 00:00:00+00'),
  ('AT'::text, timestamptz '2026-11-29 00:00:00+00'),
  ('CH'::text, timestamptz '2026-11-17 14:03:34.493743+00'),
  ('CH'::text, timestamptz '2026-11-23 08:27:03.172132+00')
) AS read_window(passport, as_of);
ROLLBACK;
