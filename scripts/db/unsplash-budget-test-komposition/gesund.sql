-- Nur die synthetische Testkomposition. Kein Production-Installer.
-- Marke jetnity.unsplash_test_komposition=nur-test ist Pflicht.
-- Ersetzt keine Datei unter scripts/db/unsplash-budget-production-1/.
-- Bricht ab, wenn der Assert schon besteht.

DO $unsplash_test_komposition$
DECLARE
  basis timestamptz := clock_timestamp();
  def text;
  provider text;
  rolling text;
  admin_provider text;
  definition text;
  migration text;
  wetter text;
  bg1 text;
  kosten text;
  produktion text[] := ARRAY[
    '9edecdaad322ca8beceabac8a7d09962167ad3c7beba655531583a8bc2fdf62e',
    'ac8612bde7fb4b418ee7df565e388fa52bf2b1db22cf2035393b5854151e5ddc',
    '2804ccfd293752a9c4a7cb3259e71940d02c5019e89ee987ffd7d37c1da7ac4a',
    '7bb12b91b5932e772c48e4aa87787e9f7b05badd405035ed78462e9517b3f6de',
    '667766f5455ff2460f4eb56f04c7a62c84ca9e05',
    '9cea63adc4f9bfbdc2bac0bb3a7a48da4dbf5aa83db971a3de47ff5c1d01f7ae',
    '7b9418dfeec3bb21d0c23f8689c8e19c2151a1a4d11901c727980373e30eab9e',
    'ef4dcbe4d5c17bcdc339ef159a8fe26f352dbc8057943bc035ed3b79340e2a24'
  ];
  pin text;
BEGIN
  IF current_setting('jetnity.unsplash_test_komposition', true) IS DISTINCT FROM 'nur-test' THEN
    RAISE EXCEPTION 'UNSPLASH_TEST_KOMPOSITION_VERBOTEN' USING ERRCODE = 'P7996';
  END IF;
  IF to_regclass('official_v3_guard_private.bg1_prod_ch_at_stage3_v8') IS NULL
    OR to_regprocedure('official_v3_guard_private.assert_catalog_v1()') IS NULL
    OR to_regprocedure('official_v3_at_production_private.renew_ch_v1()') IS NULL
  THEN
    RAISE EXCEPTION 'UNSPLASH_TEST_KOMPOSITION_OHNE_V8' USING ERRCODE = 'P7996';
  END IF;
  IF (SELECT count(*) FROM official_v3_at_production_private.ch_source_qualifications_v2) <> 3
    OR (SELECT count(*) FROM official_v3_at_production_private.ch_source_qualifications_v3) <> 3
    OR (SELECT count(*) FROM official_v3_at_production_private.ch_source_originals_v3) <> 3
  THEN
    RAISE EXCEPTION 'UNSPLASH_TEST_KOMPOSITION_OHNE_QUELLEN' USING ERRCODE = 'P7996';
  END IF;
  BEGIN
    PERFORM official_v3_guard_private.assert_catalog_v1();
    RAISE EXCEPTION 'UNSPLASH_TEST_KOMPOSITION_SCHON_GESUND' USING ERRCODE = 'P7996';
  EXCEPTION
    WHEN SQLSTATE 'P7905' THEN NULL;
  END;

  UPDATE official_v3_guard_private.status_baseline_v1 AS s
  SET proof_not_before = basis - interval '80 seconds',
    provider_digest = encode(sha256(convert_to(s.catalog::text, 'UTF8')), 'hex'),
    predecessor_catalog_digest = (
      SELECT encode(sha256(convert_to(b.catalog::text, 'UTF8')), 'hex')
      FROM official_v3_guard_private.baselines_v1 b WHERE b.component = 'all'
    ),
    predecessor_baselines_digest = (
      SELECT encode(sha256(convert_to(jsonb_agg(
        to_jsonb(b) || jsonb_build_object('installed_at', extract(epoch FROM b.installed_at))
        ORDER BY b.component COLLATE "C")::text, 'UTF8')), 'hex')
      FROM official_v3_guard_private.baselines_v1 b
    )
  WHERE s.singleton;

  UPDATE official_v3_guard_private.rolling_quota_baseline_v1 AS q
  SET proof_not_before = basis - interval '75 seconds',
    predecessor_provider_digest = (SELECT provider_digest FROM official_v3_guard_private.status_baseline_v1 WHERE singleton),
    predecessor_catalog_digest = (
      SELECT encode(sha256(convert_to(p.catalog::text, 'UTF8')), 'hex')
      FROM official_v3_guard_private.status_baseline_v1 p WHERE p.singleton
    ),
    predecessor_status_digest = (
      SELECT encode(sha256(convert_to((to_jsonb(p) || jsonb_build_object(
        'proof_not_before', extract(epoch FROM p.proof_not_before)))::text, 'UTF8')), 'hex')
      FROM official_v3_guard_private.status_baseline_v1 p WHERE p.singleton
    ),
    policy = (
      SELECT to_jsonb(p) || jsonb_build_object('installed_at', extract(epoch FROM p.installed_at))
      FROM official_v3_jobs_private.rolling_policy_v2 p
    )
  WHERE q.singleton;

  UPDATE official_v3_guard_private.admin_runtime_baseline_v1 AS a
  SET proof_not_before = basis - interval '70 seconds',
    predecessor_provider_digest = encode(sha256(convert_to(a.catalog::text, 'UTF8')), 'hex'),
    definition_digest = encode(sha256(convert_to((a.catalog::text || ':definition'), 'UTF8')), 'hex'),
    predecessor_catalog_digest = (
      SELECT encode(sha256(convert_to(q.catalog::text, 'UTF8')), 'hex')
      FROM official_v3_guard_private.rolling_quota_baseline_v1 q WHERE q.singleton
    ),
    predecessor_rolling_digest = (
      SELECT encode(sha256(convert_to((to_jsonb(q) || jsonb_build_object(
        'proof_not_before', extract(epoch FROM q.proof_not_before)))::text, 'UTF8')), 'hex')
      FROM official_v3_guard_private.rolling_quota_baseline_v1 q WHERE q.singleton
    )
  WHERE a.singleton;

  UPDATE official_v3_guard_private.saved_offers_baseline_v1 AS o
  SET proof_not_before = basis - interval '68 seconds',
    migration_blob = encode(sha256(convert_to(o.catalog::text, 'UTF8')), 'hex'),
    predecessor_catalog_digest = (
      SELECT encode(sha256(convert_to(a.catalog::text, 'UTF8')), 'hex')
      FROM official_v3_guard_private.admin_runtime_baseline_v1 a WHERE a.singleton
    ),
    predecessor_admin_digest = (
      SELECT encode(sha256(convert_to((to_jsonb(a) || jsonb_build_object(
        'proof_not_before', extract(epoch FROM a.proof_not_before)))::text, 'UTF8')), 'hex')
      FROM official_v3_guard_private.admin_runtime_baseline_v1 a WHERE a.singleton
    )
  WHERE o.singleton;

  UPDATE official_v3_guard_private.weather_quota_baseline_v1 AS w
  SET proof_not_before = basis - interval '66 seconds',
    candidate_sha256 = encode(sha256(convert_to(w.catalog::text, 'UTF8')), 'hex'),
    predecessor_sha256 = (
      SELECT encode(sha256(convert_to((to_jsonb(o) || jsonb_build_object(
        'proof_not_before', extract(epoch FROM o.proof_not_before)))::text, 'UTF8')), 'hex')
      FROM official_v3_guard_private.saved_offers_baseline_v1 o WHERE o.singleton
    )
  WHERE w.singleton;

  UPDATE official_v3_guard_private.at_source_monitor_baseline_v1 AS m
  SET proof_not_before = basis - interval '64 seconds',
    required_generation = 1,
    predecessor_catalog_digest = (
      SELECT encode(sha256(convert_to(w.catalog::text, 'UTF8')), 'hex')
      FROM official_v3_guard_private.weather_quota_baseline_v1 w WHERE w.singleton
    ),
    predecessor_weather_digest = (
      SELECT encode(sha256(convert_to((to_jsonb(w) || jsonb_build_object(
        'proof_not_before', extract(epoch FROM w.proof_not_before)))::text, 'UTF8')), 'hex')
      FROM official_v3_guard_private.weather_quota_baseline_v1 w WHERE w.singleton
    )
  WHERE m.singleton;

  UPDATE official_v3_guard_private.at_batch_switch_baseline_v2 AS s
  SET proof_not_before = basis - interval '60 seconds',
    required_generation = 2,
    predecessor_catalog_digest = (
      SELECT encode(sha256(convert_to(m.catalog::text, 'UTF8')), 'hex')
      FROM official_v3_guard_private.at_source_monitor_baseline_v1 m WHERE m.singleton
    ),
    predecessor_baseline_digest = (
      SELECT encode(sha256(convert_to((to_jsonb(m) || jsonb_build_object(
        'proof_not_before', extract(epoch FROM m.proof_not_before)))::text, 'UTF8')), 'hex')
      FROM official_v3_guard_private.at_source_monitor_baseline_v1 m WHERE m.singleton
    )
  WHERE s.singleton;

  UPDATE official_v3_guard_private.bg1_transient_baseline_v3 AS t
  SET proof_not_before = basis - interval '50 seconds',
    required_generation = 3,
    predecessor_catalog_digest = (
      SELECT encode(sha256(convert_to(s.catalog::text, 'UTF8')), 'hex')
      FROM official_v3_guard_private.at_batch_switch_baseline_v2 s WHERE s.singleton
    ),
    predecessor_baseline_digest = (
      SELECT encode(sha256(convert_to((to_jsonb(s) || jsonb_build_object(
        'proof_not_before', extract(epoch FROM s.proof_not_before)))::text, 'UTF8')), 'hex')
      FROM official_v3_guard_private.at_batch_switch_baseline_v2 s WHERE s.singleton
    )
  WHERE t.singleton;

  UPDATE official_v3_guard_private.query_cost_baseline_v1 AS o
  SET proof_not_before = basis - interval '45 seconds',
    algorithm = 'jsonb_unique_narrow_dependency_distinct_v1',
    predecessor_catalog_digest = (
      SELECT encode(sha256(convert_to(t.catalog::text, 'UTF8')), 'hex')
      FROM official_v3_guard_private.bg1_transient_baseline_v3 t WHERE t.singleton
    ),
    predecessor_baseline_digest = (
      SELECT encode(sha256(convert_to((to_jsonb(t) || jsonb_build_object(
        'proof_not_before', extract(epoch FROM t.proof_not_before)))::text, 'UTF8')), 'hex')
      FROM official_v3_guard_private.bg1_transient_baseline_v3 t WHERE t.singleton
    )
  WHERE o.singleton;

  UPDATE official_v3_guard_private.bg1_production_http_allocator_v4 AS a
  SET proof_not_before = basis - interval '40 seconds',
    required_generation = 4,
    transport_metadata = a.catalog->'transport:production_http_id_allocator_v4',
    transport_metadata_digest = encode(sha256(convert_to((a.catalog->'transport:production_http_id_allocator_v4')::text, 'UTF8')), 'hex'),
    publisher_function_digest = encode(sha256(convert_to(pg_get_functiondef(
      'official_v3_at_production_private.renew_ch_v1()'::regprocedure), 'UTF8')), 'hex'),
    predecessor_catalog_digest = (
      SELECT encode(sha256(convert_to(o.catalog::text, 'UTF8')), 'hex')
      FROM official_v3_guard_private.query_cost_baseline_v1 o WHERE o.singleton
    ),
    predecessor_baseline_digest = (
      SELECT encode(sha256(convert_to(to_jsonb(o)::text, 'UTF8')), 'hex')
      FROM official_v3_guard_private.query_cost_baseline_v1 o WHERE o.singleton
    )
  WHERE a.singleton;

  UPDATE official_v3_guard_private.bg1_prod_ch_at_qualified_v5 AS q
  SET proof_not_before = basis - interval '30 seconds',
    required_generation = 5,
    predecessor_catalog_digest = (
      SELECT encode(sha256(convert_to(a.catalog::text, 'UTF8')), 'hex')
      FROM official_v3_guard_private.bg1_production_http_allocator_v4 a WHERE a.singleton
    ),
    predecessor_baseline_digest = (
      SELECT encode(sha256(convert_to((to_jsonb(a) || jsonb_build_object(
        'proof_not_before', extract(epoch FROM a.proof_not_before)))::text, 'UTF8')), 'hex')
      FROM official_v3_guard_private.bg1_production_http_allocator_v4 a WHERE a.singleton
    ),
    qualified_source_digest = (
      SELECT encode(sha256(convert_to(string_agg(source_id || ':' || accepted_sha || ':' || accepted_bytes::text || ':' ||
        expected_watch_state, '|' ORDER BY source_id COLLATE "C"), 'UTF8')), 'hex')
      FROM official_v3_at_production_private.ch_source_qualifications_v2
    )
  WHERE q.singleton;

  UPDATE official_v3_guard_private.bg1_prod_ch_at_source_v6 AS v
  SET proof_not_before = basis - interval '20 seconds',
    required_generation = 6,
    predecessor_catalog_digest = (
      SELECT encode(sha256(convert_to(q.catalog::text, 'UTF8')), 'hex')
      FROM official_v3_guard_private.bg1_prod_ch_at_qualified_v5 q WHERE q.singleton
    ),
    predecessor_baseline_digest = (
      SELECT encode(sha256(convert_to((to_jsonb(q) || jsonb_build_object(
        'proof_not_before', extract(epoch FROM q.proof_not_before)))::text, 'UTF8')), 'hex')
      FROM official_v3_guard_private.bg1_prod_ch_at_qualified_v5 q WHERE q.singleton
    ),
    source_digest = (
      SELECT encode(sha256(convert_to(string_agg(source_id || ':' || original_sha || ':' ||
        original_bytes::text, '|' ORDER BY source_id COLLATE "C"), 'UTF8')), 'hex')
      FROM official_v3_at_production_private.ch_source_qualifications_v3
    )
  WHERE v.singleton;

  SELECT s.provider_digest, r.predecessor_provider_digest, a.predecessor_provider_digest, a.definition_digest,
    o.migration_blob, w.candidate_sha256,
    encode(sha256(convert_to(t.catalog::text, 'UTF8')), 'hex'),
    encode(sha256(convert_to(k.catalog::text, 'UTF8')), 'hex')
  INTO STRICT provider, rolling, admin_provider, definition, migration, wetter, bg1, kosten
  FROM official_v3_guard_private.status_baseline_v1 s
  CROSS JOIN official_v3_guard_private.rolling_quota_baseline_v1 r
  CROSS JOIN official_v3_guard_private.admin_runtime_baseline_v1 a
  CROSS JOIN official_v3_guard_private.saved_offers_baseline_v1 o
  CROSS JOIN official_v3_guard_private.weather_quota_baseline_v1 w
  CROSS JOIN official_v3_guard_private.bg1_transient_baseline_v3 t
  CROSS JOIN official_v3_guard_private.query_cost_baseline_v1 k
  WHERE s.singleton AND r.singleton AND a.singleton AND o.singleton AND w.singleton AND t.singleton AND k.singleton;

  IF provider IS NULL OR rolling IS NULL OR admin_provider IS NULL OR definition IS NULL
    OR migration IS NULL OR wetter IS NULL OR bg1 IS NULL OR kosten IS NULL
    OR provider !~ '^[a-f0-9]{64}$' OR rolling !~ '^[a-f0-9]{64}$' OR admin_provider !~ '^[a-f0-9]{64}$'
    OR definition !~ '^[a-f0-9]{64}$' OR migration !~ '^[a-f0-9]{64}$' OR wetter !~ '^[a-f0-9]{64}$'
    OR bg1 !~ '^[a-f0-9]{64}$' OR kosten !~ '^[a-f0-9]{64}$'
  THEN
    RAISE EXCEPTION 'UNSPLASH_TEST_KOMPOSITION_OHNE_WERT' USING ERRCODE = 'P7996';
  END IF;
  IF provider = ANY (produktion) OR rolling = ANY (produktion) OR admin_provider = ANY (produktion)
    OR definition = ANY (produktion) OR migration = ANY (produktion) OR wetter = ANY (produktion)
    OR bg1 = ANY (produktion) OR kosten = ANY (produktion)
  THEN
    RAISE EXCEPTION 'UNSPLASH_TEST_KOMPOSITION_PRODUCTION_PIN' USING ERRCODE = 'P7996';
  END IF;

  SELECT pg_get_functiondef('official_v3_guard_private.assert_catalog_v1()'::regprocedure) INTO STRICT def;
  FOREACH pin IN ARRAY produktion LOOP
    IF position(pin IN def) = 0 THEN
      RAISE EXCEPTION 'UNSPLASH_TEST_KOMPOSITION_PIN_FEHLT %', pin USING ERRCODE = 'P7996';
    END IF;
  END LOOP;
  def := replace(def, produktion[1], provider);
  def := replace(def, produktion[2], rolling);
  def := replace(def, produktion[3], admin_provider);
  def := replace(def, produktion[4], definition);
  def := replace(def, produktion[5], migration);
  def := replace(def, produktion[6], wetter);
  def := replace(def, produktion[7], bg1);
  def := replace(def, produktion[8], kosten);
  FOREACH pin IN ARRAY produktion LOOP
    IF position(pin IN def) > 0 THEN
      RAISE EXCEPTION 'UNSPLASH_TEST_KOMPOSITION_PIN_BLEIBT %', pin USING ERRCODE = 'P7996';
    END IF;
  END LOOP;
  EXECUTE def;

  ALTER TABLE official_v3_guard_private.bg1_prod_ch_at_stage3_v8 DISABLE TRIGGER immutable_rows;
  ALTER TABLE official_v3_guard_private.bg1_prod_ch_at_stage3_v8 DISABLE TRIGGER immutable_truncate;
  DELETE FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8;
  ALTER TABLE official_v3_guard_private.bg1_prod_ch_at_stage3_v8 ENABLE TRIGGER immutable_rows;
  ALTER TABLE official_v3_guard_private.bg1_prod_ch_at_stage3_v8 ENABLE TRIGGER immutable_truncate;
  INSERT INTO official_v3_guard_private.bg1_prod_ch_at_stage3_v8(
    singleton, predecessor_catalog_digest, predecessor_baseline_digest,
    source_digest, required_generation, proof_not_before, catalog)
  SELECT true,
    encode(sha256(convert_to(v6.catalog::text, 'UTF8')), 'hex'),
    encode(sha256(convert_to((to_jsonb(v6) || jsonb_build_object(
      'proof_not_before', extract(epoch FROM v6.proof_not_before)))::text, 'UTF8')), 'hex'),
    v6.source_digest, s.generation + 1, clock_timestamp(), official_v3_guard_private.catalog_status_v1()
  FROM official_v3_guard_private.bg1_prod_ch_at_source_v6 v6
  CROSS JOIN official_v3_guard_private.state_v1 s
  WHERE v6.singleton AND s.singleton;

  BEGIN
    UPDATE official_v3_guard_private.bg1_prod_ch_at_stage3_v8 SET catalog = catalog WHERE singleton;
    RAISE EXCEPTION 'UNSPLASH_TEST_KOMPOSITION_TRIGGER_OFFEN' USING ERRCODE = 'P7996';
  EXCEPTION
    WHEN SQLSTATE 'P7999' THEN NULL;
  END;

  PERFORM official_v3_guard_private.assert_catalog_v1();
END
$unsplash_test_komposition$;
