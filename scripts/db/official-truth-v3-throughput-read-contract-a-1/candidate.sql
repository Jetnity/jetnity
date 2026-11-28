-- UNAPPLIED additive V3 read-contract candidate. Dev/local proof only.
-- Does not ALTER research, registry, release-matrix, CH→AT, CH→DE, MA1 or BG1 objects.
-- No public write, no service-role grant, no visitor flag, no qualified fact.
-- Apply only inside a disposable PostgreSQL 17 cluster. Not a hosted migration.
BEGIN;
DO $pre$
DECLARE topic_count integer; violation integer; specials integer;
BEGIN
  IF current_user <> 'postgres' OR session_user <> 'postgres'
     OR current_setting('server_version_num')::integer / 10000 <> 17
     OR to_regnamespace('official_v3_throughput_read_private') IS NOT NULL
  THEN RAISE EXCEPTION 'THROUGHPUT_INSTALL_REFUSED' USING ERRCODE = 'P0001'; END IF;
  SELECT count(*) INTO topic_count FROM jetnity_global_research_private.topics_v1;
  SELECT count(*) INTO violation FROM jetnity_global_research_private.cases_v1
   WHERE accepted_fact_count <> 0 OR legal_rule_qualified OR publication_allowed
      OR customer_status <> 'derzeit nicht verfügbar' OR source_snapshot_class <> 'RESEARCH_ONLY_UNVERIFIED_CONTENT';
  SELECT count(*) INTO specials FROM jetnity_global_research_private.destinations_v1
   WHERE destination_code IN ('FR','CH','DE','AT','CN','CN-HK','CN-MO');
  IF topic_count <> 26 OR violation <> 0 OR specials <> 7
     OR EXISTS (SELECT 1 FROM jetnity_global_research_private.topics_v1 WHERE NOT research_only OR positive_rule_allowed)
     OR EXISTS (SELECT 1 FROM jetnity_global_research_private.passport_priority_v1 WHERE citizenship_code IN ('CN-HK','CN-MO'))
     OR EXISTS (SELECT 1 FROM jetnity_source_registry_private.sources_v1 WHERE NOT research_only OR legal_rule_qualified OR publication_allowed)
     OR EXISTS (SELECT 1 FROM jetnity_source_registry_private.passport_scope_v1 WHERE passport_rule_qualified)
     OR EXISTS (SELECT 1 FROM jetnity_source_registry_private.topic_scope_v1 WHERE topic_fact_approved)
     OR EXISTS (SELECT 1 FROM jetnity_release_review_private.passport_topic_status_v1
                WHERE rule_verified OR rule_publishable OR accepted_facts <> 0 OR customer_answer <> 'derzeit nicht verfügbar')
     OR official_v3_guard_private.ch_at_marker_v1() IS DISTINCT FROM 'CH_AT_PROTECTED_UNCHANGED'
     OR official_v3_guard_private.ch_de_marker_v1() IS DISTINCT FROM 'CH_DE_PROTECTED_UNCHANGED'
  THEN RAISE EXCEPTION 'THROUGHPUT_PREDECESSOR_REFUSED' USING ERRCODE = 'P0001'; END IF;
END $pre$;

CREATE SCHEMA official_v3_throughput_read_private;
REVOKE ALL ON SCHEMA official_v3_throughput_read_private FROM PUBLIC, anon, authenticated, service_role, ot_throughput_visitor;

CREATE FUNCTION official_v3_throughput_read_private.deny_mutation_v1()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $deny$
BEGIN RAISE EXCEPTION 'THROUGHPUT_VERSION_IMMUTABLE' USING ERRCODE = 'P0001'; END $deny$;

CREATE TABLE official_v3_throughput_read_private.launch_topic_v1(
  historical_topic text PRIMARY KEY REFERENCES jetnity_global_research_private.topics_v1(topic),
  slot_id text NOT NULL CHECK (slot_id ~ '^(K[1-6]|Z[1-4])$'),
  tier text NOT NULL CHECK (tier IN ('core','optional'))
);
INSERT INTO official_v3_throughput_read_private.launch_topic_v1(historical_topic, slot_id, tier) VALUES
  ('visa','K1','core'), ('electronic_travel_authorization','K1','core'), ('entry_fees','K1','core'),
  ('passport','K2','core'), ('identity_document','K2','core'), ('passport_validity','K2','core'), ('blank_passport_pages','K2','core'),
  ('stay_limit','K3','core'),
  ('required_vaccinations','K4','core'), ('recommended_vaccinations','K4','core'), ('health_measures','K4','core'), ('health_documents','K4','core'),
  ('entry_forms','K5','core'), ('form_costs','K5','core'),
  ('minors','K6','core'), ('parental_consent','K6','core'),
  ('financial_means','Z1','optional'), ('onward_return_ticket','Z2','optional'), ('transit','Z3','optional'), ('customs','Z4','optional');
CREATE TABLE official_v3_throughput_read_private.historical_only_v1(
  historical_topic text PRIMARY KEY REFERENCES jetnity_global_research_private.topics_v1(topic)
);
INSERT INTO official_v3_throughput_read_private.historical_only_v1(historical_topic) VALUES
  ('insurance'), ('fraud_warnings'), ('booking_or_travel_document'), ('dual_nationals'), ('recent_changes'), ('official_actions');

CREATE TABLE official_v3_throughput_read_private.visitor_gate_v1(
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  enabled boolean NOT NULL DEFAULT false CHECK (enabled = false)
);
INSERT INTO official_v3_throughput_read_private.visitor_gate_v1(singleton, enabled) VALUES (true, false);

CREATE TABLE official_v3_throughput_read_private.decision_version_v1(
  version_id uuid PRIMARY KEY,
  identity_key text NOT NULL,
  payload_sha256 text NOT NULL CHECK (payload_sha256 ~ '^[0-9a-f]{64}$'),
  destination_code text NOT NULL,
  passport_origin text NOT NULL,
  document_kind text NOT NULL CHECK (document_kind = 'ordinary_passport'),
  purpose text NOT NULL CHECK (purpose = 'tourism_short_stay'),
  route_code text NOT NULL,
  rule_class text NOT NULL,
  topic_id text NOT NULL CHECK (topic_id ~ '^(K[1-6]|Z[1-4])$'),
  item_key text NOT NULL,
  condition_key text NOT NULL,
  research_decision text NOT NULL CHECK (research_decision IN ('GO','B_BEDINGT','HOLD','N_A')),
  fixture_class text NOT NULL CHECK (fixture_class IN ('synthetic','research_only_metadata')),
  source_id text NOT NULL REFERENCES jetnity_source_registry_private.sources_v1(source_id),
  source_version text NOT NULL,
  original_version text NOT NULL,
  fetched_on date NOT NULL,
  accepted_on date NOT NULL,
  valid_from date NOT NULL,
  valid_until date NOT NULL,
  rule_block_ref text NOT NULL,
  tl_issue_ref text NOT NULL CHECK (tl_issue_ref = '1319'),
  official_url text,
  hold_reason text,
  legal_basis text,
  original_sha256 text,
  original_byte_length integer NOT NULL CHECK (original_byte_length >= 0),
  method_ref text NOT NULL,
  owner_ref text NOT NULL,
  CHECK (fetched_on <= accepted_on AND valid_from <= accepted_on AND accepted_on <= valid_until),
  CHECK (
    (rule_class = 'own_state' AND passport_origin = destination_code)
    OR (rule_class = 'ch_fza_free_movement' AND passport_origin = 'CH' AND passport_origin <> destination_code)
    OR (rule_class = 'eu_free_movement' AND passport_origin IN ('DE','AT') AND passport_origin <> destination_code)
    OR (rule_class = 'third_country' AND passport_origin NOT IN ('CH','DE','AT') AND passport_origin <> destination_code)
  ),
  CHECK (NOT (rule_class = 'own_state' AND research_decision IN ('GO','B_BEDINGT'))),
  CHECK (
    (destination_code = 'FR' AND route_code IN ('FR-MET','FR-OM'))
    OR (destination_code <> 'FR' AND route_code = 'direct')
  ),
  CHECK (NOT (destination_code = 'FR' AND route_code = 'FR-OM' AND research_decision IN ('GO','B_BEDINGT'))),
  CHECK (
    (research_decision IN ('GO','B_BEDINGT') AND fixture_class = 'synthetic' AND original_byte_length > 0
      AND original_sha256 ~ '^[0-9a-f]{64}$' AND hold_reason IS NULL AND legal_basis IS NULL)
    OR (research_decision = 'N_A' AND fixture_class = 'synthetic' AND original_byte_length = 0
      AND original_sha256 IS NULL AND hold_reason IS NULL AND legal_basis IS NOT NULL)
    OR (research_decision = 'HOLD' AND original_byte_length = 0 AND original_sha256 IS NULL
      AND legal_basis IS NULL AND hold_reason IS NOT NULL)
  )
);
CREATE UNIQUE INDEX decision_identity_once ON official_v3_throughput_read_private.decision_version_v1(identity_key);
CREATE TABLE official_v3_throughput_read_private.revocation_v1(
  revocation_id uuid PRIMARY KEY,
  version_id uuid NOT NULL UNIQUE REFERENCES official_v3_throughput_read_private.decision_version_v1(version_id)
);
CREATE TABLE official_v3_throughput_read_private.protection_baseline_v1(
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  ch_at_def_sha256 text NOT NULL,
  ch_de_def_sha256 text NOT NULL,
  bg1_def_sha256 text NOT NULL,
  ma1_def_sha256 text NOT NULL,
  unqualified_violations integer NOT NULL CHECK (unqualified_violations = 0)
);

CREATE FUNCTION official_v3_throughput_read_private.accept_research_decision_v1(payload jsonb)
RETURNS uuid LANGUAGE plpgsql SET search_path = pg_catalog AS $accept$
DECLARE
  keys jsonb; expected jsonb := '["acceptedOn","conditionKey","destinationCode","documentKind","fetchedOn","fixtureClass","holdReason","itemKey","legalBasis","methodRef","officialUrl","originalHex","originalVersion","ownerRef","passportOrigin","purpose","researchDecision","routeCode","ruleBlockRef","ruleClass","sourceId","sourceVersion","tlIssueRef","topicId","validFrom","validUntil"]'::jsonb;
  destination text; passport text; document text; purpose text; route text; rule_class text;
  topic text; item text; condition text; decision text; fixture text; source_id text;
  source_version text; original_version text; rule_block text; tl_ref text; official_url text;
  hold_reason text; legal_basis text; original_hex text; method_ref text; owner_ref text;
  fetched_on date; accepted_on date; valid_from date; valid_until date;
  original_bytes bytea; original_sha text; original_length integer := 0;
  identity text; payload_sha text; existing uuid; existing_sha text;
BEGIN
  IF current_user <> 'postgres' OR session_user <> 'postgres' THEN RAISE EXCEPTION 'THROUGHPUT_ROLE_REFUSED' USING ERRCODE = '42501'; END IF;
  IF (public.official_v3_guard_alarm_status_v1()->>'status') IS DISTINCT FROM 'current' THEN RAISE EXCEPTION 'THROUGHPUT_BG1_REFUSED' USING ERRCODE = 'P0001'; END IF;
  IF official_v3_guard_private.ma1_status_v1() IS DISTINCT FROM 'approved' THEN RAISE EXCEPTION 'THROUGHPUT_MA1_REFUSED' USING ERRCODE = 'P0001'; END IF;
  IF jsonb_typeof(payload) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'THROUGHPUT_SHAPE_REFUSED' USING ERRCODE = 'P0001'; END IF;
  SELECT coalesce(jsonb_agg(key ORDER BY key), '[]'::jsonb) INTO keys FROM jsonb_object_keys(payload) AS key;
  IF keys IS DISTINCT FROM expected THEN RAISE EXCEPTION 'THROUGHPUT_SHAPE_REFUSED' USING ERRCODE = 'P0001'; END IF;
  destination := payload->>'destinationCode'; passport := payload->>'passportOrigin'; document := payload->>'documentKind';
  purpose := payload->>'purpose'; route := payload->>'routeCode'; rule_class := payload->>'ruleClass';
  topic := payload->>'topicId'; item := payload->>'itemKey'; condition := payload->>'conditionKey';
  decision := payload->>'researchDecision'; fixture := payload->>'fixtureClass'; source_id := payload->>'sourceId';
  source_version := payload->>'sourceVersion'; original_version := payload->>'originalVersion';
  rule_block := payload->>'ruleBlockRef'; tl_ref := payload->>'tlIssueRef'; method_ref := payload->>'methodRef'; owner_ref := payload->>'ownerRef';
  official_url := payload->>'officialUrl'; hold_reason := payload->>'holdReason'; legal_basis := payload->>'legalBasis'; original_hex := payload->>'originalHex';
  IF destination !~ '^[A-Z]{2}(-[A-Z]{2})?$' OR passport !~ '^[A-Z]{2}$' OR document IS DISTINCT FROM 'ordinary_passport'
     OR purpose IS DISTINCT FROM 'tourism_short_stay' THEN RAISE EXCEPTION 'THROUGHPUT_SCOPE_REFUSED' USING ERRCODE = 'P0001'; END IF;
  IF route IS NULL OR route NOT IN ('FR-MET','FR-OM','direct') THEN RAISE EXCEPTION 'THROUGHPUT_ROUTE_REFUSED' USING ERRCODE = 'P0001'; END IF;
  IF destination = 'FR' AND route = 'direct' OR destination <> 'FR' AND route <> 'direct' THEN RAISE EXCEPTION 'THROUGHPUT_ROUTE_REFUSED' USING ERRCODE = 'P0001'; END IF;
  IF topic IS NULL OR topic NOT IN ('K1','K2','K3','K4','K5','K6','Z1','Z2','Z3','Z4') THEN RAISE EXCEPTION 'THROUGHPUT_TOPIC_REFUSED' USING ERRCODE = 'P0001'; END IF;
  IF item !~ '^[a-z][a-z0-9_]{1,63}$' OR condition !~ '^[a-z][a-z0-9_]{1,63}$' THEN RAISE EXCEPTION 'THROUGHPUT_ITEM_REFUSED' USING ERRCODE = 'P0001'; END IF;
  IF decision IS NULL OR decision NOT IN ('GO','B_BEDINGT','HOLD','N_A') THEN RAISE EXCEPTION 'THROUGHPUT_DECISION_REFUSED' USING ERRCODE = 'P0001'; END IF;
  IF fixture IS NULL OR fixture NOT IN ('synthetic','research_only_metadata') THEN RAISE EXCEPTION 'THROUGHPUT_FIXTURE_REFUSED' USING ERRCODE = 'P0001'; END IF;
  IF tl_ref IS DISTINCT FROM '1319' THEN RAISE EXCEPTION 'THROUGHPUT_TL_REF_REFUSED' USING ERRCODE = 'P0001'; END IF;
  IF source_id !~ '^(?:[A-Z]{2}|CN-HK|CN-MO):[a-z0-9-]{3,64}$' OR source_id NOT LIKE destination || ':%' THEN RAISE EXCEPTION 'THROUGHPUT_SOURCE_REFUSED' USING ERRCODE = 'P0001'; END IF;
  IF source_version IS NULL OR original_version IS NULL OR rule_block IS NULL OR method_ref IS NULL OR owner_ref IS NULL
     OR length(source_version) NOT BETWEEN 3 AND 80 OR length(original_version) NOT BETWEEN 3 AND 80
     OR length(rule_block) NOT BETWEEN 3 AND 80 OR length(method_ref) NOT BETWEEN 3 AND 80 OR length(owner_ref) NOT BETWEEN 3 AND 80
     OR source_version ~ '[|\n\r]' OR original_version ~ '[|\n\r]' OR rule_block ~ '[|\n\r]'
     OR method_ref ~ '[|\n\r]' OR owner_ref ~ '[|\n\r]' THEN RAISE EXCEPTION 'THROUGHPUT_BINDING_REFUSED' USING ERRCODE = 'P0001'; END IF;
  BEGIN
    fetched_on := (payload->>'fetchedOn')::date; accepted_on := (payload->>'acceptedOn')::date;
    valid_from := (payload->>'validFrom')::date; valid_until := (payload->>'validUntil')::date;
  EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow THEN
    RAISE EXCEPTION 'THROUGHPUT_DATE_REFUSED' USING ERRCODE = 'P0001';
  END;
  IF to_char(fetched_on,'YYYY-MM-DD') IS DISTINCT FROM payload->>'fetchedOn'
     OR to_char(accepted_on,'YYYY-MM-DD') IS DISTINCT FROM payload->>'acceptedOn'
     OR to_char(valid_from,'YYYY-MM-DD') IS DISTINCT FROM payload->>'validFrom'
     OR to_char(valid_until,'YYYY-MM-DD') IS DISTINCT FROM payload->>'validUntil'
     OR fetched_on > accepted_on OR valid_from > accepted_on OR accepted_on > valid_until
  THEN RAISE EXCEPTION 'THROUGHPUT_DATE_REFUSED' USING ERRCODE = 'P0001'; END IF;
  IF official_url IS NOT NULL AND (official_url !~ '^https://[a-z0-9.-]+(/[A-Za-z0-9._~/-]*)?$' OR official_url LIKE '%..%' OR position('@' IN official_url) > 0)
  THEN RAISE EXCEPTION 'THROUGHPUT_URL_REFUSED' USING ERRCODE = 'P0001'; END IF;
  IF decision = 'N_A' AND (legal_basis IS NULL OR length(legal_basis) NOT BETWEEN 8 AND 200) THEN RAISE EXCEPTION 'THROUGHPUT_LEGAL_BASIS_REFUSED' USING ERRCODE = 'P0001'; END IF;
  IF decision <> 'N_A' AND legal_basis IS NOT NULL THEN RAISE EXCEPTION 'THROUGHPUT_LEGAL_BASIS_REFUSED' USING ERRCODE = 'P0001'; END IF;
  IF decision = 'HOLD' AND (hold_reason IS NULL OR length(hold_reason) NOT BETWEEN 8 AND 120) THEN RAISE EXCEPTION 'THROUGHPUT_HOLD_REFUSED' USING ERRCODE = 'P0001'; END IF;
  IF decision <> 'HOLD' AND hold_reason IS NOT NULL THEN RAISE EXCEPTION 'THROUGHPUT_HOLD_REFUSED' USING ERRCODE = 'P0001'; END IF;
  IF decision IN ('GO','B_BEDINGT') THEN
    IF original_hex IS NULL OR original_hex !~ '^[0-9a-f]{2,}$' THEN RAISE EXCEPTION 'THROUGHPUT_ORIGINAL_REFUSED' USING ERRCODE = 'P0001'; END IF;
    original_bytes := decode(original_hex, 'hex');
    original_length := octet_length(original_bytes);
    IF original_length < 1 THEN RAISE EXCEPTION 'THROUGHPUT_ORIGINAL_REFUSED' USING ERRCODE = 'P0001'; END IF;
    original_sha := encode(public.digest(original_bytes, 'sha256'), 'hex');
  ELSIF original_hex IS NOT NULL THEN
    RAISE EXCEPTION 'THROUGHPUT_ORIGINAL_REFUSED' USING ERRCODE = 'P0001';
  END IF;
  IF fixture = 'research_only_metadata' AND decision IS DISTINCT FROM 'HOLD' THEN RAISE EXCEPTION 'THROUGHPUT_FIXTURE_REFUSED' USING ERRCODE = 'P0001'; END IF;
  IF destination = 'FR' AND route = 'FR-OM' AND decision IN ('GO','B_BEDINGT') THEN RAISE EXCEPTION 'THROUGHPUT_ROUTE_REFUSED' USING ERRCODE = 'P0001'; END IF;
  IF passport = destination AND decision IN ('GO','B_BEDINGT') THEN RAISE EXCEPTION 'THROUGHPUT_OWN_STATE_REFUSED' USING ERRCODE = 'P0001'; END IF;
  IF passport = destination AND rule_class IS DISTINCT FROM 'own_state' THEN RAISE EXCEPTION 'THROUGHPUT_RULE_CLASS_REFUSED' USING ERRCODE = 'P0001'; END IF;
  IF passport = 'CH' AND passport <> destination AND rule_class IS DISTINCT FROM 'ch_fza_free_movement' THEN RAISE EXCEPTION 'THROUGHPUT_RULE_CLASS_REFUSED' USING ERRCODE = 'P0001'; END IF;
  IF passport IN ('DE','AT') AND passport <> destination AND rule_class IS DISTINCT FROM 'eu_free_movement' THEN RAISE EXCEPTION 'THROUGHPUT_RULE_CLASS_REFUSED' USING ERRCODE = 'P0001'; END IF;
  IF passport NOT IN ('CH','DE','AT') AND passport <> destination AND rule_class IS DISTINCT FROM 'third_country' THEN RAISE EXCEPTION 'THROUGHPUT_RULE_CLASS_REFUSED' USING ERRCODE = 'P0001'; END IF;
  IF passport IN ('CN-HK','CN-MO') THEN RAISE EXCEPTION 'THROUGHPUT_SCOPE_REFUSED' USING ERRCODE = 'P0001'; END IF;
  IF NOT EXISTS (SELECT 1 FROM jetnity_global_research_private.destinations_v1 WHERE destination_code = destination)
     OR NOT EXISTS (SELECT 1 FROM jetnity_global_research_private.passport_priority_v1 WHERE citizenship_code = passport)
     OR NOT EXISTS (SELECT 1 FROM jetnity_global_research_private.cases_v1
                    WHERE cases_v1.destination_code = destination AND citizenship_code = passport
                      AND accepted_fact_count = 0 AND NOT legal_rule_qualified AND NOT publication_allowed)
     OR NOT EXISTS (SELECT 1 FROM jetnity_source_registry_private.sources_v1 AS source_row
                    WHERE source_row.source_id = (payload->>'sourceId') AND source_row.destination_code = destination
                      AND source_row.research_only AND NOT source_row.legal_rule_qualified AND NOT source_row.publication_allowed)
  THEN RAISE EXCEPTION 'THROUGHPUT_SOURCE_REFUSED' USING ERRCODE = 'P0001'; END IF;
  identity := destination || '|' || passport || '|' || document || '|' || purpose || '|' || route || '|' || rule_class || '|' || topic || '|' || item || '|' || condition;
  payload_sha := encode(public.digest(convert_to(identity || '|' || decision || '|' || fixture || '|' || source_id || '|'
    || source_version || '|' || original_version || '|' || to_char(fetched_on,'YYYY-MM-DD') || '|' || to_char(accepted_on,'YYYY-MM-DD') || '|'
    || to_char(valid_from,'YYYY-MM-DD') || '|' || to_char(valid_until,'YYYY-MM-DD') || '|' || rule_block || '|' || tl_ref || '|'
    || coalesce(official_url, '') || '|' || coalesce(hold_reason, '') || '|' || coalesce(legal_basis, '') || '|'
    || coalesce(original_sha, '') || '|' || original_length::text || '|' || method_ref || '|' || owner_ref, 'UTF8'), 'sha256'), 'hex');
  SELECT version_id, payload_sha256 INTO existing, existing_sha
  FROM official_v3_throughput_read_private.decision_version_v1 WHERE identity_key = identity;
  IF existing IS NOT NULL THEN
    IF existing_sha = payload_sha THEN RETURN existing; END IF;
    RAISE EXCEPTION 'THROUGHPUT_VERSION_CONFLICT' USING ERRCODE = 'P0001';
  END IF;
  existing := gen_random_uuid();
  INSERT INTO official_v3_throughput_read_private.decision_version_v1(
    version_id, identity_key, payload_sha256, destination_code, passport_origin, document_kind, purpose, route_code, rule_class,
    topic_id, item_key, condition_key, research_decision, fixture_class, source_id, source_version, original_version,
    fetched_on, accepted_on, valid_from, valid_until, rule_block_ref, tl_issue_ref, official_url, hold_reason, legal_basis,
    original_sha256, original_byte_length, method_ref, owner_ref)
  VALUES (
    existing, identity, payload_sha, destination, passport, document, purpose, route, rule_class, topic, item, condition,
    decision, fixture, source_id, source_version, original_version, fetched_on, accepted_on, valid_from, valid_until,
    rule_block, tl_ref, official_url, hold_reason, legal_basis, original_sha, original_length, method_ref, owner_ref);
  RETURN existing;
END $accept$;

CREATE FUNCTION official_v3_throughput_read_private.accept_batch_v1(payload jsonb)
RETURNS uuid[] LANGUAGE plpgsql SET search_path = pg_catalog AS $batch$
DECLARE item jsonb; ids uuid[] := ARRAY[]::uuid[];
BEGIN
  IF current_user <> 'postgres' OR session_user <> 'postgres' THEN RAISE EXCEPTION 'THROUGHPUT_ROLE_REFUSED' USING ERRCODE = '42501'; END IF;
  IF jsonb_typeof(payload) IS DISTINCT FROM 'array' OR jsonb_array_length(payload) NOT BETWEEN 1 AND 10 THEN
    RAISE EXCEPTION 'THROUGHPUT_BATCH_REFUSED' USING ERRCODE = 'P0001';
  END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(payload) LOOP
    ids := ids || official_v3_throughput_read_private.accept_research_decision_v1(item);
  END LOOP;
  RETURN ids;
END $batch$;

CREATE FUNCTION official_v3_throughput_read_private.revoke_decision_v1(p_version uuid)
RETURNS uuid LANGUAGE plpgsql SET search_path = pg_catalog AS $revoke$
DECLARE existing uuid; created uuid;
BEGIN
  IF current_user <> 'postgres' OR session_user <> 'postgres' THEN RAISE EXCEPTION 'THROUGHPUT_ROLE_REFUSED' USING ERRCODE = '42501'; END IF;
  IF (public.official_v3_guard_alarm_status_v1()->>'status') IS DISTINCT FROM 'current'
     OR official_v3_guard_private.ma1_status_v1() IS DISTINCT FROM 'approved'
  THEN RAISE EXCEPTION 'THROUGHPUT_GUARD_REFUSED' USING ERRCODE = 'P0001'; END IF;
  IF NOT EXISTS (SELECT 1 FROM official_v3_throughput_read_private.decision_version_v1 WHERE version_id = p_version) THEN
    RAISE EXCEPTION 'THROUGHPUT_REVOKE_UNKNOWN' USING ERRCODE = 'P0001';
  END IF;
  SELECT revocation_id INTO existing FROM official_v3_throughput_read_private.revocation_v1 WHERE version_id = p_version;
  IF existing IS NOT NULL THEN RETURN existing; END IF;
  created := gen_random_uuid();
  INSERT INTO official_v3_throughput_read_private.revocation_v1(revocation_id, version_id) VALUES (created, p_version);
  RETURN created;
END $revoke$;

CREATE FUNCTION official_v3_throughput_read_private.read_binding_v1(
  p_destination text, p_passport text, p_document text, p_purpose text, p_route text, p_rule text,
  p_topic text, p_item text, p_condition text, p_method text, p_owner text, p_as_of date)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path = pg_catalog AS $read$
DECLARE row official_v3_throughput_read_private.decision_version_v1%ROWTYPE; identity text; reason text := 'absent'; complete boolean := false;
BEGIN
  IF current_user <> 'postgres' OR session_user <> 'postgres' THEN RAISE EXCEPTION 'THROUGHPUT_ROLE_REFUSED' USING ERRCODE = '42501'; END IF;
  IF p_destination IS NULL OR p_passport IS NULL OR p_document IS NULL OR p_purpose IS NULL OR p_route IS NULL
     OR p_rule IS NULL OR p_topic IS NULL OR p_item IS NULL OR p_condition IS NULL OR p_method IS NULL OR p_owner IS NULL OR p_as_of IS NULL
  THEN reason := 'shape';
  ELSE
    identity := p_destination || '|' || p_passport || '|' || p_document || '|' || p_purpose || '|' || p_route || '|' || p_rule || '|' || p_topic || '|' || p_item || '|' || p_condition;
    SELECT * INTO row FROM official_v3_throughput_read_private.decision_version_v1 WHERE identity_key = identity;
    IF NOT FOUND THEN reason := 'absent';
    ELSIF EXISTS (SELECT 1 FROM official_v3_throughput_read_private.revocation_v1 WHERE version_id = row.version_id) THEN reason := 'revoked';
    ELSIF row.research_decision = 'HOLD' THEN reason := 'hold';
    ELSIF p_as_of < row.valid_from OR p_as_of > row.valid_until THEN reason := 'expired';
    ELSIF (public.official_v3_guard_alarm_status_v1()->>'status') IS DISTINCT FROM 'current' THEN reason := 'bg1';
    ELSIF official_v3_guard_private.ma1_status_v1() IS DISTINCT FROM 'approved' THEN reason := 'ma1';
    ELSIF row.method_ref IS DISTINCT FROM p_method OR row.owner_ref IS DISTINCT FROM p_owner THEN reason := 'method_or_owner';
    ELSIF row.research_decision IN ('GO','B_BEDINGT') AND (row.original_byte_length < 1 OR row.original_sha256 IS NULL) THEN reason := 'original_bytes';
    ELSIF row.research_decision = 'N_A' AND row.legal_basis IS NULL THEN reason := 'legal_basis';
    ELSE reason := 'bound_research_decision'; complete := true; END IF;
  END IF;
  RETURN jsonb_build_object(
    'bindingComplete', complete, 'qualifiedFact', false, 'publicationAllowed', false, 'visitorEnabled', false,
    'answer', 'derzeit nicht verfügbar', 'researchStatusUsed', false, 'reason', reason);
END $read$;

CREATE FUNCTION official_v3_throughput_read_private.read_visitor_v1()
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path = pg_catalog AS $visitor$
BEGIN
  IF current_user <> 'postgres' OR session_user <> 'postgres' THEN RAISE EXCEPTION 'THROUGHPUT_ROLE_REFUSED' USING ERRCODE = '42501'; END IF;
  IF (SELECT enabled FROM official_v3_throughput_read_private.visitor_gate_v1) THEN
    RAISE EXCEPTION 'THROUGHPUT_VISITOR_GATE_BROKEN' USING ERRCODE = 'P0001';
  END IF;
  RETURN jsonb_build_object(
    'schema','jetnity.official-truth.throughput-read-contract.a1',
    'visitorEnabled', false, 'publicationAllowed', false, 'qualifiedFact', false,
    'answer','derzeit nicht verfügbar', 'researchStatusUsed', false);
END $visitor$;

CREATE FUNCTION official_v3_throughput_read_private.profile_counts_v1(
  p_destination text, p_passport text, p_document text, p_purpose text, p_route text, p_rule text,
  p_method text, p_owner text, p_as_of date)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path = pg_catalog AS $profile$
DECLARE partial integer := 0; optional_bound integer := 0; slot text; slot_ok boolean; any_row boolean;
BEGIN
  IF current_user <> 'postgres' OR session_user <> 'postgres' THEN RAISE EXCEPTION 'THROUGHPUT_ROLE_REFUSED' USING ERRCODE = '42501'; END IF;
  FOREACH slot IN ARRAY ARRAY['K1','K2','K3','K4','K5','K6','Z1','Z2','Z3','Z4'] LOOP
    SELECT count(*) > 0,
           bool_and((official_v3_throughput_read_private.read_binding_v1(
             destination_code, passport_origin, document_kind, purpose, route_code, rule_class,
             topic_id, item_key, condition_key, p_method, p_owner, p_as_of)->>'bindingComplete')::boolean)
      INTO any_row, slot_ok
    FROM official_v3_throughput_read_private.decision_version_v1
    WHERE destination_code = p_destination AND passport_origin = p_passport AND document_kind = p_document
      AND purpose = p_purpose AND route_code = p_route AND rule_class = p_rule AND topic_id = slot;
    IF any_row AND slot_ok AND slot LIKE 'K%' THEN partial := partial + 1; END IF;
    IF any_row AND slot_ok AND slot LIKE 'Z%' THEN optional_bound := optional_bound + 1; END IF;
  END LOOP;
  RETURN jsonb_build_object(
    'partialCore', partial, 'fullProfile', CASE WHEN partial = 6 THEN 1 ELSE 0 END,
    'optionalBound', optional_bound, 'qualifiedFacts', 0, 'visitorEnabled', false);
END $profile$;

CREATE FUNCTION official_v3_throughput_read_private.assert_predecessors_unchanged_v1()
RETURNS void LANGUAGE plpgsql SET search_path = pg_catalog AS $assert$
DECLARE base official_v3_throughput_read_private.protection_baseline_v1%ROWTYPE; violations integer;
BEGIN
  IF current_user <> 'postgres' OR session_user <> 'postgres' THEN RAISE EXCEPTION 'THROUGHPUT_ROLE_REFUSED' USING ERRCODE = '42501'; END IF;
  SELECT * INTO base FROM official_v3_throughput_read_private.protection_baseline_v1 WHERE singleton;
  SELECT count(*) INTO violations FROM jetnity_global_research_private.cases_v1
   WHERE accepted_fact_count <> 0 OR legal_rule_qualified OR publication_allowed OR customer_status <> 'derzeit nicht verfügbar';
  IF base.ch_at_def_sha256 IS DISTINCT FROM encode(public.digest(convert_to(pg_get_functiondef('official_v3_guard_private.ch_at_marker_v1()'::regprocedure), 'UTF8'), 'sha256'), 'hex')
     OR base.ch_de_def_sha256 IS DISTINCT FROM encode(public.digest(convert_to(pg_get_functiondef('official_v3_guard_private.ch_de_marker_v1()'::regprocedure), 'UTF8'), 'sha256'), 'hex')
     OR base.bg1_def_sha256 IS DISTINCT FROM encode(public.digest(convert_to(pg_get_functiondef('public.official_v3_guard_alarm_status_v1()'::regprocedure), 'UTF8'), 'sha256'), 'hex')
     OR base.ma1_def_sha256 IS DISTINCT FROM encode(public.digest(convert_to(pg_get_functiondef('official_v3_guard_private.ma1_status_v1()'::regprocedure), 'UTF8'), 'sha256'), 'hex')
     OR violations IS DISTINCT FROM 0 OR base.unqualified_violations IS DISTINCT FROM 0
     OR (SELECT count(*) FROM jetnity_global_research_private.topics_v1) <> 26
     OR (SELECT count(*) FROM official_v3_throughput_read_private.launch_topic_v1) <> 20
     OR (SELECT count(*) FROM official_v3_throughput_read_private.historical_only_v1) <> 6
     OR EXISTS (SELECT 1 FROM jetnity_release_review_private.passport_topic_status_v1 WHERE rule_verified OR customer_answer <> 'derzeit nicht verfügbar')
  THEN RAISE EXCEPTION 'THROUGHPUT_PREDECESSOR_CHANGED' USING ERRCODE = 'P0001'; END IF;
END $assert$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA official_v3_throughput_read_private FROM PUBLIC, anon, authenticated, service_role, ot_throughput_visitor;
REVOKE ALL ON ALL TABLES IN SCHEMA official_v3_throughput_read_private FROM PUBLIC, anon, authenticated, service_role, ot_throughput_visitor;
ALTER TABLE official_v3_throughput_read_private.decision_version_v1 ENABLE ROW LEVEL SECURITY;
ALTER TABLE official_v3_throughput_read_private.decision_version_v1 FORCE ROW LEVEL SECURITY;
ALTER TABLE official_v3_throughput_read_private.revocation_v1 ENABLE ROW LEVEL SECURITY;
ALTER TABLE official_v3_throughput_read_private.revocation_v1 FORCE ROW LEVEL SECURITY;
ALTER TABLE official_v3_throughput_read_private.visitor_gate_v1 ENABLE ROW LEVEL SECURITY;
ALTER TABLE official_v3_throughput_read_private.visitor_gate_v1 FORCE ROW LEVEL SECURITY;
CREATE POLICY postgres_only ON official_v3_throughput_read_private.decision_version_v1 TO postgres USING (true) WITH CHECK (true);
CREATE POLICY postgres_only ON official_v3_throughput_read_private.revocation_v1 TO postgres USING (true) WITH CHECK (true);
CREATE POLICY postgres_only ON official_v3_throughput_read_private.visitor_gate_v1 TO postgres USING (true) WITH CHECK (true);
CREATE TRIGGER decision_immutable BEFORE UPDATE OR DELETE ON official_v3_throughput_read_private.decision_version_v1
  FOR EACH ROW EXECUTE FUNCTION official_v3_throughput_read_private.deny_mutation_v1();
CREATE TRIGGER decision_no_truncate BEFORE TRUNCATE ON official_v3_throughput_read_private.decision_version_v1
  FOR EACH STATEMENT EXECUTE FUNCTION official_v3_throughput_read_private.deny_mutation_v1();
CREATE TRIGGER revocation_immutable BEFORE UPDATE OR DELETE ON official_v3_throughput_read_private.revocation_v1
  FOR EACH ROW EXECUTE FUNCTION official_v3_throughput_read_private.deny_mutation_v1();

INSERT INTO official_v3_throughput_read_private.protection_baseline_v1(
  ch_at_def_sha256, ch_de_def_sha256, bg1_def_sha256, ma1_def_sha256, unqualified_violations)
SELECT
  encode(public.digest(convert_to(pg_get_functiondef('official_v3_guard_private.ch_at_marker_v1()'::regprocedure), 'UTF8'), 'sha256'), 'hex'),
  encode(public.digest(convert_to(pg_get_functiondef('official_v3_guard_private.ch_de_marker_v1()'::regprocedure), 'UTF8'), 'sha256'), 'hex'),
  encode(public.digest(convert_to(pg_get_functiondef('public.official_v3_guard_alarm_status_v1()'::regprocedure), 'UTF8'), 'sha256'), 'hex'),
  encode(public.digest(convert_to(pg_get_functiondef('official_v3_guard_private.ma1_status_v1()'::regprocedure), 'UTF8'), 'sha256'), 'hex'),
  0;

DO $post$
BEGIN
  IF (SELECT count(*) FROM official_v3_throughput_read_private.launch_topic_v1) <> 20
     OR (SELECT count(*) FROM official_v3_throughput_read_private.historical_only_v1) <> 6
     OR (SELECT count(DISTINCT historical_topic) FROM (
           SELECT historical_topic FROM official_v3_throughput_read_private.launch_topic_v1
           UNION ALL SELECT historical_topic FROM official_v3_throughput_read_private.historical_only_v1) mapped) <> 26
     OR EXISTS (SELECT 1 FROM jetnity_global_research_private.topics_v1 t
                WHERE NOT EXISTS (
                  SELECT 1 FROM official_v3_throughput_read_private.launch_topic_v1 l WHERE l.historical_topic = t.topic
                  UNION ALL SELECT 1 FROM official_v3_throughput_read_private.historical_only_v1 h WHERE h.historical_topic = t.topic))
     OR (SELECT enabled FROM official_v3_throughput_read_private.visitor_gate_v1) IS DISTINCT FROM false
     OR EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                WHERE n.nspname = 'official_v3_throughput_read_private' AND p.prosecdef)
     OR has_schema_privilege('anon','official_v3_throughput_read_private','USAGE')
     OR has_schema_privilege('authenticated','official_v3_throughput_read_private','USAGE')
     OR has_schema_privilege('service_role','official_v3_throughput_read_private','USAGE')
     OR has_schema_privilege('ot_throughput_visitor','official_v3_throughput_read_private','USAGE')
  THEN RAISE EXCEPTION 'THROUGHPUT_POSTCHECK_REFUSED' USING ERRCODE = 'P0001'; END IF;
  PERFORM official_v3_throughput_read_private.assert_predecessors_unchanged_v1();
END $post$;
COMMIT;
