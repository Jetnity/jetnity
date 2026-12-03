-- UNEXECUTED read-only preflight. A wrong catalog raises PREFLIGHT_STOP.
-- It does not install anything. Hosted free space, WAL, backup and billing stay OFFEN.
BEGIN READ ONLY;
SET LOCAL statement_timeout = '5s';
DO $preflight$
DECLARE
  protection_rows text;
BEGIN
  IF current_setting('server_version_num') NOT LIKE '17%' THEN
    RAISE EXCEPTION 'PREFLIGHT_STOP pg17_required' USING ERRCODE = '55000';
  END IF;
  IF current_user <> 'postgres' OR session_user <> 'postgres' THEN
    RAISE EXCEPTION 'PREFLIGHT_STOP role_refused' USING ERRCODE = '42501';
  END IF;
  IF to_regprocedure('public.official_v3_guard_alarm_status_v1()') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_STOP bg1_alarm_absent' USING ERRCODE = '55000';
  END IF;
  IF encode(pg_catalog.sha256(convert_to(coalesce(pg_get_functiondef(to_regprocedure('public.official_v3_guard_alarm_status_v1()')), ''), 'UTF8')), 'hex')
     IS DISTINCT FROM '84058dd5524849e65fe2a74f9fd62ce9e80da1aec34a1c63158643adb638719b'
     OR encode(pg_catalog.sha256(convert_to(coalesce(pg_get_functiondef(to_regprocedure('official_v3_guard_private.alarm_status_v1()')), ''), 'UTF8')), 'hex')
     IS DISTINCT FROM '9ff6d53ac2282371934b9c01f4d382f49e3d831f89c7e98e69d5530d3837d983' THEN
    RAISE EXCEPTION 'PREFLIGHT_STOP bg1_alarm_not_catalog_guard' USING ERRCODE = '55000';
  END IF;
  IF (public.official_v3_guard_alarm_status_v1()->>'status') IS DISTINCT FROM 'current' THEN
    RAISE EXCEPTION 'PREFLIGHT_STOP bg1_not_current' USING ERRCODE = '55000';
  END IF;
  IF to_regclass('official_v3_at_private.whole_originals_v2') IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM pg_constraint c
       JOIN pg_class rel ON rel.oid = c.conrelid
       JOIN pg_namespace n ON n.oid = rel.relnamespace
       WHERE c.conname = 'at_whole_source_v2_complete'
         AND n.nspname = 'official_v3_at_private' AND rel.relname = 'whole_originals_v2'
         AND encode(pg_catalog.sha256(convert_to(pg_get_constraintdef(c.oid), 'UTF8')), 'hex') = '71424c96dc143feab0a727038789390fefee309cd346b5672ace04d0a034dbc7'
     )
     OR NOT EXISTS (
       SELECT 1 FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'official_v3_at_private' AND c.relname = 'whole_originals_v2'
         AND c.relrowsecurity AND c.relforcerowsecurity
         AND pg_get_userbyid(c.relowner) = 'postgres'
     )
     OR NOT EXISTS (
       SELECT 1 FROM pg_trigger t
       JOIN pg_class rel ON rel.oid = t.tgrelid
       JOIN pg_namespace n ON n.oid = rel.relnamespace
       WHERE t.tgname = 'at_whole_originals_v2_immutable' AND t.tgenabled = 'O'
         AND n.nspname = 'official_v3_at_private' AND rel.relname = 'whole_originals_v2'
         AND encode(pg_catalog.sha256(convert_to(pg_get_triggerdef(t.oid), 'UTF8')), 'hex') = 'dfb06c61bb67645cac2ccb5fcadeafcbca816e7c7270b8e8a695a57bdc5add70'
     )
     OR encode(pg_catalog.sha256(convert_to(coalesce(pg_get_functiondef('official_v3_at_private.refuse_original_mutation_v2()'::regprocedure), ''), 'UTF8')), 'hex')
        IS DISTINCT FROM '04b17928825ecc5f27adac6f8250145f30dc2e0c185168602fea15b77800a926' THEN
    RAISE EXCEPTION 'PREFLIGHT_STOP v2_legacy_pin_changed' USING ERRCODE = '55000';
  END IF;
  IF to_regclass('official_v3_at_private.contract_constants_v3') IS NOT NULL
     OR to_regclass('official_v3_at_private.original_pins_v3') IS NOT NULL
     OR to_regclass('official_v3_at_private.whole_originals_v3') IS NOT NULL
     OR to_regclass('official_v3_at_private.original_batches_v3') IS NOT NULL
     OR to_regclass('official_v3_at_private.original_batch_seals_v3') IS NOT NULL
     OR to_regclass('official_v3_at_private.original_revocations_v3') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.intake_batch_v3(text,bytea,bytea,bytea,bytea,bytea,bytea,bytea,bytea,bytea,bytea)') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.structural_rule_v3(text,text,text,jsonb,text)') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.structural_rules_v3(text,text,text[],text[],text[],integer[],integer[],integer[],integer[],integer[])') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.structural_verdict_v3(text,text)') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.passage_rules_v3(text,text)') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.k5_k6_from_store_v3(text,timestamptz,text,text)') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.assert_sealed_batch_v3(text)') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.normalize_official_html_v3(text)') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.refuse_original_mutation_v3()') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.manifest_seal_value_v3()') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.refuse_unpinned_body_v3()') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.seal_batch_v3()') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.revoke_sealed_evidence_v3(text,text,text)') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.predecessor_protection_digest_v3()') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.span_of_v3(text,text)') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.point_slice_v3(text,text)') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.sentence_negated_v3(text)') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.manifest_accepted_v3()') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.refuse_direct_seal_v3()') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.refuse_unscoped_revocation_v3()') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.token_in_v3(text,text)') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.split_sentences_v3(text)') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.bounded_mark_class_v3(text,integer,integer)') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.paragraph_raw_count_v3(text,integer)') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.paragraph_chunks_v3(text,integer)') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.section_status_v3(text[],text[],text[])') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.section_passages_v3(text[],text[],text[])') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.sentence_with_v3(text[],text[])') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.heading_sections_v3(text,text,text[])') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.proposition_v3(text[],text[],text[])') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.matching_sentences_v3(text[],text[],text[])') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.diag_rule_v3(text,text,text,text[],text,text)') IS NOT NULL
     OR to_regprocedure('official_v3_at_private.aggregate_passage_gaps_v3(jsonb)') IS NOT NULL
     OR EXISTS (
       SELECT 1 FROM pg_trigger t
       JOIN pg_class c ON c.oid = t.tgrelid
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'official_v3_at_private' AND NOT t.tgisinternal
         AND t.tgname IN ('contract_constants_v3_immutable', 'original_pins_v3_immutable', 'original_batches_v3_immutable', 'whole_originals_v3_immutable', 'original_batch_seals_v3_immutable', 'original_revocations_v3_immutable', 'whole_originals_v3_pin', 'original_batch_seals_v3_direct', 'original_revocations_v3_scope', 'whole_originals_v3_seal', 'original_batches_v3_seal')
     ) THEN
    RAISE EXCEPTION 'PREFLIGHT_STOP v3_already_present' USING ERRCODE = '55000';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ot_throughput_visitor')
     AND has_function_privilege('ot_throughput_visitor', 'official_v3_throughput_read_private.read_at_v1(text,timestamptz)', 'EXECUTE') THEN
    RAISE EXCEPTION 'PREFLIGHT_STOP visitor_lock_changed' USING ERRCODE = '42501';
  END IF;
  IF to_regclass('jetnity_legal_review_private.at_50_group_source_review_v2') IS NULL
     OR pg_get_function_identity_arguments('official_v3_at_private.refuse_original_mutation_v2()'::regprocedure) IS DISTINCT FROM ''
     OR (SELECT count(*) FROM pg_proc read_fn JOIN pg_namespace read_ns ON read_ns.oid = read_fn.pronamespace
         WHERE read_ns.nspname = 'official_v3_throughput_read_private' AND read_fn.proname = 'read_at_v1') IS DISTINCT FROM 1
     OR NOT EXISTS (
       SELECT 1 FROM pg_attribute publication_column
       JOIN pg_class publication_class ON publication_class.oid = publication_column.attrelid
       JOIN pg_namespace publication_namespace ON publication_namespace.oid = publication_class.relnamespace
       WHERE publication_namespace.nspname = 'jetnity_source_dispatch_private'
         AND publication_class.relname = 'observations_v1'
         AND publication_column.attname = 'publication_allowed'
         AND NOT publication_column.attisdropped
     )
     OR has_table_privilege('anon', 'official_v3_at_private.whole_originals_v2', 'SELECT')
     OR (SELECT pg_get_userbyid(p.proowner) FROM pg_proc p WHERE p.oid = 'official_v3_at_private.refuse_original_mutation_v2()'::regprocedure) IS DISTINCT FROM 'postgres'
     OR EXISTS (
       SELECT 1 FROM pg_policy pol
       JOIN pg_class c ON c.oid = pol.polrelid
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'official_v3_at_private' AND c.relname = 'whole_originals_v2'
         AND (NOT pol.polpermissive OR pol.polroles <> ARRAY[0]::oid[])
     ) THEN
    RAISE EXCEPTION 'PREFLIGHT_STOP predecessor_relation_missing' USING ERRCODE = '55000';
  END IF;
  BEGIN
    IF to_regclass('jetnity_legal_review_private.at_50_group_source_review_v2') IS NULL THEN
      protection_rows := 'absent';
    ELSE
      SELECT coalesce(encode(pg_catalog.sha256(convert_to(coalesce(string_agg(to_jsonb(review_row)::text, E'\n' ORDER BY review_row.passport_code), ''), 'UTF8')), 'hex'), 'empty')
        INTO protection_rows
      FROM jetnity_legal_review_private.at_50_group_source_review_v2 AS review_row;
    END IF;
  EXCEPTION WHEN undefined_table THEN
    protection_rows := 'absent';
  END;
  IF coalesce((SELECT string_agg(m.rolname || '>' || r.rolname || ':admin=' || am.admin_option::text || ':inherit=' || am.inherit_option::text || ':set=' || am.set_option::text || ':grantor=' || pg_get_userbyid(am.grantor), E'\n' ORDER BY m.rolname, r.rolname)
       FROM pg_auth_members am JOIN pg_roles m ON m.oid = am.member JOIN pg_roles r ON r.oid = am.roleid
       WHERE m.rolname IN ('postgres', 'anon', 'authenticated', 'service_role', 'ot_throughput_visitor')
          OR r.rolname IN ('postgres', 'anon', 'authenticated', 'service_role', 'ot_throughput_visitor')), 'membership_absent')
     IS DISTINCT FROM 'membership_absent'
     OR coalesce((SELECT string_agg(DISTINCT dep_ns.nspname || '.' || dep.relname, ',' ORDER BY dep_ns.nspname || '.' || dep.relname)
       FROM pg_rewrite rw
       JOIN pg_class view_class ON view_class.oid = rw.ev_class
       JOIN pg_namespace view_ns ON view_ns.oid = view_class.relnamespace
       JOIN pg_depend d ON d.objid = rw.oid AND d.refobjid <> view_class.oid
       JOIN pg_class dep ON dep.oid = d.refobjid
       JOIN pg_namespace dep_ns ON dep_ns.oid = dep.relnamespace
       WHERE view_ns.nspname = 'jetnity_legal_review_private' AND view_class.relname = 'at_50_group_source_review_v2'
         AND dep.relkind IN ('r', 'v', 'm')), 'none')
     IS DISTINCT FROM 'jetnity_legal_review_private.at_bmi_matrix_source_binding_v1'
     OR protection_rows IS DISTINCT FROM 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' THEN
    RAISE EXCEPTION 'PREFLIGHT_STOP predecessor_protection_changed' USING ERRCODE = '55000';
  END IF;
  IF to_regclass('jetnity_source_dispatch_private.observations_v1') IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM pg_constraint c
       WHERE c.conname = 'observations_v1_check'
         AND c.conrelid = 'jetnity_source_dispatch_private.observations_v1'::regclass
         AND encode(pg_catalog.sha256(convert_to(pg_get_constraintdef(c.oid), 'UTF8')), 'hex') = 'a8e2f0bc3637ff1e2a1c31fed514b38bd493acd1c5328816eb447a729b24fb78'
     ) THEN
    RAISE EXCEPTION 'PREFLIGHT_STOP dispatcher_capacity_pin_not_in_this_catalog' USING ERRCODE = '55000';
  END IF;
END
$preflight$;
SELECT 'PREFLIGHT_PASS' AS result,
  7756026::bigint AS logical_original_bytes,
  5801920::integer AS sgk_bytes,
  340857::integer AS dispatcher_k4_03_duplicate_retained_bytes,
  8096883::bigint AS logical_bytes_with_retained_duplicate,
  'planning_arithmetic_not_a_hosted_measurement'::text AS capacity_note,
  'OFFEN'::text AS hosted_wal_backup_billing,
  'STOP'::text AS live_dev_catalog_pin,
  'NOT_RUN'::text AS live_server_identity;
ROLLBACK;
