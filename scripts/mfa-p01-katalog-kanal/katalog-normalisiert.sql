-- Liest den vollständigen Katalog der aktuellen Datenbank. Keine Schreiboperation.
-- OID-Werte werden auf stabile Namen abgebildet, damit zwei Cluster vergleichbar sind.
WITH rollen AS (
  SELECT oid, rolname FROM pg_catalog.pg_roles
), ns AS (
  SELECT n.oid, n.nspname, r.rolname AS owner, n.nspacl::text AS acl
  FROM pg_catalog.pg_namespace n
  JOIN rollen r ON r.oid = n.nspowner
), rel AS (
  SELECT c.oid, n.nspname, c.relname, c.relkind, r.rolname AS owner, c.relacl::text AS acl,
         c.relrowsecurity, c.relforcerowsecurity, c.relpersistence, c.relreplident,
         c.relhastriggers, c.relhasindex, c.relchecks,
         c.reltoastrelid, t.relname AS toast_name
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  JOIN rollen r ON r.oid = c.relowner
  LEFT JOIN pg_catalog.pg_class t ON t.oid = c.reltoastrelid
  WHERE n.nspname NOT IN ('pg_catalog', 'information_schema')
    AND n.nspname NOT LIKE 'pg_temp%' AND n.nspname NOT LIKE 'pg_toast_temp%'
), attr AS (
  SELECT n.nspname, c.relname, a.attnum, a.attname,
         pg_catalog.format_type(a.atttypid, a.atttypmod) AS typ,
         a.attnotnull, a.attacl::text AS acl, a.attidentity, a.attgenerated
  FROM pg_catalog.pg_attribute a
  JOIN pg_catalog.pg_class c ON c.oid = a.attrelid
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE a.attnum > 0 AND NOT a.attisdropped
    AND n.nspname NOT IN ('pg_catalog', 'information_schema')
    AND n.nspname NOT LIKE 'pg_temp%' AND n.nspname NOT LIKE 'pg_toast_temp%'
), fun AS (
  SELECT p.oid, n.nspname, p.proname,
         pg_catalog.pg_get_function_identity_arguments(p.oid) AS args,
         r.rolname AS owner, p.proacl::text AS acl, p.prosecdef, p.proconfig,
         p.provolatile, p.proparallel, p.proisstrict, l.lanname,
         CASE WHEN p.prokind IN ('f', 'p')
           THEN encode(pg_catalog.sha256(convert_to(pg_catalog.pg_get_functiondef(p.oid), 'UTF8')), 'hex')
           ELSE encode(pg_catalog.sha256(convert_to(p.prokind::text || ':' || p.proname, 'UTF8')), 'hex')
         END AS definition_sha256,
         p.prokind
  FROM pg_catalog.pg_proc p
  JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
  JOIN rollen r ON r.oid = p.proowner
  JOIN pg_catalog.pg_language l ON l.oid = p.prolang
  WHERE n.nspname NOT IN ('pg_catalog', 'information_schema')
    AND n.nspname NOT LIKE 'pg_temp%'
), idx AS (
  SELECT n.nspname, t.relname AS table_name, i.relname AS index_name,
         pg_catalog.pg_get_indexdef(x.indexrelid) AS definition,
         x.indisunique, x.indisprimary, x.indisvalid, x.indisready
  FROM pg_catalog.pg_index x
  JOIN pg_catalog.pg_class i ON i.oid = x.indexrelid
  JOIN pg_catalog.pg_class t ON t.oid = x.indrelid
  JOIN pg_catalog.pg_namespace n ON n.oid = t.relnamespace
  WHERE n.nspname NOT IN ('pg_catalog', 'information_schema')
    AND n.nspname NOT LIKE 'pg_temp%' AND n.nspname NOT LIKE 'pg_toast_temp%'
), con AS (
  SELECT n.nspname, c.relname, k.conname, k.contype,
         pg_catalog.pg_get_constraintdef(k.oid, true) AS definition,
         k.convalidated, fn.nspname AS ref_schema, fr.relname AS ref_table
  FROM pg_catalog.pg_constraint k
  JOIN pg_catalog.pg_class c ON c.oid = k.conrelid
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  LEFT JOIN pg_catalog.pg_class fr ON fr.oid = k.confrelid
  LEFT JOIN pg_catalog.pg_namespace fn ON fn.oid = fr.relnamespace
  WHERE n.nspname NOT IN ('pg_catalog', 'information_schema')
    AND n.nspname NOT LIKE 'pg_temp%'
), trg AS (
  SELECT n.nspname, c.relname, t.tgname, t.tgisinternal, t.tgenabled,
         pg_catalog.pg_get_triggerdef(t.oid, true) AS definition,
         pn.nspname AS func_schema, p.proname AS func_name,
         cn.conname AS constraint_name
  FROM pg_catalog.pg_trigger t
  JOIN pg_catalog.pg_class c ON c.oid = t.tgrelid
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  JOIN pg_catalog.pg_proc p ON p.oid = t.tgfoid
  JOIN pg_catalog.pg_namespace pn ON pn.oid = p.pronamespace
  LEFT JOIN pg_catalog.pg_constraint cn ON cn.oid = t.tgconstraint
  WHERE n.nspname NOT IN ('pg_catalog', 'information_schema')
    AND n.nspname NOT LIKE 'pg_temp%'
), pol AS (
  SELECT n.nspname, c.relname, p.polname, p.polcmd, p.polpermissive,
         pg_catalog.pg_get_expr(p.polqual, p.polrelid) AS using_expr,
         pg_catalog.pg_get_expr(p.polwithcheck, p.polrelid) AS check_expr
  FROM pg_catalog.pg_policy p
  JOIN pg_catalog.pg_class c ON c.oid = p.polrelid
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
), defacl AS (
  SELECT r.rolname AS owner, n.nspname, d.defaclobjtype, d.defaclacl::text AS acl
  FROM pg_catalog.pg_default_acl d
  JOIN rollen r ON r.oid = d.defaclrole
  LEFT JOIN pg_catalog.pg_namespace n ON n.oid = d.defaclnamespace
), dep_auth_users AS (
  SELECT DISTINCT
    CASE d.classid
      WHEN 'pg_catalog.pg_constraint'::regclass THEN 'constraint'
      WHEN 'pg_catalog.pg_trigger'::regclass THEN 'trigger'
      WHEN 'pg_catalog.pg_class'::regclass THEN 'relation'
      WHEN 'pg_catalog.pg_proc'::regclass THEN 'function'
      ELSE d.classid::regclass::text
    END AS class,
    d.deptype,
    CASE
      WHEN d.classid = 'pg_catalog.pg_constraint'::regclass THEN (
        SELECT n.nspname || '.' || c.relname || '.' || k.conname
        FROM pg_catalog.pg_constraint k
        JOIN pg_catalog.pg_class c ON c.oid = k.conrelid
        JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
        WHERE k.oid = d.objid)
      WHEN d.classid = 'pg_catalog.pg_trigger'::regclass THEN (
        SELECT n.nspname || '.' || c.relname || '.' || t.tgname
        FROM pg_catalog.pg_trigger t
        JOIN pg_catalog.pg_class c ON c.oid = t.tgrelid
        JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
        WHERE t.oid = d.objid)
      WHEN d.classid = 'pg_catalog.pg_class'::regclass THEN (
        SELECT n.nspname || '.' || c.relname
        FROM pg_catalog.pg_class c
        JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
        WHERE c.oid = d.objid)
      ELSE d.objid::text
    END AS object
  FROM pg_catalog.pg_depend d
  WHERE d.refobjid = 'auth.users'::regclass
), beschreibung AS (
  SELECT n.nspname, c.relname, d.description
  FROM pg_catalog.pg_description d
  JOIN pg_catalog.pg_class c ON c.oid = d.objoid
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE d.classoid = 'pg_catalog.pg_class'::regclass
)
SELECT jsonb_build_object(
  'schemas', coalesce((SELECT jsonb_agg(jsonb_build_object(
      'name', nspname, 'owner', owner, 'acl', acl) ORDER BY nspname) FROM ns), '[]'::jsonb),
  'relations', coalesce((SELECT jsonb_agg(jsonb_build_object(
      'schema', nspname, 'name', relname, 'kind', relkind, 'owner', owner, 'acl', acl,
      'rls', relrowsecurity, 'force_rls', relforcerowsecurity, 'persistence', relpersistence,
      'replident', relreplident, 'has_triggers', relhastriggers, 'has_index', relhasindex,
      'checks', relchecks, 'toast', toast_name) ORDER BY nspname, relname, relkind) FROM rel), '[]'::jsonb),
  'attributes', coalesce((SELECT jsonb_agg(jsonb_build_object(
      'schema', nspname, 'relation', relname, 'num', attnum, 'name', attname, 'type', typ,
      'not_null', attnotnull, 'acl', acl, 'identity', attidentity, 'generated', attgenerated)
      ORDER BY nspname, relname, attnum) FROM attr), '[]'::jsonb),
  'functions', coalesce((SELECT jsonb_agg(jsonb_build_object(
      'schema', nspname, 'name', proname, 'args', args, 'owner', owner, 'acl', acl,
      'security_definer', prosecdef, 'config', to_jsonb(proconfig), 'volatility', provolatile,
      'parallel', proparallel, 'strict', proisstrict, 'language', lanname,
      'kind', prokind, 'definition_sha256', definition_sha256)
      ORDER BY nspname, proname, args) FROM fun), '[]'::jsonb),
  'indexes', coalesce((SELECT jsonb_agg(jsonb_build_object(
      'schema', nspname, 'table', table_name, 'name', index_name, 'definition', definition,
      'unique', indisunique, 'primary', indisprimary, 'valid', indisvalid, 'ready', indisready)
      ORDER BY nspname, table_name, index_name) FROM idx), '[]'::jsonb),
  'constraints', coalesce((SELECT jsonb_agg(jsonb_build_object(
      'schema', nspname, 'table', relname, 'name', conname, 'type', contype,
      'definition', definition, 'validated', convalidated,
      'ref_schema', ref_schema, 'ref_table', ref_table)
      ORDER BY nspname, relname, conname) FROM con), '[]'::jsonb),
  'triggers', coalesce((SELECT jsonb_agg(jsonb_build_object(
      'schema', nspname, 'table', relname, 'name', tgname, 'internal', tgisinternal,
      'enabled', tgenabled, 'definition', definition, 'function', func_schema || '.' || func_name,
      'constraint', constraint_name)
      ORDER BY nspname, relname, tgname) FROM trg), '[]'::jsonb),
  'policies', coalesce((SELECT jsonb_agg(jsonb_build_object(
      'schema', nspname, 'table', relname, 'name', polname, 'cmd', polcmd,
      'permissive', polpermissive, 'using', using_expr, 'check', check_expr)
      ORDER BY nspname, relname, polname) FROM pol), '[]'::jsonb),
  'roles', coalesce((SELECT jsonb_agg(jsonb_build_object(
      'name', rolname, 'super', rolsuper, 'inherit', rolinherit, 'createrole', rolcreaterole,
      'createdb', rolcreatedb, 'login', rolcanlogin, 'bypassrls', rolbypassrls)
      ORDER BY rolname) FROM pg_catalog.pg_roles), '[]'::jsonb),
  'default_acl', coalesce((SELECT jsonb_agg(jsonb_build_object(
      'owner', owner, 'schema', nspname, 'type', defaclobjtype, 'acl', acl)
      ORDER BY owner, nspname, defaclobjtype) FROM defacl), '[]'::jsonb),
  'auth_users_abhaengigkeiten', coalesce((SELECT jsonb_agg(jsonb_build_object(
      'class', class, 'deptype', deptype, 'object', object)
      ORDER BY class, object, deptype) FROM dep_auth_users WHERE object IS NOT NULL), '[]'::jsonb),
  'comments', coalesce((SELECT jsonb_agg(jsonb_build_object(
      'schema', nspname, 'relation', relname, 'description', description)
      ORDER BY nspname, relname) FROM beschreibung), '[]'::jsonb),
  'systemkatalog_fingerprint', jsonb_build_object(
      'pg_proc', (SELECT count(*) FROM pg_catalog.pg_proc),
      'pg_class', (SELECT count(*) FROM pg_catalog.pg_class),
      'pg_namespace', (SELECT count(*) FROM pg_catalog.pg_namespace),
      'pg_constraint', (SELECT count(*) FROM pg_catalog.pg_constraint),
      'pg_trigger', (SELECT count(*) FROM pg_catalog.pg_trigger),
      'pg_depend', (SELECT count(*) FROM pg_catalog.pg_depend)
  )
);
