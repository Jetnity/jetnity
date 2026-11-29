-- UNAPPLIED. Nicht gegen eine gehostete Datenbank ausführen.
-- Option A, PO-Entscheid 29.11.2026 zu Draft #1326. Installation erst nach einem
-- späteren, ausdrücklichen PO-Go für DEVELOPMENT. Dieses Skript legt nur den
-- Budget-Zähler an. Es ändert keine bestehende Tabelle, Funktion, Rolle oder Policy.
--
-- Eine Transaktion. Ein Fehler nimmt alles zurück. Kein Teilzustand.
--
-- Voraussetzung (vorpruefung.sql): die Rollen anon, authenticated und service_role
-- existieren bereits. Dieses Paket legt sie nicht an und vergibt keine neuen Schlüssel.
--
-- Inhalt des Zählers: Zeitstempel, eine Sperrfrist und eine offene Sendung.
-- Kein Schlüssel, kein Foto, keine Reise, keine Person.

BEGIN;

CREATE SCHEMA unsplash_budget_private;
REVOKE ALL ON SCHEMA unsplash_budget_private FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE unsplash_budget_private.aufrufe (
  aufruf_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  reserviert_um timestamptz NOT NULL CHECK (isfinite(reserviert_um))
);
COMMENT ON TABLE unsplash_budget_private.aufrufe IS
  'Eine Zeile je reserviertem Aufruf an api.unsplash.com. Nur der Zeitpunkt. Kein Schlüssel, kein Foto, keine Reise, keine Person.';

CREATE INDEX unsplash_budget_aufrufe_zeit
  ON unsplash_budget_private.aufrufe (reserviert_um);

CREATE TABLE unsplash_budget_private.sperre (
  id smallint PRIMARY KEY CHECK (id = 1),
  bis timestamptz NOT NULL CHECK (isfinite(bis))
);
COMMENT ON TABLE unsplash_budget_private.sperre IS
  'Eine Zeile. bis ist die Datenbankzeit, bis zu der keine weitere Freigabe erlaubt ist. Eine kürzere Frist ersetzt eine längere nicht.';

CREATE TABLE unsplash_budget_private.sendung (
  id smallint PRIMARY KEY CHECK (id = 1),
  kennung uuid NOT NULL,
  geoeffnet_um timestamptz NOT NULL CHECK (isfinite(geoeffnet_um))
);
COMMENT ON TABLE unsplash_budget_private.sendung IS
  'Eine Zeile, solange eine Freigabe erteilt und die Anbieterantwort noch nicht sicher verarbeitet ist. kennung bindet Abschluss und Limitsperre an genau diese Freigabe. Solange die Zeile steht, gibt es keine weitere Freigabe. Sie läuft nicht von selbst ab.';

ALTER TABLE unsplash_budget_private.aufrufe ENABLE ROW LEVEL SECURITY;
ALTER TABLE unsplash_budget_private.aufrufe FORCE ROW LEVEL SECURITY;
ALTER TABLE unsplash_budget_private.sperre ENABLE ROW LEVEL SECURITY;
ALTER TABLE unsplash_budget_private.sperre FORCE ROW LEVEL SECURITY;
ALTER TABLE unsplash_budget_private.sendung ENABLE ROW LEVEL SECURITY;
ALTER TABLE unsplash_budget_private.sendung FORCE ROW LEVEL SECURITY;

CREATE POLICY unsplash_budget_aufrufe_nur_eigentuemer
  ON unsplash_budget_private.aufrufe
  TO postgres
  USING (true)
  WITH CHECK (true);

CREATE POLICY unsplash_budget_sperre_nur_eigentuemer
  ON unsplash_budget_private.sperre
  TO postgres
  USING (true)
  WITH CHECK (true);

CREATE POLICY unsplash_budget_sendung_nur_eigentuemer
  ON unsplash_budget_private.sendung
  TO postgres
  USING (true)
  WITH CHECK (true);

REVOKE ALL ON TABLE unsplash_budget_private.aufrufe FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON TABLE unsplash_budget_private.sperre FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON TABLE unsplash_budget_private.sendung FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION unsplash_budget_private.ist_dienst()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SET search_path = pg_catalog
AS $$
DECLARE
  rolle text;
BEGIN
  rolle := nullif(current_setting('request.jwt.claim.role', true), '');
  IF rolle IS NULL THEN
    BEGIN
      rolle := nullif(current_setting('request.jwt.claims', true), '')::json->>'role';
    EXCEPTION WHEN others THEN
      rolle := NULL;
    END;
  END IF;
  IF rolle IS NOT NULL THEN
    RETURN rolle = 'service_role';
  END IF;
  -- Ohne JWT nur die Installationssitzung als postgres. current_setting('role') ist
  -- dann 'none'. Eine gesetzte Anmelderolle (SET ROLE) gilt nie als Dienst.
  RETURN session_user = 'postgres'
    AND current_setting('role', true) IN ('none', 'postgres');
END;
$$;

REVOKE ALL ON FUNCTION unsplash_budget_private.ist_dienst() FROM PUBLIC, anon, authenticated, service_role;

-- Eine Sperre für Reservierung, Freigabe und Limitsperre, damit sie sich nicht überholen.
-- 17012026, 1326 ist nur die Nummer dieser Sperre, kein Datum und kein Schlüssel.
CREATE FUNCTION public.unsplash_budget_reservieren()
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
SET statement_timeout = '2500ms'
SET lock_timeout = '1500ms'
AS $$
DECLARE
  jetzt timestamptz;
  sperre_bis timestamptz;
  anzahl integer;
  aelteste timestamptz;
BEGIN
  IF NOT unsplash_budget_private.ist_dienst()
    OR current_setting('transaction_isolation') <> 'read committed' THEN
    RAISE EXCEPTION 'unsplash budget unavailable' USING ERRCODE = '42501';
  END IF;
  PERFORM pg_advisory_xact_lock(17012026, 1326);
  jetzt := clock_timestamp();
  IF EXISTS (
    SELECT 1 FROM unsplash_budget_private.aufrufe WHERE reserviert_um > jetzt
  ) THEN
    RAISE EXCEPTION 'unsplash budget clock' USING ERRCODE = '55000';
  END IF;
  IF EXISTS (SELECT 1 FROM unsplash_budget_private.sendung WHERE id = 1) THEN
    RETURN jsonb_build_object('ok', false, 'retryAfterSec', 60);
  END IF;
  SELECT bis INTO sperre_bis FROM unsplash_budget_private.sperre WHERE id = 1;
  IF sperre_bis IS NOT NULL AND sperre_bis > jetzt THEN
    RETURN jsonb_build_object(
      'ok', false,
      'retryAfterSec', greatest(1, ceil(extract(epoch FROM (sperre_bis - jetzt)))::integer)
    );
  END IF;
  DELETE FROM unsplash_budget_private.aufrufe
    WHERE reserviert_um <= jetzt - interval '60 minutes';
  SELECT count(*)::integer, min(reserviert_um)
    INTO anzahl, aelteste
    FROM unsplash_budget_private.aufrufe;
  IF anzahl >= 40 THEN
    RETURN jsonb_build_object(
      'ok', false,
      'retryAfterSec', greatest(1, ceil(extract(epoch FROM (aelteste + interval '60 minutes' - jetzt)))::integer)
    );
  END IF;
  INSERT INTO unsplash_budget_private.aufrufe (reserviert_um) VALUES (jetzt);
  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE FUNCTION public.unsplash_budget_freigeben()
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
SET statement_timeout = '2500ms'
SET lock_timeout = '1500ms'
AS $$
DECLARE
  jetzt timestamptz;
  sperre_bis timestamptz;
  anzahl integer;
  aelteste timestamptz;
  sendungs_kennung uuid;
BEGIN
  IF NOT unsplash_budget_private.ist_dienst()
    OR current_setting('transaction_isolation') <> 'read committed' THEN
    RAISE EXCEPTION 'unsplash budget unavailable' USING ERRCODE = '42501';
  END IF;
  PERFORM pg_advisory_xact_lock(17012026, 1326);
  jetzt := clock_timestamp();
  IF EXISTS (
    SELECT 1 FROM unsplash_budget_private.aufrufe WHERE reserviert_um > jetzt
  ) THEN
    RAISE EXCEPTION 'unsplash budget clock' USING ERRCODE = '55000';
  END IF;
  IF EXISTS (SELECT 1 FROM unsplash_budget_private.sendung WHERE id = 1) THEN
    RETURN jsonb_build_object('ok', false, 'retryAfterSec', 60);
  END IF;
  SELECT bis INTO sperre_bis FROM unsplash_budget_private.sperre WHERE id = 1;
  IF sperre_bis IS NOT NULL AND sperre_bis > jetzt THEN
    RETURN jsonb_build_object(
      'ok', false,
      'retryAfterSec', greatest(1, ceil(extract(epoch FROM (sperre_bis - jetzt)))::integer)
    );
  END IF;
  DELETE FROM unsplash_budget_private.aufrufe
    WHERE reserviert_um <= jetzt - interval '60 minutes';
  SELECT count(*)::integer, min(reserviert_um)
    INTO anzahl, aelteste
    FROM unsplash_budget_private.aufrufe;
  IF anzahl >= 40 THEN
    RETURN jsonb_build_object(
      'ok', false,
      'retryAfterSec', greatest(1, ceil(extract(epoch FROM (aelteste + interval '60 minutes' - jetzt)))::integer)
    );
  END IF;
  INSERT INTO unsplash_budget_private.aufrufe (reserviert_um) VALUES (jetzt);
  sendungs_kennung := gen_random_uuid();
  INSERT INTO unsplash_budget_private.sendung (id, kennung, geoeffnet_um)
    VALUES (1, sendungs_kennung, jetzt);
  RETURN jsonb_build_object('ok', true, 'kennung', sendungs_kennung);
END;
$$;

CREATE FUNCTION public.unsplash_budget_sperren(sekunden integer, sendungs_kennung uuid)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
SET statement_timeout = '2500ms'
SET lock_timeout = '1500ms'
AS $$
DECLARE
  jetzt timestamptz;
  ziel timestamptz;
  stehend timestamptz;
BEGIN
  IF NOT unsplash_budget_private.ist_dienst()
    OR current_setting('transaction_isolation') <> 'read committed' THEN
    RAISE EXCEPTION 'unsplash budget unavailable' USING ERRCODE = '42501';
  END IF;
  -- Die Beratungssperre kommt vor der Prüfung der Frist. Eine ungültige Frist
  -- ändert die Zeile nicht (die Ausnahme nimmt die Transaktion zurück), hält
  -- aber eine gleichzeitige Freigabe auf, bis das feststeht. Entfernt wird nur
  -- die Sendung derselben Kennung, und nur zusammen mit der geschriebenen Sperre.
  PERFORM pg_advisory_xact_lock(17012026, 1326);
  IF sekunden IS NULL OR sekunden < 1 OR sekunden > 86400 OR sendungs_kennung IS NULL THEN
    RAISE EXCEPTION 'unsplash budget lock' USING ERRCODE = '22023';
  END IF;
  jetzt := clock_timestamp();
  ziel := jetzt + make_interval(secs => sekunden);
  INSERT INTO unsplash_budget_private.sperre (id, bis) VALUES (1, ziel)
    ON CONFLICT (id) DO UPDATE
      SET bis = greatest(unsplash_budget_private.sperre.bis, EXCLUDED.bis);
  DELETE FROM unsplash_budget_private.sendung
    WHERE id = 1 AND kennung = sendungs_kennung;
  SELECT bis INTO stehend FROM unsplash_budget_private.sperre WHERE id = 1;
  RETURN jsonb_build_object('ok', true, 'bis', stehend);
END;
$$;

CREATE FUNCTION public.unsplash_budget_darf_senden()
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
SET statement_timeout = '2500ms'
SET lock_timeout = '1500ms'
AS $$
DECLARE
  jetzt timestamptz;
  sperre_bis timestamptz;
BEGIN
  IF NOT unsplash_budget_private.ist_dienst()
    OR current_setting('transaction_isolation') <> 'read committed' THEN
    RAISE EXCEPTION 'unsplash budget unavailable' USING ERRCODE = '42501';
  END IF;
  PERFORM pg_advisory_xact_lock(17012026, 1326);
  jetzt := clock_timestamp();
  IF EXISTS (SELECT 1 FROM unsplash_budget_private.sendung WHERE id = 1) THEN
    RETURN jsonb_build_object('ok', false, 'retryAfterSec', 60);
  END IF;
  SELECT bis INTO sperre_bis FROM unsplash_budget_private.sperre WHERE id = 1;
  IF sperre_bis IS NOT NULL AND sperre_bis > jetzt THEN
    RETURN jsonb_build_object(
      'ok', false,
      'retryAfterSec', greatest(1, ceil(extract(epoch FROM (sperre_bis - jetzt)))::integer)
    );
  END IF;
  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE FUNCTION public.unsplash_budget_sendung_schliessen(sendungs_kennung uuid)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
SET statement_timeout = '2500ms'
SET lock_timeout = '1500ms'
AS $$
DECLARE
  entfernt integer;
BEGIN
  IF NOT unsplash_budget_private.ist_dienst()
    OR current_setting('transaction_isolation') <> 'read committed' THEN
    RAISE EXCEPTION 'unsplash budget unavailable' USING ERRCODE = '42501';
  END IF;
  IF sendungs_kennung IS NULL THEN
    RAISE EXCEPTION 'unsplash budget sendung' USING ERRCODE = '22023';
  END IF;
  PERFORM pg_advisory_xact_lock(17012026, 1326);
  DELETE FROM unsplash_budget_private.sendung
    WHERE id = 1 AND kennung = sendungs_kennung;
  GET DIAGNOSTICS entfernt = ROW_COUNT;
  RETURN jsonb_build_object('ok', entfernt = 1);
END;
$$;

REVOKE ALL ON FUNCTION public.unsplash_budget_reservieren() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.unsplash_budget_freigeben() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.unsplash_budget_sperren(integer, uuid) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.unsplash_budget_darf_senden() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.unsplash_budget_sendung_schliessen(uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.unsplash_budget_reservieren() TO service_role;
GRANT EXECUTE ON FUNCTION public.unsplash_budget_freigeben() TO service_role;
GRANT EXECUTE ON FUNCTION public.unsplash_budget_sperren(integer, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.unsplash_budget_darf_senden() TO service_role;
GRANT EXECUTE ON FUNCTION public.unsplash_budget_sendung_schliessen(uuid) TO service_role;

COMMENT ON FUNCTION public.unsplash_budget_reservieren() IS
  'Atomare Reservierung eines Aufrufs an api.unsplash.com im rollenden 60-Minuten-Fenster, höchstens 40. Eine offene Sendung zählt als Nein. Datenbankuhr. Keine Rückerstattung. Nur service_role.';
COMMENT ON FUNCTION public.unsplash_budget_freigeben() IS
  'Zählt einen Aufruf und lässt eine offene Sendung stehen. Solange sie steht, ist jede weitere Freigabe ein Nein. Nur service_role.';
COMMENT ON FUNCTION public.unsplash_budget_sperren(integer, uuid) IS
  'Setzt oder verlängert die gemeinsame Limitsperre und entfernt nur die Sendung derselben Kennung, in derselben Transaktion. Eine kürzere Frist hebt eine längere nicht auf. Nur service_role.';
COMMENT ON FUNCTION public.unsplash_budget_darf_senden() IS
  'Liest die offene Sendung und die Limitsperre. Zählt keinen Aufruf, öffnet keine Sendung und erstattet keinen. Nur service_role.';
COMMENT ON FUNCTION public.unsplash_budget_sendung_schliessen(uuid) IS
  'Entfernt nur die Sendung dieser Kennung, nachdem ihr Antwortkörper vollständig verarbeitet wurde. Eine andere Kennung lässt die Zeile stehen. Nur service_role.';

-- Kein COMMIT hier. Die Nachprüfung läuft in derselben Sitzung und schreibt erst
-- fest, wenn sie durchläuft. Ein Fehler davor nimmt die ganze Installation zurück.
