-- The live catalog may differ from V8 in the one contracted element only.
DO $provider_drift$
DECLARE pinned jsonb; live jsonb; contract jsonb; foreign_key text; deviating bigint;
BEGIN
 SELECT v8.catalog INTO STRICT pinned FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 v8 WHERE v8.singleton;
 SELECT b.catalog INTO STRICT live FROM bg1_provider_before AS b;
 SELECT input.contract_text::jsonb INTO STRICT contract FROM bg1_provider_input AS input;
 SELECT min(coalesce(o.key,n.key)) FILTER(WHERE coalesce(o.key,n.key)<>'@TRANSPORT_KEY@'),count(*)
  INTO foreign_key,deviating
 FROM jsonb_each(pinned) AS o FULL JOIN jsonb_each(live) AS n ON n.key=o.key
 WHERE o.value IS DISTINCT FROM n.value;
 IF foreign_key IS NOT NULL
 THEN RAISE EXCEPTION 'BG1_PROVIDER_ADDITIONAL_DRIFT %',foreign_key USING ERRCODE='P7996'; END IF;
 IF official_v3_guard_private.bg1_provider_change_exact_v1(
  pinned->'@TRANSPORT_KEY@',live->'@TRANSPORT_KEY@',contract) IS DISTINCT FROM true
 THEN RAISE EXCEPTION 'BG1_PROVIDER_CHANGE_NOT_EXACT' USING ERRCODE='P7996'; END IF;
 IF deviating IS DISTINCT FROM (contract#>>'{incident,deviatingKeys}')::bigint
 OR (SELECT count(*) FROM jsonb_object_keys(pinned)) IS DISTINCT FROM (contract#>>'{incident,expectedKeys}')::bigint
 OR (SELECT count(*) FROM jsonb_object_keys(live)) IS DISTINCT FROM (contract#>>'{incident,actualKeys}')::bigint
 THEN RAISE EXCEPTION 'BG1_PROVIDER_INCIDENT_EVIDENCE_MISMATCH' USING ERRCODE='P7996'; END IF;
END $provider_drift$;
CREATE TABLE @SUCCESSOR@(
 singleton boolean PRIMARY KEY CHECK(singleton),
 predecessor_catalog_digest text NOT NULL CHECK(predecessor_catalog_digest~'^[a-f0-9]{64}$'),
 predecessor_baseline_digest text NOT NULL CHECK(predecessor_baseline_digest~'^[a-f0-9]{64}$'),
 source_digest text NOT NULL CHECK(source_digest~'^[a-f0-9]{64}$'),
 required_generation bigint NOT NULL CHECK(required_generation>0),
 proof_not_before timestamptz NOT NULL,
 catalog jsonb NOT NULL,
 contract_digest text NOT NULL CHECK(contract_digest='@CONTRACT_DIGEST@'),
 contract_text text NOT NULL,
 approvals jsonb NOT NULL CHECK(jsonb_typeof(approvals)='array')
);
ALTER TABLE @SUCCESSOR@ ENABLE ROW LEVEL SECURITY;
ALTER TABLE @SUCCESSOR@ FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE @SUCCESSOR@
 FROM PUBLIC,anon,authenticated,service_role;
CREATE POLICY postgres_only ON @SUCCESSOR@
 FOR ALL TO postgres USING(true) WITH CHECK(true);
CREATE TRIGGER immutable_rows BEFORE UPDATE OR DELETE ON
 @SUCCESSOR@ FOR EACH ROW
 EXECUTE FUNCTION official_v3_guard_private.immutable_v1();
CREATE TRIGGER immutable_truncate BEFORE TRUNCATE ON
 @SUCCESSOR@ FOR EACH STATEMENT
 EXECUTE FUNCTION official_v3_guard_private.immutable_v1();
