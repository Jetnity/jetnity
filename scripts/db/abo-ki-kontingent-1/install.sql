-- KANDIDAT, NICHT ANGEWENDET. Keine CI und kein Skript führt diese Datei gegen
-- eine gehostete Datenbank aus. Installation nur nach ausdrücklichem PO-Go,
-- Reihenfolge in README.md.
--
-- Wer darf eine KI-Anfrage stellen: kostenloses Testkontingent je Konto, danach Abo.
--
-- Drei Wahrheiten, jede genau einmal:
--   · abo_private.abos          Abo-Berechtigung. Kein Betrag, keine Zahlung;
--                               die bleiben in public.payments und public.refunds.
--   · abo_private.ki_regel      das Testkontingent und die Freigabe.
--   · abo_private.ki_verbrauch  eine Zeile je Nutzeranfrage. public.model_usage bleibt
--                               die einzige Wahrheit über Modellaufrufe und Kosten.
--
-- Idempotent: Ein zweiter Lauf ändert keine Zeile, auch nicht das Kontingent und die
-- Freigabe. Eine Transaktion. Es wird kein bestehendes Objekt geändert.

BEGIN;

DO $$
BEGIN
  IF to_regprocedure('public.modell_kontingent_beanspruchen(text,text,text,uuid)') IS NULL THEN
    RAISE EXCEPTION 'Voraussetzung fehlt: public.modell_kontingent_beanspruchen(text,text,text,uuid)';
  END IF;
END;
$$;

CREATE SCHEMA IF NOT EXISTS abo_private;
REVOKE ALL ON SCHEMA abo_private FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS abo_private.ki_regel (
  einzige boolean PRIMARY KEY DEFAULT true CHECK (einzige),
  gratis_anfragen integer NOT NULL DEFAULT 5 CHECK (gratis_anfragen BETWEEN 0 AND 100),
  freigegeben boolean NOT NULL DEFAULT false,
  geaendert_um timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE abo_private.ki_regel IS
  'Genau eine Zeile. gratis_anfragen gilt je Konto auf Lebenszeit, nicht je Zeitraum. freigegeben = false: keine Anfrage wird erlaubt.';
INSERT INTO abo_private.ki_regel DEFAULT VALUES ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS abo_private.abos (
  anbieter text NOT NULL CHECK (anbieter ~ '^[a-z][a-z0-9-]{1,29}$'),
  anbieter_ref text NOT NULL CHECK (char_length(anbieter_ref) BETWEEN 1 AND 200),
  konto uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('aktiv', 'gekuendigt', 'zahlung_offen', 'beendet', 'unklar')),
  gueltig_ab timestamptz NOT NULL CHECK (isfinite(gueltig_ab)),
  gueltig_bis timestamptz NOT NULL CHECK (isfinite(gueltig_bis)),
  anbieter_stand timestamptz NOT NULL CHECK (isfinite(anbieter_stand)),
  PRIMARY KEY (anbieter, anbieter_ref),
  CONSTRAINT abos_zeitraum CHECK (gueltig_bis > gueltig_ab)
);
CREATE INDEX IF NOT EXISTS abos_konto_idx ON abo_private.abos (konto);
COMMENT ON TABLE abo_private.abos IS
  'Abo-Berechtigung, eine Zeile je Abo beim Anbieter. Gültig nur mit status aktiv oder gekuendigt und innerhalb des Zeitraums.';
COMMENT ON COLUMN abo_private.abos.anbieter_stand IS
  'Zeitpunkt, zu dem der Anbieter diesen Stand gemeldet hat. Ein älterer Stand überschreibt nie einen neueren.';

CREATE TABLE IF NOT EXISTS abo_private.ki_verbrauch (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  konto uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  funktion text NOT NULL,
  fingerabdruck text NOT NULL CHECK (fingerabdruck ~ '^[0-9a-f]{64}$'),
  basis text NOT NULL CHECK (basis IN ('gratis', 'abo')),
  modellaufrufe integer NOT NULL DEFAULT 1 CHECK (modellaufrufe BETWEEN 1 AND 6),
  erstellt_um timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ki_verbrauch_konto_idx ON abo_private.ki_verbrauch (konto, erstellt_um DESC);
COMMENT ON TABLE abo_private.ki_verbrauch IS
  'Eine Zeile je KI-Anfrage eines Menschen, nicht je Modellaufruf. Zeilen mit basis = gratis nie löschen: Ihre Zahl ist das verbrauchte Testkontingent.';
COMMENT ON COLUMN abo_private.ki_verbrauch.basis IS
  'Worauf die Anfrage gebucht wurde. Ändert sich nie, auch wenn eine Wiederholung später auf einem Abo läuft.';
COMMENT ON COLUMN abo_private.ki_verbrauch.fingerabdruck IS
  'SHA-256 des Anfrageinhalts. Erkennt eine Wiederholung; der Wortlaut steht hier nicht.';

-- Ohne Policy kommt niemand ausser dem Eigentümer an die Zeilen. Kein FORCE:
-- Die Kaskade aus auth.users läuft als Eigentümer dieser Tabellen.
ALTER TABLE abo_private.ki_regel ENABLE ROW LEVEL SECURITY;
ALTER TABLE abo_private.abos ENABLE ROW LEVEL SECURITY;
ALTER TABLE abo_private.ki_verbrauch ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA abo_private FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA abo_private FROM PUBLIC, anon, authenticated, service_role;

-- Entscheidet vor jedem einzelnen Modellaufruf und bucht ihn.
--
-- Die Berechtigung wird jedes Mal neu bestimmt, für eine Wiederholung genauso wie für
-- eine neue Anfrage: gültiges Abo, sonst bei unklarem Abo-Stand Nein, sonst das
-- Testkontingent in seiner jetzigen Höhe. Eine Wiederholung spart nur die zweite
-- Buchung, nie die Prüfung. Eine frühere Zusage ist keine.
--
-- Alles ist eine Transaktion: Lehnt die bestehende Kostenschranke ab, wirft sie, und
-- der Verbrauch wird mit zurückgenommen. Die Sperren laufen immer in derselben
-- Reihenfolge: Konto, Regel, globale Sperre der Kostenschranke. Wer das Kontingent, die
-- Freigabe oder das Abo ändert, wartet auf laufende Entscheidungen; danach entscheidet
-- keine mehr nach dem alten Stand.
CREATE OR REPLACE FUNCTION public.ki_anfrage_beanspruchen(
  _funktion text,
  _modell text,
  _konto uuid,
  _fingerabdruck text
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  regel abo_private.ki_regel;
  bisher abo_private.ki_verbrauch;
  jetzt timestamptz;
  abo_gueltig boolean;
  abo_unklar boolean;
  wiederholung boolean;
  gratis_danach integer;
  aufrufe integer;
  berechtigung text;
  nutzung uuid;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'Diese Funktion ist nur über den internen Modellweg erreichbar.' USING ERRCODE = '42501';
  END IF;
  IF _funktion IS NULL OR _modell IS NULL OR _fingerabdruck IS NULL OR _fingerabdruck !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Diese KI-Anfrage ist unvollständig. Bitte lade die Seite neu.' USING ERRCODE = '22023';
  END IF;

  -- Erst sperren, dann lesen: Was während des Wartens geändert wurde, gilt schon.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('abo_private.ki_verbrauch'), pg_catalog.hashtext(_konto::text));
  SELECT * INTO regel FROM abo_private.ki_regel FOR SHARE;
  jetzt := pg_catalog.clock_timestamp();

  IF NOT coalesce(regel.freigegeben, false) THEN
    RETURN jsonb_build_object('entscheidung', 'NICHT_FREIGEGEBEN');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM auth.users u WHERE u.id = _konto AND u.deleted_at IS NULL AND u.is_anonymous IS FALSE
  ) THEN
    RETURN jsonb_build_object('entscheidung', 'KONTO_ERFORDERLICH');
  END IF;

  SELECT
    coalesce(bool_or(a.status IN ('aktiv', 'gekuendigt') AND jetzt >= a.gueltig_ab AND jetzt < a.gueltig_bis), false),
    coalesce(bool_or(a.status = 'unklar'), false)
  INTO abo_gueltig, abo_unklar
  FROM abo_private.abos a WHERE a.konto = _konto;

  -- Dieselbe Anfrage noch einmal: Neuversuch, Doppelklick oder der zweite Modellaufruf
  -- derselben Anfrage. Eine auf das Abo gebuchte Anfrage ist ohne gültiges Abo keine
  -- Wiederholung, sonst liefe sie am Testkontingent vorbei.
  SELECT * INTO bisher FROM abo_private.ki_verbrauch v
  WHERE v.konto = _konto AND v.funktion = _funktion AND v.fingerabdruck = _fingerabdruck
    AND v.erstellt_um > jetzt - interval '15 minutes'
  ORDER BY v.erstellt_um DESC, v.id DESC
  LIMIT 1;
  wiederholung := FOUND AND (bisher.basis = 'gratis' OR abo_gueltig);

  -- Verbrauch einschliesslich dieser Anfrage; eine Wiederholung ist schon darin.
  SELECT count(*) + (NOT wiederholung)::integer INTO gratis_danach
  FROM abo_private.ki_verbrauch v WHERE v.konto = _konto AND v.basis = 'gratis';

  IF abo_gueltig THEN
    berechtigung := 'abo';
  ELSIF abo_unklar THEN
    RETURN jsonb_build_object('entscheidung', 'ABO_UNKLAR');
  ELSIF gratis_danach <= regel.gratis_anfragen THEN
    berechtigung := 'gratis';
  ELSE
    RETURN jsonb_build_object('entscheidung', 'ABO_ERFORDERLICH');
  END IF;

  -- Sechs Aufrufe je Anfrage, auch wenn sie nach dem Ende eines Abos neu gebucht wird.
  SELECT coalesce(sum(v.modellaufrufe), 0) INTO aufrufe FROM abo_private.ki_verbrauch v
  WHERE v.konto = _konto AND v.funktion = _funktion AND v.fingerabdruck = _fingerabdruck
    AND v.erstellt_um > jetzt - interval '15 minutes';
  IF aufrufe >= 6 THEN
    RETURN jsonb_build_object('entscheidung', 'WIEDERHOLUNG_ERSCHOEPFT');
  END IF;

  IF wiederholung THEN
    UPDATE abo_private.ki_verbrauch SET modellaufrufe = modellaufrufe + 1 WHERE id = bisher.id;
  ELSE
    INSERT INTO abo_private.ki_verbrauch (konto, funktion, fingerabdruck, basis)
    VALUES (_konto, _funktion, _fingerabdruck, berechtigung);
  END IF;

  nutzung := public.modell_kontingent_beanspruchen(_funktion => _funktion, _modell => _modell, _konto => _konto);
  IF nutzung IS NULL THEN
    RAISE EXCEPTION 'Die Kostenschranke hat keine Buchung geliefert' USING ERRCODE = 'XX000';
  END IF;

  -- basis nennt, was diesen Aufruf erlaubt. Die gebuchte Grundlage bleibt, wie sie ist.
  RETURN jsonb_build_object('entscheidung', 'ERLAUBT', 'nutzung', nutzung, 'basis', berechtigung);
END;
$$;
COMMENT ON FUNCTION public.ki_anfrage_beanspruchen(text, text, uuid, text) IS
  'Prüft vor jedem Modellaufruf, auch bei einer Wiederholung, Konto, Abo und Testkontingent und bucht zusammen mit der Kostenschranke in einer Transaktion. Nur service_role. Alles ausser ERLAUBT ist ein Nein.';

-- Übernimmt den Stand eines Abos, wie ihn ein Zahlungsanbieter meldet. Meldungen dürfen
-- doppelt und in falscher Reihenfolge kommen. Noch ohne Aufrufer: Eine Anbindung ist
-- eine eigene, freizugebende Aufgabe.
CREATE OR REPLACE FUNCTION public.abo_stand_uebernehmen(
  _anbieter text,
  _anbieter_ref text,
  _konto uuid,
  _status text,
  _gueltig_ab timestamptz,
  _gueltig_bis timestamptz,
  _anbieter_stand timestamptz
)
RETURNS text
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  bisher abo_private.abos;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'Diese Funktion ist nur serverseitig erreichbar.' USING ERRCODE = '42501';
  END IF;
  -- Ein Stand aus der Zukunft würde jede spätere, richtige Meldung aussperren.
  IF _anbieter_stand > now() + interval '5 minutes' THEN
    RAISE EXCEPTION 'Der Stand des Anbieters liegt in der Zukunft' USING ERRCODE = '22023';
  END IF;

  -- Dieselbe Kontosperre wie vor einer KI-Entscheidung: Meldungen eines Kontos laufen
  -- nacheinander, und ein Aufruf entscheidet nach dem Stand davor oder danach.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('abo_private.ki_verbrauch'), pg_catalog.hashtext(_konto::text));

  SELECT * INTO bisher FROM abo_private.abos WHERE anbieter = _anbieter AND anbieter_ref = _anbieter_ref;

  IF NOT FOUND THEN
    INSERT INTO abo_private.abos (anbieter, anbieter_ref, konto, status, gueltig_ab, gueltig_bis, anbieter_stand)
    VALUES (_anbieter, _anbieter_ref, _konto, _status, _gueltig_ab, _gueltig_bis, _anbieter_stand);
    RETURN 'UEBERNOMMEN';
  END IF;

  IF bisher.konto IS DISTINCT FROM _konto THEN
    RAISE EXCEPTION 'Dieses Abo gehört zu einem anderen Konto' USING ERRCODE = '22023';
  END IF;
  IF _anbieter_stand < bisher.anbieter_stand THEN
    RETURN 'VERALTET';
  END IF;
  IF _anbieter_stand = bisher.anbieter_stand THEN
    IF (bisher.status, bisher.gueltig_ab, bisher.gueltig_bis) IS NOT DISTINCT FROM (_status, _gueltig_ab, _gueltig_bis) THEN
      RETURN 'UNVERAENDERT';
    END IF;
    -- Zwei verschiedene Aussagen über denselben Augenblick: Welche gilt, ist unbekannt.
    UPDATE abo_private.abos SET status = 'unklar' WHERE anbieter = _anbieter AND anbieter_ref = _anbieter_ref;
    RETURN 'WIDERSPRUCH';
  END IF;

  UPDATE abo_private.abos
  SET status = _status, gueltig_ab = _gueltig_ab, gueltig_bis = _gueltig_bis, anbieter_stand = _anbieter_stand
  WHERE anbieter = _anbieter AND anbieter_ref = _anbieter_ref;
  RETURN 'UEBERNOMMEN';
END;
$$;
COMMENT ON FUNCTION public.abo_stand_uebernehmen(text, text, uuid, text, timestamptz, timestamptz, timestamptz) IS
  'Übernimmt einen anbieterneutralen Abo-Stand. Nur service_role. Rückgabe: UEBERNOMMEN, UNVERAENDERT, VERALTET oder WIDERSPRUCH.';

REVOKE ALL ON FUNCTION public.ki_anfrage_beanspruchen(text, text, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.abo_stand_uebernehmen(text, text, uuid, text, timestamptz, timestamptz, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ki_anfrage_beanspruchen(text, text, uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.abo_stand_uebernehmen(text, text, uuid, text, timestamptz, timestamptz, timestamptz) TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
