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

  IF has_function_privilege('anon', 'public.unsplash_budget_reservieren()', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.unsplash_budget_reservieren()', 'EXECUTE')
    OR has_function_privilege('public', 'public.unsplash_budget_reservieren()', 'EXECUTE')
    OR NOT has_function_privilege('service_role', 'public.unsplash_budget_reservieren()', 'EXECUTE')
    OR has_function_privilege('anon', 'public.unsplash_budget_sperren(integer)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.unsplash_budget_sperren(integer)', 'EXECUTE')
    OR has_function_privilege('public', 'public.unsplash_budget_sperren(integer)', 'EXECUTE')
    OR NOT has_function_privilege('service_role', 'public.unsplash_budget_sperren(integer)', 'EXECUTE')
  THEN
    RAISE EXCEPTION 'nachpruefung: Funktionsrechte stimmen nicht (nur service_role darf ausführen)';
  END IF;
END;
$$;
