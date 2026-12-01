-- NUR FÜR DIE ISOLIERTE POSTGRESQL-17-PRÜFUNG. Nicht auf einer gehosteten
-- Datenbank ausführen. Die Funktion bildet den Ausschnitt von
-- official_v3_guard_private.catalog_status_v1() nach, der dieses Paket
-- tatsächlich sehen kann: gemeinsame Abhängigkeiten auf anon, authenticated
-- und service_role. Das Schema unsplash_budget_private und die fünf
-- öffentlichen Funktionen stehen nicht in der Namensliste der V6-Erfassung.
-- Tabellen, Indizes, Sequenz, Constraints, Policies und ist_dienst() fehlen
-- dort. Ein fester decoy:marker darf sich nicht ändern. Das ist keine Kopie
-- eines produktiven Katalogs.

CREATE SCHEMA IF NOT EXISTS official_v3_guard_private;

CREATE OR REPLACE FUNCTION official_v3_guard_private.catalog_status_v1()
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = pg_catalog
AS $$
  SELECT jsonb_build_object('decoy:marker', 'fest') || coalesce((
    SELECT jsonb_object_agg(
      'shared:' || d.dbid || ':' || d.classid || ':' || d.objid || ':' || d.objsubid
        || ':' || d.refclassid || ':' || d.refobjid || ':' || d.deptype::text,
      to_jsonb(d)
      ORDER BY d.dbid, d.classid, d.objid, d.objsubid, d.refclassid, d.refobjid, d.deptype
    )
    FROM pg_shdepend d
    JOIN pg_roles r ON r.oid = d.refobjid
    WHERE d.dbid = (SELECT oid FROM pg_database WHERE datname = current_database())
      AND d.refclassid = 'pg_authid'::regclass
      AND r.rolname IN ('anon', 'authenticated', 'service_role')
  ), '{}'::jsonb);
$$;
