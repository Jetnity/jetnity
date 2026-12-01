-- UNAPPLIED. Eine Transaktion. Nur aus dem eindeutig aktiven V9-Zustand.
-- Ein späterer fremder Guard, ein anderer Funktionskörper oder ein anderer
-- Katalog bricht ab und lässt V9 stehen. Gespeicherte V8-Körper und der
-- wiederhergestellte Katalog werden verglichen. Vor COMMIT muss der
-- wiederhergestellte V8-Assert bestehen. Nicht mit psql -1 aufrufen.
--
--   psql -v ON_ERROR_STOP=1 -f scripts/db/unsplash-budget-production-1/rollback.sql

\set ON_ERROR_STOP on
BEGIN;

DO $unsplash_guard_restore$
DECLARE
  rec record;
  gen bigint;
  vorgaenger_katalog jsonb;
BEGIN
  IF to_regclass('official_v3_guard_private.bg1_prod_unsplash_budget_v9') IS NULL THEN
    RAISE EXCEPTION 'UNSPLASH_BG1_KEIN_NACHFOLGER' USING ERRCODE = 'P7996';
  END IF;
  -- Die Zeile darf den Block nicht überleben: nach DROP öffnet ihr Typ die
  -- gelöschte Relation. Alle gebrauchten Werte stehen danach in Skalaren.
  DECLARE
    zeile official_v3_guard_private.bg1_prod_unsplash_budget_v9%ROWTYPE;
    assert_pin text;
    require_pin text;
    alarm_pin text;
    assert_jetzt text;
    require_jetzt text;
    alarm_jetzt text;
  BEGIN
    SELECT * INTO STRICT zeile
      FROM official_v3_guard_private.bg1_prod_unsplash_budget_v9 WHERE singleton;
    SELECT encode(sha256(convert_to(p.prosrc, 'UTF8')), 'hex') INTO assert_pin
      FROM pg_proc p WHERE p.oid = to_regprocedure('official_v3_guard_private.assert_catalog_v1()');
    SELECT encode(sha256(convert_to(p.prosrc, 'UTF8')), 'hex') INTO require_pin
      FROM pg_proc p WHERE p.oid = to_regprocedure('official_v3_guard_private.require_open_v1()');
    SELECT encode(sha256(convert_to(p.prosrc, 'UTF8')), 'hex') INTO alarm_pin
      FROM pg_proc p WHERE p.oid = to_regprocedure('public.official_v3_guard_alarm_status_v1()');
    IF assert_pin IS DISTINCT FROM zeile.nachfolger_assert_pin
      OR require_pin IS DISTINCT FROM zeile.nachfolger_require_pin
      OR alarm_pin IS DISTINCT FROM zeile.nachfolger_alarm_pin
      OR official_v3_guard_private.catalog_status_v1() IS DISTINCT FROM zeile.catalog
    THEN
      RAISE EXCEPTION 'UNSPLASH_BG1_FREMDER_GUARD' USING ERRCODE = 'P7996';
    END IF;
    FOR rec IN
      SELECT n.nspname, c.relname
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'required_generation' AND NOT a.attisdropped
      WHERE n.nspname = 'official_v3_guard_private'
        AND c.relkind = 'r'
        AND c.relname <> 'bg1_prod_unsplash_budget_v9'
    LOOP
      EXECUTE format('SELECT max(required_generation) FROM %I.%I', rec.nspname, rec.relname) INTO gen;
      IF gen > zeile.required_generation THEN
        RAISE EXCEPTION 'UNSPLASH_BG1_FREMDER_GUARD' USING ERRCODE = 'P7996';
      END IF;
    END LOOP;
    PERFORM official_v3_guard_private.assert_catalog_v1();

    EXECUTE zeile.assert_definition;
    EXECUTE zeile.require_definition;
    EXECUTE zeile.alarm_definition;
    SELECT pg_get_functiondef('official_v3_guard_private.assert_catalog_v1()'::regprocedure) INTO assert_jetzt;
    SELECT pg_get_functiondef('official_v3_guard_private.require_open_v1()'::regprocedure) INTO require_jetzt;
    SELECT pg_get_functiondef('public.official_v3_guard_alarm_status_v1()'::regprocedure) INTO alarm_jetzt;
    IF assert_jetzt IS DISTINCT FROM zeile.assert_definition
      OR require_jetzt IS DISTINCT FROM zeile.require_definition
      OR alarm_jetzt IS DISTINCT FROM zeile.alarm_definition
    THEN
      RAISE EXCEPTION 'UNSPLASH_BG1_RUECKBAU_ABWEICHUNG' USING ERRCODE = 'P7996';
    END IF;
    vorgaenger_katalog := zeile.vorgaenger_katalog;
  END;

  CREATE TEMP TABLE unsplash_bg1_vorgaenger (katalog jsonb NOT NULL) ON COMMIT DROP;
  INSERT INTO unsplash_bg1_vorgaenger VALUES (vorgaenger_katalog);
END
$unsplash_guard_restore$;

-- Der V9-Plan wird erst am Ende des vorigen Statements freigegeben.
-- Das muss geschehen, solange die Tabelle noch existiert. Erst danach löschen.
DO $unsplash_guard_drop$
DECLARE
  fremd text;
BEGIN
  SELECT string_agg(DISTINCT onsp.nspname || '.' || obj.relname, ', ' ORDER BY onsp.nspname || '.' || obj.relname)
    INTO fremd
  FROM pg_depend d
  JOIN pg_class ref ON ref.oid = d.refobjid
  JOIN pg_namespace rn ON rn.oid = ref.relnamespace
  JOIN pg_rewrite rw ON rw.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
  JOIN pg_class obj ON obj.oid = rw.ev_class
  JOIN pg_namespace onsp ON onsp.oid = obj.relnamespace
  WHERE rn.nspname = 'unsplash_budget_private'
    AND ref.relkind = 'r'
    AND obj.oid <> ref.oid;
  IF fremd IS NOT NULL THEN
    RAISE EXCEPTION 'rollback: unerwartete Abhängigkeit %', fremd;
  END IF;
  SELECT string_agg(DISTINCT pn.nspname || '.' || p.proname, ', ' ORDER BY pn.nspname || '.' || p.proname)
    INTO fremd
  FROM pg_depend d
  JOIN pg_class ref ON ref.oid = d.refobjid
  JOIN pg_namespace rn ON rn.oid = ref.relnamespace
  JOIN pg_proc p ON p.oid = d.objid AND d.classid = 'pg_proc'::regclass
  JOIN pg_namespace pn ON pn.oid = p.pronamespace
  WHERE rn.nspname = 'unsplash_budget_private'
    AND ref.relkind = 'r'
    AND pn.nspname IS DISTINCT FROM 'unsplash_budget_private'
    AND p.proname NOT IN (
      'unsplash_budget_reservieren',
      'unsplash_budget_freigeben',
      'unsplash_budget_sperren',
      'unsplash_budget_darf_senden',
      'unsplash_budget_sendung_schliessen'
    );
  IF fremd IS NOT NULL THEN
    RAISE EXCEPTION 'rollback: unerwartete Abhängigkeit %', fremd;
  END IF;

  DROP FUNCTION IF EXISTS official_v3_guard_private.unsplash_budget_delta_erlaubt_v1(jsonb, jsonb);
  DROP FUNCTION IF EXISTS official_v3_guard_private.unsplash_budget_schluessel_erlaubt_v1(text, oid[], text[]);
  DROP TABLE IF EXISTS official_v3_guard_private.bg1_prod_unsplash_budget_v9;
  DROP FUNCTION IF EXISTS public.unsplash_budget_sendung_schliessen(uuid);
  DROP FUNCTION IF EXISTS public.unsplash_budget_freigeben();
  DROP FUNCTION IF EXISTS public.unsplash_budget_darf_senden();
  DROP FUNCTION IF EXISTS public.unsplash_budget_reservieren();
  DROP FUNCTION IF EXISTS public.unsplash_budget_sperren(integer, uuid);
  DROP FUNCTION IF EXISTS unsplash_budget_private.ist_dienst();
  DROP TABLE IF EXISTS unsplash_budget_private.sendung;
  DROP TABLE IF EXISTS unsplash_budget_private.aufrufe;
  DROP TABLE IF EXISTS unsplash_budget_private.sperre;
  DROP SCHEMA IF EXISTS unsplash_budget_private;
END
$unsplash_guard_drop$;

-- Pläne, die noch die gelöschte Relation kennen, verwerfen, bevor der
-- wiederhergestellte V8-Assert und der Katalogvergleich laufen.
DISCARD PLANS;

DO $unsplash_guard_v8_assert$
BEGIN
  IF official_v3_guard_private.catalog_status_v1() IS DISTINCT FROM (
    SELECT katalog FROM unsplash_bg1_vorgaenger
  ) THEN
    RAISE EXCEPTION 'UNSPLASH_BG1_RUECKBAU_ABWEICHUNG' USING ERRCODE = 'P7996';
  END IF;
  PERFORM official_v3_guard_private.assert_catalog_v1();
END
$unsplash_guard_v8_assert$;

COMMIT;
