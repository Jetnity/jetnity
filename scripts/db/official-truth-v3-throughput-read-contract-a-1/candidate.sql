-- UNAPPLIED read adapter. No second fact table, no caller method/hash/original.
-- Research text is read only from the existing AT original and matrix view,
-- and only after the stored body matches its generated digest. The productive
-- answer stays unavailable. Historical CH facts are not copied onto DE or AT.
BEGIN;
CREATE SCHEMA official_v3_throughput_read_private;
REVOKE ALL ON SCHEMA official_v3_throughput_read_private FROM PUBLIC;

CREATE FUNCTION official_v3_throughput_read_private.read_at_v1(p_passport text, p_as_of timestamptz)
RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path = pg_catalog AS $read$
DECLARE
  guard text := 'bg1_alarm_absent';
  ma1 text := 'ma1_relation_absent';
  original_ok boolean := false;
  matrix_class text;
  review_condition text;
  matrix_cell text;
  source_url text;
  retrieved_at timestamptz;
  regime text;
  k1_text text;
  k1_state text := 'unavailable';
  k1_missing text := 'bmi_matrix_original_body_not_in_environment';
  definition text;
  chain text;
  fact_effect text;
  fact_verified timestamptz;
  fact_expires timestamptz;
  historical_reason text := 'verified_visas_v3_absent';
  historical_effect text;
  slots jsonb := '[]'::jsonb;
  spec record;
  state text;
  missing text;
  rule_text text;
  core_ready integer := 0;
BEGIN
  IF current_user <> 'postgres' OR session_user <> 'postgres' THEN
    RAISE EXCEPTION 'THROUGHPUT_ROLE_REFUSED' USING ERRCODE = '42501';
  END IF;
  IF p_passport IS NULL OR p_passport NOT IN ('CH', 'DE', 'AT') OR p_as_of IS NULL THEN
    RAISE EXCEPTION 'THROUGHPUT_SCOPE_REFUSED' USING ERRCODE = 'P0001';
  END IF;

  IF to_regprocedure('public.official_v3_guard_alarm_status_v1()') IS NOT NULL THEN
    definition := pg_get_functiondef('public.official_v3_guard_alarm_status_v1()'::regprocedure);
    IF definition NOT LIKE '%official_v3_guard_private.alarm_status_v1()%' THEN
      guard := 'bg1_alarm_not_catalog_guard';
    ELSIF (public.official_v3_guard_alarm_status_v1()->>'status') IS DISTINCT FROM 'current' THEN
      guard := 'bg1_not_current';
    ELSE
      guard := 'bg1_current';
    END IF;
  END IF;

  IF to_regclass('jetnity_legal_review_private.at_50_group_source_review_v2') IS NULL THEN
    ma1 := 'ma1_relation_absent';
  ELSIF NOT EXISTS (
    SELECT 1 FROM jetnity_legal_review_private.at_50_group_source_review_v2
    WHERE passport_code = p_passport) THEN
    ma1 := 'ma1_row_absent';
  ELSIF EXISTS (
    SELECT 1 FROM jetnity_legal_review_private.at_50_group_source_review_v2
    WHERE passport_code = p_passport AND ma1_owner_authorized) THEN
    ma1 := 'ma1_owner_authorized';
  ELSE
    ma1 := 'ma1_not_authorized';
  END IF;

  IF to_regclass('official_v3_at_private.whole_originals_v2') IS NOT NULL
     AND EXISTS (
       SELECT 1 FROM official_v3_at_private.whole_originals_v2
       WHERE source_id = 'bmi-visa-nationality-matrix'
         AND editorial_edition = '2026-11-06'
         AND source_retrieved_at = '2026-11-16 19:45:39+00'::timestamptz
         AND body_bytes = 498415
         AND body_digest = 'fcec70ebb5e7869591eaa8490025288534f5e44dddc0926102cd0bb27de8e778'
         AND body_bytes = octet_length(original_body)
         AND body_digest = encode(pg_catalog.sha256(original_body), 'hex')
         AND disposition = 'RESEARCH_ONLY' AND NOT importable AND accepted_fact_count = 0) THEN
    original_ok := true;
  END IF;

  IF original_ok AND guard = 'bg1_current' AND ma1 IS DISTINCT FROM 'ma1_relation_absent'
     AND to_regclass('jetnity_legal_review_private.at_bmi_matrix_source_binding_v1') IS NOT NULL
     AND to_regclass('jetnity_entry_research_private.passport_visa_v1') IS NOT NULL THEN
    SELECT b.conditional_matrix_class, b.review_condition, v.raw_matrix_cells->>0,
           o.official_url, o.source_retrieved_at
      INTO matrix_class, review_condition, matrix_cell, source_url, retrieved_at
    FROM jetnity_legal_review_private.at_bmi_matrix_source_binding_v1 b
    JOIN jetnity_entry_research_private.passport_visa_v1 v
      ON v.citizenship_country_code = b.citizenship_country_code
     AND v.destination_code = 'AT'
    JOIN official_v3_at_private.whole_originals_v2 o
      ON o.source_id = 'bmi-visa-nationality-matrix'
     AND o.body_digest = v.source_matrix_sha256
     AND o.body_digest = b.pinned_original_digest
    WHERE b.citizenship_country_code = p_passport
      AND NOT b.individual_legal_applicability_verified
      AND NOT b.owner_method_aal2_approved
      AND NOT b.legal_rule_publishable
      AND b.visitor_unqualified_value = 'derzeit nicht verfügbar';
    IF FOUND AND review_condition IS NOT NULL AND (
         (p_passport = 'AT' AND matrix_class = 'H')
         OR (p_passport IN ('CH', 'DE') AND matrix_class = 'F' AND matrix_cell IS NOT NULL)) THEN
      regime := CASE p_passport WHEN 'CH' THEN 'ch_fza_free_movement' WHEN 'DE' THEN 'eu_free_movement' ELSE 'own_state' END;
      k1_text := CASE
        WHEN p_passport = 'AT' THEN review_condition
        ELSE matrix_cell || ' — ' || review_condition END;
      k1_state := 'available_research';
      k1_missing := NULL;
    ELSIF NOT FOUND THEN
      k1_missing := 'matrix_row_absent';
    ELSE
      k1_missing := 'matrix_class_does_not_match_passport_regime';
    END IF;
  ELSIF NOT original_ok THEN
    k1_missing := 'bmi_matrix_original_body_not_in_environment';
  ELSIF guard IS DISTINCT FROM 'bg1_current' THEN
    k1_missing := guard;
  ELSE
    k1_missing := ma1;
  END IF;

  IF p_passport <> 'CH' THEN
    historical_reason := 'ch_owner_method_not_transferred';
  ELSIF to_regclass('official_v3_at_private.verified_visas_v3') IS NULL THEN
    historical_reason := 'verified_visas_v3_absent';
  ELSIF NOT original_ok THEN
    historical_reason := 'original_chain_not_in_environment';
  ELSE
    SELECT encode(pg_catalog.sha256(convert_to(string_agg(source_id || ':' || body_digest, '|' ORDER BY source_id COLLATE "C"), 'UTF8')), 'hex')
      INTO chain FROM official_v3_at_private.whole_originals_v2
      HAVING count(*) = 3 AND bool_and(body_bytes = octet_length(original_body)
        AND body_digest = encode(pg_catalog.sha256(original_body), 'hex'));
    SELECT visa_effect, verified_at, expires_at INTO fact_effect, fact_verified, fact_expires
    FROM official_v3_at_private.verified_visas_v3
    WHERE citizenship_country_code = 'CH' AND destination_country_code = 'AT'
      AND chain_digest = chain
    ORDER BY rule_version DESC LIMIT 1;
    IF NOT FOUND THEN
      historical_reason := 'no_chain_bound_ch_fact';
    ELSIF p_as_of >= fact_verified AND p_as_of < fact_expires THEN
      historical_reason := 'historical_in_window';
      historical_effect := fact_effect;
    ELSE
      historical_reason := 'historical_expired';
    END IF;
  END IF;

  FOR spec IN SELECT * FROM (VALUES
    ('K1', 'core', 'K1_visa'),
    ('K2', 'core', 'K2_document'),
    ('K3', 'core', 'K3_stay'),
    ('K4', 'core', 'K4_health'),
    ('K5', 'core', 'K5_forms'),
    ('K6', 'core', 'K6_minors'),
    ('Z1', 'optional', 'Z1_funds'),
    ('Z2', 'optional', 'Z2_onward_ticket'),
    ('Z3', 'optional', 'Z3_transit'),
    ('Z4', 'optional', 'Z4_customs')
  ) AS slot(id, tier, care_id) LOOP
    rule_text := NULL;
    state := 'unavailable';
    missing := CASE spec.id
      WHEN 'K1' THEN k1_missing
      WHEN 'K2' THEN 'document_original_not_bound_for_this_passport'
      WHEN 'K3' THEN 'free_movement_stay_original_not_loaded_third_country_90_180_not_applied'
      WHEN 'K4' THEN 'health_original_not_a_universal_exemption'
      WHEN 'K5' THEN 'meldegesetz_original_not_loaded'
      WHEN 'K6' THEN 'minors_section_not_verified_from_registry_name'
      ELSE 'optional_original_not_loaded' END;
    IF spec.id = 'K1' AND k1_state = 'available_research' THEN
      state := 'available_research';
      missing := NULL;
      rule_text := k1_text;
      core_ready := core_ready + 1;
    END IF;
    slots := slots || jsonb_build_array(jsonb_build_object(
      'id', spec.id, 'tier', spec.tier, 'careId', spec.care_id,
      'availability', state, 'ruleText', rule_text, 'missing', missing,
      'sourceUrl', CASE WHEN spec.id = 'K1' AND state = 'available_research' THEN source_url ELSE NULL END,
      'retrievedAt', CASE WHEN spec.id = 'K1' AND state = 'available_research' THEN retrieved_at ELSE NULL END,
      'regime', CASE WHEN spec.id = 'K1' AND state = 'available_research' THEN regime ELSE NULL END,
      'qualifiedFact', false));
  END LOOP;

  RETURN jsonb_build_object(
    'schema', 'jetnity.official-truth.throughput-read-contract.a1',
    'destination', 'AT',
    'passport', p_passport,
    'asOf', p_as_of,
    'visitorEnabled', false,
    'publicationAllowed', false,
    'qualifiedFact', false,
    'productiveAnswer', 'derzeit nicht verfügbar',
    'guard', guard,
    'ma1', ma1,
    'fullProfile', CASE WHEN core_ready = 6 THEN 1 ELSE 0 END,
    'partialCore', core_ready,
    'slots', slots,
    'historicalReplay', jsonb_build_object(
      'relation', 'official_v3_at_private.verified_visas_v3',
      'chVisaFactsV4', 'NOT_RUN',
      'reason', historical_reason,
      'effectDisplayed', historical_effect IS NOT NULL,
      'visaEffect', historical_effect),
    'frFollowup', jsonb_build_object(
      'relation', 'jetnity_followup_source_monitor_private.source_originals_v1',
      'present', to_regclass('jetnity_followup_source_monitor_private.source_originals_v1') IS NOT NULL,
      'fullProfile', false,
      'reason', CASE
        WHEN to_regclass('jetnity_followup_source_monitor_private.source_originals_v1') IS NULL
          THEN 'fr_original_relation_absent_not_a_k1_k6_pass'
        ELSE 'relation_present_still_not_a_full_profile' END),
    'dispatchGaps', jsonb_build_array(
      'AT:bmeia-visa-fees 555669 bytes exceeds observations_v1 check of 131072; body not loaded',
      'AT:bmi-border-entry AT:bmi-child-entry AT:sozial-into-austria bodies not in this environment',
      'hash and HTTP 200 are not a legal rule'));
END $read$;

REVOKE ALL ON FUNCTION official_v3_throughput_read_private.read_at_v1(text, timestamptz) FROM PUBLIC;
COMMIT;
