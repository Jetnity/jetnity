-- Nimmt nur die Objekte aus install.sql zurück. Kein CASCADE: Hängt etwas anderes
-- daran, bricht der Rückbau ab und löscht nichts.
--
-- Bricht ab, solange die Freigabe gilt oder Verbrauch oder Abos eingetragen sind. Mit
-- dem Verbrauch verschwände, wer sein Testkontingent schon aufgebraucht hat; nach einer
-- neuen Installation bekäme jedes Konto ein zweites. Das ist ein Produktentscheid.

BEGIN;

DO $$
BEGIN
  IF to_regclass('abo_private.ki_regel') IS NOT NULL THEN
    LOCK TABLE abo_private.ki_regel, abo_private.ki_verbrauch, abo_private.abos IN ACCESS EXCLUSIVE MODE;
    IF EXISTS (SELECT 1 FROM abo_private.ki_regel WHERE freigegeben) THEN
      RAISE EXCEPTION 'Freigabe besteht noch: zuerst widerruf.sql';
    END IF;
    IF EXISTS (SELECT 1 FROM abo_private.ki_verbrauch) OR EXISTS (SELECT 1 FROM abo_private.abos) THEN
      RAISE EXCEPTION 'Verbrauch oder Abos sind eingetragen: Löschen braucht einen Produktentscheid';
    END IF;
  END IF;
END;
$$;

DROP FUNCTION IF EXISTS public.abo_stand_uebernehmen(text, text, uuid, text, timestamptz, timestamptz, timestamptz);
DROP FUNCTION IF EXISTS public.ki_anfrage_beanspruchen(text, text, uuid, text);
DROP TABLE IF EXISTS abo_private.ki_verbrauch;
DROP TABLE IF EXISTS abo_private.abos;
DROP TABLE IF EXISTS abo_private.ki_regel;
DROP SCHEMA IF EXISTS abo_private;

NOTIFY pgrst, 'reload schema';

COMMIT;
