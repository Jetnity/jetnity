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
 semantic_scope text NOT NULL DEFAULT '@SEMANTIC_SCOPE@'
  CHECK(semantic_scope='@SEMANTIC_SCOPE@'),
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 CONSTRAINT ch_source_qualifications_v4_december_pin CHECK((source_id,original_sha,original_bytes) IN (
@DECEMBER_PINS@)),
 CONSTRAINT ch_source_qualifications_v4_archived_original FOREIGN KEY(source_id,original_sha)
  REFERENCES official_v3_at_production_private.ch_source_http_bodies_v3(source_id,raw_sha)
);
-- One Owner decision covers all three December originals at one live method epoch.
CREATE TABLE official_v3_at_production_private.ch_source_owner_decisions_v4(
 operation_id text PRIMARY KEY CHECK(operation_id~'^atsrc4_[a-f0-9]{32}$'),
 decision text NOT NULL CHECK(decision='december_originals_ch_at_visa_only'),
 source_digest text NOT NULL CHECK(source_digest='@SOURCE_DIGEST@'),
 initial_batch bigint NOT NULL REFERENCES official_v3_at_production_private.watch_batches_v1(batch_id),
 semantic_scope text NOT NULL DEFAULT '@SEMANTIC_SCOPE@'
  CHECK(semantic_scope='@SEMANTIC_SCOPE@'),
 method_revision integer NOT NULL CHECK(method_revision=3),
 method_digest text NOT NULL CHECK(method_digest='@METHOD_DIGEST@'),
 package_digest text NOT NULL CHECK(package_digest='@PACKAGE_DIGEST@'),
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
@DECEMBER_PINS@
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
 OR h.method_digest IS DISTINCT FROM '@METHOD_DIGEST@'
 OR h.package_digest IS DISTINCT FROM '@PACKAGE_DIGEST@' THEN RETURN NULL; END IF;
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
 SELECT coalesce(p_requested<=p_at AND p_at<p_requested+interval '@PRIMARY_MAX_AGE_SECONDS@ seconds',false)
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
 OR p_source_digest IS DISTINCT FROM '@SOURCE_DIGEST@'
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
   '@METHOD_DIGEST@',
   '@PACKAGE_DIGEST@',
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
 OR p_source_digest IS DISTINCT FROM '@SOURCE_DIGEST@'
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
