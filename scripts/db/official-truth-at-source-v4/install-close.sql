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
 IF (SELECT history FROM at_source_v4_before) IS DISTINCT FROM (SELECT @HISTORY_SNAPSHOT@)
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
