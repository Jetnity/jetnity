-- Rueckt den Kontrollkopf der Generation 6 in den aktuellen 5-Minuten-Slot.
-- Die Generation bleibt 6. required_generation von V9 wird dadurch nicht erreicht.
-- Ohne diesen Schritt schreibt der naechste echte audit_v1 eine Luecke.

DO $unsplash_test_frisch$
DECLARE
  rest interval;
  jetzt timestamptz;
  anfang timestamptz;
  beweis timestamptz;
  ende timestamptz;
  faellig timestamptz;
  anker timestamptz := timestamptz '2000-01-01 00:00:00+00';
  zeilen integer;
BEGIN
  IF current_setting('jetnity.unsplash_test_komposition', true) IS DISTINCT FROM 'nur-test' THEN
    RAISE EXCEPTION 'UNSPLASH_TEST_KOMPOSITION_VERBOTEN' USING ERRCODE = 'P7996';
  END IF;
  rest := date_bin(interval '5 minutes', clock_timestamp(), anker)
    + interval '5 minutes' - clock_timestamp();
  IF rest < interval '45 seconds' THEN
    PERFORM pg_sleep(extract(epoch FROM rest) + 0.3);
  END IF;
  jetzt := clock_timestamp();
  ende := jetzt;
  anfang := ende - interval '1 second';
  beweis := anfang + interval '500 milliseconds';
  faellig := date_bin(interval '5 minutes', anfang, anker);
  UPDATE official_v3_guard_private.runs_v1 SET
    due_at = faellig,
    started_at = anfang,
    proof_started_at = beweis,
    finished_at = ende
  WHERE outcome = 'complete' AND generation = 6;
  GET DIAGNOSTICS zeilen = ROW_COUNT;
  IF zeilen IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION 'UNSPLASH_TEST_KONTROLLKOPF' USING ERRCODE = 'P7996';
  END IF;
  UPDATE official_v3_guard_private.state_v1 SET
    last_due = faellig,
    last_started = anfang,
    last_proof_started = beweis,
    last_finished = ende,
    last_observed = ende,
    valid_until = faellig + interval '5 minutes 30 seconds'
  WHERE singleton AND generation = 6 AND incident_generation = resumed_generation;
  GET DIAGNOSTICS zeilen = ROW_COUNT;
  IF zeilen IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION 'UNSPLASH_TEST_KONTROLLKOPF' USING ERRCODE = 'P7996';
  END IF;
  PERFORM official_v3_guard_private.check_control_v1();
END
$unsplash_test_frisch$;
