-- Echter BG1-Vollnachweis. Schreibt state_v1 und runs_v1 nicht selbst.
-- audit_v1 fuehrt die Checker aus und legt die naechste Generation an.
-- Ein Aufruf im selben 5-Minuten-Slot legt keine neue Generation an.

DO $unsplash_test_audit$
DECLARE
  antwort jsonb;
BEGIN
  IF current_setting('jetnity.unsplash_test_komposition', true) IS DISTINCT FROM 'nur-test' THEN
    RAISE EXCEPTION 'UNSPLASH_TEST_KOMPOSITION_VERBOTEN' USING ERRCODE = 'P7996';
  END IF;
  PERFORM set_config('statement_timeout', '25s', false);
  antwort := official_v3_guard_private.audit_v1();
  IF antwort IS DISTINCT FROM jsonb_build_object('schema', 1, 'status', 'current') THEN
    RAISE EXCEPTION 'UNSPLASH_TEST_AUDIT_NICHT_CURRENT %', antwort USING ERRCODE = 'P7996';
  END IF;
END
$unsplash_test_audit$;
