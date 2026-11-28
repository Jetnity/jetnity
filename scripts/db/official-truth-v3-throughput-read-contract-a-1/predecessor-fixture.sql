-- LOCAL TEST FIXTURE ONLY. Not a hosted installer and not a replacement of
-- scripts/db/official-truth-global-research-dev-1/install.sql,
-- scripts/db/official-truth-universal-registry-dev-1/install.sql or
-- release-matrix-v1.sql. Those remain the research definitions.
-- This fixture freezes the same unqualified invariants on a small pilot subset
-- so the unapplied throughput candidate can be proven without a hosted database.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN;
CREATE ROLE ot_throughput_visitor NOLOGIN;

CREATE SCHEMA jetnity_global_research_private;
REVOKE ALL ON SCHEMA jetnity_global_research_private FROM PUBLIC, anon, authenticated, service_role;
CREATE FUNCTION jetnity_global_research_private.deny_mutation_v1()
RETURNS trigger LANGUAGE plpgsql AS $deny$
BEGIN
  RAISE EXCEPTION 'GLOBAL_RESEARCH_ONLY_IMMUTABLE' USING ERRCODE = 'P7981';
END $deny$;

CREATE TABLE jetnity_global_research_private.destinations_v1(
  destination_code text PRIMARY KEY CHECK (destination_code ~ '^[A-Z]{2}(-[A-Z]{2})?$'),
  research_state text NOT NULL DEFAULT 'RESEARCH_ONLY' CHECK (research_state = 'RESEARCH_ONLY'),
  government_source_qualified boolean NOT NULL DEFAULT false CHECK (NOT government_source_qualified),
  auto_publish_allowed boolean NOT NULL DEFAULT false CHECK (NOT auto_publish_allowed)
);
INSERT INTO jetnity_global_research_private.destinations_v1(destination_code)
SELECT code FROM unnest(ARRAY['AT','CH','CN','CN-HK','CN-MO','DE','FR','GF','US']) AS code;

CREATE TABLE jetnity_global_research_private.passport_priority_v1(
  priority_rank integer PRIMARY KEY CHECK (priority_rank BETWEEN 1 AND 50),
  citizenship_code text NOT NULL UNIQUE CHECK (citizenship_code ~ '^[A-Z]{2}$'),
  research_only boolean NOT NULL DEFAULT true CHECK (research_only)
);
INSERT INTO jetnity_global_research_private.passport_priority_v1(priority_rank, citizenship_code)
SELECT ordinal::integer, code
FROM unnest(ARRAY['CH','DE','AT','FR','US','CN']) WITH ORDINALITY AS passport(code, ordinal);

CREATE TABLE jetnity_global_research_private.topics_v1(
  topic text PRIMARY KEY CHECK (topic ~ '^[a-z_]{3,64}$'),
  research_only boolean NOT NULL DEFAULT true CHECK (research_only),
  positive_rule_allowed boolean NOT NULL DEFAULT false CHECK (NOT positive_rule_allowed)
);
INSERT INTO jetnity_global_research_private.topics_v1(topic)
SELECT topic FROM unnest(ARRAY[
  'visa','electronic_travel_authorization','stay_limit','passport','identity_document',
  'passport_validity','blank_passport_pages','required_vaccinations','recommended_vaccinations',
  'health_measures','health_documents','insurance','entry_forms','form_costs','fraud_warnings',
  'entry_fees','onward_return_ticket','financial_means','booking_or_travel_document','transit',
  'minors','parental_consent','customs','dual_nationals','recent_changes','official_actions'
]) AS topic;

CREATE TABLE jetnity_global_research_private.cases_v1(
  destination_code text NOT NULL REFERENCES jetnity_global_research_private.destinations_v1(destination_code),
  citizenship_code text NOT NULL REFERENCES jetnity_global_research_private.passport_priority_v1(citizenship_code),
  document_scope text NOT NULL DEFAULT 'ordinary_national_passport' CHECK (document_scope = 'ordinary_national_passport'),
  source_snapshot_class text NOT NULL DEFAULT 'RESEARCH_ONLY_UNVERIFIED_CONTENT'
    CHECK (source_snapshot_class = 'RESEARCH_ONLY_UNVERIFIED_CONTENT'),
  customer_status text NOT NULL DEFAULT 'derzeit nicht verfügbar' CHECK (customer_status = 'derzeit nicht verfügbar'),
  legal_rule_qualified boolean NOT NULL DEFAULT false CHECK (NOT legal_rule_qualified),
  accepted_fact_count integer NOT NULL DEFAULT 0 CHECK (accepted_fact_count = 0),
  publication_allowed boolean NOT NULL DEFAULT false CHECK (NOT publication_allowed),
  PRIMARY KEY (destination_code, citizenship_code)
);
INSERT INTO jetnity_global_research_private.cases_v1(destination_code, citizenship_code)
SELECT destination_code, citizenship_code
FROM jetnity_global_research_private.destinations_v1
CROSS JOIN jetnity_global_research_private.passport_priority_v1;

CREATE SCHEMA jetnity_source_registry_private;
REVOKE ALL ON SCHEMA jetnity_source_registry_private FROM PUBLIC, anon, authenticated, service_role;
CREATE TABLE jetnity_source_registry_private.sources_v1(
  source_id text PRIMARY KEY CHECK (source_id ~ '^(?:[A-Z]{2}|CN-HK|CN-MO):[a-z0-9-]{3,64}$'),
  destination_code text NOT NULL REFERENCES jetnity_global_research_private.destinations_v1(destination_code),
  official_url text NOT NULL CHECK (official_url ~ '^https://[a-z0-9.-]+(/[A-Za-z0-9._~/-]*)?$'),
  research_only boolean NOT NULL DEFAULT true CHECK (research_only),
  legal_rule_qualified boolean NOT NULL DEFAULT false CHECK (NOT legal_rule_qualified),
  publication_allowed boolean NOT NULL DEFAULT false CHECK (NOT publication_allowed),
  CHECK (source_id LIKE destination_code || ':%')
);
INSERT INTO jetnity_source_registry_private.sources_v1(source_id, destination_code, official_url) VALUES
  ('FR:service-public-entry','FR','https://www.service-public.gouv.fr/particuliers/vosdroits/F13512'),
  ('FR:synthetic-source','FR','https://example.com/synthetic-not-an-official-rule'),
  ('DE:research-only','DE','https://example.com/research-only-stand-in'),
  ('AT:research-only','AT','https://example.com/research-only-stand-in'),
  ('CH:research-only','CH','https://example.com/research-only-stand-in'),
  ('CN-HK:research-only','CN-HK','https://example.com/research-only-stand-in');
CREATE TABLE jetnity_source_registry_private.passport_scope_v1(
  source_id text NOT NULL REFERENCES jetnity_source_registry_private.sources_v1(source_id),
  citizenship_code text NOT NULL REFERENCES jetnity_global_research_private.passport_priority_v1(citizenship_code),
  passport_rule_qualified boolean NOT NULL DEFAULT false CHECK (NOT passport_rule_qualified),
  PRIMARY KEY (source_id, citizenship_code)
);
INSERT INTO jetnity_source_registry_private.passport_scope_v1(source_id, citizenship_code)
SELECT source_id, citizenship_code
FROM jetnity_source_registry_private.sources_v1
CROSS JOIN jetnity_global_research_private.passport_priority_v1;
CREATE TABLE jetnity_source_registry_private.topic_scope_v1(
  source_id text NOT NULL REFERENCES jetnity_source_registry_private.sources_v1(source_id),
  topic text NOT NULL REFERENCES jetnity_global_research_private.topics_v1(topic),
  topic_fact_approved boolean NOT NULL DEFAULT false CHECK (NOT topic_fact_approved),
  PRIMARY KEY (source_id, topic)
);
INSERT INTO jetnity_source_registry_private.topic_scope_v1(source_id, topic)
SELECT source_id, topic
FROM jetnity_source_registry_private.sources_v1
CROSS JOIN jetnity_global_research_private.topics_v1;

CREATE SCHEMA jetnity_release_review_private;
REVOKE ALL ON SCHEMA jetnity_release_review_private FROM PUBLIC, anon, authenticated, service_role;
CREATE VIEW jetnity_release_review_private.passport_topic_status_v1 AS
SELECT c.destination_code, c.citizenship_code, t.topic,
  false AS rule_verified, false AS rule_publishable, 0 AS accepted_facts,
  'derzeit nicht verfügbar'::text AS customer_answer
FROM jetnity_global_research_private.cases_v1 c
CROSS JOIN jetnity_global_research_private.topics_v1 t
WHERE NOT c.publication_allowed AND NOT c.legal_rule_qualified AND c.accepted_fact_count = 0
  AND c.customer_status = 'derzeit nicht verfügbar' AND t.research_only AND NOT t.positive_rule_allowed;

CREATE SCHEMA official_v3_guard_private;
REVOKE ALL ON SCHEMA official_v3_guard_private FROM PUBLIC, anon, authenticated, service_role;
CREATE FUNCTION official_v3_guard_private.ch_at_marker_v1()
RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT 'CH_AT_PROTECTED_UNCHANGED'::text $$;
CREATE FUNCTION official_v3_guard_private.ch_de_marker_v1()
RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT 'CH_DE_PROTECTED_UNCHANGED'::text $$;
CREATE FUNCTION public.official_v3_guard_alarm_status_v1()
RETURNS jsonb LANGUAGE sql STABLE AS $$
  SELECT jsonb_build_object('status', current_setting('jetnity.bg1_status', true))
$$;
CREATE FUNCTION official_v3_guard_private.ma1_status_v1()
RETURNS text LANGUAGE sql STABLE AS $$
  SELECT current_setting('jetnity.ma1_status', true)
$$;

DO $freeze$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['destinations_v1','passport_priority_v1','topics_v1','cases_v1'] LOOP
    EXECUTE format('ALTER TABLE jetnity_global_research_private.%I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE jetnity_global_research_private.%I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format('CREATE POLICY postgres_only ON jetnity_global_research_private.%I TO postgres USING (true) WITH CHECK (true)', tbl);
    EXECUTE format('CREATE TRIGGER immutable_rows BEFORE INSERT OR UPDATE OR DELETE ON jetnity_global_research_private.%I FOR EACH ROW EXECUTE FUNCTION jetnity_global_research_private.deny_mutation_v1()', tbl);
    EXECUTE format('CREATE TRIGGER immutable_truncate BEFORE TRUNCATE ON jetnity_global_research_private.%I FOR EACH STATEMENT EXECUTE FUNCTION jetnity_global_research_private.deny_mutation_v1()', tbl);
  END LOOP;
END $freeze$;

REVOKE ALL ON ALL TABLES IN SCHEMA jetnity_global_research_private FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON ALL TABLES IN SCHEMA jetnity_source_registry_private FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON ALL TABLES IN SCHEMA jetnity_release_review_private FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA jetnity_global_research_private FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA official_v3_guard_private FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.official_v3_guard_alarm_status_v1() FROM PUBLIC, anon, authenticated, service_role;
COMMIT;
