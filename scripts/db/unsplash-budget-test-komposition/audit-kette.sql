-- Kontrollgeschichte fuer check_control_v1, bevor gesund.sql die V8-Zeile schreibt.
-- Generation 6 liegt in der Vergangenheit. Sie ist nicht der V9-Vollnachweis.
-- audit-frisch.sql rueckt nur diesen Kontrollkopf in den aktuellen Slot.

DO $unsplash_test_kette$
DECLARE
  nummer integer;
  anfang timestamptz;
  ende timestamptz;
  beweis timestamptz;
  faellig timestamptz;
  basis timestamptz := timestamptz '2026-11-01 00:00:01+00';
  anker timestamptz := timestamptz '2000-01-01 00:00:00+00';
BEGIN
  IF current_setting('jetnity.unsplash_test_komposition', true) IS DISTINCT FROM 'nur-test' THEN
    RAISE EXCEPTION 'UNSPLASH_TEST_KOMPOSITION_VERBOTEN' USING ERRCODE = 'P7996';
  END IF;
  DELETE FROM official_v3_guard_private.runs_v1;
  DELETE FROM official_v3_guard_private.incidents_v1;
  FOR nummer IN 1..6 LOOP
    anfang := basis + (nummer - 1) * interval '5 minutes';
    beweis := anfang + interval '1 second';
    ende := anfang + interval '2 seconds';
    faellig := date_bin(interval '5 minutes', anfang, anker);
    INSERT INTO official_v3_guard_private.runs_v1 (
      due_at, started_at, proof_started_at, finished_at, outcome, generation, incident_generation
    ) VALUES (
      faellig, anfang, beweis, ende, 'complete', nummer, 0
    );
  END LOOP;
  UPDATE official_v3_guard_private.state_v1 SET
    generation = 6,
    incident_generation = 0,
    resumed_generation = 0,
    installed_at = basis - interval '1 hour',
    incident_at = NULL,
    last_due = faellig,
    last_started = anfang,
    last_proof_started = beweis,
    last_finished = ende,
    last_observed = ende,
    valid_until = faellig + interval '5 minutes 30 seconds'
  WHERE singleton;
  PERFORM official_v3_guard_private.check_control_v1();
END
$unsplash_test_kette$;
