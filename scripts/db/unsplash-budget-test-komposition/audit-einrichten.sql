-- Nur die synthetische Testkomposition. Kein Production-Installer.
-- Legt die Tabellen an, die der echte audit_v1 und seine Checker lesen.
-- Die Funktionskoerper kommen unveraendert aus den BG1-Quelldateien.
-- Kein COMMIT. Keine Zeile unter scripts/db/unsplash-budget-production-1/.

ALTER TABLE official_v3_guard_private.state_v1
  ADD COLUMN installed_at timestamptz,
  ADD COLUMN incident_at timestamptz;

DROP TABLE official_v3_guard_private.runs_v1;
CREATE TABLE official_v3_guard_private.runs_v1 (
  due_at timestamptz PRIMARY KEY,
  started_at timestamptz NOT NULL,
  proof_started_at timestamptz NOT NULL,
  finished_at timestamptz NOT NULL,
  outcome text NOT NULL CHECK (outcome IN ('complete','refused','expired','clock','gap')),
  generation bigint NOT NULL CHECK (generation >= 0),
  incident_generation bigint NOT NULL CHECK (incident_generation >= 0)
);

CREATE TABLE official_v3_guard_private.incidents_v1 (
  generation bigint PRIMARY KEY CHECK (generation > 0),
  due_at timestamptz NOT NULL,
  reason text NOT NULL CHECK (reason IN ('refused','expired','clock','gap')),
  baseline_generation bigint NOT NULL CHECK (baseline_generation >= 0),
  detected_at timestamptz NOT NULL,
  UNIQUE (due_at, reason, baseline_generation)
);

CREATE TABLE official_v3_guard_private.owner_operations_v1 (
  operation_id text PRIMARY KEY CHECK (operation_id ~ '^op3_[a-f0-9]{32}$'),
  action text NOT NULL CHECK (action IN ('retire_unknown','resume')),
  expected_digest text NOT NULL CHECK (expected_digest ~ '^[a-f0-9]{64}$'),
  actor_id uuid NOT NULL,
  recorded_at timestamptz NOT NULL,
  receipt jsonb NOT NULL CHECK (octet_length(receipt::text) <= 8192)
);

CREATE TABLE official_v3_guard_private.retired_attempts_v1 (
  attempt_key text PRIMARY KEY CHECK (attempt_key ~ '^execution-attempt:v3:[a-f0-9]{64}$'),
  job_key text NOT NULL UNIQUE,
  claim_operation_id text NOT NULL UNIQUE,
  intake_operation_id text NOT NULL UNIQUE,
  owner_operation_id text NOT NULL UNIQUE REFERENCES official_v3_guard_private.owner_operations_v1(operation_id),
  before_state jsonb NOT NULL CHECK (octet_length(before_state::text) <= 131072),
  retired_at timestamptz NOT NULL
);

CREATE TABLE official_v3_guard_private.certificates_v1 (
  component text PRIMARY KEY CHECK (component IN ('hma','s1','jobs')),
  generation bigint NOT NULL CHECK (generation > 0),
  digest text NOT NULL CHECK (digest ~ '^[a-f0-9]{64}$')
);

CREATE TABLE official_v3_guard_private.certificate_history_v1 (
  component text NOT NULL CHECK (component IN ('hma','s1','jobs')),
  generation bigint NOT NULL CHECK (generation > 0),
  before_digest text,
  after_digest text NOT NULL CHECK (after_digest ~ '^[a-f0-9]{64}$'),
  predecessor_hash text,
  recorded_at timestamptz NOT NULL,
  entry_hash text NOT NULL UNIQUE CHECK (entry_hash ~ '^[a-f0-9]{64}$'),
  PRIMARY KEY (component, generation),
  CHECK ((generation = 1 AND before_digest IS NULL AND predecessor_hash IS NULL)
    OR (generation > 1 AND before_digest ~ '^[a-f0-9]{64}$' AND predecessor_hash ~ '^[a-f0-9]{64}$'))
);

CREATE TABLE official_v3_method_private.revisions_v1 (
  method_id text,
  revision integer
);
CREATE TABLE official_v3_method_private.operations_v1 (
  operation_id text,
  method_id text
);
DELETE FROM official_v3_method_private.heads_v1;

CREATE SCHEMA IF NOT EXISTS official_v3_intake_private;
CREATE TABLE official_v3_intake_private.operations_v1 (operation_id text);
CREATE TABLE official_v3_intake_private.reservations_v1 (operation_id text, generation integer);
CREATE TABLE official_v3_intake_private.completions_v1 (operation_id text);

CREATE TABLE official_v3_jobs_private.subjects_v1 (job_key text);
CREATE TABLE official_v3_jobs_private.queue_operations_v1 (
  operation_id text,
  job_key text,
  authority jsonb,
  recorded_at timestamptz
);
CREATE TABLE official_v3_jobs_private.execution_starts_v1 (
  attempt_key text,
  authority jsonb,
  reserved_at timestamptz
);
CREATE TABLE official_v3_jobs_private.execution_results_v1 (
  attempt_key text,
  result jsonb,
  "references" jsonb
);
CREATE TABLE official_v3_jobs_private.execution_dispositions_v1 (attempt_key text);
CREATE TABLE official_v3_jobs_private.slots_v1 (slot_id text);
CREATE TABLE official_v3_jobs_private.catalog_binding_v1 (object_identity text);

CREATE SCHEMA IF NOT EXISTS official_v3_result_private;
CREATE TABLE official_v3_result_private.binding_v1 (
  singleton boolean PRIMARY KEY CHECK (singleton),
  binding jsonb NOT NULL,
  binding_hash text NOT NULL UNIQUE,
  creator_oid oid NOT NULL,
  catalog jsonb NOT NULL,
  state_certificate text
);
CREATE TABLE official_v3_result_private.originals_v1 (
  version_id text PRIMARY KEY,
  evidence jsonb NOT NULL,
  body_text text NOT NULL,
  raw_digest text NOT NULL,
  CHECK (octet_length(body_text) BETWEEN 1 AND 131072 AND raw_digest ~ '^[a-f0-9]{64}$')
);
CREATE TABLE official_v3_result_private.extractions_v1 (
  version_id text PRIMARY KEY REFERENCES official_v3_result_private.originals_v1(version_id),
  record jsonb NOT NULL
);
CREATE TABLE official_v3_result_private.qualifications_v1 (
  reference text PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('verification','observation')),
  record jsonb NOT NULL,
  digest text NOT NULL,
  decision_ref text,
  decision_content_key text,
  valid_until timestamptz NOT NULL,
  original_ids jsonb NOT NULL,
  UNIQUE (kind, decision_content_key),
  CHECK (isfinite(valid_until) AND digest ~ '^[a-f0-9]{64}$' AND jsonb_typeof(original_ids) = 'array')
);
CREATE TABLE official_v3_result_private.decisions_v1 (
  reference text PRIMARY KEY,
  predecessor_ref text REFERENCES official_v3_result_private.decisions_v1(reference),
  record jsonb NOT NULL,
  archive_ref text,
  verification_ref text NOT NULL REFERENCES official_v3_result_private.qualifications_v1(reference)
);
CREATE TABLE official_v3_result_private.archive_pages_v1 (
  reference text PRIMARY KEY,
  predecessor_ref text REFERENCES official_v3_result_private.archive_pages_v1(reference),
  revision integer NOT NULL UNIQUE CHECK (revision > 0),
  record jsonb NOT NULL
);
CREATE TABLE official_v3_result_private.versions_v1 (
  reference text PRIMARY KEY,
  revision integer NOT NULL UNIQUE CHECK (revision > 0),
  predecessor_ref text REFERENCES official_v3_result_private.versions_v1(reference),
  decision_ref text NOT NULL REFERENCES official_v3_result_private.decisions_v1(reference),
  verification_ref text NOT NULL REFERENCES official_v3_result_private.qualifications_v1(reference),
  prepared jsonb NOT NULL,
  committed_at timestamptz NOT NULL CHECK (isfinite(committed_at))
);
CREATE TABLE official_v3_result_private.projections_v1 (
  reference text PRIMARY KEY,
  version_ref text NOT NULL REFERENCES official_v3_result_private.versions_v1(reference),
  verification_ref text NOT NULL REFERENCES official_v3_result_private.qualifications_v1(reference),
  record jsonb NOT NULL,
  suppression_epoch bigint NOT NULL CHECK (suppression_epoch >= 0),
  published_at timestamptz NOT NULL CHECK (isfinite(published_at))
);
CREATE TABLE official_v3_result_private.heads_v1 (
  singleton boolean PRIMARY KEY CHECK (singleton),
  context_key text NOT NULL UNIQUE,
  version_ref text REFERENCES official_v3_result_private.versions_v1(reference),
  decision_ref text REFERENCES official_v3_result_private.decisions_v1(reference),
  sticky_decision_ref text REFERENCES official_v3_result_private.decisions_v1(reference),
  projection_ref text REFERENCES official_v3_result_private.projections_v1(reference),
  suppression jsonb NOT NULL,
  suppression_epoch bigint NOT NULL CHECK (suppression_epoch >= 0),
  generation bigint NOT NULL CHECK (generation >= 0),
  coverage boolean NOT NULL
);
CREATE TABLE official_v3_result_private.operations_v1 (
  operation_kind text NOT NULL CHECK (operation_kind IN ('version','publication','escalation','suppression','monitor_claim','monitor_finish')),
  operation_id text NOT NULL,
  operation_key text NOT NULL,
  command_digest text NOT NULL,
  command jsonb NOT NULL,
  result jsonb NOT NULL,
  head_generation bigint NOT NULL CHECK (head_generation >= 0),
  recorded_at timestamptz NOT NULL CHECK (isfinite(recorded_at)),
  PRIMARY KEY (operation_kind, operation_id)
);
CREATE TABLE official_v3_result_private.outbox_v1 (
  escalation_key text PRIMARY KEY,
  decision_ref text NOT NULL REFERENCES official_v3_result_private.decisions_v1(reference),
  operation_kind text NOT NULL,
  operation_id text NOT NULL,
  record jsonb NOT NULL,
  recorded_at timestamptz NOT NULL CHECK (isfinite(recorded_at)),
  FOREIGN KEY (operation_kind, operation_id) REFERENCES official_v3_result_private.operations_v1(operation_kind, operation_id)
);
CREATE TABLE official_v3_result_private.monitor_schedule_v1 (
  singleton boolean PRIMARY KEY CHECK (singleton),
  generation bigint NOT NULL CHECK (generation >= 0),
  claimed_by text,
  claim_operation text,
  next_check_at timestamptz NOT NULL CHECK (isfinite(next_check_at)),
  lease_until timestamptz,
  outcomes jsonb NOT NULL,
  finish_operation text,
  CHECK ((claimed_by IS NULL) = (lease_until IS NULL) AND (lease_until IS NULL OR isfinite(lease_until)))
);

INSERT INTO official_v3_result_private.binding_v1 (
  singleton, binding, binding_hash, creator_oid, catalog, state_certificate
) VALUES (
  true,
  '{"contextKey":"unsplash-audit-fixture"}'::jsonb,
  'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
  10,
  '{}'::jsonb,
  NULL
);
INSERT INTO official_v3_result_private.heads_v1 (
  singleton, context_key, suppression, suppression_epoch, generation, coverage
) VALUES (
  true, 'unsplash-audit-fixture', '{}'::jsonb, 0, 0, false
);
