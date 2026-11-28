-- UNAPPLIED read adapter. The function compiles read-core.sql unchanged.
-- No second fact table and no caller-supplied hash, method or original.
BEGIN;
CREATE SCHEMA official_v3_throughput_read_private;
REVOKE ALL ON SCHEMA official_v3_throughput_read_private FROM PUBLIC;

CREATE FUNCTION official_v3_throughput_read_private.read_at_v1(p_passport text, p_as_of timestamptz)
RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path = pg_catalog AS $read$
#variable_conflict use_column
DECLARE result_json jsonb;
BEGIN
  IF current_user <> 'postgres' OR session_user <> 'postgres' THEN
    RAISE EXCEPTION 'THROUGHPUT_ROLE_REFUSED' USING ERRCODE = '42501';
  END IF;
  IF p_passport IS NULL OR p_passport NOT IN ('CH', 'DE', 'AT') OR p_as_of IS NULL THEN
    RAISE EXCEPTION 'THROUGHPUT_SCOPE_REFUSED' USING ERRCODE = 'P0001';
  END IF;
  result_json := (
    WITH params AS (SELECT p_passport AS passport, p_as_of AS as_of),
guarded AS (
  SELECT p.passport, p.as_of,
    CASE
      WHEN to_regprocedure('public.official_v3_guard_alarm_status_v1()') IS NULL THEN 'bg1_alarm_absent'
      WHEN coalesce(pg_get_functiondef(to_regprocedure('public.official_v3_guard_alarm_status_v1()')), '')
        NOT LIKE '%official_v3_guard_private.alarm_status_v1()%' THEN 'bg1_alarm_not_catalog_guard'
      WHEN (public.official_v3_guard_alarm_status_v1()->>'status') IS DISTINCT FROM 'current' THEN 'bg1_not_current'
      ELSE 'bg1_current'
    END AS guard,
    CASE
      WHEN to_regclass('jetnity_legal_review_private.at_50_group_source_review_v2') IS NULL THEN 'ma1_relation_absent'
      WHEN NOT EXISTS (SELECT 1 FROM jetnity_legal_review_private.at_50_group_source_review_v2 g WHERE g.passport_code = p.passport) THEN 'ma1_row_absent'
      WHEN EXISTS (SELECT 1 FROM jetnity_legal_review_private.at_50_group_source_review_v2 g WHERE g.passport_code = p.passport AND g.ma1_owner_authorized) THEN 'ma1_owner_authorized'
      ELSE 'ma1_not_authorized'
    END AS ma1,
    (SELECT g.reviewed_at FROM jetnity_legal_review_private.at_50_group_source_review_v2 g WHERE g.passport_code = p.passport) AS reviewed_at,
    EXISTS (
      SELECT 1 FROM official_v3_at_private.whole_originals_v2 o
      WHERE o.source_id = 'bmi-visa-nationality-matrix'
        AND o.editorial_edition = '2026-11-06'
        AND o.source_retrieved_at = '2026-11-16 19:45:39+00'::timestamptz
        AND o.body_bytes = 498415
        AND o.body_bytes = octet_length(o.original_body)
        AND o.body_digest = 'fcec70ebb5e7869591eaa8490025288534f5e44dddc0926102cd0bb27de8e778'
        AND o.body_digest = encode(pg_catalog.sha256(o.original_body), 'hex')
        AND o.source_retrieved_at <= p.as_of
        AND o.disposition = 'RESEARCH_ONLY' AND NOT o.importable AND o.accepted_fact_count = 0
    ) AS matrix_original_ok
  FROM params p
),
bound AS (
  SELECT g.*,
    b.conditional_matrix_class AS matrix_class,
    b.review_condition,
    v.raw_matrix_cells->>0 AS matrix_cell,
    o.official_url AS matrix_url,
    o.source_retrieved_at AS matrix_retrieved,
    e.phrase AS entry_phrase,
    e.official_url AS entry_url,
    e.source_retrieved_at AS entry_retrieved,
    f.phrase AS fees_phrase,
    f.observed_at AS fees_observed,
    s.observed_at AS sozial_observed,
    s.official_url AS sozial_url,
    br.observed_at AS border_observed,
    c.observed_at AS child_observed
  FROM guarded g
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
  LEFT JOIN official_v3_at_private.whole_originals_v2 o
    ON o.source_id = 'bmi-visa-nationality-matrix' AND o.body_digest = v.source_matrix_sha256
  LEFT JOIN LATERAL (
    SELECT official_url, source_retrieved_at,
      substring(convert_from(original_body, 'UTF8') FROM 'EU-, EWR- und Schweizer[^.]{0,160}') AS phrase
    FROM official_v3_at_private.whole_originals_v2
    WHERE source_id = 'bmi-general-entry'
      AND body_bytes = 91655
      AND body_bytes = octet_length(original_body)
      AND body_digest = 'ab2b735bf53e21a83c447fe9cfefabd7ffc54406f68793d01acac421fd6c301e'
      AND body_digest = encode(pg_catalog.sha256(original_body), 'hex')
      AND source_retrieved_at <= g.as_of
      AND position('EU-, EWR- und Schweizer' IN convert_from(original_body, 'UTF8')) > 0
  ) e ON true
  LEFT JOIN LATERAL (
    SELECT obs.observed_at,
      substring(regexp_replace(regexp_replace(regexp_replace(convert_from(obs.original_html, 'UTF8'), '<[^>]+>', ' ', 'g'), '&nbsp;|&#160;', ' ', 'g'), '[[:space:]]+', ' ', 'g')
        FROM 'Staatsangehörige der EU- und EWR-Staaten sowie der Schweiz.{0,160}kein Visum') AS phrase
    FROM jetnity_source_dispatch_private.requests_v1 req
    JOIN jetnity_source_dispatch_private.observations_v1 obs ON obs.request_id = req.request_id
    WHERE req.source_id = 'AT:bmeia-visa-fees'
      AND obs.http_code = 200
      AND obs.body_bytes = 555669
      AND obs.body_bytes = octet_length(obs.original_html)
      AND obs.raw_sha = '3e57a2620a4fb941a66635480f6cd517d6b63c806d377860d135434fbb7ba2b8'
      AND obs.raw_sha = encode(pg_catalog.sha256(obs.original_html), 'hex')
      AND obs.observed_at <= g.as_of
      AND NOT obs.source_verified AND NOT obs.legal_rule_qualified AND NOT obs.publication_allowed
      AND position('Staatsangehörige der EU- und EWR-Staaten sowie der Schweiz' IN regexp_replace(regexp_replace(regexp_replace(convert_from(obs.original_html, 'UTF8'), '<[^>]+>', ' ', 'g'), '&nbsp;|&#160;', ' ', 'g'), '[[:space:]]+', ' ', 'g')) > 0
      AND position('kein Visum' IN regexp_replace(regexp_replace(regexp_replace(convert_from(obs.original_html, 'UTF8'), '<[^>]+>', ' ', 'g'), '&nbsp;|&#160;', ' ', 'g'), '[[:space:]]+', ' ', 'g')) > 0
  ) f ON g.passport IN ('CH', 'DE')
  LEFT JOIN LATERAL (
    SELECT obs.observed_at, 'https://www.sozialministerium.gv.at/Themen/Gesundheit/Reiseinformationen/Reisen-nach-Österreich.html' AS official_url
    FROM jetnity_source_dispatch_private.requests_v1 req
    JOIN jetnity_source_dispatch_private.observations_v1 obs ON obs.request_id = req.request_id
    WHERE req.source_id = 'AT:sozial-into-austria'
      AND obs.http_code = 200 AND obs.body_bytes = 340857
      AND obs.raw_sha = '2805c5f9cd76b1515514e2927de0b010d952cc0f763c724c3b43737e359fefcd'
      AND obs.observed_at <= g.as_of
      AND NOT obs.source_verified AND NOT obs.legal_rule_qualified AND NOT obs.publication_allowed
  ) s ON true
  LEFT JOIN LATERAL (
    SELECT obs.observed_at
    FROM jetnity_source_dispatch_private.requests_v1 req
    JOIN jetnity_source_dispatch_private.observations_v1 obs ON obs.request_id = req.request_id
    WHERE req.source_id = 'AT:bmi-border-entry'
      AND obs.http_code = 200 AND obs.body_bytes = 107029
      AND obs.raw_sha = '40899071c3060c3e68501ee7c23dca11527e905a542deabdbfbb723793bf89c2'
      AND obs.observed_at <= g.as_of
      AND NOT obs.source_verified AND NOT obs.legal_rule_qualified AND NOT obs.publication_allowed
  ) br ON true
  LEFT JOIN LATERAL (
    SELECT obs.observed_at
    FROM jetnity_source_dispatch_private.requests_v1 req
    JOIN jetnity_source_dispatch_private.observations_v1 obs ON obs.request_id = req.request_id
    WHERE req.source_id = 'AT:bmi-child-entry'
      AND obs.http_code = 200 AND obs.body_bytes = 91523
      AND obs.raw_sha = '170263098670a7540e624d57a3c660aca46dfbe2174d946056a941d5830f0c1f'
      AND obs.observed_at <= g.as_of
      AND NOT obs.source_verified AND NOT obs.legal_rule_qualified AND NOT obs.publication_allowed
  ) c ON true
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
      WHEN NOT b.matrix_original_ok OR (
        SELECT count(*) FROM official_v3_at_private.whole_originals_v2 o
        WHERE o.body_bytes = octet_length(o.original_body)
          AND o.body_digest = encode(pg_catalog.sha256(o.original_body), 'hex')
      ) IS DISTINCT FROM 3 THEN 'original_chain_not_in_environment'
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
      AND chain_digest = (
        SELECT encode(pg_catalog.sha256(convert_to(string_agg(source_id || ':' || body_digest, '|' ORDER BY source_id COLLATE "C"), 'UTF8')), 'hex')
        FROM official_v3_at_private.whole_originals_v2
        HAVING count(*) = 3 AND bool_and(body_bytes = octet_length(original_body) AND body_digest = encode(pg_catalog.sha256(original_body), 'hex'))
      )
    ORDER BY rule_version DESC LIMIT 1
  ) fact ON b.passport = 'CH'
  LEFT JOIN official_v3_at_private.ch_visa_facts_v4 v4
    ON b.passport = 'CH' AND v4.fact_id = 144 AND v4.source_batch_id = 151 AND v4.method_epoch = 2
   AND v4.visa_effect = 'not_required'
   AND v4.method_digest = 'cd9b8584d08cc3bfb83f0f1a7095c1c6e011c8d25336f8767ec6678ec8bbc9e9'
   AND v4.package_digest = '55e574d7c70c20513a4ac05273c43cdd87dd854e0b403ce0c9a5ab168220ebfe'
   AND v4.source_digest = (
     SELECT encode(pg_catalog.sha256(convert_to(string_agg(source_id || ':' || body_digest, '|' ORDER BY source_id COLLATE "C"), 'UTF8')), 'hex')
     FROM official_v3_at_private.whole_originals_v2
     HAVING count(*) = 3 AND bool_and(body_bytes = octet_length(original_body) AND body_digest = encode(pg_catalog.sha256(original_body), 'hex'))
   )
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
    'partialCore', CASE WHEN c.regime IS NOT NULL THEN 1 ELSE 0 END,
    'fullProfile', CASE WHEN (CASE WHEN c.regime IS NOT NULL THEN 1 ELSE 0 END) = 6 THEN 1 ELSE 0 END,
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
        'availability','unavailable','ruleText',NULL,
        'missing', CASE
          WHEN c.regime = 'own_state' THEN 'own_state_not_a_foreign_document_residual_rule'
          WHEN c.entry_phrase IS NOT NULL THEN 'general_entry_phrase_not_a_complete_document_rule'
          ELSE 'document_original_not_bound_for_this_passport' END,
        'sourceUrl', CASE WHEN c.entry_phrase IS NOT NULL THEN c.entry_url ELSE NULL END,
        'retrievedAt', CASE WHEN c.entry_phrase IS NOT NULL THEN c.entry_retrieved ELSE NULL END,
        'supportingSourceUrl',NULL,'supportingRetrievedAt',NULL,'regime',NULL),
      jsonb_build_object('id','K3','tier','core','careId','K3_stay','qualifiedFact',false,
        'availability','unavailable','ruleText',NULL,
        'missing', CASE WHEN c.entry_phrase IS NOT NULL
          THEN 'general_entry_phrase_not_a_complete_stay_rule_90_180_not_applied'
          ELSE 'free_movement_stay_original_not_loaded_third_country_90_180_not_applied' END,
        'sourceUrl', CASE WHEN c.entry_phrase IS NOT NULL THEN c.entry_url ELSE NULL END,
        'retrievedAt', CASE WHEN c.entry_phrase IS NOT NULL THEN c.entry_retrieved ELSE NULL END,
        'supportingSourceUrl',NULL,'supportingRetrievedAt',NULL,'regime',NULL),
      jsonb_build_object('id','K4','tier','core','careId','K4_health','qualifiedFact',false,'availability','unavailable','ruleText',NULL,
        'missing', CASE WHEN c.sozial_observed IS NOT NULL THEN 'sozial_original_bound_but_not_a_universal_vaccination_exemption' ELSE 'health_original_not_a_universal_exemption' END,
        'sourceUrl', c.sozial_url, 'retrievedAt', c.sozial_observed, 'supportingSourceUrl', NULL, 'supportingRetrievedAt', NULL, 'regime', NULL),
      jsonb_build_object('id','K5','tier','core','careId','K5_forms','qualifiedFact',false,'availability','unavailable','ruleText',NULL,
        'missing', CASE WHEN c.border_observed IS NOT NULL THEN 'border_entry_notes_registration_but_meldegesetz_original_not_registered' ELSE 'meldegesetz_original_not_loaded' END,
        'sourceUrl', NULL, 'retrievedAt', c.border_observed, 'supportingSourceUrl', NULL, 'supportingRetrievedAt', NULL, 'regime', NULL),
      jsonb_build_object('id','K6','tier','core','careId','K6_minors','qualifiedFact',false,'availability','unavailable','ruleText',NULL,
        'missing', CASE WHEN c.child_observed IS NOT NULL THEN 'bmi_child_entry_body_is_not_a_checked_minors_section' ELSE 'minors_section_not_verified_from_registry_name' END,
        'sourceUrl', NULL, 'retrievedAt', c.child_observed, 'supportingSourceUrl', NULL, 'supportingRetrievedAt', NULL, 'regime', NULL),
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
  RETURN result_json;
END $read$;

REVOKE ALL ON FUNCTION official_v3_throughput_read_private.read_at_v1(text, timestamptz) FROM PUBLIC;
COMMIT;
