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

-- Freigabe der serverseitigen AAL2-Durchsetzung. Installieren gibt nichts frei:
-- Die Zeile entsteht nur durch freigabe.sql und verschwindet durch widerruf.sql.
CREATE TABLE IF NOT EXISTS mfa_wiederherstellung_private.freigabe (
  vertrag integer PRIMARY KEY,
  freigegeben_um timestamptz NOT NULL,
  konten_mit_2fa bigint NOT NULL,
  ohne_codes bigint NOT NULL,
  hoechstens_ohne_codes bigint NOT NULL,
  CHECK (ohne_codes <= hoechstens_ohne_codes)
);
COMMENT ON TABLE mfa_wiederherstellung_private.freigabe IS
  'Geprüfte Bereitschaft je Vertragsfassung: Zeitpunkt und Zählung, keine Kennungen.';
ALTER TABLE mfa_wiederherstellung_private.freigabe ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE mfa_wiederherstellung_private.freigabe FROM PUBLIC, anon, authenticated, service_role;

-- Vergleicht den Katalog mit diesem Paket. Eine leere Liste heisst: Form und
-- Rechte stimmen. Funktionsrümpfe prüft sie nicht; wer sie ändern kann, könnte
-- auch diese Prüfung ändern.
CREATE OR REPLACE FUNCTION mfa_wiederherstellung_private.abweichungen()
RETURNS text[]
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  WITH schema_ist AS (
    SELECT n.oid, n.nspowner, n.nspacl FROM pg_catalog.pg_namespace n WHERE n.nspname = 'mfa_wiederherstellung_private'
  ), tabelle_soll (name, spalten, bedingungen) AS (VALUES
    ('saetze', 'user_id uuid!, satz_id uuid!, salz text!, verfahren text!, erstellt_um timestamp with time zone!, versuche integer!, fenster_beginn timestamp with time zone!', 'cccfpu'),
    ('codes', 'satz_id uuid!, hash text!, eingeloest_um timestamp with time zone', 'cfp'),
    ('freigabe', 'vertrag integer!, freigegeben_um timestamp with time zone!, konten_mit_2fa bigint!, ohne_codes bigint!, hoechstens_ohne_codes bigint!', 'cp')
  ), tabelle AS (
    SELECT s.*, c.oid, c.relrowsecurity, c.relowner, c.relacl
    FROM tabelle_soll s
    LEFT JOIN pg_catalog.pg_class c
      ON c.relname = s.name AND c.relkind = 'r' AND c.relnamespace = (SELECT i.oid FROM schema_ist i)
  ), funktion AS (
    SELECT s.name, p.oid, p.prosecdef, p.proconfig, p.proowner,
      coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner)) AS acl
    FROM (VALUES
      ('public.mfa_wiederherstellung_stand(uuid)'),
      ('public.mfa_wiederherstellung_ersetzen(uuid, text, text, text[])'),
      ('public.mfa_wiederherstellung_versuch(uuid)'),
      ('public.mfa_wiederherstellung_einloesen(uuid, uuid, text)'),
      ('public.mfa_wiederherstellung_loeschen(uuid)'),
      ('public.mfa_wiederherstellung_vertrag()')
    ) AS s (name)
    LEFT JOIN pg_catalog.pg_proc p ON p.oid = pg_catalog.to_regprocedure(s.name)
  ), befund (text) AS (
    SELECT 'Schema fehlt' WHERE NOT EXISTS (SELECT 1 FROM schema_ist)
    UNION ALL
    SELECT 'Schema: fremdes Recht' FROM schema_ist i
      WHERE EXISTS (SELECT 1 FROM pg_catalog.aclexplode(i.nspacl) a WHERE a.grantee <> i.nspowner)
    UNION ALL
    SELECT t.name || ': Tabelle fehlt' FROM tabelle t WHERE t.oid IS NULL
    UNION ALL
    SELECT t.name || ': RLS ist aus' FROM tabelle t WHERE NOT t.relrowsecurity
    UNION ALL
    SELECT t.name || ': Policy vorhanden' FROM tabelle t
      WHERE EXISTS (SELECT 1 FROM pg_catalog.pg_policy p WHERE p.polrelid = t.oid)
    UNION ALL
    SELECT t.name || ': fremdes Recht' FROM tabelle t
      WHERE EXISTS (SELECT 1 FROM pg_catalog.aclexplode(t.relacl) a WHERE a.grantee <> t.relowner)
        OR EXISTS (SELECT 1 FROM pg_catalog.pg_attribute a WHERE a.attrelid = t.oid AND a.attacl IS NOT NULL)
    UNION ALL
    SELECT t.name || ': Spalten weichen ab' FROM tabelle t
      WHERE t.oid IS NOT NULL AND t.spalten IS DISTINCT FROM (
        SELECT pg_catalog.string_agg(
          a.attname || ' ' || pg_catalog.format_type(a.atttypid, a.atttypmod) || CASE WHEN a.attnotnull THEN '!' ELSE '' END,
          ', ' ORDER BY a.attnum)
        FROM pg_catalog.pg_attribute a WHERE a.attrelid = t.oid AND a.attnum > 0 AND NOT a.attisdropped)
    UNION ALL
    -- 'n' (NOT NULL) steht erst ab PostgreSQL 18 hier und ist oben schon geprüft.
    SELECT t.name || ': Bedingungen weichen ab' FROM tabelle t
      WHERE t.oid IS NOT NULL AND t.bedingungen IS DISTINCT FROM (
        SELECT pg_catalog.string_agg(k.contype::text, '' ORDER BY k.contype::text)
        FROM pg_catalog.pg_constraint k WHERE k.conrelid = t.oid AND k.contype <> 'n' AND k.convalidated)
    UNION ALL
    SELECT t.name || ': Kaskade fehlt' FROM tabelle t
      WHERE EXISTS (SELECT 1 FROM pg_catalog.pg_constraint k
        WHERE k.conrelid = t.oid AND k.contype = 'f' AND k.confdeltype <> 'c')
    UNION ALL
    SELECT f.name || ': fehlt' FROM funktion f WHERE f.oid IS NULL
    UNION ALL
    SELECT f.name || ': nicht SECURITY DEFINER mit leerem search_path' FROM funktion f
      WHERE f.oid IS NOT NULL AND NOT (f.prosecdef AND coalesce('search_path=""' = ANY (f.proconfig), false))
    UNION ALL
    SELECT f.name || ': Eigentümer weicht ab' FROM funktion f
      WHERE f.oid IS NOT NULL AND EXISTS (SELECT 1 FROM tabelle t WHERE t.relowner <> f.proowner)
    UNION ALL
    SELECT f.name || ': fremdes Recht' FROM funktion f
      WHERE f.oid IS NOT NULL AND EXISTS (SELECT 1 FROM pg_catalog.aclexplode(f.acl) a
        WHERE a.grantee NOT IN (f.proowner, 'service_role'::pg_catalog.regrole))
    UNION ALL
    SELECT f.name || ': für service_role nicht ausführbar' FROM funktion f
      WHERE f.oid IS NOT NULL AND NOT pg_catalog.has_function_privilege('service_role', f.oid, 'EXECUTE')
  )
  SELECT coalesce(pg_catalog.array_agg(b.text ORDER BY b.text), '{}') FROM befund b;
$$;

-- "Gültige Codes" heisst wie in der App: mindestens ein offener Code, und der
-- Satz ist nicht älter als jeder bestätigte Faktor des Kontos. Nur Zahlen.
CREATE OR REPLACE FUNCTION mfa_wiederherstellung_private.bereitschaft()
RETURNS TABLE (konten_mit_2fa bigint, davon_mit_gueltigen_codes bigint, davon_ohne_codes bigint)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  WITH faktoren AS (
    SELECT f.user_id, min(f.created_at) AS aeltester
    FROM auth.mfa_factors f
    WHERE f.status = 'verified'
    GROUP BY f.user_id
  ), konten AS (
    SELECT EXISTS (
      SELECT 1
      FROM mfa_wiederherstellung_private.saetze s
      JOIN mfa_wiederherstellung_private.codes c ON c.satz_id = s.satz_id AND c.eingeloest_um IS NULL
      WHERE s.user_id = f.user_id AND s.erstellt_um >= f.aeltester
    ) AS bereit
    FROM faktoren f
  )
  SELECT count(*), count(*) FILTER (WHERE bereit), count(*) FILTER (WHERE NOT bereit) FROM konten;
$$;

-- Hält fest, dass Installation und Bereitschaft geprüft sind. Nur für den
-- Eigentümer; die App kann eine Freigabe lesen, aber nicht erteilen.
CREATE OR REPLACE FUNCTION mfa_wiederherstellung_private.freigeben(_hoechstens_ohne_codes bigint)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SET search_path = ''
AS $$
DECLARE
  befund text[] := mfa_wiederherstellung_private.abweichungen();
  zahlen record;
BEGIN
  IF _hoechstens_ohne_codes IS NULL OR _hoechstens_ohne_codes < 0 THEN
    RAISE EXCEPTION 'Grenze fehlt' USING ERRCODE = '22023';
  END IF;
  IF cardinality(befund) > 0 THEN
    RAISE EXCEPTION 'Keine Freigabe, Installation weicht ab: %', array_to_string(befund, '; ');
  END IF;
  SELECT * INTO STRICT zahlen FROM mfa_wiederherstellung_private.bereitschaft();
  IF zahlen.davon_ohne_codes > _hoechstens_ohne_codes THEN
    RAISE EXCEPTION 'Keine Freigabe: % Konten mit 2FA haben keine gültigen Codes, erlaubt sind %',
      zahlen.davon_ohne_codes, _hoechstens_ohne_codes;
  END IF;
  INSERT INTO mfa_wiederherstellung_private.freigabe
    VALUES (1, clock_timestamp(), zahlen.konten_mit_2fa, zahlen.davon_ohne_codes, _hoechstens_ohne_codes)
    ON CONFLICT (vertrag) DO UPDATE SET
      freigegeben_um = excluded.freigegeben_um,
      konten_mit_2fa = excluded.konten_mit_2fa,
      ohne_codes = excluded.ohne_codes,
      hoechstens_ohne_codes = excluded.hoechstens_ohne_codes;
END;
$$;

REVOKE ALL ON FUNCTION mfa_wiederherstellung_private.abweichungen() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION mfa_wiederherstellung_private.bereitschaft() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION mfa_wiederherstellung_private.freigeben(bigint) FROM PUBLIC, anon, authenticated, service_role;

-- Nachweis für die App (lib/auth/mfa-nachweis.ts). Ändert sich die Form dieses
-- Pakets, steigt die Zahl hier und in lib/auth/mfa-rollout.ts; eine alte
-- Freigabe gilt dann nicht mehr. Kein STABLE-SQL-Rumpf, damit eine fehlende
-- Tabelle ein Befund wird und kein Fehler.
CREATE OR REPLACE FUNCTION public.mfa_wiederherstellung_vertrag()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  frei boolean := false;
BEGIN
  IF to_regclass('mfa_wiederherstellung_private.freigabe') IS NOT NULL THEN
    SELECT EXISTS (SELECT 1 FROM mfa_wiederherstellung_private.freigabe f WHERE f.vertrag = 1) INTO frei;
  END IF;
  RETURN jsonb_build_object(
    'vertrag', 1,
    'abweichungen', cardinality(mfa_wiederherstellung_private.abweichungen()),
    'freigabe', frei
  );
END;
$$;

REVOKE ALL ON FUNCTION public.mfa_wiederherstellung_vertrag() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.mfa_wiederherstellung_vertrag() TO service_role;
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
