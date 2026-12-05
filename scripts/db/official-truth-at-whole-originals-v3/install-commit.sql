-- UNEXECUTED CREATE-only candidate. This file ends with COMMIT. A separate Product-Owner go is required.
-- It does not ALTER whole_originals_v2, the dispatcher, existing RLS, roles, Auth or BG1.
-- New tables are private: ENABLE + FORCE RLS, no policy, no grant to PUBLIC, anon,
-- authenticated or service_role. Functions are SECURITY INVOKER. No SECURITY DEFINER.
-- A later Product-Owner go uses install-commit.sql. Do not run either file on a hosted database
-- until that go exists.
BEGIN;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '15s';

CREATE TABLE official_v3_at_private.contract_constants_v3 (
  constant_id integer PRIMARY KEY CHECK (constant_id = 1),
  evidence_count integer NOT NULL CHECK (evidence_count = 10),
  total_bytes bigint NOT NULL CHECK (total_bytes = 7756026),
  manifest_sha256 text NOT NULL CHECK (manifest_sha256 = '4564a9b4b8b40f4970b4bd410894831f80170102f9ad7ea31e08d82e12d965cc'),
  sgk_bytes integer NOT NULL CHECK (sgk_bytes = 5801920)
);
ALTER TABLE official_v3_at_private.contract_constants_v3 ENABLE ROW LEVEL SECURITY;
ALTER TABLE official_v3_at_private.contract_constants_v3 FORCE ROW LEVEL SECURITY;
REVOKE ALL ON official_v3_at_private.contract_constants_v3 FROM PUBLIC, anon, authenticated, service_role;
INSERT INTO official_v3_at_private.contract_constants_v3(constant_id, evidence_count, total_bytes, manifest_sha256, sgk_bytes)
VALUES (1, 10, 7756026, '4564a9b4b8b40f4970b4bd410894831f80170102f9ad7ea31e08d82e12d965cc', 5801920);

CREATE TABLE official_v3_at_private.original_pins_v3 (
  evidence_id text PRIMARY KEY CHECK (evidence_id IN ('K4-01','K4-02','K4-03','K4-04','K4-06','K5-01','K5-02','K5-03','K6-01','K6-02')),
  official_url text NOT NULL,
  source_retrieved_at timestamptz NOT NULL,
  editorial_edition text,
  content_type text NOT NULL,
  body_bytes integer NOT NULL CHECK (body_bytes > 0 AND (evidence_id <> 'K6-02' OR body_bytes = 5801920)),
  body_digest text NOT NULL CHECK (body_digest ~ '^[0-9a-f]{64}$'),
  provenance text NOT NULL,
  slot_dependency text NOT NULL CHECK (slot_dependency IN ('K4','K5','K6')),
  CONSTRAINT original_pins_v3_provenance CHECK (provenance IN ('work_archive_only', 'dispatcher_observation_identical_body_plus_work_fetch'))
);
ALTER TABLE official_v3_at_private.original_pins_v3 ENABLE ROW LEVEL SECURITY;
ALTER TABLE official_v3_at_private.original_pins_v3 FORCE ROW LEVEL SECURITY;
REVOKE ALL ON official_v3_at_private.original_pins_v3 FROM PUBLIC, anon, authenticated, service_role;
INSERT INTO official_v3_at_private.original_pins_v3(
  evidence_id, official_url, source_retrieved_at, editorial_edition, content_type, body_bytes, body_digest, provenance, slot_dependency)
VALUES
  ('K4-01', 'https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10010265&Paragraf=25&FassungVom=2026-11-28', '2026-11-28 22:51:43+00', '2026-11-28', 'text/html; charset=utf-8', 34105, '1f17baee7aea7bb6b17325c3daba69fd80448f1c42a8888085115dea2b9d2330', 'work_archive_only', 'K4'),
  ('K4-02', 'https://www.ris.bka.gv.at/Dokumente/Bundesnormen/NOR40251243/NOR40251243.html', '2026-11-28 22:51:44+00', '2023-06-30', 'text/html; charset=utf-8', 47183, '11184e0881997d3666dba1127c8daf319451cf6122cdfe7f4a52654960f406ae', 'work_archive_only', 'K4'),
  ('K4-03', 'https://www.sozialministerium.gv.at/Themen/Gesundheit/Reiseinformationen/Reisen-nach-%C3%96sterreich.html', '2026-11-28 22:51:45+00', '2024-07-19', 'text/html;charset=UTF-8', 340857, '2805c5f9cd76b1515514e2927de0b010d952cc0f763c724c3b43737e359fefcd', 'dispatcher_observation_identical_body_plus_work_fetch', 'K4'),
  ('K4-04', 'https://www.gesundheit.gv.at/leben/gesundheitsvorsorge/auf-reisen/impfschutz-auf-reisen.html', '2026-11-28 22:51:46+00', '2023-11-08', 'text/html;charset=UTF-8', 73207, '4e1ad093026eb66c8082a201e44c182341abde73519221df451f91b1bc77b58f', 'work_archive_only', 'K4'),
  ('K4-06', 'https://www.sozialministerium.gv.at/Services/Aktuelles/archiv-2026/ebola-information.html', '2026-11-28 22:53:08+00', NULL, 'text/html;charset=UTF-8', 335916, '9a2fcb699857cbe5af73d35c399c6054a1f27de3f2f8029bb87b6919baf73e7c', 'work_archive_only', 'K4'),
  ('K5-01', 'https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&FassungVom=2026-11-28&Gesetzesnummer=10005799', '2026-11-28 22:51:46+00', '2026-11-28', 'text/html; charset=utf-8', 282028, 'fb4f491945ff4ea3d0bc8665a853f4edc6857b48133b20e0958d2ba0b82ec855', 'work_archive_only', 'K5'),
  ('K5-02', 'https://www.oesterreich.gv.at/de/themen/persoenliche_dokumente_und_bestaetigungen/an__abmeldung_des_wohnsitzes/Seite.1180200', '2026-11-28 22:51:47+00', '2026-01-13', 'text/html; charset=utf-8', 366035, '8cafcdc946d8402093743e21d86dc5ce3dd4b55feaefe7d10c4646d0b217bee6', 'work_archive_only', 'K5'),
  ('K5-03', 'https://www.oesterreich.gv.at/de/themen/reisen_und_freizeit/reisen-und-ferien/7/Seite.2960407', '2026-11-28 22:51:47+00', '2026-01-15', 'text/html; charset=utf-8', 196844, '253d47ae0123ad0967aa2c61474f238056631c9c59489fb5e91e304720e0282e', 'work_archive_only', 'K5'),
  ('K6-01', 'https://www.oesterreich.gv.at/de/themen/eu_und_international/reisen-in-der-eu-/Seite.2397001', '2026-11-28 22:51:48+00', '2025-04-02', 'text/html; charset=utf-8', 277931, '18c3e07518d07886d947bd42d3929449ce618f72be2c4d8630514d0a4674dd4b', 'work_archive_only', 'K6'),
  ('K6-02', 'https://eur-lex.europa.eu/eli/reg/2016/399', '2026-11-28 22:51:50+00', '2025-10-12', 'text/html; charset=UTF-8', 5801920, 'f55a096ce8bbe3b02a6eab67a382bbeee1d6f35038a2a4dd534d4aeba40fcfa2', 'work_archive_only', 'K6');

CREATE TABLE official_v3_at_private.original_batches_v3 (
  batch_id text PRIMARY KEY CHECK (char_length(batch_id) BETWEEN 8 AND 80),
  opened_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE official_v3_at_private.original_batches_v3 ENABLE ROW LEVEL SECURITY;
ALTER TABLE official_v3_at_private.original_batches_v3 FORCE ROW LEVEL SECURITY;
REVOKE ALL ON official_v3_at_private.original_batches_v3 FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE official_v3_at_private.whole_originals_v3 (
  evidence_id text PRIMARY KEY REFERENCES official_v3_at_private.original_pins_v3(evidence_id),
  official_url text NOT NULL,
  source_retrieved_at timestamptz NOT NULL,
  editorial_edition text,
  http_status integer NOT NULL CHECK (http_status = 200),
  content_type text NOT NULL,
  original_body bytea NOT NULL,
  body_bytes integer GENERATED ALWAYS AS (octet_length(original_body)) STORED,
  body_digest text GENERATED ALWAYS AS (encode(pg_catalog.sha256(original_body), 'hex')) STORED,
  disposition text NOT NULL DEFAULT 'RESEARCH_ONLY' CHECK (disposition = 'RESEARCH_ONLY'),
  importable boolean NOT NULL DEFAULT false CHECK (importable = false),
  accepted_fact_count integer NOT NULL DEFAULT 0 CHECK (accepted_fact_count = 0),
  batch_id text NOT NULL REFERENCES official_v3_at_private.original_batches_v3(batch_id),
  provenance text NOT NULL
);
ALTER TABLE official_v3_at_private.whole_originals_v3 ENABLE ROW LEVEL SECURITY;
ALTER TABLE official_v3_at_private.whole_originals_v3 FORCE ROW LEVEL SECURITY;
REVOKE ALL ON official_v3_at_private.whole_originals_v3 FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE official_v3_at_private.original_batch_seals_v3 (
  batch_id text PRIMARY KEY REFERENCES official_v3_at_private.original_batches_v3(batch_id),
  sealed_at timestamptz NOT NULL,
  body_count integer NOT NULL CHECK (body_count = 10),
  total_bytes bigint NOT NULL CHECK (total_bytes = 7756026),
  manifest_sha256 text NOT NULL
);
ALTER TABLE official_v3_at_private.original_batch_seals_v3 ENABLE ROW LEVEL SECURITY;
ALTER TABLE official_v3_at_private.original_batch_seals_v3 FORCE ROW LEVEL SECURITY;
REVOKE ALL ON official_v3_at_private.original_batch_seals_v3 FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE official_v3_at_private.original_revocations_v3 (
  revocation_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  batch_id text NOT NULL REFERENCES official_v3_at_private.original_batch_seals_v3(batch_id),
  evidence_id text NOT NULL REFERENCES official_v3_at_private.whole_originals_v3(evidence_id),
  revoked_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 8 AND 400),
  UNIQUE (batch_id, evidence_id)
);
ALTER TABLE official_v3_at_private.original_revocations_v3 ENABLE ROW LEVEL SECURITY;
ALTER TABLE official_v3_at_private.original_revocations_v3 FORCE ROW LEVEL SECURITY;
REVOKE ALL ON official_v3_at_private.original_revocations_v3 FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION official_v3_at_private.refuse_original_mutation_v3() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog AS $immut$
BEGIN
  RAISE EXCEPTION 'AT v3 originals are append-only' USING ERRCODE = '55000';
END
$immut$;
REVOKE ALL ON FUNCTION official_v3_at_private.refuse_original_mutation_v3() FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER contract_constants_v3_immutable BEFORE UPDATE OR DELETE
  ON official_v3_at_private.contract_constants_v3 FOR EACH ROW
  EXECUTE FUNCTION official_v3_at_private.refuse_original_mutation_v3();
CREATE TRIGGER original_pins_v3_immutable BEFORE UPDATE OR DELETE
  ON official_v3_at_private.original_pins_v3 FOR EACH ROW
  EXECUTE FUNCTION official_v3_at_private.refuse_original_mutation_v3();
CREATE TRIGGER original_batches_v3_immutable BEFORE UPDATE OR DELETE
  ON official_v3_at_private.original_batches_v3 FOR EACH ROW
  EXECUTE FUNCTION official_v3_at_private.refuse_original_mutation_v3();
CREATE TRIGGER whole_originals_v3_immutable BEFORE UPDATE OR DELETE
  ON official_v3_at_private.whole_originals_v3 FOR EACH ROW
  EXECUTE FUNCTION official_v3_at_private.refuse_original_mutation_v3();
CREATE TRIGGER original_batch_seals_v3_immutable BEFORE UPDATE OR DELETE
  ON official_v3_at_private.original_batch_seals_v3 FOR EACH ROW
  EXECUTE FUNCTION official_v3_at_private.refuse_original_mutation_v3();
CREATE TRIGGER original_revocations_v3_immutable BEFORE UPDATE OR DELETE
  ON official_v3_at_private.original_revocations_v3 FOR EACH ROW
  EXECUTE FUNCTION official_v3_at_private.refuse_original_mutation_v3();

CREATE FUNCTION official_v3_at_private.manifest_seal_value_v3() RETURNS text
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog AS $sealvalue$
  SELECT manifest_sha256 FROM official_v3_at_private.contract_constants_v3;
$sealvalue$;
REVOKE ALL ON FUNCTION official_v3_at_private.manifest_seal_value_v3() FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION official_v3_at_private.manifest_accepted_v3() RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog AS $manifest$
  SELECT EXISTS (
    SELECT 1 FROM official_v3_at_private.contract_constants_v3 c
    WHERE c.total_bytes = 7756026 AND c.evidence_count = 10 AND c.sgk_bytes = 5801920
      AND c.manifest_sha256 = '4564a9b4b8b40f4970b4bd410894831f80170102f9ad7ea31e08d82e12d965cc'
  ) AND NOT EXISTS (
    SELECT 1 FROM official_v3_at_private.original_pins_v3 WHERE provenance = 'synthetic_test_fixture'
  );
$manifest$;
REVOKE ALL ON FUNCTION official_v3_at_private.manifest_accepted_v3() FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION official_v3_at_private.refuse_unpinned_body_v3() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog AS $pin$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM official_v3_at_private.original_pins_v3 p
    WHERE p.evidence_id = NEW.evidence_id
      AND p.official_url = NEW.official_url
      AND p.source_retrieved_at = NEW.source_retrieved_at
      AND p.editorial_edition IS NOT DISTINCT FROM NEW.editorial_edition
      AND p.content_type = NEW.content_type
      AND p.body_bytes = octet_length(NEW.original_body)
      AND p.body_digest = encode(pg_catalog.sha256(NEW.original_body), 'hex')
      AND p.provenance = NEW.provenance
  ) THEN
    RAISE EXCEPTION 'BODY_PIN_MISMATCH_STOP' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END
$pin$;
REVOKE ALL ON FUNCTION official_v3_at_private.refuse_unpinned_body_v3() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER whole_originals_v3_pin BEFORE INSERT
  ON official_v3_at_private.whole_originals_v3 FOR EACH ROW
  EXECUTE FUNCTION official_v3_at_private.refuse_unpinned_body_v3();

CREATE FUNCTION official_v3_at_private.refuse_direct_seal_v3() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog AS $sealguard$
BEGIN
  IF pg_trigger_depth() < 2 THEN
    RAISE EXCEPTION 'SEAL_DIRECT_INSERT_REFUSED' USING ERRCODE = '42501';
  END IF;
  NEW.sealed_at := clock_timestamp();
  RETURN NEW;
END
$sealguard$;
REVOKE ALL ON FUNCTION official_v3_at_private.refuse_direct_seal_v3() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER original_batch_seals_v3_direct BEFORE INSERT
  ON official_v3_at_private.original_batch_seals_v3 FOR EACH ROW
  EXECUTE FUNCTION official_v3_at_private.refuse_direct_seal_v3();

CREATE FUNCTION official_v3_at_private.seal_batch_v3() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog AS $seal$
DECLARE
  target text;
  n integer;
  total bigint;
BEGIN
  target := NEW.batch_id;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('official-truth-at-whole-originals-v3-seal', 0));
  IF EXISTS (SELECT 1 FROM official_v3_at_private.original_batch_seals_v3 WHERE batch_id = target) THEN
    RETURN NULL;
  END IF;
  SELECT count(*), coalesce(sum(body_bytes), 0) INTO n, total
  FROM official_v3_at_private.whole_originals_v3 WHERE batch_id = target;
  IF n <> 10 OR total <> 7756026 THEN
    RAISE EXCEPTION 'BATCH_INCOMPLETE_STOP' USING ERRCODE = '23514';
  END IF;
  IF EXISTS (
    SELECT 1 FROM official_v3_at_private.original_pins_v3 p
    LEFT JOIN official_v3_at_private.whole_originals_v3 w
      ON w.evidence_id = p.evidence_id AND w.batch_id = target
    WHERE w.evidence_id IS NULL
       OR w.body_bytes IS DISTINCT FROM p.body_bytes
       OR w.body_digest IS DISTINCT FROM p.body_digest
       OR w.official_url IS DISTINCT FROM p.official_url
       OR w.source_retrieved_at IS DISTINCT FROM p.source_retrieved_at
       OR w.content_type IS DISTINCT FROM p.content_type
       OR w.provenance IS DISTINCT FROM p.provenance
       OR w.editorial_edition IS DISTINCT FROM p.editorial_edition
       OR encode(pg_catalog.sha256(w.original_body), 'hex') IS DISTINCT FROM p.body_digest
  ) OR (SELECT count(*) FROM official_v3_at_private.original_pins_v3) <> 10 THEN
    RAISE EXCEPTION 'BATCH_PIN_MISMATCH_STOP' USING ERRCODE = '23514';
  END IF;
  IF NOT official_v3_at_private.manifest_accepted_v3() THEN
    RAISE EXCEPTION 'MANIFEST_PIN_MISMATCH' USING ERRCODE = '23514';
  END IF;
  INSERT INTO official_v3_at_private.original_batch_seals_v3(batch_id, sealed_at, body_count, total_bytes, manifest_sha256)
  VALUES (target, clock_timestamp(), 10, 7756026, official_v3_at_private.manifest_seal_value_v3());
  RETURN NULL;
END
$seal$;
REVOKE ALL ON FUNCTION official_v3_at_private.seal_batch_v3() FROM PUBLIC, anon, authenticated, service_role;
CREATE CONSTRAINT TRIGGER whole_originals_v3_seal
  AFTER INSERT ON official_v3_at_private.whole_originals_v3
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
  EXECUTE FUNCTION official_v3_at_private.seal_batch_v3();
CREATE CONSTRAINT TRIGGER original_batches_v3_seal
  AFTER INSERT ON official_v3_at_private.original_batches_v3
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
  EXECUTE FUNCTION official_v3_at_private.seal_batch_v3();

CREATE FUNCTION official_v3_at_private.refuse_unscoped_revocation_v3() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog AS $rev$
BEGIN
  IF current_user <> 'postgres' OR session_user <> 'postgres' THEN
    RAISE EXCEPTION 'REVOCATION_ROLE_REFUSED' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM official_v3_at_private.whole_originals_v3 w
    JOIN official_v3_at_private.original_batch_seals_v3 s ON s.batch_id = w.batch_id
    WHERE w.batch_id = NEW.batch_id AND w.evidence_id = NEW.evidence_id
  ) THEN
    RAISE EXCEPTION 'REVOCATION_BATCH_UNKNOWN' USING ERRCODE = '23503';
  END IF;
  NEW.revoked_at := clock_timestamp();
  RETURN NEW;
END
$rev$;
REVOKE ALL ON FUNCTION official_v3_at_private.refuse_unscoped_revocation_v3() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER original_revocations_v3_scope BEFORE INSERT
  ON official_v3_at_private.original_revocations_v3 FOR EACH ROW
  EXECUTE FUNCTION official_v3_at_private.refuse_unscoped_revocation_v3();

CREATE FUNCTION official_v3_at_private.intake_batch_v3(
  p_batch_id text,
  p_k4_01 bytea, p_k4_02 bytea, p_k4_03 bytea, p_k4_04 bytea, p_k4_06 bytea,
  p_k5_01 bytea, p_k5_02 bytea, p_k5_03 bytea, p_k6_01 bytea, p_k6_02 bytea
) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog
SET lock_timeout = '2s' SET statement_timeout = '15s' AS $intake$
DECLARE inserted integer;
BEGIN
  IF current_user <> 'postgres' OR session_user <> 'postgres' THEN
    RAISE EXCEPTION 'INTAKE_ROLE_REFUSED' USING ERRCODE = '42501';
  END IF;
  IF p_batch_id IS NULL OR char_length(p_batch_id) < 8 OR char_length(p_batch_id) > 80 THEN
    RAISE EXCEPTION 'INTAKE_BATCH_ID_REFUSED' USING ERRCODE = '23514';
  END IF;
  IF p_k4_01 IS NULL OR p_k4_02 IS NULL OR p_k4_03 IS NULL OR p_k4_04 IS NULL OR p_k4_06 IS NULL
     OR p_k5_01 IS NULL OR p_k5_02 IS NULL OR p_k5_03 IS NULL OR p_k6_01 IS NULL OR p_k6_02 IS NULL THEN
    RAISE EXCEPTION 'INTAKE_BODY_MISSING' USING ERRCODE = '23502';
  END IF;
  IF NOT pg_catalog.pg_try_advisory_xact_lock(pg_catalog.hashtextextended('official-truth-at-whole-originals-v3', 0)) THEN
    RAISE EXCEPTION 'INTAKE_LOCK_NOT_ACQUIRED' USING ERRCODE = '55P03';
  END IF;
  IF EXISTS (SELECT 1 FROM official_v3_at_private.original_batches_v3 WHERE batch_id = p_batch_id)
     OR EXISTS (SELECT 1 FROM official_v3_at_private.whole_originals_v3) THEN
    RAISE EXCEPTION 'INTAKE_CONFLICT_STOP' USING ERRCODE = '23505';
  END IF;
  INSERT INTO official_v3_at_private.original_batches_v3(batch_id) VALUES (p_batch_id);
  INSERT INTO official_v3_at_private.whole_originals_v3(
    evidence_id, official_url, source_retrieved_at, editorial_edition, http_status, content_type, original_body, batch_id, provenance)
  SELECT p.evidence_id, p.official_url, p.source_retrieved_at, p.editorial_edition, 200, p.content_type, b.body, p_batch_id, p.provenance
  FROM official_v3_at_private.original_pins_v3 p
  JOIN (VALUES
    ('K4-01'::text, p_k4_01), ('K4-02', p_k4_02), ('K4-03', p_k4_03), ('K4-04', p_k4_04), ('K4-06', p_k4_06),
    ('K5-01', p_k5_01), ('K5-02', p_k5_02), ('K5-03', p_k5_03), ('K6-01', p_k6_01), ('K6-02', p_k6_02)
  ) AS b(evidence_id, body) ON b.evidence_id = p.evidence_id;
  GET DIAGNOSTICS inserted = ROW_COUNT;
  IF inserted <> 10 THEN
    RAISE EXCEPTION 'INTAKE_PIN_SET_REFUSED' USING ERRCODE = '23514';
  END IF;
END
$intake$;
REVOKE ALL ON FUNCTION official_v3_at_private.intake_batch_v3(text, bytea, bytea, bytea, bytea, bytea, bytea, bytea, bytea, bytea, bytea) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION official_v3_at_private.revoke_sealed_evidence_v3(p_batch_id text, p_evidence_id text, p_reason text)
RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog AS $dorevoke$
BEGIN
  INSERT INTO official_v3_at_private.original_revocations_v3(batch_id, evidence_id, reason)
  VALUES (p_batch_id, p_evidence_id, p_reason);
END
$dorevoke$;
REVOKE ALL ON FUNCTION official_v3_at_private.revoke_sealed_evidence_v3(text, text, text) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION official_v3_at_private.assert_sealed_batch_v3(p_batch_id text)
RETURNS void
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = pg_catalog AS $probe$
BEGIN
  IF p_batch_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM official_v3_at_private.original_batch_seals_v3
    WHERE batch_id = p_batch_id AND body_count = 10 AND total_bytes = 7756026
  ) THEN
    RAISE EXCEPTION 'PROBE_SEAL_ABSENT' USING ERRCODE = '23514';
  END IF;
  IF (SELECT count(*) FROM official_v3_at_private.whole_originals_v3 WHERE batch_id = p_batch_id) <> 10
     OR (SELECT coalesce(sum(body_bytes), 0) FROM official_v3_at_private.whole_originals_v3 WHERE batch_id = p_batch_id) <> 7756026 THEN
    RAISE EXCEPTION 'PROBE_BYTES_STOP' USING ERRCODE = '23514';
  END IF;
  IF EXISTS (
    SELECT 1 FROM official_v3_at_private.whole_originals_v3 w
    JOIN official_v3_at_private.original_pins_v3 p ON p.evidence_id = w.evidence_id
    WHERE w.batch_id = p_batch_id
      AND (encode(pg_catalog.sha256(w.original_body), 'hex') IS DISTINCT FROM p.body_digest
        OR w.body_bytes IS DISTINCT FROM p.body_bytes
        OR w.provenance IS DISTINCT FROM p.provenance
        OR w.official_url IS DISTINCT FROM p.official_url)
  ) OR NOT official_v3_at_private.manifest_accepted_v3() THEN
    RAISE EXCEPTION 'PROBE_DIGEST_STOP' USING ERRCODE = '23514';
  END IF;
  IF to_regclass('official_v3_at_private.whole_originals_v2') IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'at_whole_source_v2_complete') THEN
    RAISE EXCEPTION 'PROBE_LEGACY_CONSTRAINT_CHANGED' USING ERRCODE = '23514';
  END IF;
  IF has_table_privilege('anon', 'official_v3_at_private.whole_originals_v3', 'SELECT')
     OR has_table_privilege('authenticated', 'official_v3_at_private.whole_originals_v3', 'SELECT')
     OR has_table_privilege('service_role', 'official_v3_at_private.whole_originals_v3', 'SELECT')
     OR has_table_privilege('anon', 'official_v3_at_private.whole_originals_v3', 'INSERT') THEN
    RAISE EXCEPTION 'PROBE_ACL_STOP' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'official_v3_at_private' AND c.relname = 'whole_originals_v3'
      AND c.relrowsecurity AND c.relforcerowsecurity AND pg_get_userbyid(c.relowner) = 'postgres'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'official_v3_at_private' AND c.relname = 'whole_originals_v2'
      AND c.relrowsecurity AND c.relforcerowsecurity AND pg_get_userbyid(c.relowner) = 'postgres'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_trigger t
    JOIN pg_class rel ON rel.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = rel.relnamespace
    WHERE t.tgname = 'whole_originals_v3_immutable' AND t.tgenabled = 'O'
      AND n.nspname = 'official_v3_at_private' AND rel.relname = 'whole_originals_v3'
  ) OR encode(pg_catalog.sha256(convert_to(coalesce((
       SELECT pg_get_constraintdef(c.oid) FROM pg_constraint c
       JOIN pg_class rel ON rel.oid = c.conrelid
       JOIN pg_namespace n ON n.oid = rel.relnamespace
       WHERE c.conname = 'at_whole_source_v2_complete' AND n.nspname = 'official_v3_at_private' AND rel.relname = 'whole_originals_v2'
     ), ''), 'UTF8')), 'hex') IS DISTINCT FROM '71424c96dc143feab0a727038789390fefee309cd346b5672ace04d0a034dbc7'
     OR encode(pg_catalog.sha256(convert_to(coalesce((
       SELECT pg_get_triggerdef(t.oid) FROM pg_trigger t
       JOIN pg_class rel ON rel.oid = t.tgrelid
       JOIN pg_namespace n ON n.oid = rel.relnamespace
       WHERE t.tgname = 'at_whole_originals_v2_immutable' AND NOT t.tgisinternal AND t.tgenabled = 'O'
         AND n.nspname = 'official_v3_at_private' AND rel.relname = 'whole_originals_v2'
     ), ''), 'UTF8')), 'hex') IS DISTINCT FROM 'dfb06c61bb67645cac2ccb5fcadeafcbca816e7c7270b8e8a695a57bdc5add70'
     OR encode(pg_catalog.sha256(convert_to(coalesce(pg_get_functiondef('official_v3_at_private.refuse_original_mutation_v2()'::regprocedure), ''), 'UTF8')), 'hex') IS DISTINCT FROM '04b17928825ecc5f27adac6f8250145f30dc2e0c185168602fea15b77800a926'
     OR encode(pg_catalog.sha256(convert_to(coalesce(pg_get_functiondef('public.official_v3_guard_alarm_status_v1()'::regprocedure), ''), 'UTF8')), 'hex') IS DISTINCT FROM '84058dd5524849e65fe2a74f9fd62ce9e80da1aec34a1c63158643adb638719b'
     OR encode(pg_catalog.sha256(convert_to(coalesce(pg_get_functiondef('official_v3_guard_private.alarm_status_v1()'::regprocedure), ''), 'UTF8')), 'hex') IS DISTINCT FROM '9ff6d53ac2282371934b9c01f4d382f49e3d831f89c7e98e69d5530d3837d983'
     OR encode(pg_catalog.sha256(convert_to(coalesce((SELECT pg_get_constraintdef(c.oid) FROM pg_constraint c WHERE c.conname = 'observations_v1_check' AND c.conrelid = 'jetnity_source_dispatch_private.observations_v1'::regclass), ''), 'UTF8')), 'hex') IS DISTINCT FROM 'a8e2f0bc3637ff1e2a1c31fed514b38bd493acd1c5328816eb447a729b24fb78'
     OR to_regclass('jetnity_legal_review_private.at_50_group_source_review_v2') IS NULL
     OR pg_get_function_identity_arguments('official_v3_at_private.refuse_original_mutation_v2()'::regprocedure) IS DISTINCT FROM ''
     OR (SELECT count(*) FROM pg_proc read_fn JOIN pg_namespace read_ns ON read_ns.oid = read_fn.pronamespace
         WHERE read_ns.nspname = 'official_v3_throughput_read_private' AND read_fn.proname = 'read_at_v1') IS DISTINCT FROM 1
     OR NOT EXISTS (
       SELECT 1 FROM pg_attribute publication_column
       JOIN pg_class publication_class ON publication_class.oid = publication_column.attrelid
       JOIN pg_namespace publication_namespace ON publication_namespace.oid = publication_class.relnamespace
       WHERE publication_namespace.nspname = 'jetnity_source_dispatch_private'
         AND publication_class.relname = 'observations_v1'
         AND publication_column.attname = 'publication_allowed'
         AND NOT publication_column.attisdropped
     )
     OR has_table_privilege('anon', 'official_v3_at_private.whole_originals_v2', 'SELECT')
     OR (SELECT pg_get_userbyid(p.proowner) FROM pg_proc p WHERE p.oid = 'official_v3_at_private.refuse_original_mutation_v2()'::regprocedure) IS DISTINCT FROM 'postgres'
     OR EXISTS (
       SELECT 1 FROM pg_policy pol
       JOIN pg_class c ON c.oid = pol.polrelid
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'official_v3_at_private' AND c.relname = 'whole_originals_v2'
         AND (NOT pol.polpermissive OR pol.polroles <> ARRAY[0]::oid[])
     )
     -- Disposable PostgreSQL 17 fixture pin. Not a live Development or Production catalog pin.
     OR official_v3_at_private.predecessor_protection_digest_v3() IS DISTINCT FROM 'ec10ab1c289c8ba2e034aabeaf9dcd363a88e99d8b1bb831d8c46ac3bf9852cc'
     OR (SELECT count(*) FROM pg_trigger t
         JOIN pg_class rel ON rel.oid = t.tgrelid
         JOIN pg_namespace n ON n.oid = rel.relnamespace
         JOIN pg_proc fn ON fn.oid = t.tgfoid
         WHERE n.nspname = 'official_v3_at_private' AND NOT t.tgisinternal AND t.tgenabled = 'O'
           AND t.tgconstraint <> 0 AND fn.proname = 'seal_batch_v3'
           AND ((t.tgname = 'whole_originals_v3_seal' AND rel.relname = 'whole_originals_v3')
             OR (t.tgname = 'original_batches_v3_seal' AND rel.relname = 'original_batches_v3')))
        IS DISTINCT FROM 2
     OR coalesce((SELECT string_agg(m.rolname || '>' || r.rolname || ':admin=' || am.admin_option::text || ':inherit=' || am.inherit_option::text || ':set=' || am.set_option::text || ':grantor=' || pg_get_userbyid(am.grantor), E'\n' ORDER BY m.rolname, r.rolname)
         FROM pg_auth_members am JOIN pg_roles m ON m.oid = am.member JOIN pg_roles r ON r.oid = am.roleid
         WHERE m.rolname IN ('postgres', 'anon', 'authenticated', 'service_role', 'ot_throughput_visitor')
            OR r.rolname IN ('postgres', 'anon', 'authenticated', 'service_role', 'ot_throughput_visitor')), 'membership_absent')
        IS DISTINCT FROM 'membership_absent'
     OR coalesce((SELECT string_agg(DISTINCT dep_ns.nspname || '.' || dep.relname, ',' ORDER BY dep_ns.nspname || '.' || dep.relname)
         FROM pg_rewrite rw
         JOIN pg_class view_class ON view_class.oid = rw.ev_class
         JOIN pg_namespace view_ns ON view_ns.oid = view_class.relnamespace
         JOIN pg_depend d ON d.objid = rw.oid AND d.refobjid <> view_class.oid
         JOIN pg_class dep ON dep.oid = d.refobjid
         JOIN pg_namespace dep_ns ON dep_ns.oid = dep.relnamespace
         WHERE view_ns.nspname = 'jetnity_legal_review_private' AND view_class.relname = 'at_50_group_source_review_v2'
           AND dep.relkind IN ('r', 'v', 'm')), 'none')
        IS DISTINCT FROM 'jetnity_legal_review_private.at_bmi_matrix_source_binding_v1'
     OR coalesce((SELECT encode(pg_catalog.sha256(convert_to(coalesce(string_agg(to_jsonb(review_row)::text, E'\n' ORDER BY review_row.passport_code), ''), 'UTF8')), 'hex')
         FROM jetnity_legal_review_private.at_50_group_source_review_v2 AS review_row), 'empty')
        IS DISTINCT FROM 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
  THEN
    RAISE EXCEPTION 'PROBE_LEGACY_PIN_CHANGED' USING ERRCODE = '23514';
  END IF;
END
$probe$;
REVOKE ALL ON FUNCTION official_v3_at_private.assert_sealed_batch_v3(text) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION official_v3_at_private.normalize_official_html_v3(p_html text)
RETURNS text
LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog AS $norm$
DECLARE
  s text := coalesce(p_html, '');
  guard integer := 0;
  matched text[];
  entity text;
  cp integer;
  start_at integer;
  repl text;
BEGIN
  s := regexp_replace(s, '<script[^>]*>.*?</script>', ' ', 'gi');
  s := regexp_replace(s, '<style[^>]*>.*?</style>', ' ', 'gi');
  s := regexp_replace(s, '<noscript[^>]*>.*?</noscript>', ' ', 'gi');
  s := regexp_replace(s, '<nav[^>]*>.*?</nav>', ' ', 'gi');
  s := regexp_replace(s, '<header[^>]*>.*?</header>', ' ', 'gi');
  s := regexp_replace(s, '<footer[^>]*>.*?</footer>', ' ', 'gi');
  s := replace(s, '&nbsp;', ' ');
  s := replace(s, '&#160;', ' ');
  s := replace(s, '&#x00a0;', ' ');
  s := replace(s, '&#xa0;', ' ');
  s := replace(s, '&#167;', '§');
  s := replace(s, '&#x00a7;', '§');
  s := replace(s, '&#xa7;', '§');
  s := replace(s, '&uuml;', 'ü');
  s := replace(s, '&ouml;', 'ö');
  s := replace(s, '&auml;', 'ä');
  s := replace(s, '&Uuml;', 'Ü');
  s := replace(s, '&Ouml;', 'Ö');
  s := replace(s, '&Auml;', 'Ä');
  s := replace(s, '&ndash;', '–');
  s := replace(s, '&mdash;', '—');
  s := replace(s, '&#8211;', '–');
  s := replace(s, '&#8212;', '—');
  s := replace(s, '&quot;', '"');
  s := replace(s, '&lt;', '<');
  s := replace(s, '&gt;', '>');
  WHILE s ~ '&#x[0-9A-Fa-f]{1,6};|&#[0-9]{1,7};' AND guard < 10000 LOOP
    guard := guard + 1;
    matched := regexp_match(s, '&#x([0-9A-Fa-f]{1,6});|&#([0-9]{1,7});');
    entity := matched[1];
    IF entity IS NOT NULL THEN
      cp := 0;
      FOR start_at IN 1..char_length(entity) LOOP
        cp := cp * 16 + position(substring(lower(entity) FROM start_at FOR 1) IN '0123456789abcdef') - 1;
      END LOOP;
      start_at := position('&#x' || matched[1] || ';' IN s);
      entity := '&#x' || matched[1] || ';';
    ELSE
      cp := matched[2]::integer;
      start_at := position('&#' || matched[2] || ';' IN s);
      entity := '&#' || matched[2] || ';';
    END IF;
    IF cp = 160 OR (cp BETWEEN 8192 AND 8203) OR cp IN (8239, 65279) THEN
      repl := ' ';
    ELSIF cp = 167 THEN
      repl := '§';
    ELSIF cp = 8211 THEN
      repl := '–';
    ELSIF cp = 8212 THEN
      repl := '—';
    ELSIF cp < 32 OR cp > 1114111 THEN
      repl := ' ';
    ELSE
      repl := chr(cp);
    END IF;
    s := overlay(s placing repl from start_at for char_length(entity));
  END LOOP;
  s := replace(s, '&amp;', '&');
  s := regexp_replace(s, '<h[1-6][^>]*>', ' ¶ ', 'gi');
  s := regexp_replace(s, '<[^>]+>', ' ', 'g');
  s := replace(s, chr(160), ' ');
  FOREACH repl IN ARRAY ARRAY[chr(8192), chr(8193), chr(8194), chr(8195), chr(8196), chr(8197), chr(8198), chr(8199), chr(8200), chr(8201), chr(8202), chr(8203), chr(8239), chr(65279)] LOOP
    s := replace(s, repl, ' ');
  END LOOP;
  s := btrim(regexp_replace(s, '[ \t\r\n\f]+', ' ', 'g'));
  s := regexp_replace(s, '§ *([0-9]+)', '§ \1', 'g');
  RETURN btrim(regexp_replace(s, '[ \t\r\n\f]+', ' ', 'g'));
END
$norm$;
REVOKE ALL ON FUNCTION official_v3_at_private.normalize_official_html_v3(text) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION official_v3_at_private.token_in_v3(p_text text, p_token text)
RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog AS $token$
DECLARE rest text := lower(coalesce(p_text, '')); token text := lower(coalesce(p_token, '')); rel integer; before text; after text;
BEGIN
  LOOP
    rel := position(token IN rest);
    EXIT WHEN rel = 0;
    before := CASE WHEN rel = 1 THEN ' ' ELSE substring(rest FROM rel - 1 FOR 1) END;
    after := substring(rest FROM rel + char_length(token) FOR 1);
    IF before !~ '[0-9a-zäöü_]' AND (after IS NULL OR after = '' OR after !~ '[0-9a-zäöü_]') THEN
      RETURN true;
    END IF;
    rest := substring(rest FROM rel + char_length(token));
  END LOOP;
  RETURN false;
END
$token$;
REVOKE ALL ON FUNCTION official_v3_at_private.token_in_v3(text, text) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION official_v3_at_private.split_sentences_v3(p_text text)
RETURNS text[]
LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $sentences$
  SELECT coalesce(array_agg(sentence), ARRAY[]::text[])
  FROM (
    SELECT btrim(item) AS sentence
    FROM unnest(regexp_split_to_array(coalesce(p_text, ''), '(?<=[.!?]) ')) AS item
    WHERE btrim(item) <> ''
  ) split;
$sentences$;
REVOKE ALL ON FUNCTION official_v3_at_private.split_sentences_v3(text) FROM PUBLIC, anon, authenticated, service_role;


CREATE FUNCTION official_v3_at_private.bounded_mark_class_v3(p_text text, p_at integer, p_len integer)
RETURNS text
LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog AS $class$
DECLARE
  i integer;
  prev text := '';
  nxt text := '';
  rest text;
  next_section integer;
  chunk text;
BEGIN
  i := p_at + p_len;
  WHILE i <= char_length(p_text) AND substring(p_text FROM i FOR 1) = ' ' LOOP
    i := i + 1;
  END LOOP;
  WHILE i <= char_length(p_text) AND substring(p_text FROM i FOR 1) ~ '[0-9A-Za-zÄÖÜäöü_]' LOOP
    nxt := nxt || substring(p_text FROM i FOR 1);
    i := i + 1;
  END LOOP;
  nxt := lower(nxt);
  IF nxt IN ('abs', 'absatz') THEN
    RETURN 'absatz';
  END IF;
  i := p_at - 1;
  WHILE i >= 1 AND substring(p_text FROM i FOR 1) = ' ' LOOP
    i := i - 1;
  END LOOP;
  WHILE i >= 1 AND substring(p_text FROM i FOR 1) ~ '[0-9A-Za-zÄÖÜäöü_]' LOOP
    prev := substring(p_text FROM i FOR 1) || prev;
    i := i - 1;
  END LOOP;
  prev := lower(prev);
  IF prev IN ('inhaltsverzeichnis', 'inhalt', 'contents', 'inhaltsübersicht') THEN
    RETURN 'toc';
  END IF;
  IF prev IN ('gemäß', 'gemäss', 'gemaess', 'nach', 'siehe', 'vgl', 'vergleiche', 'laut', 'des', 'der', 'den', 'dem', 'im', 'vom', 'zum', 'zufolge', 'entgegen', 'aufgrund', 'samt', 'idf', 'see', 'under', 'pursuant', 'of', 'in') THEN
    RETURN 'crossref';
  END IF;
  rest := substring(p_text FROM p_at + p_len);
  next_section := regexp_instr(rest, '§ [0-9]');
  chunk := CASE WHEN next_section = 0 THEN rest ELSE substring(rest FROM 1 FOR next_section - 1) END;
  IF chunk !~ '[.!?]' THEN
    RETURN 'toc';
  END IF;
  RETURN 'real';
END
$class$;
REVOKE ALL ON FUNCTION official_v3_at_private.bounded_mark_class_v3(text, integer, integer) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION official_v3_at_private.paragraph_raw_count_v3(p_text text, p_number integer)
RETURNS integer
LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog AS $raw$
DECLARE
  label text := '§ ' || p_number::text;
  work text := coalesce(p_text, '');
  at integer;
  raw_count integer := 0;
  before text;
  after text;
BEGIN
  LOOP
    at := position(label IN work);
    EXIT WHEN at = 0;
    before := CASE WHEN at = 1 THEN ' ' ELSE substring(work FROM at - 1 FOR 1) END;
    after := substring(work FROM at + char_length(label) FOR 1);
    IF before = ' ' AND coalesce(after, ' ') !~ '[0-9A-Za-zÄÖÜäöü_]' THEN
      raw_count := raw_count + 1;
      IF raw_count > 96 THEN
        RETURN raw_count;
      END IF;
    END IF;
    work := substring(work FROM at + char_length(label));
  END LOOP;
  RETURN raw_count;
END
$raw$;
REVOKE ALL ON FUNCTION official_v3_at_private.paragraph_raw_count_v3(text, integer) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION official_v3_at_private.paragraph_chunks_v3(p_text text, p_number integer)
RETURNS text[]
LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog AS $chunks$
DECLARE
  label text := '§ ' || p_number::text;
  source text := coalesce(p_text, '');
  work text := source;
  at integer;
  abs_at integer;
  rest text;
  next_at integer;
  out text[] := ARRAY[]::text[];
  before text;
  after text;
  raw_count integer := 0;
  class text;
BEGIN
  IF octet_length(convert_to(source, 'UTF8')) > 8388608 THEN
    RAISE EXCEPTION 'PASSAGE_SEARCH_LIMIT' USING ERRCODE = 'P0001';
  END IF;
  LOOP
    at := position(label IN work);
    EXIT WHEN at = 0;
    abs_at := char_length(source) - char_length(work) + at;
    before := CASE WHEN at = 1 THEN ' ' ELSE substring(work FROM at - 1 FOR 1) END;
    after := substring(work FROM at + char_length(label) FOR 1);
    IF before = ' ' AND coalesce(after, ' ') !~ '[0-9A-Za-zÄÖÜäöü_]' THEN
      raw_count := raw_count + 1;
      IF raw_count > 96 THEN
        RAISE EXCEPTION 'PASSAGE_SEARCH_LIMIT' USING ERRCODE = 'P0001';
      END IF;
      class := official_v3_at_private.bounded_mark_class_v3(source, abs_at, char_length(label));
      IF class = 'real' THEN
        IF coalesce(array_length(out, 1), 0) >= 30 THEN
          RAISE EXCEPTION 'PASSAGE_SEARCH_LIMIT' USING ERRCODE = 'P0001';
        END IF;
        rest := substring(source FROM abs_at);
        next_at := regexp_instr(rest, '§ [0-9]', char_length(label) + 1, 1, 0);
        out := out || btrim(CASE WHEN next_at = 0 THEN rest ELSE substring(rest FROM 1 FOR next_at - 1) END);
      END IF;
    END IF;
    work := substring(work FROM at + char_length(label));
  END LOOP;
  RETURN out;
END
$chunks$;
REVOKE ALL ON FUNCTION official_v3_at_private.paragraph_chunks_v3(text, integer) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION official_v3_at_private.sentence_with_v3(p_chunks text[], p_tokens text[])
RETURNS text
LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog AS $sentence$
DECLARE chunk text; sentence text; token text; ok boolean;
BEGIN
  FOREACH chunk IN ARRAY coalesce(p_chunks, ARRAY[]::text[]) LOOP
    FOREACH sentence IN ARRAY official_v3_at_private.split_sentences_v3(chunk) LOOP
      ok := true;
      FOREACH token IN ARRAY p_tokens LOOP
        ok := ok AND official_v3_at_private.token_in_v3(sentence, token);
      END LOOP;
      IF ok THEN
        RETURN sentence;
      END IF;
    END LOOP;
  END LOOP;
  RETURN NULL;
END
$sentence$;
REVOKE ALL ON FUNCTION official_v3_at_private.sentence_with_v3(text[], text[]) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION official_v3_at_private.heading_sections_v3(p_text text, p_start text, p_ends text[])
RETURNS text[]
LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog AS $heads$
DECLARE
  base integer := 1;
  rel integer;
  abs integer;
  rest text;
  marker text;
  cut integer;
  end_at integer;
  label text := '¶ ' || p_start;
  ends text[];
  out text[] := ARRAY[]::text[];
  hits integer := 0;
BEGIN
  SELECT coalesce(array_agg('¶ ' || item), ARRAY[]::text[]) INTO ends FROM unnest(coalesce(p_ends, ARRAY[]::text[])) AS item;
  LOOP
    EXIT WHEN base > char_length(coalesce(p_text, ''));
    rel := position(label IN substring(p_text FROM base));
    EXIT WHEN rel = 0;
    abs := base + rel - 1;
    IF abs < base THEN
      RAISE EXCEPTION 'PASSAGE_CURSOR_STALLED' USING ERRCODE = '54000';
    END IF;
    IF (CASE WHEN abs = 1 THEN ' ' ELSE substring(p_text FROM abs - 1 FOR 1) END) <> ' '
       OR coalesce(substring(p_text FROM abs + char_length(label) FOR 1), ' ') ~ '[0-9A-Za-zÄÖÜäöü_]' THEN
      base := abs + 1;
      CONTINUE;
    END IF;
    rest := substring(p_text FROM abs);
    end_at := char_length(rest);
    FOREACH marker IN ARRAY ends LOOP
      cut := position(marker IN substring(rest FROM char_length(label) + 1));
      IF cut > 0 THEN
        end_at := least(end_at, char_length(label) + cut - 1);
      END IF;
    END LOOP;
    out := out || btrim(substring(rest FROM 1 FOR end_at));
    hits := hits + 1;
    IF hits > 30 THEN
      RAISE EXCEPTION 'PASSAGE_SEARCH_LIMIT' USING ERRCODE = 'P0001';
    END IF;
    IF abs + char_length(label) <= abs THEN
      EXIT;
    END IF;
    base := abs + char_length(label);
  END LOOP;
  RETURN out;
END
$heads$;
REVOKE ALL ON FUNCTION official_v3_at_private.heading_sections_v3(text, text, text[]) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION official_v3_at_private.proposition_v3(p_chunks text[], p_required text[], p_forbidden text[])
RETURNS text
LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog AS $prop$
DECLARE
  chunk text;
  sentence text;
  token text;
  ok boolean;
  hits integer := 0;
  last_at integer;
  rel integer;
BEGIN
  FOREACH chunk IN ARRAY coalesce(p_chunks, ARRAY[]::text[]) LOOP
    FOREACH sentence IN ARRAY official_v3_at_private.split_sentences_v3(chunk) LOOP
      ok := true;
      FOREACH token IN ARRAY p_required LOOP
        ok := ok AND official_v3_at_private.token_in_v3(sentence, token);
      END LOOP;
      FOREACH token IN ARRAY p_forbidden LOOP
        ok := ok AND position(token IN sentence) = 0;
      END LOOP;
      last_at := 0;
      FOREACH token IN ARRAY p_required LOOP
        rel := position(lower(token) IN lower(sentence));
        IF rel > last_at THEN
          last_at := rel;
        END IF;
      END LOOP;
      IF lower(sentence) ~ '(^|[^0-9a-zäöü_])(nicht|keinen|keinem|keiner|keine|kein|never|not)([^0-9a-zäöü_]|$)' THEN
        ok := false;
      END IF;
      IF ok THEN
        hits := hits + 1;
      END IF;
    END LOOP;
  END LOOP;
  IF hits > 1 THEN
    RETURN 'ambiguous';
  ELSIF hits = 1 THEN
    RETURN 'hold';
  END IF;
  RETURN 'fail';
END
$prop$;
REVOKE ALL ON FUNCTION official_v3_at_private.proposition_v3(text[], text[], text[]) FROM PUBLIC, anon, authenticated, service_role;


CREATE FUNCTION official_v3_at_private.matching_sentences_v3(p_chunks text[], p_required text[], p_forbidden text[])
RETURNS text[]
LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog AS $matches$
DECLARE
  chunk text;
  sentence text;
  token text;
  ok boolean;
  found text[] := ARRAY[]::text[];
BEGIN
  FOREACH chunk IN ARRAY coalesce(p_chunks, ARRAY[]::text[]) LOOP
    FOREACH sentence IN ARRAY official_v3_at_private.split_sentences_v3(chunk) LOOP
      ok := true;
      FOREACH token IN ARRAY p_required LOOP
        ok := ok AND official_v3_at_private.token_in_v3(sentence, token);
      END LOOP;
      FOREACH token IN ARRAY p_forbidden LOOP
        ok := ok AND position(token IN sentence) = 0;
      END LOOP;
      IF lower(sentence) ~ '(^|[^0-9a-zäöü_])(nicht|keinen|keinem|keiner|keine|kein|never|not)([^0-9a-zäöü_]|$)' THEN
        ok := false;
      END IF;
      IF ok THEN
        found := found || sentence;
      END IF;
    END LOOP;
  END LOOP;
  RETURN found;
END
$matches$;
REVOKE ALL ON FUNCTION official_v3_at_private.matching_sentences_v3(text[], text[], text[]) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION official_v3_at_private.section_status_v3(p_chunks text[], p_required text[], p_forbidden text[])
RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $status$
  SELECT CASE
    WHEN coalesce(array_length(p_chunks, 1), 0) IS DISTINCT FROM 1 THEN 'FAIL'
    WHEN official_v3_at_private.proposition_v3(p_chunks, p_required, p_forbidden) = 'hold' THEN 'HOLD'
    ELSE 'FAIL'
  END;
$status$;
REVOKE ALL ON FUNCTION official_v3_at_private.section_status_v3(text[], text[], text[]) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION official_v3_at_private.section_passages_v3(p_chunks text[], p_required text[], p_forbidden text[])
RETURNS text[]
LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $passages$
  SELECT CASE
    WHEN coalesce(array_length(p_chunks, 1), 0) IS DISTINCT FROM 1
         AND official_v3_at_private.proposition_v3(p_chunks, p_required, p_forbidden) = 'hold'
      THEN ARRAY[]::text[]
    ELSE official_v3_at_private.matching_sentences_v3(p_chunks, p_required, p_forbidden)
  END;
$passages$;
REVOKE ALL ON FUNCTION official_v3_at_private.section_passages_v3(text[], text[], text[]) FROM PUBLIC, anon, authenticated, service_role;


-- boundary-v1, the same word class as passage-contract.mjs.
CREATE FUNCTION official_v3_at_private.sentence_negated_v3(p_text text)
RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $negated$
  SELECT lower(coalesce(p_text, '')) ~ '(^|[^0-9a-zäöü_])(nicht|keinen|keinem|keiner|keine|kein|never|not)([^0-9a-zäöü_]|$)';
$negated$;
REVOKE ALL ON FUNCTION official_v3_at_private.sentence_negated_v3(text) FROM PUBLIC, anon, authenticated, service_role;

-- One bounded point such as 6.1. 6.10 is not 6.1. The slice ends at the next bounded point, not at the document end.
CREATE FUNCTION official_v3_at_private.point_slice_v3(p_text text, p_label text)
RETURNS text
LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog AS $point$
DECLARE
  source text := coalesce(p_text, '');
  cursor text := source;
  at integer;
  hits integer := 0;
  chosen integer := 0;
  rel integer;
  probe text;
  token_length integer;
  next_at integer := 0;
  before_ch text;
  after_ch text;
  scan_from integer;
  abs_at integer;
BEGIN
  LOOP
    at := position(p_label IN cursor);
    EXIT WHEN at = 0;
    before_ch := CASE WHEN at = 1 THEN '' ELSE substring(cursor FROM at - 1 FOR 1) END;
    after_ch := coalesce(substring(cursor FROM at + char_length(p_label) FOR 1), '');
    IF before_ch !~ '[0-9A-Za-zÄÖÜäöü_]' AND after_ch !~ '[0-9A-Za-zÄÖÜäöü_]'
       AND official_v3_at_private.bounded_mark_class_v3(source, char_length(source) - char_length(cursor) + at, char_length(p_label)) = 'real' THEN
      hits := hits + 1;
      IF hits > 30 THEN
        RETURN '';
      END IF;
      IF hits = 1 THEN
        chosen := char_length(source) - char_length(cursor) + at;
      END IF;
    END IF;
    cursor := substring(cursor FROM at + 1);
  END LOOP;
  IF hits <> 1 THEN
    RETURN '';
  END IF;
  scan_from := chosen + char_length(p_label);
  LOOP
    rel := regexp_instr(substring(source FROM scan_from), '[0-9]+\.[0-9]+');
    EXIT WHEN rel = 0;
    abs_at := scan_from + rel - 1;
    probe := substring(source FROM abs_at);
    token_length := char_length(substring(probe FROM '^[0-9]+\.[0-9]+'));
    before_ch := CASE WHEN abs_at = 1 THEN '' ELSE substring(source FROM abs_at - 1 FOR 1) END;
    after_ch := coalesce(substring(probe FROM token_length + 1 FOR 1), '');
    IF before_ch !~ '[0-9A-Za-zÄÖÜäöü_]' AND after_ch !~ '[0-9A-Za-zÄÖÜäöü_]' THEN
      next_at := abs_at;
      EXIT;
    END IF;
    scan_from := abs_at + token_length;
  END LOOP;
  IF next_at = 0 THEN
    RETURN substring(source FROM chosen);
  END IF;
  RETURN substring(source FROM chosen FOR next_at - chosen);
END
$point$;
REVOKE ALL ON FUNCTION official_v3_at_private.point_slice_v3(text, text) FROM PUBLIC, anon, authenticated, service_role;

-- One contiguous passage, or null when it is missing, overlapping, or repeated.
-- Offsets are 0-based UTF-8 bytes of the normalized text, end exclusive.
CREATE FUNCTION official_v3_at_private.span_of_v3(p_full text, p_passage text)
RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog AS $span$
DECLARE
  at integer;
  start_byte integer;
  size_byte integer;
  recovered text;
BEGIN
  IF coalesce(p_passage, '') = '' OR p_full IS NULL THEN
    RETURN NULL;
  END IF;
  at := position(p_passage IN p_full);
  IF at = 0 OR position(p_passage IN substring(p_full FROM at + 1)) > 0 THEN
    RETURN NULL;
  END IF;
  start_byte := octet_length(convert_to(substring(p_full FROM 1 FOR at - 1), 'UTF8'));
  size_byte := octet_length(convert_to(p_passage, 'UTF8'));
  recovered := convert_from(substring(convert_to(p_full, 'UTF8') FROM start_byte + 1 FOR size_byte), 'UTF8');
  IF recovered IS DISTINCT FROM p_passage THEN
    RETURN NULL;
  END IF;
  RETURN jsonb_build_object(
    'startOffset', start_byte,
    'endOffset', start_byte + size_byte,
    'sha256', encode(pg_catalog.sha256(convert_to(p_passage, 'UTF8')), 'hex'),
    'bytes', size_byte
  );
END
$span$;
REVOKE ALL ON FUNCTION official_v3_at_private.span_of_v3(text, text) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION official_v3_at_private.diag_rule_v3(p_id text, p_status text, p_section text, p_passages text[], p_full text, p_kind text)
RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog AS $diag$
DECLARE
  passage text;
  span jsonb;
  spans jsonb := '[]'::jsonb;
  location text := 'absent';
  status text := 'FAIL';
  canon text;
  kept boolean := true;
  prev_end integer := -1;
BEGIN
  IF p_kind IS DISTINCT FROM 'none' AND coalesce(array_length(p_passages, 1), 0) > 0 THEN
    FOREACH passage IN ARRAY p_passages LOOP
      span := official_v3_at_private.span_of_v3(p_full, passage);
      IF span IS NULL THEN
        kept := false;
        EXIT;
      END IF;
      spans := spans || jsonb_build_array(span);
    END LOOP;
    IF kept AND jsonb_array_length(spans) > 1 THEN
      FOR span IN SELECT value FROM jsonb_array_elements(spans) AS value LOOP
        IF prev_end >= 0 AND (span->>'startOffset')::integer < prev_end THEN
          kept := false;
          location := 'overlapping_order';
          spans := '[]'::jsonb;
          EXIT;
        END IF;
        prev_end := (span->>'endOffset')::integer;
      END LOOP;
    END IF;
    IF location = 'overlapping_order' THEN
      status := 'FAIL';
    ELSIF NOT kept THEN
      location := 'ambiguous_span';
      spans := '[]'::jsonb;
    ELSIF p_kind = 'single' AND jsonb_array_length(spans) = 1 THEN
      location := 'unique';
      status := CASE WHEN p_status = 'HOLD' THEN 'HOLD' ELSE 'FAIL' END;
    ELSIF p_kind = 'single' THEN
      location := 'multiple';
    ELSIF p_kind = 'parts' THEN
      location := 'parts';
      status := CASE WHEN p_status = 'HOLD' THEN 'HOLD' ELSE 'FAIL' END;
    ELSE
      location := 'ambiguous_span';
      spans := '[]'::jsonb;
    END IF;
  END IF;
  canon := concat_ws(E'\n', 'passage-diagnostic-v1', p_id, status, coalesce(p_section, '-'), location,
    CASE WHEN jsonb_array_length(spans) = 0 THEN NULL ELSE (
      SELECT string_agg((item->>'startOffset') || ' ' || (item->>'endOffset') || ' ' || (item->>'sha256'), E'\n' ORDER BY ord)
      FROM jsonb_array_elements(spans) WITH ORDINALITY AS listed(item, ord)
    ) END);
  RETURN jsonb_build_object(
    'id', p_id,
    'status', status,
    'sectionId', p_section,
    'contractVersion', 1,
    'coordinateUnit', 'utf8-byte',
    'offsetSpace', 'raw-html-v1',
    'offsetBase', 0,
    'end', 'exclusive',
    'location', location,
    'spans', spans,
    'diagnosticRole', CASE WHEN jsonb_array_length(spans) = 0 THEN 'NOT_RUN' ELSE 'diagnostic_not_approval_pin' END,
    'diagnosticSha256', CASE WHEN jsonb_array_length(spans) = 0 THEN NULL ELSE encode(pg_catalog.sha256(convert_to(canon, 'UTF8')), 'hex') END,
    'diagnosticBytes', CASE WHEN jsonb_array_length(spans) = 0 THEN NULL ELSE (SELECT coalesce(sum((item->>'bytes')::integer), 0) FROM jsonb_array_elements(spans) AS item) END,
    'approvalPin', NULL
  );
END
$diag$;
REVOKE ALL ON FUNCTION official_v3_at_private.diag_rule_v3(text, text, text, text[], text, text) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION official_v3_at_private.predecessor_protection_digest_v3()
RETURNS text
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog AS $protect$
  SELECT encode(pg_catalog.sha256(convert_to(concat_ws(E'\n',
    (SELECT pg_get_constraintdef(c.oid) FROM pg_constraint c
      JOIN pg_class rel ON rel.oid = c.conrelid
      JOIN pg_namespace n ON n.oid = rel.relnamespace
      WHERE n.nspname = 'official_v3_at_private' AND rel.relname = 'whole_originals_v2' AND c.conname = 'at_whole_source_v2_complete'),
    (SELECT pg_get_triggerdef(t.oid) FROM pg_trigger t
      JOIN pg_class rel ON rel.oid = t.tgrelid
      WHERE t.tgname = 'at_whole_originals_v2_immutable' AND NOT t.tgisinternal),
    pg_get_functiondef('official_v3_at_private.refuse_original_mutation_v2()'::regprocedure),
    pg_get_functiondef('public.official_v3_guard_alarm_status_v1()'::regprocedure),
    pg_get_functiondef('official_v3_guard_private.alarm_status_v1()'::regprocedure),
    (SELECT pg_get_userbyid(c.relowner) || ':' || c.relrowsecurity::text || ':' || c.relforcerowsecurity::text || ':' || coalesce(c.relacl::text, '')
      FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'official_v3_at_private' AND c.relname = 'whole_originals_v2'),
    (SELECT count(*)::text FROM pg_policy pol
      JOIN pg_class c ON c.oid = pol.polrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'official_v3_at_private' AND c.relname = 'whole_originals_v2'),
    has_function_privilege('ot_throughput_visitor', 'official_v3_throughput_read_private.read_at_v1(text,timestamptz)', 'EXECUTE')::text,
    coalesce((SELECT string_agg(n.nspname || '.' || p.proname || ':' || coalesce(p.proacl::text, '') || ':' || p.prosecdef::text, E'\n' ORDER BY n.nspname, p.proname)
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE (n.nspname, p.proname) IN (('official_v3_at_private', 'refuse_original_mutation_v2'), ('official_v3_guard_private', 'alarm_status_v1'), ('public', 'official_v3_guard_alarm_status_v1'))), ''),
    coalesce((SELECT string_agg(pol.polname || ':' || coalesce(pg_get_expr(pol.polqual, pol.polrelid), '') || ':' || coalesce(pg_get_expr(pol.polwithcheck, pol.polrelid), ''), E'\n' ORDER BY pol.polname)
      FROM pg_policy pol JOIN pg_class c ON c.oid = pol.polrelid JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'official_v3_at_private' AND c.relname = 'whole_originals_v2'), 'policy_absent'),
    coalesce((SELECT string_agg(m.rolname || '>' || r.rolname || ':admin=' || am.admin_option::text || ':inherit=' || am.inherit_option::text || ':set=' || am.set_option::text || ':grantor=' || pg_get_userbyid(am.grantor), E'\n' ORDER BY m.rolname, r.rolname)
      FROM pg_auth_members am JOIN pg_roles m ON m.oid = am.member JOIN pg_roles r ON r.oid = am.roleid
      WHERE m.rolname IN ('postgres', 'anon', 'authenticated', 'service_role', 'ot_throughput_visitor')
         OR r.rolname IN ('postgres', 'anon', 'authenticated', 'service_role', 'ot_throughput_visitor')), 'membership_absent'),
    coalesce((SELECT string_agg(n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || '):' || pg_get_userbyid(p.proowner) || ':' || coalesce(p.proacl::text, 'none'), E'\n' ORDER BY n.nspname, p.proname)
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE (n.nspname, p.proname) IN (('official_v3_at_private', 'refuse_original_mutation_v2'), ('official_v3_guard_private', 'alarm_status_v1'), ('public', 'official_v3_guard_alarm_status_v1'))), ''),
    'ma1=' || coalesce(to_regclass('jetnity_legal_review_private.at_50_group_source_review_v2')::text, 'absent'),
    'ma1_owner=' || coalesce((SELECT pg_get_userbyid(c.relowner) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'jetnity_legal_review_private' AND c.relname = 'at_50_group_source_review_v2'), 'absent'),
    'ma1_def=' || CASE WHEN to_regclass('jetnity_legal_review_private.at_50_group_source_review_v2') IS NULL THEN 'absent' ELSE encode(pg_catalog.sha256(convert_to(pg_get_viewdef(to_regclass('jetnity_legal_review_private.at_50_group_source_review_v2'), true), 'UTF8')), 'hex') END,
    'ma1_depends=' || coalesce((
      SELECT string_agg(DISTINCT dep_ns.nspname || '.' || dep.relname, ',' ORDER BY dep_ns.nspname || '.' || dep.relname)
      FROM pg_rewrite rw
      JOIN pg_class view_class ON view_class.oid = rw.ev_class
      JOIN pg_namespace view_ns ON view_ns.oid = view_class.relnamespace
      JOIN pg_depend d ON d.objid = rw.oid AND d.refobjid <> view_class.oid
      JOIN pg_class dep ON dep.oid = d.refobjid
      JOIN pg_namespace dep_ns ON dep_ns.oid = dep.relnamespace
      WHERE view_ns.nspname = 'jetnity_legal_review_private' AND view_class.relname = 'at_50_group_source_review_v2'
        AND dep.relkind IN ('r', 'v', 'm')
    ), 'none'),
    'ma1_rows=' || CASE WHEN to_regclass('jetnity_legal_review_private.at_50_group_source_review_v2') IS NULL THEN 'absent' ELSE coalesce((
      SELECT encode(pg_catalog.sha256(convert_to(coalesce(string_agg(to_jsonb(review_row)::text, E'\n' ORDER BY review_row.passport_code), ''), 'UTF8')), 'hex')
      FROM jetnity_legal_review_private.at_50_group_source_review_v2 AS review_row
    ), 'empty') END,
    'publication_column=' || CASE WHEN EXISTS (
      SELECT 1 FROM pg_attribute publication_column
      JOIN pg_class publication_class ON publication_class.oid = publication_column.attrelid
      JOIN pg_namespace publication_namespace ON publication_namespace.oid = publication_class.relnamespace
      WHERE publication_namespace.nspname = 'jetnity_source_dispatch_private'
        AND publication_class.relname = 'observations_v1'
        AND publication_column.attname = 'publication_allowed'
        AND NOT publication_column.attisdropped
    ) THEN 'present' ELSE 'absent' END
  ), 'UTF8')), 'hex');
$protect$;
REVOKE ALL ON FUNCTION official_v3_at_private.predecessor_protection_digest_v3() FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION official_v3_at_private.structural_rule_v3(p_id text, p_status text, p_section text, p_spans jsonb, p_kind text)
RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog AS $rule$
DECLARE
  kept jsonb := coalesce(p_spans, '[]'::jsonb);
  status text := 'FAIL';
  location text := 'absent';
  used jsonb := '[]'::jsonb;
  misordered boolean := false;
  i integer;
  canon text;
BEGIN
  IF p_kind = 'none' OR jsonb_array_length(kept) = 0 THEN
    location := 'absent';
  ELSE
    FOR i IN 1..jsonb_array_length(kept) - 1 LOOP
      IF (kept->i->>'startOffset')::integer < (kept->(i - 1)->>'endOffset')::integer THEN
        misordered := true;
      END IF;
    END LOOP;
    IF misordered THEN
      location := 'overlapping_order';
    ELSIF p_kind = 'single' AND jsonb_array_length(kept) = 1 THEN
      location := 'unique';
      status := CASE WHEN p_status = 'HOLD' THEN 'HOLD' ELSE 'FAIL' END;
      used := kept;
    ELSIF p_kind = 'single' THEN
      location := 'multiple';
      used := kept;
    ELSIF p_kind = 'parts' THEN
      location := 'parts';
      status := CASE WHEN p_status = 'HOLD' THEN 'HOLD' ELSE 'FAIL' END;
      used := kept;
    ELSE
      location := 'ambiguous_span';
    END IF;
  END IF;
  canon := concat_ws(E'\n', 'passage-diagnostic-v1', p_id, status, coalesce(p_section, '-'), location,
    CASE WHEN jsonb_array_length(used) = 0 THEN NULL ELSE (
      SELECT string_agg((item->>'startOffset') || ' ' || (item->>'endOffset') || ' ' || (item->>'sha256'), E'\n' ORDER BY ord)
      FROM jsonb_array_elements(used) WITH ORDINALITY AS listed(item, ord)
    ) END);
  RETURN jsonb_build_object(
    'id', p_id,
    'status', status,
    'sectionId', p_section,
    'contractVersion', 1,
    'coordinateUnit', 'utf8-byte',
    'offsetSpace', 'raw-html-v1',
    'offsetBase', 0,
    'end', 'exclusive',
    'location', location,
    'spans', used,
    'diagnosticRole', CASE WHEN jsonb_array_length(used) = 0 THEN 'NOT_RUN' ELSE 'diagnostic_not_approval_pin' END,
    'diagnosticSha256', CASE WHEN jsonb_array_length(used) = 0 THEN NULL ELSE encode(pg_catalog.sha256(convert_to(canon, 'UTF8')), 'hex') END,
    'diagnosticBytes', CASE WHEN jsonb_array_length(used) = 0 THEN NULL ELSE (SELECT coalesce(sum((item->>'bytes')::integer), 0) FROM jsonb_array_elements(used) AS item) END,
    'approvalPin', NULL
  );
END
$rule$;
REVOKE ALL ON FUNCTION official_v3_at_private.structural_rule_v3(text, text, text, jsonb, text) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION official_v3_at_private.structural_rules_v3(
  html text, evidence text, names text[], ids text[], classes text[],
  starts integer[], opens integer[], inners integer[], ends integer[], parents integer[]
) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog AS $logic$
DECLARE
  total integer := coalesce(array_length(names, 1), 0);
  i integer;
  j integer;
  parent_at integer;
  blocked boolean;
  rules jsonb := '[]'::jsonb;
  raw_count integer := 0;
  real_count integer := 0;
  num integer;
  sec_start integer;
  sec_end integer;
  body text;
  rel integer;
  region text;
  item text;
  span jsonb;
  spans jsonb;
  norm text;
  sentence text;
  article_at integer;
  blocked_ids integer[] := ARRAY[]::integer[];
  sections jsonb := '[]'::jsonb;
  heading_at integer;
  byte_start integer;
  byte_end integer;
  visible text;
  scan integer;
  accepted integer;
  affirmed integer;
  negated_count integer;
  div_at integer;
BEGIN
  blocked_ids := ARRAY[]::integer[];
  FOR i IN 1..total LOOP
    blocked := false;
    parent_at := parents[i];
    scan := 0;
    WHILE parent_at IS NOT NULL AND scan < 64 LOOP
      IF names[parent_at] IN ('table', 'script', 'style', 'nav', 'title') THEN
        blocked := true;
        EXIT;
      END IF;
      parent_at := parents[parent_at];
      scan := scan + 1;
    END LOOP;
    IF blocked THEN
      blocked_ids := blocked_ids || i;
    END IF;
  END LOOP;

  IF evidence = 'K5-01' THEN
    SELECT count(*) INTO raw_count FROM regexp_matches(html, '§\s*\d+', 'g');
    IF raw_count > 96 THEN
      RAISE EXCEPTION 'PASSAGE_SEARCH_LIMIT' USING ERRCODE = 'P0001';
    END IF;
    sections := '[]'::jsonb;
    FOR i IN 1..total LOOP
      IF names[i] <> 'h2' OR classes[i] !~ '(^|\s)onlyscreenreader($|\s)' OR i = ANY(blocked_ids) THEN
        CONTINUE;
      END IF;
      heading_at := NULL;
      FOR j IN i + 1..total LOOP
        EXIT WHEN names[j] = 'h2';
        IF names[j] = 'h5' AND NOT j = ANY(blocked_ids) THEN
          heading_at := j;
          EXIT;
        END IF;
      END LOOP;
      IF heading_at IS NULL OR opens[heading_at] IS NULL OR inners[heading_at] IS NULL OR inners[heading_at] <= opens[heading_at] THEN
        CONTINUE;
      END IF;
      visible := btrim(regexp_replace(regexp_replace(regexp_replace(regexp_replace(convert_from(substring(convert_to(html, 'UTF8') FROM opens[heading_at] + 1 FOR inners[heading_at] - opens[heading_at]), 'UTF8'), '<!--.*?-->', ' ', 'gs'), '<!--.*$', ' ', 'g'), '<[^>]+>', ' ', 'g'), '\s+', ' ', 'g'));
      IF visible !~ '§\s*(10|2|3|4|5)(?!\d)' THEN
        CONTINUE;
      END IF;
      num := substring(visible FROM '§\s*(10|2|3|4|5)(?!\d)')::integer;
      sec_end := octet_length(convert_to(html, 'UTF8'));
      FOR j IN i + 1..total LOOP
        IF names[j] = 'h2' AND classes[j] ~ '(^|\s)onlyscreenreader($|\s)' AND NOT j = ANY(blocked_ids) THEN
          sec_end := starts[j];
          EXIT;
        END IF;
      END LOOP;
      sections := sections || jsonb_build_array(jsonb_build_object('number', num, 'start', starts[i], 'end', sec_end));
      IF jsonb_array_length(sections) > 30 THEN
        RAISE EXCEPTION 'PASSAGE_SEARCH_LIMIT' USING ERRCODE = 'P0001';
      END IF;
    END LOOP;
    rules := '[]'::jsonb;
    FOREACH num IN ARRAY ARRAY[2, 3, 4, 5, 10] LOOP
      sec_start := NULL;
      SELECT count(*) INTO accepted FROM jsonb_array_elements(sections) AS section_row WHERE (section_row->>'number')::integer = num;
      IF accepted = 1 THEN
        SELECT (section_row->>'start')::integer, (section_row->>'end')::integer INTO sec_start, sec_end
        FROM jsonb_array_elements(sections) AS section_row WHERE (section_row->>'number')::integer = num;
        region := convert_from(substring(convert_to(html, 'UTF8') FROM sec_start + 1 FOR sec_end - sec_start), 'UTF8');
      END IF;
      IF num = 2 THEN
        span := NULL;
        IF sec_start IS NOT NULL AND position('(2)' IN region) > 0 THEN
          rel := position('(2)' IN region);
          body := substring(region FROM rel + 3);
          scan := regexp_instr(body, '\([123]\)');
          body := CASE WHEN scan = 0 THEN substring(region FROM rel) ELSE substring(region FROM rel FOR 3 + scan - 1) END;
          item := (regexp_match(body, '(?is)<li[^>]*>.*?</li>'))[1];
          IF item IS NOT NULL THEN
            visible := lower(btrim(regexp_replace(regexp_replace(regexp_replace(regexp_replace(item, '<!--.*?-->', ' ', 'gs'), '<!--.*$', ' ', 'g'), '<[^>]+>', ' ', 'g'), '\s+', ' ', 'g')));
            IF visible ~ 'meldepflicht gilt nicht für eine unterkunft von höchstens drei tagen'
               AND NOT (position('ausnahme' IN visible) > 0 AND official_v3_at_private.sentence_negated_v3(substring(visible FROM position('ausnahme' IN visible)))) THEN
              rel := position(item IN region);
              byte_start := sec_start + octet_length(convert_to(substring(region FROM 1 FOR rel - 1), 'UTF8'));
              byte_end := byte_start + octet_length(convert_to(item, 'UTF8'));
              span := jsonb_build_object('startOffset', byte_start, 'endOffset', byte_end, 'bytes', byte_end - byte_start, 'sha256', encode(pg_catalog.sha256(substring(convert_to(html, 'UTF8') FROM byte_start + 1 FOR byte_end - byte_start)), 'hex'));
            END IF;
          END IF;
        END IF;
        rules := rules || jsonb_build_array(official_v3_at_private.structural_rule_v3('k5_01_s2_three_day_exception', CASE WHEN span IS NULL THEN 'FAIL' ELSE 'HOLD' END, '§ 2', CASE WHEN span IS NULL THEN '[]'::jsonb ELSE jsonb_build_array(span) END, CASE WHEN span IS NULL THEN 'none' ELSE 'single' END));
      ELSIF num = 3 THEN
        span := NULL;
        IF sec_start IS NOT NULL AND position('(1)' IN region) > 0 THEN
          rel := position('(1)' IN region);
          body := substring(region FROM rel + 3);
          scan := regexp_instr(body, '\([123]\)');
          body := CASE WHEN scan = 0 THEN substring(region FROM rel) ELSE substring(region FROM rel FOR 3 + scan - 1) END;
          visible := lower(regexp_replace(regexp_replace(body, '<!--.*?-->', ' ', 'gs'), '<!--.*$', ' ', 'g'));
          IF visible ~ 'anmeldung erfolgt innerhalb dreier tage nach der unterkunftnahme' AND NOT official_v3_at_private.sentence_negated_v3(visible) THEN
            byte_start := sec_start + octet_length(convert_to(substring(region FROM 1 FOR rel - 1), 'UTF8'));
            byte_end := byte_start + octet_length(convert_to(body, 'UTF8'));
            span := jsonb_build_object('startOffset', byte_start, 'endOffset', byte_end, 'bytes', byte_end - byte_start, 'sha256', encode(pg_catalog.sha256(substring(convert_to(html, 'UTF8') FROM byte_start + 1 FOR byte_end - byte_start)), 'hex'));
          END IF;
        END IF;
        rules := rules || jsonb_build_array(official_v3_at_private.structural_rule_v3('k5_01_s3_registration_deadline', CASE WHEN span IS NULL THEN 'FAIL' ELSE 'HOLD' END, '§ 3', CASE WHEN span IS NULL THEN '[]'::jsonb ELSE jsonb_build_array(span) END, CASE WHEN span IS NULL THEN 'none' ELSE 'single' END));
      ELSIF num = 4 THEN
        span := NULL;
        IF sec_start IS NOT NULL AND position('(1)' IN region) > 0 THEN
          rel := position('(1)' IN region);
          body := substring(region FROM rel + 3);
          scan := regexp_instr(body, '\([123]\)');
          body := CASE WHEN scan = 0 THEN substring(region FROM rel) ELSE substring(region FROM rel FOR 3 + scan - 1) END;
          visible := lower(body);
          IF visible ~ 'abmeldung erfolgt innerhalb dreier tage vor oder nach der aufgabe der unterkunft' AND NOT official_v3_at_private.sentence_negated_v3(visible) THEN
            byte_start := sec_start + octet_length(convert_to(substring(region FROM 1 FOR rel - 1), 'UTF8'));
            byte_end := byte_start + octet_length(convert_to(body, 'UTF8'));
            span := jsonb_build_object('startOffset', byte_start, 'endOffset', byte_end, 'bytes', byte_end - byte_start, 'sha256', encode(pg_catalog.sha256(substring(convert_to(html, 'UTF8') FROM byte_start + 1 FOR byte_end - byte_start)), 'hex'));
          END IF;
        END IF;
        rules := rules || jsonb_build_array(official_v3_at_private.structural_rule_v3('k5_01_s4_deregistration_deadline', CASE WHEN span IS NULL THEN 'FAIL' ELSE 'HOLD' END, '§ 4', CASE WHEN span IS NULL THEN '[]'::jsonb ELSE jsonb_build_array(span) END, CASE WHEN span IS NULL THEN 'none' ELSE 'single' END));
      ELSIF num = 5 THEN
        spans := '[]'::jsonb;
        IF sec_start IS NOT NULL THEN
          FOREACH item IN ARRAY ARRAY['(1)', '(2)', '(3)'] LOOP
            rel := position(item IN region);
            IF rel > 0 THEN
              body := substring(region FROM rel + char_length(item));
              scan := regexp_instr(body, '\([123]\)');
              body := CASE WHEN scan = 0 THEN substring(region FROM rel) ELSE substring(region FROM rel FOR char_length(item) + scan - 1) END;
              byte_start := sec_start + octet_length(convert_to(substring(region FROM 1 FOR rel - 1), 'UTF8'));
              byte_end := byte_start + octet_length(convert_to(body, 'UTF8'));
              spans := spans || jsonb_build_array(jsonb_build_object('marker', item, 'text', lower(body), 'startOffset', byte_start, 'endOffset', byte_end, 'bytes', byte_end - byte_start, 'sha256', encode(pg_catalog.sha256(substring(convert_to(html, 'UTF8') FROM byte_start + 1 FOR byte_end - byte_start)), 'hex')));
            END IF;
          END LOOP;
        END IF;
        visible := coalesce((SELECT s->>'text' FROM jsonb_array_elements(spans) s WHERE s->>'marker' = '(1)' LIMIT 1), '');
        body := coalesce((SELECT s->>'text' FROM jsonb_array_elements(spans) s WHERE s->>'marker' = '(2)' LIMIT 1), '');
        item := regexp_replace(regexp_replace(coalesce((SELECT s->>'text' FROM jsonb_array_elements(spans) s WHERE s->>'marker' = '(3)' LIMIT 1), ''), '<!--.*?-->', ' ', 'gs'), '<!--.*$', ' ', 'g');
        scan := CASE WHEN item ~ 'gruppe von acht gästen mit einem reiseleiter und einer sammelliste samt bestätigung bleibt höchstens zwei wochen gemeinsam im selben betrieb' THEN 1 ELSE 0 END;
        rules := rules || jsonb_build_array(
          official_v3_at_private.structural_rule_v3('k5_01_s5_lodging_24_hours', CASE WHEN visible ~ 'meldung erfolgt unverzüglich, spätestens innerhalb von 24 stunden nach dem eintreffen' AND NOT official_v3_at_private.sentence_negated_v3(visible) THEN 'HOLD' ELSE 'FAIL' END, '§ 5', CASE WHEN visible ~ 'meldung erfolgt unverzüglich, spätestens innerhalb von 24 stunden nach dem eintreffen' AND NOT official_v3_at_private.sentence_negated_v3(visible) THEN jsonb_build_array((SELECT s - 'marker' - 'text' FROM jsonb_array_elements(spans) s WHERE s->>'marker' = '(1)')) ELSE '[]'::jsonb END, CASE WHEN visible ~ 'meldung erfolgt unverzüglich, spätestens innerhalb von 24 stunden nach dem eintreffen' AND NOT official_v3_at_private.sentence_negated_v3(visible) THEN 'single' ELSE 'none' END),
          official_v3_at_private.structural_rule_v3('k5_01_s5_over_two_months', CASE WHEN body ~ 'zusatzmeldung ist bei einem aufenthalt über zwei monate spätestens am dritten tag zu erstatten' AND NOT official_v3_at_private.sentence_negated_v3(body) THEN 'HOLD' ELSE 'FAIL' END, '§ 5', CASE WHEN body ~ 'zusatzmeldung ist bei einem aufenthalt über zwei monate spätestens am dritten tag zu erstatten' AND NOT official_v3_at_private.sentence_negated_v3(body) THEN jsonb_build_array((SELECT s - 'marker' - 'text' FROM jsonb_array_elements(spans) s WHERE s->>'marker' = '(2)')) ELSE '[]'::jsonb END, CASE WHEN body ~ 'zusatzmeldung ist bei einem aufenthalt über zwei monate spätestens am dritten tag zu erstatten' AND NOT official_v3_at_private.sentence_negated_v3(body) THEN 'single' ELSE 'none' END),
          official_v3_at_private.structural_rule_v3('k5_01_s5_family', CASE WHEN item ~ 'mindestens ein gast meldet sich und nennt die verlangten daten der mitreisenden' AND position('ohne weitere voraussetzung' IN item) = 0 THEN 'HOLD' ELSE 'FAIL' END, '§ 5', CASE WHEN item ~ 'mindestens ein gast meldet sich und nennt die verlangten daten der mitreisenden' AND position('ohne weitere voraussetzung' IN item) = 0 THEN jsonb_build_array((SELECT s - 'marker' - 'text' FROM jsonb_array_elements(spans) s WHERE s->>'marker' = '(3)')) ELSE '[]'::jsonb END, CASE WHEN item ~ 'mindestens ein gast meldet sich und nennt die verlangten daten der mitreisenden' AND position('ohne weitere voraussetzung' IN item) = 0 THEN 'single' ELSE 'none' END),
          official_v3_at_private.structural_rule_v3('k5_01_s5_group', CASE WHEN scan = 1 THEN 'HOLD' ELSE 'FAIL' END, '§ 5', CASE WHEN scan = 1 THEN jsonb_build_array((SELECT s - 'marker' - 'text' FROM jsonb_array_elements(spans) s WHERE s->>'marker' = '(3)')) ELSE '[]'::jsonb END, CASE WHEN scan = 1 THEN 'single' ELSE 'none' END)
        );
      ELSE
        spans := '[]'::jsonb;
        IF sec_start IS NOT NULL THEN
          FOREACH item IN ARRAY ARRAY['(1)', '(2)'] LOOP
            rel := position(item IN region);
            body := NULL;
            IF rel > 0 THEN
              body := substring(region FROM rel + char_length(item));
              scan := regexp_instr(body, '\([123]\)');
              body := CASE WHEN scan = 0 THEN substring(region FROM rel) ELSE substring(region FROM rel FOR char_length(item) + scan - 1) END;
            END IF;
            visible := lower(coalesce(body, ''));
            blocked := CASE item
              WHEN '(1)' THEN visible ~ 'betreiber führt das verzeichnis' AND NOT official_v3_at_private.sentence_negated_v3(visible)
              ELSE visible ~ 'verzeichnis ist sieben jahre aufzubewahren' AND NOT official_v3_at_private.sentence_negated_v3(visible)
            END;
            IF blocked AND body IS NOT NULL THEN
              byte_start := sec_start + octet_length(convert_to(substring(region FROM 1 FOR rel - 1), 'UTF8'));
              byte_end := byte_start + octet_length(convert_to(body, 'UTF8'));
              spans := spans || jsonb_build_array(jsonb_build_object('startOffset', byte_start, 'endOffset', byte_end, 'bytes', byte_end - byte_start, 'sha256', encode(pg_catalog.sha256(substring(convert_to(html, 'UTF8') FROM byte_start + 1 FOR byte_end - byte_start)), 'hex')));
            END IF;
          END LOOP;
        END IF;
        rules := rules || jsonb_build_array(official_v3_at_private.structural_rule_v3('k5_01_s10_operator_register', CASE WHEN jsonb_array_length(spans) = 2 THEN 'HOLD' ELSE 'FAIL' END, '§ 10', CASE WHEN jsonb_array_length(spans) = 2 THEN spans ELSE '[]'::jsonb END, CASE WHEN jsonb_array_length(spans) = 2 THEN 'parts' ELSE 'none' END));
      END IF;
    END LOOP;
    RETURN rules;
  END IF;

  IF evidence = 'K5-02' THEN
    spans := '[]'::jsonb;
    FOREACH item IN ARRAY ARRAY['Fristen|ZuständigeStelle|Unterkunftnahme|drei Tage', 'Verfahrensablauf|ErforderlicheUnterlagen|Meldezettel|Unterschrift', 'Kosten|ZusätzlicheInformationen|gebührenfrei|'] LOOP
      accepted := 0;
      heading_at := NULL;
      FOR i IN 1..total LOOP
        IF names[i] = 'h2' AND ids[i] = split_part(item, '|', 1) AND NOT i = ANY(blocked_ids) THEN
          accepted := accepted + 1;
          heading_at := i;
        END IF;
      END LOOP;
      affirmed := 0;
      div_at := NULL;
      FOR i IN 1..total LOOP
        IF names[i] = 'h2' AND ids[i] = split_part(item, '|', 2) AND NOT i = ANY(blocked_ids) THEN
          affirmed := affirmed + 1;
          div_at := i;
        END IF;
      END LOOP;
      IF accepted <> 1 OR affirmed <> 1 OR starts[div_at] <= starts[heading_at] OR opens[heading_at] IS NULL OR opens[heading_at] >= starts[div_at] THEN
        RETURN jsonb_build_array(official_v3_at_private.structural_rule_v3('k5_02_section_absent', 'FAIL', 'Anmeldung eines neuen Hauptwohnsitzes oder Nebenwohnsitzes', '[]'::jsonb, 'none'));
      END IF;
      visible := btrim(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(convert_from(substring(convert_to(html, 'UTF8') FROM opens[heading_at] + 1 FOR starts[div_at] - opens[heading_at]), 'UTF8'), '<!--.*?-->', ' ', 'gs'), '<!--.*$', ' ', 'g'), '<script\s*[^>]*>.*?</script>', ' ', 'gis'), '<[^>]+>', ' ', 'g'), '\s+', ' ', 'g'));
      IF (split_part(item, '|', 1) = 'Fristen' AND (lower(visible) !~ 'meldezeit beginnt mit der unterkunftnahme und beträgt drei tage' OR official_v3_at_private.sentence_negated_v3(visible)))
         OR (split_part(item, '|', 1) = 'Verfahrensablauf' AND (lower(visible) !~ 'meldezettel mit unterschrift' OR official_v3_at_private.sentence_negated_v3(visible)))
         OR (split_part(item, '|', 1) = 'Kosten' AND (lower(visible) !~ 'anmeldung ist gebührenfrei' OR official_v3_at_private.sentence_negated_v3(visible))) THEN
        RETURN jsonb_build_array(official_v3_at_private.structural_rule_v3('k5_02_section_absent', 'FAIL', 'Anmeldung eines neuen Hauptwohnsitzes oder Nebenwohnsitzes', '[]'::jsonb, 'none'));
      END IF;
      byte_start := opens[heading_at];
      byte_end := starts[div_at];
      spans := spans || jsonb_build_array(jsonb_build_object('startOffset', byte_start, 'endOffset', byte_end, 'bytes', byte_end - byte_start, 'sha256', encode(pg_catalog.sha256(substring(convert_to(html, 'UTF8') FROM byte_start + 1 FOR byte_end - byte_start)), 'hex')));
    END LOOP;
    RETURN jsonb_build_array(official_v3_at_private.structural_rule_v3('k5_02_fee_free_registration_sentence', 'HOLD', 'Anmeldung eines neuen Hauptwohnsitzes oder Nebenwohnsitzes', spans, 'parts'));
  END IF;

  IF evidence = 'K5-03' THEN
    accepted := 0;
    div_at := NULL;
    FOR i IN 1..total LOOP
      IF names[i] = 'div' AND ids[i] = 'content' AND ends[i] IS NOT NULL THEN
        accepted := accepted + 1;
        div_at := i;
      END IF;
    END LOOP;
    heading_at := NULL;
    IF accepted = 1 THEN
      FOR i IN 1..total LOOP
        IF names[i] = 'h1' AND starts[i] > starts[div_at] AND starts[i] < ends[div_at] THEN
          visible := btrim(regexp_replace(regexp_replace(regexp_replace(regexp_replace(CASE WHEN opens[i] IS NULL OR inners[i] IS NULL OR inners[i] <= opens[i] THEN '' ELSE convert_from(substring(convert_to(html, 'UTF8') FROM opens[i] + 1 FOR inners[i] - opens[i]), 'UTF8') END, '<!--.*?-->', ' ', 'gs'), '<!--.*$', ' ', 'g'), '<[^>]+>', ' ', 'g'), '\s+', ' ', 'g'));
          IF position('Fremdenverkehrsabgabe' IN visible) > 0 AND position('Meldepflicht' IN visible) > 0 THEN
            heading_at := i;
          END IF;
        END IF;
      END LOOP;
    END IF;
    IF accepted <> 1 OR heading_at IS NULL THEN
      RETURN jsonb_build_array(official_v3_at_private.structural_rule_v3('k5_03_section_absent', 'FAIL', 'div#content', '[]'::jsonb, 'none'));
    END IF;
    sections := '[]'::jsonb;
    negated_count := 0;
    FOR i IN 1..total LOOP
      IF names[i] IN ('p', 'li') AND NOT i = ANY(blocked_ids) AND starts[i] > starts[div_at] AND starts[i] < ends[div_at] AND ends[i] IS NOT NULL AND opens[i] IS NOT NULL AND inners[i] IS NOT NULL AND inners[i] > opens[i] THEN
        visible := btrim(regexp_replace(regexp_replace(regexp_replace(regexp_replace(convert_from(substring(convert_to(html, 'UTF8') FROM opens[i] + 1 FOR inners[i] - opens[i]), 'UTF8'), '<!--.*?-->', ' ', 'gs'), '<!--.*$', ' ', 'g'), '<[^>]+>', ' ', 'g'), '\s+', ' ', 'g'));
        IF names[i] = 'p' AND position('Ortstaxe' IN visible) > 0 AND lower(visible) ~ 'österreichweit|bundesweit|bundesländer|ganz(e[sn]?)? österreich|für ganz österreich|in österreich gilt|einheitlich in österreich' AND NOT official_v3_at_private.sentence_negated_v3(visible) THEN
          negated_count := negated_count + 1;
        END IF;
        item := CASE
          WHEN lower(visible) ~ 'verzeichnis ist elektronisch zu führen' AND NOT official_v3_at_private.sentence_negated_v3(visible) THEN 'electronic'
          WHEN lower(visible) ~ 'registrierung erfolgt spätestens nach 24 stunden' AND NOT official_v3_at_private.sentence_negated_v3(visible) THEN 'hours'
          WHEN lower(visible) ~ 'abmeldung erfolgt bei der abreise' AND NOT official_v3_at_private.sentence_negated_v3(visible) THEN 'departure'
          WHEN lower(visible) ~ 'ortstaxe von wien ist hier erläutert' AND lower(visible) !~ '(auch|sowie|ebenfalls)[[:space:]]+in[[:space:]]+' AND NOT official_v3_at_private.sentence_negated_v3(visible) AND lower(visible) !~ 'österreichweit|bundesweit|bundesländer|ganz(e[sn]?)? österreich|für ganz österreich|in österreich gilt|einheitlich in österreich' THEN 'local'
          ELSE NULL
        END;
        IF item IS NOT NULL THEN
          sections := sections || jsonb_build_array(jsonb_build_object('kind', item, 'startOffset', starts[i], 'endOffset', ends[i], 'bytes', ends[i] - starts[i], 'sha256', encode(pg_catalog.sha256(substring(convert_to(html, 'UTF8') FROM starts[i] + 1 FOR ends[i] - starts[i])), 'hex')));
        END IF;
      END IF;
    END LOOP;
    RETURN jsonb_build_array(
      official_v3_at_private.structural_rule_v3('k5_03_guest_register_duty', CASE WHEN (SELECT count(*) FROM jsonb_array_elements(sections) s WHERE s->>'kind' = 'electronic') = 1 THEN 'HOLD' ELSE 'FAIL' END, 'div#content', CASE WHEN (SELECT count(*) FROM jsonb_array_elements(sections) s WHERE s->>'kind' = 'electronic') = 1 THEN jsonb_build_array((SELECT s - 'kind' FROM jsonb_array_elements(sections) s WHERE s->>'kind' = 'electronic')) ELSE '[]'::jsonb END, CASE WHEN (SELECT count(*) FROM jsonb_array_elements(sections) s WHERE s->>'kind' = 'electronic') = 1 THEN 'single' ELSE 'none' END),
      official_v3_at_private.structural_rule_v3('k5_03_registration_24_hours', CASE WHEN (SELECT count(*) FROM jsonb_array_elements(sections) s WHERE s->>'kind' = 'hours') = 1 THEN 'HOLD' ELSE 'FAIL' END, 'div#content', CASE WHEN (SELECT count(*) FROM jsonb_array_elements(sections) s WHERE s->>'kind' = 'hours') = 1 THEN jsonb_build_array((SELECT s - 'kind' FROM jsonb_array_elements(sections) s WHERE s->>'kind' = 'hours')) ELSE '[]'::jsonb END, CASE WHEN (SELECT count(*) FROM jsonb_array_elements(sections) s WHERE s->>'kind' = 'hours') = 1 THEN 'single' ELSE 'none' END),
      official_v3_at_private.structural_rule_v3('k5_03_departure', CASE WHEN (SELECT count(*) FROM jsonb_array_elements(sections) s WHERE s->>'kind' = 'departure') = 1 THEN 'HOLD' ELSE 'FAIL' END, 'div#content', CASE WHEN (SELECT count(*) FROM jsonb_array_elements(sections) s WHERE s->>'kind' = 'departure') = 1 THEN jsonb_build_array((SELECT s - 'kind' FROM jsonb_array_elements(sections) s WHERE s->>'kind' = 'departure')) ELSE '[]'::jsonb END, CASE WHEN (SELECT count(*) FROM jsonb_array_elements(sections) s WHERE s->>'kind' = 'departure') = 1 THEN 'single' ELSE 'none' END),
      official_v3_at_private.structural_rule_v3(CASE WHEN negated_count > 0 THEN 'k5_03_ortstaxe_national_scope' ELSE 'k5_03_ortstaxe_sentence' END, CASE WHEN negated_count = 0 AND (SELECT count(*) FROM jsonb_array_elements(sections) s WHERE s->>'kind' = 'local') = 1 THEN 'HOLD' ELSE 'FAIL' END, 'div#content', CASE WHEN negated_count = 0 AND (SELECT count(*) FROM jsonb_array_elements(sections) s WHERE s->>'kind' = 'local') = 1 THEN jsonb_build_array((SELECT s - 'kind' FROM jsonb_array_elements(sections) s WHERE s->>'kind' = 'local')) ELSE '[]'::jsonb END, CASE WHEN negated_count = 0 AND (SELECT count(*) FROM jsonb_array_elements(sections) s WHERE s->>'kind' = 'local') = 1 THEN 'single' ELSE 'none' END)
    );
  END IF;

  IF evidence = 'K6-01' THEN
    accepted := 0;
    heading_at := NULL;
    affirmed := 0;
    div_at := NULL;
    FOR i IN 1..total LOOP
      IF names[i] = 'h2' AND ids[i] = 'header-einreise-sktv4d' AND NOT i = ANY(blocked_ids) THEN
        accepted := accepted + 1;
        heading_at := i;
      ELSIF names[i] = 'h2' AND ids[i] = 'header-aufenthalt-xquymn' AND NOT i = ANY(blocked_ids) THEN
        affirmed := affirmed + 1;
        div_at := i;
      END IF;
    END LOOP;
    IF accepted <> 1 OR affirmed <> 1 OR starts[div_at] <= starts[heading_at] THEN
      RETURN jsonb_build_array(official_v3_at_private.structural_rule_v3('k6_01_section_absent', 'FAIL', 'header-einreise-sktv4d', '[]'::jsonb, 'none'));
    END IF;
    sections := '[]'::jsonb;
    FOR i IN 1..total LOOP
      IF names[i] = 'p' AND NOT i = ANY(blocked_ids) AND starts[i] > starts[heading_at] AND starts[i] < starts[div_at] AND ends[i] IS NOT NULL THEN
        visible := btrim(regexp_replace(regexp_replace(regexp_replace(regexp_replace(CASE WHEN opens[i] IS NULL OR inners[i] IS NULL OR inners[i] <= opens[i] THEN '' ELSE convert_from(substring(convert_to(html, 'UTF8') FROM opens[i] + 1 FOR inners[i] - opens[i]), 'UTF8') END, '<!--.*?-->', ' ', 'gs'), '<!--.*$', ' ', 'g'), '<[^>]+>', ' ', 'g'), '\s+', ' ', 'g'));
        sections := sections || jsonb_build_array(jsonb_build_object('text', visible, 'startOffset', starts[i], 'endOffset', ends[i], 'bytes', ends[i] - starts[i], 'sha256', encode(pg_catalog.sha256(substring(convert_to(html, 'UTF8') FROM starts[i] + 1 FOR ends[i] - starts[i])), 'hex')));
      END IF;
    END LOOP;
    num := NULL;
    accepted := 0;
    negated_count := 0;
    affirmed := 0;
    FOR i IN 0..jsonb_array_length(sections) - 1 LOOP
      IF (sections->i->>'text') ~ 'Minderjährige \(bis 18 Jahre\)' THEN
        affirmed := affirmed + 1;
        IF (sections->i->>'text') ~ 'nicht empfohlen|gesetzlich verpflichtet|gesetzliche Pflicht' THEN
          negated_count := negated_count + 1;
        ELSIF lower(sections->i->>'text') ~ 'formlose einverständniserklärung wird empfohlen' AND lower(sections->i->>'text') ~ 'kopien werden beschrieben' AND lower(sections->i->>'text') !~ 'einverständniserklärung[^.]{0,80}pflicht' THEN
          accepted := accepted + 1;
          IF num IS NULL THEN
            num := i;
          END IF;
        END IF;
      END IF;
    END LOOP;
    IF accepted > 0 AND negated_count > 0 THEN
      RETURN jsonb_build_array(official_v3_at_private.structural_rule_v3('k6_01_minor_section_conflict', 'FAIL', 'header-einreise-sktv4d', '[]'::jsonb, 'none'));
    END IF;
    IF negated_count > 0 AND accepted = 0 THEN
      RETURN jsonb_build_array(official_v3_at_private.structural_rule_v3('k6_01_consent_negated_or_wrong_topic', 'FAIL', 'header-einreise-sktv4d', '[]'::jsonb, 'none'));
    END IF;
    IF accepted <> 1 OR num IS NULL OR num = 0 OR (sections->(num - 1)->>'text') !~ 'Reisedokument' THEN
      RETURN jsonb_build_array(official_v3_at_private.structural_rule_v3('k6_01_section_absent', 'FAIL', 'header-einreise-sktv4d', '[]'::jsonb, 'none'));
    END IF;
    RETURN jsonb_build_array(official_v3_at_private.structural_rule_v3('k6_01_minor_consent_passage', 'HOLD', 'header-einreise-sktv4d', jsonb_build_array((sections->(num - 1)) - 'text', (sections->num) - 'text'), 'parts'));
  END IF;

  IF evidence = 'K6-02' THEN
    accepted := 0;
    div_at := NULL;
    FOR i IN 1..total LOOP
      IF names[i] = 'div' AND ids[i] = 'anx_VII' AND ends[i] IS NOT NULL THEN
        heading_at := NULL;
        FOR j IN 1..total LOOP
          IF names[j] = 'p' AND classes[j] ~ '(^|\s)title-annex-1($|\s)' AND starts[j] > starts[i] AND starts[j] < ends[i] AND opens[j] IS NOT NULL AND inners[j] IS NOT NULL AND inners[j] > opens[j] THEN
            visible := btrim(regexp_replace(regexp_replace(regexp_replace(regexp_replace(convert_from(substring(convert_to(html, 'UTF8') FROM opens[j] + 1 FOR inners[j] - opens[j]), 'UTF8'), '<!--.*?-->', ' ', 'gs'), '<!--.*$', ' ', 'g'), '<[^>]+>', ' ', 'g'), '\s+', ' ', 'g'));
            IF visible ~ 'ANNEX VII' THEN
              heading_at := j;
            END IF;
          END IF;
        END LOOP;
        IF heading_at IS NOT NULL THEN
          accepted := accepted + 1;
          div_at := i;
        END IF;
      END IF;
    END LOOP;
    spans := '[]'::jsonb;
    IF accepted = 1 THEN
      FOREACH item IN ARRAY ARRAY['1', '2', '3'] LOOP
        affirmed := 0;
        heading_at := NULL;
        FOR i IN 1..total LOOP
          IF names[i] = 'p' AND classes[i] ~ '(^|\s)norm($|\s)' AND NOT i = ANY(blocked_ids) AND starts[i] > starts[div_at] AND starts[i] < ends[div_at] AND ends[i] IS NOT NULL AND opens[i] IS NOT NULL AND inners[i] IS NOT NULL AND inners[i] > opens[i] THEN
            visible := lower(btrim(regexp_replace(regexp_replace(regexp_replace(regexp_replace(convert_from(substring(convert_to(html, 'UTF8') FROM opens[i] + 1 FOR inners[i] - opens[i]), 'UTF8'), '<!--.*?-->', ' ', 'gs'), '<!--.*$', ' ', 'g'), '<[^>]+>', ' ', 'g'), '\s+', ' ', 'g')));
            IF visible ~ ('^6[.]' || item || '(?![0-9A-Za-z])') THEN
              affirmed := affirmed + 1;
              heading_at := i;
            END IF;
          END IF;
        END LOOP;
        IF affirmed = 1 THEN
          visible := lower(btrim(regexp_replace(regexp_replace(regexp_replace(regexp_replace(convert_from(substring(convert_to(html, 'UTF8') FROM opens[heading_at] + 1 FOR inners[heading_at] - opens[heading_at]), 'UTF8'), '<!--.*?-->', ' ', 'gs'), '<!--.*$', ' ', 'g'), '<[^>]+>', ' ', 'g'), '\s+', ' ', 'g')));
          blocked := visible !~ 'does not apply|shall not|is not required|not be checked|not checked' AND CASE item
            WHEN '1' THEN visible ~ 'accompanied minors at the external border'
            WHEN '2' THEN visible ~ 'custody of the accompanying person'
            ELSE visible ~ 'unaccompanied minors are checked so that they do not leave against the will'
          END;
          IF blocked THEN
            spans := spans || jsonb_build_array(jsonb_build_object('startOffset', starts[heading_at], 'endOffset', ends[heading_at], 'bytes', ends[heading_at] - starts[heading_at], 'sha256', encode(pg_catalog.sha256(substring(convert_to(html, 'UTF8') FROM starts[heading_at] + 1 FOR ends[heading_at] - starts[heading_at])), 'hex')));
          END IF;
        END IF;
      END LOOP;
    END IF;
    norm := official_v3_at_private.normalize_official_html_v3(html);
    sentence := NULL;
    accepted := 0;
    scan := 1;
    LOOP
      rel := position('Article 32' IN substring(norm FROM scan));
      EXIT WHEN rel = 0;
      rel := scan + rel - 1;
      scan := rel + char_length('Article 32');
      IF NOT ((rel = 1 OR substring(norm FROM rel - 1 FOR 1) IN (' ', chr(10)))
              AND coalesce(substring(norm FROM rel + char_length('Article 32') FOR 1), ' ') !~ '[0-9A-Za-zÄÖÜäöü_]'
              AND official_v3_at_private.bounded_mark_class_v3(norm, rel, char_length('Article 32')) = 'real') THEN
        CONTINUE;
      END IF;
      region := substring(norm FROM rel);
      IF position(' Article 33' IN substring(region FROM char_length('Article 32') + 1)) > 0 THEN
        region := substring(region FROM 1 FOR char_length('Article 32') + position(' Article 33' IN substring(region FROM char_length('Article 32') + 1)) - 1);
      END IF;
      SELECT count(*) INTO affirmed FROM unnest(official_v3_at_private.split_sentences_v3(region)) AS sentence_row
      WHERE official_v3_at_private.token_in_v3(sentence_row, 'internal borders') AND official_v3_at_private.token_in_v3(sentence_row, 'reintroduced') AND official_v3_at_private.token_in_v3(sentence_row, 'apply') AND NOT official_v3_at_private.sentence_negated_v3(sentence_row);
      SELECT count(*) INTO negated_count FROM unnest(official_v3_at_private.split_sentences_v3(region)) AS sentence_row
      WHERE official_v3_at_private.token_in_v3(sentence_row, 'internal borders') AND official_v3_at_private.token_in_v3(sentence_row, 'reintroduced') AND official_v3_at_private.token_in_v3(sentence_row, 'apply') AND official_v3_at_private.sentence_negated_v3(sentence_row);
      IF affirmed = 1 AND negated_count = 0 THEN
        SELECT sentence_row INTO item FROM unnest(official_v3_at_private.split_sentences_v3(region)) AS sentence_row
        WHERE official_v3_at_private.token_in_v3(sentence_row, 'internal borders') AND official_v3_at_private.token_in_v3(sentence_row, 'reintroduced') AND official_v3_at_private.token_in_v3(sentence_row, 'apply') AND NOT official_v3_at_private.sentence_negated_v3(sentence_row)
        LIMIT 1;
        accepted := accepted + 1;
        sentence := item;
      END IF;
    END LOOP;
    IF accepted > 1 THEN
      RETURN jsonb_build_array(official_v3_at_private.structural_rule_v3('k6_02_section_ambiguous', 'FAIL', 'Annex VII', '[]'::jsonb, 'none'));
    END IF;
    article_at := CASE WHEN sentence IS NULL THEN 0 ELSE position(sentence IN html) END;
    IF sentence IS NOT NULL AND article_at > 0 AND position(sentence IN substring(html FROM article_at + 1)) = 0 THEN
      span := jsonb_build_object(
        'startOffset', octet_length(convert_to(substring(html FROM 1 FOR article_at - 1), 'UTF8')),
        'endOffset', octet_length(convert_to(substring(html FROM 1 FOR article_at + char_length(sentence) - 1), 'UTF8')),
        'bytes', octet_length(convert_to(sentence, 'UTF8')),
        'sha256', encode(pg_catalog.sha256(convert_to(sentence, 'UTF8')), 'hex'));
    ELSE
      span := NULL;
    END IF;
    RETURN jsonb_build_array(
      official_v3_at_private.structural_rule_v3('k6_02_annex_vii_points_6_1_to_6_3', CASE WHEN jsonb_array_length(spans) = 3 THEN 'HOLD' ELSE 'FAIL' END, 'Annex VII', CASE WHEN jsonb_array_length(spans) = 3 THEN spans ELSE '[]'::jsonb END, CASE WHEN jsonb_array_length(spans) = 3 THEN 'parts' ELSE 'none' END),
      official_v3_at_private.structural_rule_v3('k6_02_article_32_internal_borders', CASE WHEN span IS NULL THEN 'FAIL' ELSE 'HOLD' END, 'Article 32', CASE WHEN span IS NULL THEN '[]'::jsonb ELSE jsonb_build_array(span) END, CASE WHEN span IS NULL THEN 'none' ELSE 'single' END)
    );
  END IF;
  RETURN jsonb_build_array(official_v3_at_private.structural_rule_v3('evidence_not_in_passage_contract', 'FAIL', NULL, '[]'::jsonb, 'none'));
END
$logic$;
REVOKE ALL ON FUNCTION official_v3_at_private.structural_rules_v3(text, text, text[], text[], text[], integer[], integer[], integer[], integer[], integer[]) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION official_v3_at_private.structural_verdict_v3(p_html text, p_evidence text)
RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog AS $struct$
DECLARE
  html text := coalesce(p_html, '');
  pos integer := 1;
  rel integer;
  abs integer;
  tag text;
  closing boolean;
  name text;
  attrs text;
  n integer := 0;
  stack integer[] := ARRAY[]::integer[];
  names text[] := ARRAY[]::text[];
  ids text[] := ARRAY[]::text[];
  classes text[] := ARRAY[]::text[];
  starts integer[] := ARRAY[]::integer[];
  opens integer[] := ARRAY[]::integer[];
  inners integer[] := ARRAY[]::integer[];
  ends integer[] := ARRAY[]::integer[];
  parents integer[] := ARRAY[]::integer[];
  i integer;
  rules jsonb := '[]'::jsonb;
  gap text;
  located text;
  passage text;
BEGIN
  IF octet_length(convert_to(html, 'UTF8')) > 8388608 THEN
    RAISE EXCEPTION 'PASSAGE_SEARCH_LIMIT' USING ERRCODE = 'P0001';
  END IF;
  WHILE pos <= char_length(html) LOOP
    rel := position('<' IN substring(html FROM pos));
    EXIT WHEN rel = 0;
    abs := pos + rel - 1;
    IF substring(html FROM abs FOR 4) = '<!--' THEN
      rel := position('-->' IN substring(html FROM abs + 4));
      IF rel = 0 THEN
        EXIT;
      END IF;
      pos := abs + 4 + rel - 1 + 3;
      CONTINUE;
    END IF;
    rel := position('>' IN substring(html FROM abs));
    EXIT WHEN rel = 0;
    tag := substring(html FROM abs FOR rel);
    IF tag !~ '^</?[A-Za-z]' THEN
      pos := abs + 1;
      CONTINUE;
    END IF;
    n := n + 1;
    IF n > 500000 THEN
      RAISE EXCEPTION 'PASSAGE_SEARCH_LIMIT' USING ERRCODE = 'P0001';
    END IF;
    closing := substring(tag FROM 2 FOR 1) = '/';
    name := lower((regexp_match(tag, '^</?([A-Za-z][A-Za-z0-9:-]*)'))[1]);
    IF NOT closing AND name IN ('script', 'style') THEN
      rel := position(('</' || name) IN lower(substring(html FROM abs)));
      IF rel = 0 THEN
        EXIT;
      END IF;
      pos := abs + rel - 1;
      rel := position('>' IN substring(html FROM pos));
      IF rel = 0 THEN
        EXIT;
      END IF;
      pos := pos + rel;
      CONTINUE;
    END IF;
    IF closing THEN
      name := lower((regexp_match(tag, '^</([A-Za-z][A-Za-z0-9:-]*)'))[1]);
      FOR i IN REVERSE coalesce(array_length(stack, 1), 0)..1 LOOP
        IF names[stack[i]] = name THEN
          inners[stack[i]] := octet_length(convert_to(substring(html FROM 1 FOR abs - 1), 'UTF8'));
          ends[stack[i]] := octet_length(convert_to(substring(html FROM 1 FOR abs + char_length(tag) - 1), 'UTF8'));
          stack := stack[1:i - 1];
          EXIT;
        END IF;
      END LOOP;
    ELSE
      name := lower((regexp_match(tag, '^<([A-Za-z][A-Za-z0-9:-]*)'))[1]);
      attrs := coalesce((regexp_match(tag, '^<[A-Za-z][A-Za-z0-9:-]*(.*)>'))[1], '');
      names := names || name;
      ids := ids || coalesce((regexp_match(attrs, 'id\s*=\s*"([^"]*)"'))[1], '');
      classes := classes || lower(coalesce((regexp_match(attrs, 'class\s*=\s*"([^"]*)"'))[1], ''));
      starts := starts || octet_length(convert_to(substring(html FROM 1 FOR abs - 1), 'UTF8'));
      opens := opens || octet_length(convert_to(substring(html FROM 1 FOR abs + char_length(tag) - 1), 'UTF8'));
      inners := inners || NULL;
      ends := ends || NULL;
      parents := parents || CASE WHEN coalesce(array_length(stack, 1), 0) = 0 THEN NULL ELSE stack[array_length(stack, 1)] END;
      IF attrs !~ '/\s*>$' AND name NOT IN ('area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr') THEN
        stack := stack || array_length(names, 1);
      END IF;
    END IF;
    pos := abs + char_length(tag);
  END LOOP;
  rules := official_v3_at_private.structural_rules_v3(html, p_evidence, names, ids, classes, starts, opens, inners, ends, parents);
  SELECT value->>'id' INTO gap FROM jsonb_array_elements(rules) WITH ORDINALITY AS listed(value, ord) WHERE value->>'status' = 'FAIL' ORDER BY ord LIMIT 1;
  IF gap IS NULL THEN
    gap := 'passage_identity_not_verified';
  END IF;
  passage := NULL;
  SELECT CASE WHEN count(*) = 0 THEN NULL ELSE encode(pg_catalog.sha256(convert_to(string_agg(canon, E'\n---\n' ORDER BY ord), 'UTF8')), 'hex') END
    INTO located
  FROM (
    SELECT ord, concat_ws(E'\n', 'passage-diagnostic-v1', value->>'id', value->>'status', coalesce(value->>'sectionId', '-'), value->>'location',
      (SELECT string_agg((item->>'startOffset') || ' ' || (item->>'endOffset') || ' ' || (item->>'sha256'), E'\n' ORDER BY span_ord)
       FROM jsonb_array_elements(value->'spans') WITH ORDINALITY AS spans(item, span_ord))) AS canon
    FROM jsonb_array_elements(rules) WITH ORDINALITY AS listed(value, ord)
    WHERE jsonb_array_length(coalesce(value->'spans', '[]'::jsonb)) > 0
  ) pieces;
  RETURN jsonb_build_object(
    'gap', gap,
    'legal', 'NOT_RUN',
    'failures', (SELECT coalesce(jsonb_agg(value->>'id' ORDER BY ord), '[]'::jsonb) FROM jsonb_array_elements(rules) WITH ORDINALITY AS listed(value, ord) WHERE value->>'status' = 'FAIL'),
    'passage', passage,
    'passageSha256', NULL,
    'approvalPin', NULL,
    'normalizationContract', 'official-html-v1',
    'contractVersion', 1,
    'originalIdentity', 'NOT_RUN',
    'originalUrl', NULL,
    'originalEdition', NULL,
    'originalRetrievedAt', NULL,
    'originalBytes', NULL,
    'originalSha256', NULL,
    'diagnosticRole', CASE WHEN located IS NULL THEN 'NOT_RUN' ELSE 'diagnostic_not_approval_pin' END,
    'diagnosticSha256', located,
    'rules', rules);
END
$struct$;
REVOKE ALL ON FUNCTION official_v3_at_private.structural_verdict_v3(text, text) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION official_v3_at_private.passage_rules_v3(p_html text, p_evidence text)
RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog AS $rules$
DECLARE
  text_norm text := official_v3_at_private.normalize_official_html_v3(p_html);
  rules jsonb := '[]'::jsonb;
  passages text[] := ARRAY[]::text[];
  found text;
  pair text;
  sentences text[];
  i integer;
  annex text;
  hits integer := 0;
  annex_hits integer := 0;
  scanned integer := 0;
  base integer := 1;
  rel integer;
  abs_at integer;
  article text;
  article_sentence text;
  point_one text;
  point_two text;
  point_three text;
  point_at integer;
  point_next integer;
  rest text;
  cut integer;
  at integer;
  gap text;
  passage text;
  located text;
BEGIN
  IF octet_length(convert_to(coalesce(p_html, ''), 'UTF8')) > 8388608
     OR octet_length(convert_to(text_norm, 'UTF8')) > 8388608 THEN
    RAISE EXCEPTION 'PASSAGE_SEARCH_LIMIT' USING ERRCODE = 'P0001';
  END IF;
  IF p_evidence IN ('K5-01', 'K5-02', 'K5-03', 'K6-01', 'K6-02', 'SYNTHETIC-BINDING-1', 'CONTRACT-PRESENTATION', 'BINDING-CANDIDATE') THEN
    DECLARE
      reason text := 'passage_binding_open';
      html text := coalesce(p_html, '');
      presented jsonb := NULL;
      slice bytea;
      part_a_at integer;
      part_b_at integer;
      expected_source text;
      expected_scope text;
    BEGIN
      IF p_evidence = 'BINDING-CANDIDATE' THEN
        DECLARE
          request jsonb := NULL;
          candidate jsonb := NULL;
          reason text := NULL;
          mode text := 'candidate';
          spans jsonb := '[]'::jsonb;
          catalog jsonb := '{"K5-01":{"bytes":282028,"sha256":"fb4f491945ff4ea3d0bc8665a853f4edc6857b48133b20e0958d2ba0b82ec855","sourceUrl":"https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&FassungVom=2026-11-28&Gesetzesnummer=10005799","editorialEdition":"2026-11-28","sqlRetrievedAt":"2026-11-28T22:51:46Z"},"K5-02":{"bytes":366035,"sha256":"8cafcdc946d8402093743e21d86dc5ce3dd4b55feaefe7d10c4646d0b217bee6","sourceUrl":"https://www.oesterreich.gv.at/de/themen/persoenliche_dokumente_und_bestaetigungen/an__abmeldung_des_wohnsitzes/Seite.1180200","editorialEdition":"2026-01-13","sqlRetrievedAt":"2026-11-28T22:51:47Z"},"K5-03":{"bytes":196844,"sha256":"253d47ae0123ad0967aa2c61474f238056631c9c59489fb5e91e304720e0282e","sourceUrl":"https://www.oesterreich.gv.at/de/themen/reisen_und_freizeit/reisen-und-ferien/7/Seite.2960407","editorialEdition":"2026-01-15","sqlRetrievedAt":"2026-11-28T22:51:47Z"},"K6-01":{"bytes":277931,"sha256":"18c3e07518d07886d947bd42d3929449ce618f72be2c4d8630514d0a4674dd4b","sourceUrl":"https://www.oesterreich.gv.at/de/themen/eu_und_international/reisen-in-der-eu-/Seite.2397001","editorialEdition":"2025-04-02","sqlRetrievedAt":"2026-11-28T22:51:48Z"},"K6-02":{"bytes":5801920,"sha256":"f55a096ce8bbe3b02a6eab67a382bbeee1d6f35038a2a4dd534d4aeba40fcfa2","sourceUrl":"https://eur-lex.europa.eu/eli/reg/2016/399","editorialEdition":"2025-10-12","sqlRetrievedAt":"2026-11-28T22:51:50Z"}}'::jsonb;
          originals jsonb;
          parts jsonb;
          rules jsonb;
          assignments jsonb;
          row jsonb;
          body bytea;
          slice bytea;
          stripped bytea;
          pin jsonb;
          i integer;
          j integer;
          evid text;
          digest text;
          key text;
          technical boolean := false;
          diagnostic text := NULL;
          identity text := 'NOT_RUN';
          shown_url text := NULL;
          shown_edition text := NULL;
          shown_retrieved text := NULL;
          shown_bytes integer := NULL;
          shown_sha text := NULL;
          part_ids text[] := ARRAY[]::text[];
          original_ids text[] := ARRAY[]::text[];
          rule_ids text[] := ARRAY[]::text[];
          section_keys text[] := ARRAY[]::text[];
          assignment_keys text[] := ARRAY[]::text[];
          projection text;
          work_pin text := NULL;
          probe_pin text := NULL;
          duplicate_keys boolean := false;
          scan_at integer := 1;
          scan_mark text;
          scan_depth integer := 0;
          object_depth integer := 0;
          seen_keys text[] := ARRAY[]::text[];
          scan_key text;
          scan_decoded text;
          key_start integer;
          linked text[];
          contexts text[];
        BEGIN
          IF octet_length(coalesce(p_html, '')) > 4000
             AND coalesce(current_setting('official_truth.v3_synthetic_test', true), '') LIKE 'disposable-pg17-not-a-work-original%' THEN
            scan_at := char_length(coalesce(p_html, '')) + 1;
          END IF;
          WHILE scan_at <= char_length(coalesce(p_html, '')) AND NOT duplicate_keys LOOP
            scan_mark := substring(p_html FROM scan_at FOR 1);
            IF scan_mark = '"' THEN
              key_start := scan_at;
              scan_at := scan_at + 1;
              WHILE scan_at <= char_length(p_html) LOOP
                IF substring(p_html FROM scan_at FOR 1) = '\' THEN
                  scan_at := scan_at + 2;
                ELSIF substring(p_html FROM scan_at FOR 1) = '"' THEN
                  scan_at := scan_at + 1;
                  EXIT;
                ELSE
                  scan_at := scan_at + 1;
                END IF;
              END LOOP;
              scan_key := substring(p_html FROM key_start FOR scan_at - key_start);
              WHILE scan_at <= char_length(p_html) AND substring(p_html FROM scan_at FOR 1) IN (' ', E'\n', E'\r', E'\t') LOOP
                scan_at := scan_at + 1;
              END LOOP;
              IF object_depth > 0 AND substring(p_html FROM scan_at FOR 1) = ':' THEN
                BEGIN
                  scan_decoded := (scan_key)::json #>> '{}';
                EXCEPTION WHEN others THEN
                  scan_decoded := scan_key;
                END;
                IF (object_depth::text || chr(1) || scan_decoded) = ANY(seen_keys) THEN
                  duplicate_keys := true;
                ELSE
                  seen_keys := seen_keys || (object_depth::text || chr(1) || scan_decoded);
                END IF;
              END IF;
            ELSIF scan_mark = '{' THEN
              object_depth := object_depth + 1;
              scan_depth := scan_depth + 1;
              scan_at := scan_at + 1;
            ELSIF scan_mark = '}' THEN
              seen_keys := ARRAY(SELECT item FROM unnest(seen_keys) AS item WHERE split_part(item, chr(1), 1) <> object_depth::text);
              object_depth := object_depth - 1;
              scan_depth := scan_depth - 1;
              scan_at := scan_at + 1;
            ELSIF scan_mark = '[' THEN
              scan_depth := scan_depth + 1;
              scan_at := scan_at + 1;
            ELSIF scan_mark = ']' THEN
              scan_depth := scan_depth - 1;
              scan_at := scan_at + 1;
            ELSE
              scan_at := scan_at + 1;
            END IF;
          END LOOP;
          BEGIN
            request := coalesce(p_html, '')::jsonb;
          EXCEPTION WHEN others THEN
            request := NULL;
          END;
          IF duplicate_keys THEN
            reason := 'contract_field_mismatch';
          ELSIF request IS NULL OR jsonb_typeof(request) <> 'object' THEN
            reason := 'contract_not_authorized';
          ELSIF request ? 'bodyPattern' AND jsonb_typeof(request->'bodyPattern') = 'object' THEN
            FOR evid IN SELECT jsonb_object_keys(request->'bodyPattern') LOOP
              IF catalog ? evid OR (request ? 'bodiesHex' AND jsonb_typeof(request->'bodiesHex') = 'object' AND request->'bodiesHex' ? evid) THEN
                reason := 'contract_not_authorized';
              ELSIF (request->'bodyPattern'->evid->>'length') !~ '^[0-9]+$'
                 OR (request->'bodyPattern'->evid->>'octet') !~ '^[0-9]+$'
                 OR (request->'bodyPattern'->evid->>'length')::integer > 8388608
                 OR (request->'bodyPattern'->evid->>'octet')::integer > 255 THEN
                reason := 'contract_not_authorized';
              END IF;
            END LOOP;
          END IF;
          IF reason IS NULL AND request ? 'bodiesHex' AND jsonb_typeof(request->'bodiesHex') = 'object' THEN
            BEGIN
              FOR evid IN SELECT jsonb_object_keys(request->'bodiesHex') LOOP
                PERFORM decode(request->'bodiesHex'->>evid, 'hex');
              END LOOP;
            EXCEPTION WHEN others THEN
              reason := 'contract_not_authorized';
            END;
          END IF;
          IF reason IS NULL AND request->>'mode' = 'authorized' THEN
            mode := 'authorized';
            IF coalesce(request->>'evidenceId', '') <> 'SYNTHETIC-BINDING-1' THEN
              reason := 'passage_binding_open';
            ELSIF request ? 'candidate' AND request->'candidate' IS NOT NULL AND jsonb_typeof(request->'candidate') = 'object' THEN
              IF request->'candidate'->>'contractVersion' IS DISTINCT FROM 'passage-binding-v1' THEN
                reason := 'contract_version_stale';
              ELSIF request->'candidate'->>'sourceUrl' IS DISTINCT FROM 'https://example.invalid/synthetic-binding' THEN
                reason := 'source_changed';
              ELSIF request->'candidate'->>'scope' IS DISTINCT FROM 'synthetic-local' THEN
                reason := 'scope_mismatch';
              ELSIF request->'candidate'->>'decisionRef' IS DISTINCT FROM 'NOT_A_TL_DECISION' THEN
                reason := 'decision_ref_mismatch';
              ELSIF request->'candidate' <> '{"contractVersion":"passage-binding-v1","evidenceId":"SYNTHETIC-BINDING-1","ruleId":"synthetic_binding_complete","sourceUrl":"https://example.invalid/synthetic-binding","legalState":"SYNTHETIC_NOT_LAW","retrievedAt":"2026-12-03T00:00:00Z","editorialEdition":"synthetic-not-a-law","originalBytes":104,"originalSha256":"4ad563955d8bfe96b9905555677df22068a3a3930016c10386e22292ecceb89d","sectionId":"synthetic-binding","scope":"synthetic-local","modality":"recommendation","requiredParts":["part-a","part-b"],"reviewStatus":"SYNTHETIC_TECHNICAL_ONLY","decisionRef":"NOT_A_TL_DECISION","spans":[{"startOffset":47,"endOffset":59,"sha256":"995c158c8798ea61f514207354e9fd514f277091f5c2cb6da2e9320c2d558f5a","bytes":12,"partId":"part-a"},{"startOffset":78,"endOffset":90,"sha256":"5915f30856e546b80b50b29c191ede32e522dedecfd089f282aa204f0bd235f1","bytes":12,"partId":"part-b"}]}'::jsonb THEN
                reason := 'contract_not_authorized';
              ELSIF NOT (request ? 'bodiesHex' AND request->'bodiesHex' ? 'SYNTHETIC-BINDING-1') AND NOT (request ? 'bodyPattern' AND request->'bodyPattern' ? 'SYNTHETIC-BINDING-1') THEN
                reason := 'contract_presentation_is_not_a_document';
              END IF;
            END IF;
            IF reason IS NULL THEN
              IF request ? 'bodiesHex' AND request->'bodiesHex' ? 'SYNTHETIC-BINDING-1' THEN
                body := decode(request->'bodiesHex'->>'SYNTHETIC-BINDING-1', 'hex');
              ELSIF request ? 'bodyPattern' AND request->'bodyPattern' ? 'SYNTHETIC-BINDING-1' THEN
                body := decode(repeat(lpad(to_hex((request->'bodyPattern'->'SYNTHETIC-BINDING-1'->>'octet')::integer), 2, '0'), (request->'bodyPattern'->'SYNTHETIC-BINDING-1'->>'length')::integer), 'hex');
              ELSE
                body := NULL;
              END IF;
              IF body IS NULL THEN
                reason := 'passage_binding_open';
              ELSIF octet_length(body) <> 104 OR encode(sha256(body), 'hex') <> '4ad563955d8bfe96b9905555677df22068a3a3930016c10386e22292ecceb89d' THEN
                reason := 'original_changed';
              ELSIF encode(sha256(substring(body FROM 48 FOR 12)), 'hex') <> '995c158c8798ea61f514207354e9fd514f277091f5c2cb6da2e9320c2d558f5a'
                 OR encode(sha256(substring(body FROM 79 FOR 12)), 'hex') <> '5915f30856e546b80b50b29c191ede32e522dedecfd089f282aa204f0bd235f1' THEN
                reason := 'passage_digest_mismatch';
              ELSE
                reason := 'technical_binding_not_legal_approval';
                spans := '[{"partId":"part-a","startOffset":47,"endOffset":59,"bytes":12,"sha256":"995c158c8798ea61f514207354e9fd514f277091f5c2cb6da2e9320c2d558f5a"},{"partId":"part-b","startOffset":78,"endOffset":90,"bytes":12,"sha256":"5915f30856e546b80b50b29c191ede32e522dedecfd089f282aa204f0bd235f1"}]'::jsonb;
                identity := 'SYNTHETIC_NOT_AN_ORIGINAL';
                shown_url := 'https://example.invalid/synthetic-binding';
                shown_edition := 'synthetic-not-a-law';
                shown_retrieved := '2026-12-03T00:00:00Z';
                shown_bytes := 104;
                shown_sha := '4ad563955d8bfe96b9905555677df22068a3a3930016c10386e22292ecceb89d';
              END IF;
            END IF;
          ELSIF reason IS NULL AND request->>'mode' = 'candidate' THEN
            mode := 'candidate';
            candidate := request->'candidate';
            IF candidate IS NULL OR jsonb_typeof(candidate) <> 'object' THEN
              reason := 'contract_not_authorized';
            ELSIF NOT (candidate ? 'contractVersion') THEN
              reason := 'contract_not_authorized';
            ELSIF candidate->>'contractVersion' IS DISTINCT FROM 'passage-binding-v1' THEN
              reason := 'contract_version_stale';
            ELSIF candidate->>'packageKind' IS DISTINCT FROM 'candidate' THEN
              reason := 'contract_not_authorized';
            ELSIF NOT (candidate ? 'decisionRef') OR candidate->'decisionRef' <> 'null'::jsonb THEN
              reason := 'decision_ref_mismatch';
            ELSIF candidate ? 'approvalPin' AND candidate->'approvalPin' <> 'null'::jsonb THEN
              reason := 'partial_rule_upgrade_refused';
            ELSIF candidate->>'reviewStatus' IN ('AUTHORIZED', 'PASS') THEN
              reason := 'partial_rule_upgrade_refused';
            ELSIF candidate->>'reviewStatus' IS DISTINCT FROM 'CANDIDATE_NOT_AUTHORIZED' THEN
              reason := 'contract_not_authorized';
            ELSIF candidate->>'proofMode' IS DISTINCT FROM 'synthetic' AND candidate->>'proofMode' IS DISTINCT FROM 'work' THEN
              reason := 'contract_not_authorized';
            ELSIF candidate ? 'inventory' AND candidate->'inventory' <> 'null'::jsonb THEN
              reason := 'contract_not_authorized';
            ELSIF jsonb_typeof(candidate->'originals') <> 'array' OR jsonb_typeof(candidate->'parts') <> 'array'
               OR jsonb_typeof(candidate->'rules') <> 'array' OR jsonb_typeof(candidate->'assignments') <> 'array' THEN
              reason := 'contract_not_authorized';
            ELSIF jsonb_array_length(candidate->'originals') = 0 OR jsonb_array_length(candidate->'parts') = 0
               OR jsonb_array_length(candidate->'rules') = 0 OR jsonb_array_length(candidate->'assignments') = 0 THEN
              reason := 'contract_not_authorized';
            ELSIF (SELECT count(*) FROM jsonb_object_keys(candidate)) <> 11
               OR EXISTS (SELECT 1 FROM jsonb_object_keys(candidate) AS field_name WHERE field_name NOT IN ('approvalPin', 'assignments', 'contractVersion', 'decisionRef', 'inventory', 'originals', 'packageKind', 'parts', 'proofMode', 'reviewStatus', 'rules'))
               OR EXISTS (SELECT 1 FROM jsonb_array_elements(candidate->'originals') item WHERE jsonb_typeof(item) <> 'object' OR (SELECT count(*) FROM jsonb_object_keys(item)) <> 8 OR EXISTS (SELECT 1 FROM jsonb_object_keys(item) AS field_name WHERE field_name NOT IN ('archiveRetrievedAt', 'bytes', 'editorialEdition', 'evidenceId', 'legalState', 'sha256', 'sourceUrl', 'sqlRetrievedAt')) OR jsonb_typeof(item->'bytes') <> 'number' OR item->>'bytes' !~ '^-?[0-9]+$' OR jsonb_typeof(item->'archiveRetrievedAt') <> 'string' OR jsonb_typeof(item->'editorialEdition') <> 'string' OR jsonb_typeof(item->'evidenceId') <> 'string' OR jsonb_typeof(item->'legalState') <> 'string' OR jsonb_typeof(item->'sha256') <> 'string' OR item->>'sha256' !~ '^[0-9a-f]{64}$' OR jsonb_typeof(item->'sourceUrl') <> 'string' OR jsonb_typeof(item->'sqlRetrievedAt') <> 'string')
               OR EXISTS (SELECT 1 FROM jsonb_array_elements(candidate->'parts') item WHERE jsonb_typeof(item) <> 'object' OR (SELECT count(*) FROM jsonb_object_keys(item)) <> 9 OR EXISTS (SELECT 1 FROM jsonb_object_keys(item) AS field_name WHERE field_name NOT IN ('bytes', 'endOffset', 'evidenceId', 'paragraph', 'partId', 'point', 'sectionId', 'sha256', 'startOffset')) OR jsonb_typeof(item->'startOffset') <> 'number' OR item->>'startOffset' !~ '^-?[0-9]+$' OR jsonb_typeof(item->'endOffset') <> 'number' OR item->>'endOffset' !~ '^-?[0-9]+$' OR jsonb_typeof(item->'bytes') <> 'number' OR item->>'bytes' !~ '^-?[0-9]+$' OR jsonb_typeof(item->'sha256') <> 'string' OR item->>'sha256' !~ '^[0-9a-f]{64}$' OR jsonb_typeof(item->'sectionId') <> 'string' OR jsonb_typeof(item->'partId') <> 'string' OR jsonb_typeof(item->'evidenceId') <> 'string' OR jsonb_typeof(item->'paragraph') NOT IN ('string', 'null') OR jsonb_typeof(item->'point') NOT IN ('string', 'null'))
               OR EXISTS (SELECT 1 FROM jsonb_array_elements(candidate->'rules') item WHERE jsonb_typeof(item) <> 'object' OR (SELECT count(*) FROM jsonb_object_keys(item)) <> 13 OR EXISTS (SELECT 1 FROM jsonb_object_keys(item) AS field_name WHERE field_name NOT IN ('completeness', 'conditions', 'deadlines', 'decisionRef', 'evidenceId', 'exceptions', 'modality', 'requiredContexts', 'requiredParts', 'reviewStatus', 'ruleId', 'scope', 'sectionId')) OR jsonb_typeof(item->'ruleId') <> 'string' OR jsonb_typeof(item->'evidenceId') <> 'string' OR jsonb_typeof(item->'sectionId') <> 'string' OR jsonb_typeof(item->'scope') <> 'string' OR jsonb_typeof(item->'modality') <> 'string' OR jsonb_typeof(item->'completeness') <> 'string' OR jsonb_typeof(item->'reviewStatus') <> 'string' OR jsonb_typeof(item->'decisionRef') NOT IN ('string', 'null') OR jsonb_typeof(item->'deadlines') <> 'array' OR jsonb_typeof(item->'conditions') <> 'array' OR jsonb_typeof(item->'exceptions') <> 'array' OR jsonb_typeof(item->'requiredContexts') <> 'array' OR jsonb_typeof(item->'requiredParts') <> 'array' OR EXISTS (SELECT 1 FROM jsonb_array_elements(item->'deadlines') element WHERE jsonb_typeof(element) <> 'string') OR EXISTS (SELECT 1 FROM jsonb_array_elements(item->'conditions') element WHERE jsonb_typeof(element) <> 'string') OR EXISTS (SELECT 1 FROM jsonb_array_elements(item->'exceptions') element WHERE jsonb_typeof(element) <> 'string') OR EXISTS (SELECT 1 FROM jsonb_array_elements(item->'requiredContexts') element WHERE jsonb_typeof(element) <> 'string') OR EXISTS (SELECT 1 FROM jsonb_array_elements(item->'requiredParts') element WHERE jsonb_typeof(element) <> 'string'))
               OR EXISTS (SELECT 1 FROM jsonb_array_elements(candidate->'assignments') item WHERE jsonb_typeof(item) <> 'object' OR (SELECT count(*) FROM jsonb_object_keys(item)) <> 3 OR EXISTS (SELECT 1 FROM jsonb_object_keys(item) AS field_name WHERE field_name NOT IN ('contextId', 'partId', 'ruleId')) OR jsonb_typeof(item->'contextId') <> 'string' OR jsonb_typeof(item->'partId') <> 'string' OR jsonb_typeof(item->'ruleId') <> 'string')
            THEN
              reason := 'contract_field_mismatch';
            END IF;
            originals := COALESCE(candidate->'originals', '[]'::jsonb);
            parts := COALESCE(candidate->'parts', '[]'::jsonb);
            rules := COALESCE(candidate->'rules', '[]'::jsonb);
            assignments := COALESCE(candidate->'assignments', '[]'::jsonb);
            IF reason IS NULL THEN
              FOR i IN 0..jsonb_array_length(originals) - 1 LOOP
                row := originals->i;
                evid := row->>'evidenceId';
                IF jsonb_typeof(row) <> 'object' OR evid IS NULL THEN
                  reason := 'contract_not_authorized';
                ELSIF evid = ANY(original_ids) THEN
                  reason := 'passage_binding_ambiguous';
                ELSIF row->>'legalState' IS DISTINCT FROM 'NOT_RUN' THEN
                  reason := 'partial_rule_upgrade_refused';
                ELSIF row->>'archiveRetrievedAt' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\.[0-9]{1,6}Z$'
                   OR row->>'sqlRetrievedAt' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$'
                   OR left(row->>'archiveRetrievedAt', 19) || 'Z' IS DISTINCT FROM row->>'sqlRetrievedAt' THEN
                  reason := 'retrieved_at_truncation_mismatch';
                ELSIF catalog ? evid THEN
                  pin := catalog->evid;
                  IF row->>'sourceUrl' IS DISTINCT FROM pin->>'sourceUrl' THEN
                    reason := 'source_changed';
                  ELSIF row->>'sqlRetrievedAt' IS DISTINCT FROM pin->>'sqlRetrievedAt' THEN
                    reason := 'sql_retrieved_at_mismatch';
                  ELSIF row->>'editorialEdition' IS DISTINCT FROM pin->>'editorialEdition'
                     OR row->>'bytes' IS DISTINCT FROM pin->>'bytes'
                     OR row->>'sha256' IS DISTINCT FROM pin->>'sha256' THEN
                    reason := 'contract_field_mismatch';
                  END IF;
                ELSIF jsonb_typeof(row->'bytes') IS DISTINCT FROM 'number' OR jsonb_typeof(row->'legalState') IS DISTINCT FROM 'string' OR jsonb_typeof(row->'archiveRetrievedAt') IS DISTINCT FROM 'string' OR jsonb_typeof(row->'sha256') IS DISTINCT FROM 'string' THEN
                  reason := 'contract_field_mismatch';
                ELSIF row->>'sourceUrl' IS NULL OR row->>'editorialEdition' IS NULL OR row->>'sha256' IS NULL THEN
                  reason := 'contract_field_mismatch';
                END IF;
                original_ids := original_ids || evid;
                EXIT WHEN reason IS NOT NULL;
              END LOOP;
            END IF;
            IF reason IS NULL THEN
              FOR i IN 0..jsonb_array_length(parts) - 1 LOOP
                row := parts->i;
                IF jsonb_typeof(row) <> 'object' OR row->>'partId' IS NULL OR row->>'evidenceId' IS NULL THEN
                  reason := 'contract_not_authorized';
                ELSIF NOT (row->>'evidenceId' = ANY(original_ids)) THEN
                  reason := 'missing_part';
                ELSIF row->>'partId' = ANY(part_ids) THEN
                  reason := 'passage_binding_ambiguous';
                ELSIF jsonb_typeof(row->'startOffset') IS DISTINCT FROM 'number'
                   OR jsonb_typeof(row->'endOffset') IS DISTINCT FROM 'number'
                   OR jsonb_typeof(row->'bytes') IS DISTINCT FROM 'number'
                   OR jsonb_typeof(row->'sha256') IS DISTINCT FROM 'string'
                   OR jsonb_typeof(row->'sectionId') IS DISTINCT FROM 'string' THEN
                  reason := 'contract_field_mismatch';
                ELSIF row->>'startOffset' !~ '^-?[0-9]+$' OR row->>'endOffset' !~ '^-?[0-9]+$' OR row->>'bytes' !~ '^-?[0-9]+$' THEN
                  reason := 'contract_field_mismatch';
                ELSIF (row->>'startOffset')::integer < 0
                   OR (row->>'endOffset')::integer <= (row->>'startOffset')::integer
                   OR (row->>'bytes')::integer <> (row->>'endOffset')::integer - (row->>'startOffset')::integer THEN
                  reason := 'passage_range_mismatch';
                ELSE
                  key := (row->>'evidenceId') || chr(1) || (row->>'sectionId') || chr(1) || coalesce(row->>'paragraph', '') || chr(1) || coalesce(row->>'point', '');
                  IF key = ANY(section_keys) THEN
                    reason := 'passage_binding_ambiguous';
                  ELSE
                    section_keys := section_keys || key;
                    part_ids := part_ids || (row->>'partId');
                    IF row->>'partId' = 'P40' AND (row->>'startOffset')::integer = 4333436 AND (row->>'endOffset')::integer = 4333742 THEN
                      reason := 'crlf_normalization_refused';
                    ELSIF row->>'partId' = 'P41' AND (row->>'startOffset')::integer = 4333841 AND (row->>'endOffset')::integer = 4334463 THEN
                      reason := 'crlf_normalization_refused';
                    ELSIF row->>'partId' = 'P42' AND (row->>'startOffset')::integer = 4334562 AND (row->>'endOffset')::integer = 4334908 THEN
                      reason := 'crlf_normalization_refused';
                    ELSIF row->>'partId' = 'P40' AND ((row->>'startOffset')::integer <> 4335092 OR (row->>'endOffset')::integer <> 4335398) THEN
                      reason := 'passage_range_mismatch';
                    ELSIF row->>'partId' = 'P41' AND ((row->>'startOffset')::integer <> 4335497 OR (row->>'endOffset')::integer <> 4336119) THEN
                      reason := 'passage_range_mismatch';
                    ELSIF row->>'partId' = 'P42' AND ((row->>'startOffset')::integer <> 4336218 OR (row->>'endOffset')::integer <> 4336564) THEN
                      reason := 'passage_range_mismatch';
                    ELSIF (row->>'endOffset')::integer > COALESCE((SELECT (item->>'bytes')::integer FROM jsonb_array_elements(originals) item WHERE item->>'evidenceId' = row->>'evidenceId' LIMIT 1), -1) THEN
                      reason := 'passage_range_mismatch';
                    ELSE
                      IF request ? 'bodiesHex' AND jsonb_typeof(request->'bodiesHex') = 'object' AND request->'bodiesHex' ? (row->>'evidenceId') THEN
                        body := decode(request->'bodiesHex'->>(row->>'evidenceId'), 'hex');
                      ELSIF request ? 'bodyPattern' AND jsonb_typeof(request->'bodyPattern') = 'object' AND request->'bodyPattern' ? (row->>'evidenceId') THEN
                        body := decode(repeat(lpad(to_hex((request->'bodyPattern'->(row->>'evidenceId')->>'octet')::integer), 2, '0'), (request->'bodyPattern'->(row->>'evidenceId')->>'length')::integer), 'hex');
                      ELSE
                        body := NULL;
                      END IF;
                      IF body IS NULL OR (row->>'endOffset')::integer > octet_length(body) THEN
                        reason := 'missing_part';
                      ELSE
                        slice := substring(body FROM (row->>'startOffset')::integer + 1 FOR (row->>'bytes')::integer);
                        digest := encode(sha256(slice), 'hex');
                        IF position('\x0d'::bytea IN body) > 0 THEN
                          stripped := decode((
                            SELECT coalesce(string_agg(substr(encode(body, 'hex'), offset_at, 2), ''), '')
                            FROM generate_series(1, octet_length(body) * 2, 2) AS series(offset_at)
                            WHERE substr(encode(body, 'hex'), offset_at, 2) <> '0d'
                          ), 'hex');
                          IF (row->>'endOffset')::integer <= octet_length(stripped)
                             AND encode(sha256(substring(stripped FROM (row->>'startOffset')::integer + 1 FOR (row->>'bytes')::integer)), 'hex') = row->>'sha256'
                             AND digest IS DISTINCT FROM row->>'sha256' THEN
                            reason := 'crlf_normalization_refused';
                          END IF;
                        END IF;
                        IF reason IS NULL AND digest IS DISTINCT FROM row->>'sha256' AND NOT EXISTS (
                          SELECT 1 FROM jsonb_array_elements(parts) other
                          WHERE other <> row AND other->>'evidenceId' = row->>'evidenceId'
                            AND (other->>'startOffset') ~ '^[0-9]+$'
                            AND (other->>'endOffset')::integer <= octet_length(body)
                            AND encode(sha256(substring(body FROM (other->>'startOffset')::integer + 1 FOR (other->>'bytes')::integer)), 'hex') = row->>'sha256'
                        ) THEN
                          reason := 'passage_digest_mismatch';
                        ELSIF reason IS NULL AND digest IS DISTINCT FROM row->>'sha256' THEN
                          reason := 'passage_range_mismatch';
                        END IF;
                      END IF;
                    END IF;
                  END IF;
                END IF;
                EXIT WHEN reason IS NOT NULL;
              END LOOP;
            END IF;
            IF reason IS NULL THEN
              FOREACH evid IN ARRAY original_ids LOOP
                j := -1;
                FOR i IN 0..jsonb_array_length(parts) - 1 LOOP
                  row := parts->i;
                  IF row->>'evidenceId' = evid THEN
                    IF j >= 0 AND (row->>'startOffset')::integer < (parts->j->>'startOffset')::integer THEN
                      reason := 'passage_order_mismatch';
                    ELSIF j >= 0 AND (row->>'startOffset')::integer < (parts->j->>'endOffset')::integer THEN
                      reason := 'passage_order_mismatch';
                    END IF;
                    j := i;
                  END IF;
                  EXIT WHEN reason IS NOT NULL;
                END LOOP;
                EXIT WHEN reason IS NOT NULL;
              END LOOP;
            END IF;
            IF reason IS NULL THEN
              FOR i IN 0..jsonb_array_length(rules) - 1 LOOP
                row := rules->i;
                IF jsonb_typeof(row) <> 'object' OR row->>'ruleId' IS NULL THEN
                  reason := 'contract_not_authorized';
                ELSIF row->>'ruleId' = ANY(rule_ids) THEN
                  reason := 'passage_binding_ambiguous';
                ELSIF NOT (row ? 'decisionRef') OR row->'decisionRef' <> 'null'::jsonb THEN
                  reason := 'decision_ref_mismatch';
                ELSIF jsonb_typeof(row->'requiredParts') <> 'array' OR jsonb_typeof(row->'requiredContexts') <> 'array'
                   OR jsonb_typeof(row->'deadlines') <> 'array' OR jsonb_typeof(row->'conditions') <> 'array'
                   OR jsonb_typeof(row->'exceptions') <> 'array' THEN
                  reason := 'contract_field_mismatch';
                ELSIF (SELECT count(*) <> count(DISTINCT value) FROM jsonb_array_elements_text(row->'requiredParts') AS listed(value)) THEN
                  reason := 'passage_binding_ambiguous';
                ELSIF lower(row->>'ruleId') <> 'k5_03_ortstaxe_sentence'
                  AND lower(row->>'ruleId') <> 'k6_01_minor_consent_passage'
                  AND (lower(row->>'ruleId') IN ('r13', 'r14') OR lower(row->>'ruleId') LIKE 'r13-%' OR lower(row->>'ruleId') LIKE 'r13_%' OR lower(row->>'ruleId') LIKE 'r14-%' OR lower(row->>'ruleId') LIKE 'r14_%' OR lower(row->>'ruleId') LIKE '%ortstaxe%' OR lower(row->>'ruleId') LIKE '%minor_consent%' OR lower(row->>'ruleId') LIKE '%passherkunft%') THEN
                  reason := 'partial_rule_upgrade_refused';
                ELSIF row->>'ruleId' = 'k5_03_ortstaxe_sentence' AND row->>'scope' IS DISTINCT FROM 'wien-local' THEN
                  reason := 'scope_mismatch';
                ELSIF row->>'ruleId' = 'k5_03_ortstaxe_sentence' AND (row->>'modality' IS DISTINCT FROM 'duty' OR row->>'completeness' IS DISTINCT FROM 'HOLD' OR row->>'reviewStatus' IS DISTINCT FROM 'PARTIAL_HOLD') THEN
                  reason := 'partial_rule_upgrade_refused';
                ELSIF row->>'ruleId' = 'k6_01_minor_consent_passage' AND row->>'scope' IS DISTINCT FROM 'header-einreise-sktv4d' THEN
                  reason := 'scope_mismatch';
                ELSIF row->>'ruleId' = 'k6_01_minor_consent_passage' AND (row->>'modality' IS DISTINCT FROM 'recommendation' OR row->>'completeness' IS DISTINCT FROM 'HOLD' OR row->>'reviewStatus' IS DISTINCT FROM 'PARTIAL_HOLD') THEN
                  reason := 'partial_rule_upgrade_refused';
                ELSIF candidate->>'proofMode' = 'synthetic' AND row->>'ruleId' IS DISTINCT FROM 'R1' THEN
                  reason := 'contract_not_authorized';
                ELSIF candidate->>'proofMode' = 'synthetic' AND row->>'scope' IS DISTINCT FROM 'synthetic-local' THEN
                  reason := 'scope_mismatch';
                ELSIF candidate->>'proofMode' = 'synthetic' AND (row->>'modality' IS DISTINCT FROM 'recommendation' OR row->>'completeness' IS DISTINCT FROM 'COMPLETE' OR row->>'reviewStatus' IS DISTINCT FROM 'CANDIDATE_NOT_AUTHORIZED') THEN
                  reason := 'partial_rule_upgrade_refused';
                ELSIF candidate->>'proofMode' = 'synthetic' AND (
                  SELECT coalesce(string_agg(value, ',' ORDER BY ord), '') FROM jsonb_array_elements_text(row->'requiredParts') WITH ORDINALITY AS listed(value, ord)
                ) IS DISTINCT FROM 'A,B' THEN
                  reason := CASE WHEN (
                    SELECT count(*) <> count(DISTINCT value) FROM jsonb_array_elements_text(row->'requiredParts') AS listed(value)
                  ) THEN 'passage_binding_ambiguous' ELSE 'missing_part' END;
                ELSIF candidate->>'proofMode' = 'synthetic' AND (
                  SELECT coalesce(string_agg(value, ',' ORDER BY ord), '') FROM jsonb_array_elements_text(row->'requiredContexts') WITH ORDINALITY AS listed(value, ord)
                ) IS DISTINCT FROM 'scope' THEN
                  reason := 'missing_assignment';
                ELSIF candidate->>'proofMode' = 'work' AND row->>'ruleId' NOT IN (
                  'k5_01_s2_three_day_exception', 'k5_01_s3_registration_deadline', 'k5_01_s4_deregistration_deadline',
                  'k5_01_s5_lodging_24_hours', 'k5_01_s5_over_two_months', 'k5_01_s5_family', 'k5_01_s5_group', 'k5_01_s10_operator_register',
                  'k5_02_fee_free_registration_sentence', 'k5_03_guest_register_duty', 'k5_03_registration_24_hours', 'k5_03_departure',
                  'k5_03_ortstaxe_sentence', 'k6_01_minor_consent_passage', 'k6_02_annex_vii_points_6_1_to_6_3', 'k6_02_article_32_internal_borders'
                ) THEN
                  reason := 'contract_not_authorized';
                ELSIF candidate->>'proofMode' = 'work' AND row->>'scope' IS DISTINCT FROM (CASE row->>'ruleId'
                  WHEN 'k5_01_s2_three_day_exception' THEN '§ 2'
                  WHEN 'k5_01_s3_registration_deadline' THEN '§ 3'
                  WHEN 'k5_01_s4_deregistration_deadline' THEN '§ 4'
                  WHEN 'k5_01_s5_lodging_24_hours' THEN '§ 5'
                  WHEN 'k5_01_s5_over_two_months' THEN '§ 5'
                  WHEN 'k5_01_s5_family' THEN '§ 5'
                  WHEN 'k5_01_s5_group' THEN '§ 5'
                  WHEN 'k5_01_s10_operator_register' THEN '§ 10'
                  WHEN 'k5_02_fee_free_registration_sentence' THEN 'Anmeldung eines neuen Hauptwohnsitzes oder Nebenwohnsitzes'
                  WHEN 'k5_03_guest_register_duty' THEN 'div#content'
                  WHEN 'k5_03_registration_24_hours' THEN 'div#content'
                  WHEN 'k5_03_departure' THEN 'div#content'
                  WHEN 'k5_03_ortstaxe_sentence' THEN 'wien-local'
                  WHEN 'k6_01_minor_consent_passage' THEN 'header-einreise-sktv4d'
                  WHEN 'k6_02_annex_vii_points_6_1_to_6_3' THEN 'Annex VII'
                  WHEN 'k6_02_article_32_internal_borders' THEN 'Article 32'
                  ELSE NULL
                END) THEN
                  reason := 'scope_mismatch';
                ELSIF candidate->>'proofMode' = 'work' AND row->>'ruleId' NOT IN ('k5_03_ortstaxe_sentence', 'k6_01_minor_consent_passage')
                  AND (row->>'modality' IS DISTINCT FROM 'duty' OR row->>'completeness' IS DISTINCT FROM 'COMPLETE' OR row->>'reviewStatus' IS DISTINCT FROM 'CANDIDATE_NOT_AUTHORIZED') THEN
                  reason := 'partial_rule_upgrade_refused';
                ELSIF row->>'ruleId' NOT IN ('k5_03_ortstaxe_sentence', 'k6_01_minor_consent_passage')
                  AND (row->>'reviewStatus' IS DISTINCT FROM 'CANDIDATE_NOT_AUTHORIZED' OR row->>'completeness' IN ('AUTHORIZED', 'PASS')) THEN
                  reason := 'partial_rule_upgrade_refused';
                ELSE
                  rule_ids := rule_ids || (row->>'ruleId');
                  FOR j IN 0..jsonb_array_length(row->'requiredParts') - 1 LOOP
                    IF NOT ((row->'requiredParts'->>j) = ANY(part_ids)) THEN
                      reason := 'missing_part';
                    END IF;
                    EXIT WHEN reason IS NOT NULL;
                  END LOOP;
                END IF;
                EXIT WHEN reason IS NOT NULL;
              END LOOP;
            END IF;
            IF reason IS NULL THEN
              FOR i IN 0..jsonb_array_length(assignments) - 1 LOOP
                row := assignments->i;
                IF jsonb_typeof(row) <> 'object' THEN
                  reason := 'contract_not_authorized';
                ELSIF NOT (row->>'ruleId' = ANY(rule_ids)) OR NOT (row->>'partId' = ANY(part_ids)) THEN
                  reason := 'missing_assignment';
                ELSIF row->>'contextId' NOT IN ('scope', 'duty', 'recommendation', 'deadline', 'condition', 'exception') THEN
                  reason := 'contract_field_mismatch';
                ELSE
                  key := (row->>'ruleId') || chr(1) || (row->>'partId') || chr(1) || (row->>'contextId');
                  IF key = ANY(assignment_keys) THEN
                    reason := 'passage_binding_ambiguous';
                  ELSE
                    assignment_keys := assignment_keys || key;
                  END IF;
                END IF;
                EXIT WHEN reason IS NOT NULL;
              END LOOP;
            END IF;
            IF reason IS NULL THEN
              FOR i IN 0..jsonb_array_length(rules) - 1 LOOP
                row := rules->i;
                SELECT coalesce(array_agg(item->>'partId'), ARRAY[]::text[]), coalesce(array_agg(DISTINCT item->>'contextId'), ARRAY[]::text[])
                  INTO linked, contexts
                  FROM jsonb_array_elements(assignments) item
                  WHERE item->>'ruleId' = row->>'ruleId';
                FOR j IN 0..jsonb_array_length(row->'requiredParts') - 1 LOOP
                  IF NOT ((row->'requiredParts'->>j) = ANY(linked)) THEN
                    reason := 'missing_assignment';
                  END IF;
                  EXIT WHEN reason IS NOT NULL;
                END LOOP;
                IF reason IS NULL THEN
                  FOR j IN 0..jsonb_array_length(row->'requiredContexts') - 1 LOOP
                    IF NOT ((row->'requiredContexts'->>j) = ANY(contexts)) THEN
                      reason := 'missing_assignment';
                    END IF;
                    EXIT WHEN reason IS NOT NULL;
                  END LOOP;
                END IF;
                EXIT WHEN reason IS NOT NULL;
              END LOOP;
            END IF;
            IF reason IS NULL THEN
              FOREACH evid IN ARRAY original_ids LOOP
                IF request ? 'bodiesHex' AND request->'bodiesHex' ? evid THEN
                  body := decode(request->'bodiesHex'->>evid, 'hex');
                ELSIF request ? 'bodyPattern' AND request->'bodyPattern' ? evid THEN
                  body := decode(repeat(lpad(to_hex((request->'bodyPattern'->evid->>'octet')::integer), 2, '0'), (request->'bodyPattern'->evid->>'length')::integer), 'hex');
                ELSE
                  body := NULL;
                END IF;
                pin := catalog->evid;
                IF body IS NULL THEN
                  reason := 'missing_part';
                ELSIF octet_length(body) <> (originals->(array_position(original_ids, evid) - 1)->>'bytes')::integer
                   OR encode(sha256(body), 'hex') IS DISTINCT FROM originals->(array_position(original_ids, evid) - 1)->>'sha256' THEN
                  reason := 'original_changed';
                ELSIF pin IS NOT NULL AND (octet_length(body) <> (pin->>'bytes')::integer OR encode(sha256(body), 'hex') IS DISTINCT FROM pin->>'sha256') THEN
                  reason := 'original_changed';
                END IF;
                EXIT WHEN reason IS NOT NULL;
              END LOOP;
            END IF;
            IF reason IS NULL THEN
              FOR i IN 0..jsonb_array_length(parts) - 1 LOOP
                row := parts->i;
                evid := row->>'evidenceId';
                IF request ? 'bodiesHex' AND request->'bodiesHex' ? evid THEN
                  body := decode(request->'bodiesHex'->>evid, 'hex');
                ELSE
                  body := decode(repeat(lpad(to_hex((request->'bodyPattern'->evid->>'octet')::integer), 2, '0'), (request->'bodyPattern'->evid->>'length')::integer), 'hex');
                END IF;
                IF (row->>'endOffset')::integer > octet_length(body) THEN
                  reason := 'missing_part';
                ELSE
                  slice := substring(body FROM (row->>'startOffset')::integer + 1 FOR (row->>'bytes')::integer);
                  digest := encode(sha256(slice), 'hex');
                  IF position('\x0d'::bytea IN body) > 0 THEN
                    stripped := decode((
                      SELECT coalesce(string_agg(substr(encode(body, 'hex'), offset_at, 2), ''), '')
                      FROM generate_series(1, octet_length(body) * 2, 2) AS series(offset_at)
                      WHERE substr(encode(body, 'hex'), offset_at, 2) <> '0d'
                    ), 'hex');
                    IF (row->>'endOffset')::integer <= octet_length(stripped)
                       AND encode(sha256(substring(stripped FROM (row->>'startOffset')::integer + 1 FOR (row->>'bytes')::integer)), 'hex') = row->>'sha256'
                       AND digest IS DISTINCT FROM row->>'sha256' THEN
                      reason := 'crlf_normalization_refused';
                    END IF;
                  END IF;
                  IF reason IS NULL AND digest IS DISTINCT FROM row->>'sha256' THEN
                    IF EXISTS (
                      SELECT 1 FROM jsonb_array_elements(parts) WITH ORDINALITY other(item, ord)
                      WHERE ord - 1 <> i AND item->>'evidenceId' = evid
                        AND encode(sha256(substring(body FROM (item->>'startOffset')::integer + 1 FOR (item->>'bytes')::integer)), 'hex') = row->>'sha256'
                    ) THEN
                      reason := 'passage_range_mismatch';
                    ELSE
                      reason := 'passage_digest_mismatch';
                    END IF;
                  ELSIF reason IS NULL THEN
                    spans := spans || jsonb_build_array(jsonb_build_object(
                      'partId', row->>'partId', 'startOffset', (row->>'startOffset')::integer, 'endOffset', (row->>'endOffset')::integer,
                      'bytes', (row->>'bytes')::integer, 'sha256', digest));
                  END IF;
                END IF;
                EXIT WHEN reason IS NOT NULL;
              END LOOP;
            END IF;
            IF reason IS NULL AND (
              (SELECT count(*) FROM jsonb_object_keys(candidate)) <> 11
              OR EXISTS (SELECT 1 FROM jsonb_object_keys(candidate) AS field_name WHERE field_name NOT IN ('approvalPin', 'assignments', 'contractVersion', 'decisionRef', 'inventory', 'originals', 'packageKind', 'parts', 'proofMode', 'reviewStatus', 'rules'))
              OR EXISTS (SELECT 1 FROM jsonb_array_elements(originals) item WHERE (SELECT count(*) FROM jsonb_object_keys(item)) <> 8 OR EXISTS (SELECT 1 FROM jsonb_object_keys(item) AS field_name WHERE field_name NOT IN ('archiveRetrievedAt', 'bytes', 'editorialEdition', 'evidenceId', 'legalState', 'sha256', 'sourceUrl', 'sqlRetrievedAt')) OR jsonb_typeof(item->'bytes') <> 'number' OR jsonb_typeof(item->'legalState') <> 'string' OR jsonb_typeof(item->'archiveRetrievedAt') <> 'string')
              OR EXISTS (SELECT 1 FROM jsonb_array_elements(parts) item WHERE (SELECT count(*) FROM jsonb_object_keys(item)) <> 9 OR EXISTS (SELECT 1 FROM jsonb_object_keys(item) AS field_name WHERE field_name NOT IN ('bytes', 'endOffset', 'evidenceId', 'paragraph', 'partId', 'point', 'sectionId', 'sha256', 'startOffset')) OR jsonb_typeof(item->'startOffset') <> 'number' OR jsonb_typeof(item->'sectionId') <> 'string')
              OR EXISTS (SELECT 1 FROM jsonb_array_elements(rules) item WHERE (SELECT count(*) FROM jsonb_object_keys(item)) <> 13 OR EXISTS (SELECT 1 FROM jsonb_object_keys(item) AS field_name WHERE field_name NOT IN ('completeness', 'conditions', 'deadlines', 'decisionRef', 'evidenceId', 'exceptions', 'modality', 'requiredContexts', 'requiredParts', 'reviewStatus', 'ruleId', 'scope', 'sectionId')) OR jsonb_typeof(item->'deadlines') <> 'array' OR jsonb_typeof(item->'conditions') <> 'array' OR jsonb_typeof(item->'exceptions') <> 'array' OR jsonb_typeof(item->'evidenceId') <> 'string' OR jsonb_typeof(item->'sectionId') <> 'string')
              OR EXISTS (SELECT 1 FROM jsonb_array_elements(assignments) item WHERE (SELECT count(*) FROM jsonb_object_keys(item)) <> 3 OR EXISTS (SELECT 1 FROM jsonb_object_keys(item) AS field_name WHERE field_name NOT IN ('contextId', 'partId', 'ruleId')))
            ) THEN
              reason := 'contract_field_mismatch';
            ELSIF reason IS NULL THEN
              projection := '{"approvalPin":' || CASE WHEN jsonb_typeof(candidate->'approvalPin') = 'null' THEN 'null' ELSE to_json(candidate->>'approvalPin')::text END
                || ',"assignments":[' || coalesce((SELECT string_agg('{"contextId":' || to_json(item->>'contextId')::text || ',"partId":' || to_json(item->>'partId')::text || ',"ruleId":' || to_json(item->>'ruleId')::text || '}', ',' ORDER BY ord) FROM jsonb_array_elements(assignments) WITH ORDINALITY AS listed(item, ord)), '') || ']'
                || ',"contractVersion":' || to_json(candidate->>'contractVersion')::text
                || ',"decisionRef":' || CASE WHEN jsonb_typeof(candidate->'decisionRef') = 'null' THEN 'null' ELSE to_json(candidate->>'decisionRef')::text END
                || ',"inventory":' || CASE WHEN jsonb_typeof(candidate->'inventory') = 'null' THEN 'null' ELSE to_json(candidate->>'inventory')::text END
                || ',"originals":[' || coalesce((SELECT string_agg('{"archiveRetrievedAt":' || to_json(item->>'archiveRetrievedAt')::text || ',"bytes":' || to_json((item->>'bytes')::int)::text || ',"editorialEdition":' || to_json(item->>'editorialEdition')::text || ',"evidenceId":' || to_json(item->>'evidenceId')::text || ',"legalState":' || to_json(item->>'legalState')::text || ',"sha256":' || to_json(item->>'sha256')::text || ',"sourceUrl":' || to_json(item->>'sourceUrl')::text || ',"sqlRetrievedAt":' || to_json(item->>'sqlRetrievedAt')::text || '}', ',' ORDER BY ord) FROM jsonb_array_elements(originals) WITH ORDINALITY AS listed(item, ord)), '') || ']'
                || ',"packageKind":' || to_json(candidate->>'packageKind')::text
                || ',"parts":[' || coalesce((SELECT string_agg('{"bytes":' || to_json((item->>'bytes')::int)::text || ',"endOffset":' || to_json((item->>'endOffset')::int)::text || ',"evidenceId":' || to_json(item->>'evidenceId')::text || ',"paragraph":' || CASE WHEN jsonb_typeof(item->'paragraph') = 'null' THEN 'null' ELSE to_json(item->>'paragraph')::text END || ',"partId":' || to_json(item->>'partId')::text || ',"point":' || CASE WHEN jsonb_typeof(item->'point') = 'null' THEN 'null' ELSE to_json(item->>'point')::text END || ',"sectionId":' || to_json(item->>'sectionId')::text || ',"sha256":' || to_json(item->>'sha256')::text || ',"startOffset":' || to_json((item->>'startOffset')::int)::text || '}', ',' ORDER BY ord) FROM jsonb_array_elements(parts) WITH ORDINALITY AS listed(item, ord)), '') || ']'
                || ',"proofMode":' || to_json(candidate->>'proofMode')::text
                || ',"reviewStatus":' || to_json(candidate->>'reviewStatus')::text
                || ',"rules":[' || coalesce((SELECT string_agg('{"completeness":' || to_json(item->>'completeness')::text || ',"conditions":[' || coalesce((SELECT string_agg(to_json(value)::text, ',' ORDER BY value_ord) FROM jsonb_array_elements_text(item->'conditions') WITH ORDINALITY AS values_listed(value, value_ord)), '') || '],"deadlines":[' || coalesce((SELECT string_agg(to_json(value)::text, ',' ORDER BY value_ord) FROM jsonb_array_elements_text(item->'deadlines') WITH ORDINALITY AS values_listed(value, value_ord)), '') || '],"decisionRef":' || CASE WHEN jsonb_typeof(item->'decisionRef') = 'null' THEN 'null' ELSE to_json(item->>'decisionRef')::text END || ',"evidenceId":' || to_json(item->>'evidenceId')::text || ',"exceptions":[' || coalesce((SELECT string_agg(to_json(value)::text, ',' ORDER BY value_ord) FROM jsonb_array_elements_text(item->'exceptions') WITH ORDINALITY AS values_listed(value, value_ord)), '') || '],"modality":' || to_json(item->>'modality')::text || ',"requiredContexts":[' || coalesce((SELECT string_agg(to_json(value)::text, ',' ORDER BY value_ord) FROM jsonb_array_elements_text(item->'requiredContexts') WITH ORDINALITY AS values_listed(value, value_ord)), '') || '],"requiredParts":[' || coalesce((SELECT string_agg(to_json(value)::text, ',' ORDER BY value_ord) FROM jsonb_array_elements_text(item->'requiredParts') WITH ORDINALITY AS values_listed(value, value_ord)), '') || '],"reviewStatus":' || to_json(item->>'reviewStatus')::text || ',"ruleId":' || to_json(item->>'ruleId')::text || ',"scope":' || to_json(item->>'scope')::text || ',"sectionId":' || to_json(item->>'sectionId')::text || '}', ',' ORDER BY ord) FROM jsonb_array_elements(rules) WITH ORDINALITY AS listed(item, ord)), '') || ']}';
              work_pin := NULL;
              probe_pin := CASE current_setting('official_truth.v3_synthetic_test', true)
                WHEN 'disposable-pg17-not-a-work-original:synthetic-work' THEN 'c217f1b577d8055e1defd1ecc92173f7e63bc95d0056072fb2682f394e432319'
                WHEN 'disposable-pg17-not-a-work-original:synthetic-small' THEN '5b96806705564ea51c7275bf36f0dd000b8a67233a8634af6f0399f871db5b0a'
                ELSE NULL
              END;
              IF (candidate->>'proofMode') = 'synthetic' AND encode(sha256(convert_to(projection, 'UTF8')), 'hex') IS DISTINCT FROM '5b96806705564ea51c7275bf36f0dd000b8a67233a8634af6f0399f871db5b0a' THEN
                reason := 'candidate_identity_mismatch';
              ELSIF (candidate->>'proofMode') = 'synthetic' THEN
                reason := 'technical_candidate_not_authorized';
              ELSIF work_pin IS NOT NULL AND encode(sha256(convert_to(projection, 'UTF8')), 'hex') IS DISTINCT FROM work_pin THEN
                reason := 'candidate_identity_mismatch';
              ELSIF work_pin IS NOT NULL THEN
                reason := 'technical_candidate_not_authorized';
              ELSIF probe_pin IS NOT NULL AND encode(sha256(convert_to(projection, 'UTF8')), 'hex') IS DISTINCT FROM probe_pin THEN
                reason := 'candidate_identity_mismatch';
              ELSIF probe_pin IS NOT NULL THEN
                reason := 'technical_candidate_not_authorized';
              ELSIF encode(sha256(convert_to(projection, 'UTF8')), 'hex') = 'c217f1b577d8055e1defd1ecc92173f7e63bc95d0056072fb2682f394e432319' THEN
                reason := 'technical_candidate_not_authorized';
              ELSE
                reason := 'candidate_identity_unbound';
              END IF;
            END IF;
          ELSIF reason IS NULL THEN
            reason := 'contract_not_authorized';
          END IF;
          technical := reason IN ('technical_candidate_not_authorized', 'technical_binding_not_legal_approval');
          IF technical AND jsonb_array_length(spans) > 0 THEN
            diagnostic := encode(sha256(convert_to(
              'passage-diagnostic-v1' || E'\n' || 'binding_package' || E'\n' || 'HOLD' || E'\n' || mode || E'\n' || 'parts' ||
              (SELECT coalesce(string_agg(E'\n' || (span->>'startOffset') || ' ' || (span->>'endOffset') || ' ' || (span->>'sha256'), '' ORDER BY ord), '')
               FROM jsonb_array_elements(spans) WITH ORDINALITY listed(span, ord)),
            'UTF8')), 'hex');
          END IF;
          RETURN jsonb_build_object(
            'gap', reason,
            'failures', CASE WHEN technical THEN '[]'::jsonb ELSE jsonb_build_array(reason) END,
            'legal', 'NOT_RUN', 'passage', NULL, 'passageSha256', NULL, 'approvalPin', NULL,
            'normalizationContract', 'official-html-v1', 'contractVersion', 1, 'bindingContract', 'passage-binding-v1',
            'originalIdentity', identity, 'originalUrl', shown_url, 'originalEdition', shown_edition,
            'originalRetrievedAt', shown_retrieved, 'originalBytes', shown_bytes, 'originalSha256', shown_sha,
            'diagnosticRole', CASE WHEN technical THEN 'diagnostic_not_approval_pin' ELSE 'NOT_RUN' END,
            'diagnosticSha256', diagnostic, 'mode', mode, 'authorizedPinCount', 0,
            'rules', jsonb_build_array(jsonb_build_object(
              'id', 'binding_package', 'status', 'HOLD', 'sectionId', mode, 'contractVersion', 1,
              'coordinateUnit', 'utf8-byte', 'offsetSpace', 'raw-html-v1', 'offsetBase', 0, 'end', 'exclusive',
              'location', CASE WHEN technical THEN 'parts' ELSE 'open' END,
              'spans', CASE WHEN technical THEN spans ELSE '[]'::jsonb END,
              'diagnosticRole', CASE WHEN technical THEN 'diagnostic_not_approval_pin' ELSE 'NOT_RUN' END,
              'diagnosticBytes', CASE WHEN technical THEN (SELECT coalesce(sum((span->>'bytes')::integer), 0) FROM jsonb_array_elements(spans) span) ELSE NULL END,
              'diagnosticSha256', diagnostic, 'approvalPin', NULL)));
        END;
      END IF;
      IF p_evidence = 'CONTRACT-PRESENTATION' THEN
        BEGIN
          presented := html::jsonb;
        EXCEPTION WHEN others THEN
          presented := NULL;
        END;
        IF presented IS NULL OR jsonb_typeof(presented) <> 'object' THEN
          reason := 'contract_not_authorized';
        ELSIF presented->>'contractVersion' IS DISTINCT FROM 'passage-binding-v1' THEN
          reason := 'contract_version_stale';
        ELSE
          expected_source := CASE WHEN presented->>'evidenceId' = 'SYNTHETIC-BINDING-1' THEN 'https://example.invalid/synthetic-binding' ELSE NULL END;
          expected_scope := CASE WHEN presented->>'evidenceId' = 'SYNTHETIC-BINDING-1' THEN 'synthetic-local' ELSE NULL END;
          IF jsonb_exists(presented, 'sourceUrl') AND presented->>'sourceUrl' IS DISTINCT FROM expected_source THEN
            reason := 'source_changed';
          ELSIF jsonb_exists(presented, 'scope') AND presented->>'scope' IS DISTINCT FROM expected_scope THEN
            reason := 'scope_mismatch';
          ELSIF presented->>'evidenceId' = 'SYNTHETIC-BINDING-1' AND presented->>'decisionRef' IS DISTINCT FROM 'NOT_A_TL_DECISION' THEN
            reason := 'decision_ref_mismatch';
          ELSIF COALESCE(presented->>'evidenceId', '') <> 'SYNTHETIC-BINDING-1' AND presented->'decisionRef' IS DISTINCT FROM 'null'::jsonb THEN
            reason := 'decision_ref_mismatch';
          ELSIF presented->>'evidenceId' = 'SYNTHETIC-BINDING-1' AND presented <> '{"contractVersion":"passage-binding-v1","evidenceId":"SYNTHETIC-BINDING-1","ruleId":"synthetic_binding_complete","sourceUrl":"https://example.invalid/synthetic-binding","legalState":"SYNTHETIC_NOT_LAW","retrievedAt":"2026-12-03T00:00:00Z","editorialEdition":"synthetic-not-a-law","originalBytes":104,"originalSha256":"4ad563955d8bfe96b9905555677df22068a3a3930016c10386e22292ecceb89d","sectionId":"synthetic-binding","scope":"synthetic-local","modality":"recommendation","requiredParts":["part-a","part-b"],"reviewStatus":"SYNTHETIC_TECHNICAL_ONLY","decisionRef":"NOT_A_TL_DECISION","spans":[{"startOffset":47,"endOffset":59,"sha256":"995c158c8798ea61f514207354e9fd514f277091f5c2cb6da2e9320c2d558f5a","bytes":12,"partId":"part-a"},{"startOffset":78,"endOffset":90,"sha256":"5915f30856e546b80b50b29c191ede32e522dedecfd089f282aa204f0bd235f1","bytes":12,"partId":"part-b"}]}'::jsonb THEN
            reason := 'contract_not_authorized';
          ELSIF COALESCE(presented->>'evidenceId', '') <> 'SYNTHETIC-BINDING-1' AND presented <> jsonb_build_object(
            'contractVersion', 'passage-binding-v1', 'evidenceId', presented->>'evidenceId', 'bindingStatus', 'OPEN',
            'sourceUrl', NULL, 'legalState', 'NOT_RUN', 'retrievedAt', NULL, 'editorialEdition', NULL,
            'originalBytes', NULL, 'originalSha256', NULL, 'sectionId', NULL, 'scope', NULL, 'modality', NULL,
            'requiredParts', '[]'::jsonb, 'reviewStatus', 'OPEN', 'decisionRef', NULL, 'spans', '[]'::jsonb
          ) THEN
            reason := 'contract_not_authorized';
          ELSIF presented->>'evidenceId' = 'SYNTHETIC-BINDING-1' AND (
            presented->>'originalSha256' IS DISTINCT FROM '4ad563955d8bfe96b9905555677df22068a3a3930016c10386e22292ecceb89d'
            OR COALESCE(presented->'spans', '[]'::jsonb) <> '[{"startOffset":47,"endOffset":59,"sha256":"995c158c8798ea61f514207354e9fd514f277091f5c2cb6da2e9320c2d558f5a","bytes":12,"partId":"part-a"},{"startOffset":78,"endOffset":90,"sha256":"5915f30856e546b80b50b29c191ede32e522dedecfd089f282aa204f0bd235f1","bytes":12,"partId":"part-b"}]'::jsonb
          ) THEN
            reason := 'contract_not_authorized';
          ELSIF COALESCE(presented->>'evidenceId', '') <> 'SYNTHETIC-BINDING-1' AND (
            jsonb_array_length(COALESCE(presented->'spans', '[]'::jsonb)) <> 0
            OR presented->>'originalSha256' IS NOT NULL
          ) THEN
            reason := 'contract_not_authorized';
          ELSE
            reason := 'contract_presentation_is_not_a_document';
          END IF;
        END IF;
        RETURN jsonb_build_object(
          'gap', reason, 'failures', jsonb_build_array(reason), 'legal', 'NOT_RUN', 'passage', NULL, 'passageSha256', NULL, 'approvalPin', NULL,
          'normalizationContract', 'official-html-v1', 'contractVersion', 1, 'bindingContract', 'passage-binding-v1', 'originalIdentity', 'NOT_RUN',
          'originalUrl', NULL, 'originalEdition', NULL, 'originalRetrievedAt', NULL, 'originalBytes', NULL, 'originalSha256', NULL,
          'diagnosticRole', 'NOT_RUN', 'diagnosticSha256', NULL,
          'rules', jsonb_build_array(jsonb_build_object(
            'id', 'contract_binding', 'status', 'HOLD', 'sectionId', COALESCE(presented->>'evidenceId', 'CONTRACT-PRESENTATION'),
            'contractVersion', 1, 'coordinateUnit', 'utf8-byte', 'offsetSpace', 'raw-html-v1', 'offsetBase', 0, 'end', 'exclusive',
            'location', 'open', 'spans', '[]'::jsonb, 'diagnosticRole', 'NOT_RUN', 'diagnosticBytes', NULL, 'diagnosticSha256', NULL, 'approvalPin', NULL)));
      END IF;
      IF p_evidence = 'SYNTHETIC-BINDING-1' THEN
        reason := NULL;
        IF (length(html) - length(replace(html, 'PART-A-TEXT.', ''))) / length('PART-A-TEXT.') > 1
           OR (length(html) - length(replace(html, 'PART-B-TEXT.', ''))) / length('PART-B-TEXT.') > 1 THEN
          reason := 'passage_binding_ambiguous';
        ELSIF octet_length(convert_to(html, 'UTF8')) < 90 THEN
          reason := 'missing_part';
        ELSE
          slice := substring(convert_to(html, 'UTF8') FROM 48 FOR 12);
          part_a_at := position('PART-A-TEXT.' IN html) - 1;
          IF encode(pg_catalog.sha256(slice), 'hex') IS DISTINCT FROM '995c158c8798ea61f514207354e9fd514f277091f5c2cb6da2e9320c2d558f5a' THEN
            reason := CASE WHEN part_a_at >= 0 AND part_a_at <> 47 THEN 'passage_range_mismatch' ELSE 'passage_digest_mismatch' END;
          ELSE
            slice := substring(convert_to(html, 'UTF8') FROM 79 FOR 12);
            part_b_at := position('PART-B-TEXT.' IN html) - 1;
            IF encode(pg_catalog.sha256(slice), 'hex') IS DISTINCT FROM '5915f30856e546b80b50b29c191ede32e522dedecfd089f282aa204f0bd235f1' THEN
              reason := CASE WHEN part_b_at >= 0 AND part_b_at <> 78 THEN 'passage_range_mismatch' ELSE 'passage_digest_mismatch' END;
            ELSIF encode(pg_catalog.sha256(convert_to(html, 'UTF8')), 'hex') IS DISTINCT FROM '4ad563955d8bfe96b9905555677df22068a3a3930016c10386e22292ecceb89d' THEN
              reason := 'original_changed';
            END IF;
          END IF;
        END IF;
        IF reason IS NULL THEN
          RETURN jsonb_build_object(
            'gap', 'technical_binding_not_legal_approval', 'failures', '[]'::jsonb, 'legal', 'NOT_RUN', 'passage', NULL, 'passageSha256', NULL, 'approvalPin', NULL,
            'normalizationContract', 'official-html-v1', 'contractVersion', 1, 'bindingContract', 'passage-binding-v1', 'originalIdentity', 'SYNTHETIC_NOT_AN_ORIGINAL',
            'originalUrl', 'https://example.invalid/synthetic-binding', 'originalEdition', 'synthetic-not-a-law', 'originalRetrievedAt', '2026-12-03T00:00:00Z',
            'originalBytes', 104, 'originalSha256', '4ad563955d8bfe96b9905555677df22068a3a3930016c10386e22292ecceb89d',
            'diagnosticRole', 'diagnostic_not_approval_pin', 'diagnosticSha256', 'e2673af1b2cad0d36c173d867e20d87642c7959c785242cdd2c02b59530ddebf',
            'rules', jsonb_build_array(jsonb_build_object(
              'id', 'synthetic_binding_complete', 'status', 'HOLD', 'sectionId', 'synthetic-binding', 'contractVersion', 1,
              'coordinateUnit', 'utf8-byte', 'offsetSpace', 'raw-html-v1', 'offsetBase', 0, 'end', 'exclusive', 'location', 'parts',
              'spans', '[{"startOffset":47,"endOffset":59,"bytes":12,"sha256":"995c158c8798ea61f514207354e9fd514f277091f5c2cb6da2e9320c2d558f5a"},{"startOffset":78,"endOffset":90,"bytes":12,"sha256":"5915f30856e546b80b50b29c191ede32e522dedecfd089f282aa204f0bd235f1"}]'::jsonb,
              'diagnosticRole', 'diagnostic_not_approval_pin', 'diagnosticBytes', 24, 'approvalPin', NULL,
              'diagnosticSha256', 'e2673af1b2cad0d36c173d867e20d87642c7959c785242cdd2c02b59530ddebf')));
        END IF;
        RETURN jsonb_build_object(
          'gap', reason, 'failures', jsonb_build_array(reason), 'legal', 'NOT_RUN', 'passage', NULL, 'passageSha256', NULL, 'approvalPin', NULL,
          'normalizationContract', 'official-html-v1', 'contractVersion', 1, 'bindingContract', 'passage-binding-v1', 'originalIdentity', 'SYNTHETIC_NOT_AN_ORIGINAL',
          'originalUrl', NULL, 'originalEdition', NULL, 'originalRetrievedAt', NULL, 'originalBytes', NULL, 'originalSha256', NULL,
          'diagnosticRole', 'NOT_RUN', 'diagnosticSha256', NULL,
          'rules', jsonb_build_array(jsonb_build_object(
            'id', 'synthetic_binding_complete', 'status', 'HOLD', 'sectionId', 'synthetic-binding', 'contractVersion', 1,
            'coordinateUnit', 'utf8-byte', 'offsetSpace', 'raw-html-v1', 'offsetBase', 0, 'end', 'exclusive', 'location', 'open',
            'spans', '[]'::jsonb, 'diagnosticRole', 'NOT_RUN', 'diagnosticBytes', NULL, 'diagnosticSha256', NULL, 'approvalPin', NULL)));
      END IF;
      rules := CASE p_evidence
        WHEN 'K5-01' THEN jsonb_build_array(
          jsonb_build_object('id','k5_01_s2_three_day_exception','sectionId','§ 2'),
          jsonb_build_object('id','k5_01_s3_registration_deadline','sectionId','§ 3'),
          jsonb_build_object('id','k5_01_s4_deregistration_deadline','sectionId','§ 4'),
          jsonb_build_object('id','k5_01_s5_lodging_24_hours','sectionId','§ 5'),
          jsonb_build_object('id','k5_01_s5_over_two_months','sectionId','§ 5'),
          jsonb_build_object('id','k5_01_s5_family','sectionId','§ 5'),
          jsonb_build_object('id','k5_01_s5_group','sectionId','§ 5'),
          jsonb_build_object('id','k5_01_s10_operator_register','sectionId','§ 10'))
        WHEN 'K5-02' THEN jsonb_build_array(jsonb_build_object('id','k5_02_fee_free_registration_sentence','sectionId','Anmeldung eines neuen Hauptwohnsitzes oder Nebenwohnsitzes'))
        WHEN 'K5-03' THEN jsonb_build_array(
          jsonb_build_object('id','k5_03_guest_register_duty','sectionId','div#content'),
          jsonb_build_object('id','k5_03_registration_24_hours','sectionId','div#content'),
          jsonb_build_object('id','k5_03_departure','sectionId','div#content'),
          jsonb_build_object('id','k5_03_ortstaxe_sentence','sectionId','div#content'))
        WHEN 'K6-01' THEN jsonb_build_array(jsonb_build_object('id','k6_01_minor_consent_passage','sectionId','header-einreise-sktv4d'))
        ELSE jsonb_build_array(
          jsonb_build_object('id','k6_02_annex_vii_points_6_1_to_6_3','sectionId','Annex VII'),
          jsonb_build_object('id','k6_02_article_32_internal_borders','sectionId','Article 32'))
      END;
      RETURN jsonb_build_object(
        'gap', 'passage_binding_open', 'failures', jsonb_build_array('passage_binding_open'), 'legal', 'NOT_RUN', 'passage', NULL, 'passageSha256', NULL, 'approvalPin', NULL,
        'normalizationContract', 'official-html-v1', 'contractVersion', 1, 'bindingContract', 'passage-binding-v1', 'originalIdentity', 'NOT_RUN',
        'originalUrl', NULL, 'originalEdition', NULL, 'originalRetrievedAt', NULL, 'originalBytes', NULL, 'originalSha256', NULL,
        'diagnosticRole', 'NOT_RUN', 'diagnosticSha256', NULL,
        'rules', (SELECT COALESCE(jsonb_agg(item || jsonb_build_object(
          'status','HOLD','contractVersion',1,'coordinateUnit','utf8-byte','offsetSpace','raw-html-v1','offsetBase',0,'end','exclusive',
          'location','open','spans','[]'::jsonb,'diagnosticRole','NOT_RUN','diagnosticBytes',NULL,'diagnosticSha256',NULL,'approvalPin',NULL)), '[]'::jsonb)
          FROM jsonb_array_elements(rules) AS item));
    END;
  END IF;
  IF p_evidence = 'K5-01' THEN
    IF official_v3_at_private.paragraph_raw_count_v3(text_norm, 2)
       + official_v3_at_private.paragraph_raw_count_v3(text_norm, 3)
       + official_v3_at_private.paragraph_raw_count_v3(text_norm, 4)
       + official_v3_at_private.paragraph_raw_count_v3(text_norm, 5)
       + official_v3_at_private.paragraph_raw_count_v3(text_norm, 10) > 96 THEN
      RAISE EXCEPTION 'PASSAGE_SEARCH_LIMIT' USING ERRCODE = 'P0001';
    END IF;
    IF coalesce(array_length(official_v3_at_private.paragraph_chunks_v3(text_norm, 2), 1), 0)
       + coalesce(array_length(official_v3_at_private.paragraph_chunks_v3(text_norm, 3), 1), 0)
       + coalesce(array_length(official_v3_at_private.paragraph_chunks_v3(text_norm, 4), 1), 0)
       + coalesce(array_length(official_v3_at_private.paragraph_chunks_v3(text_norm, 5), 1), 0)
       + coalesce(array_length(official_v3_at_private.paragraph_chunks_v3(text_norm, 10), 1), 0) > 30 THEN
      RAISE EXCEPTION 'PASSAGE_SEARCH_LIMIT' USING ERRCODE = 'P0001';
    END IF;
    rules := rules || jsonb_build_array(
      official_v3_at_private.diag_rule_v3('k5_01_s2_three_day_exception', official_v3_at_private.section_status_v3(official_v3_at_private.paragraph_chunks_v3(text_norm, 2), ARRAY['Wohnung','drei Tage','ausgenommen'], ARRAY['nicht ausgenommen']), '§ 2', official_v3_at_private.section_passages_v3(official_v3_at_private.paragraph_chunks_v3(text_norm, 2), ARRAY['Wohnung','drei Tage','ausgenommen'], ARRAY['nicht ausgenommen']), text_norm, 'single'),
      official_v3_at_private.diag_rule_v3('k5_01_s3_registration_deadline', official_v3_at_private.section_status_v3(official_v3_at_private.paragraph_chunks_v3(text_norm, 3), ARRAY['Anmeldung','binnen drei Tagen'], ARRAY['nicht binnen']), '§ 3', official_v3_at_private.section_passages_v3(official_v3_at_private.paragraph_chunks_v3(text_norm, 3), ARRAY['Anmeldung','binnen drei Tagen'], ARRAY['nicht binnen']), text_norm, 'single'),
      official_v3_at_private.diag_rule_v3('k5_01_s4_deregistration_deadline', official_v3_at_private.section_status_v3(official_v3_at_private.paragraph_chunks_v3(text_norm, 4), ARRAY['Abmeldung','binnen drei Tagen'], ARRAY['nicht binnen']), '§ 4', official_v3_at_private.section_passages_v3(official_v3_at_private.paragraph_chunks_v3(text_norm, 4), ARRAY['Abmeldung','binnen drei Tagen'], ARRAY['nicht binnen']), text_norm, 'single'),
      official_v3_at_private.diag_rule_v3('k5_01_s5_lodging_24_hours', official_v3_at_private.section_status_v3(official_v3_at_private.paragraph_chunks_v3(text_norm, 5), ARRAY['Beherbergungsgäste','24 Stunden'], ARRAY['nicht binnen']), '§ 5', official_v3_at_private.section_passages_v3(official_v3_at_private.paragraph_chunks_v3(text_norm, 5), ARRAY['Beherbergungsgäste','24 Stunden'], ARRAY['nicht binnen']), text_norm, 'single'),
      official_v3_at_private.diag_rule_v3('k5_01_s5_over_two_months', official_v3_at_private.section_status_v3(official_v3_at_private.paragraph_chunks_v3(text_norm, 5), ARRAY['zwei Monate','zusätzlich'], ARRAY['nicht zusätzlich']), '§ 5', official_v3_at_private.section_passages_v3(official_v3_at_private.paragraph_chunks_v3(text_norm, 5), ARRAY['zwei Monate','zusätzlich'], ARRAY['nicht zusätzlich']), text_norm, 'single'),
      official_v3_at_private.diag_rule_v3('k5_01_s5_family', official_v3_at_private.section_status_v3(official_v3_at_private.paragraph_chunks_v3(text_norm, 5), ARRAY['Familie','gemeinsam'], ARRAY[]::text[]), '§ 5', official_v3_at_private.section_passages_v3(official_v3_at_private.paragraph_chunks_v3(text_norm, 5), ARRAY['Familie','gemeinsam'], ARRAY[]::text[]), text_norm, 'single'),
      official_v3_at_private.diag_rule_v3('k5_01_s5_group', official_v3_at_private.section_status_v3(official_v3_at_private.paragraph_chunks_v3(text_norm, 5), ARRAY['Reisegruppe','Sammelliste'], ARRAY[]::text[]), '§ 5', official_v3_at_private.section_passages_v3(official_v3_at_private.paragraph_chunks_v3(text_norm, 5), ARRAY['Reisegruppe','Sammelliste'], ARRAY[]::text[]), text_norm, 'single'),
      official_v3_at_private.diag_rule_v3('k5_01_s10_operator_register', official_v3_at_private.section_status_v3(official_v3_at_private.paragraph_chunks_v3(text_norm, 10), ARRAY['Betreiber','Gästeverzeichnis','sieben Jahre'], ARRAY[]::text[]), '§ 10', official_v3_at_private.section_passages_v3(official_v3_at_private.paragraph_chunks_v3(text_norm, 10), ARRAY['Betreiber','Gästeverzeichnis','sieben Jahre'], ARRAY[]::text[]), text_norm, 'single')
    );
  ELSIF p_evidence = 'K5-02' THEN
    IF coalesce(array_length(official_v3_at_private.heading_sections_v3(text_norm, 'Wohnsitzanmeldung', ARRAY['Gästeverzeichnis','Minderjährige']), 1), 0) = 0 THEN
      rules := rules || jsonb_build_array(official_v3_at_private.diag_rule_v3('k5_02_section_absent', 'FAIL', 'Wohnsitzanmeldung', ARRAY[]::text[], text_norm, 'none'));
    ELSE
      rules := rules || jsonb_build_array(official_v3_at_private.diag_rule_v3('k5_02_fee_free_registration_sentence', CASE official_v3_at_private.proposition_v3(official_v3_at_private.heading_sections_v3(text_norm, 'Wohnsitzanmeldung', ARRAY['Gästeverzeichnis','Minderjährige']), ARRAY['gebührenfrei','Meldezettel','Unterschrift'], ARRAY['nicht gebührenfrei']) WHEN 'hold' THEN 'HOLD' ELSE 'FAIL' END, 'Wohnsitzanmeldung', official_v3_at_private.matching_sentences_v3(official_v3_at_private.heading_sections_v3(text_norm, 'Wohnsitzanmeldung', ARRAY['Gästeverzeichnis','Minderjährige']), ARRAY['gebührenfrei','Meldezettel','Unterschrift'], ARRAY['nicht gebührenfrei']), text_norm, 'single'));
    END IF;
  ELSIF p_evidence = 'K5-03' THEN
    IF coalesce(array_length(official_v3_at_private.heading_sections_v3(text_norm, 'Gästeverzeichnis', ARRAY['Minderjährige','Wohnsitzanmeldung']), 1), 0) = 0 THEN
      rules := rules || jsonb_build_array(official_v3_at_private.diag_rule_v3('k5_03_section_absent', 'FAIL', 'Gästeverzeichnis', ARRAY[]::text[], text_norm, 'none'));
    ELSE
      rules := rules || jsonb_build_array(
        official_v3_at_private.diag_rule_v3('k5_03_guest_register_duty', CASE official_v3_at_private.proposition_v3(official_v3_at_private.heading_sections_v3(text_norm, 'Gästeverzeichnis', ARRAY['Minderjährige','Wohnsitzanmeldung']), ARRAY['Gästeverzeichnis','führen'], ARRAY[]::text[]) WHEN 'hold' THEN 'HOLD' ELSE 'FAIL' END, 'Gästeverzeichnis', official_v3_at_private.matching_sentences_v3(official_v3_at_private.heading_sections_v3(text_norm, 'Gästeverzeichnis', ARRAY['Minderjährige','Wohnsitzanmeldung']), ARRAY['Gästeverzeichnis','führen'], ARRAY[]::text[]), text_norm, 'single'),
        official_v3_at_private.diag_rule_v3('k5_03_ortstaxe_sentence', CASE official_v3_at_private.proposition_v3(official_v3_at_private.heading_sections_v3(text_norm, 'Gästeverzeichnis', ARRAY['Minderjährige','Wohnsitzanmeldung']), ARRAY['Ortstaxe','lokalem Recht'], ARRAY['keine Einreiseformulare']) WHEN 'hold' THEN 'HOLD' ELSE 'FAIL' END, 'Gästeverzeichnis', official_v3_at_private.matching_sentences_v3(official_v3_at_private.heading_sections_v3(text_norm, 'Gästeverzeichnis', ARRAY['Minderjährige','Wohnsitzanmeldung']), ARRAY['Ortstaxe','lokalem Recht'], ARRAY['keine Einreiseformulare']), text_norm, 'single'),
        official_v3_at_private.diag_rule_v3('k5_03_fremdenverkehrsabgabe_sentence', CASE official_v3_at_private.proposition_v3(official_v3_at_private.heading_sections_v3(text_norm, 'Gästeverzeichnis', ARRAY['Minderjährige','Wohnsitzanmeldung']), ARRAY['Fremdenverkehrsabgabe','lokal'], ARRAY['keine Einreiseformulare']) WHEN 'hold' THEN 'HOLD' ELSE 'FAIL' END, 'Gästeverzeichnis', official_v3_at_private.matching_sentences_v3(official_v3_at_private.heading_sections_v3(text_norm, 'Gästeverzeichnis', ARRAY['Minderjährige','Wohnsitzanmeldung']), ARRAY['Fremdenverkehrsabgabe','lokal'], ARRAY['keine Einreiseformulare']), text_norm, 'single')
      );
    END IF;
  ELSIF p_evidence = 'K6-01' THEN
    IF coalesce(array_length(official_v3_at_private.heading_sections_v3(text_norm, 'Minderjährige', ARRAY['Annex VII','Wohnsitzanmeldung']), 1), 0) = 0 THEN
      rules := rules || jsonb_build_array(official_v3_at_private.diag_rule_v3('k6_01_section_absent', 'FAIL', 'Minderjährige', ARRAY[]::text[], text_norm, 'none'));
    ELSIF EXISTS (
      SELECT 1 FROM unnest(official_v3_at_private.heading_sections_v3(text_norm, 'Minderjährige', ARRAY['Annex VII','Wohnsitzanmeldung'])) AS chunk
      WHERE chunk LIKE '%nicht empfohlen%' OR chunk LIKE '%keine Zustimmung%' OR chunk LIKE '%gültig%'
    ) THEN
      rules := rules || jsonb_build_array(official_v3_at_private.diag_rule_v3('k6_01_consent_negated_or_wrong_topic', 'FAIL', 'Minderjährige', ARRAY[]::text[], text_norm, 'none'));
    ELSE
      rules := rules || jsonb_build_array(official_v3_at_private.diag_rule_v3('k6_01_minor_consent_passage', CASE official_v3_at_private.proposition_v3(official_v3_at_private.heading_sections_v3(text_norm, 'Minderjährige', ARRAY['Annex VII','Wohnsitzanmeldung']), ARRAY['unter 18','eigenes Reisedokument','ohne gesetzlichen Vertreter','formlose Zustimmung','empfohlen'], ARRAY[]::text[]) WHEN 'hold' THEN 'HOLD' ELSE 'FAIL' END, 'Minderjährige', official_v3_at_private.matching_sentences_v3(official_v3_at_private.heading_sections_v3(text_norm, 'Minderjährige', ARRAY['Annex VII','Wohnsitzanmeldung']), ARRAY['unter 18','eigenes Reisedokument','ohne gesetzlichen Vertreter','formlose Zustimmung','empfohlen'], ARRAY[]::text[]), text_norm, 'single'));
    END IF;
  ELSIF p_evidence = 'K6-02' THEN
    annex := NULL;
    article := NULL;
    hits := 0;
    base := 1;
    LOOP
      EXIT WHEN base > char_length(text_norm);
      rel := position('Annex VII' IN substring(text_norm FROM base));
      EXIT WHEN rel = 0;
      abs_at := base + rel - 1;
      IF abs_at < base THEN
        RAISE EXCEPTION 'PASSAGE_CURSOR_STALLED' USING ERRCODE = '54000';
      END IF;
      IF (CASE WHEN abs_at = 1 THEN ' ' ELSE substring(text_norm FROM abs_at - 1 FOR 1) END) <> ' '
         OR coalesce(substring(text_norm FROM abs_at + char_length('Annex VII') FOR 1), ' ') ~ '[0-9A-Za-zÄÖÜäöü_]' THEN
        base := abs_at + 1;
        CONTINUE;
      END IF;
      scanned := scanned + 1;
      IF scanned > 30 THEN
        RAISE EXCEPTION 'PASSAGE_SEARCH_LIMIT' USING ERRCODE = 'P0001';
      END IF;
      IF official_v3_at_private.bounded_mark_class_v3(text_norm, abs_at, char_length('Annex VII')) IS DISTINCT FROM 'real' THEN
        base := abs_at + char_length('Annex VII');
        CONTINUE;
      END IF;
      rest := substring(text_norm FROM abs_at);
      cut := position(' Article ' IN substring(rest FROM char_length('Annex VII') + 1));
      found := btrim(CASE WHEN cut = 0 THEN rest ELSE substring(rest FROM 1 FOR char_length('Annex VII') + cut - 1) END);
      IF official_v3_at_private.token_in_v3(official_v3_at_private.point_slice_v3(found, '6.1'), 'accompanied')
         AND official_v3_at_private.token_in_v3(official_v3_at_private.point_slice_v3(found, '6.1'), 'external')
         AND official_v3_at_private.token_in_v3(official_v3_at_private.point_slice_v3(found, '6.2'), 'custody')
         AND official_v3_at_private.token_in_v3(official_v3_at_private.point_slice_v3(found, '6.3'), 'unaccompanied')
         AND NOT official_v3_at_private.sentence_negated_v3(official_v3_at_private.point_slice_v3(found, '6.1'))
         AND NOT official_v3_at_private.sentence_negated_v3(official_v3_at_private.point_slice_v3(found, '6.2'))
         AND NOT official_v3_at_private.sentence_negated_v3(official_v3_at_private.point_slice_v3(found, '6.3')) THEN
        hits := hits + 1;
        annex := found;
      END IF;
      base := abs_at + char_length('Annex VII');
    END LOOP;
    annex_hits := hits;
    hits := 0;
    scanned := 0;
    base := 1;
    LOOP
      EXIT WHEN base > char_length(text_norm);
      rel := position('Article 32' IN substring(text_norm FROM base));
      EXIT WHEN rel = 0;
      abs_at := base + rel - 1;
      IF abs_at < base THEN
        RAISE EXCEPTION 'PASSAGE_CURSOR_STALLED' USING ERRCODE = '54000';
      END IF;
      IF (CASE WHEN abs_at = 1 THEN ' ' ELSE substring(text_norm FROM abs_at - 1 FOR 1) END) <> ' '
         OR coalesce(substring(text_norm FROM abs_at + char_length('Article 32') FOR 1), ' ') ~ '[0-9A-Za-zÄÖÜäöü_]' THEN
        base := abs_at + 1;
        CONTINUE;
      END IF;
      scanned := scanned + 1;
      IF scanned > 30 THEN
        RAISE EXCEPTION 'PASSAGE_SEARCH_LIMIT' USING ERRCODE = 'P0001';
      END IF;
      IF official_v3_at_private.bounded_mark_class_v3(text_norm, abs_at, char_length('Article 32')) IS DISTINCT FROM 'real' THEN
        base := abs_at + char_length('Article 32');
        CONTINUE;
      END IF;
      rest := substring(text_norm FROM abs_at);
      cut := position(' Article 33' IN substring(rest FROM char_length('Article 32') + 1));
      found := btrim(CASE WHEN cut = 0 THEN rest ELSE substring(rest FROM 1 FOR char_length('Article 32') + cut - 1) END);
      IF (
           SELECT count(*) FROM unnest(official_v3_at_private.split_sentences_v3(found)) AS sentence
           WHERE official_v3_at_private.token_in_v3(sentence, 'internal borders')
             AND official_v3_at_private.token_in_v3(sentence, 'reintroduced')
             AND official_v3_at_private.token_in_v3(sentence, 'apply')
             AND NOT (lower(sentence) ~ '(^|[^0-9a-zäöü_])(nicht|keinen|keinem|keiner|keine|kein|never|not)([^0-9a-zäöü_]|$)')
         ) = 1
         AND (
           SELECT count(*) FROM unnest(official_v3_at_private.split_sentences_v3(found)) AS sentence
           WHERE official_v3_at_private.token_in_v3(sentence, 'internal borders')
             AND official_v3_at_private.token_in_v3(sentence, 'reintroduced')
             AND official_v3_at_private.token_in_v3(sentence, 'apply')
             AND lower(sentence) ~ '(^|[^0-9a-zäöü_])(nicht|keinen|keinem|keiner|keine|kein|never|not)([^0-9a-zäöü_]|$)'
         ) = 0 THEN
        hits := hits + 1;
        article := found;
      END IF;
      base := abs_at + char_length('Article 32');
    END LOOP;
    IF annex_hits > 1 OR hits > 1 THEN
      rules := rules || jsonb_build_array(official_v3_at_private.diag_rule_v3('k6_02_section_ambiguous', 'FAIL', 'Annex VII', ARRAY[]::text[], text_norm, 'none'));
    ELSE
      point_one := '';
      point_two := '';
      point_three := '';
      IF annex IS NOT NULL THEN
        point_one := official_v3_at_private.point_slice_v3(annex, '6.1');
        point_two := official_v3_at_private.point_slice_v3(annex, '6.2');
        point_three := official_v3_at_private.point_slice_v3(annex, '6.3');
      END IF;
      article_sentence := NULL;
      IF article IS NOT NULL THEN
        SELECT sentence INTO article_sentence
        FROM unnest(official_v3_at_private.split_sentences_v3(article)) AS sentence
        WHERE official_v3_at_private.token_in_v3(sentence, 'internal borders')
          AND official_v3_at_private.token_in_v3(sentence, 'reintroduced')
          AND official_v3_at_private.token_in_v3(sentence, 'apply')
          AND NOT (lower(sentence) ~ '(^|[^0-9a-zäöü_])(nicht|keinen|keinem|keiner|keine|kein|never|not)([^0-9a-zäöü_]|$)')
        LIMIT 1;
      END IF;
      rules := rules || jsonb_build_array(
        official_v3_at_private.diag_rule_v3('k6_02_annex_vii_points_6_1_to_6_3', CASE WHEN point_one <> '' AND point_two <> '' AND point_three <> '' THEN 'HOLD' ELSE 'FAIL' END, 'Annex VII', CASE WHEN point_one <> '' AND point_two <> '' AND point_three <> '' THEN ARRAY[point_one, point_two, point_three] ELSE ARRAY[]::text[] END, text_norm, CASE WHEN point_one <> '' AND point_two <> '' AND point_three <> '' THEN 'parts' ELSE 'none' END),
        official_v3_at_private.diag_rule_v3('k6_02_article_32_internal_borders', CASE WHEN article_sentence IS NULL THEN 'FAIL' ELSE 'HOLD' END, 'Article 32', CASE WHEN article_sentence IS NULL THEN ARRAY[]::text[] ELSE ARRAY[article_sentence] END, text_norm, 'single')
      );
    END IF;
  ELSE
    rules := jsonb_build_array(official_v3_at_private.diag_rule_v3('evidence_not_in_passage_contract', 'FAIL', NULL, ARRAY[]::text[], text_norm, 'none'));
  END IF;
  SELECT value->>'id' INTO gap FROM jsonb_array_elements(rules) WITH ORDINALITY AS listed(value, ord) WHERE value->>'status' = 'FAIL' ORDER BY ord LIMIT 1;
  IF gap IS NULL THEN
    gap := 'passage_identity_not_verified';
  END IF;
  passage := NULL;
  SELECT CASE WHEN count(*) = 0 THEN NULL ELSE encode(pg_catalog.sha256(convert_to(string_agg(canon, E'\n---\n' ORDER BY ord), 'UTF8')), 'hex') END
    INTO located
  FROM (
    SELECT ord, concat_ws(E'\n', 'passage-diagnostic-v1', value->>'id', value->>'status', coalesce(value->>'sectionId', '-'), value->>'location',
      (SELECT string_agg((item->>'startOffset') || ' ' || (item->>'endOffset') || ' ' || (item->>'sha256'), E'\n' ORDER BY span_ord)
       FROM jsonb_array_elements(value->'spans') WITH ORDINALITY AS spans(item, span_ord))) AS canon
    FROM jsonb_array_elements(rules) WITH ORDINALITY AS listed(value, ord)
    WHERE jsonb_array_length(coalesce(value->'spans', '[]'::jsonb)) > 0
  ) pieces;

  RETURN jsonb_build_object(
    'gap', gap,
    'legal', 'NOT_RUN',
    'failures', (SELECT coalesce(jsonb_agg(value->>'id' ORDER BY ord), '[]'::jsonb) FROM jsonb_array_elements(rules) WITH ORDINALITY AS listed(value, ord) WHERE value->>'status' = 'FAIL'),
    'passage', passage,
    'passageSha256', NULL,
    'approvalPin', NULL,
    'normalizationContract', 'official-html-v1',
    'contractVersion', 1,
    'originalIdentity', 'NOT_RUN',
    'originalUrl', NULL,
    'originalEdition', NULL,
    'originalRetrievedAt', NULL,
    'originalBytes', NULL,
    'originalSha256', NULL,
    'diagnosticRole', CASE WHEN located IS NULL THEN 'NOT_RUN' ELSE 'diagnostic_not_approval_pin' END,
    'diagnosticSha256', located,
    'rules', rules);
EXCEPTION
  WHEN SQLSTATE 'P0001' THEN
    IF SQLERRM <> 'PASSAGE_SEARCH_LIMIT' THEN
      RAISE;
    END IF;
    RETURN jsonb_build_object(
      'gap', 'passage_search_limit',
      'legal', 'NOT_RUN',
      'failures', jsonb_build_array('passage_search_limit'),
      'passage', NULL,
      'passageSha256', NULL,
      'approvalPin', NULL,
      'diagnosticRole', 'NOT_RUN',
      'diagnosticSha256', NULL,
      'normalizationContract', 'official-html-v1',
      'contractVersion', 1,
      'originalIdentity', 'NOT_RUN',
      'originalUrl', NULL,
      'originalEdition', NULL,
      'originalRetrievedAt', NULL,
      'originalBytes', NULL,
      'originalSha256', NULL,
      'rules', jsonb_build_array(official_v3_at_private.diag_rule_v3('passage_search_limit', 'FAIL', NULL, ARRAY[]::text[], '', 'none')));
END
$rules$;
REVOKE ALL ON FUNCTION official_v3_at_private.passage_rules_v3(text, text) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION official_v3_at_private.aggregate_passage_gaps_v3(p_results jsonb)
RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = pg_catalog AS $agg$
  SELECT coalesce(nullif(string_agg(fail, ',' ORDER BY result_ord, fail_ord), ''), 'passage_identity_not_verified')
  FROM jsonb_array_elements(coalesce(p_results, '[]'::jsonb)) WITH ORDINALITY AS results(result, result_ord)
  CROSS JOIN LATERAL jsonb_array_elements_text(coalesce(result->'failures', '[]'::jsonb)) WITH ORDINALITY AS fails(fail, fail_ord);
$agg$;
REVOKE ALL ON FUNCTION official_v3_at_private.aggregate_passage_gaps_v3(jsonb) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION official_v3_at_private.k5_k6_from_store_v3(p_passport text, p_as_of timestamptz, p_guard text, p_regime text)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = pg_catalog AS $store$
DECLARE
  sealed text;
  k5_revoked boolean;
  k6_revoked boolean;
  k5_hash boolean;
  k6_hash boolean;
  k5_time boolean;
  k6_time boolean;
  k5_text text;
  k6_portal text;
  k6_sgk text;
  k5_windows text;
  k6_windows text;
  w text;
  k5_url text;
  k5_support text;
  k5_tax text;
  k6_url text;
  k6_support text;
  k6_url_ok boolean;
  k5_at text;
  k5_support_at text;
  k6_at text;
  k6_support_at text;
  k5_slot jsonb;
  k6_slot jsonb;
  rules jsonb;
  k5_results jsonb := '[]'::jsonb;
  k6_results jsonb := '[]'::jsonb;
  k5_missing text;
  k6_missing text;
BEGIN
  IF p_as_of IS NULL OR p_passport NOT IN ('CH', 'DE', 'AT') THEN
    RETURN NULL;
  END IF;
  SELECT s.batch_id INTO sealed
  FROM official_v3_at_private.original_batch_seals_v3 s
  JOIN official_v3_at_private.whole_originals_v3 w ON w.batch_id = s.batch_id
  GROUP BY s.batch_id
  HAVING count(*) = 10 AND sum(w.body_bytes) = 7756026
  LIMIT 1;
  IF sealed IS NULL THEN
    RETURN NULL;
  END IF;
  SELECT
    bool_and(v.hash_ok) FILTER (WHERE v.evidence_id IN ('K5-01','K5-02','K5-03'))
      AND count(*) FILTER (WHERE v.evidence_id IN ('K5-01','K5-02','K5-03')) = 3,
    bool_and(v.hash_ok) FILTER (WHERE v.evidence_id IN ('K6-01','K6-02'))
      AND count(*) FILTER (WHERE v.evidence_id IN ('K6-01','K6-02')) = 2,
    bool_and(v.source_retrieved_at <= p_as_of) FILTER (WHERE v.evidence_id IN ('K5-01','K5-02','K5-03')),
    bool_and(v.source_retrieved_at <= p_as_of) FILTER (WHERE v.evidence_id IN ('K6-01','K6-02'))
  INTO k5_hash, k6_hash, k5_time, k6_time
  FROM (
    SELECT w.evidence_id, w.source_retrieved_at,
      w.official_url = p.official_url
      AND w.source_retrieved_at = p.source_retrieved_at
      AND w.editorial_edition IS NOT DISTINCT FROM p.editorial_edition
      AND w.content_type = p.content_type
      AND w.provenance = p.provenance
      AND octet_length(w.original_body) = p.body_bytes
      AND encode(pg_catalog.sha256(w.original_body), 'hex') = p.body_digest AS hash_ok
    FROM official_v3_at_private.whole_originals_v3 w
    JOIN official_v3_at_private.original_pins_v3 p ON p.evidence_id = w.evidence_id
    WHERE w.batch_id = sealed AND w.evidence_id IN ('K5-01','K5-02','K5-03','K6-01','K6-02')
  ) v;
  k5_revoked := EXISTS (
    SELECT 1 FROM official_v3_at_private.original_revocations_v3 r
    WHERE r.batch_id = sealed AND r.evidence_id IN ('K5-01','K5-02','K5-03'));
  k6_revoked := EXISTS (
    SELECT 1 FROM official_v3_at_private.original_revocations_v3 r
    WHERE r.batch_id = sealed AND r.evidence_id IN ('K6-01','K6-02'));
  k5_missing := CASE
    WHEN k5_revoked THEN 'original_batch_revoked'
    WHEN p_passport = 'DE' THEN 'de_k5_scope_not_proven_from_ch_originals'
    WHEN p_passport = 'AT' THEN 'at_registration_not_inferred_from_ch_guest_scope'
    WHEN k5_hash IS DISTINCT FROM true THEN 'k5_body_pin_mismatch'
    WHEN k5_time IS DISTINCT FROM true THEN 'k5_originals_not_in_authorized_read_path'
    WHEN p_guard IS DISTINCT FROM 'bg1_current' OR p_regime IS DISTINCT FROM 'ch_fza_free_movement' THEN 'k5_core_gate_closed'
    ELSE NULL END;
  k6_missing := CASE
    WHEN k6_revoked THEN 'original_batch_revoked'
    WHEN p_passport = 'DE' THEN 'de_k6_scope_not_proven_from_ch_originals'
    WHEN p_passport = 'AT' THEN 'at_k6_not_inferred_from_ch_route'
    WHEN k6_hash IS DISTINCT FROM true THEN 'k6_body_pin_mismatch'
    WHEN k6_time IS DISTINCT FROM true THEN 'k6_originals_not_in_authorized_read_path'
    WHEN p_guard IS DISTINCT FROM 'bg1_current' OR p_regime IS DISTINCT FROM 'ch_fza_free_movement' THEN 'k6_core_gate_closed'
    ELSE NULL END;
  IF k5_missing IS NULL THEN
    SELECT convert_from(original_body, 'UTF8') INTO k5_text
    FROM official_v3_at_private.whole_originals_v3 WHERE batch_id = sealed AND evidence_id = 'K5-01';
    SELECT convert_from(original_body, 'UTF8') INTO k6_portal
    FROM official_v3_at_private.whole_originals_v3 WHERE batch_id = sealed AND evidence_id = 'K5-02';
    SELECT convert_from(original_body, 'UTF8') INTO k6_sgk
    FROM official_v3_at_private.whole_originals_v3 WHERE batch_id = sealed AND evidence_id = 'K5-03';
    k5_windows := NULL;
    k5_results := '[]'::jsonb;
    FOREACH w IN ARRAY ARRAY['K5-01','K5-02','K5-03'] LOOP
      rules := official_v3_at_private.passage_rules_v3(CASE w WHEN 'K5-01' THEN k5_text WHEN 'K5-02' THEN k6_portal ELSE k6_sgk END, w);
      k5_results := k5_results || jsonb_build_array(rules);
    END LOOP;
    k5_missing := official_v3_at_private.aggregate_passage_gaps_v3(k5_results);
  END IF;
  IF k6_missing IS NULL THEN
    SELECT official_url = 'https://eur-lex.europa.eu/eli/reg/2016/399'
      AND official_url ~ '^https://eur-lex[.]europa[.]eu/eli/reg/2016/399$'
    INTO k6_url_ok
    FROM official_v3_at_private.whole_originals_v3 WHERE batch_id = sealed AND evidence_id = 'K6-02';
    SELECT convert_from(original_body, 'UTF8') INTO k6_portal
    FROM official_v3_at_private.whole_originals_v3 WHERE batch_id = sealed AND evidence_id = 'K6-01';
    SELECT convert_from(original_body, 'UTF8') INTO k6_sgk
    FROM official_v3_at_private.whole_originals_v3 WHERE batch_id = sealed AND evidence_id = 'K6-02';
    k6_windows := NULL;
    IF k6_url_ok IS DISTINCT FROM true THEN
      k6_missing := 'k6_eur_lex_url_rejected';
    ELSE
      k6_results := '[]'::jsonb;
      FOREACH w IN ARRAY ARRAY['K6-01','K6-02'] LOOP
        rules := official_v3_at_private.passage_rules_v3(CASE w WHEN 'K6-01' THEN k6_portal ELSE k6_sgk END, w);
        k6_results := k6_results || jsonb_build_array(rules);
      END LOOP;
      k6_missing := official_v3_at_private.aggregate_passage_gaps_v3(k6_results);
    END IF;
  END IF;
  SELECT official_url, to_char(source_retrieved_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    INTO k5_url, k5_at FROM official_v3_at_private.whole_originals_v3 WHERE batch_id = sealed AND evidence_id = 'K5-01';
  SELECT official_url, to_char(source_retrieved_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    INTO k5_support, k5_support_at FROM official_v3_at_private.whole_originals_v3 WHERE batch_id = sealed AND evidence_id = 'K5-02';
  SELECT official_url INTO k5_tax FROM official_v3_at_private.whole_originals_v3 WHERE batch_id = sealed AND evidence_id = 'K5-03';
  SELECT official_url, to_char(source_retrieved_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    INTO k6_url, k6_at FROM official_v3_at_private.whole_originals_v3 WHERE batch_id = sealed AND evidence_id = 'K6-01';
  SELECT official_url, to_char(source_retrieved_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    INTO k6_support, k6_support_at FROM official_v3_at_private.whole_originals_v3 WHERE batch_id = sealed AND evidence_id = 'K6-02';
  k5_slot := jsonb_build_object(
    'id','K5','tier','core','careId','K5_forms','qualifiedFact',false,
    'availability', CASE WHEN k5_missing IS NULL THEN 'available_research' ELSE 'unavailable' END,
    'ruleText', CASE WHEN k5_missing IS NULL THEN k5_windows ELSE NULL END,
    'missing', k5_missing,
    'sourceUrl', CASE WHEN k5_missing IS NULL THEN k5_url ELSE NULL END,
    'retrievedAt', CASE WHEN k5_missing IS NULL THEN k5_at ELSE NULL END,
    'supportingSourceUrl', CASE WHEN k5_missing IS NULL THEN k5_support ELSE NULL END,
    'supportingRetrievedAt', CASE WHEN k5_missing IS NULL THEN k5_support_at ELSE NULL END,
    'guestRegisterSourceUrl', CASE WHEN k5_missing IS NULL THEN k5_tax ELSE NULL END,
    'passageDigest', NULL,
    'approvalPin', NULL,
    'diagnosticRole', 'diagnostic_not_approval_pin',
    'diagnostics', k5_results,
    'openScope', 'local_tax_rates_not_fully_evidenced',
    'regime', CASE WHEN k5_missing IS NULL THEN 'ch_fza_free_movement' ELSE NULL END);
  k6_slot := jsonb_build_object(
    'id','K6','tier','core','careId','K6_minors','qualifiedFact',false,
    'availability', CASE WHEN k6_missing IS NULL THEN 'available_research' ELSE 'unavailable' END,
    'ruleText', CASE WHEN k6_missing IS NULL THEN k6_windows ELSE NULL END,
    'missing', k6_missing,
    'sourceUrl', CASE WHEN k6_missing IS NULL THEN k6_url ELSE NULL END,
    'retrievedAt', CASE WHEN k6_missing IS NULL THEN k6_at ELSE NULL END,
    'supportingSourceUrl', CASE WHEN k6_missing IS NULL THEN k6_support ELSE NULL END,
    'supportingRetrievedAt', CASE WHEN k6_missing IS NULL THEN k6_support_at ELSE NULL END,
    'openScope', 'internal_border_control_status_not_run',
    'notaryScope', 'notary_and_two_parent_duty_not_established',
    'passageDigest', NULL,
    'approvalPin', NULL,
    'diagnosticRole', 'diagnostic_not_approval_pin',
    'diagnostics', k6_results,
    'regime', CASE WHEN k6_missing IS NULL THEN 'ch_fza_free_movement' ELSE NULL END);
  RETURN jsonb_build_object('k5', k5_slot, 'k6', k6_slot, 'batchId', sealed);
END
$store$;
REVOKE ALL ON FUNCTION official_v3_at_private.k5_k6_from_store_v3(text, timestamptz, text, text) FROM PUBLIC, anon, authenticated, service_role;
COMMIT;
