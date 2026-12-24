-- Liest nur. Bricht mit einer Ausnahme ab, wenn Form oder Rechte nach
-- install.sql nicht stimmen. Dieselbe Prüfung sieht die App zur Laufzeit.

DO $$
DECLARE
  befund text[] := mfa_wiederherstellung_private.abweichungen();
  rolle text;
  funktion text;
BEGIN
  IF cardinality(befund) > 0 THEN
    RAISE EXCEPTION 'mfa-wiederherstellung-1 weicht ab: %', array_to_string(befund, '; ');
  END IF;
  -- abweichungen() liest die vergebenen Rechte. Hier zählt, was tatsächlich gilt,
  -- auch über Rollenmitgliedschaften.
  FOREACH rolle IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF has_schema_privilege(rolle, 'mfa_wiederherstellung_private', 'USAGE, CREATE') THEN
      RAISE EXCEPTION '% hat ein Recht auf das Schema', rolle;
    END IF;
    FOR funktion IN
      SELECT p.oid::regprocedure::text FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'mfa_wiederherstellung_private'
        OR (n.nspname = 'public' AND p.proname LIKE 'mfa\_wiederherstellung\_%' AND rolle <> 'service_role')
        OR (n.nspname = 'public' AND p.proname = 'mfa_aal2_durchsetzung' AND rolle <> 'anon')
    LOOP
      IF has_function_privilege(rolle, funktion, 'EXECUTE') THEN
        RAISE EXCEPTION '% kann % ausführen', rolle, funktion;
      END IF;
    END LOOP;
  END LOOP;
END;
$$;

SELECT 'mfa-wiederherstellung-1: Form und Rechte stimmen' AS ergebnis;
