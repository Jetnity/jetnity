-- Liest nur. Bricht mit einer Ausnahme ab, wenn Form, Rechte oder der Stand der
-- Freigabe nicht zusammenpassen. Zeigt sonst Kontingent und Freigabe.

DO $$
DECLARE
  rolle text;
  tabelle text;
  funktion text;
  regel abo_private.ki_regel;
BEGIN
  SELECT * INTO STRICT regel FROM abo_private.ki_regel;

  FOREACH rolle IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF has_schema_privilege(rolle, 'abo_private', 'USAGE, CREATE') THEN
      RAISE EXCEPTION '% hat ein Recht auf das Schema', rolle;
    END IF;
    FOREACH tabelle IN ARRAY ARRAY['ki_regel', 'abos', 'ki_verbrauch'] LOOP
      IF has_table_privilege(rolle, 'abo_private.' || tabelle, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
        OR has_any_column_privilege(rolle, 'abo_private.' || tabelle, 'SELECT, INSERT, UPDATE, REFERENCES') THEN
        RAISE EXCEPTION '% hat ein Recht auf %', rolle, tabelle;
      END IF;
    END LOOP;
    FOREACH funktion IN ARRAY ARRAY[
      'public.ki_anfrage_beanspruchen(text,text,uuid,text)',
      'public.abo_stand_uebernehmen(text,text,uuid,text,timestamptz,timestamptz,timestamptz)'
    ] LOOP
      IF has_function_privilege(rolle, funktion, 'EXECUTE') <> (rolle = 'service_role') THEN
        RAISE EXCEPTION 'Falsches Recht von % auf %', rolle, funktion;
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM pg_proc p WHERE p.oid = funktion::regprocedure AND p.prosecdef AND p.proconfig = ARRAY['search_path=""']
      ) THEN
        RAISE EXCEPTION '% läuft nicht abgesichert', funktion;
      END IF;
    END LOOP;
  END LOOP;

  IF EXISTS (
    SELECT 1 FROM pg_class c WHERE c.relnamespace = 'abo_private'::regnamespace AND c.relkind = 'r' AND NOT c.relrowsecurity
  ) OR EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'abo_private') THEN
    RAISE EXCEPTION 'RLS fehlt oder eine Policy öffnet eine Tabelle';
  END IF;

  -- Nach der Freigabe darf der alte Weg ohne Konto und Kontingent nicht offen sein.
  IF regel.freigegeben
    AND has_function_privilege('service_role', 'public.modell_kontingent_beanspruchen(text,text,text,uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Freigegeben, aber der bisherige Weg ist noch offen';
  END IF;
END;
$$;

SELECT 'abo-ki-kontingent-1 stimmt: gratis_anfragen=' || gratis_anfragen || ' freigegeben=' || freigegeben AS ergebnis
FROM abo_private.ki_regel;
