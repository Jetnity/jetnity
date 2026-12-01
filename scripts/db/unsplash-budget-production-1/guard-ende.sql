-- UNAPPLIED. Schliesst den Nachfolger in derselben Transaktion.
-- Prüft das erlaubte Katalogdelta, die neuen Guard-Rechte und den Budget-Bestand.
-- Kein COMMIT. Ein Fehler nimmt die ganze Installation zurück.

DO $unsplash_guard_ende$
DECLARE
  sicherung unsplash_bg1_sicherung%ROWTYPE;
  v8 official_v3_guard_private.bg1_prod_ch_at_stage3_v8%ROWTYPE;
  nachher jsonb;
  regeln text;
  bestand text;
  verlangt bigint;
  zustand bigint;
  geschrieben bigint;
BEGIN
  IF current_setting('jetnity.unsplash_production_install', true) IS DISTINCT FROM 'kandidat' THEN
    RAISE EXCEPTION 'UNSPLASH_PRODUCTION_INSTALL_FORBIDDEN' USING ERRCODE = 'P7996';
  END IF;
  IF to_regclass('pg_temp.unsplash_bg1_sicherung') IS NULL
    OR to_regclass('official_v3_guard_private.bg1_prod_unsplash_budget_v9') IS NULL
    OR to_regprocedure('official_v3_guard_private.unsplash_budget_delta_erlaubt_v1(jsonb,jsonb)') IS NULL
  THEN
    RAISE EXCEPTION 'UNSPLASH_BG1_GUARD_FEHLT' USING ERRCODE = 'P7996';
  END IF;
  SELECT * INTO STRICT sicherung FROM unsplash_bg1_sicherung;
  SELECT * INTO STRICT v8 FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 WHERE singleton;
  IF sicherung.katalog IS DISTINCT FROM v8.catalog THEN
    RAISE EXCEPTION 'UNSPLASH_BG1_GUARD_ABWEICHUNG' USING ERRCODE = 'P7996';
  END IF;
  nachher := official_v3_guard_private.catalog_status_v1();
  IF NOT official_v3_guard_private.unsplash_budget_delta_erlaubt_v1(sicherung.katalog, nachher) THEN
    RAISE EXCEPTION 'UNSPLASH_BG1_FREMDE_ABWEICHUNG' USING ERRCODE = 'P7996';
  END IF;

  IF has_function_privilege('service_role', 'official_v3_guard_private.unsplash_budget_delta_erlaubt_v1(jsonb,jsonb)', 'EXECUTE')
    OR has_function_privilege('anon', 'official_v3_guard_private.unsplash_budget_delta_erlaubt_v1(jsonb,jsonb)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'official_v3_guard_private.unsplash_budget_delta_erlaubt_v1(jsonb,jsonb)', 'EXECUTE')
    OR has_function_privilege('public', 'official_v3_guard_private.unsplash_budget_delta_erlaubt_v1(jsonb,jsonb)', 'EXECUTE')
    OR has_function_privilege('service_role', 'official_v3_guard_private.unsplash_budget_schluessel_erlaubt_v1(text,oid[],text[])', 'EXECUTE')
    OR has_function_privilege('public', 'official_v3_guard_private.unsplash_budget_schluessel_erlaubt_v1(text,oid[],text[])', 'EXECUTE')
    OR NOT (
      SELECT c.relrowsecurity AND c.relforcerowsecurity
      FROM pg_class c WHERE c.oid = 'official_v3_guard_private.bg1_prod_unsplash_budget_v9'::regclass
    )
  THEN
    RAISE EXCEPTION 'UNSPLASH_BG1_BESTAND' USING ERRCODE = 'P7996';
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

  INSERT INTO official_v3_guard_private.bg1_prod_unsplash_budget_v9 (
    singleton, predecessor_catalog_digest, predecessor_baseline_digest, source_digest,
    required_generation, proof_not_before, catalog, vorgaenger_katalog,
    assert_definition, require_definition, alarm_definition,
    nachfolger_assert_pin, nachfolger_require_pin, nachfolger_alarm_pin
  ) VALUES (
    true,
    encode(sha256(convert_to(v8.catalog::text, 'UTF8')), 'hex'),
    encode(sha256(convert_to((to_jsonb(v8) || jsonb_build_object(
      'proof_not_before', extract(epoch FROM v8.proof_not_before)))::text, 'UTF8')), 'hex'),
    v8.source_digest,
    (SELECT GREATEST(v8.required_generation, s.generation) + 1
      FROM official_v3_guard_private.state_v1 s WHERE s.singleton),
    GREATEST(
      clock_timestamp(),
      v8.proof_not_before + interval '1 microsecond',
      (SELECT s.last_proof_started + interval '1 microsecond'
        FROM official_v3_guard_private.state_v1 s WHERE s.singleton)
    ),
    nachher,
    sicherung.katalog,
    sicherung.assert_definition,
    sicherung.require_definition,
    sicherung.alarm_definition,
    (SELECT encode(sha256(convert_to(p.prosrc, 'UTF8')), 'hex') FROM pg_proc p
      WHERE p.oid = to_regprocedure('official_v3_guard_private.assert_catalog_v1()')),
    (SELECT encode(sha256(convert_to(p.prosrc, 'UTF8')), 'hex') FROM pg_proc p
      WHERE p.oid = to_regprocedure('official_v3_guard_private.require_open_v1()')),
    (SELECT encode(sha256(convert_to(p.prosrc, 'UTF8')), 'hex') FROM pg_proc p
      WHERE p.oid = to_regprocedure('public.official_v3_guard_alarm_status_v1()'))
  );

  -- Nur die Installation. Die dauerhafte Katalogprüfung vergleicht die
  -- Generation nicht mit state_v1: ein erreichter Vollnachweis darf den
  -- Assert nicht ungültig machen. require_open_v1 bleibt die Laufzeitsperre.
  verlangt := v8.required_generation;
  SELECT GREATEST(verlangt, s.generation) + 1, s.generation
    INTO STRICT verlangt, zustand
    FROM official_v3_guard_private.state_v1 s WHERE s.singleton;
  SELECT n.required_generation INTO STRICT geschrieben
    FROM official_v3_guard_private.bg1_prod_unsplash_budget_v9 n WHERE n.singleton;
  IF geschrieben IS DISTINCT FROM verlangt OR geschrieben <= zustand THEN
    RAISE EXCEPTION 'UNSPLASH_BG1_INSTALLATIONS_GENERATION' USING ERRCODE = 'P7996';
  END IF;
END
$unsplash_guard_ende$;
