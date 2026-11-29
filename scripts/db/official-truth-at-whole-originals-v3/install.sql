-- UNEXECUTED CREATE-only candidate for a later PO go. This file ends with ROLLBACK.
-- It does not ALTER whole_originals_v2, the dispatcher, RLS on existing tables, roles, or BG1.
-- New tables are private: ENABLE + FORCE RLS, no policy, no grant to PUBLIC, anon,
-- authenticated or service_role. Functions are SECURITY INVOKER.
BEGIN;
CREATE TABLE official_v3_at_private.whole_originals_v3 (
  evidence_id text PRIMARY KEY,
  official_url text NOT NULL,
  source_retrieved_at timestamptz NOT NULL,
  editorial_edition text,
  http_status integer NOT NULL,
  content_type text NOT NULL,
  original_body bytea NOT NULL,
  body_bytes integer GENERATED ALWAYS AS (octet_length(original_body)) STORED,
  body_digest text GENERATED ALWAYS AS (encode(pg_catalog.sha256(original_body), 'hex')) STORED,
  disposition text NOT NULL DEFAULT 'RESEARCH_ONLY' CHECK (disposition = 'RESEARCH_ONLY'),
  importable boolean NOT NULL DEFAULT false CHECK (importable = false),
  accepted_fact_count integer NOT NULL DEFAULT 0 CHECK (accepted_fact_count = 0),
  batch_id text NOT NULL,
  provenance text NOT NULL,
  CONSTRAINT whole_originals_v3_exact_ten CHECK (
    http_status = 200 AND (
      (evidence_id = 'K4-01' AND official_url = 'https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10010265&Paragraf=25&FassungVom=2026-11-28' AND source_retrieved_at = '2026-11-28 22:51:43+00' AND editorial_edition = '2026-11-28' AND content_type = 'text/html; charset=utf-8' AND body_bytes = 34105 AND body_digest = '1f17baee7aea7bb6b17325c3daba69fd80448f1c42a8888085115dea2b9d2330' AND provenance = 'work_archive_only')
      OR (evidence_id = 'K4-02' AND official_url = 'https://www.ris.bka.gv.at/Dokumente/Bundesnormen/NOR40251243/NOR40251243.html' AND source_retrieved_at = '2026-11-28 22:51:44+00' AND editorial_edition = '2023-06-30' AND content_type = 'text/html; charset=utf-8' AND body_bytes = 47183 AND body_digest = '11184e0881997d3666dba1127c8daf319451cf6122cdfe7f4a52654960f406ae' AND provenance = 'work_archive_only')
      OR (evidence_id = 'K4-03' AND official_url = 'https://www.sozialministerium.gv.at/Themen/Gesundheit/Reiseinformationen/Reisen-nach-%C3%96sterreich.html' AND source_retrieved_at = '2026-11-28 22:51:45+00' AND editorial_edition = '2024-07-19' AND content_type = 'text/html;charset=UTF-8' AND body_bytes = 340857 AND body_digest = '2805c5f9cd76b1515514e2927de0b010d952cc0f763c724c3b43737e359fefcd' AND provenance = 'dispatcher_observation_identical_body_plus_work_fetch')
      OR (evidence_id = 'K4-04' AND official_url = 'https://www.gesundheit.gv.at/leben/gesundheitsvorsorge/auf-reisen/impfschutz-auf-reisen.html' AND source_retrieved_at = '2026-11-28 22:51:46+00' AND editorial_edition = '2023-11-08' AND content_type = 'text/html;charset=UTF-8' AND body_bytes = 73207 AND body_digest = '4e1ad093026eb66c8082a201e44c182341abde73519221df451f91b1bc77b58f' AND provenance = 'work_archive_only')
      OR (evidence_id = 'K4-06' AND official_url = 'https://www.sozialministerium.gv.at/Services/Aktuelles/archiv-2026/ebola-information.html' AND source_retrieved_at = '2026-11-28 22:53:08+00' AND editorial_edition IS NULL AND content_type = 'text/html;charset=UTF-8' AND body_bytes = 335916 AND body_digest = '9a2fcb699857cbe5af73d35c399c6054a1f27de3f2f8029bb87b6919baf73e7c' AND provenance = 'work_archive_only')
      OR (evidence_id = 'K5-01' AND official_url = 'https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&FassungVom=2026-11-28&Gesetzesnummer=10005799' AND source_retrieved_at = '2026-11-28 22:51:46+00' AND editorial_edition = '2026-11-28' AND content_type = 'text/html; charset=utf-8' AND body_bytes = 282028 AND body_digest = 'fb4f491945ff4ea3d0bc8665a853f4edc6857b48133b20e0958d2ba0b82ec855' AND provenance = 'work_archive_only')
      OR (evidence_id = 'K5-02' AND official_url = 'https://www.oesterreich.gv.at/de/themen/persoenliche_dokumente_und_bestaetigungen/an__abmeldung_des_wohnsitzes/Seite.1180200' AND source_retrieved_at = '2026-11-28 22:51:47+00' AND editorial_edition = '2026-01-13' AND content_type = 'text/html; charset=utf-8' AND body_bytes = 366035 AND body_digest = '8cafcdc946d8402093743e21d86dc5ce3dd4b55feaefe7d10c4646d0b217bee6' AND provenance = 'work_archive_only')
      OR (evidence_id = 'K5-03' AND official_url = 'https://www.oesterreich.gv.at/de/themen/reisen_und_freizeit/reisen-und-ferien/7/Seite.2960407' AND source_retrieved_at = '2026-11-28 22:51:47+00' AND editorial_edition = '2026-01-15' AND content_type = 'text/html; charset=utf-8' AND body_bytes = 196844 AND body_digest = '253d47ae0123ad0967aa2c61474f238056631c9c59489fb5e91e304720e0282e' AND provenance = 'work_archive_only')
      OR (evidence_id = 'K6-01' AND official_url = 'https://www.oesterreich.gv.at/de/themen/eu_und_international/reisen-in-der-eu-/Seite.2397001' AND source_retrieved_at = '2026-11-28 22:51:48+00' AND editorial_edition = '2025-04-02' AND content_type = 'text/html; charset=utf-8' AND body_bytes = 277931 AND body_digest = '18c3e07518d07886d947bd42d3929449ce618f72be2c4d8630514d0a4674dd4b' AND provenance = 'work_archive_only')
      OR (evidence_id = 'K6-02' AND official_url = 'https://eur-lex.europa.eu/eli/reg/2016/399' AND source_retrieved_at = '2026-11-28 22:51:50+00' AND editorial_edition = '2025-10-12' AND content_type = 'text/html; charset=UTF-8' AND body_bytes = 5801920 AND body_digest = 'f55a096ce8bbe3b02a6eab67a382bbeee1d6f35038a2a4dd534d4aeba40fcfa2' AND provenance = 'work_archive_only')
    )
  )
);
ALTER TABLE official_v3_at_private.whole_originals_v3 ENABLE ROW LEVEL SECURITY;
ALTER TABLE official_v3_at_private.whole_originals_v3 FORCE ROW LEVEL SECURITY;
REVOKE ALL ON official_v3_at_private.whole_originals_v3 FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE official_v3_at_private.original_batches_v3 (
  batch_id text PRIMARY KEY,
  expected_count integer NOT NULL CHECK (expected_count = 10),
  total_bytes bigint NOT NULL CHECK (total_bytes = 7756026),
  manifest_sha256 text NOT NULL CHECK (manifest_sha256 = '4564a9b4b8b40f4970b4bd410894831f80170102f9ad7ea31e08d82e12d965cc'),
  opened_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  committed_at timestamptz,
  CHECK (committed_at IS NULL OR committed_at >= opened_at)
);
ALTER TABLE official_v3_at_private.original_batches_v3 ENABLE ROW LEVEL SECURITY;
ALTER TABLE official_v3_at_private.original_batches_v3 FORCE ROW LEVEL SECURITY;
REVOKE ALL ON official_v3_at_private.original_batches_v3 FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE official_v3_at_private.original_revocations_v3 (
  revocation_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  evidence_id text NOT NULL CHECK (evidence_id IN ('K4-01','K4-02','K4-03','K4-04','K4-06','K5-01','K5-02','K5-03','K6-01','K6-02')),
  batch_id text NOT NULL,
  revoked_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 8 AND 400)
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
CREATE TRIGGER whole_originals_v3_immutable BEFORE UPDATE OR DELETE
  ON official_v3_at_private.whole_originals_v3 FOR EACH ROW
  EXECUTE FUNCTION official_v3_at_private.refuse_original_mutation_v3();
CREATE TRIGGER original_revocations_v3_immutable BEFORE UPDATE OR DELETE
  ON official_v3_at_private.original_revocations_v3 FOR EACH ROW
  EXECUTE FUNCTION official_v3_at_private.refuse_original_mutation_v3();

CREATE FUNCTION official_v3_at_private.intake_one_v3(p_batch_id text, p_evidence_id text, p_body bytea)
RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog AS $intake$
DECLARE pin record;
BEGIN
  IF current_user <> 'postgres' OR session_user <> 'postgres' THEN
    RAISE EXCEPTION 'INTAKE_ROLE_REFUSED' USING ERRCODE = '42501';
  END IF;
  IF NOT pg_try_advisory_xact_lock(hashtextextended('official-truth-at-whole-originals-v3', 0)) THEN
    RAISE EXCEPTION 'INTAKE_LOCK_NOT_ACQUIRED' USING ERRCODE = '55P03';
  END IF;
  IF EXISTS (SELECT 1 FROM official_v3_at_private.whole_originals_v3 WHERE evidence_id = p_evidence_id) THEN
    RAISE EXCEPTION 'INTAKE_CONFLICT_STOP' USING ERRCODE = '23505';
  END IF;
  SELECT * INTO pin FROM (VALUES
    ('K4-01', 'https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10010265&Paragraf=25&FassungVom=2026-11-28', timestamptz '2026-11-28 22:51:43+00', '2026-11-28'::text, 'text/html; charset=utf-8', 'work_archive_only'),
    ('K4-02', 'https://www.ris.bka.gv.at/Dokumente/Bundesnormen/NOR40251243/NOR40251243.html', timestamptz '2026-11-28 22:51:44+00', '2023-06-30', 'text/html; charset=utf-8', 'work_archive_only'),
    ('K4-03', 'https://www.sozialministerium.gv.at/Themen/Gesundheit/Reiseinformationen/Reisen-nach-%C3%96sterreich.html', timestamptz '2026-11-28 22:51:45+00', '2024-07-19', 'text/html;charset=UTF-8', 'dispatcher_observation_identical_body_plus_work_fetch'),
    ('K4-04', 'https://www.gesundheit.gv.at/leben/gesundheitsvorsorge/auf-reisen/impfschutz-auf-reisen.html', timestamptz '2026-11-28 22:51:46+00', '2023-11-08', 'text/html;charset=UTF-8', 'work_archive_only'),
    ('K4-06', 'https://www.sozialministerium.gv.at/Services/Aktuelles/archiv-2026/ebola-information.html', timestamptz '2026-11-28 22:53:08+00', NULL, 'text/html;charset=UTF-8', 'work_archive_only'),
    ('K5-01', 'https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&FassungVom=2026-11-28&Gesetzesnummer=10005799', timestamptz '2026-11-28 22:51:46+00', '2026-11-28', 'text/html; charset=utf-8', 'work_archive_only'),
    ('K5-02', 'https://www.oesterreich.gv.at/de/themen/persoenliche_dokumente_und_bestaetigungen/an__abmeldung_des_wohnsitzes/Seite.1180200', timestamptz '2026-11-28 22:51:47+00', '2026-01-13', 'text/html; charset=utf-8', 'work_archive_only'),
    ('K5-03', 'https://www.oesterreich.gv.at/de/themen/reisen_und_freizeit/reisen-und-ferien/7/Seite.2960407', timestamptz '2026-11-28 22:51:47+00', '2026-01-15', 'text/html; charset=utf-8', 'work_archive_only'),
    ('K6-01', 'https://www.oesterreich.gv.at/de/themen/eu_und_international/reisen-in-der-eu-/Seite.2397001', timestamptz '2026-11-28 22:51:48+00', '2025-04-02', 'text/html; charset=utf-8', 'work_archive_only'),
    ('K6-02', 'https://eur-lex.europa.eu/eli/reg/2016/399', timestamptz '2026-11-28 22:51:50+00', '2025-10-12', 'text/html; charset=UTF-8', 'work_archive_only')
  ) AS v(evidence_id, official_url, source_retrieved_at, editorial_edition, content_type, provenance)
  WHERE v.evidence_id = p_evidence_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'INTAKE_EVIDENCE_REFUSED' USING ERRCODE = '23514';
  END IF;
  INSERT INTO official_v3_at_private.whole_originals_v3(
    evidence_id, official_url, source_retrieved_at, editorial_edition, http_status, content_type, original_body, batch_id, provenance)
  VALUES (pin.evidence_id, pin.official_url, pin.source_retrieved_at, pin.editorial_edition, 200, pin.content_type, p_body, p_batch_id, pin.provenance);
END
$intake$;
REVOKE ALL ON FUNCTION official_v3_at_private.intake_one_v3(text, text, bytea) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION official_v3_at_private.k5_k6_from_store_v3(p_passport text, p_as_of timestamptz)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = pg_catalog AS $store$
DECLARE revoked boolean;
BEGIN
  IF p_as_of IS NULL OR p_passport NOT IN ('CH', 'DE', 'AT') THEN
    RETURN NULL;
  END IF;
  SELECT EXISTS (SELECT 1 FROM official_v3_at_private.original_revocations_v3) INTO revoked;
  IF revoked THEN
    RETURN jsonb_build_object(
      'k5', jsonb_build_object('id','K5','tier','core','careId','K5_forms','qualifiedFact',false,'availability','unavailable','ruleText',NULL,'missing','original_batch_revoked','sourceUrl',NULL,'retrievedAt',NULL,'supportingSourceUrl',NULL,'supportingRetrievedAt',NULL,'regime',NULL),
      'k6', jsonb_build_object('id','K6','tier','core','careId','K6_minors','qualifiedFact',false,'availability','unavailable','ruleText',NULL,'missing','original_batch_revoked','sourceUrl',NULL,'retrievedAt',NULL,'supportingSourceUrl',NULL,'supportingRetrievedAt',NULL,'openScope','internal_border_control_status_not_run','regime',NULL)
    );
  END IF;
  RETURN NULL;
END
$store$;
REVOKE ALL ON FUNCTION official_v3_at_private.k5_k6_from_store_v3(text, timestamptz) FROM PUBLIC, anon, authenticated, service_role;
ROLLBACK;
