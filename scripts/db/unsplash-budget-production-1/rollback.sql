-- UNAPPLIED. Nimmt nur die Zeile dieses BG1-Nachfolgers zurück.
-- Die Budget-Objekte entfernt scripts/db/unsplash-budget-1/rollback.sql.
-- Das Schema official_v3_guard_private bleibt, wenn es andere Objekte trägt.

BEGIN;

DO $$
BEGIN
  IF to_regclass('official_v3_guard_private.bg1_prod_unsplash_budget_v1') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS bg1_prod_unsplash_budget_v1_immutable
      ON official_v3_guard_private.bg1_prod_unsplash_budget_v1;
    DROP TABLE official_v3_guard_private.bg1_prod_unsplash_budget_v1;
  END IF;
END;
$$;

DROP FUNCTION IF EXISTS official_v3_guard_private.bg1_prod_unsplash_budget_v1_immutable();

COMMIT;
