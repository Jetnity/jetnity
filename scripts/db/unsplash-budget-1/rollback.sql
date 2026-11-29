-- UNAPPLIED. Nimmt nur die bekannten Objekte dieses Pakets zurück.
-- Eine Transaktion. Ein Fehler nimmt alles zurück. Kein Teilzustand.
-- Bricht ab, bevor etwas gelöscht wird, wenn eine Sicht oder eine fremde Funktion
-- davon abhängt. Abhaengigkeiten ausserhalb des Pakets werden nicht mitentfernt.
-- Eine schon abgebrochene Ausführung lässt die Objekte stehen.

BEGIN;

DO $$
DECLARE
  fremd text;
BEGIN
  SELECT string_agg(DISTINCT onsp.nspname || '.' || obj.relname, ', ' ORDER BY onsp.nspname || '.' || obj.relname)
    INTO fremd
  FROM pg_depend d
  JOIN pg_class ref ON ref.oid = d.refobjid
  JOIN pg_namespace rn ON rn.oid = ref.relnamespace
  JOIN pg_rewrite rw ON rw.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
  JOIN pg_class obj ON obj.oid = rw.ev_class
  JOIN pg_namespace onsp ON onsp.oid = obj.relnamespace
  WHERE rn.nspname = 'unsplash_budget_private'
    AND ref.relkind = 'r'
    AND obj.oid <> ref.oid;

  IF fremd IS NOT NULL THEN
    RAISE EXCEPTION 'rollback: unerwartete Abhängigkeit %', fremd;
  END IF;

  SELECT string_agg(DISTINCT pn.nspname || '.' || p.proname, ', ' ORDER BY pn.nspname || '.' || p.proname)
    INTO fremd
  FROM pg_depend d
  JOIN pg_class ref ON ref.oid = d.refobjid
  JOIN pg_namespace rn ON rn.oid = ref.relnamespace
  JOIN pg_proc p ON p.oid = d.objid AND d.classid = 'pg_proc'::regclass
  JOIN pg_namespace pn ON pn.oid = p.pronamespace
  WHERE rn.nspname = 'unsplash_budget_private'
    AND ref.relkind = 'r'
    AND pn.nspname IS DISTINCT FROM 'unsplash_budget_private'
    AND p.proname NOT IN (
      'unsplash_budget_reservieren',
      'unsplash_budget_freigeben',
      'unsplash_budget_sperren',
      'unsplash_budget_darf_senden',
      'unsplash_budget_sendung_schliessen'
    );

  IF fremd IS NOT NULL THEN
    RAISE EXCEPTION 'rollback: unerwartete Abhängigkeit %', fremd;
  END IF;
END;
$$;

DROP FUNCTION IF EXISTS public.unsplash_budget_sendung_schliessen(uuid);
DROP FUNCTION IF EXISTS public.unsplash_budget_freigeben();
DROP FUNCTION IF EXISTS public.unsplash_budget_darf_senden();
DROP FUNCTION IF EXISTS public.unsplash_budget_reservieren();
DROP FUNCTION IF EXISTS public.unsplash_budget_sperren(integer, uuid);
DROP FUNCTION IF EXISTS unsplash_budget_private.ist_dienst();
DROP TABLE IF EXISTS unsplash_budget_private.sendung;
DROP TABLE IF EXISTS unsplash_budget_private.aufrufe;
DROP TABLE IF EXISTS unsplash_budget_private.sperre;
DROP SCHEMA IF EXISTS unsplash_budget_private;

COMMIT;
