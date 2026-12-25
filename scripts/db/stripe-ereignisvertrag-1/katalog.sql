-- Gemeinsamer Katalogvertrag für Installation, Nachprüfung und Rückbau.
-- Liest nur. Bricht ab, wenn Definition, Rechte oder Funktionsrümpfe abweichen.
-- Keine Reparatur und keine Übernahme fremder Objekte.

DO $$
DECLARE
  rolle text;
  tabelle text;
  funktion text;
  eigentuemer oid;
  gelesen text;
  erwartet text;
BEGIN
  IF to_regprocedure('public.abo_stand_uebernehmen(text,text,uuid,text,timestamptz,timestamptz,timestamptz)') IS NULL THEN
    RAISE EXCEPTION 'Katalog weicht ab: Voraussetzung public.abo_stand_uebernehmen fehlt';
  END IF;
  IF to_regprocedure('public.ki_anfrage_beanspruchen(text,text,uuid,text)') IS NULL THEN
    RAISE EXCEPTION 'Katalog weicht ab: Voraussetzung public.ki_anfrage_beanspruchen fehlt';
  END IF;
  IF to_regnamespace('stripe_ereignis_private') IS NULL THEN
    RAISE EXCEPTION 'Katalog weicht ab: Schema stripe_ereignis_private fehlt';
  END IF;

  SELECT nspowner INTO eigentuemer FROM pg_namespace WHERE nspname = 'stripe_ereignis_private';
  IF eigentuemer IS NULL THEN
    RAISE EXCEPTION 'Katalog weicht ab: Schemaeigentümer fehlt';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_roles r
    WHERE r.oid = eigentuemer AND r.rolname IN ('anon', 'authenticated', 'service_role')
  ) THEN
    RAISE EXCEPTION 'Katalog weicht ab: Schema gehört einer öffentlichen Rolle';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM pg_namespace n
    CROSS JOIN LATERAL aclexplode(COALESCE(n.nspacl, acldefault('n', n.nspowner))) a
    WHERE n.nspname = 'stripe_ereignis_private'
      AND (a.grantee IS DISTINCT FROM n.nspowner OR a.privilege_type NOT IN ('USAGE', 'CREATE') OR a.is_grantable)
  ) THEN
    RAISE EXCEPTION 'Katalog weicht ab: Schema-ACL';
  END IF;

  IF (
    SELECT array_agg(c.relname::text ORDER BY c.relname)
    FROM pg_class c
    WHERE c.relnamespace = 'stripe_ereignis_private'::regnamespace
      AND c.relkind = 'r'
  ) IS DISTINCT FROM ARRAY['abos', 'ereignisse', 'kunden'] THEN
    RAISE EXCEPTION 'Katalog weicht ab: Tabellenbestand';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_class c
    WHERE c.relnamespace = 'stripe_ereignis_private'::regnamespace
      AND c.relkind NOT IN ('r', 'i')
  ) THEN
    RAISE EXCEPTION 'Katalog weicht ab: unerwartetes Schemaobjekt';
  END IF;
  IF (
    SELECT array_agg(c.relname::text ORDER BY c.relname)
    FROM pg_class c
    WHERE c.relnamespace = 'stripe_ereignis_private'::regnamespace
      AND c.relkind = 'i'
  ) IS DISTINCT FROM ARRAY[
    'abos_pkey',
    'ereignisse_pkey',
    'kunden_konto_eindeutig',
    'kunden_pkey',
    'kunden_ref_konto',
    'stripe_abos_konto_idx',
    'stripe_abos_kunde_idx'
  ] THEN
    RAISE EXCEPTION 'Katalog weicht ab: Indexbestand';
  END IF;
  IF (
    SELECT array_agg(p.proname::text ORDER BY p.proname)
    FROM pg_proc p
    WHERE p.pronamespace = 'stripe_ereignis_private'::regnamespace
  ) IS DISTINCT FROM ARRAY['abo_aktuell_gueltig', 'ereignis_identitaet_bilden', 'fingerabdruck_bilden', 'konto_aktiv'] THEN
    RAISE EXCEPTION 'Katalog weicht ab: Funktionsbestand';
  END IF;
  IF (
    SELECT array_agg(p.proname::text ORDER BY p.proname)
    FROM pg_proc p
    WHERE p.pronamespace = 'public'::regnamespace
      AND p.proname LIKE 'stripe_%'
  ) IS DISTINCT FROM ARRAY['stripe_ereignis_verarbeiten', 'stripe_identitaet_binden'] THEN
    RAISE EXCEPTION 'Katalog weicht ab: öffentliche Stripe-Funktionen';
  END IF;

  SELECT string_agg(
      a.attname || ':' || pg_catalog.format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text || ':' || coalesce(pg_get_expr(d.adbin, d.adrelid), ''),
      ',' ORDER BY a.attnum
    )
    INTO gelesen
  FROM pg_attribute a
  LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
  WHERE a.attrelid = 'stripe_ereignis_private.kunden'::regclass AND a.attnum > 0 AND NOT a.attisdropped;
  IF gelesen IS DISTINCT FROM 'kunde_ref:text:true:,konto:uuid:true:,gebunden_um:timestamp with time zone:true:now()' THEN
    RAISE EXCEPTION 'Katalog weicht ab: Spalten von kunden';
  END IF;

  SELECT string_agg(
      a.attname || ':' || pg_catalog.format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text || ':' || coalesce(pg_get_expr(d.adbin, d.adrelid), ''),
      ',' ORDER BY a.attnum
    )
    INTO gelesen
  FROM pg_attribute a
  LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
  WHERE a.attrelid = 'stripe_ereignis_private.abos'::regclass AND a.attnum > 0 AND NOT a.attisdropped;
  IF gelesen IS DISTINCT FROM 'abo_ref:text:true:,kunde_ref:text:true:,konto:uuid:true:,gebunden_um:timestamp with time zone:true:now()' THEN
    RAISE EXCEPTION 'Katalog weicht ab: Spalten von abos';
  END IF;

  SELECT string_agg(
      a.attname || ':' || pg_catalog.format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text || ':' || coalesce(pg_get_expr(d.adbin, d.adrelid), ''),
      ',' ORDER BY a.attnum
    )
    INTO gelesen
  FROM pg_attribute a
  LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
  WHERE a.attrelid = 'stripe_ereignis_private.ereignisse'::regclass AND a.attnum > 0 AND NOT a.attisdropped;
  IF gelesen IS DISTINCT FROM 'ereignis_id:text:true:,fingerabdruck:text:true:,ereignis_typ:text:true:,ausgang:text:true:,abo_ref:text:false:,kunde_ref:text:false:,konto:uuid:false:,uebernahme:text:false:,status:text:false:,gueltig_ab:timestamp with time zone:false:,gueltig_bis:timestamp with time zone:false:,anbieter_stand:timestamp with time zone:false:,verarbeitet_um:timestamp with time zone:true:now(),ereignis_identitaet:text:true:,identitaet_format:text:true:,objekt_art:text:false:,objekt_art_lage:text:true:,kunde_lage:text:true:,abo_lage:text:true:,ereignis_erstellt:timestamp with time zone:true:,status_roh:text:false:,status_roh_lage:text:true:,periode_ab_roh:timestamp with time zone:false:,periode_ab_lage:text:true:,periode_bis_roh:timestamp with time zone:false:,periode_bis_lage:text:true:,cancel_at_period_end:boolean:false:,cancel_at_period_end_lage:text:true:,pause_collection_lage:text:true:,pause_verhalten:text:false:,pause_verhalten_lage:text:true:,pause_wiederaufnahme:timestamp with time zone:false:,pause_wiederaufnahme_lage:text:true:' THEN
    RAISE EXCEPTION 'Katalog weicht ab: Spalten von ereignisse';
  END IF;

  SELECT string_agg(c.conrelid::regclass::text || '|' || c.conname || '|' || c.contype::text || '|' || c.convalidated::text || '|' || pg_get_constraintdef(c.oid), E'\n' ORDER BY c.conrelid::regclass::text, c.conname)
    INTO gelesen
  FROM pg_constraint c
  WHERE c.connamespace = 'stripe_ereignis_private'::regnamespace;
  IF gelesen IS DISTINCT FROM $erwartet$stripe_ereignis_private.abos|abos_kunde_konto_fk|f|true|FOREIGN KEY (kunde_ref, konto) REFERENCES stripe_ereignis_private.kunden(kunde_ref, konto)
stripe_ereignis_private.abos|abos_kunde_laenge|c|true|CHECK (((char_length(kunde_ref) >= 1) AND (char_length(kunde_ref) <= 200)))
stripe_ereignis_private.abos|abos_pkey|p|true|PRIMARY KEY (abo_ref)
stripe_ereignis_private.abos|abos_ref_laenge|c|true|CHECK (((char_length(abo_ref) >= 1) AND (char_length(abo_ref) <= 200)))
stripe_ereignis_private.ereignisse|ereignisse_abo_laenge|c|true|CHECK (((abo_ref IS NULL) OR ((char_length(abo_ref) >= 1) AND (char_length(abo_ref) <= 200))))
stripe_ereignis_private.ereignisse|ereignisse_abo_lage|c|true|CHECK ((abo_lage = ANY (ARRAY['FEHLEND'::text, 'NULL'::text, 'GUELTIG'::text])))
stripe_ereignis_private.ereignisse|ereignisse_abo_wert|c|true|CHECK (((abo_lage = 'GUELTIG'::text) = (abo_ref IS NOT NULL)))
stripe_ereignis_private.ereignisse|ereignisse_ausgang|c|true|CHECK ((ausgang = ANY (ARRAY['VERARBEITET'::text, 'IGNORIERT'::text])))
stripe_ereignis_private.ereignisse|ereignisse_cancel_lage|c|true|CHECK ((cancel_at_period_end_lage = ANY (ARRAY['FEHLEND'::text, 'NULL'::text, 'GUELTIG'::text])))
stripe_ereignis_private.ereignisse|ereignisse_cancel_wert|c|true|CHECK (((cancel_at_period_end_lage = 'GUELTIG'::text) = (cancel_at_period_end IS NOT NULL)))
stripe_ereignis_private.ereignisse|ereignisse_fingerabdruck_form|c|true|CHECK ((fingerabdruck ~ '^[0-9a-f]{64}$'::text))
stripe_ereignis_private.ereignisse|ereignisse_id_form|c|true|CHECK (((ereignis_id ~ '^evt_[A-Za-z0-9_]+$'::text) AND ((char_length(ereignis_id) >= 5) AND (char_length(ereignis_id) <= 200))))
stripe_ereignis_private.ereignisse|ereignisse_identitaet_form|c|true|CHECK ((ereignis_identitaet ~ '^[0-9a-f]{64}$'::text))
stripe_ereignis_private.ereignisse|ereignisse_identitaet_format|c|true|CHECK ((identitaet_format = 'stripe-ereignis-identitaet-1'::text))
stripe_ereignis_private.ereignisse|ereignisse_kunde_laenge|c|true|CHECK (((kunde_ref IS NULL) OR ((char_length(kunde_ref) >= 1) AND (char_length(kunde_ref) <= 200))))
stripe_ereignis_private.ereignisse|ereignisse_kunde_lage|c|true|CHECK ((kunde_lage = ANY (ARRAY['FEHLEND'::text, 'NULL'::text, 'GUELTIG'::text])))
stripe_ereignis_private.ereignisse|ereignisse_kunde_wert|c|true|CHECK (((kunde_lage = 'GUELTIG'::text) = (kunde_ref IS NOT NULL)))
stripe_ereignis_private.ereignisse|ereignisse_objekt_art_lage|c|true|CHECK ((objekt_art_lage = ANY (ARRAY['FEHLEND'::text, 'NULL'::text, 'GUELTIG'::text])))
stripe_ereignis_private.ereignisse|ereignisse_objekt_art_wert|c|true|CHECK (((objekt_art_lage = 'GUELTIG'::text) = (objekt_art IS NOT NULL)))
stripe_ereignis_private.ereignisse|ereignisse_pause_lage|c|true|CHECK ((pause_collection_lage = ANY (ARRAY['FEHLEND'::text, 'NULL'::text, 'GUELTIG'::text])))
stripe_ereignis_private.ereignisse|ereignisse_pause_verhalten_lage|c|true|CHECK ((pause_verhalten_lage = ANY (ARRAY['FEHLEND'::text, 'NULL'::text, 'GUELTIG'::text])))
stripe_ereignis_private.ereignisse|ereignisse_pause_verhalten_wert|c|true|CHECK (((pause_verhalten_lage = 'GUELTIG'::text) = (pause_verhalten IS NOT NULL)))
stripe_ereignis_private.ereignisse|ereignisse_pause_wieder_lage|c|true|CHECK ((pause_wiederaufnahme_lage = ANY (ARRAY['FEHLEND'::text, 'NULL'::text, 'GUELTIG'::text])))
stripe_ereignis_private.ereignisse|ereignisse_pause_wieder_wert|c|true|CHECK (((pause_wiederaufnahme_lage = 'GUELTIG'::text) = (pause_wiederaufnahme IS NOT NULL)))
stripe_ereignis_private.ereignisse|ereignisse_periode_ab_lage|c|true|CHECK ((periode_ab_lage = ANY (ARRAY['FEHLEND'::text, 'NULL'::text, 'GUELTIG'::text])))
stripe_ereignis_private.ereignisse|ereignisse_periode_ab_wert|c|true|CHECK (((periode_ab_lage = 'GUELTIG'::text) = (periode_ab_roh IS NOT NULL)))
stripe_ereignis_private.ereignisse|ereignisse_periode_bis_lage|c|true|CHECK ((periode_bis_lage = ANY (ARRAY['FEHLEND'::text, 'NULL'::text, 'GUELTIG'::text])))
stripe_ereignis_private.ereignisse|ereignisse_periode_bis_wert|c|true|CHECK (((periode_bis_lage = 'GUELTIG'::text) = (periode_bis_roh IS NOT NULL)))
stripe_ereignis_private.ereignisse|ereignisse_pkey|p|true|PRIMARY KEY (ereignis_id)
stripe_ereignis_private.ereignisse|ereignisse_status|c|true|CHECK (((status IS NULL) OR (status = ANY (ARRAY['aktiv'::text, 'gekuendigt'::text, 'zahlung_offen'::text, 'beendet'::text, 'unklar'::text]))))
stripe_ereignis_private.ereignisse|ereignisse_status_roh_lage|c|true|CHECK ((status_roh_lage = ANY (ARRAY['FEHLEND'::text, 'NULL'::text, 'GUELTIG'::text])))
stripe_ereignis_private.ereignisse|ereignisse_status_roh_wert|c|true|CHECK (((status_roh_lage = 'GUELTIG'::text) = (status_roh IS NOT NULL)))
stripe_ereignis_private.ereignisse|ereignisse_typ_laenge|c|true|CHECK (((char_length(ereignis_typ) >= 1) AND (char_length(ereignis_typ) <= 200)))
stripe_ereignis_private.ereignisse|ereignisse_uebernahme|c|true|CHECK (((uebernahme IS NULL) OR (uebernahme = ANY (ARRAY['UEBERNOMMEN'::text, 'UNVERAENDERT'::text, 'VERALTET'::text, 'WIDERSPRUCH'::text]))))
stripe_ereignis_private.kunden|kunden_konto_eindeutig|u|true|UNIQUE (konto)
stripe_ereignis_private.kunden|kunden_pkey|p|true|PRIMARY KEY (kunde_ref)
stripe_ereignis_private.kunden|kunden_ref_konto|u|true|UNIQUE (kunde_ref, konto)
stripe_ereignis_private.kunden|kunden_ref_laenge|c|true|CHECK (((char_length(kunde_ref) >= 1) AND (char_length(kunde_ref) <= 200)))$erwartet$ THEN
    RAISE EXCEPTION 'Katalog weicht ab: Constraints';
  END IF;

  SELECT string_agg(
      c.relname || '|' || i.indisvalid::text || '|' || i.indisready::text || '|' || i.indislive::text || '|' || i.indisunique::text || '|' || i.indisprimary::text || '|' || pg_get_indexdef(c.oid),
      E'\n' ORDER BY c.relname
    )
    INTO gelesen
  FROM pg_index i
  JOIN pg_class c ON c.oid = i.indexrelid
  WHERE c.relnamespace = 'stripe_ereignis_private'::regnamespace;
  IF gelesen IS DISTINCT FROM $erwartet$abos_pkey|true|true|true|true|true|CREATE UNIQUE INDEX abos_pkey ON stripe_ereignis_private.abos USING btree (abo_ref)
ereignisse_pkey|true|true|true|true|true|CREATE UNIQUE INDEX ereignisse_pkey ON stripe_ereignis_private.ereignisse USING btree (ereignis_id)
kunden_konto_eindeutig|true|true|true|true|false|CREATE UNIQUE INDEX kunden_konto_eindeutig ON stripe_ereignis_private.kunden USING btree (konto)
kunden_pkey|true|true|true|true|true|CREATE UNIQUE INDEX kunden_pkey ON stripe_ereignis_private.kunden USING btree (kunde_ref)
kunden_ref_konto|true|true|true|true|false|CREATE UNIQUE INDEX kunden_ref_konto ON stripe_ereignis_private.kunden USING btree (kunde_ref, konto)
stripe_abos_konto_idx|true|true|true|false|false|CREATE INDEX stripe_abos_konto_idx ON stripe_ereignis_private.abos USING btree (konto)
stripe_abos_kunde_idx|true|true|true|false|false|CREATE INDEX stripe_abos_kunde_idx ON stripe_ereignis_private.abos USING btree (kunde_ref)$erwartet$ THEN
    RAISE EXCEPTION 'Katalog weicht ab: Indexdefinitionen';
  END IF;

  FOREACH tabelle IN ARRAY ARRAY['kunden', 'abos', 'ereignisse'] LOOP
    IF (SELECT relowner FROM pg_class WHERE oid = ('stripe_ereignis_private.' || tabelle)::regclass) IS DISTINCT FROM eigentuemer THEN
      RAISE EXCEPTION 'Katalog weicht ab: Eigentümer von %', tabelle;
    END IF;
    IF EXISTS (
      SELECT 1
      FROM pg_class c
      CROSS JOIN LATERAL aclexplode(COALESCE(c.relacl, acldefault('r', c.relowner))) a
      WHERE c.oid = ('stripe_ereignis_private.' || tabelle)::regclass
        AND a.grantee IS DISTINCT FROM c.relowner
    ) THEN
      RAISE EXCEPTION 'Katalog weicht ab: Tabellen-ACL von %', tabelle;
    END IF;
    IF EXISTS (
      SELECT 1
      FROM pg_attribute a
      WHERE a.attrelid = ('stripe_ereignis_private.' || tabelle)::regclass
        AND a.attnum > 0
        AND NOT a.attisdropped
        AND a.attacl IS NOT NULL
    ) OR EXISTS (
      SELECT 1
      FROM pg_attribute a
      JOIN pg_class c ON c.oid = a.attrelid
      CROSS JOIN LATERAL aclexplode(a.attacl) x
      WHERE a.attrelid = ('stripe_ereignis_private.' || tabelle)::regclass
        AND a.attnum > 0
        AND NOT a.attisdropped
        AND a.attacl IS NOT NULL
        AND x.grantee IS DISTINCT FROM c.relowner
    ) THEN
      RAISE EXCEPTION 'Katalog weicht ab: Spalten-ACL von %', tabelle;
    END IF;
    IF EXISTS (
      SELECT 1 FROM pg_class c
      WHERE c.oid = ('stripe_ereignis_private.' || tabelle)::regclass
        AND (NOT c.relrowsecurity OR c.relforcerowsecurity)
    ) THEN
      RAISE EXCEPTION 'Katalog weicht ab: RLS von %', tabelle;
    END IF;
  END LOOP;

  IF EXISTS (
    SELECT 1 FROM pg_class c
    WHERE c.relnamespace = 'stripe_ereignis_private'::regnamespace
      AND c.relkind = 'i'
      AND c.relowner IS DISTINCT FROM eigentuemer
  ) THEN
    RAISE EXCEPTION 'Katalog weicht ab: Indexeigentümer';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'stripe_ereignis_private') THEN
    RAISE EXCEPTION 'Katalog weicht ab: Policy öffnet eine Tabelle';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    WHERE c.relnamespace = 'stripe_ereignis_private'::regnamespace
      AND NOT t.tgisinternal
  ) THEN
    RAISE EXCEPTION 'Katalog weicht ab: unerwarteter Trigger';
  END IF;
  SELECT string_agg(
      c.relname || '|' || p.proname || '|' || t.tgenabled::text || '|' || coalesce(con.conname, '') || '|' || t.tgconstrrelid::regclass::text,
      E'\n' ORDER BY c.relname, p.proname
    )
    INTO gelesen
  FROM pg_trigger t
  JOIN pg_class c ON c.oid = t.tgrelid
  JOIN pg_proc p ON p.oid = t.tgfoid
  LEFT JOIN pg_constraint con ON con.oid = t.tgconstraint
  WHERE c.relnamespace = 'stripe_ereignis_private'::regnamespace
    AND t.tgisinternal;
  IF gelesen IS DISTINCT FROM $erwartet$abos|RI_FKey_check_ins|O|abos_kunde_konto_fk|stripe_ereignis_private.kunden
abos|RI_FKey_check_upd|O|abos_kunde_konto_fk|stripe_ereignis_private.kunden
kunden|RI_FKey_noaction_del|O|abos_kunde_konto_fk|stripe_ereignis_private.abos
kunden|RI_FKey_noaction_upd|O|abos_kunde_konto_fk|stripe_ereignis_private.abos$erwartet$ THEN
    RAISE EXCEPTION 'Katalog weicht ab: Integritätstrigger';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM pg_rewrite r
    JOIN pg_class c ON c.oid = r.ev_class
    WHERE c.relnamespace = 'stripe_ereignis_private'::regnamespace
  ) THEN
    RAISE EXCEPTION 'Katalog weicht ab: unerwartete Regel';
  END IF;

  FOREACH rolle IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF has_schema_privilege(rolle, 'stripe_ereignis_private', 'USAGE, CREATE') THEN
      RAISE EXCEPTION 'Katalog weicht ab: % hat ein Recht auf das Schema', rolle;
    END IF;
    FOREACH tabelle IN ARRAY ARRAY['kunden', 'abos', 'ereignisse'] LOOP
      IF has_table_privilege(rolle, 'stripe_ereignis_private.' || tabelle, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
        OR has_any_column_privilege(rolle, 'stripe_ereignis_private.' || tabelle, 'SELECT, INSERT, UPDATE, REFERENCES') THEN
        RAISE EXCEPTION 'Katalog weicht ab: % hat ein Recht auf %', rolle, tabelle;
      END IF;
    END LOOP;
  END LOOP;

  FOREACH funktion IN ARRAY ARRAY[
    'public.stripe_identitaet_binden(uuid,text,text)',
    'public.stripe_ereignis_verarbeiten(text,text,text,text,text,text,text,text,text,timestamptz,text,text,timestamptz,text,timestamptz,text,boolean,text,text,text,text,timestamptz,text,text,text,timestamptz,timestamptz,timestamptz)'
  ] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_proc p
      WHERE p.oid = funktion::regprocedure
        AND p.prosecdef
        AND p.proconfig = ARRAY['search_path=""']
        AND p.proowner = eigentuemer
        AND p.provolatile = 'v'
        AND p.prokind = 'f'
    ) THEN
      RAISE EXCEPTION 'Katalog weicht ab: % läuft nicht abgesichert', funktion;
    END IF;
    IF EXISTS (
      SELECT 1
      FROM pg_proc p
      CROSS JOIN LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
      WHERE p.oid = funktion::regprocedure
        AND (
          a.privilege_type IS DISTINCT FROM 'EXECUTE'
          OR a.is_grantable
          OR a.grantee NOT IN (p.proowner, 'service_role'::regrole)
        )
    ) OR NOT EXISTS (
      SELECT 1
      FROM pg_proc p
      CROSS JOIN LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
      WHERE p.oid = funktion::regprocedure
        AND a.grantee = 'service_role'::regrole
        AND a.privilege_type = 'EXECUTE'
    ) THEN
      RAISE EXCEPTION 'Katalog weicht ab: Funktions-ACL von %', funktion;
    END IF;
    FOREACH rolle IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
      IF has_function_privilege(rolle, funktion, 'EXECUTE') <> (rolle = 'service_role') THEN
        RAISE EXCEPTION 'Katalog weicht ab: falsches Recht von % auf %', rolle, funktion;
      END IF;
    END LOOP;
  END LOOP;

  FOREACH funktion IN ARRAY ARRAY[
    'stripe_ereignis_private.konto_aktiv(uuid)',
    'stripe_ereignis_private.abo_aktuell_gueltig(uuid,text)',
    'stripe_ereignis_private.fingerabdruck_bilden(text,text,text,text,text,timestamptz,timestamptz,timestamptz)',
    'stripe_ereignis_private.ereignis_identitaet_bilden(text,text,text,text,text,text,text,text,timestamptz,text,text,timestamptz,text,timestamptz,text,boolean,text,text,text,text,timestamptz,text)'
  ] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_proc p
      WHERE p.oid = funktion::regprocedure
        AND p.prosecdef
        AND p.proconfig = ARRAY['search_path=""']
        AND p.proowner = eigentuemer
        AND p.prokind = 'f'
    ) THEN
      RAISE EXCEPTION 'Katalog weicht ab: % läuft nicht abgesichert', funktion;
    END IF;
    IF EXISTS (
      SELECT 1
      FROM pg_proc p
      CROSS JOIN LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
      WHERE p.oid = funktion::regprocedure
        AND a.grantee IS DISTINCT FROM p.proowner
    ) THEN
      RAISE EXCEPTION 'Katalog weicht ab: Funktions-ACL von %', funktion;
    END IF;
    FOREACH rolle IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
      IF has_function_privilege(rolle, funktion, 'EXECUTE') THEN
        RAISE EXCEPTION 'Katalog weicht ab: % hat ein Recht auf %', rolle, funktion;
      END IF;
    END LOOP;
  END LOOP;

  IF EXISTS (
    SELECT 1 FROM pg_proc p
    WHERE p.oid = 'stripe_ereignis_private.konto_aktiv(uuid)'::regprocedure AND p.provolatile IS DISTINCT FROM 's'
  ) OR EXISTS (
    SELECT 1 FROM pg_proc p
    WHERE p.oid = 'stripe_ereignis_private.abo_aktuell_gueltig(uuid,text)'::regprocedure AND p.provolatile IS DISTINCT FROM 's'
  ) OR EXISTS (
    SELECT 1 FROM pg_proc p
    WHERE p.oid = 'stripe_ereignis_private.fingerabdruck_bilden(text,text,text,text,text,timestamptz,timestamptz,timestamptz)'::regprocedure
      AND p.provolatile IS DISTINCT FROM 'i'
  ) OR EXISTS (
    SELECT 1 FROM pg_proc p
    WHERE p.oid = 'stripe_ereignis_private.ereignis_identitaet_bilden(text,text,text,text,text,text,text,text,timestamptz,text,text,timestamptz,text,timestamptz,text,boolean,text,text,text,text,timestamptz,text)'::regprocedure
      AND p.provolatile IS DISTINCT FROM 'i'
  ) THEN
    RAISE EXCEPTION 'Katalog weicht ab: Funktionsvolatilität';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_proc p
    WHERE p.oid = 'public.stripe_ereignis_verarbeiten(text,text,text,text,text,text,text,text,text,timestamptz,text,text,timestamptz,text,timestamptz,text,boolean,text,text,text,text,timestamptz,text,text,text,timestamptz,timestamptz,timestamptz)'::regprocedure
      AND pg_get_functiondef(p.oid) NOT LIKE '%public.abo_stand_uebernehmen%'
  ) THEN
    RAISE EXCEPTION 'Katalog weicht ab: Verarbeitung umgeht die kanonische Übernahme';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_proc p
    WHERE p.oid = 'public.stripe_ereignis_verarbeiten(text,text,text,text,text,text,text,text,text,timestamptz,text,text,timestamptz,text,timestamptz,text,boolean,text,text,text,text,timestamptz,text,text,text,timestamptz,timestamptz,timestamptz)'::regprocedure
      AND (
        pg_get_functiondef(p.oid) LIKE '%ki_anfrage_beanspruchen%'
        OR pg_get_functiondef(p.oid) LIKE '%berechtigt%'
      )
  ) THEN
    RAISE EXCEPTION 'Katalog weicht ab: zweite Berechtigungsautorität';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_proc p
    WHERE p.oid = 'public.stripe_identitaet_binden(uuid,text,text)'::regprocedure
      AND pg_get_functiondef(p.oid) NOT LIKE '%abo_private.abos%'
  ) THEN
    RAISE EXCEPTION 'Katalog weicht ab: Bindung prüft die kanonische Abo-Eigentümerschaft nicht';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_proc p
    WHERE p.oid = 'stripe_ereignis_private.fingerabdruck_bilden(text,text,text,text,text,timestamptz,timestamptz,timestamptz)'::regprocedure
      AND (
        pg_get_functiondef(p.oid) NOT LIKE '%jsonb_build_array%'
        OR pg_get_functiondef(p.oid) LIKE '%concat_ws%'
        OR pg_get_functiondef(p.oid) LIKE '%coalesce(_kunde%'
      )
  ) THEN
    RAISE EXCEPTION 'Katalog weicht ab: Fingerabdruckbildung ist nicht kanonisch';
  END IF;

  IF to_regprocedure('public.stripe_ereignis_verarbeiten(text,text,text,text,text,text,timestamptz,timestamptz,timestamptz)') IS NOT NULL THEN
    RAISE EXCEPTION 'Katalog weicht ab: alte Schreibsignatur';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_proc p
    WHERE p.oid = 'stripe_ereignis_private.ereignis_identitaet_bilden(text,text,text,text,text,text,text,text,timestamptz,text,text,timestamptz,text,timestamptz,text,boolean,text,text,text,text,timestamptz,text)'::regprocedure
      AND (
        pg_get_functiondef(p.oid) NOT LIKE '%stripe-ereignis-identitaet-1%'
        OR pg_get_functiondef(p.oid) LIKE '%concat_ws%'
      )
  ) THEN
    RAISE EXCEPTION 'Katalog weicht ab: Identitätsbildung ist nicht kanonisch';
  END IF;

  erwartet := 'bdec52a1dae5f14e316585aa72437a2c53be1fe3e4537076cd65fe17b12f6189';
  SELECT encode(sha256(convert_to(pg_get_functiondef('public.stripe_identitaet_binden(uuid,text,text)'::regprocedure), 'UTF8')), 'hex')
    INTO gelesen;
  IF gelesen IS DISTINCT FROM erwartet THEN
    RAISE EXCEPTION 'Katalog weicht ab: Funktionsrumpf stripe_identitaet_binden';
  END IF;

  erwartet := '180c0f849a31da894b27441d19f6f437f6fbd102d88d3953fd1d42793e90801a';
  SELECT encode(sha256(convert_to(pg_get_functiondef('public.stripe_ereignis_verarbeiten(text,text,text,text,text,text,text,text,text,timestamptz,text,text,timestamptz,text,timestamptz,text,boolean,text,text,text,text,timestamptz,text,text,text,timestamptz,timestamptz,timestamptz)'::regprocedure), 'UTF8')), 'hex')
    INTO gelesen;
  IF gelesen IS DISTINCT FROM erwartet THEN
    RAISE EXCEPTION 'Katalog weicht ab: Funktionsrumpf stripe_ereignis_verarbeiten';
  END IF;

  erwartet := 'bca7635df270d67c967bbd610b7f8504ee7f68f9470241614ed117b9f5b95262';
  SELECT encode(sha256(convert_to(pg_get_functiondef('stripe_ereignis_private.konto_aktiv(uuid)'::regprocedure), 'UTF8')), 'hex')
    INTO gelesen;
  IF gelesen IS DISTINCT FROM erwartet THEN
    RAISE EXCEPTION 'Katalog weicht ab: Funktionsrumpf konto_aktiv';
  END IF;

  erwartet := 'be9a756e682b294674704e026b56cf4906e3b5b25dfc6799f71171816a3c9338';
  SELECT encode(sha256(convert_to(pg_get_functiondef('stripe_ereignis_private.abo_aktuell_gueltig(uuid,text)'::regprocedure), 'UTF8')), 'hex')
    INTO gelesen;
  IF gelesen IS DISTINCT FROM erwartet THEN
    RAISE EXCEPTION 'Katalog weicht ab: Funktionsrumpf abo_aktuell_gueltig';
  END IF;

  erwartet := '81dce27f5975aeaed9edd32e8897e7cdce8d5ceb82f2e3271d2501a8d3ec6a60';
  SELECT encode(sha256(convert_to(pg_get_functiondef('stripe_ereignis_private.fingerabdruck_bilden(text,text,text,text,text,timestamptz,timestamptz,timestamptz)'::regprocedure), 'UTF8')), 'hex')
    INTO gelesen;
  IF gelesen IS DISTINCT FROM erwartet THEN
    RAISE EXCEPTION 'Katalog weicht ab: Funktionsrumpf fingerabdruck_bilden';
  END IF;

  erwartet := '0e3da17b2d52527660d1e0ed573237a0568968a4c5b35fd4377bd54f8a239fe9';
  SELECT encode(sha256(convert_to(pg_get_functiondef('stripe_ereignis_private.ereignis_identitaet_bilden(text,text,text,text,text,text,text,text,timestamptz,text,text,timestamptz,text,timestamptz,text,boolean,text,text,text,text,timestamptz,text)'::regprocedure), 'UTF8')), 'hex')
    INTO gelesen;
  IF gelesen IS DISTINCT FROM erwartet THEN
    RAISE EXCEPTION 'Katalog weicht ab: Funktionsrumpf ereignis_identitaet_bilden';
  END IF;
END;
$$;
