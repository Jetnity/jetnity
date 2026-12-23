-- KANDIDAT, NICHT ANGEWENDET. Keine CI und kein Skript führt diese Datei gegen
-- eine gehostete Datenbank aus. Installation nur nach ausdrücklichem PO-Go,
-- Reihenfolge in README.md.
--
-- Einmal-Wiederherstellungscodes für die Zwei-Faktor-Anmeldung. Gespeichert wird
-- nur scrypt(Code, Salz). Den Klartext sieht die Datenbank nie, auch nicht als
-- Funktionsargument: Gehasht wird im Next-Server.
--
-- Idempotent: Ein zweiter Lauf ändert keine Zeile. Eine Transaktion, kein Teilzustand.
-- Es wird keine bestehende Tabelle, Funktion, Rolle oder Policy geändert.

BEGIN;

CREATE SCHEMA IF NOT EXISTS mfa_wiederherstellung_private;
REVOKE ALL ON SCHEMA mfa_wiederherstellung_private FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS mfa_wiederherstellung_private.saetze (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  satz_id uuid NOT NULL UNIQUE,
  salz text NOT NULL CHECK (salz ~ '^[0-9a-f]{32}$'),
  verfahren text NOT NULL CHECK (verfahren = 'scrypt-16384-8-1-32'),
  erstellt_um timestamptz NOT NULL,
  versuche integer NOT NULL DEFAULT 0 CHECK (versuche >= 0),
  fenster_beginn timestamptz NOT NULL
);
COMMENT ON TABLE mfa_wiederherstellung_private.saetze IS
  'Höchstens ein Satz Wiederherstellungscodes je Konto: Salz, Verfahren, Zeitpunkt und Versuchszähler. Kein Code im Klartext.';

CREATE TABLE IF NOT EXISTS mfa_wiederherstellung_private.codes (
  satz_id uuid NOT NULL REFERENCES mfa_wiederherstellung_private.saetze (satz_id) ON DELETE CASCADE,
  hash text NOT NULL CHECK (hash ~ '^[0-9a-f]{64}$'),
  eingeloest_um timestamptz,
  PRIMARY KEY (satz_id, hash)
);
COMMENT ON TABLE mfa_wiederherstellung_private.codes IS
  'Ein Hash je Code. eingeloest_um wird genau einmal gesetzt; danach gilt der Code nicht mehr.';

-- Ohne Policy kommt niemand ausser dem Eigentümer an die Zeilen. Kein FORCE:
-- Die Fremdschlüssel-Kaskade aus auth.users läuft als Eigentümer dieser Tabellen.
ALTER TABLE mfa_wiederherstellung_private.saetze ENABLE ROW LEVEL SECURITY;
ALTER TABLE mfa_wiederherstellung_private.codes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE mfa_wiederherstellung_private.saetze FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON TABLE mfa_wiederherstellung_private.codes FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.mfa_wiederherstellung_stand(_user_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT coalesce(
    (
      SELECT jsonb_build_object(
        'vorhanden', true,
        'erstellt_um', s.erstellt_um,
        'gesamt', (SELECT count(*) FROM mfa_wiederherstellung_private.codes c WHERE c.satz_id = s.satz_id),
        'offen', (SELECT count(*) FROM mfa_wiederherstellung_private.codes c
                  WHERE c.satz_id = s.satz_id AND c.eingeloest_um IS NULL)
      )
      FROM mfa_wiederherstellung_private.saetze s
      WHERE s.user_id = _user_id
    ),
    jsonb_build_object('vorhanden', false)
  );
$$;

CREATE OR REPLACE FUNCTION public.mfa_wiederherstellung_ersetzen(
  _user_id uuid,
  _salz text,
  _verfahren text,
  _hashes text[]
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
SET lock_timeout = '3s'
AS $$
DECLARE
  neuer_satz uuid := gen_random_uuid();
  jetzt timestamptz := clock_timestamp();
  anzahl integer := coalesce(array_length(_hashes, 1), 0);
BEGIN
  IF anzahl < 8 OR anzahl > 20
    OR (SELECT count(DISTINCT h) FROM unnest(_hashes) AS h) <> anzahl THEN
    RAISE EXCEPTION 'mfa_wiederherstellung_eingabe' USING ERRCODE = '22023';
  END IF;

  -- Die Zeile des Kontos ist die Sperre für jede Änderung an seinem Satz. Der
  -- neue satz_id löst die alten Codes ab, bevor neue dazukommen.
  PERFORM 1 FROM mfa_wiederherstellung_private.saetze WHERE user_id = _user_id FOR UPDATE;
  DELETE FROM mfa_wiederherstellung_private.saetze WHERE user_id = _user_id;
  INSERT INTO mfa_wiederherstellung_private.saetze
    (user_id, satz_id, salz, verfahren, erstellt_um, fenster_beginn)
    VALUES (_user_id, neuer_satz, _salz, _verfahren, jetzt, jetzt);
  INSERT INTO mfa_wiederherstellung_private.codes (satz_id, hash)
    SELECT neuer_satz, h FROM unnest(_hashes) AS h;

  RETURN jsonb_build_object('erstellt_um', jetzt, 'gesamt', anzahl, 'offen', anzahl);
END;
$$;

-- Zählt vor dem teuren Hash. Ein Erfolg setzt den Zähler zurück.
CREATE OR REPLACE FUNCTION public.mfa_wiederherstellung_versuch(_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
SET lock_timeout = '3s'
AS $$
DECLARE
  satz mfa_wiederherstellung_private.saetze%ROWTYPE;
  jetzt timestamptz;
  fenster constant interval := interval '15 minutes';
  grenze constant integer := 10;
BEGIN
  SELECT * INTO satz FROM mfa_wiederherstellung_private.saetze WHERE user_id = _user_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('stand', 'keine');
  END IF;

  jetzt := clock_timestamp();
  IF satz.fenster_beginn <= jetzt - fenster THEN
    satz.versuche := 0;
    satz.fenster_beginn := jetzt;
  END IF;
  IF satz.versuche >= grenze THEN
    RETURN jsonb_build_object(
      'stand', 'gesperrt',
      'sekunden', greatest(1, ceil(extract(epoch FROM (satz.fenster_beginn + fenster - jetzt)))::integer)
    );
  END IF;

  UPDATE mfa_wiederherstellung_private.saetze
    SET versuche = satz.versuche + 1, fenster_beginn = satz.fenster_beginn
    WHERE user_id = _user_id;
  RETURN jsonb_build_object(
    'stand', 'offen',
    'satz_id', satz.satz_id,
    'salz', satz.salz,
    'verfahren', satz.verfahren,
    'erstellt_um', satz.erstellt_um
  );
END;
$$;

-- Prüfen und Entwerten sind dieselbe Anweisung. Zwei gleichzeitige Aufrufe mit
-- demselben Code: genau einer trifft die Zeile.
CREATE OR REPLACE FUNCTION public.mfa_wiederherstellung_einloesen(
  _user_id uuid,
  _satz_id uuid,
  _hash text
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
SET lock_timeout = '3s'
AS $$
DECLARE
  getroffen integer;
BEGIN
  PERFORM 1 FROM mfa_wiederherstellung_private.saetze
    WHERE user_id = _user_id AND satz_id = _satz_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('eingeloest', false);
  END IF;

  UPDATE mfa_wiederherstellung_private.codes
    SET eingeloest_um = clock_timestamp()
    WHERE satz_id = _satz_id AND hash = _hash AND eingeloest_um IS NULL;
  GET DIAGNOSTICS getroffen = ROW_COUNT;
  IF getroffen = 1 THEN
    UPDATE mfa_wiederherstellung_private.saetze SET versuche = 0 WHERE user_id = _user_id;
  END IF;
  RETURN jsonb_build_object('eingeloest', getroffen = 1);
END;
$$;

CREATE OR REPLACE FUNCTION public.mfa_wiederherstellung_loeschen(_user_id uuid)
RETURNS void
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
  DELETE FROM mfa_wiederherstellung_private.saetze WHERE user_id = _user_id;
$$;

REVOKE ALL ON FUNCTION public.mfa_wiederherstellung_stand(uuid) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.mfa_wiederherstellung_ersetzen(uuid, text, text, text[]) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.mfa_wiederherstellung_versuch(uuid) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.mfa_wiederherstellung_einloesen(uuid, uuid, text) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.mfa_wiederherstellung_loeschen(uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.mfa_wiederherstellung_stand(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.mfa_wiederherstellung_ersetzen(uuid, text, text, text[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.mfa_wiederherstellung_versuch(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.mfa_wiederherstellung_einloesen(uuid, uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.mfa_wiederherstellung_loeschen(uuid) TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
