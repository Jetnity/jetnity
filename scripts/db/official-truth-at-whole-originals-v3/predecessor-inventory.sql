-- Read-only predecessor inventory. It creates nothing and it is not a live pin.
-- The disposable test compares this digest from separate sessions. A hosted catalog is NOT_RUN.
SELECT encode(pg_catalog.sha256(convert_to(concat_ws(E'\n',
  'predecessor-inventory-v1',
  'ma1=' || coalesce(to_regclass('jetnity_legal_review_private.at_50_group_source_review_v2')::text, 'absent'),
  'ma1_kind=' || coalesce((SELECT c.relkind::text FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'jetnity_legal_review_private' AND c.relname = 'at_50_group_source_review_v2'), 'absent'),
  'ma1_owner=' || coalesce((SELECT pg_get_userbyid(c.relowner) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'jetnity_legal_review_private' AND c.relname = 'at_50_group_source_review_v2'), 'absent'),
  'ma1_acl=' || coalesce((SELECT coalesce(c.relacl::text, 'none') FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'jetnity_legal_review_private' AND c.relname = 'at_50_group_source_review_v2'), 'absent'),
  'ma1_def=' || CASE WHEN to_regclass('jetnity_legal_review_private.at_50_group_source_review_v2') IS NULL THEN 'absent' ELSE pg_get_viewdef(to_regclass('jetnity_legal_review_private.at_50_group_source_review_v2'), true) END,
  'ma1_decoy=' || coalesce(to_regclass('jetnity_legal_review_private.ma1_gate_v1')::text, 'absent'),
  'publication_column=' || CASE WHEN EXISTS (
    SELECT 1 FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'jetnity_source_dispatch_private' AND c.relname = 'observations_v1' AND a.attname = 'publication_allowed' AND NOT a.attisdropped
  ) THEN 'jetnity_source_dispatch_private.observations_v1.publication_allowed' ELSE 'absent' END,
  'fact144=' || coalesce((SELECT encode(pg_catalog.sha256(convert_to(concat_ws('|', fact_id::text, coalesce(visa_effect, ''), coalesce(source_digest, ''), coalesce(method_digest, '')), 'UTF8')), 'hex') FROM official_v3_at_private.ch_visa_facts_v4 WHERE fact_id = 144), 'absent'),
  'fact144_count=' || coalesce((SELECT count(*)::text FROM official_v3_at_private.ch_visa_facts_v4), 'absent'),
  'v2_rows=' || coalesce((SELECT encode(pg_catalog.sha256(convert_to(coalesce(string_agg(source_id || ':' || encode(pg_catalog.sha256(original_body), 'hex'), E'\n' ORDER BY source_id), ''), 'UTF8')), 'hex') FROM official_v3_at_private.whole_originals_v2), 'absent'),
  'visas=' || coalesce((SELECT encode(pg_catalog.sha256(convert_to(coalesce(string_agg(citizenship_country_code || ':' || visa_effect || ':' || coalesce(chain_digest, ''), E'\n' ORDER BY citizenship_country_code), ''), 'UTF8')), 'hex') FROM official_v3_at_private.verified_visas_v3), 'absent'),
  coalesce((SELECT string_agg(
    n.nspname || '.' || c.relname || ':' || c.relkind::text || ':' || pg_get_userbyid(c.relowner) || ':' || c.relrowsecurity::text || ':' || c.relforcerowsecurity::text || ':' || coalesce(c.relacl::text, 'none')
    || ':' || coalesce((SELECT string_agg(a.attname || ':' || a.atttypid::regtype::text || ':' || a.attnotnull::text, ',' ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped), '')
    || ':' || coalesce((SELECT string_agg(con.conname || ':' || con.contype::text || ':' || pg_get_constraintdef(con.oid), ',' ORDER BY con.conname) FROM pg_constraint con WHERE con.conrelid = c.oid), '')
    || ':' || coalesce((SELECT string_agg(pg_get_indexdef(i.indexrelid), ',' ORDER BY i.indexrelid::regclass::text) FROM pg_index i WHERE i.indrelid = c.oid), '')
    || ':' || coalesce((SELECT string_agg(t.tgname || ':' || t.tgenabled::text || ':' || pg_get_triggerdef(t.oid), ',' ORDER BY t.tgname) FROM pg_trigger t WHERE t.tgrelid = c.oid AND NOT t.tgisinternal), '')
    || ':' || coalesce((SELECT string_agg(pol.polname || ':' || pol.polcmd::text || ':' || coalesce(pg_get_expr(pol.polqual, pol.polrelid), '') || ':' || coalesce(pg_get_expr(pol.polwithcheck, pol.polrelid), ''), ',' ORDER BY pol.polname) FROM pg_policy pol WHERE pol.polrelid = c.oid), 'policy_absent'),
    E'\n' ORDER BY n.nspname, c.relname)
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE (n.nspname, c.relname) IN (
      ('official_v3_at_private', 'whole_originals_v2'),
      ('official_v3_at_private', 'verified_visas_v3'),
      ('official_v3_at_private', 'ch_visa_facts_v4'),
      ('jetnity_legal_review_private', 'at_50_group_source_review_v2'),
      ('jetnity_source_dispatch_private', 'observations_v1'),
      ('jetnity_entry_research_private', 'passport_visa_v1')
    )), ''),
  coalesce((SELECT string_agg(n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || '):' || p.prosecdef::text || ':' || coalesce(p.proacl::text, 'none') || ':' || encode(pg_catalog.sha256(convert_to(pg_get_functiondef(p.oid), 'UTF8')), 'hex'), E'\n' ORDER BY n.nspname, p.proname, pg_get_function_identity_arguments(p.oid))
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE (n.nspname, p.proname) IN (
      ('official_v3_at_private', 'refuse_original_mutation_v2'),
      ('official_v3_guard_private', 'alarm_status_v1'),
      ('public', 'official_v3_guard_alarm_status_v1'),
      ('official_v3_throughput_read_private', 'read_at_v1')
    )), ''),
  coalesce((SELECT string_agg(seq_ns.nspname || '.' || seq.relname || ':' || pg_get_userbyid(seq.relowner) || ':' || coalesce(seq.relacl::text, 'none'), E'\n' ORDER BY seq.relname)
    FROM pg_class seq JOIN pg_namespace seq_ns ON seq_ns.oid = seq.relnamespace
    WHERE seq.relkind = 'S' AND seq_ns.nspname IN ('official_v3_at_private', 'jetnity_source_dispatch_private', 'jetnity_entry_research_private')), 'sequence_absent'),
  coalesce((SELECT string_agg(m.rolname || '>' || r.rolname, E'\n' ORDER BY m.rolname, r.rolname)
    FROM pg_auth_members am JOIN pg_roles m ON m.oid = am.member JOIN pg_roles r ON r.oid = am.roleid
    WHERE m.rolname IN ('postgres', 'anon', 'authenticated', 'service_role', 'ot_throughput_visitor')
       OR r.rolname IN ('postgres', 'anon', 'authenticated', 'service_role', 'ot_throughput_visitor')), 'membership_absent'),
  coalesce((SELECT string_agg(n.nspname || ':' || coalesce(n.nspacl::text, 'none'), E'\n' ORDER BY n.nspname)
    FROM pg_namespace n
    WHERE n.nspname IN ('official_v3_at_private', 'official_v3_guard_private', 'official_v3_throughput_read_private', 'jetnity_legal_review_private', 'jetnity_source_dispatch_private')), ''),
  coalesce((SELECT string_agg(n.nspname || ':' || d.defaclobjtype::text || ':' || coalesce(d.defaclacl::text, 'none'), E'\n' ORDER BY n.nspname, d.defaclobjtype::text)
    FROM pg_default_acl d JOIN pg_namespace n ON n.oid = d.defaclnamespace
    WHERE n.nspname IN ('official_v3_at_private', 'official_v3_guard_private', 'public')), 'default_acl_absent'),
  'targets=' || (
    SELECT count(*)::text FROM (
      SELECT c.oid FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'official_v3_at_private' AND c.relname IN ('contract_constants_v3', 'original_pins_v3', 'original_batches_v3', 'whole_originals_v3', 'original_batch_seals_v3', 'original_revocations_v3')
      UNION ALL
      SELECT i.indexrelid FROM pg_index i JOIN pg_class c ON c.oid = i.indrelid JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'official_v3_at_private' AND c.relname IN ('contract_constants_v3', 'original_pins_v3', 'original_batches_v3', 'whole_originals_v3', 'original_batch_seals_v3', 'original_revocations_v3')
      UNION ALL
      SELECT t.oid FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'official_v3_at_private' AND NOT t.tgisinternal AND c.relname IN ('contract_constants_v3', 'original_pins_v3', 'original_batches_v3', 'whole_originals_v3', 'original_batch_seals_v3', 'original_revocations_v3')
      UNION ALL
      SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'official_v3_at_private' AND p.proname IN ('intake_batch_v3', 'passage_rules_v3', 'k5_k6_from_store_v3', 'assert_sealed_batch_v3', 'diag_rule_v3', 'normalize_official_html_v3', 'span_of_v3', 'matching_sentences_v3')
    ) target_object
  ),
  'visitor_execute=' || has_function_privilege('ot_throughput_visitor', 'official_v3_throughput_read_private.read_at_v1(text,timestamptz)', 'EXECUTE')::text
), 'UTF8')), 'hex');
