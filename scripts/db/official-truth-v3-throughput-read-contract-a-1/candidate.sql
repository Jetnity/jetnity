-- UNAPPLIED read adapter. The function compiles read-core.sql unchanged.
-- No second fact table and no caller-supplied hash, method or original.
-- If the unexecuted v3 store function is absent, the static core result is returned unchanged.
BEGIN;
CREATE SCHEMA official_v3_throughput_read_private;
REVOKE ALL ON SCHEMA official_v3_throughput_read_private FROM PUBLIC;

CREATE FUNCTION official_v3_throughput_read_private.read_at_v1(p_passport text, p_as_of timestamptz)
RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path = pg_catalog AS $read$
#variable_conflict use_column
DECLARE result_json jsonb;
  store_json jsonb;
BEGIN
  IF current_user <> 'postgres' OR session_user <> 'postgres' THEN
    RAISE EXCEPTION 'THROUGHPUT_ROLE_REFUSED' USING ERRCODE = '42501';
  END IF;
  IF p_passport IS NULL OR p_passport NOT IN ('CH', 'DE', 'AT') OR p_as_of IS NULL THEN
    RAISE EXCEPTION 'THROUGHPUT_SCOPE_REFUSED' USING ERRCODE = 'P0001';
  END IF;
  result_json := (
    WITH params AS (SELECT p_passport AS passport, p_as_of AS as_of),
guard_once AS MATERIALIZED (
  SELECT CASE
    WHEN to_regprocedure('public.official_v3_guard_alarm_status_v1()') IS NULL THEN 'bg1_alarm_absent'
    WHEN coalesce(pg_get_functiondef(to_regprocedure('public.official_v3_guard_alarm_status_v1()')), '')
      NOT LIKE '%official_v3_guard_private.alarm_status_v1()%' THEN 'bg1_alarm_not_catalog_guard'
    WHEN (public.official_v3_guard_alarm_status_v1()->>'status') IS DISTINCT FROM 'current' THEN 'bg1_not_current'
    ELSE 'bg1_current'
  END AS guard
),
matrix_checked AS MATERIALIZED (
  SELECT o.source_id, o.official_url, o.source_retrieved_at, o.body_digest
  FROM official_v3_at_private.whole_originals_v2 o
  WHERE o.source_id = 'bmi-visa-nationality-matrix'
    AND o.official_url = 'https://www.bmi.gv.at/202/fremdenpolizei_und_grenzkontrolle/visumpflichtige_laender/start.html'
    AND o.editorial_edition = '2026-11-06'
    AND o.source_retrieved_at = '2026-11-16 19:45:39+00'::timestamptz
    AND o.body_bytes = 498415
    AND o.body_digest = 'fcec70ebb5e7869591eaa8490025288534f5e44dddc0926102cd0bb27de8e778'
    AND o.disposition = 'RESEARCH_ONLY' AND NOT o.importable AND o.accepted_fact_count = 0
    AND octet_length(o.original_body) = 498415
    AND encode(pg_catalog.sha256(o.original_body), 'hex') = o.body_digest
),
entry_checked AS MATERIALIZED (
  SELECT o.source_id, o.official_url, o.source_retrieved_at, o.body_digest, convert_from(o.original_body, 'UTF8') AS body_text
  FROM official_v3_at_private.whole_originals_v2 o
  WHERE o.source_id = 'bmi-general-entry'
    AND o.official_url = 'https://www.bmi.gv.at/202/fremdenpolizei_und_grenzkontrolle/start.html'
    AND o.editorial_edition IS NULL
    AND o.source_retrieved_at = '2026-11-16 19:45:39+00'::timestamptz
    AND o.body_bytes = 91655
    AND o.body_digest = 'ab2b735bf53e21a83c447fe9cfefabd7ffc54406f68793d01acac421fd6c301e'
    AND o.disposition = 'RESEARCH_ONLY' AND NOT o.importable AND o.accepted_fact_count = 0
    AND octet_length(o.original_body) = 91655
    AND encode(pg_catalog.sha256(o.original_body), 'hex') = o.body_digest
),
bern_checked AS MATERIALIZED (
  SELECT o.source_id, o.body_digest
  FROM official_v3_at_private.whole_originals_v2 o
  WHERE o.source_id = 'bmeia-bern-how-to-apply'
    AND o.official_url = 'https://www.bmeia.gv.at/oeb-bern/reise-nach-oesterreich/einreise-und-aufenthalt/wie-stelle-ich-einen-antrag/'
    AND o.editorial_edition IS NULL
    AND o.source_retrieved_at = '2026-11-16 19:45:39+00'::timestamptz
    AND o.body_bytes = 172460
    AND o.body_digest = '7ca5618875cf1eccea033e1b851cdd8aea3d1aef80585048f62826c8c5266c18'
    AND o.disposition = 'RESEARCH_ONLY' AND NOT o.importable AND o.accepted_fact_count = 0
    AND octet_length(o.original_body) = 172460
    AND encode(pg_catalog.sha256(o.original_body), 'hex') = o.body_digest
),
entry_passage AS MATERIALIZED (
  SELECT e.official_url, e.source_retrieved_at,
    replace(replace(replace(replace(replace(
      substring(n.normalized FROM 'Bei der Grenzkontrolle m&uuml;ssen sie grunds&auml;tzlich einen g&uuml;ltigen Reisepass oder Personalausweis vorlegen. Ein F&uuml;hrerschein ist kein Reisedokument.'),
      '&uuml;', 'ü'), '&auml;', 'ä'), '&ouml;', 'ö'), '&Ouml;', 'Ö'), '&ndash;', '–') AS document_rule,
    replace(replace(replace(replace(replace(
      substring(n.normalized FROM 'Ein Aufenthalt in &Ouml;sterreich von bis zu drei Monaten ist ohne weitere Voraussetzungen m&ouml;glich. Die f&uuml;r Drittstaatsangeh&ouml;rige geltenden Anforderungen &ndash; etwa der Nachweis des Reisezwecks, ausreichender finanzieller Mittel oder die Einhaltung der 90/180-Tage-Regel &ndash; kommen nicht zur Anwendung.'),
      '&uuml;', 'ü'), '&auml;', 'ä'), '&ouml;', 'ö'), '&Ouml;', 'Ö'), '&ndash;', '–') AS stay_rule
  FROM entry_checked e
  CROSS JOIN LATERAL (
    SELECT regexp_replace(regexp_replace(
      CASE WHEN position('Welche Einreise-' IN e.body_text) > 0
        THEN substring(e.body_text FROM position('Welche Einreise-' IN e.body_text) FOR 8000)
        ELSE '' END,
      '<[^>]+>', ' ', 'g'), '[[:space:]]+', ' ', 'g') AS normalized
  ) n
  WHERE position('Welche Einreise-' IN e.body_text) > 0
    AND position('Welche Einreise- und Aufenthaltsbestimmungen gelten f&uuml;r EU-, EWR- und Schweizer Staatsangeh&ouml;rige? EU-, EWR- und Schweizer Staatsangeh&ouml;rige sind freiz&uuml;gigkeitsberechtigt und ben&ouml;tigen f&uuml;r die Einreise nach &Ouml;sterreich kein Visum. Bei der Grenzkontrolle m&uuml;ssen sie grunds&auml;tzlich einen g&uuml;ltigen Reisepass oder Personalausweis vorlegen. Ein F&uuml;hrerschein ist kein Reisedokument. Ein Aufenthalt in &Ouml;sterreich von bis zu drei Monaten ist ohne weitere Voraussetzungen m&ouml;glich. Die f&uuml;r Drittstaatsangeh&ouml;rige geltenden Anforderungen &ndash; etwa der Nachweis des Reisezwecks, ausreichender finanzieller Mittel oder die Einhaltung der 90/180-Tage-Regel &ndash; kommen nicht zur Anwendung.' IN n.normalized) > 0
),
original_chain AS MATERIALIZED (
  SELECT CASE WHEN count(*) = 3 THEN encode(pg_catalog.sha256(convert_to(string_agg(source_id || ':' || body_digest, '|' ORDER BY source_id COLLATE "C"), 'UTF8')), 'hex') END AS chain_digest
  FROM (
    SELECT source_id, body_digest FROM matrix_checked
    UNION ALL SELECT source_id, body_digest FROM entry_checked
    UNION ALL SELECT source_id, body_digest FROM bern_checked
  ) verified_original
),
fees_key AS MATERIALIZED (
  SELECT obs.ctid AS row_id, obs.observed_at
  FROM jetnity_source_dispatch_private.requests_v1 req
  JOIN jetnity_source_dispatch_private.observations_v1 obs ON obs.request_id = req.request_id
  WHERE req.source_id = 'AT:bmeia-visa-fees'
    AND obs.http_code = 200
    AND obs.body_bytes = 555669
    AND obs.raw_sha = '3e57a2620a4fb941a66635480f6cd517d6b63c806d377860d135434fbb7ba2b8'
    AND NOT obs.source_verified AND NOT obs.legal_rule_qualified AND NOT obs.publication_allowed
  ORDER BY obs.observed_at DESC
  LIMIT 1
),
fees_text AS MATERIALIZED (
  SELECT s.observed_at,
    substring(s.normalized FROM 'Staatsangehörige der EU- und EWR -Staaten sowie der Schweiz benötigen für die Einreise und den Aufenthalt in Österreich kein Visum.') AS phrase
  FROM (
    SELECT raw.observed_at,
      replace(replace(replace(replace(replace(replace(
        regexp_replace(regexp_replace(regexp_replace(
          CASE WHEN position('Staatsangeh' IN raw.body_text) > 0
            THEN substring(raw.body_text FROM position('Staatsangeh' IN raw.body_text) FOR 2500)
            ELSE '' END,
          '<[^>]+>', ' ', 'g'), '&nbsp;|&#160;', ' ', 'g'), '[[:space:]]+', ' ', 'g'),
        '&uuml;', 'ü'), '&ouml;', 'ö'), '&auml;', 'ä'), '&Ouml;', 'Ö'), '&ndash;', '–'), '&amp;', '&') AS normalized
    FROM (
      SELECT k.observed_at, convert_from(obs.original_html, 'UTF8') AS body_text
      FROM fees_key k
      JOIN jetnity_source_dispatch_private.observations_v1 obs ON obs.ctid = k.row_id
      WHERE octet_length(obs.original_html) = 555669
        AND encode(pg_catalog.sha256(obs.original_html), 'hex') = obs.raw_sha
    ) raw
  ) s
  WHERE position('Staatsangehörige der EU- und EWR -Staaten sowie der Schweiz benötigen für die Einreise und den Aufenthalt in Österreich kein Visum.' IN s.normalized) > 0
),
sozial_key AS MATERIALIZED (
  SELECT obs.ctid AS row_id, obs.observed_at
  FROM jetnity_source_dispatch_private.requests_v1 req
  JOIN jetnity_source_dispatch_private.observations_v1 obs ON obs.request_id = req.request_id
  WHERE req.source_id = 'AT:sozial-into-austria'
    AND obs.http_code = 200 AND obs.body_bytes = 340857
    AND obs.raw_sha = '2805c5f9cd76b1515514e2927de0b010d952cc0f763c724c3b43737e359fefcd'
    AND NOT obs.source_verified AND NOT obs.legal_rule_qualified AND NOT obs.publication_allowed
  ORDER BY obs.observed_at DESC
  LIMIT 1
),
sozial_checked AS MATERIALIZED (
  SELECT k.observed_at
  FROM sozial_key k
  JOIN jetnity_source_dispatch_private.observations_v1 obs ON obs.ctid = k.row_id
  WHERE octet_length(obs.original_html) = 340857
    AND encode(pg_catalog.sha256(obs.original_html), 'hex') = obs.raw_sha
),
border_key AS MATERIALIZED (
  SELECT obs.ctid AS row_id, obs.observed_at
  FROM jetnity_source_dispatch_private.requests_v1 req
  JOIN jetnity_source_dispatch_private.observations_v1 obs ON obs.request_id = req.request_id
  WHERE req.source_id = 'AT:bmi-border-entry'
    AND obs.http_code = 200 AND obs.body_bytes = 107029
    AND obs.raw_sha = '40899071c3060c3e68501ee7c23dca11527e905a542deabdbfbb723793bf89c2'
    AND NOT obs.source_verified AND NOT obs.legal_rule_qualified AND NOT obs.publication_allowed
  ORDER BY obs.observed_at DESC
  LIMIT 1
),
border_checked AS MATERIALIZED (
  SELECT k.observed_at
  FROM border_key k
  JOIN jetnity_source_dispatch_private.observations_v1 obs ON obs.ctid = k.row_id
  WHERE octet_length(obs.original_html) = 107029
    AND encode(pg_catalog.sha256(obs.original_html), 'hex') = obs.raw_sha
),
child_key AS MATERIALIZED (
  SELECT obs.ctid AS row_id, obs.observed_at
  FROM jetnity_source_dispatch_private.requests_v1 req
  JOIN jetnity_source_dispatch_private.observations_v1 obs ON obs.request_id = req.request_id
  WHERE req.source_id = 'AT:bmi-child-entry'
    AND obs.http_code = 200 AND obs.body_bytes = 91523
    AND obs.raw_sha = '170263098670a7540e624d57a3c660aca46dfbe2174d946056a941d5830f0c1f'
    AND NOT obs.source_verified AND NOT obs.legal_rule_qualified AND NOT obs.publication_allowed
  ORDER BY obs.observed_at DESC
  LIMIT 1
),
child_checked AS MATERIALIZED (
  SELECT k.observed_at
  FROM child_key k
  JOIN jetnity_source_dispatch_private.observations_v1 obs ON obs.ctid = k.row_id
  WHERE octet_length(obs.original_html) = 91523
    AND encode(pg_catalog.sha256(obs.original_html), 'hex') = obs.raw_sha
),
work_observation AS MATERIALIZED (
  SELECT evidence_id, row_id, observed_at, body_bytes, raw_sha FROM (
    (SELECT 'K4-01'::text AS evidence_id, obs.ctid AS row_id, obs.observed_at, obs.body_bytes, obs.raw_sha
     FROM jetnity_source_dispatch_private.requests_v1 req
     JOIN jetnity_source_dispatch_private.observations_v1 obs ON obs.request_id = req.request_id
     WHERE req.source_id = 'AT:k4-01-epig-25' AND obs.http_code = 200 AND obs.body_bytes = 34105
       AND obs.raw_sha = '1f17baee7aea7bb6b17325c3daba69fd80448f1c42a8888085115dea2b9d2330'
       AND NOT obs.source_verified AND NOT obs.legal_rule_qualified AND NOT obs.publication_allowed
     ORDER BY obs.observed_at DESC LIMIT 1)
    UNION ALL
    (SELECT 'K4-02', obs.ctid, obs.observed_at, obs.body_bytes, obs.raw_sha
     FROM jetnity_source_dispatch_private.requests_v1 req
     JOIN jetnity_source_dispatch_private.observations_v1 obs ON obs.request_id = req.request_id
     WHERE req.source_id = 'AT:k4-02-covid-entry-end' AND obs.http_code = 200 AND obs.body_bytes = 47183
       AND obs.raw_sha = '11184e0881997d3666dba1127c8daf319451cf6122cdfe7f4a52654960f406ae'
       AND NOT obs.source_verified AND NOT obs.legal_rule_qualified AND NOT obs.publication_allowed
     ORDER BY obs.observed_at DESC LIMIT 1)
    UNION ALL
    (SELECT 'K4-04', obs.ctid, obs.observed_at, obs.body_bytes, obs.raw_sha
     FROM jetnity_source_dispatch_private.requests_v1 req
     JOIN jetnity_source_dispatch_private.observations_v1 obs ON obs.request_id = req.request_id
     WHERE req.source_id = 'AT:k4-04-travel-vaccination-advice' AND obs.http_code = 200 AND obs.body_bytes = 73207
       AND obs.raw_sha = '4e1ad093026eb66c8082a201e44c182341abde73519221df451f91b1bc77b58f'
       AND NOT obs.source_verified AND NOT obs.legal_rule_qualified AND NOT obs.publication_allowed
     ORDER BY obs.observed_at DESC LIMIT 1)
    UNION ALL
    (SELECT 'K4-05', obs.ctid, obs.observed_at, obs.body_bytes, obs.raw_sha
     FROM jetnity_source_dispatch_private.requests_v1 req
     JOIN jetnity_source_dispatch_private.observations_v1 obs ON obs.request_id = req.request_id
     WHERE req.source_id = 'AT:k4-05-who-ith-403' AND obs.http_code = 403 AND obs.body_bytes = 17
       AND obs.raw_sha = '2938e9f1284180959e33ab1718d0793a72ff6e4cdb8108c34dcd14e69446de5c'
       AND NOT obs.source_verified AND NOT obs.legal_rule_qualified AND NOT obs.publication_allowed
     ORDER BY obs.observed_at DESC LIMIT 1)
    UNION ALL
    (SELECT 'K4-06', obs.ctid, obs.observed_at, obs.body_bytes, obs.raw_sha
     FROM jetnity_source_dispatch_private.requests_v1 req
     JOIN jetnity_source_dispatch_private.observations_v1 obs ON obs.request_id = req.request_id
     WHERE req.source_id = 'AT:k4-06-ebola-archive' AND obs.http_code = 200 AND obs.body_bytes = 335916
       AND obs.raw_sha = '9a2fcb699857cbe5af73d35c399c6054a1f27de3f2f8029bb87b6919baf73e7c'
       AND NOT obs.source_verified AND NOT obs.legal_rule_qualified AND NOT obs.publication_allowed
     ORDER BY obs.observed_at DESC LIMIT 1)
    UNION ALL
    (SELECT 'K5-01', obs.ctid, obs.observed_at, obs.body_bytes, obs.raw_sha
     FROM jetnity_source_dispatch_private.requests_v1 req
     JOIN jetnity_source_dispatch_private.observations_v1 obs ON obs.request_id = req.request_id
     WHERE req.source_id = 'AT:k5-01-meldegesetz-1991' AND obs.http_code = 200 AND obs.body_bytes = 282028
       AND obs.raw_sha = 'fb4f491945ff4ea3d0bc8665a853f4edc6857b48133b20e0958d2ba0b82ec855'
       AND NOT obs.source_verified AND NOT obs.legal_rule_qualified AND NOT obs.publication_allowed
     ORDER BY obs.observed_at DESC LIMIT 1)
    UNION ALL
    (SELECT 'K5-02', obs.ctid, obs.observed_at, obs.body_bytes, obs.raw_sha
     FROM jetnity_source_dispatch_private.requests_v1 req
     JOIN jetnity_source_dispatch_private.observations_v1 obs ON obs.request_id = req.request_id
     WHERE req.source_id = 'AT:k5-02-residence-registration' AND obs.http_code = 200 AND obs.body_bytes = 366035
       AND obs.raw_sha = '8cafcdc946d8402093743e21d86dc5ce3dd4b55feaefe7d10c4646d0b217bee6'
       AND NOT obs.source_verified AND NOT obs.legal_rule_qualified AND NOT obs.publication_allowed
     ORDER BY obs.observed_at DESC LIMIT 1)
    UNION ALL
    (SELECT 'K5-03', obs.ctid, obs.observed_at, obs.body_bytes, obs.raw_sha
     FROM jetnity_source_dispatch_private.requests_v1 req
     JOIN jetnity_source_dispatch_private.observations_v1 obs ON obs.request_id = req.request_id
     WHERE req.source_id = 'AT:k5-03-guest-register-and-local-tax' AND obs.http_code = 200 AND obs.body_bytes = 196844
       AND obs.raw_sha = '253d47ae0123ad0967aa2c61474f238056631c9c59489fb5e91e304720e0282e'
       AND NOT obs.source_verified AND NOT obs.legal_rule_qualified AND NOT obs.publication_allowed
     ORDER BY obs.observed_at DESC LIMIT 1)
    UNION ALL
    (SELECT 'K6-01', obs.ctid, obs.observed_at, obs.body_bytes, obs.raw_sha
     FROM jetnity_source_dispatch_private.requests_v1 req
     JOIN jetnity_source_dispatch_private.observations_v1 obs ON obs.request_id = req.request_id
     WHERE req.source_id = 'AT:k6-01-eu-travel-minors' AND obs.http_code = 200 AND obs.body_bytes = 277931
       AND obs.raw_sha = '18c3e07518d07886d947bd42d3929449ce618f72be2c4d8630514d0a4674dd4b'
       AND NOT obs.source_verified AND NOT obs.legal_rule_qualified AND NOT obs.publication_allowed
     ORDER BY obs.observed_at DESC LIMIT 1)
    UNION ALL
    (SELECT 'K6-02', obs.ctid, obs.observed_at, obs.body_bytes, obs.raw_sha
     FROM jetnity_source_dispatch_private.requests_v1 req
     JOIN jetnity_source_dispatch_private.observations_v1 obs ON obs.request_id = req.request_id
     WHERE req.source_id = 'AT:k6-02-sbc-annex-vii' AND obs.http_code = 200 AND obs.body_bytes = 5801920
       AND obs.raw_sha = 'f55a096ce8bbe3b02a6eab67a382bbeee1d6f35038a2a4dd534d4aeba40fcfa2'
       AND NOT obs.source_verified AND NOT obs.legal_rule_qualified AND NOT obs.publication_allowed
     ORDER BY obs.observed_at DESC LIMIT 1)
  ) pinned
),
work_checked AS MATERIALIZED (
  SELECT w.evidence_id, w.observed_at,
    octet_length(obs.original_html) = w.body_bytes
      AND encode(pg_catalog.sha256(obs.original_html), 'hex') = w.raw_sha AS hash_ok,
    w.evidence_id = 'K4-05' AS who_error,
    CASE WHEN octet_length(obs.original_html) = w.body_bytes
      AND encode(pg_catalog.sha256(obs.original_html), 'hex') = w.raw_sha
      THEN convert_from(obs.original_html, 'UTF8') ELSE NULL END AS body_text
  FROM work_observation w
  JOIN jetnity_source_dispatch_private.observations_v1 obs ON obs.ctid = w.row_id
  UNION ALL
  SELECT pin.evidence_id, o.source_retrieved_at,
    octet_length(o.original_body) = pin.body_bytes
      AND encode(pg_catalog.sha256(o.original_body), 'hex') = o.body_digest,
    false,
    CASE WHEN octet_length(o.original_body) = pin.body_bytes
      AND encode(pg_catalog.sha256(o.original_body), 'hex') = o.body_digest
      THEN convert_from(o.original_body, 'UTF8') ELSE NULL END
  FROM (VALUES
    ('K4-01'::text, 34105, '1f17baee7aea7bb6b17325c3daba69fd80448f1c42a8888085115dea2b9d2330'::text, 'https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10010265&Paragraf=25&FassungVom=2026-11-28'::text),
    ('K4-02', 47183, '11184e0881997d3666dba1127c8daf319451cf6122cdfe7f4a52654960f406ae', 'https://www.ris.bka.gv.at/Dokumente/Bundesnormen/NOR40251243/NOR40251243.html'),
    ('K4-04', 73207, '4e1ad093026eb66c8082a201e44c182341abde73519221df451f91b1bc77b58f', 'https://www.gesundheit.gv.at/leben/gesundheitsvorsorge/auf-reisen/impfschutz-auf-reisen.html'),
    ('K4-06', 335916, '9a2fcb699857cbe5af73d35c399c6054a1f27de3f2f8029bb87b6919baf73e7c', 'https://www.sozialministerium.gv.at/Services/Aktuelles/archiv-2026/ebola-information.html'),
    ('K5-01', 282028, 'fb4f491945ff4ea3d0bc8665a853f4edc6857b48133b20e0958d2ba0b82ec855', 'https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&FassungVom=2026-11-28&Gesetzesnummer=10005799'),
    ('K5-02', 366035, '8cafcdc946d8402093743e21d86dc5ce3dd4b55feaefe7d10c4646d0b217bee6', 'https://www.oesterreich.gv.at/de/themen/persoenliche_dokumente_und_bestaetigungen/an__abmeldung_des_wohnsitzes/Seite.1180200'),
    ('K5-03', 196844, '253d47ae0123ad0967aa2c61474f238056631c9c59489fb5e91e304720e0282e', 'https://www.oesterreich.gv.at/de/themen/reisen_und_freizeit/reisen-und-ferien/7/Seite.2960407'),
    ('K6-01', 277931, '18c3e07518d07886d947bd42d3929449ce618f72be2c4d8630514d0a4674dd4b', 'https://www.oesterreich.gv.at/de/themen/eu_und_international/reisen-in-der-eu-/Seite.2397001'),
    ('K6-02', 5801920, 'f55a096ce8bbe3b02a6eab67a382bbeee1d6f35038a2a4dd534d4aeba40fcfa2', 'https://eur-lex.europa.eu/eli/reg/2016/399')
  ) AS pin(evidence_id, body_bytes, body_digest, official_url)
  JOIN official_v3_at_private.whole_originals_v2 o
    ON o.body_bytes = pin.body_bytes AND o.body_digest = pin.body_digest AND o.official_url = pin.official_url
   AND o.disposition = 'RESEARCH_ONLY' AND NOT o.importable AND o.accepted_fact_count = 0
),
guarded AS (
  SELECT p.passport, p.as_of, guard_once.guard,
    CASE
      WHEN to_regclass('jetnity_legal_review_private.at_50_group_source_review_v2') IS NULL THEN 'ma1_relation_absent'
      WHEN NOT EXISTS (SELECT 1 FROM jetnity_legal_review_private.at_50_group_source_review_v2 g WHERE g.passport_code = p.passport) THEN 'ma1_row_absent'
      WHEN EXISTS (SELECT 1 FROM jetnity_legal_review_private.at_50_group_source_review_v2 g WHERE g.passport_code = p.passport AND g.ma1_owner_authorized) THEN 'ma1_owner_authorized'
      ELSE 'ma1_not_authorized'
    END AS ma1,
    (SELECT g.reviewed_at FROM jetnity_legal_review_private.at_50_group_source_review_v2 g WHERE g.passport_code = p.passport) AS reviewed_at,
    (m.source_id IS NOT NULL AND m.source_retrieved_at <= p.as_of) AS matrix_original_ok
  FROM params p
  CROSS JOIN guard_once
  LEFT JOIN matrix_checked m ON true
),
bound AS (
  SELECT g.*,
    b.conditional_matrix_class AS matrix_class,
    b.review_condition,
    v.raw_matrix_cells->>0 AS matrix_cell,
    m.official_url AS matrix_url,
    m.source_retrieved_at AS matrix_retrieved,
    e.document_rule,
    e.stay_rule,
    e.official_url AS entry_url,
    e.source_retrieved_at AS entry_retrieved,
    f.phrase AS fees_phrase,
    f.observed_at AS fees_observed,
    s.observed_at AS sozial_observed,
    br.observed_at AS border_observed,
    c.observed_at AS child_observed,
    chain.chain_digest,
    (SELECT count(DISTINCT w.evidence_id) FROM work_checked w
      WHERE w.hash_ok AND NOT w.who_error AND w.evidence_id IN ('K5-01', 'K5-02', 'K5-03') AND w.observed_at <= g.as_of) AS k5_hash_count,
    (SELECT count(DISTINCT w.evidence_id) FROM work_checked w
      WHERE w.hash_ok AND NOT w.who_error AND w.evidence_id = 'K6-01' AND w.observed_at <= g.as_of) AS k6_portal_count,
    (SELECT count(DISTINCT w.evidence_id) FROM work_checked w
      WHERE w.hash_ok AND NOT w.who_error AND w.evidence_id = 'K6-02' AND w.observed_at <= g.as_of) AS k6_sgk_count,
    (SELECT count(DISTINCT w.evidence_id) FROM work_checked w
      WHERE w.hash_ok AND w.who_error AND w.observed_at <= g.as_of) AS who_error_count,
    (SELECT w.body_text FROM work_checked w
      WHERE w.evidence_id = 'K5-01' AND w.hash_ok AND NOT w.who_error AND w.observed_at <= g.as_of
      ORDER BY w.observed_at DESC LIMIT 1) AS k5_01_text,
    (SELECT w.body_text FROM work_checked w
      WHERE w.evidence_id = 'K5-02' AND w.hash_ok AND NOT w.who_error AND w.observed_at <= g.as_of
      ORDER BY w.observed_at DESC LIMIT 1) AS k5_02_text,
    (SELECT w.body_text FROM work_checked w
      WHERE w.evidence_id = 'K5-03' AND w.hash_ok AND NOT w.who_error AND w.observed_at <= g.as_of
      ORDER BY w.observed_at DESC LIMIT 1) AS k5_03_text,
    (SELECT w.observed_at FROM work_checked w
      WHERE w.evidence_id = 'K5-01' AND w.hash_ok AND NOT w.who_error AND w.observed_at <= g.as_of
      ORDER BY w.observed_at DESC LIMIT 1) AS k5_01_at,
    (SELECT w.body_text FROM work_checked w
      WHERE w.evidence_id = 'K6-01' AND w.hash_ok AND NOT w.who_error AND w.observed_at <= g.as_of
      ORDER BY w.observed_at DESC LIMIT 1) AS k6_01_text,
    (SELECT w.body_text FROM work_checked w
      WHERE w.evidence_id = 'K6-02' AND w.hash_ok AND NOT w.who_error AND w.observed_at <= g.as_of
      ORDER BY w.observed_at DESC LIMIT 1) AS k6_02_text,
    (SELECT w.observed_at FROM work_checked w
      WHERE w.evidence_id = 'K6-01' AND w.hash_ok AND NOT w.who_error AND w.observed_at <= g.as_of
      ORDER BY w.observed_at DESC LIMIT 1) AS k6_01_at
  FROM guarded g
  LEFT JOIN matrix_checked m ON g.matrix_original_ok
  LEFT JOIN jetnity_legal_review_private.at_bmi_matrix_source_binding_v1 b
    ON g.matrix_original_ok AND g.guard = 'bg1_current' AND g.ma1 <> 'ma1_relation_absent'
   AND b.citizenship_country_code = g.passport
   AND NOT b.individual_legal_applicability_verified
   AND NOT b.owner_method_aal2_approved
   AND NOT b.legal_rule_publishable
   AND b.visitor_unqualified_value = 'derzeit nicht verfügbar'
   AND b.pinned_original_digest = 'fcec70ebb5e7869591eaa8490025288534f5e44dddc0926102cd0bb27de8e778'
  LEFT JOIN jetnity_entry_research_private.passport_visa_v1 v
    ON v.citizenship_country_code = g.passport AND v.destination_code = 'AT'
   AND v.source_matrix_sha256 = 'fcec70ebb5e7869591eaa8490025288534f5e44dddc0926102cd0bb27de8e778'
   AND v.review_state = 'RESEARCH_ONLY' AND v.accepted_facts = 0 AND NOT v.publishing_enabled
  LEFT JOIN entry_passage e ON e.source_retrieved_at <= g.as_of
  LEFT JOIN fees_text f ON g.passport IN ('CH', 'DE') AND f.observed_at <= g.as_of
  LEFT JOIN sozial_checked s ON s.observed_at <= g.as_of
  LEFT JOIN border_checked br ON br.observed_at <= g.as_of
  LEFT JOIN child_checked c ON c.observed_at <= g.as_of
  LEFT JOIN original_chain chain ON true
),
classified AS (
  SELECT b.*,
    CASE
      WHEN NOT b.matrix_original_ok OR b.review_condition IS NULL THEN NULL
      WHEN b.passport = 'AT' AND b.matrix_class = 'H' THEN 'own_state'
      WHEN b.passport = 'CH' AND b.matrix_class = 'F' AND b.matrix_cell IS NOT NULL THEN 'ch_fza_free_movement'
      WHEN b.passport = 'DE' AND b.matrix_class = 'F' AND b.matrix_cell IS NOT NULL THEN 'eu_free_movement'
      ELSE NULL
    END AS regime,
    CASE
      WHEN b.passport <> 'CH' THEN 'ch_owner_method_not_transferred'
      WHEN to_regclass('official_v3_at_private.verified_visas_v3') IS NULL THEN 'verified_visas_v3_absent'
      WHEN b.chain_digest IS NULL THEN 'original_chain_not_in_environment'
      WHEN fact.chain_digest IS NULL THEN 'no_chain_bound_ch_fact'
      WHEN b.as_of >= fact.verified_at AND b.as_of < fact.expires_at THEN 'historical_in_window'
      ELSE 'historical_expired'
    END AS v3_reason,
    CASE
      WHEN b.passport = 'CH' AND fact.chain_digest IS NOT NULL AND b.as_of >= fact.verified_at AND b.as_of < fact.expires_at THEN fact.visa_effect
      ELSE NULL
    END AS v3_effect,
    CASE
      WHEN b.passport <> 'CH' THEN 'ch_owner_method_not_transferred'
      WHEN to_regclass('official_v3_at_private.ch_visa_facts_v4') IS NULL THEN 'relation_absent'
      WHEN v4.fact_id IS NULL THEN 'fact_144_not_bound'
      WHEN b.as_of >= v4.verified_at AND b.as_of < v4.expires_at THEN 'historical_in_window'
      ELSE 'historical_expired'
    END AS v4_reason,
    CASE
      WHEN b.passport = 'CH' AND v4.fact_id IS NOT NULL AND b.as_of >= v4.verified_at AND b.as_of < v4.expires_at THEN v4.visa_effect
      ELSE NULL
    END AS v4_effect
  FROM bound b
  LEFT JOIN LATERAL (
    SELECT visa_effect, verified_at, expires_at, chain_digest
    FROM official_v3_at_private.verified_visas_v3
    WHERE citizenship_country_code = 'CH' AND destination_country_code = 'AT'
      AND document_type = 'passport' AND route_type = 'direct_entry'
      AND chain_digest = b.chain_digest
    ORDER BY rule_version DESC
    LIMIT 1
  ) fact ON b.passport = 'CH' AND b.chain_digest IS NOT NULL
  LEFT JOIN official_v3_at_private.ch_visa_facts_v4 v4
    ON b.passport = 'CH' AND b.chain_digest IS NOT NULL
   AND v4.fact_id = 144 AND v4.source_batch_id = 151 AND v4.method_epoch = 2
   AND v4.visa_effect = 'not_required'
   AND v4.method_digest = 'cd9b8584d08cc3bfb83f0f1a7095c1c6e011c8d25336f8767ec6678ec8bbc9e9'
   AND v4.package_digest = '55e574d7c70c20513a4ac05273c43cdd87dd854e0b403ce0c9a5ab168220ebfe'
   AND v4.source_digest = b.chain_digest
),
shaped AS (
  SELECT jsonb_build_object(
    'schema', 'jetnity.official-truth.throughput-read-contract.a1',
    'destination', 'AT',
    'passport', c.passport,
    'asOf', c.as_of,
    'reviewedAt', c.reviewed_at,
    'visitorEnabled', false,
    'publicationAllowed', false,
    'qualifiedFact', false,
    'productiveAnswer', 'derzeit nicht verfügbar',
    'guard', c.guard,
    'ma1', c.ma1,
    'partialCore',
      (CASE WHEN c.regime IS NOT NULL THEN 1 ELSE 0 END)
      + (CASE WHEN c.regime IN ('ch_fza_free_movement', 'eu_free_movement') AND c.document_rule IS NOT NULL THEN 1 ELSE 0 END)
      + (CASE WHEN c.regime IN ('ch_fza_free_movement', 'eu_free_movement') AND c.stay_rule IS NOT NULL THEN 1 ELSE 0 END)
      + (CASE WHEN c.regime = 'ch_fza_free_movement' AND c.k5_01_text IS NOT NULL AND c.k5_02_text IS NOT NULL AND c.k5_03_text IS NOT NULL
          AND position('drei Tagen' IN c.k5_01_text) > 0 AND position('24 Stunden' IN c.k5_01_text) > 0
          AND position('zwei Monate' IN c.k5_01_text) > 0 AND position('Gästeverzeichnis' IN c.k5_01_text) > 0
          AND position('sieben Jahre' IN c.k5_01_text) > 0 AND position('gebührenfrei' IN c.k5_02_text) > 0
          AND (position('Ortstaxe' IN c.k5_03_text) > 0 OR position('Fremdenverkehrsabgabe' IN c.k5_03_text) > 0)
        THEN 1 ELSE 0 END)
      + (CASE WHEN c.regime = 'ch_fza_free_movement' AND c.k6_01_text IS NOT NULL AND c.k6_02_text IS NOT NULL
          AND position('Reisedokument' IN c.k6_01_text) > 0 AND position('empfohlen' IN c.k6_01_text) > 0
          AND position('Annex VII' IN c.k6_02_text) > 0 AND position('6.1' IN c.k6_02_text) > 0
          AND position('6.2' IN c.k6_02_text) > 0 AND position('6.3' IN c.k6_02_text) > 0
          AND position('Article 32' IN c.k6_02_text) > 0
        THEN 1 ELSE 0 END),
    'fullProfile', CASE WHEN
      (CASE WHEN c.regime IS NOT NULL THEN 1 ELSE 0 END)
      + (CASE WHEN c.regime IN ('ch_fza_free_movement', 'eu_free_movement') AND c.document_rule IS NOT NULL THEN 1 ELSE 0 END)
      + (CASE WHEN c.regime IN ('ch_fza_free_movement', 'eu_free_movement') AND c.stay_rule IS NOT NULL THEN 1 ELSE 0 END)
      + (CASE WHEN c.regime = 'ch_fza_free_movement' AND c.k5_01_text IS NOT NULL AND c.k5_02_text IS NOT NULL AND c.k5_03_text IS NOT NULL
          AND position('drei Tagen' IN c.k5_01_text) > 0 AND position('24 Stunden' IN c.k5_01_text) > 0
          AND position('zwei Monate' IN c.k5_01_text) > 0 AND position('Gästeverzeichnis' IN c.k5_01_text) > 0
          AND position('sieben Jahre' IN c.k5_01_text) > 0 AND position('gebührenfrei' IN c.k5_02_text) > 0
          AND (position('Ortstaxe' IN c.k5_03_text) > 0 OR position('Fremdenverkehrsabgabe' IN c.k5_03_text) > 0)
        THEN 1 ELSE 0 END)
      + (CASE WHEN c.regime = 'ch_fza_free_movement' AND c.k6_01_text IS NOT NULL AND c.k6_02_text IS NOT NULL
          AND position('Reisedokument' IN c.k6_01_text) > 0 AND position('empfohlen' IN c.k6_01_text) > 0
          AND position('Annex VII' IN c.k6_02_text) > 0 AND position('6.1' IN c.k6_02_text) > 0
          AND position('6.2' IN c.k6_02_text) > 0 AND position('6.3' IN c.k6_02_text) > 0
          AND position('Article 32' IN c.k6_02_text) > 0
        THEN 1 ELSE 0 END)
      = 6 THEN 1 ELSE 0 END,
    'slots', jsonb_build_array(
      jsonb_build_object('id','K1','tier','core','careId','K1_visa','qualifiedFact',false,
        'availability', CASE WHEN c.regime IS NOT NULL THEN 'available_research' ELSE 'unavailable' END,
        'ruleText', CASE WHEN c.regime IS NULL THEN NULL
          WHEN c.regime = 'own_state' THEN c.review_condition
          ELSE replace(c.matrix_cell, '&uuml;', 'ü') || ' — ' || c.review_condition END,
        'missing', CASE WHEN c.regime IS NOT NULL THEN NULL
          WHEN NOT c.matrix_original_ok THEN 'bmi_matrix_original_body_not_in_environment'
          WHEN c.guard <> 'bg1_current' THEN c.guard ELSE 'matrix_row_absent' END,
        'sourceUrl', CASE WHEN c.regime IS NOT NULL THEN c.matrix_url ELSE NULL END,
        'retrievedAt', CASE WHEN c.regime IS NOT NULL THEN c.matrix_retrieved ELSE NULL END,
        'supportingSourceUrl', CASE WHEN c.fees_phrase IS NOT NULL THEN 'https://www.bmeia.gv.at/reise-services/einreise-und-aufenthalt-in-oesterreich/visum/' ELSE NULL END,
        'supportingRetrievedAt', CASE WHEN c.fees_phrase IS NOT NULL THEN c.fees_observed ELSE NULL END,
        'supportingRuleText', c.fees_phrase,
        'regime', c.regime),
      jsonb_build_object('id','K2','tier','core','careId','K2_document','qualifiedFact',false,
        'availability', CASE WHEN c.regime IN ('ch_fza_free_movement', 'eu_free_movement') AND c.document_rule IS NOT NULL THEN 'available_research' ELSE 'unavailable' END,
        'ruleText', CASE WHEN c.regime IN ('ch_fza_free_movement', 'eu_free_movement') THEN c.document_rule ELSE NULL END,
        'missing', CASE
          WHEN c.regime IN ('ch_fza_free_movement', 'eu_free_movement') AND c.document_rule IS NOT NULL THEN NULL
          WHEN c.regime = 'own_state' THEN 'own_state_not_a_foreign_document_residual_rule'
          ELSE 'document_original_not_bound_for_this_passport' END,
        'sourceUrl', CASE WHEN c.regime IN ('ch_fza_free_movement', 'eu_free_movement') AND c.document_rule IS NOT NULL THEN c.entry_url ELSE NULL END,
        'retrievedAt', CASE WHEN c.regime IN ('ch_fza_free_movement', 'eu_free_movement') AND c.document_rule IS NOT NULL THEN c.entry_retrieved ELSE NULL END,
        'supportingSourceUrl', NULL, 'supportingRetrievedAt', NULL,
        'regime', CASE WHEN c.regime IN ('ch_fza_free_movement', 'eu_free_movement') AND c.document_rule IS NOT NULL THEN c.regime ELSE NULL END),
      jsonb_build_object('id','K3','tier','core','careId','K3_stay','qualifiedFact',false,
        'availability', CASE WHEN c.regime IN ('ch_fza_free_movement', 'eu_free_movement') AND c.stay_rule IS NOT NULL THEN 'available_research' ELSE 'unavailable' END,
        'ruleText', CASE WHEN c.regime IN ('ch_fza_free_movement', 'eu_free_movement') THEN c.stay_rule ELSE NULL END,
        'missing', CASE
          WHEN c.regime IN ('ch_fza_free_movement', 'eu_free_movement') AND c.stay_rule IS NOT NULL THEN NULL
          WHEN c.regime = 'own_state' THEN 'own_state_not_a_foreign_stay_rule'
          ELSE 'free_movement_stay_original_not_loaded_third_country_90_180_not_applied' END,
        'sourceUrl', CASE WHEN c.regime IN ('ch_fza_free_movement', 'eu_free_movement') AND c.stay_rule IS NOT NULL THEN c.entry_url ELSE NULL END,
        'retrievedAt', CASE WHEN c.regime IN ('ch_fza_free_movement', 'eu_free_movement') AND c.stay_rule IS NOT NULL THEN c.entry_retrieved ELSE NULL END,
        'supportingSourceUrl', NULL, 'supportingRetrievedAt', NULL,
        'regime', CASE WHEN c.regime IN ('ch_fza_free_movement', 'eu_free_movement') AND c.stay_rule IS NOT NULL THEN c.regime ELSE NULL END),
      jsonb_build_object('id','K4','tier','core','careId','K4_health','qualifiedFact',false,'availability','unavailable','ruleText',NULL,
        'missing', CASE
          WHEN c.sozial_observed IS NOT NULL THEN 'k4_03_partial_travel_page_not_an_entry_vaccination_obligation'
          WHEN c.who_error_count > 0 THEN 'who_http_403_error_body_is_not_an_original'
          ELSE 'k4_national_entry_health_scope_not_bound' END,
        'sourceUrl', CASE WHEN c.sozial_observed IS NOT NULL THEN 'https://www.sozialministerium.gv.at/Themen/Gesundheit/Reiseinformationen/Reisen-nach-Österreich.html' ELSE NULL END,
        'retrievedAt', c.sozial_observed, 'supportingSourceUrl', NULL, 'supportingRetrievedAt', NULL, 'regime', NULL),
      jsonb_build_object('id','K5','tier','core','careId','K5_forms','qualifiedFact',false,
        'availability', CASE WHEN c.regime = 'ch_fza_free_movement' AND c.k5_01_text IS NOT NULL AND c.k5_02_text IS NOT NULL AND c.k5_03_text IS NOT NULL
          AND position('drei Tagen' IN c.k5_01_text) > 0 AND position('24 Stunden' IN c.k5_01_text) > 0
          AND position('zwei Monate' IN c.k5_01_text) > 0 AND position('Gästeverzeichnis' IN c.k5_01_text) > 0
          AND position('sieben Jahre' IN c.k5_01_text) > 0 AND position('gebührenfrei' IN c.k5_02_text) > 0
          AND (position('Ortstaxe' IN c.k5_03_text) > 0 OR position('Fremdenverkehrsabgabe' IN c.k5_03_text) > 0)
          THEN 'available_research' ELSE 'unavailable' END,
        'ruleText', CASE WHEN c.regime = 'ch_fza_free_movement' AND c.k5_01_text IS NOT NULL AND c.k5_02_text IS NOT NULL AND c.k5_03_text IS NOT NULL
          AND position('drei Tagen' IN c.k5_01_text) > 0 AND position('24 Stunden' IN c.k5_01_text) > 0
          AND position('zwei Monate' IN c.k5_01_text) > 0 AND position('Gästeverzeichnis' IN c.k5_01_text) > 0
          AND position('sieben Jahre' IN c.k5_01_text) > 0 AND position('gebührenfrei' IN c.k5_02_text) > 0
          AND (position('Ortstaxe' IN c.k5_03_text) > 0 OR position('Fremdenverkehrsabgabe' IN c.k5_03_text) > 0)
          THEN substring(c.k5_01_text FROM greatest(position('Gästeverzeichnis' IN c.k5_01_text) - 40, 1) FOR 240) ELSE NULL END,
        'missing', CASE
          WHEN c.regime = 'ch_fza_free_movement' AND c.k5_01_text IS NOT NULL AND c.k5_02_text IS NOT NULL AND c.k5_03_text IS NOT NULL
            AND position('drei Tagen' IN c.k5_01_text) > 0 AND position('24 Stunden' IN c.k5_01_text) > 0
            AND position('zwei Monate' IN c.k5_01_text) > 0 AND position('Gästeverzeichnis' IN c.k5_01_text) > 0
            AND position('sieben Jahre' IN c.k5_01_text) > 0 AND position('gebührenfrei' IN c.k5_02_text) > 0
            AND (position('Ortstaxe' IN c.k5_03_text) > 0 OR position('Fremdenverkehrsabgabe' IN c.k5_03_text) > 0) THEN NULL
          WHEN c.passport = 'DE' AND c.k5_01_text IS NOT NULL THEN 'de_k5_scope_not_proven_from_ch_originals'
          WHEN c.passport = 'AT' AND c.k5_01_text IS NOT NULL THEN 'at_registration_not_inferred_from_ch_guest_scope'
          WHEN c.k5_01_text IS NOT NULL OR c.k5_02_text IS NOT NULL OR c.k5_03_text IS NOT NULL THEN 'k5_passage_incomplete'
          WHEN c.regime = 'ch_fza_free_movement' THEN 'k5_originals_not_in_authorized_read_path'
          ELSE 'k5_originals_not_in_authorized_read_path' END,
        'sourceUrl', CASE WHEN c.regime = 'ch_fza_free_movement' AND c.k5_01_text IS NOT NULL AND position('Gästeverzeichnis' IN c.k5_01_text) > 0
          THEN 'https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&FassungVom=2026-11-28&Gesetzesnummer=10005799' ELSE NULL END,
        'retrievedAt', CASE WHEN c.regime = 'ch_fza_free_movement' AND c.k5_01_text IS NOT NULL THEN c.k5_01_at ELSE NULL END,
        'supportingSourceUrl', NULL, 'supportingRetrievedAt', NULL,
        'regime', CASE WHEN c.regime = 'ch_fza_free_movement' AND c.k5_01_text IS NOT NULL AND c.k5_02_text IS NOT NULL AND c.k5_03_text IS NOT NULL
          AND position('drei Tagen' IN c.k5_01_text) > 0 AND position('24 Stunden' IN c.k5_01_text) > 0
          AND position('zwei Monate' IN c.k5_01_text) > 0 AND position('Gästeverzeichnis' IN c.k5_01_text) > 0
          AND position('sieben Jahre' IN c.k5_01_text) > 0 AND position('gebührenfrei' IN c.k5_02_text) > 0
          AND (position('Ortstaxe' IN c.k5_03_text) > 0 OR position('Fremdenverkehrsabgabe' IN c.k5_03_text) > 0)
          THEN c.regime ELSE NULL END),
      jsonb_build_object('id','K6','tier','core','careId','K6_minors','qualifiedFact',false,
        'availability', CASE WHEN c.regime = 'ch_fza_free_movement' AND c.k6_01_text IS NOT NULL AND c.k6_02_text IS NOT NULL
          AND position('Reisedokument' IN c.k6_01_text) > 0 AND position('empfohlen' IN c.k6_01_text) > 0
          AND position('Annex VII' IN c.k6_02_text) > 0 AND position('6.1' IN c.k6_02_text) > 0
          AND position('6.2' IN c.k6_02_text) > 0 AND position('6.3' IN c.k6_02_text) > 0
          AND position('Article 32' IN c.k6_02_text) > 0
          THEN 'available_research' ELSE 'unavailable' END,
        'ruleText', CASE WHEN c.regime = 'ch_fza_free_movement' AND c.k6_01_text IS NOT NULL AND c.k6_02_text IS NOT NULL
          AND position('Reisedokument' IN c.k6_01_text) > 0 AND position('empfohlen' IN c.k6_01_text) > 0
          AND position('Annex VII' IN c.k6_02_text) > 0 AND position('6.1' IN c.k6_02_text) > 0
          AND position('6.2' IN c.k6_02_text) > 0 AND position('6.3' IN c.k6_02_text) > 0
          AND position('Article 32' IN c.k6_02_text) > 0
          THEN substring(c.k6_01_text FROM greatest(position('Reisedokument' IN c.k6_01_text) - 40, 1) FOR 240) ELSE NULL END,
        'missing', CASE
          WHEN c.regime = 'ch_fza_free_movement' AND c.k6_01_text IS NOT NULL AND c.k6_02_text IS NOT NULL
            AND position('Reisedokument' IN c.k6_01_text) > 0 AND position('empfohlen' IN c.k6_01_text) > 0
            AND position('Annex VII' IN c.k6_02_text) > 0 AND position('6.1' IN c.k6_02_text) > 0
            AND position('6.2' IN c.k6_02_text) > 0 AND position('6.3' IN c.k6_02_text) > 0
            AND position('Article 32' IN c.k6_02_text) > 0 THEN NULL
          WHEN c.passport = 'DE' AND c.k6_01_text IS NOT NULL THEN 'de_k6_scope_not_proven_from_ch_originals'
          WHEN c.passport = 'AT' AND c.k6_01_text IS NOT NULL THEN 'at_k6_not_inferred_from_ch_route'
          WHEN c.k6_01_text IS NOT NULL OR c.k6_02_text IS NOT NULL THEN 'k6_passage_incomplete'
          ELSE 'k6_originals_not_in_authorized_read_path' END,
        'sourceUrl', CASE WHEN c.regime = 'ch_fza_free_movement' AND c.k6_01_text IS NOT NULL AND position('Reisedokument' IN c.k6_01_text) > 0
          THEN 'https://www.oesterreich.gv.at/de/themen/eu_und_international/reisen-in-der-eu-/Seite.2397001' ELSE NULL END,
        'retrievedAt', CASE WHEN c.regime = 'ch_fza_free_movement' AND c.k6_01_text IS NOT NULL THEN c.k6_01_at ELSE NULL END,
        'supportingSourceUrl', NULL, 'supportingRetrievedAt', NULL,
        'openScope', 'internal_border_control_status_not_run',
        'regime', CASE WHEN c.regime = 'ch_fza_free_movement' AND c.k6_01_text IS NOT NULL AND c.k6_02_text IS NOT NULL
          AND position('Reisedokument' IN c.k6_01_text) > 0 AND position('empfohlen' IN c.k6_01_text) > 0
          AND position('Annex VII' IN c.k6_02_text) > 0 AND position('6.1' IN c.k6_02_text) > 0
          AND position('6.2' IN c.k6_02_text) > 0 AND position('6.3' IN c.k6_02_text) > 0
          AND position('Article 32' IN c.k6_02_text) > 0
          THEN c.regime ELSE NULL END),
      jsonb_build_object('id','Z1','tier','optional','careId','Z1_funds','qualifiedFact',false,'availability','unavailable','ruleText',NULL,'missing','optional_original_not_loaded','sourceUrl',NULL,'retrievedAt',NULL,'supportingSourceUrl',NULL,'supportingRetrievedAt',NULL,'regime',NULL),
      jsonb_build_object('id','Z2','tier','optional','careId','Z2_onward_ticket','qualifiedFact',false,'availability','unavailable','ruleText',NULL,'missing','optional_original_not_loaded','sourceUrl',NULL,'retrievedAt',NULL,'supportingSourceUrl',NULL,'supportingRetrievedAt',NULL,'regime',NULL),
      jsonb_build_object('id','Z3','tier','optional','careId','Z3_transit','qualifiedFact',false,'availability','unavailable','ruleText',NULL,'missing','optional_original_not_loaded','sourceUrl',NULL,'retrievedAt',NULL,'supportingSourceUrl',NULL,'supportingRetrievedAt',NULL,'regime',NULL),
      jsonb_build_object('id','Z4','tier','optional','careId','Z4_customs','qualifiedFact',false,'availability','unavailable','ruleText',NULL,'missing','optional_original_not_loaded','sourceUrl',NULL,'retrievedAt',NULL,'supportingSourceUrl',NULL,'supportingRetrievedAt',NULL,'regime',NULL)
    ),
    'historicalReplay', jsonb_build_object('relation','official_v3_at_private.verified_visas_v3','reason',c.v3_reason,'effectDisplayed',c.v3_effect IS NOT NULL,'visaEffect',c.v3_effect),
    'historicalFactV4', jsonb_build_object('relation','official_v3_at_private.ch_visa_facts_v4','ddlInRepository',false,'reason',c.v4_reason,'effectDisplayed',c.v4_effect IS NOT NULL,'visaEffect',c.v4_effect,'currentRelease',false),
    'frFollowup', jsonb_build_object(
      'relation','jetnity_followup_source_monitor_private.source_originals_v1',
      'present', fr.destination_code IS NOT NULL,
      'fullProfile', false,
      'reason', CASE WHEN fr.destination_code IS NULL THEN 'fr_original_relation_absent_not_a_k1_k6_pass' ELSE 'f13512_research_only_not_a_full_profile' END)
  ) AS reading
  FROM classified c
  LEFT JOIN jetnity_followup_source_monitor_private.source_originals_v1 fr
    ON fr.destination_code = 'FR' AND fr.raw_bytes = 93694
   AND fr.raw_sha256 = 'a49a6e0bb426a676652c2cf94f04813ea0b0cf3be19089cf240fdf07b0ef137d'
   AND fr.research_only AND NOT fr.source_qualified AND fr.positive_legal_facts = 0
)
SELECT reading FROM shaped
  );

  IF to_regprocedure('official_v3_at_private.k5_k6_from_store_v3(text,timestamptz)') IS NOT NULL THEN
    EXECUTE 'SELECT official_v3_at_private.k5_k6_from_store_v3($1, $2)'
      INTO store_json USING p_passport, p_as_of;
    IF store_json IS NOT NULL THEN
      result_json := jsonb_set(result_json, '{slots,4}', store_json->'k5', false);
      result_json := jsonb_set(result_json, '{slots,5}', store_json->'k6', false);
      result_json := jsonb_set(result_json, '{partialCore}', to_jsonb((
        SELECT count(*)::int FROM jsonb_array_elements(result_json->'slots') slot
        WHERE slot->>'tier' = 'core' AND slot->>'availability' = 'available_research'
      )), false);
      result_json := jsonb_set(result_json, '{fullProfile}',
        CASE WHEN (result_json->>'partialCore')::int = 6 THEN '1'::jsonb ELSE '0'::jsonb END, false);
    END IF;
  END IF;

  RETURN result_json;
END $read$;

REVOKE ALL ON FUNCTION official_v3_throughput_read_private.read_at_v1(text, timestamptz) FROM PUBLIC;
COMMIT;
