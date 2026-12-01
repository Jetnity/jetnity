-- UNAPPLIED. Läuft in derselben Transaktion wie scripts/db/unsplash-budget-1/install.sql,
-- nachdem der Aufrufer die Tabelle unsplash_bg1_vorher mit dem Katalog von
-- official_v3_guard_private.catalog_status_v1() gefüllt hat. Kein COMMIT.
-- Eine fremde Katalogabweichung oder ein anderer Bestand nimmt alles zurück.
-- assert_catalog_v1() wird nicht ersetzt. Existiert sie, muss sie danach bestehen.
-- Sonst schreibt diese Transaktion nicht fest.

DO $$
DECLARE
  vorher jsonb;
  nachher jsonb;
  geaendert jsonb;
  erlaubt jsonb;
  regeln text;
  bestand text;
BEGIN
  IF current_setting('jetnity.unsplash_production_install', true) IS DISTINCT FROM 'kandidat' THEN
    RAISE EXCEPTION 'UNSPLASH_PRODUCTION_INSTALL_FORBIDDEN' USING ERRCODE = 'P7996';
  END IF;
  IF to_regprocedure('official_v3_guard_private.catalog_status_v1()') IS NULL THEN
    RAISE EXCEPTION 'UNSPLASH_BG1_ERFASSUNG_FEHLT' USING ERRCODE = 'P7996';
  END IF;
  IF to_regclass('pg_temp.unsplash_bg1_vorher') IS NULL THEN
    RAISE EXCEPTION 'UNSPLASH_BG1_VORGANGER_FEHLT' USING ERRCODE = 'P7996';
  END IF;

  SELECT katalog INTO vorher FROM unsplash_bg1_vorher;
  IF vorher IS NULL THEN
    RAISE EXCEPTION 'UNSPLASH_BG1_VORGANGER_FEHLT' USING ERRCODE = 'P7996';
  END IF;
  nachher := official_v3_guard_private.catalog_status_v1();

  SELECT coalesce(jsonb_agg(diff.schluessel ORDER BY diff.schluessel), '[]'::jsonb) INTO geaendert
  FROM (
    SELECT schluessel FROM jsonb_object_keys(nachher) AS schluessel(schluessel)
    WHERE vorher->schluessel IS DISTINCT FROM nachher->schluessel
    UNION
    SELECT schluessel FROM jsonb_object_keys(vorher) AS schluessel(schluessel)
    WHERE NOT (nachher ? schluessel)
  ) AS diff(schluessel);

  SELECT coalesce(jsonb_agg(schluessel ORDER BY schluessel), '[]'::jsonb) INTO erlaubt
  FROM (
    SELECT 'shared:' || d.dbid || ':' || d.classid || ':' || d.objid || ':' || d.objsubid
      || ':' || d.refclassid || ':' || d.refobjid || ':' || d.deptype::text AS schluessel
    FROM pg_shdepend d
    JOIN pg_proc p ON p.oid = d.objid AND d.classid = 'pg_proc'::regclass
    JOIN pg_namespace n ON n.oid = p.pronamespace
    JOIN pg_roles r ON r.oid = d.refobjid AND d.refclassid = 'pg_authid'::regclass
    WHERE n.nspname = 'public'
      AND p.proname IN (
        'unsplash_budget_reservieren',
        'unsplash_budget_freigeben',
        'unsplash_budget_sperren',
        'unsplash_budget_darf_senden',
        'unsplash_budget_sendung_schliessen'
      )
      AND r.rolname = 'service_role'
      AND d.deptype = 'a'
      AND d.dbid = (SELECT oid FROM pg_database WHERE datname = current_database())
  ) AS rechte(schluessel);

  IF jsonb_array_length(erlaubt) IS DISTINCT FROM 5
    OR EXISTS (
      SELECT 1 FROM jsonb_array_elements_text(geaendert) AS g(wert)
      WHERE NOT EXISTS (SELECT 1 FROM jsonb_array_elements_text(erlaubt) AS e(wert) WHERE e.wert = g.wert)
    )
    OR EXISTS (
      SELECT 1 FROM jsonb_array_elements_text(erlaubt) AS e(wert)
      WHERE NOT EXISTS (SELECT 1 FROM jsonb_array_elements_text(geaendert) AS g(wert) WHERE g.wert = e.wert)
    )
  THEN
    RAISE EXCEPTION 'UNSPLASH_BG1_FREMDE_ABWEICHUNG %', geaendert USING ERRCODE = 'P7996';
  END IF;

  IF (
    SELECT count(*) FROM pg_namespace WHERE nspname = 'unsplash_budget_private'
  ) IS DISTINCT FROM 1
  OR (
    SELECT count(*) FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'unsplash_budget_private' AND c.relkind = 'r'
      AND c.relrowsecurity AND c.relforcerowsecurity
  ) IS DISTINCT FROM 3
  OR (
    SELECT count(*) FROM pg_index i
    JOIN pg_class c ON c.oid = i.indrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'unsplash_budget_private' AND c.relkind = 'r'
  ) IS DISTINCT FROM 4
  OR (
    SELECT count(*) FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'unsplash_budget_private' AND c.relkind = 'S'
  ) IS DISTINCT FROM 1
  OR (
    SELECT count(*) FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'unsplash_budget_private'
  ) IS DISTINCT FROM 3
  OR (
    SELECT count(*) FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'unsplash_budget_private' AND p.proname = 'ist_dienst'
  ) IS DISTINCT FROM 1
  THEN
    RAISE EXCEPTION 'UNSPLASH_BG1_BESTAND' USING ERRCODE = 'P7996';
  END IF;

  IF has_function_privilege('service_role', 'unsplash_budget_private.ist_dienst()', 'EXECUTE')
    OR has_function_privilege('anon', 'unsplash_budget_private.ist_dienst()', 'EXECUTE')
    OR has_function_privilege('authenticated', 'unsplash_budget_private.ist_dienst()', 'EXECUTE')
    OR has_function_privilege('public', 'unsplash_budget_private.ist_dienst()', 'EXECUTE')
  THEN
    RAISE EXCEPTION 'UNSPLASH_BG1_BESTAND' USING ERRCODE = 'P7996';
  END IF;

  SELECT string_agg(
      c.relname || '.' || con.conname || ':' || pg_get_constraintdef(con.oid),
      '|' ORDER BY c.relname COLLATE "C", con.conname COLLATE "C"
    )
    INTO regeln
  FROM pg_constraint con
  JOIN pg_class c ON c.oid = con.conrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'unsplash_budget_private';
  IF regeln IS DISTINCT FROM 'aufrufe.aufrufe_pkey:PRIMARY KEY (aufruf_id)|aufrufe.aufrufe_reserviert_um_check:CHECK (isfinite(reserviert_um))|sendung.sendung_geoeffnet_um_check:CHECK (isfinite(geoeffnet_um))|sendung.sendung_id_check:CHECK ((id = 1))|sendung.sendung_pkey:PRIMARY KEY (id)|sperre.sperre_bis_check:CHECK (isfinite(bis))|sperre.sperre_id_check:CHECK ((id = 1))|sperre.sperre_pkey:PRIMARY KEY (id)' THEN
    RAISE EXCEPTION 'UNSPLASH_BG1_BESTAND %', regeln USING ERRCODE = 'P7996';
  END IF;

  SELECT string_agg(c.relkind::text || ':' || c.relname, ',' ORDER BY c.relkind::text COLLATE "C", c.relname COLLATE "C")
    INTO bestand
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'unsplash_budget_private' AND c.relkind IN ('r', 'i', 'S');
  IF bestand IS DISTINCT FROM 'S:aufrufe_aufruf_id_seq,i:aufrufe_pkey,i:sendung_pkey,i:sperre_pkey,i:unsplash_budget_aufrufe_zeit,r:aufrufe,r:sendung,r:sperre' THEN
    RAISE EXCEPTION 'UNSPLASH_BG1_BESTAND %', bestand USING ERRCODE = 'P7996';
  END IF;

  CREATE TABLE IF NOT EXISTS official_v3_guard_private.bg1_prod_unsplash_budget_v1 (
    singleton boolean PRIMARY KEY CHECK (singleton),
    vorgaenger_digest text NOT NULL CHECK (vorgaenger_digest ~ '^[a-f0-9]{64}$'),
    nachfolger_digest text NOT NULL CHECK (nachfolger_digest ~ '^[a-f0-9]{64}$'),
    erlaubte_schluessel jsonb NOT NULL,
    inventar jsonb NOT NULL,
    erfasst_um timestamptz NOT NULL
  );
  ALTER TABLE official_v3_guard_private.bg1_prod_unsplash_budget_v1 ENABLE ROW LEVEL SECURITY;
  ALTER TABLE official_v3_guard_private.bg1_prod_unsplash_budget_v1 FORCE ROW LEVEL SECURITY;
  REVOKE ALL ON TABLE official_v3_guard_private.bg1_prod_unsplash_budget_v1
    FROM PUBLIC, anon, authenticated, service_role;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policy
    WHERE polrelid = 'official_v3_guard_private.bg1_prod_unsplash_budget_v1'::regclass
      AND polname = 'postgres_only'
  ) THEN
    CREATE POLICY postgres_only ON official_v3_guard_private.bg1_prod_unsplash_budget_v1
      FOR ALL TO postgres USING (true) WITH CHECK (true);
  END IF;

  CREATE OR REPLACE FUNCTION official_v3_guard_private.bg1_prod_unsplash_budget_v1_immutable()
  RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog
  AS $immutable$
  BEGIN
    RAISE EXCEPTION 'UNSPLASH_BG1_ZEILE_UNVERAENDERLICH' USING ERRCODE = 'P7996';
  END;
  $immutable$;

  DROP TRIGGER IF EXISTS bg1_prod_unsplash_budget_v1_immutable
    ON official_v3_guard_private.bg1_prod_unsplash_budget_v1;
  CREATE TRIGGER bg1_prod_unsplash_budget_v1_immutable
    BEFORE UPDATE OR DELETE ON official_v3_guard_private.bg1_prod_unsplash_budget_v1
    FOR EACH ROW
    EXECUTE FUNCTION official_v3_guard_private.bg1_prod_unsplash_budget_v1_immutable();

  INSERT INTO official_v3_guard_private.bg1_prod_unsplash_budget_v1 (
    singleton, vorgaenger_digest, nachfolger_digest, erlaubte_schluessel, inventar, erfasst_um
  ) VALUES (
    true,
    encode(sha256(convert_to(vorher::text, 'UTF8')), 'hex'),
    encode(sha256(convert_to(nachher::text, 'UTF8')), 'hex'),
    erlaubt,
    jsonb_build_object(
      'schema', 1,
      'tabellen_force_rls', 3,
      'indizes', 4,
      'sequenz', 1,
      'constraints', 8,
      'policies', 3,
      'private_funktion', 1,
      'execute_service_role', 5
    ),
    clock_timestamp()
  );

  IF to_regprocedure('official_v3_guard_private.assert_catalog_v1()') IS NOT NULL THEN
    PERFORM official_v3_guard_private.assert_catalog_v1();
  END IF;
END;
$$;
