-- DISPOSABLE TEST SUBSTITUTION. Not the runtime contract and not a hosted script.
-- It refuses unless the session explicitly opts into the synthetic fixture.
-- The work URL, byte length and retrieval time stay. Only the digest and provenance change,
-- and only to values that are not the work digests. The 7756026 byte seal in seal_batch_v3 stays.
BEGIN;
DO $guard$
BEGIN
  IF current_setting('official_truth.v3_synthetic_test', true) IS DISTINCT FROM 'disposable-pg17-not-a-work-original' THEN
    RAISE EXCEPTION 'SYNTHETIC_SUBSTITUTION_REFUSED' USING ERRCODE = '42501';
  END IF;
  IF to_regclass('pg_temp.synthetic_pin_v3') IS NULL THEN
    RAISE EXCEPTION 'SYNTHETIC_PIN_TABLE_MISSING' USING ERRCODE = '23514';
  END IF;
  IF (SELECT count(*) FROM pg_temp.synthetic_pin_v3) <> 10
     OR EXISTS (
       SELECT 1 FROM pg_temp.synthetic_pin_v3 s
       JOIN official_v3_at_private.original_pins_v3 p ON p.evidence_id = s.evidence_id
       WHERE s.body_digest = p.body_digest OR s.body_digest !~ '^[0-9a-f]{64}$'
     ) THEN
    RAISE EXCEPTION 'SYNTHETIC_PIN_MATCHES_WORK_PIN' USING ERRCODE = '23514';
  END IF;
END
$guard$;
ALTER TABLE official_v3_at_private.original_pins_v3 DROP CONSTRAINT original_pins_v3_provenance;
ALTER TABLE official_v3_at_private.original_pins_v3 DISABLE TRIGGER original_pins_v3_immutable;
UPDATE official_v3_at_private.original_pins_v3 p
SET body_digest = s.body_digest,
    provenance = 'synthetic_test_fixture'
FROM pg_temp.synthetic_pin_v3 s
WHERE s.evidence_id = p.evidence_id;
ALTER TABLE official_v3_at_private.original_pins_v3 ENABLE TRIGGER original_pins_v3_immutable;
ALTER TABLE official_v3_at_private.original_pins_v3
  ADD CONSTRAINT original_pins_v3_provenance CHECK (provenance = 'synthetic_test_fixture');
CREATE OR REPLACE FUNCTION official_v3_at_private.manifest_seal_value_v3() RETURNS text
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog AS $sealvalue$
  SELECT 'synthetic-manifest-not-the-work-archive'::text;
$sealvalue$;
CREATE OR REPLACE FUNCTION official_v3_at_private.manifest_accepted_v3() RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog AS $manifest$
  SELECT count(*) = 10
    AND bool_and(provenance = 'synthetic_test_fixture')
    AND bool_and(body_digest <> 'f55a096ce8bbe3b02a6eab67a382bbeee1d6f35038a2a4dd534d4aeba40fcfa2')
  FROM official_v3_at_private.original_pins_v3;
$manifest$;
COMMIT;
