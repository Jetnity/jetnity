-- CANDIDATE / UNAPPLIED. Atomic probe, ROLLBACK only.
-- The release sets the V8 catalog digest from a fresh read-only preflight first:
-- SET jetnity.at_source_v4_expected_v8_catalog_digest='<64 hex>';
-- An empty or different digest stops the install. This file does not embed one.
BEGIN;
SET LOCAL search_path=pg_catalog;
SET LOCAL statement_timeout='25s';
SET LOCAL lock_timeout='3s';
SET LOCAL idle_in_transaction_session_timeout='25s';
SET LOCAL jetnity.at_source_v4_assembler='package';
-- CANDIDATE / UNAPPLIED install gate. Requires the exact V8 parent.
DO $v4_gate$
DECLARE digest text;
BEGIN
 IF current_setting('jetnity.at_source_v4_assembler',true) IS DISTINCT FROM 'package'
 OR session_user<>'postgres' OR current_user<>session_user
 OR current_setting('server_version_num')::integer/10000<>17
 THEN RAISE EXCEPTION 'AT_SOURCE_V4_MODULE_INSTALL_FORBIDDEN' USING ERRCODE='P7996'; END IF;
 -- V7 emergency stop, Unsplash V9, an earlier V10 or any unknown successor.
 IF to_regclass('official_v3_guard_private.bg1_prod_ch_at_stage3_v8') IS NULL
 OR to_regclass('official_v3_guard_private.bg1_prod_ch_at_source_rollback_v7') IS NOT NULL
 OR EXISTS(SELECT 1 FROM pg_class c WHERE c.relnamespace='official_v3_guard_private'::regnamespace
  AND c.relkind='r' AND starts_with(c.relname::text,'bg1_prod_')
  AND c.relname::text NOT IN (SELECT known.name FROM (VALUES ('bg1_prod_ch_at_qualified_v5'),('bg1_prod_ch_at_source_v6'),('bg1_prod_ch_at_stage3_v8')) AS known(name)))
 THEN RAISE EXCEPTION 'AT_SOURCE_V4_V8_PARENT_REQUIRED' USING ERRCODE='P7996'; END IF;
 PERFORM pg_advisory_xact_lock(771112,1);
 PERFORM pg_advisory_xact_lock(771112,2);
 PERFORM pg_advisory_xact_lock(771112,33);
 PERFORM pg_advisory_xact_lock(771112,34);
 PERFORM pg_advisory_xact_lock(771112,35);
 IF public.official_v3_guard_alarm_status_v1()->>'status' IS DISTINCT FROM 'current'
 THEN RAISE EXCEPTION 'AT_SOURCE_V4_BG1_NOT_CURRENT' USING ERRCODE='P7996'; END IF;
 digest:=current_setting('jetnity.at_source_v4_expected_v8_catalog_digest',true);
 IF digest IS NULL OR digest!~'^[a-f0-9]{64}$'
 OR digest IS DISTINCT FROM (SELECT encode(sha256(convert_to(catalog::text,'UTF8')),'hex')
   FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 WHERE singleton)
 THEN RAISE EXCEPTION 'AT_SOURCE_V4_V8_CATALOG_DIGEST_REQUIRES_FRESH_READBACK' USING ERRCODE='P7996'; END IF;
 IF EXISTS(SELECT 1 FROM (VALUES
  ('official_v3_guard_private.catalog_status_v1()','aaf93dcd12350720cac4ce76e557043908760034d353851e9de6c6094bea3086'),
  ('official_v3_guard_private.assert_catalog_v1()','e2bfd58ca4c95fe9cfea8415499ee3c60f37fd15a4e203acd63703e1c47826ca'),
  ('official_v3_guard_private.require_open_v1()','64f17bdc60ac235373882b9ef80f8d4172d45bf2c86873178083006f9d417d22'),
  ('public.official_v3_guard_alarm_status_v1()','956d8f73c04b5e0eea67925cee1a010464368666b93097cdfa907c29a3d5b6f5'),
  ('jetnity_ot_auth.require_current_owner_session_v1()','ba3667edd483f0a0abcf53f70f4dc71906f0ffdbc192ee569232c78dd359635b'),
  ('official_v3_at_production_private.bmeia_theme_assets_v3(text,text)','d075703f0ab35f0a51e438f77b435fef52e80b2ec4da525ae55fe29cdd3ed6e9'),
  ('public.jetnity_source_bound_at_visa_v1(text)','fe1fae7da0bbb63bdc9a781026aa05fe7623aae268358cfc645b70cbaba9591b')
  ) AS expected(signature,body_sha)
  WHERE (SELECT encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') FROM pg_proc p
   WHERE p.oid=to_regprocedure(expected.signature)) IS DISTINCT FROM expected.body_sha)
 THEN RAISE EXCEPTION 'AT_SOURCE_V4_V8_PARENT_FUNCTION_DRIFT' USING ERRCODE='P7996'; END IF;
 PERFORM official_v3_guard_private.assert_catalog_v1();
 -- A withdrawn lane or a live V3 release needs its own decision first.
 IF EXISTS(SELECT 1 FROM official_v3_at_production_private.ch_stage3_renewal_hold_v1)
 OR (SELECT decision FROM official_v3_at_production_private.ch_visa_publication_v3
   ORDER BY decision_seq DESC LIMIT 1) IS NOT DISTINCT FROM 'release'
 THEN RAISE EXCEPTION 'AT_SOURCE_V4_V3_LANE_NOT_IDLE' USING ERRCODE='P7996'; END IF;
END $v4_gate$;
CREATE TEMP TABLE at_source_v4_before ON COMMIT DROP AS SELECT
 official_v3_guard_private.catalog_status_v1() AS catalog,
 encode(sha256(convert_to(concat_ws('#',
  (SELECT string_agg(to_jsonb(t)::text,'|' ORDER BY t.source_id COLLATE "C") FROM official_v3_at_production_private.ch_source_qualifications_v2 t),
  (SELECT string_agg(to_jsonb(t)::text,'|' ORDER BY t.source_id COLLATE "C") FROM official_v3_at_production_private.ch_source_qualifications_v3 t),
  (SELECT string_agg(t.source_id||':'||t.raw_sha,'|' ORDER BY t.source_id COLLATE "C") FROM official_v3_at_production_private.ch_source_originals_v3 t),
  (SELECT string_agg(to_jsonb(t)::text,'|' ORDER BY t.operation_id COLLATE "C") FROM official_v3_at_production_private.ch_source_owner_decisions_v3 t),
  (SELECT count(*)::text||':'||coalesce(max(version_id),0)::text FROM official_v3_at_production_private.ch_visa_facts_v1),
  (SELECT count(*)::text||':'||coalesce(max(version_id),0)::text FROM official_v3_at_production_private.ch_visa_facts_v2),
  (SELECT count(*)::text||':'||coalesce(max(version_id),0)::text FROM official_v3_at_production_private.ch_visa_facts_v3),
  (SELECT count(*)::text||':'||coalesce(max(decision_seq),0)::text FROM official_v3_at_production_private.ch_visa_publication_v3),
  (SELECT string_agg(to_jsonb(t)::text,'|' ORDER BY t.method_id COLLATE "C") FROM official_v3_method_private.heads_v1 t),
  (SELECT string_agg(to_jsonb(t)::text,'|' ORDER BY t.jobid) FROM cron.job t)
 ),'UTF8')),'hex') AS history;
CREATE TABLE official_v3_guard_private.bg1_prod_ch_at_source_v10(
 singleton boolean PRIMARY KEY CHECK(singleton),
 predecessor_catalog_digest text NOT NULL CHECK(predecessor_catalog_digest~'^[a-f0-9]{64}$'),
 predecessor_baseline_digest text NOT NULL CHECK(predecessor_baseline_digest~'^[a-f0-9]{64}$'),
 source_digest text NOT NULL CHECK(source_digest='12dd861251695a5f69cf49cd388b8e10a1ba0fda8c45e581e45d775f89bc9a41'),
 required_generation bigint NOT NULL CHECK(required_generation>0),
 proof_not_before timestamptz NOT NULL,
 catalog jsonb NOT NULL
);
ALTER TABLE official_v3_guard_private.bg1_prod_ch_at_source_v10 ENABLE ROW LEVEL SECURITY;
ALTER TABLE official_v3_guard_private.bg1_prod_ch_at_source_v10 FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE official_v3_guard_private.bg1_prod_ch_at_source_v10
 FROM PUBLIC,anon,authenticated,service_role;
CREATE POLICY postgres_only ON official_v3_guard_private.bg1_prod_ch_at_source_v10
 FOR ALL TO postgres USING(true) WITH CHECK(true);
CREATE TRIGGER immutable_rows BEFORE UPDATE OR DELETE ON
 official_v3_guard_private.bg1_prod_ch_at_source_v10 FOR EACH ROW
 EXECUTE FUNCTION official_v3_guard_private.immutable_v1();
CREATE TRIGGER immutable_truncate BEFORE TRUNCATE ON
 official_v3_guard_private.bg1_prod_ch_at_source_v10 FOR EACH STATEMENT
 EXECUTE FUNCTION official_v3_guard_private.immutable_v1();
-- CANDIDATE / UNAPPLIED module, part 1 of 2: December source edition.
-- Assembled by assemble.mjs, which fills the @...@ pins. It cannot run alone.
-- November pins, qualifications, originals and Owner receipts stay untouched.
-- The December bytes are NOT copied: the existing content-addressed archive
-- ch_source_http_bodies_v3 is referenced. Missing archive rows stop the install.
CREATE TABLE official_v3_at_production_private.ch_source_qualifications_v4(
 source_id text PRIMARY KEY,
 official_url text NOT NULL,
 original_sha text NOT NULL,
 original_bytes integer NOT NULL,
 watch_state text NOT NULL CHECK(watch_state='changed'),
 predecessor_sha text NOT NULL CHECK(predecessor_sha~'^[a-f0-9]{64}$' AND predecessor_sha<>original_sha),
 semantic_scope text NOT NULL DEFAULT 'CH_AT_VALID_SWISS_PASSPORT_DIRECT_ENTRY_TOURIST_UP_TO_THREE_MONTHS_VISA_ONLY'
  CHECK(semantic_scope='CH_AT_VALID_SWISS_PASSPORT_DIRECT_ENTRY_TOURIST_UP_TO_THREE_MONTHS_VISA_ONLY'),
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 CONSTRAINT ch_source_qualifications_v4_december_pin CHECK((source_id,original_sha,original_bytes) IN (
  ('bmeia-bern-how-to-apply','3393b2e24e41e1090324982ec42db99bc137c03f7f6fabd918abb9a72fda77b3',172428),
  ('bmi-general-entry','6d47d0c66def2a636b6fb6d3f07011476364a667068770b047426134386a4eb8',91655),
  ('bmi-visa-nationality-matrix','987dcc9513a7cac0d59a6f1a6f8738fafd81e334cc152b2a2b5b782f17084fbb',499104))),
 CONSTRAINT ch_source_qualifications_v4_archived_original FOREIGN KEY(source_id,original_sha)
  REFERENCES official_v3_at_production_private.ch_source_http_bodies_v3(source_id,raw_sha)
);
-- One Owner decision covers all three December originals at one live method epoch.
CREATE TABLE official_v3_at_production_private.ch_source_owner_decisions_v4(
 operation_id text PRIMARY KEY CHECK(operation_id~'^atsrc4_[a-f0-9]{32}$'),
 decision text NOT NULL CHECK(decision='december_originals_ch_at_visa_only'),
 source_digest text NOT NULL CHECK(source_digest='12dd861251695a5f69cf49cd388b8e10a1ba0fda8c45e581e45d775f89bc9a41'),
 initial_batch bigint NOT NULL REFERENCES official_v3_at_production_private.watch_batches_v1(batch_id),
 semantic_scope text NOT NULL DEFAULT 'CH_AT_VALID_SWISS_PASSPORT_DIRECT_ENTRY_TOURIST_UP_TO_THREE_MONTHS_VISA_ONLY'
  CHECK(semantic_scope='CH_AT_VALID_SWISS_PASSPORT_DIRECT_ENTRY_TOURIST_UP_TO_THREE_MONTHS_VISA_ONLY'),
 method_revision integer NOT NULL CHECK(method_revision=3),
 method_digest text NOT NULL CHECK(method_digest='714040d9d3d212af5be98b0a291a685bba9c9d6a402a66d02961dd56e720c6b0'),
 package_digest text NOT NULL CHECK(package_digest='608a63e7f6969d943aa7f76ef5ed1c23364f95e991d5dbe57c559720be9043da'),
 method_epoch integer NOT NULL CHECK(method_epoch>0),
 owner_id uuid NOT NULL,
 auth_session_id uuid NOT NULL,
 decided_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(source_digest,method_epoch)
);
DO $source_acl_v4$
DECLARE n text; inserted integer;
BEGIN
 FOREACH n IN ARRAY ARRAY['ch_source_qualifications_v4','ch_source_owner_decisions_v4'] LOOP
  EXECUTE format('ALTER TABLE official_v3_at_production_private.%I ENABLE ROW LEVEL SECURITY',n);
  EXECUTE format('ALTER TABLE official_v3_at_production_private.%I FORCE ROW LEVEL SECURITY',n);
  EXECUTE format('REVOKE ALL ON TABLE official_v3_at_production_private.%I FROM PUBLIC,anon,authenticated,service_role',n);
  EXECUTE format('CREATE POLICY postgres_only ON official_v3_at_production_private.%I FOR ALL TO postgres USING(true) WITH CHECK(true)',n);
  EXECUTE format('CREATE TRIGGER immutable_rows BEFORE UPDATE OR DELETE ON official_v3_at_production_private.%I FOR EACH ROW EXECUTE FUNCTION official_v3_at_production_private.deny_mutation_v1()',n);
  EXECUTE format('CREATE TRIGGER immutable_truncate BEFORE TRUNCATE ON official_v3_at_production_private.%I FOR EACH STATEMENT EXECUTE FUNCTION official_v3_at_production_private.deny_mutation_v1()',n);
 END LOOP;
 INSERT INTO official_v3_at_production_private.ch_source_qualifications_v4(
  source_id,official_url,original_sha,original_bytes,watch_state,predecessor_sha)
 SELECT pin.source_id,november.official_url,body.raw_sha,body.raw_bytes,'changed',november.original_sha
 FROM (VALUES
  ('bmeia-bern-how-to-apply','3393b2e24e41e1090324982ec42db99bc137c03f7f6fabd918abb9a72fda77b3',172428),
  ('bmi-general-entry','6d47d0c66def2a636b6fb6d3f07011476364a667068770b047426134386a4eb8',91655),
  ('bmi-visa-nationality-matrix','987dcc9513a7cac0d59a6f1a6f8738fafd81e334cc152b2a2b5b782f17084fbb',499104)
 ) AS pin(source_id,sha,bytes)
 JOIN official_v3_at_production_private.ch_source_http_bodies_v3 body
  ON body.source_id=pin.source_id AND body.raw_sha=pin.sha AND body.raw_bytes=pin.bytes
 JOIN official_v3_at_production_private.ch_source_qualifications_v3 november
  ON november.source_id=pin.source_id AND november.official_url=CASE pin.source_id
   WHEN 'bmi-general-entry' THEN 'https://www.bmi.gv.at/202/fremdenpolizei_und_grenzkontrolle/start.html'
   WHEN 'bmi-visa-nationality-matrix' THEN 'https://www.bmi.gv.at/202/fremdenpolizei_und_grenzkontrolle/visumpflichtige_laender/start.html'
   ELSE 'https://www.bmeia.gv.at/oeb-bern/reise-nach-oesterreich/einreise-und-aufenthalt/wie-stelle-ich-einen-antrag/' END;
 GET DIAGNOSTICS inserted=ROW_COUNT;
 IF inserted<>3 THEN RAISE EXCEPTION 'AT_V4_DECEMBER_ORIGINALS_NOT_ARCHIVED' USING ERRCODE='P7996'; END IF;
END $source_acl_v4$;

-- Live revision 3 head. Returns its epoch or NULL. The epoch is read, never assumed.
CREATE FUNCTION official_v3_at_production_private.source_method_ch_v4()
RETURNS integer LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path=pg_catalog
AS $method$
DECLARE h official_v3_method_private.heads_v1%ROWTYPE;
BEGIN
 SELECT * INTO h FROM official_v3_method_private.heads_v1 WHERE method_id='jetnity-destination-primary-at-visa' FOR SHARE;
 IF NOT FOUND OR h.status IS DISTINCT FROM 'approved' OR h.revision IS DISTINCT FROM 3 OR h.epoch IS NULL
 OR h.method_digest IS DISTINCT FROM '714040d9d3d212af5be98b0a291a685bba9c9d6a402a66d02961dd56e720c6b0'
 OR h.package_digest IS DISTINCT FROM '608a63e7f6969d943aa7f76ef5ed1c23364f95e991d5dbe57c559720be9043da' THEN RETURN NULL; END IF;
 PERFORM official_v3_method_private.require_current_locked_v1(
  h.method_id,h.revision,h.method_digest,h.package_digest,h.epoch);
 RETURN h.epoch;
EXCEPTION WHEN query_canceled OR OTHERS THEN RETURN NULL;
END $method$;

-- Revision 3 binds primaryMaxAgeSeconds. The age counts from the request, because
-- observed_at is the later collection time and would hide up to 370 seconds.
-- At exactly the limit the source is no longer fresh.
CREATE FUNCTION official_v3_at_production_private.source_fresh_ch_v4(p_requested timestamptz,p_at timestamptz)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog
AS $fresh$
 SELECT coalesce(p_requested<=p_at AND p_at<p_requested+interval '3600 seconds',false)
$fresh$;

-- The latest complete batch must still carry the exact December edition.
-- BMEIA alone may differ in the already reviewed theme asset versions.
CREATE FUNCTION official_v3_at_production_private.batch_qualified_ch_v4(p_batch bigint)
RETURNS boolean LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path=pg_catalog
AS $verified$
DECLARE last_batch bigint; instant timestamptz:=clock_timestamp();
BEGIN
 IF p_batch IS NULL
 OR to_regclass('official_v3_guard_private.bg1_prod_ch_at_source_rollback_v7') IS NOT NULL
 OR EXISTS(SELECT 1 FROM official_v3_at_production_private.ch_stage3_renewal_hold_v1)
 OR (SELECT count(*) FROM official_v3_at_production_private.ch_source_qualifications_v4)<>3
 OR public.official_v3_guard_alarm_status_v1()->>'status' IS DISTINCT FROM 'current'
 THEN RETURN false; END IF;
 SELECT max(batch_id) INTO last_batch FROM official_v3_at_production_private.watch_batches_v1;
 IF p_batch IS DISTINCT FROM last_batch THEN RETURN false; END IF;
 IF official_v3_at_production_private.source_fresh_ch_v4(
  (SELECT started_at FROM official_v3_at_production_private.watch_batches_v1 WHERE batch_id=p_batch),instant)
  IS DISTINCT FROM true THEN RETURN false; END IF;
 IF (SELECT count(*) FROM official_v3_at_production_private.watch_requests_v1 WHERE batch_id=p_batch)<>3
 OR (SELECT count(*) FROM official_v3_at_production_private.watch_observations_v1 WHERE batch_id=p_batch)<>3 THEN RETURN false; END IF;
 RETURN (SELECT count(*) FROM official_v3_at_production_private.watch_requests_v1 w
  JOIN official_v3_at_production_private.watch_observations_v1 o USING(source_id,batch_id)
  JOIN official_v3_at_production_private.ch_source_qualifications_v4 q USING(source_id)
  JOIN official_v3_at_production_private.ch_source_http_bodies_v3 reference
   ON reference.source_id=q.source_id AND reference.raw_sha=q.original_sha
  JOIN official_v3_at_production_private.ch_source_http_receipts_v3 receipt
   ON receipt.batch_id=o.batch_id AND receipt.source_id=o.source_id AND receipt.request_id=w.request_id
  JOIN official_v3_at_production_private.ch_source_http_bodies_v3 body
   ON body.source_id=receipt.source_id AND body.raw_sha=receipt.raw_sha
  WHERE w.batch_id=p_batch AND o.http_status=200
  AND official_v3_at_production_private.source_fresh_ch_v4(w.requested_at,instant)
  -- Technical collection tolerance only. It never extends the source age.
  AND o.observed_at BETWEEN w.requested_at AND w.requested_at+interval '6 minutes 10 seconds'
  AND o.observed_at<=instant
  AND o.body_sha=receipt.raw_sha AND o.bytes=receipt.raw_bytes AND body.raw_bytes=o.bytes
  AND receipt.state=o.source_status AND o.source_status=q.watch_state AND receipt.observed_at=o.observed_at
  AND (o.body_sha=q.original_sha AND o.bytes=q.original_bytes
   OR q.source_id='bmeia-bern-how-to-apply' AND official_v3_at_production_private.bmeia_theme_assets_v3(
    convert_from(reference.raw_body,'UTF8'),convert_from(body.raw_body,'UTF8'))))=3;
EXCEPTION WHEN query_canceled OR OTHERS THEN RETURN false;
END $verified$;
REVOKE ALL ON FUNCTION official_v3_at_production_private.source_method_ch_v4(),
 official_v3_at_production_private.source_fresh_ch_v4(timestamptz,timestamptz),
 official_v3_at_production_private.batch_qualified_ch_v4(bigint) FROM PUBLIC,anon,authenticated,service_role;

-- The only callable Owner V4 action. The caller must name the exact December
-- digest and the live revision 3 epoch that the Owner reviewed.
CREATE FUNCTION public.official_v3_at_ch_source_approve_v4(
 p_operation_id text,p_source_digest text,p_method_epoch integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog SET lock_timeout='2s' AS $approve$
DECLARE previous official_v3_at_production_private.ch_source_owner_decisions_v4%ROWTYPE;
 actor uuid; session_uuid uuid; batch bigint; recorded timestamptz;
BEGIN
 IF p_operation_id IS NULL OR p_operation_id!~'^atsrc4_[a-f0-9]{32}$'
 OR p_source_digest IS DISTINCT FROM '12dd861251695a5f69cf49cd388b8e10a1ba0fda8c45e581e45d775f89bc9a41'
 OR p_method_epoch IS NULL OR auth.uid() IS NULL
 THEN RAISE EXCEPTION 'AT_V4_OWNER_SOURCE_REQUEST_REFUSED' USING ERRCODE='42501'; END IF;
 PERFORM jetnity_ot_auth.require_current_owner_session_v1();
 actor:=auth.uid(); session_uuid:=(auth.jwt()->>'session_id')::uuid;
 PERFORM pg_advisory_xact_lock(771112,33);
 PERFORM official_v3_guard_private.require_open_v1();
 IF official_v3_at_production_private.source_method_ch_v4() IS DISTINCT FROM p_method_epoch
 THEN RAISE EXCEPTION 'AT_V4_OWNER_SOURCE_METHOD_REFUSED' USING ERRCODE='42501'; END IF;
 -- An outdated review can never approve a source that has changed since.
 SELECT max(batch_id) INTO batch FROM official_v3_at_production_private.watch_batches_v1;
 IF official_v3_at_production_private.batch_qualified_ch_v4(batch) IS DISTINCT FROM true
 THEN RAISE EXCEPTION 'AT_V4_OWNER_SOURCE_CHANGED' USING ERRCODE='42501'; END IF;
 SELECT * INTO previous FROM official_v3_at_production_private.ch_source_owner_decisions_v4
  WHERE source_digest=p_source_digest AND method_epoch=p_method_epoch FOR SHARE;
 IF FOUND THEN
  IF previous.operation_id<>p_operation_id OR previous.owner_id<>actor
  THEN RAISE EXCEPTION 'AT_V4_OWNER_DECISION_ALREADY_RECORDED' USING ERRCODE='23505'; END IF;
  recorded:=previous.decided_at;
 ELSE
  INSERT INTO official_v3_at_production_private.ch_source_owner_decisions_v4(
   operation_id,decision,source_digest,initial_batch,method_revision,method_digest,package_digest,
   method_epoch,owner_id,auth_session_id)
  VALUES(p_operation_id,'december_originals_ch_at_visa_only',p_source_digest,batch,3,
   '714040d9d3d212af5be98b0a291a685bba9c9d6a402a66d02961dd56e720c6b0',
   '608a63e7f6969d943aa7f76ef5ed1c23364f95e991d5dbe57c559720be9043da',
   p_method_epoch,actor,session_uuid)
  RETURNING decided_at INTO recorded;
 END IF;
 RETURN jsonb_build_object('schema',4,'status','recorded','operationId',p_operation_id,
  'sourceDigest',p_source_digest,'methodEpoch',p_method_epoch,'recordedAt',recorded);
END $approve$;
CREATE FUNCTION public.official_v3_at_ch_source_confirm_v4(p_operation_id text,p_source_digest text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog SET lock_timeout='2s' AS $confirm$
DECLARE d official_v3_at_production_private.ch_source_owner_decisions_v4%ROWTYPE;
BEGIN
 IF p_operation_id IS NULL OR p_operation_id!~'^atsrc4_[a-f0-9]{32}$'
 OR p_source_digest IS DISTINCT FROM '12dd861251695a5f69cf49cd388b8e10a1ba0fda8c45e581e45d775f89bc9a41'
 THEN RAISE EXCEPTION 'AT_V4_SOURCE_CONFIRM_REFUSED' USING ERRCODE='42501'; END IF;
 PERFORM jetnity_ot_auth.require_current_owner_session_v1();
 SELECT * INTO d FROM official_v3_at_production_private.ch_source_owner_decisions_v4
  WHERE operation_id=p_operation_id AND source_digest=p_source_digest AND owner_id=auth.uid();
 IF NOT FOUND THEN RETURN jsonb_build_object('schema',4,'status','absent','operationId',p_operation_id); END IF;
 RETURN jsonb_build_object('schema',4,'status','confirmed','operationId',p_operation_id,
  'sourceDigest',d.source_digest,'methodEpoch',d.method_epoch,'recordedAt',d.decided_at);
END $confirm$;
REVOKE ALL ON FUNCTION public.official_v3_at_ch_source_approve_v4(text,text,integer),
 public.official_v3_at_ch_source_confirm_v4(text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.official_v3_at_ch_source_approve_v4(text,text,integer),
 public.official_v3_at_ch_source_confirm_v4(text,text) TO authenticated;
-- CANDIDATE / UNAPPLIED module, part 2 of 2: CH->AT facts and publication binding for
-- revision 3. No job, no authorization row, no fact and no publication row.
-- ch_renewal_go_v3, ch_visa_facts_v3 and ch_visa_publication_v3 are bound by
-- CHECK to revision 2, epoch 2 and the November decision. They stay history.
CREATE TABLE official_v3_at_production_private.ch_renewal_go_v4(
 authorization_id text PRIMARY KEY CHECK(authorization_id~'^atrenew4_[a-f0-9]{32}$'),
 source_operation_id text NOT NULL REFERENCES official_v3_at_production_private.ch_source_owner_decisions_v4(operation_id),
 batch_id bigint NOT NULL REFERENCES official_v3_at_production_private.watch_batches_v1(batch_id),
 expected_predecessor bigint NOT NULL CHECK(expected_predecessor>=0),
 source_digest text NOT NULL CHECK(source_digest~'^[a-f0-9]{64}$'),
 method_epoch integer NOT NULL CHECK(method_epoch>0),
 authorized_at timestamptz NOT NULL,
 valid_until timestamptz NOT NULL CHECK(valid_until>authorized_at AND valid_until<=authorized_at+interval '10 minutes')
);
CREATE TABLE official_v3_at_production_private.ch_visa_facts_v4(
 version_id bigint PRIMARY KEY CHECK(version_id BETWEEN 1 AND 2147483646),
 authorization_id text NOT NULL UNIQUE REFERENCES official_v3_at_production_private.ch_renewal_go_v4(authorization_id),
 source_operation_id text NOT NULL REFERENCES official_v3_at_production_private.ch_source_owner_decisions_v4(operation_id),
 source_batch_id bigint NOT NULL UNIQUE REFERENCES official_v3_at_production_private.watch_batches_v1(batch_id),
 source_digest text NOT NULL CHECK(source_digest~'^[a-f0-9]{64}$'),
 method_epoch integer NOT NULL CHECK(method_epoch>0),
 source_checked_at timestamptz NOT NULL,
 verified_at timestamptz NOT NULL,
 expires_at timestamptz NOT NULL,
 semantic_scope text NOT NULL DEFAULT 'CH_AT_VALID_SWISS_PASSPORT_DIRECT_ENTRY_TOURIST_UP_TO_THREE_MONTHS_VISA_ONLY'
  CHECK(semantic_scope='CH_AT_VALID_SWISS_PASSPORT_DIRECT_ENTRY_TOURIST_UP_TO_THREE_MONTHS_VISA_ONLY'),
 approved_origin text NOT NULL DEFAULT 'OWNER_MA1_REV3_AND_CH_AT_SOURCE_V4_AND_EXPLICIT_RENEWAL_GO'
  CHECK(approved_origin='OWNER_MA1_REV3_AND_CH_AT_SOURCE_V4_AND_EXPLICIT_RENEWAL_GO'),
 CHECK(source_checked_at<=verified_at AND verified_at<expires_at
  AND expires_at<=verified_at+interval '1 hour' AND expires_at<=source_checked_at+interval '3600 seconds')
);
CREATE TABLE official_v3_at_production_private.ch_visa_publication_v4(
 decision_seq bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 decision text NOT NULL CHECK(decision IN('release','hold')),
 source_operation_id text REFERENCES official_v3_at_production_private.ch_source_owner_decisions_v4(operation_id),
 approved_fact_version bigint REFERENCES official_v3_at_production_private.ch_visa_facts_v4(version_id),
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 CHECK((decision='release' AND source_operation_id IS NOT NULL AND approved_fact_version IS NOT NULL)
  OR (decision='hold' AND source_operation_id IS NULL AND approved_fact_version IS NULL))
);
DO $facts_acl_v4$
DECLARE n text;
BEGIN
 FOREACH n IN ARRAY ARRAY['ch_renewal_go_v4','ch_visa_facts_v4','ch_visa_publication_v4'] LOOP
  EXECUTE format('ALTER TABLE official_v3_at_production_private.%I ENABLE ROW LEVEL SECURITY',n);
  EXECUTE format('ALTER TABLE official_v3_at_production_private.%I FORCE ROW LEVEL SECURITY',n);
  EXECUTE format('REVOKE ALL ON TABLE official_v3_at_production_private.%I FROM PUBLIC,anon,authenticated,service_role',n);
  EXECUTE format('CREATE POLICY postgres_only ON official_v3_at_production_private.%I FOR ALL TO postgres USING(true) WITH CHECK(true)',n);
  EXECUTE format('CREATE TRIGGER immutable_rows BEFORE UPDATE OR DELETE ON official_v3_at_production_private.%I FOR EACH ROW EXECUTE FUNCTION official_v3_at_production_private.deny_mutation_v1()',n);
  EXECUTE format('CREATE TRIGGER immutable_truncate BEFORE TRUNCATE ON official_v3_at_production_private.%I FOR EACH STATEMENT EXECUTE FUNCTION official_v3_at_production_private.deny_mutation_v1()',n);
 END LOOP;
END $facts_acl_v4$;
REVOKE ALL ON SEQUENCE official_v3_at_production_private.ch_visa_publication_v4_decision_seq_seq
 FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION official_v3_at_production_private.source_evidence_ch_v4(p_batch bigint,p_operation text,p_epoch integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path=pg_catalog
AS $evidence$
DECLARE instant_at timestamptz:=clock_timestamp(); n integer; checked timestamptz; digest text; links jsonb;
BEGIN
 IF p_batch IS NULL OR p_operation IS NULL OR p_epoch IS NULL
 OR official_v3_at_production_private.batch_qualified_ch_v4(p_batch) IS DISTINCT FROM true
 OR NOT EXISTS(SELECT 1 FROM official_v3_at_production_private.ch_source_owner_decisions_v4 d
   WHERE d.operation_id=p_operation AND d.method_epoch=p_epoch AND d.decided_at<=instant_at AND d.initial_batch<=p_batch
   AND d.source_digest=(SELECT encode(sha256(convert_to(string_agg(q.source_id||':'||q.original_sha||':'||q.original_bytes::text,
     '|' ORDER BY q.source_id COLLATE "C"),'UTF8')),'hex') FROM official_v3_at_production_private.ch_source_qualifications_v4 q))
 THEN RETURN NULL; END IF;
 SELECT count(*),min(w.requested_at),
  encode(sha256(convert_to(string_agg(o.source_id||':'||o.body_sha,'|' ORDER BY o.source_id COLLATE "C"),'UTF8')),'hex')
 INTO n,checked,digest FROM official_v3_at_production_private.watch_observations_v1 o
 JOIN official_v3_at_production_private.watch_requests_v1 w USING(batch_id,source_id) WHERE batch_id=p_batch;
 IF n<>3 OR digest IS NULL
 OR official_v3_at_production_private.source_fresh_ch_v4(checked,instant_at) IS DISTINCT FROM true
 THEN RETURN NULL; END IF;
 SELECT jsonb_agg(official_url ORDER BY CASE source_id WHEN 'bmi-general-entry' THEN 1
  WHEN 'bmi-visa-nationality-matrix' THEN 2 ELSE 3 END)
 INTO links FROM official_v3_at_production_private.ch_source_qualifications_v4;
 RETURN jsonb_build_object('digest',digest,'checkedAt',checked,'sourceUrls',links);
EXCEPTION WHEN query_canceled OR OTHERS THEN RETURN NULL;
END $evidence$;

-- A later reverted original cannot silently erase a semantic change that was
-- observed after the Owner decision. That case needs a new review.
CREATE FUNCTION official_v3_at_production_private.source_history_ch_v4(p_batch bigint,p_operation text)
RETURNS boolean LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path=pg_catalog
AS $history$
DECLARE initial_id bigint;
BEGIN
 SELECT initial_batch INTO initial_id FROM official_v3_at_production_private.ch_source_owner_decisions_v4 WHERE operation_id=p_operation;
 IF NOT FOUND OR p_batch IS NULL OR p_batch<initial_id THEN RETURN false; END IF;
 RETURN NOT EXISTS(
  SELECT 1 FROM official_v3_at_production_private.watch_observations_v1 o
  LEFT JOIN official_v3_at_production_private.ch_source_qualifications_v4 q USING(source_id)
  LEFT JOIN official_v3_at_production_private.ch_source_http_bodies_v3 reference
   ON reference.source_id=q.source_id AND reference.raw_sha=q.original_sha
  LEFT JOIN official_v3_at_production_private.ch_source_http_receipts_v3 r ON r.batch_id=o.batch_id AND r.source_id=o.source_id
  LEFT JOIN official_v3_at_production_private.ch_source_http_bodies_v3 b ON b.source_id=r.source_id AND b.raw_sha=r.raw_sha
  WHERE o.batch_id>=initial_id AND o.batch_id<=p_batch AND o.http_status=200
  AND (q.source_id IS NOT NULL AND r.raw_sha=o.body_sha AND r.raw_bytes=o.bytes
   AND r.observed_at=o.observed_at AND r.state=o.source_status
   AND b.raw_sha=o.body_sha AND b.raw_bytes=o.bytes
   AND (o.body_sha=q.original_sha AND o.bytes=q.original_bytes
    OR o.source_id='bmeia-bern-how-to-apply' AND official_v3_at_production_private.bmeia_theme_assets_v3(
     convert_from(reference.raw_body,'UTF8'),convert_from(b.raw_body,'UTF8')))) IS DISTINCT FROM true);
EXCEPTION WHEN query_canceled OR OTHERS THEN RETURN false;
END $history$;

-- Explicit private call only. Same lock order as enqueue, renew_ch_v1 and
-- renew_ch_v3, so no two renewal paths can run at the same time.
CREATE FUNCTION official_v3_at_production_private.renew_ch_v4(p_authorization text)
RETURNS integer LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path=pg_catalog SET lock_timeout='2s'
AS $renew$
DECLARE a official_v3_at_production_private.ch_renewal_go_v4%ROWTYPE; previous bigint; evidence jsonb;
 instant_at timestamptz; checked timestamptz; until_at timestamptz;
BEGIN
 IF session_user<>'postgres' OR current_user<>session_user THEN RETURN 0; END IF;
 PERFORM pg_advisory_xact_lock(771112,1);
 PERFORM pg_advisory_xact_lock(771112,2);
 PERFORM pg_advisory_xact_lock(771112,34);
 IF EXISTS(SELECT 1 FROM official_v3_at_production_private.ch_stage3_renewal_hold_v1) THEN RETURN 0; END IF;
 PERFORM official_v3_guard_private.require_open_v1();
 PERFORM official_v3_guard_private.assert_catalog_v1();
 SELECT * INTO a FROM official_v3_at_production_private.ch_renewal_go_v4 WHERE authorization_id=p_authorization FOR SHARE;
 instant_at:=clock_timestamp();
 IF NOT FOUND OR a.authorized_at>instant_at OR a.valid_until<=instant_at
 OR official_v3_at_production_private.source_method_ch_v4() IS DISTINCT FROM a.method_epoch THEN RETURN 0; END IF;
 LOCK TABLE official_v3_at_production_private.watch_batches_v1,official_v3_at_production_private.watch_requests_v1,
  official_v3_at_production_private.watch_observations_v1,official_v3_at_production_private.ch_source_http_receipts_v3,
  official_v3_at_production_private.ch_source_http_bodies_v3 IN SHARE MODE;
 LOCK TABLE official_v3_at_production_private.ch_visa_facts_v1,official_v3_at_production_private.ch_visa_facts_v2,
  official_v3_at_production_private.ch_visa_facts_v3,official_v3_at_production_private.ch_visa_facts_v4 IN SHARE ROW EXCLUSIVE MODE;
 SELECT greatest(
  coalesce((SELECT max(version_id) FROM official_v3_at_production_private.ch_visa_facts_v1),0),
  coalesce((SELECT max(version_id) FROM official_v3_at_production_private.ch_visa_facts_v2),0),
  coalesce((SELECT max(version_id) FROM official_v3_at_production_private.ch_visa_facts_v3),0),
  coalesce((SELECT max(version_id) FROM official_v3_at_production_private.ch_visa_facts_v4),0))
 INTO previous;
 IF previous<>a.expected_predecessor OR previous>=2147483646
 OR EXISTS(SELECT 1 FROM official_v3_at_production_private.ch_visa_facts_v4
  WHERE authorization_id=a.authorization_id OR source_batch_id=a.batch_id) THEN RETURN 0; END IF;
 evidence:=official_v3_at_production_private.source_evidence_ch_v4(a.batch_id,a.source_operation_id,a.method_epoch);
 IF evidence IS NULL OR evidence->>'digest' IS DISTINCT FROM a.source_digest
 OR official_v3_at_production_private.source_history_ch_v4(a.batch_id,a.source_operation_id) IS DISTINCT FROM true
 THEN RETURN 0; END IF;
 checked:=(evidence->>'checkedAt')::timestamptz;
 instant_at:=clock_timestamp();
 -- 2027-12-23 is the proposed end of the revision 3 review period.
 until_at:=least(instant_at+interval '1 hour',checked+interval '3600 seconds','2027-12-23T00:00:00Z'::timestamptz);
 IF instant_at>=a.valid_until OR checked>instant_at OR until_at<=instant_at THEN RETURN 0; END IF;
 -- Last fresh reproof before the insert, still within the same transaction.
 PERFORM official_v3_guard_private.require_open_v1();
 IF official_v3_at_production_private.source_evidence_ch_v4(a.batch_id,a.source_operation_id,a.method_epoch) IS DISTINCT FROM evidence
 THEN RETURN 0; END IF;
 INSERT INTO official_v3_at_production_private.ch_visa_facts_v4(version_id,authorization_id,source_operation_id,source_batch_id,
  source_digest,method_epoch,source_checked_at,verified_at,expires_at)
 VALUES(previous+1,a.authorization_id,a.source_operation_id,a.batch_id,a.source_digest,a.method_epoch,checked,instant_at,until_at);
 PERFORM official_v3_guard_private.assert_catalog_v1();
 RETURN 1;
EXCEPTION WHEN query_canceled OR OTHERS THEN RETURN 0;
END $renew$;

-- Private readback without a public grant. No fallback to V1, V2 or V3 facts.
CREATE FUNCTION official_v3_at_production_private.read_ch_v4(p_citizenship text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path=pg_catalog
AS $read$
DECLARE none jsonb:=jsonb_build_object('status','unavailable','destinationCountryCode','AT');
 f official_v3_at_production_private.ch_visa_facts_v4%ROWTYPE; evidence jsonb; epoch integer;
 instant_at timestamptz:=clock_timestamp();
BEGIN
 IF p_citizenship IS DISTINCT FROM 'CH' THEN RETURN none; END IF;
 epoch:=official_v3_at_production_private.source_method_ch_v4();
 IF epoch IS NULL THEN RETURN none; END IF;
 PERFORM official_v3_guard_private.require_open_v1();
 SELECT * INTO f FROM official_v3_at_production_private.ch_visa_facts_v4 ORDER BY version_id DESC LIMIT 1;
 IF NOT FOUND OR f.method_epoch<>epoch OR instant_at<f.verified_at OR instant_at>=f.expires_at
 OR f.version_id<=greatest(
  coalesce((SELECT max(version_id) FROM official_v3_at_production_private.ch_visa_facts_v1),0),
  coalesce((SELECT max(version_id) FROM official_v3_at_production_private.ch_visa_facts_v2),0),
  coalesce((SELECT max(version_id) FROM official_v3_at_production_private.ch_visa_facts_v3),0))
 OR NOT EXISTS(SELECT 1 FROM official_v3_at_production_private.ch_renewal_go_v4 a WHERE a.authorization_id=f.authorization_id
  AND a.source_operation_id=f.source_operation_id AND a.batch_id=f.source_batch_id AND a.source_digest=f.source_digest
  AND a.expected_predecessor+1=f.version_id AND a.method_epoch=f.method_epoch
  AND f.verified_at>=a.authorized_at AND f.verified_at<a.valid_until)
 THEN RETURN none; END IF;
 evidence:=official_v3_at_production_private.source_evidence_ch_v4(f.source_batch_id,f.source_operation_id,epoch);
 IF evidence IS NULL OR evidence->>'digest' IS DISTINCT FROM f.source_digest
 OR (evidence->>'checkedAt')::timestamptz IS DISTINCT FROM f.source_checked_at
 OR clock_timestamp()>=f.expires_at THEN RETURN none; END IF;
 RETURN jsonb_build_object('status','accepted','sourceAuthorityVersion',4,'citizenshipCountryCode','CH',
  'destinationCountryCode','AT','documentType','passport','visaEffect','not_required','visaMode','visa_exempt',
  'semanticScope',f.semantic_scope,'ruleVersion',f.version_id,
  'sourceCheckedAt',to_char(f.source_checked_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
  'verifiedAt',to_char(f.verified_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
  'expiresAt',to_char(f.expires_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
  'sourceUrls',evidence->'sourceUrls');
EXCEPTION WHEN query_canceled OR OTHERS THEN RETURN none;
END $read$;

CREATE FUNCTION official_v3_at_production_private.read_published_ch_v4(p_citizenship text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY INVOKER SET search_path=pg_catalog
AS $public_read$
DECLARE none jsonb:=jsonb_build_object('status','unavailable','destinationCountryCode','AT');
 d official_v3_at_production_private.ch_visa_publication_v4%ROWTYPE; answer jsonb;
BEGIN
 IF p_citizenship IS DISTINCT FROM 'CH' THEN RETURN none; END IF;
 SELECT * INTO d FROM official_v3_at_production_private.ch_visa_publication_v4 ORDER BY decision_seq DESC LIMIT 1;
 IF NOT FOUND OR d.decision IS DISTINCT FROM 'release' OR d.recorded_at>clock_timestamp() THEN RETURN none; END IF;
 answer:=official_v3_at_production_private.read_ch_v4(p_citizenship);
 IF answer->>'status' IS DISTINCT FROM 'accepted' OR NOT EXISTS(
  SELECT 1 FROM official_v3_at_production_private.ch_visa_facts_v4 f
  JOIN official_v3_at_production_private.ch_visa_facts_v4 approved ON approved.version_id=d.approved_fact_version
  WHERE f.version_id=(answer->>'ruleVersion')::bigint AND f.version_id>=approved.version_id
  AND f.source_operation_id=d.source_operation_id AND approved.source_operation_id=d.source_operation_id)
 THEN RETURN none; END IF;
 RETURN answer;
EXCEPTION WHEN query_canceled OR OTHERS THEN RETURN none;
END $public_read$;
REVOKE ALL ON FUNCTION official_v3_at_production_private.source_evidence_ch_v4(bigint,text,integer),
 official_v3_at_production_private.source_history_ch_v4(bigint,text),
 official_v3_at_production_private.renew_ch_v4(text),official_v3_at_production_private.read_ch_v4(text),
 official_v3_at_production_private.read_published_ch_v4(text) FROM PUBLIC,anon,authenticated,service_role;

-- Same public signature, language, security mode and ACL. Only the body moves
-- from the V3 to the empty V4 publication ledger, so the answer stays unavailable.
CREATE OR REPLACE FUNCTION public.jetnity_source_bound_at_visa_v1(p_citizenship_country_code text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog
AS $visitor$
BEGIN
 IF p_citizenship_country_code IS DISTINCT FROM 'CH' THEN
  RETURN jsonb_build_object('status','unavailable','destinationCountryCode','AT');
 END IF;
 RETURN official_v3_at_production_private.read_published_ch_v4(p_citizenship_country_code);
EXCEPTION WHEN query_canceled OR OTHERS THEN
 RETURN jsonb_build_object('status','unavailable','destinationCountryCode','AT');
END $visitor$;
-- Append-only guard extension on V8. Historical pins and predicates stay.
-- catalog_status_v1 only gains the two new public Owner function names.
CREATE OR REPLACE FUNCTION official_v3_guard_private.catalog_status_v1()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
 SET jit TO 'off'
AS $function$
WITH namespaces AS (
  SELECT oid FROM pg_namespace WHERE nspname IN ('jetnity_ot_auth','official_v3_method_private','official_v3_method_api',
    'official_v3_intake_private','official_v3_intake_api','official_v3_jobs_private','official_v3_jobs_api',
    'official_v3_result_private','official_v3_result_api','official_v3_guard_private','jetnity_reporting','jetnity_cms_private','jetnity_marketing_private','jetnity_weather_private','official_v3_at_production_private')
), procs AS (
  SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
  WHERE p.pronamespace IN (SELECT oid FROM namespaces)
    OR (n.nspname='auth' AND p.proname IN ('uid','jwt','role'))
    OR (n.nspname='public' AND p.proname IN ('aktuelle_rolle','aktuelles_admin_aal2','hat_rolle_mindestens',
      'profil_kerndaten_aus_auth','profil_rollenwechsel_pruefen','rollenrang','darf_konten_verwalten',
      'profil_autoritaet_integritaet_pruefen_v1','official_v3_method_stage_draft_v1','official_v3_method_approve_v1',
      'official_v3_method_revoke_v1','official_v3_method_confirm_operation_v1','official_v3_guard_review_v1',
      'official_v3_guard_retire_v1','official_v3_guard_resume_v1','official_v3_guard_confirm_v1','official_v3_guard_alarm_status_v1','jetnity_bg1_alarm_kind_v2','admin_account_counts_v1','admin_cms_inspiration_command_v1','admin_cms_inspiration_read_v1','admin_cms_inspiration_confirm_v1','cms_inspiration_published_v1','admin_marketing_drafts_apply_v1','admin_marketing_drafts_read_v1','darf_inhalte_moderieren','reisewetter_reservieren_v1','jetnity_source_bound_at_visa_v1','official_v3_at_ch_source_approve_v3','official_v3_at_ch_source_confirm_v3','official_v3_at_ch_source_approve_v4','official_v3_at_ch_source_confirm_v4'))
), tables AS (
  SELECT c.oid,c.reltoastrelid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE c.relkind IN ('r','p') AND (c.relnamespace IN (SELECT oid FROM namespaces)
    OR n.nspname='public' AND c.relname IN ('profiles','saved_offers') OR n.nspname='auth' AND c.relname IN ('users','sessions'))
), classes AS (
  SELECT oid FROM tables UNION SELECT reltoastrelid FROM tables WHERE reltoastrelid<>0
  UNION SELECT i.indexrelid FROM pg_index i WHERE i.indrelid IN (SELECT oid FROM tables UNION SELECT reltoastrelid FROM tables)
), types AS (
  SELECT t.oid FROM pg_type t WHERE t.typnamespace IN (SELECT oid FROM namespaces)
    OR t.typrelid IN (SELECT oid FROM classes)
), objects AS (
  SELECT 'pg_namespace'::regclass::oid AS classid,oid AS objid FROM namespaces
  UNION SELECT 'pg_proc'::regclass,oid FROM procs
  UNION SELECT 'pg_class'::regclass,oid FROM classes
  UNION SELECT 'pg_type'::regclass,oid FROM types
  UNION SELECT 'pg_constraint'::regclass,c.oid FROM pg_constraint c WHERE c.conrelid IN (SELECT oid FROM tables)
  UNION SELECT 'pg_trigger'::regclass,t.oid FROM pg_trigger t WHERE t.tgrelid IN (SELECT oid FROM tables)
  UNION SELECT 'pg_policy'::regclass,p.oid FROM pg_policy p WHERE p.polrelid IN (SELECT oid FROM tables)
  UNION SELECT 'pg_attrdef'::regclass,a.oid FROM pg_attrdef a WHERE a.adrelid IN (SELECT oid FROM tables)
), protected_roles AS (
  SELECT oid FROM pg_roles WHERE rolname IN ('postgres','anon','authenticated','authenticator','service_role','supabase_auth_admin',
    'supabase_read_only_user','ot_v3_result_owner','ot_v3_result_writer','ot_v3_result_reader','ot_v3_result_verifier',
    'ot_v3_jobs_owner','ot_v3_jobs_caller','ot_v3_intake_owner','ot_v3_intake_caller','ot_v3_method_reader')
  UNION SELECT m.member FROM pg_auth_members m JOIN pg_roles r ON r.oid=m.roleid
    WHERE r.rolname IN ('ot_v3_jobs_caller','ot_v3_intake_caller','ot_v3_method_reader')
), entries(key,value) AS (
  SELECT 'namespace:'||n.oid,to_jsonb(n) FROM pg_namespace n WHERE n.oid IN (SELECT oid FROM namespaces)
  UNION ALL SELECT 'function:'||p.oid,(to_jsonb(p)-ARRAY['prosrc','probin','prosqlbody'])
    ||jsonb_build_object('definition',encode(sha256(convert_to(pg_get_functiondef(p.oid),'UTF8')),'hex'))
    FROM pg_proc p WHERE p.oid IN (SELECT oid FROM procs)
  UNION ALL SELECT 'relation:'||c.oid,to_jsonb(c)-ARRAY['relpages','reltuples','relallvisible','relfrozenxid','relminmxid']
    FROM pg_class c WHERE c.oid IN (SELECT oid FROM classes)
  UNION ALL SELECT 'attribute:'||a.attrelid||':'||a.attnum,to_jsonb(a) FROM pg_attribute a WHERE a.attrelid IN (SELECT oid FROM classes)
  UNION ALL SELECT 'type:'||t.oid,to_jsonb(t) FROM pg_type t WHERE t.oid IN (SELECT oid FROM types)
  UNION ALL SELECT 'constraint:'||c.oid,to_jsonb(c) FROM pg_constraint c WHERE c.conrelid IN (SELECT oid FROM tables)
  UNION ALL SELECT 'trigger:'||t.oid,to_jsonb(t) FROM pg_trigger t WHERE t.tgrelid IN (SELECT oid FROM tables)
  UNION ALL SELECT 'policy:'||p.oid,to_jsonb(p) FROM pg_policy p WHERE p.polrelid IN (SELECT oid FROM tables)
  UNION ALL SELECT 'default:'||a.oid,to_jsonb(a) FROM pg_attrdef a WHERE a.adrelid IN (SELECT oid FROM tables)
  UNION ALL SELECT 'index:'||i.indexrelid,to_jsonb(i) FROM pg_index i WHERE i.indexrelid IN (SELECT oid FROM classes)
  UNION ALL SELECT 'rewrite:'||r.oid,to_jsonb(r) FROM pg_rewrite r WHERE r.ev_class IN (SELECT oid FROM classes)
  UNION ALL SELECT 'inheritance:'||i.inhrelid||':'||i.inhparent,to_jsonb(i) FROM pg_inherits i
    WHERE i.inhrelid IN (SELECT oid FROM classes) OR i.inhparent IN (SELECT oid FROM classes)
  UNION ALL SELECT 'role:'||r.oid,to_jsonb(r)-'rolpassword' FROM pg_roles r WHERE r.oid IN (SELECT oid FROM protected_roles)
  UNION ALL SELECT 'membership:'||m.oid,to_jsonb(m) FROM pg_auth_members m
    WHERE m.roleid IN (SELECT oid FROM protected_roles) OR m.member IN (SELECT oid FROM protected_roles) OR m.grantor IN (SELECT oid FROM protected_roles)
  UNION ALL SELECT 'setting:'||s.setdatabase||':'||s.setrole,to_jsonb(s) FROM pg_db_role_setting s
    WHERE s.setrole IN (SELECT oid FROM protected_roles) OR s.setdatabase=(SELECT oid FROM pg_database WHERE datname=current_database())
  UNION ALL SELECT 'default_acl:'||a.oid,to_jsonb(a) FROM pg_default_acl a
    WHERE a.defaclrole IN (SELECT oid FROM protected_roles) OR a.defaclnamespace IN (SELECT oid FROM namespaces)
  UNION ALL SELECT 'database',to_jsonb(d)-ARRAY['datfrozenxid','datminmxid'] FROM pg_database d WHERE d.datname=current_database()
  UNION ALL SELECT 'dependency:'||d.classid||':'||d.objid||':'||d.objsubid||':'||d.refclassid||':'||d.refobjid||':'||d.refobjsubid||':'||d.deptype::text,to_jsonb(d)
    FROM (SELECT DISTINCT d.classid,d.objid,d.objsubid,d.refclassid,d.refobjid,d.refobjsubid,d.deptype FROM pg_depend d
      WHERE (d.classid,d.objid) IN (SELECT classid,objid FROM objects)
        OR (d.refclassid,d.refobjid) IN (SELECT classid,objid FROM objects)) d
  UNION ALL SELECT 'shared:'||d.dbid||':'||d.classid||':'||d.objid||':'||d.objsubid||':'||d.refclassid||':'||d.refobjid||':'||d.deptype::text,to_jsonb(d)
    FROM (SELECT DISTINCT d.dbid,d.classid,d.objid,d.objsubid,d.refclassid,d.refobjid,d.deptype FROM pg_shdepend d
      WHERE (d.dbid=(SELECT oid FROM pg_database WHERE datname=current_database())
        AND (d.classid,d.objid) IN (SELECT classid,objid FROM objects))
        OR (d.refclassid='pg_authid'::regclass AND d.refobjid IN (SELECT oid FROM protected_roles WHERE oid<>'postgres'::regrole))) d
  UNION ALL SELECT 'description:'||d.classoid||':'||d.objoid||':'||d.objsubid,to_jsonb(d)
    FROM pg_description d WHERE (d.classoid,d.objoid) IN (SELECT classid,objid FROM objects)
  UNION ALL SELECT 'label:'||s.classoid||':'||s.objoid||':'||s.objsubid||':'||s.provider,to_jsonb(s)
    FROM pg_seclabel s WHERE (s.classoid,s.objoid) IN (SELECT classid,objid FROM objects)
 UNION ALL SELECT 'transport:production_http_id_allocator_v4',jsonb_build_object('native',jsonb_build_object(
 'net_namespace',(SELECT to_jsonb(n) FROM pg_namespace n WHERE n.oid=to_regnamespace('net')),
 'pg_net_extension',(SELECT to_jsonb(e) FROM pg_extension e WHERE e.extname='pg_net'),
 'replication_parameter_acl',(SELECT coalesce(jsonb_agg(to_jsonb(a) ORDER BY a.oid),'[]'::pg_catalog.jsonb)
   FROM pg_parameter_acl a WHERE a.parname='session_replication_role'),
 'replication_role_settings',(SELECT coalesce(jsonb_agg(to_jsonb(s) ORDER BY s.setdatabase,s.setrole),'[]'::pg_catalog.jsonb)
   FROM pg_db_role_setting s WHERE EXISTS(SELECT 1 FROM unnest(s.setconfig) cfg WHERE cfg LIKE 'session_replication_role=%')),
 'replication_function_settings',(SELECT coalesce(jsonb_agg(to_jsonb(p)-ARRAY['prosrc','probin','prosqlbody'] ORDER BY p.oid),'[]'::pg_catalog.jsonb)
   FROM pg_proc p WHERE EXISTS(SELECT 1 FROM unnest(p.proconfig) cfg WHERE cfg LIKE 'session_replication_role=%')),
 'supautils_settings',jsonb_build_object(
   'privileged_role',current_setting('supautils.privileged_role',true),
   'privileged_role_allowed_configs',current_setting('supautils.privileged_role_allowed_configs',true)),
 'queue_relation',(SELECT to_jsonb(c)-ARRAY['relpages','reltuples','relallvisible','relfrozenxid','relminmxid']
   FROM pg_class c WHERE c.oid=to_regclass('net.http_request_queue')),
 'queue_attributes',(SELECT coalesce(jsonb_agg(to_jsonb(a) ORDER BY a.attnum),'[]'::pg_catalog.jsonb)
   FROM pg_attribute a WHERE a.attrelid=to_regclass('net.http_request_queue')),
 'queue_defaults',(SELECT coalesce(jsonb_agg(to_jsonb(d)||jsonb_build_object('expression',pg_get_expr(d.adbin,d.adrelid)) ORDER BY d.adnum),'[]'::pg_catalog.jsonb)
   FROM pg_attrdef d WHERE d.adrelid=to_regclass('net.http_request_queue')),
 'queue_constraints',(SELECT coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.oid),'[]'::pg_catalog.jsonb)
   FROM pg_constraint c WHERE c.conrelid=to_regclass('net.http_request_queue')),
 'queue_indexes',(SELECT coalesce(jsonb_agg(to_jsonb(i) ORDER BY i.indexrelid),'[]'::pg_catalog.jsonb)
   FROM pg_index i WHERE i.indrelid=to_regclass('net.http_request_queue')),
 'queue_rules',(SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.oid),'[]'::pg_catalog.jsonb)
   FROM pg_rewrite r WHERE r.ev_class=to_regclass('net.http_request_queue')),
 'queue_triggers',(SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.oid),'[]'::pg_catalog.jsonb)
   FROM pg_trigger t WHERE t.tgrelid=to_regclass('net.http_request_queue')),
 'managed_sequence_relation',(SELECT to_jsonb(c)-ARRAY['relpages','reltuples','relallvisible','relfrozenxid','relminmxid']
   FROM pg_class c WHERE c.oid=to_regclass('net.http_request_queue_id_seq')),
 'managed_sequence_parameters',(SELECT to_jsonb(s) FROM pg_sequence s
   WHERE s.seqrelid=to_regclass('net.http_request_queue_id_seq')),
 'net_functions',(SELECT coalesce(jsonb_agg((to_jsonb(p)-ARRAY['prosrc','probin','prosqlbody'])
   ||jsonb_build_object('definition',encode(sha256(convert_to(pg_get_functiondef(p.oid),'UTF8')),'hex')) ORDER BY p.oid),'[]'::pg_catalog.jsonb)
   FROM pg_proc p WHERE p.pronamespace=to_regnamespace('net') AND p.prokind IN('f','p')),
 'stored_transport_consumers',(SELECT coalesce(jsonb_agg((to_jsonb(p)-ARRAY['prosrc','probin','prosqlbody'])
   ||jsonb_build_object('definition',encode(sha256(convert_to(pg_get_functiondef(p.oid),'UTF8')),'hex')) ORDER BY p.oid),'[]'::pg_catalog.jsonb)
   FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
   WHERE p.prokind IN('f','p') AND n.nspname NOT IN('pg_catalog','information_schema','net','official_v3_guard_private','jetnity_pgnet_allocator_private')
   AND n.nspname NOT LIKE 'pg_temp%' AND n.nspname NOT LIKE 'pg_toast%'
   AND (p.prosrc ~ 'net[.]http_(get|post|delete)[[:space:]]*[(]'
     OR p.prosrc LIKE '%net.http_request_queue%'))
),'method_domain',jsonb_build_object(
 'type',(SELECT to_jsonb(t) FROM pg_type t WHERE t.oid=to_regtype('net.http_method')),
 'constraints',(SELECT coalesce(jsonb_agg(to_jsonb(c)||jsonb_build_object(
  'definition_sha256',encode(sha256(convert_to(pg_get_constraintdef(c.oid,false),'UTF8')),'hex'))
  ORDER BY c.oid),'[]'::pg_catalog.jsonb) FROM pg_constraint c WHERE c.contypid=to_regtype('net.http_method')))
,'cron_contract',(
 SELECT coalesce(jsonb_agg(jsonb_build_object(
  'jobid',j.jobid::text,'jobname',j.jobname,'schedule',j.schedule,
  'active',j.active,'database',j.database,'username',j.username,
  'command_sha256',encode(sha256(convert_to(j.command,'UTF8')),'hex'),
  'full_row_sha256',encode(sha256(convert_to(to_jsonb(j)::text,'UTF8')),'hex')
 ) ORDER BY j.jobname COLLATE "C",j.jobid),'[]'::jsonb)
 FROM (SELECT * FROM cron.job
  WHERE jobname IN('jetnity-at-production-source-collect-v1',
   'jetnity-at-production-source-enqueue-v1','jetnity-at-production-source-renew-v1',
   'jetnity-at-production-source-qualified-renew-v2',
   'jetnity-ch-de-prod-import-v1','jetnity-official-truth-production-guard-v1')
  ORDER BY jobname COLLATE "C",jobid LIMIT 6) j
),'allocator',jsonb_build_object(
 'namespace',(SELECT to_jsonb(n) FROM pg_namespace n WHERE n.oid=to_regnamespace('jetnity_pgnet_allocator_private')),
 'sequence_relation',(SELECT to_jsonb(c)-ARRAY['relpages','reltuples','relallvisible','relfrozenxid','relminmxid']
   FROM pg_class c WHERE c.oid=to_regclass('jetnity_pgnet_allocator_private.http_request_id_v1')),
 'sequence_parameters',(SELECT to_jsonb(s) FROM pg_sequence s WHERE s.seqrelid=to_regclass('jetnity_pgnet_allocator_private.http_request_id_v1')),
 'function',(SELECT (to_jsonb(p)-ARRAY['prosrc','probin','prosqlbody'])
   ||jsonb_build_object('definition',encode(sha256(convert_to(pg_get_functiondef(p.oid),'UTF8')),'hex'))
   FROM pg_proc p WHERE p.oid=to_regprocedure('jetnity_pgnet_allocator_private.assign_request_id_v1()')),
 'global_trigger',(SELECT to_jsonb(t) FROM pg_trigger t
   WHERE t.tgrelid=to_regclass('net.http_request_queue') AND t.tgname='jetnity_pgnet_request_id_v1'),
 'dependencies',(WITH owned_objects(classid,objid) AS (
   VALUES ('pg_namespace'::pg_catalog.regclass::pg_catalog.oid,to_regnamespace('jetnity_pgnet_allocator_private')::pg_catalog.oid),
    ('pg_class'::pg_catalog.regclass::pg_catalog.oid,to_regclass('jetnity_pgnet_allocator_private.http_request_id_v1')::pg_catalog.oid),
    ('pg_proc'::pg_catalog.regclass::pg_catalog.oid,to_regprocedure('jetnity_pgnet_allocator_private.assign_request_id_v1()')::pg_catalog.oid)
   UNION SELECT 'pg_trigger'::pg_catalog.regclass::pg_catalog.oid,t.oid FROM pg_trigger t
    WHERE t.tgrelid=to_regclass('net.http_request_queue') AND t.tgname='jetnity_pgnet_request_id_v1')
  SELECT coalesce(jsonb_agg(to_jsonb(d) ORDER BY d.classid,d.objid,d.objsubid,d.refclassid,d.refobjid,d.refobjsubid,d.deptype),'[]'::pg_catalog.jsonb)
  FROM pg_depend d WHERE (d.classid,d.objid) IN(SELECT * FROM owned_objects)
   OR (d.refclassid,d.refobjid) IN(SELECT * FROM owned_objects)),
 'shared_dependencies',(WITH owned_objects(classid,objid) AS (
   VALUES ('pg_namespace'::pg_catalog.regclass::pg_catalog.oid,to_regnamespace('jetnity_pgnet_allocator_private')::pg_catalog.oid),
    ('pg_class'::pg_catalog.regclass::pg_catalog.oid,to_regclass('jetnity_pgnet_allocator_private.http_request_id_v1')::pg_catalog.oid),
    ('pg_proc'::pg_catalog.regclass::pg_catalog.oid,to_regprocedure('jetnity_pgnet_allocator_private.assign_request_id_v1()')::pg_catalog.oid)
   UNION SELECT 'pg_trigger'::pg_catalog.regclass::pg_catalog.oid,t.oid FROM pg_trigger t
    WHERE t.tgrelid=to_regclass('net.http_request_queue') AND t.tgname='jetnity_pgnet_request_id_v1')
  SELECT coalesce(jsonb_agg(to_jsonb(d) ORDER BY d.dbid,d.classid,d.objid,d.objsubid,d.refclassid,d.refobjid,d.deptype),'[]'::pg_catalog.jsonb)
  FROM pg_shdepend d WHERE d.dbid=(SELECT oid FROM pg_database WHERE datname=current_database())
   AND (d.classid,d.objid) IN(SELECT * FROM owned_objects))
))
)
SELECT jsonb_object_agg_unique(key,value) FROM entries
$function$
;
CREATE OR REPLACE FUNCTION official_v3_guard_private.assert_catalog_v1()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE at_source_v6 official_v3_guard_private.bg1_prod_ch_at_source_v6%ROWTYPE;
 ch_at_v5 official_v3_guard_private.bg1_prod_ch_at_qualified_v5%ROWTYPE;
 allocator_v4 official_v3_guard_private.bg1_production_http_allocator_v4%ROWTYPE;
 optimized official_v3_guard_private.query_cost_baseline_v1%ROWTYPE;
 bg1_v3 official_v3_guard_private.bg1_transient_baseline_v3%ROWTYPE;
 switch_v2 official_v3_guard_private.at_batch_switch_baseline_v2%ROWTYPE;
 at_prod official_v3_guard_private.at_source_monitor_baseline_v1%ROWTYPE;
 weather official_v3_guard_private.weather_quota_baseline_v1%ROWTYPE;
  offers official_v3_guard_private.saved_offers_baseline_v1%ROWTYPE;
  admin official_v3_guard_private.admin_runtime_baseline_v1%ROWTYPE;
  predecessor official_v3_guard_private.status_baseline_v1%ROWTYPE;
  rolling official_v3_guard_private.rolling_quota_baseline_v1%ROWTYPE; old_baselines jsonb;
  stage3_v8 official_v3_guard_private.bg1_prod_ch_at_stage3_v8%ROWTYPE;
  source_v10 official_v3_guard_private.bg1_prod_ch_at_source_v10%ROWTYPE;
BEGIN
  IF pg_catalog.current_setting('session_replication_role') NOT IN('origin','local') THEN
    RAISE EXCEPTION 'bg1 transport session context unavailable' USING ERRCODE='P7905'; END IF;
  SELECT * INTO STRICT at_source_v6 FROM official_v3_guard_private.bg1_prod_ch_at_source_v6 WHERE singleton;
  SELECT * INTO STRICT stage3_v8 FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 WHERE singleton;
  SELECT * INTO STRICT source_v10 FROM official_v3_guard_private.bg1_prod_ch_at_source_v10 WHERE singleton;
  SELECT * INTO STRICT ch_at_v5 FROM official_v3_guard_private.bg1_prod_ch_at_qualified_v5 WHERE singleton;
  SELECT * INTO STRICT allocator_v4 FROM official_v3_guard_private.bg1_production_http_allocator_v4 WHERE singleton;
  SELECT * INTO STRICT optimized FROM official_v3_guard_private.query_cost_baseline_v1 WHERE singleton;
  SELECT * INTO STRICT bg1_v3 FROM official_v3_guard_private.bg1_transient_baseline_v3 WHERE singleton;
  SELECT * INTO STRICT weather FROM official_v3_guard_private.weather_quota_baseline_v1 WHERE singleton;
  SELECT * INTO STRICT at_prod FROM official_v3_guard_private.at_source_monitor_baseline_v1 WHERE singleton;
  SELECT * INTO STRICT switch_v2 FROM official_v3_guard_private.at_batch_switch_baseline_v2 WHERE singleton;
  SELECT * INTO STRICT offers FROM official_v3_guard_private.saved_offers_baseline_v1 WHERE singleton;
  SELECT * INTO STRICT admin FROM official_v3_guard_private.admin_runtime_baseline_v1 WHERE singleton;
  SELECT * INTO STRICT predecessor FROM official_v3_guard_private.status_baseline_v1 WHERE singleton;
  SELECT * INTO STRICT rolling FROM official_v3_guard_private.rolling_quota_baseline_v1 WHERE singleton;
  SELECT jsonb_agg(to_jsonb(b)||jsonb_build_object('installed_at',extract(epoch FROM b.installed_at)) ORDER BY b.component COLLATE "C")
    INTO old_baselines FROM official_v3_guard_private.baselines_v1 b;
  IF jsonb_array_length(old_baselines) IS DISTINCT FROM 3
    OR predecessor.provider_digest<>'9edecdaad322ca8beceabac8a7d09962167ad3c7beba655531583a8bc2fdf62e'
    OR predecessor.predecessor_catalog_digest IS DISTINCT FROM (SELECT encode(sha256(convert_to(catalog::text,'UTF8')),'hex')
      FROM official_v3_guard_private.baselines_v1 WHERE component='all')
    OR predecessor.predecessor_baselines_digest IS DISTINCT FROM encode(sha256(convert_to(old_baselines::text,'UTF8')),'hex')
    OR rolling.predecessor_provider_digest<>'ac8612bde7fb4b418ee7df565e388fa52bf2b1db22cf2035393b5854151e5ddc'
    OR rolling.predecessor_catalog_digest IS DISTINCT FROM encode(sha256(convert_to(predecessor.catalog::text,'UTF8')),'hex')
    OR rolling.predecessor_status_digest IS DISTINCT FROM encode(sha256(convert_to((to_jsonb(predecessor)
      ||jsonb_build_object('proof_not_before',extract(epoch FROM predecessor.proof_not_before)))::text,'UTF8')),'hex')
    OR rolling.policy IS DISTINCT FROM (SELECT to_jsonb(p)||jsonb_build_object('installed_at',extract(epoch FROM p.installed_at))
      FROM official_v3_jobs_private.rolling_policy_v2 p)
    OR admin.predecessor_provider_digest<>'2804ccfd293752a9c4a7cb3259e71940d02c5019e89ee987ffd7d37c1da7ac4a'
    OR admin.definition_digest<>'7bb12b91b5932e772c48e4aa87787e9f7b05badd405035ed78462e9517b3f6de'
    OR admin.predecessor_catalog_digest IS DISTINCT FROM encode(sha256(convert_to(rolling.catalog::text,'UTF8')),'hex')
    OR admin.predecessor_rolling_digest IS DISTINCT FROM encode(sha256(convert_to((to_jsonb(rolling)||jsonb_build_object('proof_not_before',extract(epoch FROM rolling.proof_not_before)))::text,'UTF8')),'hex')
    OR offers.migration_blob IS DISTINCT FROM '667766f5455ff2460f4eb56f04c7a62c84ca9e05'
    OR offers.predecessor_catalog_digest IS DISTINCT FROM encode(sha256(convert_to(admin.catalog::text,'UTF8')),'hex')
    OR offers.predecessor_admin_digest IS DISTINCT FROM encode(sha256(convert_to((to_jsonb(admin)||jsonb_build_object('proof_not_before',extract(epoch FROM admin.proof_not_before)))::text,'UTF8')),'hex')
    OR weather.candidate_sha256 IS DISTINCT FROM '9cea63adc4f9bfbdc2bac0bb3a7a48da4dbf5aa83db971a3de47ff5c1d01f7ae'
    OR weather.predecessor_sha256 IS DISTINCT FROM encode(sha256(convert_to((to_jsonb(offers)||jsonb_build_object('proof_not_before',extract(epoch FROM offers.proof_not_before)))::text,'UTF8')),'hex')
    OR at_prod.predecessor_catalog_digest IS DISTINCT FROM encode(sha256(convert_to(weather.catalog::text,'UTF8')),'hex')
    OR at_prod.predecessor_weather_digest IS DISTINCT FROM encode(sha256(convert_to((to_jsonb(weather)||jsonb_build_object('proof_not_before',extract(epoch FROM weather.proof_not_before)))::text,'UTF8')),'hex')
    OR switch_v2.predecessor_catalog_digest IS DISTINCT FROM
      encode(sha256(convert_to(at_prod.catalog::text,'UTF8')),'hex')
    OR switch_v2.predecessor_baseline_digest IS DISTINCT FROM
      encode(sha256(convert_to((to_jsonb(at_prod)||jsonb_build_object(
        'proof_not_before',extract(epoch FROM at_prod.proof_not_before)))::text,'UTF8')),'hex')
    OR switch_v2.required_generation<=at_prod.required_generation
    OR switch_v2.proof_not_before<at_prod.proof_not_before
    OR bg1_v3.predecessor_catalog_digest IS DISTINCT FROM encode(sha256(convert_to(switch_v2.catalog::text,'UTF8')),'hex')
 OR bg1_v3.predecessor_baseline_digest IS DISTINCT FROM encode(sha256(convert_to((to_jsonb(switch_v2)||jsonb_build_object('proof_not_before',extract(epoch FROM switch_v2.proof_not_before)))::text,'UTF8')),'hex')
 OR bg1_v3.required_generation<=switch_v2.required_generation OR bg1_v3.proof_not_before<=switch_v2.proof_not_before
 OR optimized.algorithm IS DISTINCT FROM 'jsonb_unique_narrow_dependency_distinct_v1'
 OR optimized.predecessor_catalog_digest IS DISTINCT FROM encode(sha256(convert_to(bg1_v3.catalog::text,'UTF8')),'hex')
 OR optimized.predecessor_baseline_digest IS DISTINCT FROM encode(sha256(convert_to((to_jsonb(bg1_v3)
   ||jsonb_build_object('proof_not_before',extract(epoch FROM bg1_v3.proof_not_before)))::text,'UTF8')),'hex')
 OR encode(sha256(convert_to(bg1_v3.catalog::text,'UTF8')),'hex')<>'7b9418dfeec3bb21d0c23f8689c8e19c2151a1a4d11901c727980373e30eab9e'
 OR encode(sha256(convert_to(optimized.catalog::text,'UTF8')),'hex')<>'ef4dcbe4d5c17bcdc339ef159a8fe26f352dbc8057943bc035ed3b79340e2a24'
 OR allocator_v4.predecessor_catalog_digest IS DISTINCT FROM encode(sha256(convert_to(optimized.catalog::text,'UTF8')),'hex')
 OR allocator_v4.predecessor_baseline_digest IS DISTINCT FROM encode(sha256(convert_to(to_jsonb(optimized)::text,'UTF8')),'hex')
 OR allocator_v4.required_generation<=bg1_v3.required_generation
 OR allocator_v4.proof_not_before<=bg1_v3.proof_not_before
 OR allocator_v4.publisher_function_digest IS DISTINCT FROM encode(sha256(convert_to(pg_get_functiondef('official_v3_at_production_private.renew_ch_v1()'::pg_catalog.regprocedure),'UTF8')),'hex')
 OR allocator_v4.transport_metadata_digest IS DISTINCT FROM encode(sha256(convert_to(allocator_v4.transport_metadata::text,'UTF8')),'hex')
 OR allocator_v4.transport_metadata IS DISTINCT FROM (allocator_v4.catalog->'transport:production_http_id_allocator_v4')
 OR ch_at_v5.predecessor_catalog_digest IS DISTINCT FROM encode(sha256(convert_to(allocator_v4.catalog::text,'UTF8')),'hex')
 OR ch_at_v5.predecessor_baseline_digest IS DISTINCT FROM encode(sha256(convert_to((to_jsonb(allocator_v4)
       ||jsonb_build_object('proof_not_before',extract(epoch FROM allocator_v4.proof_not_before)))::text,'UTF8')),'hex')
 OR ch_at_v5.required_generation<=allocator_v4.required_generation
 OR ch_at_v5.proof_not_before<=allocator_v4.proof_not_before
 OR ch_at_v5.qualified_source_digest IS DISTINCT FROM (
    SELECT encode(sha256(convert_to(string_agg(source_id||':'||accepted_sha||':'||accepted_bytes::text||':'||
      expected_watch_state,'|' ORDER BY source_id COLLATE "C"),'UTF8')),'hex')
    FROM official_v3_at_production_private.ch_source_qualifications_v2)
 OR (SELECT count(*) FROM official_v3_at_production_private.ch_source_qualifications_v2)<>3
 OR at_source_v6.predecessor_catalog_digest IS DISTINCT FROM
   encode(sha256(convert_to(ch_at_v5.catalog::text,'UTF8')),'hex')
 OR at_source_v6.predecessor_baseline_digest IS DISTINCT FROM
   encode(sha256(convert_to((to_jsonb(ch_at_v5)||
       jsonb_build_object('proof_not_before',extract(epoch FROM ch_at_v5.proof_not_before)))::text,'UTF8')),'hex')
 OR at_source_v6.source_digest IS DISTINCT FROM
    (SELECT encode(sha256(convert_to(string_agg(source_id||':'||original_sha||':'||
       original_bytes::text,'|' ORDER BY source_id COLLATE "C"),'UTF8')),'hex')
     FROM official_v3_at_production_private.ch_source_qualifications_v3)
 OR at_source_v6.required_generation<=ch_at_v5.required_generation
 OR at_source_v6.proof_not_before<=ch_at_v5.proof_not_before
 OR (SELECT count(*) FROM official_v3_at_production_private.ch_source_qualifications_v3)<>3
 OR (SELECT count(*) FROM official_v3_at_production_private.ch_source_originals_v3)<>3
 OR stage3_v8.predecessor_catalog_digest IS DISTINCT FROM
   encode(sha256(convert_to(at_source_v6.catalog::text,'UTF8')),'hex')
 OR stage3_v8.predecessor_baseline_digest IS DISTINCT FROM
   encode(sha256(convert_to((to_jsonb(at_source_v6)||
       jsonb_build_object('proof_not_before',extract(epoch FROM at_source_v6.proof_not_before)))::text,'UTF8')),'hex')
 OR stage3_v8.required_generation<=at_source_v6.required_generation
 OR stage3_v8.proof_not_before<=at_source_v6.proof_not_before
 OR stage3_v8.source_digest IS DISTINCT FROM at_source_v6.source_digest
 OR to_regclass('official_v3_guard_private.bg1_prod_ch_at_source_rollback_v7') IS NOT NULL
 OR source_v10.predecessor_catalog_digest IS DISTINCT FROM
   encode(sha256(convert_to(stage3_v8.catalog::text,'UTF8')),'hex')
 OR source_v10.predecessor_baseline_digest IS DISTINCT FROM
   encode(sha256(convert_to((to_jsonb(stage3_v8)||
       jsonb_build_object('proof_not_before',extract(epoch FROM stage3_v8.proof_not_before)))::text,'UTF8')),'hex')
 OR source_v10.required_generation<=stage3_v8.required_generation
 OR source_v10.proof_not_before<=stage3_v8.proof_not_before
 OR source_v10.source_digest IS DISTINCT FROM
    (SELECT encode(sha256(convert_to(string_agg(source_id||':'||original_sha||':'||
       original_bytes::text,'|' ORDER BY source_id COLLATE "C"),'UTF8')),'hex')
     FROM official_v3_at_production_private.ch_source_qualifications_v4)
 OR (SELECT count(*) FROM official_v3_at_production_private.ch_source_qualifications_v4)<>3
 OR source_v10.catalog IS DISTINCT FROM official_v3_guard_private.catalog_status_v1() THEN
    RAISE EXCEPTION 'production rolling protected catalog changed' USING ERRCODE='P7905'; END IF;
END $function$
;
CREATE OR REPLACE FUNCTION official_v3_guard_private.require_open_v1()
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE s official_v3_guard_private.state_v1%ROWTYPE; instant timestamptz;
  required_proof bigint; earliest_proof timestamptz;
BEGIN
  IF pg_catalog.current_setting('session_replication_role') NOT IN('origin','local') THEN
    RAISE EXCEPTION 'bg1 transport session context unavailable' USING ERRCODE='P7902'; END IF;
  SELECT * INTO s FROM official_v3_guard_private.state_v1 WHERE singleton FOR SHARE;
  instant:=clock_timestamp();
  IF NOT FOUND OR s.generation=0 OR s.incident_generation<>s.resumed_generation
    OR instant<s.last_observed OR instant<s.last_finished OR instant>=s.valid_until
    OR s.last_finished>s.last_started+interval '30 seconds' OR s.valid_until<>s.last_due+interval '5 minutes 30 seconds' THEN
    RAISE EXCEPTION 'bg1 integrity unavailable' USING ERRCODE='P7902'; END IF;
  SELECT greatest(switch_v2.required_generation,at_prod.required_generation,weather.required_generation,offers.required_generation,a.required_generation,q.required_generation,b.required_generation),greatest(switch_v2.proof_not_before,at_prod.proof_not_before,weather.proof_not_before,offers.proof_not_before,a.proof_not_before,q.proof_not_before,b.proof_not_before)
    INTO STRICT required_proof,earliest_proof FROM official_v3_guard_private.rolling_quota_baseline_v1 q
      CROSS JOIN official_v3_guard_private.status_baseline_v1 b CROSS JOIN official_v3_guard_private.admin_runtime_baseline_v1 a CROSS JOIN official_v3_guard_private.saved_offers_baseline_v1 offers CROSS JOIN official_v3_guard_private.weather_quota_baseline_v1 weather CROSS JOIN official_v3_guard_private.at_source_monitor_baseline_v1 at_prod CROSS JOIN official_v3_guard_private.at_batch_switch_baseline_v2 switch_v2 WHERE at_prod.singleton AND switch_v2.singleton AND weather.singleton AND q.singleton AND b.singleton AND a.singleton AND offers.singleton;
  SELECT greatest(required_proof,v.required_generation),greatest(earliest_proof,v.proof_not_before)
    INTO STRICT required_proof,earliest_proof
    FROM official_v3_guard_private.bg1_transient_baseline_v3 v WHERE v.singleton;
  SELECT greatest(required_proof,v.required_generation),greatest(earliest_proof,v.proof_not_before)
    INTO STRICT required_proof,earliest_proof FROM official_v3_guard_private.bg1_production_http_allocator_v4 v WHERE v.singleton;
  SELECT greatest(required_proof,v.required_generation),greatest(earliest_proof,v.proof_not_before)
    INTO STRICT required_proof,earliest_proof FROM official_v3_guard_private.bg1_prod_ch_at_qualified_v5 v WHERE v.singleton;
  SELECT greatest(required_proof,v.required_generation),greatest(earliest_proof,v.proof_not_before)
    INTO STRICT required_proof,earliest_proof
    FROM official_v3_guard_private.bg1_prod_ch_at_source_v6 v WHERE v.singleton;
  SELECT greatest(required_proof,v.required_generation),greatest(earliest_proof,v.proof_not_before)
    INTO STRICT required_proof,earliest_proof
    FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 v WHERE v.singleton;
  SELECT greatest(required_proof,v.required_generation),greatest(earliest_proof,v.proof_not_before)
    INTO STRICT required_proof,earliest_proof
    FROM official_v3_guard_private.bg1_prod_ch_at_source_v10 v WHERE v.singleton;
  IF to_regclass('official_v3_guard_private.bg1_prod_ch_at_source_rollback_v7') IS NOT NULL THEN
    RAISE EXCEPTION 'bg1 integrity unavailable' USING ERRCODE='P7902'; END IF;
  IF s.generation<required_proof OR s.last_proof_started<earliest_proof OR instant<earliest_proof
    OR NOT EXISTS(SELECT 1 FROM official_v3_guard_private.runs_v1 run WHERE run.outcome='complete' AND run.generation=s.generation
      AND run.due_at=s.last_due AND run.started_at=s.last_started AND run.proof_started_at=s.last_proof_started AND run.finished_at=s.last_finished) THEN
    RAISE EXCEPTION 'bg1 recovery fresh full proof required' USING ERRCODE='P7902'; END IF;
  RETURN s.incident_generation;
END $function$
;
CREATE OR REPLACE FUNCTION public.official_v3_guard_alarm_status_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE required_proof bigint; earliest_proof timestamptz; current_state official_v3_guard_private.state_v1%ROWTYPE;
  unavailable_value jsonb:=jsonb_build_object('schema',1,'status','unavailable');
BEGIN
  IF pg_catalog.current_setting('session_replication_role') NOT IN('origin','local') THEN RETURN unavailable_value; END IF;
  IF official_v3_guard_private.alarm_status_v1() IS DISTINCT FROM jsonb_build_object('schema',1,'status','current') THEN RETURN unavailable_value; END IF;
  SELECT greatest(switch_v2.required_generation,at_prod.required_generation,weather.required_generation,offers.required_generation,a.required_generation,q.required_generation,b.required_generation),greatest(switch_v2.proof_not_before,at_prod.proof_not_before,weather.proof_not_before,offers.proof_not_before,a.proof_not_before,q.proof_not_before,b.proof_not_before)
    INTO STRICT required_proof,earliest_proof FROM official_v3_guard_private.rolling_quota_baseline_v1 q
      CROSS JOIN official_v3_guard_private.status_baseline_v1 b CROSS JOIN official_v3_guard_private.admin_runtime_baseline_v1 a CROSS JOIN official_v3_guard_private.saved_offers_baseline_v1 offers CROSS JOIN official_v3_guard_private.weather_quota_baseline_v1 weather CROSS JOIN official_v3_guard_private.at_source_monitor_baseline_v1 at_prod CROSS JOIN official_v3_guard_private.at_batch_switch_baseline_v2 switch_v2 WHERE at_prod.singleton AND switch_v2.singleton AND weather.singleton AND q.singleton AND b.singleton AND a.singleton AND offers.singleton;
  SELECT * INTO STRICT current_state FROM official_v3_guard_private.state_v1 WHERE singleton;
  SELECT greatest(required_proof,v.required_generation),greatest(earliest_proof,v.proof_not_before)
    INTO STRICT required_proof,earliest_proof
    FROM official_v3_guard_private.bg1_transient_baseline_v3 v WHERE v.singleton;
  SELECT greatest(required_proof,v.required_generation),greatest(earliest_proof,v.proof_not_before)
    INTO STRICT required_proof,earliest_proof FROM official_v3_guard_private.bg1_production_http_allocator_v4 v WHERE v.singleton;
  SELECT greatest(required_proof,v.required_generation),greatest(earliest_proof,v.proof_not_before)
    INTO STRICT required_proof,earliest_proof
    FROM official_v3_guard_private.bg1_prod_ch_at_source_v6 v WHERE v.singleton;
  SELECT greatest(required_proof,v.required_generation),greatest(earliest_proof,v.proof_not_before)
    INTO STRICT required_proof,earliest_proof
    FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 v WHERE v.singleton;
  SELECT greatest(required_proof,v.required_generation),greatest(earliest_proof,v.proof_not_before)
    INTO STRICT required_proof,earliest_proof
    FROM official_v3_guard_private.bg1_prod_ch_at_source_v10 v WHERE v.singleton;
  IF to_regclass('official_v3_guard_private.bg1_prod_ch_at_source_rollback_v7') IS NOT NULL
  OR current_state.generation<required_proof OR current_state.last_proof_started<earliest_proof
    OR current_state.incident_generation<>current_state.resumed_generation
    OR current_state.last_finished>current_state.last_started+interval '30 seconds'
    OR current_state.valid_until<>current_state.last_due+interval '5 minutes 30 seconds'
    OR NOT EXISTS(SELECT 1 FROM official_v3_guard_private.runs_v1 run
      WHERE run.due_at=current_state.last_due AND run.outcome='complete' AND run.generation=current_state.generation
        AND run.started_at=current_state.last_started AND run.proof_started_at=current_state.last_proof_started AND run.finished_at=current_state.last_finished)
    OR clock_timestamp()<greatest(current_state.last_observed,current_state.last_finished,earliest_proof)
    OR clock_timestamp()>=current_state.valid_until THEN RETURN unavailable_value; END IF;
  RETURN jsonb_build_object('schema',1,'status','current');
EXCEPTION WHEN query_canceled OR OTHERS THEN RETURN unavailable_value;
END $function$
;
-- Every catalog difference must belong to this package. Uses the installed
-- Stage 3 key helper, so no new persistent helper function is needed.
DO $v4_delta$
DECLARE pre jsonb; post jsonb; k text; own oid[]; rels oid[]; funcs oid[]; replaced text[];
BEGIN
 SELECT catalog INTO STRICT pre FROM at_source_v4_before;
 post:=official_v3_guard_private.catalog_status_v1();
 SELECT array_agg(name::regclass::oid) INTO STRICT rels FROM unnest(ARRAY[
  'official_v3_guard_private.bg1_prod_ch_at_source_v10',
  'official_v3_at_production_private.ch_source_qualifications_v4',
  'official_v3_at_production_private.ch_source_owner_decisions_v4',
  'official_v3_at_production_private.ch_renewal_go_v4',
  'official_v3_at_production_private.ch_visa_facts_v4',
  'official_v3_at_production_private.ch_visa_publication_v4',
  'official_v3_at_production_private.ch_visa_publication_v4_decision_seq_seq']::text[]) AS name;
 SELECT array_agg(name::regprocedure::oid) INTO STRICT funcs FROM unnest(ARRAY[
  'official_v3_at_production_private.source_method_ch_v4()',
  'official_v3_at_production_private.source_fresh_ch_v4(timestamptz,timestamptz)',
  'official_v3_at_production_private.batch_qualified_ch_v4(bigint)',
  'official_v3_at_production_private.source_evidence_ch_v4(bigint,text,integer)',
  'official_v3_at_production_private.source_history_ch_v4(bigint,text)',
  'official_v3_at_production_private.renew_ch_v4(text)',
  'official_v3_at_production_private.read_ch_v4(text)',
  'official_v3_at_production_private.read_published_ch_v4(text)',
  'public.official_v3_at_ch_source_approve_v4(text,text,integer)',
  'public.official_v3_at_ch_source_confirm_v4(text,text)']::text[]) AS name;
 SELECT array_agg('function:'||name::regprocedure::oid::text) INTO STRICT replaced FROM unnest(ARRAY[
  'official_v3_guard_private.catalog_status_v1()',
  'official_v3_guard_private.assert_catalog_v1()',
  'official_v3_guard_private.require_open_v1()',
  'public.official_v3_guard_alarm_status_v1()',
  'public.jetnity_source_bound_at_visa_v1(text)']::text[]) AS name;
 rels:=rels||coalesce((SELECT array_agg(reltoastrelid) FROM pg_class WHERE oid=ANY(rels) AND reltoastrelid<>0),ARRAY[]::oid[]);
 rels:=rels||coalesce((SELECT array_agg(indexrelid) FROM pg_index WHERE indrelid=ANY(rels)),ARRAY[]::oid[]);
 SELECT array_agg(id) INTO STRICT own FROM (
  SELECT unnest(rels||funcs) AS id
  UNION SELECT oid FROM pg_type WHERE typrelid=ANY(rels)
  UNION SELECT typarray FROM pg_type WHERE typrelid=ANY(rels) AND typarray<>0
  UNION SELECT oid FROM pg_constraint WHERE conrelid=ANY(rels)
  UNION SELECT oid FROM pg_policy WHERE polrelid=ANY(rels)
  UNION SELECT oid FROM pg_attrdef WHERE adrelid=ANY(rels)
  UNION SELECT t.oid FROM pg_trigger t WHERE t.tgrelid=ANY(rels)
   OR t.tgisinternal AND t.tgconstraint IN (SELECT c.oid FROM pg_constraint c WHERE c.contype='f' AND c.conrelid=ANY(rels))
 ) AS owned;
 FOR k IN SELECT key FROM jsonb_object_keys(pre) AS key WHERE NOT post ? key LOOP
  RAISE EXCEPTION 'AT_SOURCE_V4_FOREIGN_CATALOG_DRIFT removed %',k USING ERRCODE='P7996';
 END LOOP;
 FOR k IN SELECT key FROM jsonb_object_keys(post) AS key WHERE NOT pre ? key LOOP
  IF official_v3_guard_private.stage3_added_key_allowed_v1(k,own) IS DISTINCT FROM true
  THEN RAISE EXCEPTION 'AT_SOURCE_V4_FOREIGN_CATALOG_DRIFT added %',k USING ERRCODE='P7996'; END IF;
 END LOOP;
 FOR k IN SELECT e.key FROM jsonb_each(post) e WHERE pre ? e.key AND e.value IS DISTINCT FROM pre->e.key LOOP
  IF k=ANY(replaced) AND (post->k)-'definition'=(pre->k)-'definition' THEN CONTINUE; END IF;
  -- A new foreign key may only switch relhastriggers on its referenced table.
  IF k~'^relation:[0-9]+$' AND (post->k)-'relhastriggers'=(pre->k)-'relhastriggers'
  AND EXISTS(SELECT 1 FROM pg_constraint c WHERE c.contype='f' AND c.conrelid=ANY(rels)
   AND c.confrelid=substring(k from '^relation:([0-9]+)$')::oid) THEN CONTINUE; END IF;
  RAISE EXCEPTION 'AT_SOURCE_V4_FOREIGN_CATALOG_DRIFT changed %',k USING ERRCODE='P7996';
 END LOOP;
END $v4_delta$;
INSERT INTO official_v3_guard_private.bg1_prod_ch_at_source_v10(
 singleton,predecessor_catalog_digest,predecessor_baseline_digest,
 source_digest,required_generation,proof_not_before,catalog)
SELECT true,
 encode(sha256(convert_to(v8.catalog::text,'UTF8')),'hex'),
 encode(sha256(convert_to((to_jsonb(v8)||
  jsonb_build_object('proof_not_before',extract(epoch FROM v8.proof_not_before)))::text,'UTF8')),'hex'),
 (SELECT encode(sha256(convert_to(string_agg(source_id||':'||original_sha||':'||
   original_bytes::text,'|' ORDER BY source_id COLLATE "C"),'UTF8')),'hex')
  FROM official_v3_at_production_private.ch_source_qualifications_v4),
 greatest(v8.required_generation,s.generation)+1,clock_timestamp(),official_v3_guard_private.catalog_status_v1()
FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 v8
CROSS JOIN official_v3_guard_private.state_v1 s
WHERE v8.singleton AND s.singleton;
DO $v4_close$
DECLARE n text;
BEGIN
 IF (SELECT history FROM at_source_v4_before) IS DISTINCT FROM (SELECT encode(sha256(convert_to(concat_ws('#',
  (SELECT string_agg(to_jsonb(t)::text,'|' ORDER BY t.source_id COLLATE "C") FROM official_v3_at_production_private.ch_source_qualifications_v2 t),
  (SELECT string_agg(to_jsonb(t)::text,'|' ORDER BY t.source_id COLLATE "C") FROM official_v3_at_production_private.ch_source_qualifications_v3 t),
  (SELECT string_agg(t.source_id||':'||t.raw_sha,'|' ORDER BY t.source_id COLLATE "C") FROM official_v3_at_production_private.ch_source_originals_v3 t),
  (SELECT string_agg(to_jsonb(t)::text,'|' ORDER BY t.operation_id COLLATE "C") FROM official_v3_at_production_private.ch_source_owner_decisions_v3 t),
  (SELECT count(*)::text||':'||coalesce(max(version_id),0)::text FROM official_v3_at_production_private.ch_visa_facts_v1),
  (SELECT count(*)::text||':'||coalesce(max(version_id),0)::text FROM official_v3_at_production_private.ch_visa_facts_v2),
  (SELECT count(*)::text||':'||coalesce(max(version_id),0)::text FROM official_v3_at_production_private.ch_visa_facts_v3),
  (SELECT count(*)::text||':'||coalesce(max(decision_seq),0)::text FROM official_v3_at_production_private.ch_visa_publication_v3),
  (SELECT string_agg(to_jsonb(t)::text,'|' ORDER BY t.method_id COLLATE "C") FROM official_v3_method_private.heads_v1 t),
  (SELECT string_agg(to_jsonb(t)::text,'|' ORDER BY t.jobid) FROM cron.job t)
 ),'UTF8')),'hex'))
 THEN RAISE EXCEPTION 'AT_SOURCE_V4_HISTORY_DRIFT' USING ERRCODE='P7996'; END IF;
 IF (SELECT count(*) FROM official_v3_guard_private.bg1_prod_ch_at_source_v10)<>1
 OR (SELECT count(*) FROM official_v3_at_production_private.ch_source_qualifications_v4)<>3
 OR EXISTS(SELECT 1 FROM official_v3_at_production_private.ch_source_owner_decisions_v4)
 OR EXISTS(SELECT 1 FROM official_v3_at_production_private.ch_renewal_go_v4)
 OR EXISTS(SELECT 1 FROM official_v3_at_production_private.ch_visa_facts_v4)
 OR EXISTS(SELECT 1 FROM official_v3_at_production_private.ch_visa_publication_v4)
 OR public.jetnity_source_bound_at_visa_v1('CH')->>'status' IS DISTINCT FROM 'unavailable'
 THEN RAISE EXCEPTION 'AT_SOURCE_V4_NOT_CLOSED' USING ERRCODE='P7996'; END IF;
 FOREACH n IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
  IF EXISTS(SELECT 1 FROM pg_class c WHERE c.relnamespace IN ('official_v3_at_production_private'::regnamespace,'official_v3_guard_private'::regnamespace)
    AND c.relname IN ('ch_source_qualifications_v4','ch_source_owner_decisions_v4','ch_renewal_go_v4','ch_visa_facts_v4','ch_visa_publication_v4','bg1_prod_ch_at_source_v10')
    AND (has_table_privilege(n,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') OR NOT c.relrowsecurity OR NOT c.relforcerowsecurity))
  OR has_function_privilege(n,'official_v3_at_production_private.renew_ch_v4(text)','EXECUTE')
  OR has_function_privilege(n,'official_v3_at_production_private.read_ch_v4(text)','EXECUTE')
  OR has_function_privilege(n,'official_v3_at_production_private.read_published_ch_v4(text)','EXECUTE')
  OR has_function_privilege(n,'public.official_v3_at_ch_source_approve_v4(text,text,integer)','EXECUTE') IS DISTINCT FROM (n='authenticated')
  OR has_function_privilege(n,'public.official_v3_at_ch_source_confirm_v4(text,text)','EXECUTE') IS DISTINCT FROM (n='authenticated')
  THEN RAISE EXCEPTION 'AT_SOURCE_V4_ACL_DRIFT %',n USING ERRCODE='P7996'; END IF;
 END LOOP;
 PERFORM official_v3_guard_private.assert_catalog_v1();
 -- Only a new natural full proof after the commit may open the guard again.
 BEGIN
  PERFORM official_v3_guard_private.require_open_v1();
  RAISE EXCEPTION 'AT_SOURCE_V4_PREMATURE_GUARD_OPEN' USING ERRCODE='P7996';
 EXCEPTION WHEN SQLSTATE 'P7902' THEN NULL;
 END;
 IF public.official_v3_guard_alarm_status_v1()->>'status' IS DISTINCT FROM 'unavailable'
 THEN RAISE EXCEPTION 'AT_SOURCE_V4_PREMATURE_ALARM_CURRENT' USING ERRCODE='P7996'; END IF;
END $v4_close$;
ROLLBACK;
DO $v4_probe_clean$
BEGIN
 IF to_regclass('official_v3_guard_private.bg1_prod_ch_at_source_v10') IS NOT NULL
 OR to_regclass('official_v3_at_production_private.ch_source_qualifications_v4') IS NOT NULL
 OR to_regprocedure('public.official_v3_at_ch_source_approve_v4(text,text,integer)') IS NOT NULL
 THEN RAISE EXCEPTION 'AT_SOURCE_V4_ROLLBACK_LEAK' USING ERRCODE='P7996'; END IF;
END $v4_probe_clean$;
SELECT 'AT_SOURCE_V4_ROLLBACK_PROBE_CLEAN' AS proof;
