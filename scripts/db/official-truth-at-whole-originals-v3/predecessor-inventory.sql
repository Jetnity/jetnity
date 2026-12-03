-- Read-only predecessor inventory. The temporary function only reads and rolls back with the session.
-- Bytea values are represented by their SHA-256. The statement returns one digest.
CREATE FUNCTION pg_temp.ma1_row_digest() RETURNS text
LANGUAGE plpgsql STABLE SET search_path = pg_catalog AS $ma1$
BEGIN
  IF to_regclass('jetnity_legal_review_private.at_50_group_source_review_v2') IS NULL THEN
    RETURN 'absent';
  END IF;
  RETURN (
    SELECT coalesce(encode(pg_catalog.sha256(convert_to(coalesce(string_agg(to_jsonb(review_row)::text, E'\n' ORDER BY review_row.passport_code), ''), 'UTF8')), 'hex'), 'empty')
    FROM jetnity_legal_review_private.at_50_group_source_review_v2 AS review_row
  );
EXCEPTION WHEN undefined_table THEN
  RETURN 'absent';
END
$ma1$;
SELECT encode(pg_catalog.sha256(convert_to(concat_ws(E'\n',
  'predecessor-inventory-v2',
  'ma1=' || coalesce(to_regclass('jetnity_legal_review_private.at_50_group_source_review_v2')::text, 'absent'),
  'ma1_kind=' || coalesce((SELECT c.relkind::text FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'jetnity_legal_review_private' AND c.relname = 'at_50_group_source_review_v2'), 'absent'),
  'ma1_owner=' || coalesce((SELECT pg_get_userbyid(c.relowner) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'jetnity_legal_review_private' AND c.relname = 'at_50_group_source_review_v2'), 'absent'),
  'ma1_acl=' || coalesce((SELECT coalesce(c.relacl::text, 'none') FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'jetnity_legal_review_private' AND c.relname = 'at_50_group_source_review_v2'), 'absent'),
  'ma1_def=' || CASE WHEN to_regclass('jetnity_legal_review_private.at_50_group_source_review_v2') IS NULL THEN 'absent' ELSE pg_get_viewdef(to_regclass('jetnity_legal_review_private.at_50_group_source_review_v2'), true) END,
  'ma1_depends=' || coalesce((
    SELECT string_agg(dep_ns.nspname || '.' || dep.relname, ',' ORDER BY dep_ns.nspname, dep.relname)
    FROM pg_rewrite rw
    JOIN pg_class view_class ON view_class.oid = rw.ev_class
    JOIN pg_namespace view_ns ON view_ns.oid = view_class.relnamespace
    JOIN pg_depend d ON d.objid = rw.oid AND d.refobjid <> view_class.oid
    JOIN pg_class dep ON dep.oid = d.refobjid
    JOIN pg_namespace dep_ns ON dep_ns.oid = dep.relnamespace
    WHERE view_ns.nspname = 'jetnity_legal_review_private' AND view_class.relname = 'at_50_group_source_review_v2'
      AND dep.relkind IN ('r', 'v', 'm')
  ), 'none'),
  'ma1_rows=' || pg_temp.ma1_row_digest(),
  'ma1_decoy=' || coalesce(to_regclass('jetnity_legal_review_private.ma1_gate_v1')::text, 'absent'),
  'publication_column=' || CASE WHEN EXISTS (
    SELECT 1 FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'jetnity_source_dispatch_private' AND c.relname = 'observations_v1' AND a.attname = 'publication_allowed' AND NOT a.attisdropped
  ) THEN 'jetnity_source_dispatch_private.observations_v1.publication_allowed' ELSE 'absent' END,
  'fact144=' || coalesce((
    SELECT encode(pg_catalog.sha256(convert_to(concat_ws('|',
      fact_id::text, source_batch_id::text, coalesce(source_digest, ''), coalesce(method_digest, ''),
      coalesce(package_digest, ''), method_epoch::text, verified_at::text, source_checked_at::text,
      expires_at::text, coalesce(visa_effect, '')), 'UTF8')), 'hex')
    FROM official_v3_at_private.ch_visa_facts_v4 WHERE fact_id = 144
  ), 'absent'),
  'fact144_count=' || (SELECT count(*)::text FROM official_v3_at_private.ch_visa_facts_v4),
  'v2_rows=' || CASE WHEN (SELECT count(*) FROM official_v3_at_private.whole_originals_v2) = 0 THEN 'empty' ELSE (
    SELECT encode(pg_catalog.sha256(convert_to(string_agg(concat_ws('|', source_id, official_url, coalesce(editorial_edition, ''), source_retrieved_at::text, body_digest, body_bytes::text, disposition, accepted_fact_count::text, importable::text), E'\n' ORDER BY source_id), 'UTF8')), 'hex')
    FROM official_v3_at_private.whole_originals_v2
  ) END,
  'visas=' || coalesce((
    SELECT encode(pg_catalog.sha256(convert_to(coalesce(string_agg(to_jsonb(visa_row)::text, E'\n' ORDER BY visa_row.citizenship_country_code, visa_row.rule_version), ''), 'UTF8')), 'hex')
    FROM official_v3_at_private.verified_visas_v3 AS visa_row
  ), 'absent'),
  'requests=' || coalesce((
    SELECT encode(pg_catalog.sha256(convert_to(coalesce(string_agg(to_jsonb(request_row)::text, E'\n' ORDER BY request_row.request_id), ''), 'UTF8')), 'hex')
    FROM jetnity_source_dispatch_private.requests_v1 AS request_row
  ), 'absent'),
  'observations=' || coalesce((
    SELECT encode(pg_catalog.sha256(convert_to(coalesce(string_agg(concat_ws('|',
      request_id::text, observed_at::text, http_code::text, body_bytes::text, coalesce(raw_sha, ''),
      encode(pg_catalog.sha256(original_html), 'hex'), source_verified::text, legal_rule_qualified::text, publication_allowed::text
    ), E'\n' ORDER BY request_id), ''), 'UTF8')), 'hex')
    FROM jetnity_source_dispatch_private.observations_v1
  ), 'absent'),
  coalesce((SELECT string_agg(
    n.nspname || '.' || c.relname || ':' || c.relkind::text || ':' || pg_get_userbyid(c.relowner) || ':' || c.relrowsecurity::text || ':' || c.relforcerowsecurity::text || ':' || coalesce(c.relacl::text, 'none')
    || ':' || coalesce((SELECT string_agg(a.attname || ':' || a.atttypid::regtype::text || ':' || a.attnotnull::text || ':' || coalesce(a.attacl::text, 'none') || ':' || coalesce((SELECT pg_get_expr(ad.adbin, ad.adrelid) FROM pg_attrdef ad WHERE ad.adrelid = a.attrelid AND ad.adnum = a.attnum), ''), ',' ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped), '')
    || ':' || coalesce((SELECT string_agg(con.conname || ':' || con.contype::text || ':' || pg_get_constraintdef(con.oid), ',' ORDER BY con.conname) FROM pg_constraint con WHERE con.conrelid = c.oid), '')
    || ':' || coalesce((SELECT string_agg(pg_get_indexdef(i.indexrelid), ',' ORDER BY i.indexrelid::regclass::text) FROM pg_index i WHERE i.indrelid = c.oid), '')
    || ':' || coalesce((SELECT string_agg(t.tgname || ':' || t.tgenabled::text || ':' || pg_get_triggerdef(t.oid), ',' ORDER BY t.tgname) FROM pg_trigger t WHERE t.tgrelid = c.oid AND NOT t.tgisinternal), '')
    || ':' || coalesce((SELECT string_agg(pol.polname || ':' || pol.polcmd::text || ':' || pol.polpermissive::text || ':' || coalesce(pol.polroles::text, '') || ':' || coalesce(pg_get_expr(pol.polqual, pol.polrelid), '') || ':' || coalesce(pg_get_expr(pol.polwithcheck, pol.polrelid), ''), ',' ORDER BY pol.polname) FROM pg_policy pol WHERE pol.polrelid = c.oid), 'policy_absent'),
    E'\n' ORDER BY n.nspname, c.relname)
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE (n.nspname, c.relname) IN (
      ('official_v3_at_private', 'whole_originals_v2'),
      ('official_v3_at_private', 'verified_visas_v3'),
      ('official_v3_at_private', 'ch_visa_facts_v4'),
      ('jetnity_legal_review_private', 'at_50_group_source_review_v2'),
      ('jetnity_source_dispatch_private', 'observations_v1'),
      ('jetnity_source_dispatch_private', 'requests_v1'),
      ('jetnity_entry_research_private', 'passport_visa_v1')
    )), ''),
  coalesce((SELECT string_agg(n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || '):' || pg_get_userbyid(p.proowner) || ':' || p.prosecdef::text || ':' || coalesce(p.proacl::text, 'none') || ':' || encode(pg_catalog.sha256(convert_to(pg_get_functiondef(p.oid), 'UTF8')), 'hex'), E'\n' ORDER BY n.nspname, p.proname, pg_get_function_identity_arguments(p.oid))
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE (n.nspname, p.proname) IN (
      ('official_v3_at_private', 'refuse_original_mutation_v2'),
      ('official_v3_guard_private', 'alarm_status_v1'),
      ('public', 'official_v3_guard_alarm_status_v1'),
      ('official_v3_throughput_read_private', 'read_at_v1')
    )), ''),
  coalesce((SELECT string_agg(seq_ns.nspname || '.' || seq.relname || ':' || pg_get_userbyid(seq.relowner) || ':' || coalesce(seq.relacl::text, 'none') || ':' || s.seqstart::text || ':' || s.seqincrement::text || ':' || s.seqmin::text || ':' || s.seqmax::text || ':' || s.seqcache::text || ':' || s.seqcycle::text || ':' || coalesce(pg_sequence_last_value(seq.oid)::text, 'none'), E'\n' ORDER BY seq.relname)
    FROM pg_class seq JOIN pg_namespace seq_ns ON seq_ns.oid = seq.relnamespace
    JOIN pg_sequence s ON s.seqrelid = seq.oid
    WHERE seq.relkind = 'S' AND seq_ns.nspname IN ('official_v3_at_private', 'jetnity_source_dispatch_private', 'jetnity_entry_research_private')), 'sequence_absent'),
  coalesce((SELECT string_agg(m.rolname || '>' || r.rolname || ':admin=' || am.admin_option::text || ':inherit=' || am.inherit_option::text || ':set=' || am.set_option::text || ':grantor=' || pg_get_userbyid(am.grantor), E'\n' ORDER BY m.rolname, r.rolname)
    FROM pg_auth_members am JOIN pg_roles m ON m.oid = am.member JOIN pg_roles r ON r.oid = am.roleid
    WHERE m.rolname IN ('postgres', 'anon', 'authenticated', 'service_role', 'ot_throughput_visitor')
       OR r.rolname IN ('postgres', 'anon', 'authenticated', 'service_role', 'ot_throughput_visitor')), 'membership_absent'),
  coalesce((SELECT string_agg(rolname || ':' || rolsuper::text || ':' || rolinherit::text || ':' || rolcreaterole::text || ':' || rolcreatedb::text || ':' || rolcanlogin::text || ':' || rolreplication::text || ':' || rolbypassrls::text, E'\n' ORDER BY rolname)
    FROM pg_roles WHERE rolname IN ('postgres', 'anon', 'authenticated', 'service_role', 'ot_throughput_visitor')), ''),
  coalesce((SELECT string_agg(n.nspname || ':' || pg_get_userbyid(n.nspowner) || ':' || coalesce(n.nspacl::text, 'none'), E'\n' ORDER BY n.nspname)
    FROM pg_namespace n
    WHERE n.nspname IN ('official_v3_at_private', 'official_v3_guard_private', 'official_v3_throughput_read_private', 'jetnity_legal_review_private', 'jetnity_source_dispatch_private')), ''),
  coalesce((SELECT string_agg(CASE WHEN d.defaclnamespace = 0 THEN 'global' ELSE n.nspname END || ':' || pg_get_userbyid(d.defaclrole) || ':' || d.defaclobjtype::text || ':' || coalesce(d.defaclacl::text, 'none'), E'\n' ORDER BY 1)
    FROM pg_default_acl d LEFT JOIN pg_namespace n ON n.oid = d.defaclnamespace
    WHERE d.defaclnamespace = 0 OR n.nspname IN ('official_v3_at_private', 'official_v3_guard_private', 'public')), 'default_acl_absent'),
  'targets=' || coalesce((
    SELECT string_agg(label, E'\n' ORDER BY label) FROM (
      SELECT 'table:' || c.relname AS label FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'official_v3_at_private' AND c.relname IN ('contract_constants_v3', 'original_pins_v3', 'original_batches_v3', 'whole_originals_v3', 'original_batch_seals_v3', 'original_revocations_v3')
      UNION ALL
      SELECT 'function:' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')'
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'official_v3_at_private' AND p.proname IN (
        'refuse_original_mutation_v3', 'manifest_seal_value_v3', 'manifest_accepted_v3', 'refuse_unpinned_body_v3',
        'refuse_direct_seal_v3', 'seal_batch_v3', 'refuse_unscoped_revocation_v3', 'intake_batch_v3',
        'revoke_sealed_evidence_v3', 'assert_sealed_batch_v3', 'normalize_official_html_v3', 'token_in_v3',
        'split_sentences_v3', 'bounded_mark_class_v3', 'paragraph_raw_count_v3', 'paragraph_chunks_v3', 'section_status_v3', 'section_passages_v3', 'sentence_with_v3', 'heading_sections_v3', 'proposition_v3',
        'matching_sentences_v3', 'sentence_negated_v3', 'point_slice_v3', 'span_of_v3', 'diag_rule_v3',
        'predecessor_protection_digest_v3', 'structural_rule_v3', 'structural_rules_v3', 'structural_verdict_v3', 'passage_rules_v3', 'aggregate_passage_gaps_v3', 'k5_k6_from_store_v3'
      )
      UNION ALL
      SELECT 'trigger:' || t.tgname || ':' || c.relname
      FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'official_v3_at_private' AND NOT t.tgisinternal AND t.tgname IN (
        'contract_constants_v3_immutable', 'original_pins_v3_immutable', 'original_batches_v3_immutable',
        'whole_originals_v3_immutable', 'original_batch_seals_v3_immutable', 'original_revocations_v3_immutable',
        'whole_originals_v3_pin', 'original_batch_seals_v3_direct', 'original_revocations_v3_scope',
        'whole_originals_v3_seal', 'original_batches_v3_seal'
      )
      UNION ALL
      SELECT 'index:' || i.indexrelid::regclass::text
      FROM pg_index i JOIN pg_class c ON c.oid = i.indrelid JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'official_v3_at_private' AND c.relname IN ('contract_constants_v3', 'original_pins_v3', 'original_batches_v3', 'whole_originals_v3', 'original_batch_seals_v3', 'original_revocations_v3')
      UNION ALL
      SELECT 'sequence:' || seq.relname
      FROM pg_class seq JOIN pg_namespace n ON n.oid = seq.relnamespace
      WHERE n.nspname = 'official_v3_at_private' AND seq.relkind = 'S' AND seq.relname LIKE '%\_v3%' ESCAPE '\'
    ) target_present
  ), 'target_absent'),
  'visitor_execute=' || has_function_privilege('ot_throughput_visitor', 'official_v3_throughput_read_private.read_at_v1(text,timestamptz)', 'EXECUTE')::text
), 'UTF8')), 'hex');
