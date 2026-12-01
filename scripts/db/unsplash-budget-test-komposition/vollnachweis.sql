-- Nur die Testkomposition. Kein Production-Paket und kein gehosteter Lauf.
-- Die synthetische Fixture enthaelt audit_v1 nicht. Dessen Checker und die Spalte
-- incident_at fehlen; eine Schemaaenderung wuerde den Katalog und damit den Assert
-- veraendern. Dieser Nachweis ruft zuerst assert_catalog_v1() auf und schreibt dann
-- genau eine abgeschlossene Generation in die bestehenden Spalten von state_v1 und
-- runs_v1. Die Pruefung ist dieselbe, die require_open_v1 und der Alarm erzwingen:
-- Generation mindestens required_generation, Nachweis nicht vor proof_not_before,
-- abgeschlossene Laufzeile mit denselben Zeitpunkten. Eine tiefere Generation oder
-- ein frueherer Nachweis bleibt gesperrt. Official Truth wird hier nicht geaendert.

DO $unsplash_test_vollnachweis$
DECLARE
  ziel bigint;
  fruehest timestamptz;
  anfang timestamptz;
  ende timestamptz;
  beweis timestamptz;
  faellig timestamptz;
  zeilen integer;
BEGIN
  IF current_setting('jetnity.unsplash_test_komposition', true) IS DISTINCT FROM 'nur-test' THEN
    RAISE EXCEPTION 'UNSPLASH_TEST_KOMPOSITION_VERBOTEN' USING ERRCODE = 'P7996';
  END IF;
  PERFORM official_v3_guard_private.assert_catalog_v1();
  SELECT v.required_generation, v.proof_not_before
    INTO STRICT ziel, fruehest
    FROM official_v3_guard_private.bg1_prod_unsplash_budget_v9 v
    WHERE v.singleton;
  ende := clock_timestamp();
  anfang := ende - interval '1 second';
  beweis := GREATEST(ende, fruehest);
  faellig := anfang;
  IF beweis < fruehest OR ende < anfang OR ende > anfang + interval '30 seconds' THEN
    RAISE EXCEPTION 'UNSPLASH_TEST_VOLLNACHWEIS_ABGELEHNT' USING ERRCODE = 'P7996';
  END IF;
  UPDATE official_v3_guard_private.state_v1 SET
    generation = GREATEST(generation + 1, ziel),
    last_due = faellig,
    last_started = anfang,
    last_proof_started = beweis,
    last_finished = ende,
    last_observed = ende,
    valid_until = faellig + interval '5 minutes 30 seconds'
  WHERE singleton
    AND generation > 0
    AND incident_generation = resumed_generation;
  GET DIAGNOSTICS zeilen = ROW_COUNT;
  IF zeilen IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION 'UNSPLASH_TEST_VOLLNACHWEIS_ABGELEHNT' USING ERRCODE = 'P7996';
  END IF;
  INSERT INTO official_v3_guard_private.runs_v1 (
    outcome, generation, due_at, started_at, proof_started_at, finished_at
  )
  SELECT 'complete', s.generation, s.last_due, s.last_started, s.last_proof_started, s.last_finished
  FROM official_v3_guard_private.state_v1 s
  WHERE s.singleton
    AND s.generation >= ziel
    AND s.last_proof_started >= fruehest
    AND s.last_finished <= s.last_started + interval '30 seconds'
    AND s.valid_until = s.last_due + interval '5 minutes 30 seconds';
  GET DIAGNOSTICS zeilen = ROW_COUNT;
  IF zeilen IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION 'UNSPLASH_TEST_VOLLNACHWEIS_ABGELEHNT' USING ERRCODE = 'P7996';
  END IF;
END
$unsplash_test_vollnachweis$;
