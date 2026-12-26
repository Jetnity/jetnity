-- KANDIDAT, NICHT ANGEWENDET. Keine CI und kein Skript führt diese Datei gegen
-- eine gehostete Datenbank aus. Installation nur nach ausdrücklichem PO-Go.
--
-- Dauerhaftes Ereignisbuch und Identitätsbindung für später verifizierte
-- Anbieterereignisse. Keine Karten, keine Geheimnisse, keine vollständigen
-- Anbieter-Payloads. Die kanonische Abo-Wahrheit bleibt public.abo_stand_uebernehmen().
-- Die Produktberechtigung bleibt public.ki_anfrage_beanspruchen().
-- Ereignisidentität und Verarbeitungsfingerabdruck bleiben getrennt.
--
-- Idempotent: Ein zweiter Lauf ändert keine Zeile. Eine Transaktion.
-- Vorhandene abweichende Objekte werden abgelehnt und nicht übernommen.
-- Es wird kein bestehendes fremdes Objekt geändert. Keine Freigabe.
-- Keine Forward-Migration und kein stiller Umbau einer bestehenden Installation.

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
  IF to_regprocedure('public.stripe_ereignis_verarbeiten(text,text,text,text,text,text,timestamptz,timestamptz,timestamptz)') IS NOT NULL THEN
    RAISE EXCEPTION 'Unerwartetes vorhandenes Objekt: alte Schreibsignatur';
  END IF;
END;
$$;

DO $$
DECLARE
  vorhanden boolean;
BEGIN
  vorhanden := to_regnamespace('stripe_ereignis_private') IS NOT NULL
    OR to_regprocedure('public.stripe_identitaet_binden(uuid,text,text)') IS NOT NULL
    OR to_regprocedure('public.stripe_ereignis_verarbeiten(text,text,text,text,text,text,text,text,text,timestamptz,text,text,timestamptz,text,timestamptz,text,boolean,text,text,text,text,timestamptz,text,text,text,timestamptz,timestamptz,timestamptz)') IS NOT NULL;

  IF vorhanden THEN
    -- Bestehende Objekte nur prüfen. Nichts anlegen, nichts ersetzen, nichts übernehmen.
    IF to_regnamespace('stripe_ereignis_private') IS NULL
       OR to_regclass('stripe_ereignis_private.kunden') IS NULL
       OR to_regclass('stripe_ereignis_private.abos') IS NULL
       OR to_regclass('stripe_ereignis_private.ereignisse') IS NULL
       OR to_regprocedure('public.stripe_identitaet_binden(uuid,text,text)') IS NULL
       OR to_regprocedure('public.stripe_ereignis_verarbeiten(text,text,text,text,text,text,text,text,text,timestamptz,text,text,timestamptz,text,timestamptz,text,boolean,text,text,text,text,timestamptz,text,text,text,timestamptz,timestamptz,timestamptz)') IS NULL
       OR to_regprocedure('stripe_ereignis_private.konto_aktiv(uuid)') IS NULL
       OR to_regprocedure('stripe_ereignis_private.abo_aktuell_gueltig(uuid,text)') IS NULL
       OR to_regprocedure('stripe_ereignis_private.fingerabdruck_bilden(text,text,text,text,text,timestamptz,timestamptz,timestamptz)') IS NULL
       OR to_regprocedure('stripe_ereignis_private.ereignis_identitaet_bilden(text,text,text,text,text,text,text,text,timestamptz,text,text,timestamptz,text,timestamptz,text,boolean,text,text,text,text,timestamptz,text)') IS NULL THEN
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
    ereignis_identitaet text NOT NULL,
    identitaet_format text NOT NULL,
    objekt_art text,
    objekt_art_lage text NOT NULL,
    kunde_lage text NOT NULL,
    abo_lage text NOT NULL,
    ereignis_erstellt timestamptz NOT NULL,
    status_roh text,
    status_roh_lage text NOT NULL,
    periode_ab_roh timestamptz,
    periode_ab_lage text NOT NULL,
    periode_bis_roh timestamptz,
    periode_bis_lage text NOT NULL,
    cancel_at_period_end boolean,
    cancel_at_period_end_lage text NOT NULL,
    pause_collection_lage text NOT NULL,
    pause_verhalten text,
    pause_verhalten_lage text NOT NULL,
    pause_wiederaufnahme timestamptz,
    pause_wiederaufnahme_lage text NOT NULL,
    CONSTRAINT ereignisse_pkey PRIMARY KEY (ereignis_id),
    CONSTRAINT ereignisse_id_form CHECK (ereignis_id ~ '^evt_[A-Za-z0-9_]+$' AND char_length(ereignis_id) BETWEEN 5 AND 200),
    CONSTRAINT ereignisse_fingerabdruck_form CHECK (fingerabdruck ~ '^[0-9a-f]{64}$'),
    CONSTRAINT ereignisse_identitaet_form CHECK (ereignis_identitaet ~ '^[0-9a-f]{64}$'),
    CONSTRAINT ereignisse_identitaet_format CHECK (identitaet_format = 'stripe-ereignis-identitaet-1'),
    CONSTRAINT ereignisse_typ_laenge CHECK (char_length(ereignis_typ) BETWEEN 1 AND 200),
    CONSTRAINT ereignisse_ausgang CHECK (ausgang IN ('VERARBEITET', 'IGNORIERT')),
    CONSTRAINT ereignisse_abo_laenge CHECK (abo_ref IS NULL OR char_length(abo_ref) BETWEEN 1 AND 200),
    CONSTRAINT ereignisse_kunde_laenge CHECK (kunde_ref IS NULL OR char_length(kunde_ref) BETWEEN 1 AND 200),
    CONSTRAINT ereignisse_uebernahme CHECK (uebernahme IS NULL OR uebernahme IN ('UEBERNOMMEN', 'UNVERAENDERT', 'VERALTET', 'WIDERSPRUCH')),
    CONSTRAINT ereignisse_status CHECK (status IS NULL OR status IN ('aktiv', 'gekuendigt', 'zahlung_offen', 'beendet', 'unklar')),
    CONSTRAINT ereignisse_objekt_art_lage CHECK (objekt_art_lage IN ('FEHLEND', 'NULL', 'GUELTIG')),
    CONSTRAINT ereignisse_kunde_lage CHECK (kunde_lage IN ('FEHLEND', 'NULL', 'GUELTIG')),
    CONSTRAINT ereignisse_abo_lage CHECK (abo_lage IN ('FEHLEND', 'NULL', 'GUELTIG')),
    CONSTRAINT ereignisse_status_roh_lage CHECK (status_roh_lage IN ('FEHLEND', 'NULL', 'GUELTIG')),
    CONSTRAINT ereignisse_periode_ab_lage CHECK (periode_ab_lage IN ('FEHLEND', 'NULL', 'GUELTIG')),
    CONSTRAINT ereignisse_periode_bis_lage CHECK (periode_bis_lage IN ('FEHLEND', 'NULL', 'GUELTIG')),
    CONSTRAINT ereignisse_cancel_lage CHECK (cancel_at_period_end_lage IN ('FEHLEND', 'NULL', 'GUELTIG')),
    CONSTRAINT ereignisse_pause_lage CHECK (pause_collection_lage IN ('FEHLEND', 'NULL', 'GUELTIG')),
    CONSTRAINT ereignisse_pause_verhalten_lage CHECK (pause_verhalten_lage IN ('FEHLEND', 'NULL', 'GUELTIG')),
    CONSTRAINT ereignisse_pause_wieder_lage CHECK (pause_wiederaufnahme_lage IN ('FEHLEND', 'NULL', 'GUELTIG')),
    CONSTRAINT ereignisse_objekt_art_wert CHECK ((objekt_art_lage = 'GUELTIG') = (objekt_art IS NOT NULL)),
    CONSTRAINT ereignisse_kunde_wert CHECK ((kunde_lage = 'GUELTIG') = (kunde_ref IS NOT NULL)),
    CONSTRAINT ereignisse_abo_wert CHECK ((abo_lage = 'GUELTIG') = (abo_ref IS NOT NULL)),
    CONSTRAINT ereignisse_status_roh_wert CHECK ((status_roh_lage = 'GUELTIG') = (status_roh IS NOT NULL)),
    CONSTRAINT ereignisse_periode_ab_wert CHECK ((periode_ab_lage = 'GUELTIG') = (periode_ab_roh IS NOT NULL)),
    CONSTRAINT ereignisse_periode_bis_wert CHECK ((periode_bis_lage = 'GUELTIG') = (periode_bis_roh IS NOT NULL)),
    CONSTRAINT ereignisse_cancel_wert CHECK ((cancel_at_period_end_lage = 'GUELTIG') = (cancel_at_period_end IS NOT NULL)),
    CONSTRAINT ereignisse_pause_verhalten_wert CHECK ((pause_verhalten_lage = 'GUELTIG') = (pause_verhalten IS NOT NULL)),
    CONSTRAINT ereignisse_pause_wieder_wert CHECK ((pause_wiederaufnahme_lage = 'GUELTIG') = (pause_wiederaufnahme IS NOT NULL))
  );
  COMMENT ON TABLE stripe_ereignis_private.ereignisse IS
    'Datensparsames Ereignisbuch. Speichert Kennung, Ereignisidentität, Fingerabdruck, Typ, verarbeitete Eingaben und Ausgang. Keine Produktberechtigung und keine Anbieter-Payload.';
  COMMENT ON COLUMN stripe_ereignis_private.ereignisse.fingerabdruck IS
    'SHA-256 der kanonischen Verarbeitungseingaben. Der Wortlaut des Ereignisses steht hier nicht.';
  COMMENT ON COLUMN stripe_ereignis_private.ereignisse.ereignis_identitaet IS
    'SHA-256 der kanonischen Ereignisidentität stripe-ereignis-identitaet-1. Enthält keinen Snapshot.';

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
          pg_catalog.jsonb_build_array(
            pg_catalog.jsonb_build_object(
              'feld', 'ereignis_id',
              'typ', 'text',
              'wert', CASE WHEN _ereignis_id IS NULL THEN 'null'::jsonb ELSE pg_catalog.to_jsonb(_ereignis_id) END
            ),
            pg_catalog.jsonb_build_object(
              'feld', 'ereignis_typ',
              'typ', 'text',
              'wert', CASE WHEN _ereignis_typ IS NULL THEN 'null'::jsonb ELSE pg_catalog.to_jsonb(_ereignis_typ) END
            ),
            pg_catalog.jsonb_build_object(
              'feld', 'kunde',
              'typ', 'text',
              'wert', CASE WHEN _kunde IS NULL THEN 'null'::jsonb ELSE pg_catalog.to_jsonb(_kunde) END
            ),
            pg_catalog.jsonb_build_object(
              'feld', 'abo',
              'typ', 'text',
              'wert', CASE WHEN _abo IS NULL THEN 'null'::jsonb ELSE pg_catalog.to_jsonb(_abo) END
            ),
            pg_catalog.jsonb_build_object(
              'feld', 'status',
              'typ', 'text',
              'wert', CASE WHEN _status IS NULL THEN 'null'::jsonb ELSE pg_catalog.to_jsonb(_status) END
            ),
            pg_catalog.jsonb_build_object(
              'feld', 'gueltig_ab',
              'typ', 'timestamptz',
              'wert', CASE
                WHEN _gueltig_ab IS NULL THEN 'null'::jsonb
                ELSE pg_catalog.to_jsonb(pg_catalog.to_char(_gueltig_ab AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))
              END
            ),
            pg_catalog.jsonb_build_object(
              'feld', 'gueltig_bis',
              'typ', 'timestamptz',
              'wert', CASE
                WHEN _gueltig_bis IS NULL THEN 'null'::jsonb
                ELSE pg_catalog.to_jsonb(pg_catalog.to_char(_gueltig_bis AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))
              END
            ),
            pg_catalog.jsonb_build_object(
              'feld', 'anbieter_stand',
              'typ', 'timestamptz',
              'wert', CASE
                WHEN _anbieter_stand IS NULL THEN 'null'::jsonb
                ELSE pg_catalog.to_jsonb(pg_catalog.to_char(_anbieter_stand AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))
              END
            )
          )::text,
          'UTF8'
        )
      ),
      'hex'
    );
  $finger$;

  CREATE FUNCTION stripe_ereignis_private.ereignis_identitaet_bilden(
    _ereignis_id text,
    _ereignis_typ text,
    _objekt_art text,
    _objekt_art_lage text,
    _kunde text,
    _kunde_lage text,
    _abo text,
    _abo_lage text,
    _ereignis_erstellt timestamptz,
    _status_roh text,
    _status_roh_lage text,
    _periode_ab_roh timestamptz,
    _periode_ab_lage text,
    _periode_bis_roh timestamptz,
    _periode_bis_lage text,
    _cancel_at_period_end boolean,
    _cancel_at_period_end_lage text,
    _pause_collection_lage text,
    _pause_verhalten text,
    _pause_verhalten_lage text,
    _pause_wiederaufnahme timestamptz,
    _pause_wiederaufnahme_lage text
  )
  RETURNS text
  LANGUAGE sql
  IMMUTABLE
  SECURITY DEFINER
  SET search_path = ''
  AS $ident$
    SELECT pg_catalog.encode(
      pg_catalog.sha256(
        pg_catalog.convert_to(
          'format=stripe-ereignis-identitaet-1' || chr(10)
          || 'ereignis_id|GUELTIG|text|' || pg_catalog.octet_length(pg_catalog.convert_to(_ereignis_id, 'UTF8'))::text || ':' || _ereignis_id || chr(10)
          || 'ereignis_typ|GUELTIG|text|' || pg_catalog.octet_length(pg_catalog.convert_to(_ereignis_typ, 'UTF8'))::text || ':' || _ereignis_typ || chr(10)
          || 'objekt_art|' || _objekt_art_lage || '|text|' || CASE WHEN _objekt_art_lage = 'GUELTIG' THEN pg_catalog.octet_length(pg_catalog.convert_to(_objekt_art, 'UTF8'))::text || ':' || _objekt_art ELSE '' END || chr(10)
          || 'kunde|' || _kunde_lage || '|text|' || CASE WHEN _kunde_lage = 'GUELTIG' THEN pg_catalog.octet_length(pg_catalog.convert_to(_kunde, 'UTF8'))::text || ':' || _kunde ELSE '' END || chr(10)
          || 'abo|' || _abo_lage || '|text|' || CASE WHEN _abo_lage = 'GUELTIG' THEN pg_catalog.octet_length(pg_catalog.convert_to(_abo, 'UTF8'))::text || ':' || _abo ELSE '' END || chr(10)
          || 'ereignis_erstellt|GUELTIG|timestamptz|' || pg_catalog.to_char(_ereignis_erstellt AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') || chr(10)
          || 'status_roh|' || _status_roh_lage || '|text|' || CASE WHEN _status_roh_lage = 'GUELTIG' THEN pg_catalog.octet_length(pg_catalog.convert_to(_status_roh, 'UTF8'))::text || ':' || _status_roh ELSE '' END || chr(10)
          || 'periode_ab|' || _periode_ab_lage || '|timestamptz|' || CASE WHEN _periode_ab_lage = 'GUELTIG' THEN pg_catalog.to_char(_periode_ab_roh AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') ELSE '' END || chr(10)
          || 'periode_bis|' || _periode_bis_lage || '|timestamptz|' || CASE WHEN _periode_bis_lage = 'GUELTIG' THEN pg_catalog.to_char(_periode_bis_roh AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') ELSE '' END || chr(10)
          || 'cancel_at_period_end|' || _cancel_at_period_end_lage || '|boolean|' || CASE WHEN _cancel_at_period_end_lage = 'GUELTIG' THEN CASE WHEN _cancel_at_period_end THEN 'true' ELSE 'false' END ELSE '' END || chr(10)
          || 'pause_collection|' || _pause_collection_lage || '|objekt|' || chr(10)
          || 'pause_verhalten|' || _pause_verhalten_lage || '|text|' || CASE WHEN _pause_verhalten_lage = 'GUELTIG' THEN pg_catalog.octet_length(pg_catalog.convert_to(_pause_verhalten, 'UTF8'))::text || ':' || _pause_verhalten ELSE '' END || chr(10)
          || 'pause_wiederaufnahme|' || _pause_wiederaufnahme_lage || '|timestamptz|' || CASE WHEN _pause_wiederaufnahme_lage = 'GUELTIG' THEN pg_catalog.to_char(_pause_wiederaufnahme AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') ELSE '' END,
          'UTF8'
        )
      ),
      'hex'
    );
  $ident$;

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
      RAISE EXCEPTION 'Die Identitätsbindung ist unvollständig.' USING ERRCODE = 'JT002';
    END IF;
    IF NOT stripe_ereignis_private.konto_aktiv(_konto) THEN
      RAISE EXCEPTION 'Das Konto ist nicht bestätigt.' USING ERRCODE = 'JT002';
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
      RAISE EXCEPTION 'Dieser Kunde gehört zu einem anderen Konto' USING ERRCODE = 'JT002';
    END IF;
    IF konto_kunde IS NOT NULL AND konto_kunde IS DISTINCT FROM _kunde THEN
      RAISE EXCEPTION 'Dieses Konto ist bereits an einen anderen Kunden gebunden' USING ERRCODE = 'JT002';
    END IF;
    IF bisher_abo.abo_ref IS NOT NULL AND (
         bisher_abo.konto IS DISTINCT FROM _konto OR bisher_abo.kunde_ref IS DISTINCT FROM _kunde
       ) THEN
      RAISE EXCEPTION 'Dieses Abonnement gehört zu einer anderen Zuordnung' USING ERRCODE = 'JT002';
    END IF;
    IF kanonisch.anbieter_ref IS NOT NULL AND kanonisch.konto IS DISTINCT FROM _konto THEN
      RAISE EXCEPTION 'Dieses Abo gehört zu einem anderen Konto' USING ERRCODE = 'JT002';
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
    _ereignis_identitaet text,
    _objekt_art text,
    _objekt_art_lage text,
    _kunde text,
    _kunde_lage text,
    _abo text,
    _abo_lage text,
    _ereignis_erstellt timestamptz,
    _status_roh text,
    _status_roh_lage text,
    _periode_ab_roh timestamptz,
    _periode_ab_lage text,
    _periode_bis_roh timestamptz,
    _periode_bis_lage text,
    _cancel_at_period_end boolean,
    _cancel_at_period_end_lage text,
    _pause_collection_lage text,
    _pause_verhalten text,
    _pause_verhalten_lage text,
    _pause_wiederaufnahme timestamptz,
    _pause_wiederaufnahme_lage text,
    _fingerabdruck text,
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
    erwartet_identitaet text;
    gespeichert_identitaet text;
    abo_gueltig boolean;
    abo_geaendert boolean;
  BEGIN
    IF coalesce(auth.role(), '') <> 'service_role' THEN
      RAISE EXCEPTION 'Diese Funktion ist nur serverseitig erreichbar.' USING ERRCODE = '42501';
    END IF;
    IF _ereignis_id IS NULL OR _ereignis_id !~ '^evt_[A-Za-z0-9_]+$'
       OR char_length(_ereignis_id) < 5 OR char_length(_ereignis_id) > 200
       OR _ereignis_typ IS NULL OR char_length(_ereignis_typ) < 1 OR char_length(_ereignis_typ) > 200
       OR _fingerabdruck IS NULL OR _fingerabdruck !~ '^[0-9a-f]{64}$'
       OR _ereignis_identitaet IS NULL OR _ereignis_identitaet !~ '^[0-9a-f]{64}$'
       OR _ereignis_erstellt IS NULL OR NOT pg_catalog.isfinite(_ereignis_erstellt)
       OR _objekt_art_lage IS NULL OR _objekt_art_lage NOT IN ('FEHLEND', 'NULL', 'GUELTIG')
       OR _kunde_lage IS NULL OR _kunde_lage NOT IN ('FEHLEND', 'NULL', 'GUELTIG')
       OR _abo_lage IS NULL OR _abo_lage NOT IN ('FEHLEND', 'NULL', 'GUELTIG')
       OR _status_roh_lage IS NULL OR _status_roh_lage NOT IN ('FEHLEND', 'NULL', 'GUELTIG')
       OR _periode_ab_lage IS NULL OR _periode_ab_lage NOT IN ('FEHLEND', 'NULL', 'GUELTIG')
       OR _periode_bis_lage IS NULL OR _periode_bis_lage NOT IN ('FEHLEND', 'NULL', 'GUELTIG')
       OR _cancel_at_period_end_lage IS NULL OR _cancel_at_period_end_lage NOT IN ('FEHLEND', 'NULL', 'GUELTIG')
       OR _pause_collection_lage IS NULL OR _pause_collection_lage NOT IN ('FEHLEND', 'NULL', 'GUELTIG')
       OR _pause_verhalten_lage IS NULL OR _pause_verhalten_lage NOT IN ('FEHLEND', 'NULL', 'GUELTIG')
       OR _pause_wiederaufnahme_lage IS NULL OR _pause_wiederaufnahme_lage NOT IN ('FEHLEND', 'NULL', 'GUELTIG')
       OR ((_objekt_art_lage = 'GUELTIG') <> (_objekt_art IS NOT NULL))
       OR ((_kunde_lage = 'GUELTIG') <> (_kunde IS NOT NULL))
       OR ((_abo_lage = 'GUELTIG') <> (_abo IS NOT NULL))
       OR ((_status_roh_lage = 'GUELTIG') <> (_status_roh IS NOT NULL))
       OR ((_periode_ab_lage = 'GUELTIG') <> (_periode_ab_roh IS NOT NULL))
       OR ((_periode_bis_lage = 'GUELTIG') <> (_periode_bis_roh IS NOT NULL))
       OR ((_cancel_at_period_end_lage = 'GUELTIG') <> (_cancel_at_period_end IS NOT NULL))
       OR ((_pause_verhalten_lage = 'GUELTIG') <> (_pause_verhalten IS NOT NULL))
       OR ((_pause_wiederaufnahme_lage = 'GUELTIG') <> (_pause_wiederaufnahme IS NOT NULL)) THEN
      RAISE EXCEPTION 'Das Ereignis ist unvollständig.' USING ERRCODE = 'JT003';
    END IF;

    erwartet_identitaet := stripe_ereignis_private.ereignis_identitaet_bilden(
      _ereignis_id, _ereignis_typ, _objekt_art, _objekt_art_lage, _kunde, _kunde_lage, _abo, _abo_lage,
      _ereignis_erstellt, _status_roh, _status_roh_lage, _periode_ab_roh, _periode_ab_lage,
      _periode_bis_roh, _periode_bis_lage, _cancel_at_period_end, _cancel_at_period_end_lage,
      _pause_collection_lage, _pause_verhalten, _pause_verhalten_lage, _pause_wiederaufnahme, _pause_wiederaufnahme_lage);
    IF erwartet_identitaet IS DISTINCT FROM _ereignis_identitaet THEN
      RAISE EXCEPTION 'Identitätshash und Identitätsfelder widersprechen sich' USING ERRCODE = 'JT003';
    END IF;

    erwartet := stripe_ereignis_private.fingerabdruck_bilden(
      _ereignis_id, _ereignis_typ, _kunde, _abo, _status, _gueltig_ab, _gueltig_bis, _anbieter_stand);
    IF erwartet IS DISTINCT FROM _fingerabdruck THEN
      RAISE EXCEPTION 'Fingerabdruck und Verarbeitungseingaben widersprechen sich' USING ERRCODE = 'JT003';
    END IF;

    ignorieren := _ereignis_typ = 'checkout.session.completed'
      OR _ereignis_typ NOT IN (
        'customer.subscription.created',
        'customer.subscription.updated',
        'customer.subscription.deleted',
        'invoice.paid',
        'invoice.payment_failed'
      );
    IF ignorieren AND (
      _status IS NOT NULL OR _gueltig_ab IS NOT NULL OR _gueltig_bis IS NOT NULL OR _anbieter_stand IS NOT NULL
    ) THEN
      RAISE EXCEPTION 'Ignorierte Ereignisse tragen keine Snapshot-Version.' USING ERRCODE = 'JT003';
    END IF;

    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtext('stripe_ereignis_private.ereignisse'), pg_catalog.hashtext(_ereignis_id));

    SELECT * INTO bekannt FROM stripe_ereignis_private.ereignisse WHERE ereignis_id = _ereignis_id FOR UPDATE;
    IF FOUND THEN
      gespeichert_identitaet := stripe_ereignis_private.ereignis_identitaet_bilden(
        bekannt.ereignis_id, bekannt.ereignis_typ, bekannt.objekt_art, bekannt.objekt_art_lage,
        bekannt.kunde_ref, bekannt.kunde_lage, bekannt.abo_ref, bekannt.abo_lage,
        bekannt.ereignis_erstellt, bekannt.status_roh, bekannt.status_roh_lage,
        bekannt.periode_ab_roh, bekannt.periode_ab_lage, bekannt.periode_bis_roh, bekannt.periode_bis_lage,
        bekannt.cancel_at_period_end, bekannt.cancel_at_period_end_lage, bekannt.pause_collection_lage,
        bekannt.pause_verhalten, bekannt.pause_verhalten_lage, bekannt.pause_wiederaufnahme, bekannt.pause_wiederaufnahme_lage);
      IF gespeichert_identitaet IS DISTINCT FROM bekannt.ereignis_identitaet
         OR bekannt.identitaet_format IS DISTINCT FROM 'stripe-ereignis-identitaet-1' THEN
        RAISE EXCEPTION 'Gespeicherte Ereignisidentität ist widersprüchlich' USING ERRCODE = 'JT003';
      END IF;
      IF bekannt.ereignis_identitaet IS DISTINCT FROM _ereignis_identitaet
         OR bekannt.ereignis_typ IS DISTINCT FROM _ereignis_typ
         OR bekannt.objekt_art IS DISTINCT FROM _objekt_art
         OR bekannt.objekt_art_lage IS DISTINCT FROM _objekt_art_lage
         OR bekannt.kunde_ref IS DISTINCT FROM _kunde
         OR bekannt.kunde_lage IS DISTINCT FROM _kunde_lage
         OR bekannt.abo_ref IS DISTINCT FROM _abo
         OR bekannt.abo_lage IS DISTINCT FROM _abo_lage
         OR bekannt.ereignis_erstellt IS DISTINCT FROM _ereignis_erstellt
         OR bekannt.status_roh IS DISTINCT FROM _status_roh
         OR bekannt.status_roh_lage IS DISTINCT FROM _status_roh_lage
         OR bekannt.periode_ab_roh IS DISTINCT FROM _periode_ab_roh
         OR bekannt.periode_ab_lage IS DISTINCT FROM _periode_ab_lage
         OR bekannt.periode_bis_roh IS DISTINCT FROM _periode_bis_roh
         OR bekannt.periode_bis_lage IS DISTINCT FROM _periode_bis_lage
         OR bekannt.cancel_at_period_end IS DISTINCT FROM _cancel_at_period_end
         OR bekannt.cancel_at_period_end_lage IS DISTINCT FROM _cancel_at_period_end_lage
         OR bekannt.pause_collection_lage IS DISTINCT FROM _pause_collection_lage
         OR bekannt.pause_verhalten IS DISTINCT FROM _pause_verhalten
         OR bekannt.pause_verhalten_lage IS DISTINCT FROM _pause_verhalten_lage
         OR bekannt.pause_wiederaufnahme IS DISTINCT FROM _pause_wiederaufnahme
         OR bekannt.pause_wiederaufnahme_lage IS DISTINCT FROM _pause_wiederaufnahme_lage THEN
        RAISE EXCEPTION 'Widersprüchliche Ereignisidentität' USING ERRCODE = 'JT001';
      END IF;

      IF bekannt.ausgang = 'VERARBEITET' THEN
        IF bekannt.kunde_ref IS NULL OR bekannt.abo_ref IS NULL THEN
          RAISE EXCEPTION 'Die Identitätsbindung ist unvollständig.' USING ERRCODE = 'JT002';
        END IF;
        PERFORM pg_catalog.pg_advisory_xact_lock(
          pg_catalog.hashtext('stripe_ereignis_private.kunden'), pg_catalog.hashtext(bekannt.kunde_ref));
        PERFORM pg_catalog.pg_advisory_xact_lock(
          pg_catalog.hashtext('stripe_ereignis_private.abos'), pg_catalog.hashtext(bekannt.abo_ref));
        SELECT * INTO bindung FROM stripe_ereignis_private.abos WHERE abo_ref = bekannt.abo_ref FOR UPDATE;
        SELECT konto INTO kunde_konto FROM stripe_ereignis_private.kunden WHERE kunde_ref = bekannt.kunde_ref FOR UPDATE;
        IF bindung.abo_ref IS NULL OR kunde_konto IS NULL
           OR bindung.konto IS DISTINCT FROM kunde_konto
           OR bindung.kunde_ref IS DISTINCT FROM bekannt.kunde_ref
           OR bekannt.konto IS DISTINCT FROM bindung.konto THEN
          RAISE EXCEPTION 'Die Identitätsbindung ist unvollständig.' USING ERRCODE = 'JT002';
        END IF;
        PERFORM pg_catalog.pg_advisory_xact_lock(
          pg_catalog.hashtext('abo_private.ki_verbrauch'), pg_catalog.hashtext(bindung.konto::text));
        IF NOT stripe_ereignis_private.konto_aktiv(bindung.konto) THEN
          RAISE EXCEPTION 'Das Konto ist nicht bestätigt.' USING ERRCODE = 'JT002';
        END IF;
        SELECT * INTO kanonisch FROM abo_private.abos
        WHERE anbieter = 'stripe' AND anbieter_ref = bekannt.abo_ref
        FOR UPDATE;
        IF NOT FOUND OR kanonisch.konto IS DISTINCT FROM bindung.konto THEN
          RAISE EXCEPTION 'Die kanonische Kontoinhaberschaft ist nicht bestätigt.' USING ERRCODE = 'JT002';
        END IF;
        abo_gueltig := stripe_ereignis_private.abo_aktuell_gueltig(bindung.konto, bekannt.abo_ref);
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
        ereignis_id, fingerabdruck, ereignis_typ, ausgang, abo_ref, kunde_ref, status, gueltig_ab, gueltig_bis, anbieter_stand,
        ereignis_identitaet, identitaet_format, objekt_art, objekt_art_lage, kunde_lage, abo_lage, ereignis_erstellt,
        status_roh, status_roh_lage, periode_ab_roh, periode_ab_lage, periode_bis_roh, periode_bis_lage,
        cancel_at_period_end, cancel_at_period_end_lage, pause_collection_lage, pause_verhalten, pause_verhalten_lage,
        pause_wiederaufnahme, pause_wiederaufnahme_lage
      ) VALUES (
        _ereignis_id, _fingerabdruck, _ereignis_typ, 'IGNORIERT', _abo, _kunde, _status, _gueltig_ab, _gueltig_bis, _anbieter_stand,
        _ereignis_identitaet, 'stripe-ereignis-identitaet-1', _objekt_art, _objekt_art_lage, _kunde_lage, _abo_lage, _ereignis_erstellt,
        _status_roh, _status_roh_lage, _periode_ab_roh, _periode_ab_lage, _periode_bis_roh, _periode_bis_lage,
        _cancel_at_period_end, _cancel_at_period_end_lage, _pause_collection_lage, _pause_verhalten, _pause_verhalten_lage,
        _pause_wiederaufnahme, _pause_wiederaufnahme_lage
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
      RAISE EXCEPTION 'Unbekannte oder unvollständige Evidenz.' USING ERRCODE = 'JT003';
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
      RAISE EXCEPTION 'Die Identitätsbindung ist unvollständig.' USING ERRCODE = 'JT002';
    END IF;

    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtext('abo_private.ki_verbrauch'), pg_catalog.hashtext(bindung.konto::text));

    IF NOT stripe_ereignis_private.konto_aktiv(bindung.konto) THEN
      RAISE EXCEPTION 'Das Konto ist nicht bestätigt.' USING ERRCODE = 'JT002';
    END IF;

    SELECT * INTO kanonisch FROM abo_private.abos
    WHERE anbieter = 'stripe' AND anbieter_ref = _abo
    FOR UPDATE;
    IF FOUND AND kanonisch.konto IS DISTINCT FROM bindung.konto THEN
      RAISE EXCEPTION 'Dieses Abo gehört zu einem anderen Konto' USING ERRCODE = 'JT002';
    END IF;

    uebernahme := public.abo_stand_uebernehmen(
      'stripe', _abo, bindung.konto, _status, _gueltig_ab, _gueltig_bis, _anbieter_stand);
    abo_geaendert := uebernahme IN ('UEBERNOMMEN', 'WIDERSPRUCH');

    INSERT INTO stripe_ereignis_private.ereignisse (
      ereignis_id, fingerabdruck, ereignis_typ, ausgang, abo_ref, kunde_ref, konto, uebernahme,
      status, gueltig_ab, gueltig_bis, anbieter_stand,
      ereignis_identitaet, identitaet_format, objekt_art, objekt_art_lage, kunde_lage, abo_lage, ereignis_erstellt,
      status_roh, status_roh_lage, periode_ab_roh, periode_ab_lage, periode_bis_roh, periode_bis_lage,
      cancel_at_period_end, cancel_at_period_end_lage, pause_collection_lage, pause_verhalten, pause_verhalten_lage,
      pause_wiederaufnahme, pause_wiederaufnahme_lage
    ) VALUES (
      _ereignis_id, _fingerabdruck, _ereignis_typ, 'VERARBEITET', _abo, _kunde, bindung.konto, uebernahme,
      _status, _gueltig_ab, _gueltig_bis, _anbieter_stand,
      _ereignis_identitaet, 'stripe-ereignis-identitaet-1', _objekt_art, _objekt_art_lage, _kunde_lage, _abo_lage, _ereignis_erstellt,
      _status_roh, _status_roh_lage, _periode_ab_roh, _periode_ab_lage, _periode_bis_roh, _periode_bis_lage,
      _cancel_at_period_end, _cancel_at_period_end_lage, _pause_collection_lage, _pause_verhalten, _pause_verhalten_lage,
      _pause_wiederaufnahme, _pause_wiederaufnahme_lage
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
  COMMENT ON FUNCTION public.stripe_ereignis_verarbeiten(text, text, text, text, text, text, text, text, text, timestamptz, text, text, timestamptz, text, timestamptz, text, boolean, text, text, text, text, timestamptz, text, text, text, timestamptz, timestamptz, timestamptz) IS
    'Verarbeitet ein verifiziertes Anbieterereignis dauerhaft und übernimmt den kanonischen Abo-Stand in derselben Transaktion. Nur service_role. abo_gueltig ist die aktuelle Abo-Gültigkeit, keine Produktberechtigung.';

  REVOKE ALL ON FUNCTION stripe_ereignis_private.konto_aktiv(uuid) FROM PUBLIC, anon, authenticated, service_role;
  REVOKE ALL ON FUNCTION stripe_ereignis_private.abo_aktuell_gueltig(uuid, text) FROM PUBLIC, anon, authenticated, service_role;
  REVOKE ALL ON FUNCTION stripe_ereignis_private.fingerabdruck_bilden(text, text, text, text, text, timestamptz, timestamptz, timestamptz) FROM PUBLIC, anon, authenticated, service_role;
  REVOKE ALL ON FUNCTION stripe_ereignis_private.ereignis_identitaet_bilden(text,text,text,text,text,text,text,text,timestamptz,text,text,timestamptz,text,timestamptz,text,boolean,text,text,text,text,timestamptz,text) FROM PUBLIC, anon, authenticated, service_role;
  REVOKE ALL ON FUNCTION public.stripe_identitaet_binden(uuid, text, text) FROM PUBLIC, anon, authenticated;
  REVOKE ALL ON FUNCTION public.stripe_ereignis_verarbeiten(text, text, text, text, text, text, text, text, text, timestamptz, text, text, timestamptz, text, timestamptz, text, boolean, text, text, text, text, timestamptz, text, text, text, timestamptz, timestamptz, timestamptz) FROM PUBLIC, anon, authenticated;
  GRANT EXECUTE ON FUNCTION public.stripe_identitaet_binden(uuid, text, text) TO service_role;
  GRANT EXECUTE ON FUNCTION public.stripe_ereignis_verarbeiten(text, text, text, text, text, text, text, text, text, timestamptz, text, text, timestamptz, text, timestamptz, text, boolean, text, text, text, text, timestamptz, text, text, text, timestamptz, timestamptz, timestamptz) TO service_role;
END;
$$;

\ir katalog.sql

COMMIT;
