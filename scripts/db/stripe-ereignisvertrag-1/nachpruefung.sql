-- Liest nur. Bricht mit einer Ausnahme ab, wenn Form, Rechte oder Funktionsrümpfe
-- nicht zusammenpassen. Eine Vertragsversionsnummer allein ist kein Nachweis.

DO $$
DECLARE
  rolle text;
  tabelle text;
  funktion text;
  erwartet text;
  gelesen text;
BEGIN
  IF to_regprocedure('public.abo_stand_uebernehmen(text,text,uuid,text,timestamptz,timestamptz,timestamptz)') IS NULL THEN
    RAISE EXCEPTION 'Voraussetzung fehlt: public.abo_stand_uebernehmen';
  END IF;
  IF to_regnamespace('stripe_ereignis_private') IS NULL THEN
    RAISE EXCEPTION 'Schema stripe_ereignis_private fehlt';
  END IF;

  FOREACH rolle IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF has_schema_privilege(rolle, 'stripe_ereignis_private', 'USAGE, CREATE') THEN
      RAISE EXCEPTION '% hat ein Recht auf das Schema', rolle;
    END IF;
    FOREACH tabelle IN ARRAY ARRAY['kunden', 'abos', 'ereignisse'] LOOP
      IF has_table_privilege(rolle, 'stripe_ereignis_private.' || tabelle, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
        OR has_any_column_privilege(rolle, 'stripe_ereignis_private.' || tabelle, 'SELECT, INSERT, UPDATE, REFERENCES') THEN
        RAISE EXCEPTION '% hat ein Recht auf %', rolle, tabelle;
      END IF;
    END LOOP;
  END LOOP;

  FOREACH rolle IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    FOREACH funktion IN ARRAY ARRAY[
      'public.stripe_identitaet_binden(uuid,text,text)',
      'public.stripe_ereignis_verarbeiten(text,text,text,text,text,text,timestamptz,timestamptz,timestamptz)'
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
    FOREACH funktion IN ARRAY ARRAY[
      'stripe_ereignis_private.konto_aktiv(uuid)',
      'stripe_ereignis_private.aktuell_berechtigt(uuid,text)'
    ] LOOP
      IF has_function_privilege(rolle, funktion, 'EXECUTE') THEN
        RAISE EXCEPTION '% hat ein Recht auf %', rolle, funktion;
      END IF;
    END LOOP;
  END LOOP;

  IF EXISTS (
    SELECT 1 FROM pg_class c
    WHERE c.relnamespace = 'stripe_ereignis_private'::regnamespace AND c.relkind = 'r' AND NOT c.relrowsecurity
  ) OR EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'stripe_ereignis_private') THEN
    RAISE EXCEPTION 'RLS fehlt oder eine Policy öffnet eine Tabelle';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname IN ('stripe_identitaet_binden', 'stripe_ereignis_verarbeiten')
      AND pg_get_functiondef(p.oid) NOT LIKE '%public.abo_stand_uebernehmen%'
      AND p.proname = 'stripe_ereignis_verarbeiten'
  ) THEN
    RAISE EXCEPTION 'Die Verarbeitung umgeht die kanonische Übernahme';
  END IF;

  erwartet := '976551a38d0500b8f3673ef014b9ef91cefdcc9c61ecfeaba1785301a49d93ef';
  SELECT encode(sha256(convert_to(pg_get_functiondef('public.stripe_identitaet_binden(uuid,text,text)'::regprocedure), 'UTF8')), 'hex')
    INTO gelesen;
  IF gelesen IS DISTINCT FROM erwartet THEN
    RAISE EXCEPTION 'Funktionsrumpf stripe_identitaet_binden weicht ab';
  END IF;

  erwartet := 'f70c2f00afebb79207efd6d530032bef6e318a3f34e7c77cd6d16a0cde70d582';
  SELECT encode(sha256(convert_to(pg_get_functiondef('public.stripe_ereignis_verarbeiten(text,text,text,text,text,text,timestamptz,timestamptz,timestamptz)'::regprocedure), 'UTF8')), 'hex')
    INTO gelesen;
  IF gelesen IS DISTINCT FROM erwartet THEN
    RAISE EXCEPTION 'Funktionsrumpf stripe_ereignis_verarbeiten weicht ab';
  END IF;

  erwartet := 'ef5e4493f113820eda6c7468785a85f82142c8d0fe487db88d5795b02f24882d';
  SELECT encode(sha256(convert_to(pg_get_functiondef('stripe_ereignis_private.konto_aktiv(uuid)'::regprocedure), 'UTF8')), 'hex')
    INTO gelesen;
  IF gelesen IS DISTINCT FROM erwartet THEN
    RAISE EXCEPTION 'Funktionsrumpf konto_aktiv weicht ab';
  END IF;

  erwartet := '8d2b42aa1fa814e9f439493ec8ecea16dedcb15ee1e77326476148f09c29f94a';
  SELECT encode(sha256(convert_to(pg_get_functiondef('stripe_ereignis_private.aktuell_berechtigt(uuid,text)'::regprocedure), 'UTF8')), 'hex')
    INTO gelesen;
  IF gelesen IS DISTINCT FROM erwartet THEN
    RAISE EXCEPTION 'Funktionsrumpf aktuell_berechtigt weicht ab';
  END IF;
END;
$$;

SELECT 'stripe-ereignisvertrag-1 stimmt' AS ergebnis;
