-- Liest nur. Bricht mit einer Ausnahme ab, wenn Form oder Rechte nach
-- install.sql nicht stimmen.

DO $$
DECLARE
  funktion text;
  rolle text;
  tabelle text;
BEGIN
  FOREACH tabelle IN ARRAY ARRAY['saetze', 'codes'] LOOP
    IF NOT coalesce((
      SELECT c.relrowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'mfa_wiederherstellung_private' AND c.relname = tabelle AND c.relkind = 'r'
    ), false) THEN
      RAISE EXCEPTION 'Tabelle % fehlt oder hat kein RLS', tabelle;
    END IF;
    FOREACH rolle IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
      IF has_table_privilege(rolle, format('mfa_wiederherstellung_private.%I', tabelle),
        'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER') THEN
        RAISE EXCEPTION '% hat ein Recht auf %', rolle, tabelle;
      END IF;
    END LOOP;
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'mfa_wiederherstellung_private') THEN
    RAISE EXCEPTION 'unerwartete Policy';
  END IF;
  FOREACH rolle IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF has_schema_privilege(rolle, 'mfa_wiederherstellung_private', 'USAGE, CREATE') THEN
      RAISE EXCEPTION '% hat ein Recht auf das Schema', rolle;
    END IF;
  END LOOP;

  FOREACH funktion IN ARRAY ARRAY[
    'public.mfa_wiederherstellung_stand(uuid)',
    'public.mfa_wiederherstellung_ersetzen(uuid, text, text, text[])',
    'public.mfa_wiederherstellung_versuch(uuid)',
    'public.mfa_wiederherstellung_einloesen(uuid, uuid, text)',
    'public.mfa_wiederherstellung_loeschen(uuid)'
  ] LOOP
    IF to_regprocedure(funktion) IS NULL THEN
      RAISE EXCEPTION '% fehlt', funktion;
    END IF;
    IF NOT (SELECT prosecdef AND 'search_path=""' = ANY (proconfig) FROM pg_proc WHERE oid = to_regprocedure(funktion)) THEN
      RAISE EXCEPTION '% ist nicht SECURITY DEFINER mit leerem search_path', funktion;
    END IF;
    IF has_function_privilege('anon', funktion, 'EXECUTE')
      OR has_function_privilege('authenticated', funktion, 'EXECUTE') THEN
      RAISE EXCEPTION '% ist für Besucher ausführbar', funktion;
    END IF;
    IF NOT has_function_privilege('service_role', funktion, 'EXECUTE') THEN
      RAISE EXCEPTION '% ist für service_role nicht ausführbar', funktion;
    END IF;
  END LOOP;
END;
$$;

SELECT 'mfa-wiederherstellung-1: Form und Rechte stimmen' AS ergebnis;
