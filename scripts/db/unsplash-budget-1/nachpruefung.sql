-- UNAPPLIED. Nur lesend. Bricht ab, wenn der Zähler nicht genau so dasteht,
-- wie install.sql ihn anlegt. Ändert nichts.

DO $$
DECLARE
  spalten text;
  rechte boolean;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'unsplash_budget_private') THEN
    RAISE EXCEPTION 'nachpruefung: Schema fehlt';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'unsplash_budget_private' AND c.relname = 'aufrufe' AND c.relkind = 'r'
      AND c.relrowsecurity AND c.relforcerowsecurity
  ) THEN
    RAISE EXCEPTION 'nachpruefung: Tabelle aufrufe fehlt oder ohne erzwungenes RLS';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'unsplash_budget_private' AND c.relname = 'sperre' AND c.relkind = 'r'
      AND c.relrowsecurity AND c.relforcerowsecurity
  ) THEN
    RAISE EXCEPTION 'nachpruefung: Tabelle sperre fehlt oder ohne erzwungenes RLS';
  END IF;

  SELECT string_agg(a.attname, ',' ORDER BY a.attnum) INTO spalten
  FROM pg_attribute a
  JOIN pg_class c ON c.oid = a.attrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'unsplash_budget_private' AND c.relname = 'aufrufe'
    AND a.attnum > 0 AND NOT a.attisdropped;
  IF spalten IS DISTINCT FROM 'aufruf_id,reserviert_um' THEN
    RAISE EXCEPTION 'nachpruefung: Spalten von aufrufe sind %', spalten;
  END IF;

  SELECT string_agg(a.attname, ',' ORDER BY a.attnum) INTO spalten
  FROM pg_attribute a
  JOIN pg_class c ON c.oid = a.attrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'unsplash_budget_private' AND c.relname = 'sperre'
    AND a.attnum > 0 AND NOT a.attisdropped;
  IF spalten IS DISTINCT FROM 'id,bis' THEN
    RAISE EXCEPTION 'nachpruefung: Spalten von sperre sind %', spalten;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'unsplash_budget_reservieren'
      AND p.prosecdef AND p.pronargs = 0
  ) THEN
    RAISE EXCEPTION 'nachpruefung: unsplash_budget_reservieren fehlt oder ist nicht security definer';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'unsplash_budget_sperren'
      AND p.prosecdef AND p.pronargs = 1
  ) THEN
    RAISE EXCEPTION 'nachpruefung: unsplash_budget_sperren fehlt oder ist nicht security definer';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'unsplash_budget_private' AND c.relname IN ('aufrufe', 'sperre')
      AND (
        has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
        OR has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
        OR has_table_privilege('service_role', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
      )
  ) INTO rechte;
  IF rechte THEN
    RAISE EXCEPTION 'nachpruefung: anon, authenticated oder service_role hat Tabellenrechte';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'unsplash_budget_darf_senden'
      AND p.prosecdef AND p.pronargs = 0
  ) THEN
    RAISE EXCEPTION 'nachpruefung: unsplash_budget_darf_senden fehlt oder ist nicht security definer';
  END IF;

  IF has_function_privilege('anon', 'public.unsplash_budget_reservieren()', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.unsplash_budget_reservieren()', 'EXECUTE')
    OR has_function_privilege('public', 'public.unsplash_budget_reservieren()', 'EXECUTE')
    OR NOT has_function_privilege('service_role', 'public.unsplash_budget_reservieren()', 'EXECUTE')
    OR has_function_privilege('anon', 'public.unsplash_budget_sperren(integer)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.unsplash_budget_sperren(integer)', 'EXECUTE')
    OR has_function_privilege('public', 'public.unsplash_budget_sperren(integer)', 'EXECUTE')
    OR NOT has_function_privilege('service_role', 'public.unsplash_budget_sperren(integer)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.unsplash_budget_darf_senden()', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.unsplash_budget_darf_senden()', 'EXECUTE')
    OR has_function_privilege('public', 'public.unsplash_budget_darf_senden()', 'EXECUTE')
    OR NOT has_function_privilege('service_role', 'public.unsplash_budget_darf_senden()', 'EXECUTE')
  THEN
    RAISE EXCEPTION 'nachpruefung: Funktionsrechte stimmen nicht (nur service_role darf ausführen)';
  END IF;
END;
$$;

-- Eigentümer, Funktionskörper, Policies und Schema-Rechte.
-- has_table_privilege prüft die vergebenen Rechte. BYPASSRLS hebt sie nicht auf;
-- das prüft der isolierte Test zusätzlich, indem er service_role BYPASSRLS setzt.
DO $$
DECLARE
  anzahl integer;
  quelle text;
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_roles r ON r.oid = c.relowner
    WHERE n.nspname = 'unsplash_budget_private'
      AND c.relname IN ('aufrufe', 'sperre')
      AND r.rolname IS DISTINCT FROM current_user
  ) THEN
    RAISE EXCEPTION 'nachpruefung: Tabelleneigentümer ist nicht die Installationssitzung';
  END IF;

  SELECT count(*) INTO anzahl
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  JOIN pg_roles r ON r.oid = p.proowner
  WHERE n.nspname = 'public'
    AND p.proname IN ('unsplash_budget_reservieren', 'unsplash_budget_sperren', 'unsplash_budget_darf_senden')
    AND r.rolname = current_user
    AND p.prosecdef
    AND EXISTS (
      SELECT 1 FROM unnest(COALESCE(p.proconfig, ARRAY[]::text[])) AS cfg
      WHERE cfg = 'search_path=pg_catalog'
    );
  IF anzahl <> 3 THEN
    RAISE EXCEPTION 'nachpruefung: Eigentümer, security definer oder search_path der Funktionen stimmt nicht (% von 3)', anzahl;
  END IF;

  FOR quelle IN
    SELECT p.prosrc
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN ('unsplash_budget_reservieren', 'unsplash_budget_sperren', 'unsplash_budget_darf_senden')
  LOOP
    IF position('pg_advisory_xact_lock(17012026, 1326)' IN quelle) = 0
      OR position('clock_timestamp()' IN quelle) = 0
      OR position('date_trunc' IN lower(quelle)) > 0 THEN
      RAISE EXCEPTION 'nachpruefung: Funktionskörper enthält die Sperre oder die Datenbankuhr nicht';
    END IF;
  END LOOP;

  SELECT count(*) INTO anzahl
  FROM pg_policy pol
  JOIN pg_class c ON c.oid = pol.polrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'unsplash_budget_private';
  IF anzahl <> 2 THEN
    RAISE EXCEPTION 'nachpruefung: erwartet genau zwei Policies, gefunden %', anzahl;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'unsplash_budget_private'
      AND (
        pol.polcmd <> '*'
        OR array_length(pol.polroles, 1) IS DISTINCT FROM 1
        OR NOT (pol.polroles = ARRAY[(SELECT oid FROM pg_roles WHERE rolname = 'postgres')])
      )
  ) THEN
    RAISE EXCEPTION 'nachpruefung: eine Policy gilt nicht ausschliesslich für postgres';
  END IF;

  IF has_schema_privilege('anon', 'unsplash_budget_private', 'USAGE')
    OR has_schema_privilege('authenticated', 'unsplash_budget_private', 'USAGE')
    OR has_schema_privilege('service_role', 'unsplash_budget_private', 'USAGE')
  THEN
    RAISE EXCEPTION 'nachpruefung: anon, authenticated oder service_role darf das Schema nutzen';
  END IF;
END;
$$;

