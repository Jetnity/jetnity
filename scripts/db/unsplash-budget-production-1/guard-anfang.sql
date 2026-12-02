-- UNAPPLIED. Anfang der Production-Transaktion, vor jedem Unsplash-Objekt.
-- Bricht ab, wenn der Production-Guard V8 oder eine erforderliche Funktion fehlt
-- oder ihr Körper nicht mehr der V8-Pin ist. Kein COMMIT.

DO $unsplash_guard_anfang$
DECLARE
  katalog_pin text;
  assert_pin text;
  require_pin text;
  alarm_pin text;
  v8_katalog jsonb;
  lebendig jsonb;
BEGIN
  IF current_setting('jetnity.unsplash_production_install', true) IS DISTINCT FROM 'kandidat' THEN
    RAISE EXCEPTION 'UNSPLASH_PRODUCTION_INSTALL_FORBIDDEN' USING ERRCODE = 'P7996';
  END IF;
  IF to_regprocedure('official_v3_guard_private.catalog_status_v1()') IS NULL
    OR to_regprocedure('official_v3_guard_private.assert_catalog_v1()') IS NULL
    OR to_regprocedure('official_v3_guard_private.require_open_v1()') IS NULL
    OR to_regprocedure('public.official_v3_guard_alarm_status_v1()') IS NULL
    OR to_regprocedure('official_v3_guard_private.immutable_v1()') IS NULL
    OR to_regclass('official_v3_guard_private.bg1_prod_ch_at_stage3_v8') IS NULL
    OR to_regclass('official_v3_guard_private.state_v1') IS NULL
  THEN
    RAISE EXCEPTION 'UNSPLASH_BG1_GUARD_FEHLT' USING ERRCODE = 'P7996';
  END IF;
  SELECT encode(sha256(convert_to(p.prosrc, 'UTF8')), 'hex') INTO katalog_pin
    FROM pg_proc p WHERE p.oid = to_regprocedure('official_v3_guard_private.catalog_status_v1()');
  SELECT encode(sha256(convert_to(p.prosrc, 'UTF8')), 'hex') INTO assert_pin
    FROM pg_proc p WHERE p.oid = to_regprocedure('official_v3_guard_private.assert_catalog_v1()');
  SELECT encode(sha256(convert_to(p.prosrc, 'UTF8')), 'hex') INTO require_pin
    FROM pg_proc p WHERE p.oid = to_regprocedure('official_v3_guard_private.require_open_v1()');
  SELECT encode(sha256(convert_to(p.prosrc, 'UTF8')), 'hex') INTO alarm_pin
    FROM pg_proc p WHERE p.oid = to_regprocedure('public.official_v3_guard_alarm_status_v1()');
  IF katalog_pin IS DISTINCT FROM 'aaf93dcd12350720cac4ce76e557043908760034d353851e9de6c6094bea3086'
    OR assert_pin IS DISTINCT FROM 'e2bfd58ca4c95fe9cfea8415499ee3c60f37fd15a4e203acd63703e1c47826ca'
    OR require_pin IS DISTINCT FROM '64f17bdc60ac235373882b9ef80f8d4172d45bf2c86873178083006f9d417d22'
    OR alarm_pin IS DISTINCT FROM '956d8f73c04b5e0eea67925cee1a010464368666b93097cdfa907c29a3d5b6f5'
  THEN
    RAISE EXCEPTION 'UNSPLASH_BG1_GUARD_ABWEICHUNG' USING ERRCODE = 'P7996';
  END IF;
  SELECT catalog INTO STRICT v8_katalog
    FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 WHERE singleton;
  lebendig := official_v3_guard_private.catalog_status_v1();
  IF lebendig IS DISTINCT FROM v8_katalog THEN
    RAISE EXCEPTION 'UNSPLASH_BG1_GUARD_ABWEICHUNG' USING ERRCODE = 'P7996';
  END IF;
  CREATE TEMP TABLE unsplash_bg1_sicherung (
    katalog jsonb NOT NULL,
    assert_definition text NOT NULL,
    require_definition text NOT NULL,
    alarm_definition text NOT NULL
  ) ON COMMIT DROP;
  INSERT INTO unsplash_bg1_sicherung
  SELECT lebendig,
    pg_get_functiondef('official_v3_guard_private.assert_catalog_v1()'::regprocedure),
    pg_get_functiondef('official_v3_guard_private.require_open_v1()'::regprocedure),
    pg_get_functiondef('public.official_v3_guard_alarm_status_v1()'::regprocedure);
END
$unsplash_guard_anfang$;
