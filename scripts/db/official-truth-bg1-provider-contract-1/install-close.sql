-- Every catalog difference made by this package must be its own object.
-- The transport entry is not in the list, so the provider function is untouched.
DO $provider_delta$
DECLARE pre jsonb; post jsonb; k text; own oid[]; rels oid[]; replaced text[];
BEGIN
 SELECT b.catalog INTO STRICT pre FROM bg1_provider_before AS b;
 post:=official_v3_guard_private.catalog_status_v1();
 rels:=ARRAY['@SUCCESSOR@'::regclass::oid];
 SELECT array_agg('function:'||name::regprocedure::oid::text) INTO STRICT replaced FROM unnest(ARRAY[
  'official_v3_guard_private.assert_catalog_v1()',
  'official_v3_guard_private.require_open_v1()',
  'public.official_v3_guard_alarm_status_v1()']::text[]) AS name;
 rels:=rels||coalesce((SELECT array_agg(reltoastrelid) FROM pg_class WHERE oid=ANY(rels) AND reltoastrelid<>0),ARRAY[]::oid[]);
 rels:=rels||coalesce((SELECT array_agg(indexrelid) FROM pg_index WHERE indrelid=ANY(rels)),ARRAY[]::oid[]);
 SELECT array_agg(id) INTO STRICT own FROM (
  SELECT unnest(rels) AS id
  UNION SELECT 'official_v3_guard_private.bg1_provider_change_exact_v1(jsonb,jsonb,jsonb)'::regprocedure::oid
  UNION SELECT oid FROM pg_type WHERE typrelid=ANY(rels)
  UNION SELECT typarray FROM pg_type WHERE typrelid=ANY(rels) AND typarray<>0
  UNION SELECT oid FROM pg_constraint WHERE conrelid=ANY(rels)
  UNION SELECT oid FROM pg_policy WHERE polrelid=ANY(rels)
  UNION SELECT oid FROM pg_trigger WHERE tgrelid=ANY(rels)
 ) AS owned;
 FOR k IN SELECT key FROM jsonb_object_keys(pre) AS key WHERE NOT post ? key LOOP
  RAISE EXCEPTION 'BG1_PROVIDER_FOREIGN_INSTALL_DELTA removed %',k USING ERRCODE='P7996';
 END LOOP;
 FOR k IN SELECT key FROM jsonb_object_keys(post) AS key WHERE NOT pre ? key LOOP
  IF official_v3_guard_private.stage3_added_key_allowed_v1(k,own) IS DISTINCT FROM true
  THEN RAISE EXCEPTION 'BG1_PROVIDER_FOREIGN_INSTALL_DELTA added %',k USING ERRCODE='P7996'; END IF;
 END LOOP;
 FOR k IN SELECT e.key FROM jsonb_each(post) e WHERE pre ? e.key AND e.value IS DISTINCT FROM pre->e.key LOOP
  IF k=ANY(replaced) AND (post->k)-'definition'=(pre->k)-'definition' THEN CONTINUE; END IF;
  RAISE EXCEPTION 'BG1_PROVIDER_FOREIGN_INSTALL_DELTA changed %',k USING ERRCODE='P7996';
 END LOOP;
END $provider_delta$;
INSERT INTO @SUCCESSOR@(
 singleton,predecessor_catalog_digest,predecessor_baseline_digest,
 source_digest,required_generation,proof_not_before,catalog,contract_digest,contract_text,approvals)
SELECT true,
 encode(sha256(convert_to(v8.catalog::text,'UTF8')),'hex'),
 encode(sha256(convert_to((to_jsonb(v8)||
  jsonb_build_object('proof_not_before',extract(epoch FROM v8.proof_not_before)))::text,'UTF8')),'hex'),
 v8.source_digest,greatest(v8.required_generation,s.generation)+1,clock_timestamp(),
 official_v3_guard_private.catalog_status_v1(),'@CONTRACT_DIGEST@',input.contract_text,
 current_setting('jetnity.bg1_provider_approvals')::jsonb
FROM official_v3_guard_private.bg1_prod_ch_at_stage3_v8 v8
CROSS JOIN official_v3_guard_private.state_v1 s
CROSS JOIN bg1_provider_input AS input
WHERE v8.singleton AND s.singleton;
DO $provider_close$
DECLARE n text;
BEGIN
 IF (SELECT b.history FROM bg1_provider_before AS b) IS DISTINCT FROM (SELECT @HISTORY_SNAPSHOT@)
 THEN RAISE EXCEPTION 'BG1_PROVIDER_HISTORY_DRIFT' USING ERRCODE='P7996'; END IF;
 IF (SELECT count(*) FROM @SUCCESSOR@)<>1
 OR (SELECT s.incident_generation<=s.resumed_generation FROM official_v3_guard_private.state_v1 s WHERE s.singleton)
 THEN RAISE EXCEPTION 'BG1_PROVIDER_NOT_HELD' USING ERRCODE='P7996'; END IF;
 FOREACH n IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
  IF has_table_privilege(n,'@SUCCESSOR@','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
  OR has_function_privilege(n,'official_v3_guard_private.bg1_provider_change_exact_v1(jsonb,jsonb,jsonb)','EXECUTE')
  THEN RAISE EXCEPTION 'BG1_PROVIDER_ACL_DRIFT %',n USING ERRCODE='P7996'; END IF;
 END LOOP;
 IF (SELECT c.relrowsecurity AND c.relforcerowsecurity FROM pg_class c WHERE c.oid='@SUCCESSOR@'::regclass) IS DISTINCT FROM true
 THEN RAISE EXCEPTION 'BG1_PROVIDER_ACL_DRIFT rls' USING ERRCODE='P7996'; END IF;
 -- The full historical chain, now ending in the successor.
 PERFORM official_v3_guard_private.assert_catalog_v1();
 -- Neither the install nor an old proof opens the guard.
 BEGIN
  PERFORM official_v3_guard_private.require_open_v1();
  RAISE EXCEPTION 'BG1_PROVIDER_PREMATURE_GUARD_OPEN' USING ERRCODE='P7996';
 EXCEPTION WHEN SQLSTATE 'P7902' THEN NULL;
 END;
 IF public.official_v3_guard_alarm_status_v1()->>'status' IS DISTINCT FROM 'unavailable'
 THEN RAISE EXCEPTION 'BG1_PROVIDER_PREMATURE_ALARM_CURRENT' USING ERRCODE='P7996'; END IF;
END $provider_close$;
