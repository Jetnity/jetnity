-- UNAPPLIED. Nur lesend. Bricht ab, wenn der Zähler nicht genau so dasteht,
-- wie install.sql ihn anlegt. Ändert nichts.
-- Die Funktionskörper werden am Katalog geprüft (md5 von prosrc), nicht an der
-- Textdatei. Policies werden mit Ausdruck, Befehl und Rolle geprüft.

DO $$
DECLARE
  spalten text;
  bestand text;
  koerper text;
  erwartet text;
  name text;
  rolle text;
  objekt oid;
  art "char";
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_namespace n
    JOIN pg_roles r ON r.oid = n.nspowner
    WHERE n.nspname = 'unsplash_budget_private' AND r.rolname = current_user
  ) THEN
    RAISE EXCEPTION 'nachpruefung: Schema fehlt oder gehört nicht der Installationssitzung';
  END IF;

  SELECT string_agg(c.relkind::text || ':' || c.relname, ',' ORDER BY c.relkind::text, c.relname)
    INTO bestand
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'unsplash_budget_private'
    AND c.relkind IN ('r', 'i', 'S');
  IF bestand IS DISTINCT FROM
    'S:aufrufe_aufruf_id_seq,i:aufrufe_pkey,i:sendung_pkey,i:sperre_pkey,i:unsplash_budget_aufrufe_zeit,r:aufrufe,r:sendung,r:sperre'
  THEN
    RAISE EXCEPTION 'nachpruefung: Objektbestand ist %', bestand;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_roles r ON r.oid = c.relowner
    WHERE n.nspname = 'unsplash_budget_private'
      AND c.relkind IN ('r', 'i', 'S')
      AND r.rolname IS DISTINCT FROM current_user
  ) THEN
    RAISE EXCEPTION 'nachpruefung: ein Objekt gehört nicht der Installationssitzung';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'unsplash_budget_private'
      AND c.relname IN ('aufrufe', 'sperre', 'sendung')
      AND (NOT c.relrowsecurity OR NOT c.relforcerowsecurity)
  ) THEN
    RAISE EXCEPTION 'nachpruefung: eine Tabelle hat kein erzwungenes RLS';
  END IF;

  SELECT string_agg(a.attname || ':' || t.typname, ',' ORDER BY a.attnum) INTO spalten
  FROM pg_attribute a
  JOIN pg_class c ON c.oid = a.attrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  JOIN pg_type t ON t.oid = a.atttypid
  WHERE n.nspname = 'unsplash_budget_private' AND c.relname = 'aufrufe'
    AND a.attnum > 0 AND NOT a.attisdropped;
  IF spalten IS DISTINCT FROM 'aufruf_id:int8,reserviert_um:timestamptz' THEN
    RAISE EXCEPTION 'nachpruefung: Spalten von aufrufe sind %', spalten;
  END IF;

  SELECT string_agg(a.attname || ':' || t.typname, ',' ORDER BY a.attnum) INTO spalten
  FROM pg_attribute a
  JOIN pg_class c ON c.oid = a.attrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  JOIN pg_type t ON t.oid = a.atttypid
  WHERE n.nspname = 'unsplash_budget_private' AND c.relname = 'sperre'
    AND a.attnum > 0 AND NOT a.attisdropped;
  IF spalten IS DISTINCT FROM 'id:int2,bis:timestamptz' THEN
    RAISE EXCEPTION 'nachpruefung: Spalten von sperre sind %', spalten;
  END IF;

  SELECT string_agg(a.attname || ':' || t.typname, ',' ORDER BY a.attnum) INTO spalten
  FROM pg_attribute a
  JOIN pg_class c ON c.oid = a.attrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  JOIN pg_type t ON t.oid = a.atttypid
  WHERE n.nspname = 'unsplash_budget_private' AND c.relname = 'sendung'
    AND a.attnum > 0 AND NOT a.attisdropped;
  IF spalten IS DISTINCT FROM 'id:int2,geoeffnet_um:timestamptz' THEN
    RAISE EXCEPTION 'nachpruefung: Spalten von sendung sind %', spalten;
  END IF;

  FOR objekt, art, name IN
    SELECT c.oid, c.relkind, c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'unsplash_budget_private' AND c.relkind IN ('r', 'S')
  LOOP
    FOREACH rolle IN ARRAY ARRAY['public', 'anon', 'authenticated', 'service_role']
    LOOP
      IF art = 'r' AND has_table_privilege(rolle, objekt, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') THEN
        RAISE EXCEPTION 'nachpruefung: % hat Rechte an Tabelle %', rolle, name;
      END IF;
      IF art = 'S' AND has_sequence_privilege(rolle, objekt, 'USAGE,SELECT,UPDATE') THEN
        RAISE EXCEPTION 'nachpruefung: % hat Rechte an Sequenz %', rolle, name;
      END IF;
    END LOOP;
  END LOOP;

  FOREACH rolle IN ARRAY ARRAY['public', 'anon', 'authenticated', 'service_role']
  LOOP
    IF has_schema_privilege(rolle, 'unsplash_budget_private', 'USAGE,CREATE') THEN
      RAISE EXCEPTION 'nachpruefung: % darf das Schema nutzen', rolle;
    END IF;
  END LOOP;

  IF (
    SELECT count(*) FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname LIKE 'unsplash_budget_%'
  ) <> 5 THEN
    RAISE EXCEPTION 'nachpruefung: erwartet fünf öffentliche Funktionen';
  END IF;

  FOR name, koerper, erwartet IN
    SELECT p.proname, md5(p.prosrc),
      CASE p.proname
        WHEN 'unsplash_budget_darf_senden' THEN 'd1ad9b89a2668750a403e928561f5508'
        WHEN 'unsplash_budget_freigeben' THEN 'e14a008c49030e52c7c62e48ba3d100b'
        WHEN 'unsplash_budget_reservieren' THEN '23ee94f759badc281c788bd8b9267c70'
        WHEN 'unsplash_budget_sendung_schliessen' THEN 'cd99a17652919b19f220c12d950a06f0'
        WHEN 'unsplash_budget_sperren' THEN 'd2539109cb38fb6290bf04a96727ea28'
      END
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname LIKE 'unsplash_budget_%'
  LOOP
    IF koerper IS DISTINCT FROM erwartet THEN
      RAISE EXCEPTION 'nachpruefung: Funktionskörper von % stimmt nicht', name;
    END IF;
  END LOOP;

  SELECT md5(p.prosrc) INTO koerper
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'unsplash_budget_private' AND p.proname = 'ist_dienst';
  IF koerper IS DISTINCT FROM '0e0fb0eb170d43c0dba34df40fc540db' THEN
    RAISE EXCEPTION 'nachpruefung: Funktionskörper von ist_dienst stimmt nicht';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    JOIN pg_roles r ON r.oid = p.proowner
    WHERE (
      (n.nspname = 'public' AND p.proname LIKE 'unsplash_budget_%')
      OR (n.nspname = 'unsplash_budget_private' AND p.proname = 'ist_dienst')
    )
      AND (
        r.rolname IS DISTINCT FROM current_user
        OR NOT EXISTS (
          SELECT 1 FROM unnest(COALESCE(p.proconfig, ARRAY[]::text[])) AS cfg
          WHERE cfg = 'search_path=pg_catalog'
        )
        OR position('date_trunc' IN lower(p.prosrc)) > 0
      )
  ) THEN
    RAISE EXCEPTION 'nachpruefung: Eigentümer, search_path oder date_trunc stimmt nicht';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname LIKE 'unsplash_budget_%'
      AND (
        NOT p.prosecdef
        OR p.provolatile IS DISTINCT FROM 'v'
        OR NOT (p.proconfig @> ARRAY['statement_timeout=2500ms', 'lock_timeout=1500ms'])
        OR position('pg_advisory_xact_lock(17012026, 1326)' IN p.prosrc) = 0
      )
  ) THEN
    RAISE EXCEPTION 'nachpruefung: security definer, Fristen oder Beratungssperre fehlen';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN ('unsplash_budget_reservieren', 'unsplash_budget_freigeben', 'unsplash_budget_sperren', 'unsplash_budget_darf_senden')
      AND position('clock_timestamp()' IN p.prosrc) = 0
  ) THEN
    RAISE EXCEPTION 'nachpruefung: eine Funktion benutzt nicht die Datenbankuhr';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'unsplash_budget_freigeben'
      AND position('INSERT INTO unsplash_budget_private.sendung' IN p.prosrc) > 0
      AND position('unsplash_budget_private.sendung WHERE id = 1' IN p.prosrc) > 0
  ) THEN
    RAISE EXCEPTION 'nachpruefung: die Freigabe öffnet die Sendung nicht';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'unsplash_budget_sperren'
      AND position('DELETE FROM unsplash_budget_private.sendung' IN p.prosrc) > 0
      AND position('unsplash_budget_private.sperre' IN p.prosrc) > 0
  ) THEN
    RAISE EXCEPTION 'nachpruefung: die Limitsperre entfernt die Sendung nicht in derselben Funktion';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'unsplash_budget_sendung_schliessen'
      AND (
        position('DELETE FROM unsplash_budget_private.sendung' IN p.prosrc) = 0
        OR position('unsplash_budget_private.sperre' IN p.prosrc) > 0
        OR position('INSERT INTO' IN p.prosrc) > 0
      )
  ) THEN
    RAISE EXCEPTION 'nachpruefung: das Schliessen der Sendung tut mehr als die Zeile zu entfernen';
  END IF;

  FOREACH name IN ARRAY ARRAY[
    'public.unsplash_budget_reservieren()',
    'public.unsplash_budget_freigeben()',
    'public.unsplash_budget_sperren(integer)',
    'public.unsplash_budget_darf_senden()',
    'public.unsplash_budget_sendung_schliessen()'
  ]
  LOOP
    IF has_function_privilege('public', name, 'EXECUTE')
      OR has_function_privilege('anon', name, 'EXECUTE')
      OR has_function_privilege('authenticated', name, 'EXECUTE')
      OR NOT has_function_privilege('service_role', name, 'EXECUTE')
    THEN
      RAISE EXCEPTION 'nachpruefung: Funktionsrechte von % stimmen nicht', name;
    END IF;
  END LOOP;

  IF has_function_privilege('public', 'unsplash_budget_private.ist_dienst()', 'EXECUTE')
    OR has_function_privilege('anon', 'unsplash_budget_private.ist_dienst()', 'EXECUTE')
    OR has_function_privilege('authenticated', 'unsplash_budget_private.ist_dienst()', 'EXECUTE')
    OR has_function_privilege('service_role', 'unsplash_budget_private.ist_dienst()', 'EXECUTE')
  THEN
    RAISE EXCEPTION 'nachpruefung: ist_dienst ist ausführbar';
  END IF;

  IF (
    SELECT count(*) FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'unsplash_budget_private'
  ) <> 3 THEN
    RAISE EXCEPTION 'nachpruefung: erwartet genau drei Policies';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM (VALUES
      ('aufrufe', 'unsplash_budget_aufrufe_nur_eigentuemer'),
      ('sperre', 'unsplash_budget_sperre_nur_eigentuemer'),
      ('sendung', 'unsplash_budget_sendung_nur_eigentuemer')
    ) AS soll(tabelle, policy)
    WHERE NOT EXISTS (
      SELECT 1
      FROM pg_policy pol
      JOIN pg_class c ON c.oid = pol.polrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'unsplash_budget_private'
        AND c.relname = soll.tabelle
        AND pol.polname = soll.policy
        AND pol.polpermissive
        AND pol.polcmd = '*'
        AND pg_get_expr(pol.polqual, pol.polrelid) = 'true'
        AND pg_get_expr(pol.polwithcheck, pol.polrelid) = 'true'
        AND array_length(pol.polroles, 1) = 1
        AND pol.polroles = ARRAY[(SELECT oid FROM pg_roles WHERE rolname = 'postgres')]
    )
  ) THEN
    RAISE EXCEPTION 'nachpruefung: eine Policy weicht in Name, Ausdruck oder Rolle ab';
  END IF;
END;
$$;
