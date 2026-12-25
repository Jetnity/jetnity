-- KANDIDAT, NICHT ANGEWENDET. Keine CI und kein Skript führt diese Datei gegen
-- eine gehostete Datenbank aus. Installation nur nach ausdrücklichem PO-Go.
--
-- Dauerhaftes Ereignisbuch und Identitätsbindung für später verifizierte
-- Anbieterereignisse. Keine Karten, keine Geheimnisse, keine vollständigen
-- Anbieter-Payloads. Die kanonische Abo-Wahrheit bleibt public.abo_stand_uebernehmen().
--
-- Idempotent: Ein zweiter Lauf ändert keine Zeile. Eine Transaktion.
-- Es wird kein bestehendes Objekt geändert. Keine Freigabe.

BEGIN;

DO $$
BEGIN
  IF to_regprocedure('public.abo_stand_uebernehmen(text,text,uuid,text,timestamptz,timestamptz,timestamptz)') IS NULL THEN
    RAISE EXCEPTION 'Voraussetzung fehlt: public.abo_stand_uebernehmen(text,text,uuid,text,timestamptz,timestamptz,timestamptz)';
  END IF;
  IF to_regclass('abo_private.abos') IS NULL THEN
    RAISE EXCEPTION 'Voraussetzung fehlt: abo_private.abos';
  END IF;
END;
$$;

CREATE SCHEMA IF NOT EXISTS stripe_ereignis_private;
REVOKE ALL ON SCHEMA stripe_ereignis_private FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS stripe_ereignis_private.kunden (
  kunde_ref text PRIMARY KEY CHECK (char_length(kunde_ref) BETWEEN 1 AND 200),
  konto uuid NOT NULL,
  gebunden_um timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT kunden_konto_eindeutig UNIQUE (konto)
);
COMMENT ON TABLE stripe_ereignis_private.kunden IS
  'Bestätigte Zuordnung Stripe-Kunde zu Jetnity-Konto. Keine E-Mail, keine Browserdaten, keine Checkout-Rückkehr.';

CREATE TABLE IF NOT EXISTS stripe_ereignis_private.abos (
  abo_ref text PRIMARY KEY CHECK (char_length(abo_ref) BETWEEN 1 AND 200),
  kunde_ref text NOT NULL REFERENCES stripe_ereignis_private.kunden (kunde_ref),
  konto uuid NOT NULL,
  gebunden_um timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT abos_kunde_konto UNIQUE (abo_ref, kunde_ref, konto)
);
CREATE INDEX IF NOT EXISTS stripe_abos_konto_idx ON stripe_ereignis_private.abos (konto);
CREATE INDEX IF NOT EXISTS stripe_abos_kunde_idx ON stripe_ereignis_private.abos (kunde_ref);
COMMENT ON TABLE stripe_ereignis_private.abos IS
  'Bestätigte Zuordnung Stripe-Abonnement zu Kunde und Jetnity-Konto. Keine automatische Übertragung auf ein anderes Konto.';

CREATE TABLE IF NOT EXISTS stripe_ereignis_private.ereignisse (
  ereignis_id text PRIMARY KEY CHECK (ereignis_id ~ '^evt_[A-Za-z0-9_]+$' AND char_length(ereignis_id) BETWEEN 5 AND 200),
  fingerabdruck text NOT NULL CHECK (fingerabdruck ~ '^[0-9a-f]{64}$'),
  ereignis_typ text NOT NULL CHECK (char_length(ereignis_typ) BETWEEN 1 AND 200),
  ausgang text NOT NULL CHECK (ausgang IN ('VERARBEITET', 'IGNORIERT')),
  abo_ref text CHECK (abo_ref IS NULL OR char_length(abo_ref) BETWEEN 1 AND 200),
  kunde_ref text CHECK (kunde_ref IS NULL OR char_length(kunde_ref) BETWEEN 1 AND 200),
  konto uuid,
  uebernahme text CHECK (uebernahme IS NULL OR uebernahme IN ('UEBERNOMMEN', 'UNVERAENDERT', 'VERALTET', 'WIDERSPRUCH')),
  verarbeitet_um timestamptz NOT NULL DEFAULT pg_catalog.now()
);
COMMENT ON TABLE stripe_ereignis_private.ereignisse IS
  'Datensparsames Ereignisbuch. Speichert Kennung, Fingerabdruck, Typ und Ausgang. Keine aktuelle Berechtigung und keine Anbieter-Payload.';
COMMENT ON COLUMN stripe_ereignis_private.ereignisse.fingerabdruck IS
  'SHA-256 der kanonischen Verarbeitungseingaben. Der Wortlaut des Ereignisses steht hier nicht.';

ALTER TABLE stripe_ereignis_private.kunden ENABLE ROW LEVEL SECURITY;
ALTER TABLE stripe_ereignis_private.abos ENABLE ROW LEVEL SECURITY;
ALTER TABLE stripe_ereignis_private.ereignisse ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA stripe_ereignis_private FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA stripe_ereignis_private FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION stripe_ereignis_private.konto_aktiv(_konto uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM auth.users u
    WHERE u.id = _konto
      AND u.deleted_at IS NULL
      AND u.is_anonymous IS FALSE
  );
$$;

CREATE OR REPLACE FUNCTION stripe_ereignis_private.aktuell_berechtigt(_konto uuid, _abo_ref text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT coalesce((
    SELECT a.status IN ('aktiv', 'gekuendigt')
      AND pg_catalog.clock_timestamp() >= a.gueltig_ab
      AND pg_catalog.clock_timestamp() < a.gueltig_bis
    FROM abo_private.abos a
    WHERE a.anbieter = 'stripe'
      AND a.anbieter_ref = _abo_ref
      AND a.konto = _konto
  ), false);
$$;

CREATE OR REPLACE FUNCTION public.stripe_identitaet_binden(
  _konto uuid,
  _kunde text,
  _abo text
)
RETURNS text
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  bisher_kunde stripe_ereignis_private.kunden;
  bisher_abo stripe_ereignis_private.abos;
  konto_kunde text;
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

  -- Sperrreihenfolge: Kunde, Abonnement, Konto. Dieselbe Reihenfolge gilt in der Verarbeitung.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('stripe_ereignis_private.kunden'), pg_catalog.hashtext(_kunde));
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('stripe_ereignis_private.abos'), pg_catalog.hashtext(_abo));
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('abo_private.ki_verbrauch'), pg_catalog.hashtext(_konto::text));

  SELECT * INTO bisher_kunde FROM stripe_ereignis_private.kunden WHERE kunde_ref = _kunde FOR UPDATE;
  SELECT * INTO bisher_abo FROM stripe_ereignis_private.abos WHERE abo_ref = _abo FOR UPDATE;
  SELECT kunde_ref INTO konto_kunde FROM stripe_ereignis_private.kunden WHERE konto = _konto FOR UPDATE;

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
$$;
COMMENT ON FUNCTION public.stripe_identitaet_binden(uuid, text, text) IS
  'Bindet ein bestätigtes Konto an einen Stripe-Kunden und ein Stripe-Abonnement. Nur service_role. Keine Übertragung auf ein anderes Konto.';

CREATE OR REPLACE FUNCTION public.stripe_ereignis_verarbeiten(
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
AS $$
DECLARE
  bekannt stripe_ereignis_private.ereignisse;
  bindung stripe_ereignis_private.abos;
  kunde_konto uuid;
  kanonisch abo_private.abos;
  uebernahme text;
  ignorieren boolean;
  berechtigt boolean;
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
       OR bekannt.ereignis_typ IS DISTINCT FROM _ereignis_typ THEN
      RAISE EXCEPTION 'Widersprüchliche Ereignisidentität' USING ERRCODE = '22023';
    END IF;
    IF bekannt.ausgang = 'VERARBEITET' THEN
      IF _kunde IS NULL OR _abo IS NULL
         OR bekannt.abo_ref IS DISTINCT FROM _abo
         OR bekannt.kunde_ref IS DISTINCT FROM _kunde THEN
        RAISE EXCEPTION 'Die Identitätsbindung ist unvollständig.' USING ERRCODE = '22023';
      END IF;
      SELECT * INTO bindung FROM stripe_ereignis_private.abos WHERE abo_ref = _abo;
      SELECT konto INTO kunde_konto FROM stripe_ereignis_private.kunden WHERE kunde_ref = _kunde;
      IF bindung.abo_ref IS NULL OR kunde_konto IS NULL
         OR bindung.konto IS DISTINCT FROM kunde_konto
         OR bindung.kunde_ref IS DISTINCT FROM _kunde
         OR bekannt.konto IS DISTINCT FROM bindung.konto
         OR NOT stripe_ereignis_private.konto_aktiv(bindung.konto) THEN
        RAISE EXCEPTION 'Die Identitätsbindung ist unvollständig.' USING ERRCODE = '22023';
      END IF;
      SELECT * INTO kanonisch FROM abo_private.abos
      WHERE anbieter = 'stripe' AND anbieter_ref = _abo;
      IF NOT FOUND OR kanonisch.konto IS DISTINCT FROM bindung.konto THEN
        RAISE EXCEPTION 'Die kanonische Kontoinhaberschaft ist nicht bestätigt.' USING ERRCODE = '22023';
      END IF;
      berechtigt := stripe_ereignis_private.aktuell_berechtigt(bindung.konto, _abo);
      RETURN jsonb_build_object(
        'ok', true,
        'ausgang', 'WIEDERHOLUNG',
        'geschrieben', false,
        'berechtigt', berechtigt,
        'uebernahme', bekannt.uebernahme
      );
    END IF;
    RETURN jsonb_build_object(
      'ok', true,
      'ausgang', 'WIEDERHOLUNG',
      'geschrieben', false,
      'berechtigt', false,
      'uebernahme', NULL
    );
  END IF;

  IF ignorieren THEN
    INSERT INTO stripe_ereignis_private.ereignisse (
      ereignis_id, fingerabdruck, ereignis_typ, ausgang
    ) VALUES (_ereignis_id, _fingerabdruck, _ereignis_typ, 'IGNORIERT');
    RETURN jsonb_build_object(
      'ok', true,
      'ausgang', 'IGNORIERT',
      'geschrieben', true,
      'berechtigt', false,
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
  WHERE anbieter = 'stripe' AND anbieter_ref = _abo;
  IF FOUND AND kanonisch.konto IS DISTINCT FROM bindung.konto THEN
    RAISE EXCEPTION 'Dieses Abo gehört zu einem anderen Konto' USING ERRCODE = '22023';
  END IF;

  uebernahme := public.abo_stand_uebernehmen(
    'stripe', _abo, bindung.konto, _status, _gueltig_ab, _gueltig_bis, _anbieter_stand);

  INSERT INTO stripe_ereignis_private.ereignisse (
    ereignis_id, fingerabdruck, ereignis_typ, ausgang, abo_ref, kunde_ref, konto, uebernahme
  ) VALUES (
    _ereignis_id, _fingerabdruck, _ereignis_typ, 'VERARBEITET', _abo, _kunde, bindung.konto, uebernahme
  );

  berechtigt := stripe_ereignis_private.aktuell_berechtigt(bindung.konto, _abo);
  RETURN jsonb_build_object(
    'ok', true,
    'ausgang', 'VERARBEITET',
    'geschrieben', uebernahme IS DISTINCT FROM 'VERALTET' AND uebernahme IS DISTINCT FROM 'UNVERAENDERT',
    'berechtigt', berechtigt,
    'uebernahme', uebernahme
  );
END;
$$;
COMMENT ON FUNCTION public.stripe_ereignis_verarbeiten(text, text, text, text, text, text, timestamptz, timestamptz, timestamptz) IS
  'Verarbeitet ein verifiziertes Anbieterereignis dauerhaft und übernimmt den kanonischen Abo-Stand in derselben Transaktion. Nur service_role. berechtigt ist immer der aktuelle kanonische Stand.';

REVOKE ALL ON FUNCTION stripe_ereignis_private.konto_aktiv(uuid) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION stripe_ereignis_private.aktuell_berechtigt(uuid, text) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.stripe_identitaet_binden(uuid, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.stripe_ereignis_verarbeiten(text, text, text, text, text, text, timestamptz, timestamptz, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.stripe_identitaet_binden(uuid, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.stripe_ereignis_verarbeiten(text, text, text, text, text, text, timestamptz, timestamptz, timestamptz) TO service_role;

COMMIT;
