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
 semantic_scope text NOT NULL DEFAULT '@SEMANTIC_SCOPE@'
  CHECK(semantic_scope='@SEMANTIC_SCOPE@'),
 approved_origin text NOT NULL DEFAULT 'OWNER_MA1_REV3_AND_CH_AT_SOURCE_V4_AND_EXPLICIT_RENEWAL_GO'
  CHECK(approved_origin='OWNER_MA1_REV3_AND_CH_AT_SOURCE_V4_AND_EXPLICIT_RENEWAL_GO'),
 CHECK(source_checked_at<=verified_at AND verified_at<expires_at
  AND expires_at<=verified_at+interval '1 hour' AND expires_at<=source_checked_at+interval '@PRIMARY_MAX_AGE_SECONDS@ seconds')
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
 until_at:=least(instant_at+interval '1 hour',checked+interval '@PRIMARY_MAX_AGE_SECONDS@ seconds','2027-12-23T00:00:00Z'::timestamptz);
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
