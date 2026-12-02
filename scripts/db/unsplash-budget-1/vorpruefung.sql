-- UNAPPLIED. Nur lesend. Bricht ab, wenn die Voraussetzungen fehlen oder der
-- Zähler schon existiert. Ändert nichts.

DO $$
BEGIN
  IF current_user NOT IN ('postgres', 'supabase_admin') THEN
    RAISE EXCEPTION 'vorpruefung: Sitzung ist %, erwartet postgres oder supabase_admin', current_user;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    RAISE EXCEPTION 'vorpruefung: Rolle anon fehlt';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    RAISE EXCEPTION 'vorpruefung: Rolle authenticated fehlt';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    RAISE EXCEPTION 'vorpruefung: Rolle service_role fehlt';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'unsplash_budget_private') THEN
    RAISE EXCEPTION 'vorpruefung: Schema unsplash_budget_private existiert schon';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname LIKE 'unsplash_budget_%'
  ) THEN
    RAISE EXCEPTION 'vorpruefung: eine Funktion unsplash_budget_* existiert schon';
  END IF;
END;
$$;
