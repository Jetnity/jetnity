-- Liest nur. Bricht mit einer Ausnahme ab, wenn Form, Rechte, Katalog oder
-- Funktionsrümpfe nicht zusammenpassen. Eine Vertragsversionsnummer allein ist kein Nachweis.

DO $$
DECLARE
  rolle text;
  tabelle text;
  funktion text;
  erwartet text;
  gelesen text;
  eigentuemer oid;
  spalten text;
BEGIN
  IF to_regprocedure('public.abo_stand_uebernehmen(text,text,uuid,text,timestamptz,timestamptz,timestamptz)') IS NULL THEN
    RAISE EXCEPTION 'Voraussetzung fehlt: public.abo_stand_uebernehmen';
  END IF;
  IF to_regprocedure('public.ki_anfrage_beanspruchen(text,text,uuid,text)') IS NULL THEN
    RAISE EXCEPTION 'Voraussetzung fehlt: public.ki_anfrage_beanspruchen';
  END IF;
  IF to_regnamespace('stripe_ereignis_private') IS NULL THEN
    RAISE EXCEPTION 'Schema stripe_ereignis_private fehlt';
  END IF;

  SELECT nspowner INTO eigentuemer FROM pg_namespace WHERE nspname = 'stripe_ereignis_private';
  IF eigentuemer IS NULL THEN
    RAISE EXCEPTION 'Schemaeigentümer fehlt';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_roles r
    WHERE r.oid = eigentuemer AND r.rolname IN ('anon', 'authenticated', 'service_role')
  ) THEN
    RAISE EXCEPTION 'Schema gehört einer öffentlichen Rolle';
  END IF;

  IF (
    SELECT array_agg(c.relname::text ORDER BY c.relname)
    FROM pg_class c
    WHERE c.relnamespace = 'stripe_ereignis_private'::regnamespace
      AND c.relkind = 'r'
  ) IS DISTINCT FROM ARRAY['abos', 'ereignisse', 'kunden'] THEN
    RAISE EXCEPTION 'Tabellenbestand weicht ab';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_class c
    WHERE c.relnamespace = 'stripe_ereignis_private'::regnamespace
      AND c.relkind IN ('v', 'm', 'f', 'p')
  ) THEN
    RAISE EXCEPTION 'Unerwartetes Objekt im Schema';
  END IF;
  IF (
    SELECT array_agg(p.proname::text ORDER BY p.proname)
    FROM pg_proc p
    WHERE p.pronamespace = 'stripe_ereignis_private'::regnamespace
  ) IS DISTINCT FROM ARRAY['abo_aktuell_gueltig', 'fingerabdruck_bilden', 'konto_aktiv'] THEN
    RAISE EXCEPTION 'Funktionsbestand im privaten Schema weicht ab';
  END IF;
  IF (
    SELECT array_agg(p.proname::text ORDER BY p.proname)
    FROM pg_proc p
    WHERE p.pronamespace = 'public'::regnamespace
      AND p.proname LIKE 'stripe_%'
  ) IS DISTINCT FROM ARRAY['stripe_ereignis_verarbeiten', 'stripe_identitaet_binden'] THEN
    RAISE EXCEPTION 'Öffentliche Stripe-Funktionen weichen ab';
  END IF;

  SELECT string_agg(a.attname || ':' || pg_catalog.format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text, ',' ORDER BY a.attnum)
    INTO spalten
  FROM pg_attribute a
  WHERE a.attrelid = 'stripe_ereignis_private.kunden'::regclass AND a.attnum > 0 AND NOT a.attisdropped;
  IF spalten IS DISTINCT FROM 'kunde_ref:text:true,konto:uuid:true,gebunden_um:timestamp with time zone:true' THEN
    RAISE EXCEPTION 'Spalten von kunden weichen ab';
  END IF;

  SELECT string_agg(a.attname || ':' || pg_catalog.format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text, ',' ORDER BY a.attnum)
    INTO spalten
  FROM pg_attribute a
  WHERE a.attrelid = 'stripe_ereignis_private.abos'::regclass AND a.attnum > 0 AND NOT a.attisdropped;
  IF spalten IS DISTINCT FROM 'abo_ref:text:true,kunde_ref:text:true,konto:uuid:true,gebunden_um:timestamp with time zone:true' THEN
    RAISE EXCEPTION 'Spalten von abos weichen ab';
  END IF;

  SELECT string_agg(a.attname || ':' || pg_catalog.format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text, ',' ORDER BY a.attnum)
    INTO spalten
  FROM pg_attribute a
  WHERE a.attrelid = 'stripe_ereignis_private.ereignisse'::regclass AND a.attnum > 0 AND NOT a.attisdropped;
  IF spalten IS DISTINCT FROM 'ereignis_id:text:true,fingerabdruck:text:true,ereignis_typ:text:true,ausgang:text:true,abo_ref:text:false,kunde_ref:text:false,konto:uuid:false,uebernahme:text:false,status:text:false,gueltig_ab:timestamp with time zone:false,gueltig_bis:timestamp with time zone:false,anbieter_stand:timestamp with time zone:false,verarbeitet_um:timestamp with time zone:true' THEN
    RAISE EXCEPTION 'Spalten von ereignisse weichen ab';
  END IF;

  FOREACH tabelle IN ARRAY ARRAY['kunden', 'abos', 'ereignisse'] LOOP
    IF (SELECT relowner FROM pg_class WHERE oid = ('stripe_ereignis_private.' || tabelle)::regclass) IS DISTINCT FROM eigentuemer THEN
      RAISE EXCEPTION 'Eigentümer von % weicht ab', tabelle;
    END IF;
  END LOOP;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'kunden_pkey' AND conrelid = 'stripe_ereignis_private.kunden'::regclass AND contype = 'p')
     OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'kunden_konto_eindeutig' AND conrelid = 'stripe_ereignis_private.kunden'::regclass AND contype = 'u')
     OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'kunden_ref_konto' AND conrelid = 'stripe_ereignis_private.kunden'::regclass AND contype = 'u')
     OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'kunden_ref_laenge' AND conrelid = 'stripe_ereignis_private.kunden'::regclass AND contype = 'c')
     OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'abos_pkey' AND conrelid = 'stripe_ereignis_private.abos'::regclass AND contype = 'p')
     OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'abos_kunde_konto_fk' AND conrelid = 'stripe_ereignis_private.abos'::regclass AND contype = 'f')
     OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'abos_ref_laenge' AND conrelid = 'stripe_ereignis_private.abos'::regclass AND contype = 'c')
     OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'abos_kunde_laenge' AND conrelid = 'stripe_ereignis_private.abos'::regclass AND contype = 'c')
     OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ereignisse_pkey' AND conrelid = 'stripe_ereignis_private.ereignisse'::regclass AND contype = 'p')
     OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ereignisse_id_form' AND conrelid = 'stripe_ereignis_private.ereignisse'::regclass AND contype = 'c')
     OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ereignisse_fingerabdruck_form' AND conrelid = 'stripe_ereignis_private.ereignisse'::regclass AND contype = 'c')
     OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ereignisse_ausgang' AND conrelid = 'stripe_ereignis_private.ereignisse'::regclass AND contype = 'c')
     OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ereignisse_status' AND conrelid = 'stripe_ereignis_private.ereignisse'::regclass AND contype = 'c') THEN
    RAISE EXCEPTION 'Constraints weichen ab';
  END IF;

  IF (
    SELECT pg_get_constraintdef(oid) FROM pg_constraint
    WHERE conname = 'abos_kunde_konto_fk' AND conrelid = 'stripe_ereignis_private.abos'::regclass
  ) IS DISTINCT FROM 'FOREIGN KEY (kunde_ref, konto) REFERENCES stripe_ereignis_private.kunden(kunde_ref, konto)' THEN
    RAISE EXCEPTION 'Strukturelle Kontobindung fehlt';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = 'stripe_abos_konto_idx' AND relnamespace = 'stripe_ereignis_private'::regnamespace AND relkind = 'i')
     OR NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = 'stripe_abos_kunde_idx' AND relnamespace = 'stripe_ereignis_private'::regnamespace AND relkind = 'i') THEN
    RAISE EXCEPTION 'Erwartete Indizes fehlen';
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
        SELECT 1 FROM pg_proc p
        WHERE p.oid = funktion::regprocedure
          AND p.prosecdef
          AND p.proconfig = ARRAY['search_path=""']
          AND p.proowner = eigentuemer
      ) THEN
        RAISE EXCEPTION '% läuft nicht abgesichert', funktion;
      END IF;
    END LOOP;
    FOREACH funktion IN ARRAY ARRAY[
      'stripe_ereignis_private.konto_aktiv(uuid)',
      'stripe_ereignis_private.abo_aktuell_gueltig(uuid,text)',
      'stripe_ereignis_private.fingerabdruck_bilden(text,text,text,text,text,timestamptz,timestamptz,timestamptz)'
    ] LOOP
      IF has_function_privilege(rolle, funktion, 'EXECUTE') THEN
        RAISE EXCEPTION '% hat ein Recht auf %', rolle, funktion;
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM pg_proc p
        WHERE p.oid = funktion::regprocedure
          AND p.prosecdef
          AND p.proconfig = ARRAY['search_path=""']
          AND p.proowner = eigentuemer
      ) THEN
        RAISE EXCEPTION '% läuft nicht abgesichert', funktion;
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
    WHERE p.oid = 'public.stripe_ereignis_verarbeiten(text,text,text,text,text,text,timestamptz,timestamptz,timestamptz)'::regprocedure
      AND pg_get_functiondef(p.oid) NOT LIKE '%public.abo_stand_uebernehmen%'
  ) THEN
    RAISE EXCEPTION 'Die Verarbeitung umgeht die kanonische Übernahme';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_proc p
    WHERE p.oid = 'public.stripe_ereignis_verarbeiten(text,text,text,text,text,text,timestamptz,timestamptz,timestamptz)'::regprocedure
      AND (
        pg_get_functiondef(p.oid) LIKE '%ki_anfrage_beanspruchen%'
        OR pg_get_functiondef(p.oid) LIKE '%berechtigt%'
      )
  ) THEN
    RAISE EXCEPTION 'Die Verarbeitung erzeugt eine zweite Berechtigungsautorität';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_proc p
    WHERE p.oid = 'public.stripe_identitaet_binden(uuid,text,text)'::regprocedure
      AND pg_get_functiondef(p.oid) NOT LIKE '%abo_private.abos%'
  ) THEN
    RAISE EXCEPTION 'Die Bindung prüft die kanonische Abo-Eigentümerschaft nicht';
  END IF;

  erwartet := 'bbca8f4ac2c7598a8889dfdf3f1af71ba5cdf7d75d4679439b2396fee46c482e';
  SELECT encode(sha256(convert_to(pg_get_functiondef('public.stripe_identitaet_binden(uuid,text,text)'::regprocedure), 'UTF8')), 'hex')
    INTO gelesen;
  IF gelesen IS DISTINCT FROM erwartet THEN
    RAISE EXCEPTION 'Funktionsrumpf stripe_identitaet_binden weicht ab';
  END IF;

  erwartet := 'aefd982043fd52643b9b1af0eac1b77a8c5f9801333c190608847c19a86968a8';
  SELECT encode(sha256(convert_to(pg_get_functiondef('public.stripe_ereignis_verarbeiten(text,text,text,text,text,text,timestamptz,timestamptz,timestamptz)'::regprocedure), 'UTF8')), 'hex')
    INTO gelesen;
  IF gelesen IS DISTINCT FROM erwartet THEN
    RAISE EXCEPTION 'Funktionsrumpf stripe_ereignis_verarbeiten weicht ab';
  END IF;

  erwartet := 'bca7635df270d67c967bbd610b7f8504ee7f68f9470241614ed117b9f5b95262';
  SELECT encode(sha256(convert_to(pg_get_functiondef('stripe_ereignis_private.konto_aktiv(uuid)'::regprocedure), 'UTF8')), 'hex')
    INTO gelesen;
  IF gelesen IS DISTINCT FROM erwartet THEN
    RAISE EXCEPTION 'Funktionsrumpf konto_aktiv weicht ab';
  END IF;

  erwartet := 'be9a756e682b294674704e026b56cf4906e3b5b25dfc6799f71171816a3c9338';
  SELECT encode(sha256(convert_to(pg_get_functiondef('stripe_ereignis_private.abo_aktuell_gueltig(uuid,text)'::regprocedure), 'UTF8')), 'hex')
    INTO gelesen;
  IF gelesen IS DISTINCT FROM erwartet THEN
    RAISE EXCEPTION 'Funktionsrumpf abo_aktuell_gueltig weicht ab';
  END IF;

  erwartet := 'e0e0a0281eb6554e9777d9b4e17fb39f9610e43bc88a2b37b6486171e568f79d';
  SELECT encode(sha256(convert_to(pg_get_functiondef('stripe_ereignis_private.fingerabdruck_bilden(text,text,text,text,text,timestamptz,timestamptz,timestamptz)'::regprocedure), 'UTF8')), 'hex')
    INTO gelesen;
  IF gelesen IS DISTINCT FROM erwartet THEN
    RAISE EXCEPTION 'Funktionsrumpf fingerabdruck_bilden weicht ab';
  END IF;
END;
$$;

SELECT 'stripe-ereignisvertrag-1 stimmt' AS ergebnis;
