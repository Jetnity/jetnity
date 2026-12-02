-- Zertifikate aus den echten Fingerprints. Kein Stub, kein direkter Vollnachweis.

DO $unsplash_test_zertifikat$
DECLARE
  komponente text;
  digest text;
BEGIN
  IF current_setting('jetnity.unsplash_test_komposition', true) IS DISTINCT FROM 'nur-test' THEN
    RAISE EXCEPTION 'UNSPLASH_TEST_KOMPOSITION_VERBOTEN' USING ERRCODE = 'P7996';
  END IF;
  PERFORM set_config('timezone', 'UTC', false);
  PERFORM set_config('datestyle', 'ISO, YMD', false);
  UPDATE official_v3_result_private.binding_v1
    SET state_certificate = official_v3_result_private.state_fingerprint_v1()
    WHERE singleton;
  PERFORM official_v3_result_private.assert_history_v1();
  FOREACH komponente IN ARRAY ARRAY['hma','s1','jobs'] LOOP
    digest := official_v3_guard_private.content_digest_v1(komponente);
    INSERT INTO official_v3_guard_private.certificate_history_v1 (
      component, generation, before_digest, after_digest, predecessor_hash, recorded_at, entry_hash
    ) VALUES (
      komponente, 1, NULL, digest, NULL, clock_timestamp(), repeat('a', 64)
    );
    UPDATE official_v3_guard_private.certificate_history_v1 AS eintrag
      SET entry_hash = encode(sha256(convert_to(
        'bg1-certificate:v1:' || (to_jsonb(eintrag) - 'entry_hash')::text, 'UTF8')), 'hex')
      WHERE eintrag.component = komponente AND eintrag.generation = 1;
    INSERT INTO official_v3_guard_private.certificates_v1 (component, generation, digest)
    VALUES (komponente, 1, digest);
  END LOOP;
  PERFORM official_v3_guard_private.check_certificates_v1();
  PERFORM official_v3_guard_private.check_hma_v1();
  PERFORM official_v3_guard_private.check_s1_v1();
  PERFORM official_v3_guard_private.check_jobs_v1();
  PERFORM official_v3_guard_private.check_hrs_v1();
  PERFORM official_v3_guard_private.check_retirements_v1();
END
$unsplash_test_zertifikat$;
