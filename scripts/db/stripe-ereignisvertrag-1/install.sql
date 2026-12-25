-- KANDIDAT, NICHT ANGEWENDET. Keine CI und kein Skript führt diese Datei gegen
-- eine gehostete Datenbank aus. Installation nur nach ausdrücklichem PO-Go.
--
-- Dauerhaftes Ereignisbuch und Identitätsbindung für später verifizierte
-- Anbieterereignisse. Keine Karten, keine Geheimnisse, keine vollständigen
-- Anbieter-Payloads. Die kanonische Abo-Wahrheit bleibt public.abo_stand_uebernehmen().
-- Die Produktberechtigung bleibt public.ki_anfrage_beanspruchen().
--
-- Idempotent: Ein zweiter Lauf ändert keine Zeile. Eine Transaktion.
-- Vorhandene abweichende Objekte werden abgelehnt und nicht übernommen.
-- Es wird kein bestehendes fremdes Objekt geändert. Keine Freigabe.

BEGIN;

DO $$
BEGIN
  IF to_regprocedure('public.abo_stand_uebernehmen(text,text,uuid,text,timestamptz,timestamptz,timestamptz)') IS NULL THEN
    RAISE EXCEPTION 'Voraussetzung fehlt: public.abo_stand_uebernehmen(text,text,uuid,text,timestamptz,timestamptz,timestamptz)';
  END IF;
  IF to_regprocedure('public.ki_anfrage_beanspruchen(text,text,uuid,text)') IS NULL THEN
    RAISE EXCEPTION 'Voraussetzung fehlt: public.ki_anfrage_beanspruchen(text,text,uuid,text)';
  END IF;
  IF to_regclass('abo_private.abos') IS NULL THEN
    RAISE EXCEPTION 'Voraussetzung fehlt: abo_private.abos';
  END IF;
END;
$$;

DO $$
DECLARE
  vorhanden boolean;
BEGIN
  vorhanden := to_regnamespace('stripe_ereignis_private') IS NOT NULL
    OR to_regprocedure('public.stripe_identitaet_binden(uuid,text,text)') IS NOT NULL
    OR to_regprocedure('public.stripe_ereignis_verarbeiten(text,text,text,text,text,text,timestamptz,timestamptz,timestamptz)') IS NOT NULL;

  IF vorhanden THEN
    -- Bestehende Objekte nur prüfen. Nichts anlegen, nichts ersetzen, nichts übernehmen.
    IF to_regnamespace('stripe_ereignis_private') IS NULL
       OR to_regclass('stripe_ereignis_private.kunden') IS NULL
       OR to_regclass('stripe_ereignis_private.abos') IS NULL
       OR to_regclass('stripe_ereignis_private.ereignisse') IS NULL
       OR to_regprocedure('public.stripe_identitaet_binden(uuid,text,text)') IS NULL
       OR to_regprocedure('public.stripe_ereignis_verarbeiten(text,text,text,text,text,text,timestamptz,timestamptz,timestamptz)') IS NULL
       OR to_regprocedure('stripe_ereignis_private.konto_aktiv(uuid)') IS NULL
       OR to_regprocedure('stripe_ereignis_private.abo_aktuell_gueltig(uuid,text)') IS NULL
       OR to_regprocedure('stripe_ereignis_private.fingerabdruck_bilden(text,text,text,text,text,timestamptz,timestamptz,timestamptz)') IS NULL THEN
      RAISE EXCEPTION 'Unerwartetes vorhandenes Objekt: Teilinstallation oder fremde Stripe-Funktion';
    END IF;
    RETURN;
  END IF;

  CREATE SCHEMA stripe_ereignis_private;
  REVOKE ALL ON SCHEMA stripe_ereignis_private FROM PUBLIC, anon, authenticated, service_role;

  CREATE TABLE stripe_ereignis_private.kunden (
    kunde_ref text NOT NULL,
    konto uuid NOT NULL,
    gebunden_um timestamptz NOT NULL DEFAULT pg_catalog.now(),
    CONSTRAINT kunden_pkey PRIMARY KEY (kunde_ref),
    CONSTRAINT kunden_konto_eindeutig UNIQUE (konto),
    CONSTRAINT kunden_ref_konto UNIQUE (kunde_ref, konto),
    CONSTRAINT kunden_ref_laenge CHECK (char_length(kunde_ref) BETWEEN 1 AND 200)
  );
  COMMENT ON TABLE stripe_ereignis_private.kunden IS
    'Bestätigte Zuordnung Stripe-Kunde zu Jetnity-Konto. Keine E-Mail, keine Browserdaten, keine Checkout-Rückkehr.';

  CREATE TABLE stripe_ereignis_private.abos (
    abo_ref text NOT NULL,
    kunde_ref text NOT NULL,
    konto uuid NOT NULL,
    gebunden_um timestamptz NOT NULL DEFAULT pg_catalog.now(),
    CONSTRAINT abos_pkey PRIMARY KEY (abo_ref),
    CONSTRAINT abos_kunde_konto_fk FOREIGN KEY (kunde_ref, konto)
      REFERENCES stripe_ereignis_private.kunden (kunde_ref, konto),
    CONSTRAINT abos_ref_laenge CHECK (char_length(abo_ref) BETWEEN 1 AND 200),
    CONSTRAINT abos_kunde_laenge CHECK (char_length(kunde_ref) BETWEEN 1 AND 200)
  );
  CREATE INDEX stripe_abos_konto_idx ON stripe_ereignis_private.abos (konto);
  CREATE INDEX stripe_abos_kunde_idx ON stripe_ereignis_private.abos (kunde_ref);
  COMMENT ON TABLE stripe_ereignis_private.abos IS
    'Bestätigte Zuordnung Stripe-Abonnement zu Kunde und Jetnity-Konto. Konto und Kunde müssen zusammenpassen. Keine automatische Übertragung.';

  CREATE TABLE stripe_ereignis_private.ereignisse (
    ereignis_id text NOT NULL,
    fingerabdruck text NOT NULL,
    ereignis_typ text NOT NULL,
    ausgang text NOT NULL,
    abo_ref text,
    kunde_ref text,
    konto uuid,
    uebernahme text,
    status text,
    gueltig_ab timestamptz,
    gueltig_bis timestamptz,
    anbieter_stand timestamptz,
    verarbeitet_um timestamptz NOT NULL DEFAULT pg_catalog.now(),
    CONSTRAINT ereignisse_pkey PRIMARY KEY (ereignis_id),
    CONSTRAINT ereignisse_id_form CHECK (ereignis_id ~ '^evt_[A-Za-z0-9_]+$' AND char_length(ereignis_id) BETWEEN 5 AND 200),
    CONSTRAINT ereignisse_fingerabdruck_form CHECK (fingerabdruck ~ '^[0-9a-f]{64}$'),
    CONSTRAINT ereignisse_typ_laenge CHECK (char_length(ereignis_typ) BETWEEN 1 AND 200),
    CONSTRAINT ereignisse_ausgang CHECK (ausgang IN ('VERARBEITET', 'IGNORIERT')),
    CONSTRAINT ereignisse_abo_laenge CHECK (abo_ref IS NULL OR char_length(abo_ref) BETWEEN 1 AND 200),
    CONSTRAINT ereignisse_kunde_laenge CHECK (kunde_ref IS NULL OR char_length(kunde_ref) BETWEEN 1 AND 200),
    CONSTRAINT ereignisse_uebernahme CHECK (uebernahme IS NULL OR uebernahme IN ('UEBERNOMMEN', 'UNVERAENDERT', 'VERALTET', 'WIDERSPRUCH')),
    CONSTRAINT ereignisse_status CHECK (status IS NULL OR status IN ('aktiv', 'gekuendigt', 'zahlung_offen', 'beendet', 'unklar'))
  );
  COMMENT ON TABLE stripe_ereignis_private.ereignisse IS
    'Datensparsames Ereignisbuch. Speichert Kennung, Fingerabdruck, Typ, verarbeitete Eingaben und Ausgang. Keine Produktberechtigung und keine Anbieter-Payload.';
  COMMENT ON COLUMN stripe_ereignis_private.ereignisse.fingerabdruck IS
    'SHA-256 der kanonischen Verarbeitungseingaben. Der Wortlaut des Ereignisses steht hier nicht.';

  ALTER TABLE stripe_ereignis_private.kunden ENABLE ROW LEVEL SECURITY;
  ALTER TABLE stripe_ereignis_private.abos ENABLE ROW LEVEL SECURITY;
  ALTER TABLE stripe_ereignis_private.ereignisse ENABLE ROW LEVEL SECURITY;
  REVOKE ALL ON ALL TABLES IN SCHEMA stripe_ereignis_private FROM PUBLIC, anon, authenticated, service_role;
  REVOKE ALL ON ALL SEQUENCES IN SCHEMA stripe_ereignis_private FROM PUBLIC, anon, authenticated, service_role;

  CREATE FUNCTION stripe_ereignis_private.konto_aktiv(_konto uuid)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = ''
  AS $konto$
    SELECT EXISTS (
      SELECT 1
      FROM auth.users u
      WHERE u.id = _konto
        AND u.deleted_at IS NULL
        AND u.is_anonymous IS FALSE
    );
  $konto$;

  CREATE FUNCTION stripe_ereignis_private.abo_aktuell_gueltig(_konto uuid, _abo_ref text)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = ''
  AS $gueltig$
    SELECT coalesce((
      SELECT a.status IN ('aktiv', 'gekuendigt')
        AND pg_catalog.clock_timestamp() >= a.gueltig_ab
        AND pg_catalog.clock_timestamp() < a.gueltig_bis
      FROM abo_private.abos a
      WHERE a.anbieter = 'stripe'
        AND a.anbieter_ref = _abo_ref
        AND a.konto = _konto
    ), false);
  $gueltig$;

  CREATE FUNCTION stripe_ereignis_private.fingerabdruck_bilden(
    _ereignis_id text,
    _ereignis_typ text,
    _kunde text,
    _abo text,
    _status text,
    _gueltig_ab timestamptz,
    _gueltig_bis timestamptz,
    _anbieter_stand timestamptz
  )
  RETURNS text
  LANGUAGE sql
  IMMUTABLE
  SECURITY DEFINER
  SET search_path = ''
  AS $finger$
    SELECT pg_catalog.encode(
      pg_catalog.sha256(
        pg_catalog.convert_to(
          pg_catalog.concat_ws(
            chr(31),
            coalesce(_ereignis_id, ''),
            coalesce(_ereignis_typ, ''),
            coalesce(_kunde, ''),
            coalesce(_abo, ''),
            coalesce(_status, ''),
            CASE WHEN _gueltig_ab IS NULL THEN '' ELSE pg_catalog.to_char(_gueltig_ab AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') END,
            CASE WHEN _gueltig_bis IS NULL THEN '' ELSE pg_catalog.to_char(_gueltig_bis AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') END,
            CASE WHEN _anbieter_stand IS NULL THEN '' ELSE pg_catalog.to_char(_anbieter_stand AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') END
          ),
          'UTF8'
        )
      ),
      'hex'
    );
  $finger$;

  CREATE FUNCTION public.stripe_identitaet_binden(
    _konto uuid,
    _kunde text,
    _abo text
  )
  RETURNS text
  LANGUAGE plpgsql
  VOLATILE
  SECURITY DEFINER
  SET search_path = ''
  AS $binden$
  DECLARE
    bisher_kunde stripe_ereignis_private.kunden;
    bisher_abo stripe_ereignis_private.abos;
    konto_kunde text;
    kanonisch abo_private.abos;
  BEGIN
    IF coalesce(auth.role(), '') <> 'service_role' THEN
      RAISE EXCEPTION 'Diese Funktion ist nur serverseitig erreichbar.' USING ERRCODE = '42501';
    END IF;
    IF _konto IS NULL OR _kunde IS NULL OR _abo IS NULL
       OR char_length(_kunde) < 1 OR char_length(_kunde) > 200
       OR char_length(_abo) < 1 OR char_length(_abo) > 200 THEN
      RAISE EXCEPTION 'Die Identitätsbindung ist unvollständig.' USING ERRCODE = '22023';
    END IF;
    IF NOT stripe_ereignis_private.konto_aktiv(_konto) THEN
      RAISE EXCEPTION 'Das Konto ist nicht bestätigt.' USING ERRCODE = '22023';
    END IF;

    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtext('stripe_ereignis_private.kunden'), pg_catalog.hashtext(_kunde));
    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtext('stripe_ereignis_private.abos'), pg_catalog.hashtext(_abo));
    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtext('abo_private.ki_verbrauch'), pg_catalog.hashtext(_konto::text));

    SELECT * INTO bisher_kunde FROM stripe_ereignis_private.kunden WHERE kunde_ref = _kunde FOR UPDATE;
    SELECT * INTO bisher_abo FROM stripe_ereignis_private.abos WHERE abo_ref = _abo FOR UPDATE;
    SELECT kunde_ref INTO konto_kunde FROM stripe_ereignis_private.kunden WHERE konto = _konto FOR UPDATE;
    SELECT * INTO kanonisch FROM abo_private.abos
    WHERE anbieter = 'stripe' AND anbieter_ref = _abo
    FOR UPDATE;

    IF bisher_kunde.kunde_ref IS NOT NULL AND bisher_kunde.konto IS DISTINCT FROM _konto THEN
      RAISE EXCEPTION 'Dieser Kunde gehört zu einem anderen Konto' USING ERRCODE = '22023';
    END IF;
    IF konto_kunde IS NOT NULL AND konto_kunde IS DISTINCT FROM _kunde THEN
      RAISE EXCEPTION 'Dieses Konto ist bereits an einen anderen Kunden gebunden' USING ERRCODE = '22023';
    END IF;
    IF bisher_abo.abo_ref IS NOT NULL AND (
         bisher_abo.konto IS DISTINCT FROM _konto OR bisher_abo.kunde_ref IS DISTINCT FROM _kunde
       ) THEN
      RAISE EXCEPTION 'Dieses Abonnement gehört zu einer anderen Zuordnung' USING ERRCODE = '22023';
    END IF;
    IF kanonisch.anbieter_ref IS NOT NULL AND kanonisch.konto IS DISTINCT FROM _konto THEN
      RAISE EXCEPTION 'Dieses Abo gehört zu einem anderen Konto' USING ERRCODE = '22023';
    END IF;

    IF bisher_kunde.kunde_ref IS NULL THEN
      INSERT INTO stripe_ereignis_private.kunden (kunde_ref, konto) VALUES (_kunde, _konto);
    END IF;
    IF bisher_abo.abo_ref IS NULL THEN
      INSERT INTO stripe_ereignis_private.abos (abo_ref, kunde_ref, konto) VALUES (_abo, _kunde, _konto);
    END IF;

    IF bisher_kunde.kunde_ref IS NOT NULL AND bisher_abo.abo_ref IS NOT NULL THEN
      RETURN 'UNVERAENDERT';
    END IF;
    RETURN 'GEBUNDEN';
  END;
  $binden$;
  COMMENT ON FUNCTION public.stripe_identitaet_binden(uuid, text, text) IS
    'Bindet ein bestätigtes Konto an einen Stripe-Kunden und ein Stripe-Abonnement. Prüft die kanonische Abo-Eigentümerschaft. Nur service_role.';

  CREATE FUNCTION public.stripe_ereignis_verarbeiten(
    _ereignis_id text,
    _ereignis_typ text,
    _fingerabdruck text,
    _kunde text,
    _abo text,
    _status text,
    _gueltig_ab timestamptz,
    _gueltig_bis timestamptz,
    _anbieter_stand timestamptz
  )
  RETURNS jsonb
  LANGUAGE plpgsql
  VOLATILE
  SECURITY DEFINER
  SET search_path = ''
  AS $verarbeiten$
  DECLARE
    bekannt stripe_ereignis_private.ereignisse;
    bindung stripe_ereignis_private.abos;
    kunde_konto uuid;
    kanonisch abo_private.abos;
    uebernahme text;
    ignorieren boolean;
    erwartet text;
    abo_gueltig boolean;
    abo_geaendert boolean;
  BEGIN
    IF coalesce(auth.role(), '') <> 'service_role' THEN
      RAISE EXCEPTION 'Diese Funktion ist nur serverseitig erreichbar.' USING ERRCODE = '42501';
    END IF;
    IF _ereignis_id IS NULL OR _ereignis_id !~ '^evt_[A-Za-z0-9_]+$'
       OR char_length(_ereignis_id) < 5 OR char_length(_ereignis_id) > 200
       OR _ereignis_typ IS NULL OR char_length(_ereignis_typ) < 1 OR char_length(_ereignis_typ) > 200
       OR _fingerabdruck IS NULL OR _fingerabdruck !~ '^[0-9a-f]{64}$' THEN
      RAISE EXCEPTION 'Das Ereignis ist unvollständig.' USING ERRCODE = '22023';
    END IF;

    erwartet := stripe_ereignis_private.fingerabdruck_bilden(
      _ereignis_id, _ereignis_typ, _kunde, _abo, _status, _gueltig_ab, _gueltig_bis, _anbieter_stand);
    IF erwartet IS DISTINCT FROM _fingerabdruck THEN
      RAISE EXCEPTION 'Fingerabdruck und Verarbeitungseingaben widersprechen sich' USING ERRCODE = '22023';
    END IF;

    ignorieren := _ereignis_typ = 'checkout.session.completed'
      OR _ereignis_typ NOT IN (
        'customer.subscription.created',
        'customer.subscription.updated',
        'customer.subscription.deleted',
        'invoice.paid',
        'invoice.payment_failed'
      );

    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtext('stripe_ereignis_private.ereignisse'), pg_catalog.hashtext(_ereignis_id));

    SELECT * INTO bekannt FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = _ereignis_id FOR UPDATE;
    IF FOUND THEN
      IF bekannt.fingerabdruck IS DISTINCT FROM _fingerabdruck
         OR bekannt.ereignis_typ IS DISTINCT FROM _ereignis_typ
         OR bekannt.kunde_ref IS DISTINCT FROM _kunde
         OR bekannt.abo_ref IS DISTINCT FROM _abo
         OR bekannt.status IS DISTINCT FROM _status
         OR bekannt.gueltig_ab IS DISTINCT FROM _gueltig_ab
         OR bekannt.gueltig_bis IS DISTINCT FROM _gueltig_bis
         OR bekannt.anbieter_stand IS DISTINCT FROM _anbieter_stand THEN
        RAISE EXCEPTION 'Widersprüchliche Ereignisidentität' USING ERRCODE = '22023';
      END IF;

      IF bekannt.ausgang = 'VERARBEITET' THEN
        IF _kunde IS NULL OR _abo IS NULL THEN
          RAISE EXCEPTION 'Die Identitätsbindung ist unvollständig.' USING ERRCODE = '22023';
        END IF;
        PERFORM pg_catalog.pg_advisory_xact_lock(
          pg_catalog.hashtext('stripe_ereignis_private.kunden'), pg_catalog.hashtext(_kunde));
        PERFORM pg_catalog.pg_advisory_xact_lock(
          pg_catalog.hashtext('stripe_ereignis_private.abos'), pg_catalog.hashtext(_abo));
        SELECT * INTO bindung FROM stripe_ereignis_private.abos WHERE abo_ref = _abo FOR UPDATE;
        SELECT konto INTO kunde_konto FROM stripe_ereignis_private.kunden WHERE kunde_ref = _kunde FOR UPDATE;
        IF bindung.abo_ref IS NULL OR kunde_konto IS NULL
           OR bindung.konto IS DISTINCT FROM kunde_konto
           OR bindung.kunde_ref IS DISTINCT FROM _kunde
           OR bekannt.konto IS DISTINCT FROM bindung.konto THEN
          RAISE EXCEPTION 'Die Identitätsbindung ist unvollständig.' USING ERRCODE = '22023';
        END IF;
        PERFORM pg_catalog.pg_advisory_xact_lock(
          pg_catalog.hashtext('abo_private.ki_verbrauch'), pg_catalog.hashtext(bindung.konto::text));
        IF NOT stripe_ereignis_private.konto_aktiv(bindung.konto) THEN
          RAISE EXCEPTION 'Das Konto ist nicht bestätigt.' USING ERRCODE = '22023';
        END IF;
        SELECT * INTO kanonisch FROM abo_private.abos
        WHERE anbieter = 'stripe' AND anbieter_ref = _abo
        FOR UPDATE;
        IF NOT FOUND OR kanonisch.konto IS DISTINCT FROM bindung.konto THEN
          RAISE EXCEPTION 'Die kanonische Kontoinhaberschaft ist nicht bestätigt.' USING ERRCODE = '22023';
        END IF;
        abo_gueltig := stripe_ereignis_private.abo_aktuell_gueltig(bindung.konto, _abo);
        RETURN jsonb_build_object(
          'ok', true,
          'ausgang', 'WIEDERHOLUNG',
          'ereignis_geschrieben', false,
          'abo_geaendert', false,
          'abo_gueltig', abo_gueltig,
          'uebernahme', bekannt.uebernahme
        );
      END IF;

      RETURN jsonb_build_object(
        'ok', true,
        'ausgang', 'WIEDERHOLUNG',
        'ereignis_geschrieben', false,
        'abo_geaendert', false,
        'abo_gueltig', false,
        'uebernahme', NULL
      );
    END IF;

    IF ignorieren THEN
      INSERT INTO stripe_ereignis_private.ereignisse (
        ereignis_id, fingerabdruck, ereignis_typ, ausgang, abo_ref, kunde_ref, status, gueltig_ab, gueltig_bis, anbieter_stand
      ) VALUES (
        _ereignis_id, _fingerabdruck, _ereignis_typ, 'IGNORIERT', _abo, _kunde, _status, _gueltig_ab, _gueltig_bis, _anbieter_stand
      );
      RETURN jsonb_build_object(
        'ok', true,
        'ausgang', 'IGNORIERT',
        'ereignis_geschrieben', true,
        'abo_geaendert', false,
        'abo_gueltig', false,
        'uebernahme', NULL
      );
    END IF;

    IF _kunde IS NULL OR _abo IS NULL OR _status IS NULL
       OR char_length(_kunde) < 1 OR char_length(_kunde) > 200
       OR char_length(_abo) < 1 OR char_length(_abo) > 200
       OR _status NOT IN ('aktiv', 'gekuendigt', 'zahlung_offen', 'beendet', 'unklar')
       OR _gueltig_ab IS NULL OR _gueltig_bis IS NULL OR _anbieter_stand IS NULL
       OR NOT pg_catalog.isfinite(_gueltig_ab) OR NOT pg_catalog.isfinite(_gueltig_bis)
       OR NOT pg_catalog.isfinite(_anbieter_stand) OR _gueltig_bis <= _gueltig_ab THEN
      RAISE EXCEPTION 'Unbekannte oder unvollständige Evidenz.' USING ERRCODE = '22023';
    END IF;

    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtext('stripe_ereignis_private.kunden'), pg_catalog.hashtext(_kunde));
    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtext('stripe_ereignis_private.abos'), pg_catalog.hashtext(_abo));

    SELECT * INTO bindung FROM stripe_ereignis_private.abos WHERE abo_ref = _abo FOR UPDATE;
    SELECT konto INTO kunde_konto FROM stripe_ereignis_private.kunden WHERE kunde_ref = _kunde FOR UPDATE;
    IF bindung.abo_ref IS NULL OR kunde_konto IS NULL
       OR bindung.konto IS DISTINCT FROM kunde_konto
       OR bindung.kunde_ref IS DISTINCT FROM _kunde THEN
      RAISE EXCEPTION 'Die Identitätsbindung ist unvollständig.' USING ERRCODE = '22023';
    END IF;

    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtext('abo_private.ki_verbrauch'), pg_catalog.hashtext(bindung.konto::text));

    IF NOT stripe_ereignis_private.konto_aktiv(bindung.konto) THEN
      RAISE EXCEPTION 'Das Konto ist nicht bestätigt.' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO kanonisch FROM abo_private.abos
    WHERE anbieter = 'stripe' AND anbieter_ref = _abo
    FOR UPDATE;
    IF FOUND AND kanonisch.konto IS DISTINCT FROM bindung.konto THEN
      RAISE EXCEPTION 'Dieses Abo gehört zu einem anderen Konto' USING ERRCODE = '22023';
    END IF;

    uebernahme := public.abo_stand_uebernehmen(
      'stripe', _abo, bindung.konto, _status, _gueltig_ab, _gueltig_bis, _anbieter_stand);
    abo_geaendert := uebernahme IN ('UEBERNOMMEN', 'WIDERSPRUCH');

    INSERT INTO stripe_ereignis_private.ereignisse (
      ereignis_id, fingerabdruck, ereignis_typ, ausgang, abo_ref, kunde_ref, konto, uebernahme,
      status, gueltig_ab, gueltig_bis, anbieter_stand
    ) VALUES (
      _ereignis_id, _fingerabdruck, _ereignis_typ, 'VERARBEITET', _abo, _kunde, bindung.konto, uebernahme,
      _status, _gueltig_ab, _gueltig_bis, _anbieter_stand
    );

    abo_gueltig := stripe_ereignis_private.abo_aktuell_gueltig(bindung.konto, _abo);
    RETURN jsonb_build_object(
      'ok', true,
      'ausgang', 'VERARBEITET',
      'ereignis_geschrieben', true,
      'abo_geaendert', abo_geaendert,
      'abo_gueltig', abo_gueltig,
      'uebernahme', uebernahme
    );
  END;
  $verarbeiten$;
  COMMENT ON FUNCTION public.stripe_ereignis_verarbeiten(text, text, text, text, text, text, timestamptz, timestamptz, timestamptz) IS
    'Verarbeitet ein verifiziertes Anbieterereignis dauerhaft und übernimmt den kanonischen Abo-Stand in derselben Transaktion. Nur service_role. abo_gueltig ist die aktuelle Abo-Gültigkeit, keine Produktberechtigung.';

  REVOKE ALL ON FUNCTION stripe_ereignis_private.konto_aktiv(uuid) FROM PUBLIC, anon, authenticated, service_role;
  REVOKE ALL ON FUNCTION stripe_ereignis_private.abo_aktuell_gueltig(uuid, text) FROM PUBLIC, anon, authenticated, service_role;
  REVOKE ALL ON FUNCTION stripe_ereignis_private.fingerabdruck_bilden(text, text, text, text, text, timestamptz, timestamptz, timestamptz) FROM PUBLIC, anon, authenticated, service_role;
  REVOKE ALL ON FUNCTION public.stripe_identitaet_binden(uuid, text, text) FROM PUBLIC, anon, authenticated;
  REVOKE ALL ON FUNCTION public.stripe_ereignis_verarbeiten(text, text, text, text, text, text, timestamptz, timestamptz, timestamptz) FROM PUBLIC, anon, authenticated;
  GRANT EXECUTE ON FUNCTION public.stripe_identitaet_binden(uuid, text, text) TO service_role;
  GRANT EXECUTE ON FUNCTION public.stripe_ereignis_verarbeiten(text, text, text, text, text, text, timestamptz, timestamptz, timestamptz) TO service_role;
END;
$$;

DO $$
DECLARE
  spalten text;
BEGIN
  IF (
    SELECT array_agg(c.relname::text ORDER BY c.relname)
    FROM pg_class c
    WHERE c.relnamespace = 'stripe_ereignis_private'::regnamespace
      AND c.relkind = 'r'
  ) IS DISTINCT FROM ARRAY['abos', 'ereignisse', 'kunden'] THEN
    RAISE EXCEPTION 'Unerwartetes vorhandenes Objekt: Tabellenbestand weicht ab';
  END IF;
  IF (
    SELECT array_agg(p.proname::text ORDER BY p.proname)
    FROM pg_proc p
    WHERE p.pronamespace = 'stripe_ereignis_private'::regnamespace
  ) IS DISTINCT FROM ARRAY['abo_aktuell_gueltig', 'fingerabdruck_bilden', 'konto_aktiv'] THEN
    RAISE EXCEPTION 'Unerwartetes vorhandenes Objekt: Funktionsbestand weicht ab';
  END IF;

  SELECT string_agg(a.attname || ':' || pg_catalog.format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text, ',' ORDER BY a.attnum)
    INTO spalten
  FROM pg_attribute a
  WHERE a.attrelid = 'stripe_ereignis_private.kunden'::regclass AND a.attnum > 0 AND NOT a.attisdropped;
  IF spalten IS DISTINCT FROM 'kunde_ref:text:true,konto:uuid:true,gebunden_um:timestamp with time zone:true' THEN
    RAISE EXCEPTION 'Unerwartetes vorhandenes Objekt: kunden weicht ab';
  END IF;
  SELECT string_agg(a.attname || ':' || pg_catalog.format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text, ',' ORDER BY a.attnum)
    INTO spalten
  FROM pg_attribute a
  WHERE a.attrelid = 'stripe_ereignis_private.abos'::regclass AND a.attnum > 0 AND NOT a.attisdropped;
  IF spalten IS DISTINCT FROM 'abo_ref:text:true,kunde_ref:text:true,konto:uuid:true,gebunden_um:timestamp with time zone:true' THEN
    RAISE EXCEPTION 'Unerwartetes vorhandenes Objekt: abos weicht ab';
  END IF;
  SELECT string_agg(a.attname || ':' || pg_catalog.format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text, ',' ORDER BY a.attnum)
    INTO spalten
  FROM pg_attribute a
  WHERE a.attrelid = 'stripe_ereignis_private.ereignisse'::regclass AND a.attnum > 0 AND NOT a.attisdropped;
  IF spalten IS DISTINCT FROM 'ereignis_id:text:true,fingerabdruck:text:true,ereignis_typ:text:true,ausgang:text:true,abo_ref:text:false,kunde_ref:text:false,konto:uuid:false,uebernahme:text:false,status:text:false,gueltig_ab:timestamp with time zone:false,gueltig_bis:timestamp with time zone:false,anbieter_stand:timestamp with time zone:false,verarbeitet_um:timestamp with time zone:true' THEN
    RAISE EXCEPTION 'Unerwartetes vorhandenes Objekt: ereignisse weicht ab';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'abos_kunde_konto_fk' AND conrelid = 'stripe_ereignis_private.abos'::regclass AND contype = 'f'
  ) OR (
    SELECT pg_get_constraintdef(oid) FROM pg_constraint
    WHERE conname = 'abos_kunde_konto_fk' AND conrelid = 'stripe_ereignis_private.abos'::regclass
  ) IS DISTINCT FROM 'FOREIGN KEY (kunde_ref, konto) REFERENCES stripe_ereignis_private.kunden(kunde_ref, konto)' THEN
    RAISE EXCEPTION 'Unerwartetes vorhandenes Objekt: strukturelle Kontobindung fehlt';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'kunden_pkey' AND conrelid = 'stripe_ereignis_private.kunden'::regclass AND contype = 'p')
     OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'kunden_konto_eindeutig' AND conrelid = 'stripe_ereignis_private.kunden'::regclass AND contype = 'u')
     OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'kunden_ref_konto' AND conrelid = 'stripe_ereignis_private.kunden'::regclass AND contype = 'u')
     OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'abos_pkey' AND conrelid = 'stripe_ereignis_private.abos'::regclass AND contype = 'p')
     OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ereignisse_pkey' AND conrelid = 'stripe_ereignis_private.ereignisse'::regclass AND contype = 'p')
     OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ereignisse_fingerabdruck_form' AND conrelid = 'stripe_ereignis_private.ereignisse'::regclass AND contype = 'c') THEN
    RAISE EXCEPTION 'Unerwartetes vorhandenes Objekt: Constraints weichen ab';
  END IF;
  IF (
    SELECT array_agg(p.proname::text ORDER BY p.proname)
    FROM pg_proc p
    WHERE p.pronamespace = 'public'::regnamespace
      AND p.proname LIKE 'stripe_%'
  ) IS DISTINCT FROM ARRAY['stripe_ereignis_verarbeiten', 'stripe_identitaet_binden'] THEN
    RAISE EXCEPTION 'Unerwartetes vorhandenes Objekt: öffentliche Stripe-Funktionen weichen ab';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_class c
    WHERE c.relnamespace = 'stripe_ereignis_private'::regnamespace AND c.relkind = 'r' AND NOT c.relrowsecurity
  ) THEN
    RAISE EXCEPTION 'Unerwartetes vorhandenes Objekt: RLS fehlt';
  END IF;
  IF has_table_privilege('service_role', 'stripe_ereignis_private.ereignisse', 'SELECT')
     OR has_function_privilege('authenticated', 'public.stripe_ereignis_verarbeiten(text,text,text,text,text,text,timestamptz,timestamptz,timestamptz)', 'EXECUTE')
     OR NOT has_function_privilege('service_role', 'public.stripe_ereignis_verarbeiten(text,text,text,text,text,text,timestamptz,timestamptz,timestamptz)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Unerwartetes vorhandenes Objekt: Rechte weichen ab';
  END IF;
  IF encode(sha256(convert_to(pg_get_functiondef('public.stripe_identitaet_binden(uuid,text,text)'::regprocedure), 'UTF8')), 'hex')
       IS DISTINCT FROM 'bbca8f4ac2c7598a8889dfdf3f1af71ba5cdf7d75d4679439b2396fee46c482e'
     OR encode(sha256(convert_to(pg_get_functiondef('public.stripe_ereignis_verarbeiten(text,text,text,text,text,text,timestamptz,timestamptz,timestamptz)'::regprocedure), 'UTF8')), 'hex')
       IS DISTINCT FROM 'aefd982043fd52643b9b1af0eac1b77a8c5f9801333c190608847c19a86968a8'
     OR encode(sha256(convert_to(pg_get_functiondef('stripe_ereignis_private.konto_aktiv(uuid)'::regprocedure), 'UTF8')), 'hex')
       IS DISTINCT FROM 'bca7635df270d67c967bbd610b7f8504ee7f68f9470241614ed117b9f5b95262'
     OR encode(sha256(convert_to(pg_get_functiondef('stripe_ereignis_private.abo_aktuell_gueltig(uuid,text)'::regprocedure), 'UTF8')), 'hex')
       IS DISTINCT FROM 'be9a756e682b294674704e026b56cf4906e3b5b25dfc6799f71171816a3c9338'
     OR encode(sha256(convert_to(pg_get_functiondef('stripe_ereignis_private.fingerabdruck_bilden(text,text,text,text,text,timestamptz,timestamptz,timestamptz)'::regprocedure), 'UTF8')), 'hex')
       IS DISTINCT FROM 'e0e0a0281eb6554e9777d9b4e17fb39f9610e43bc88a2b37b6486171e568f79d' THEN
    RAISE EXCEPTION 'Unerwartetes vorhandenes Objekt: Funktionsdefinition weicht ab';
  END IF;
END;
$$;

COMMIT;
