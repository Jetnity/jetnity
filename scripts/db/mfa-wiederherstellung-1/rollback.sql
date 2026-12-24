-- Nimmt nur die Objekte aus install.sql zurück. Kein CASCADE: Hängt etwas
-- anderes daran, bricht der Rückbau ab und löscht nichts.
-- Vorher widerruf.sql ausführen und JETNITY_MFA_AAL2_ENFORCEMENT leeren: Mit einer
-- Kennung darin hält die App die Durchsetzung, wenn die Datenbank nichts mehr davon
-- weiss. Solange eine Freigabe gilt, bricht der Rückbau ab. Alle Codes werden dabei ungültig.

BEGIN;

DO $$
BEGIN
  IF to_regclass('mfa_wiederherstellung_private.freigabe') IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM mfa_wiederherstellung_private.freigabe WHERE widerrufen_um IS NULL) THEN
      RAISE EXCEPTION 'Freigabe besteht noch: zuerst widerruf.sql';
    END IF;
  END IF;
END;
$$;

DROP FUNCTION IF EXISTS public.mfa_aal2_durchsetzung(uuid);
DROP FUNCTION IF EXISTS public.mfa_wiederherstellung_vertrag();

DROP FUNCTION IF EXISTS public.mfa_wiederherstellung_loeschen(uuid, uuid);
DROP FUNCTION IF EXISTS public.mfa_wiederherstellung_einloesen(uuid, uuid, text, boolean);
DROP FUNCTION IF EXISTS public.mfa_wiederherstellung_versuch(uuid);
DROP FUNCTION IF EXISTS public.mfa_wiederherstellung_ersetzen(uuid, uuid, text, text, text[]);
DROP FUNCTION IF EXISTS public.mfa_wiederherstellung_stand(uuid);
DROP FUNCTION IF EXISTS mfa_wiederherstellung_private.freigeben(bigint);
DROP FUNCTION IF EXISTS mfa_wiederherstellung_private.bereitschaft();
DROP FUNCTION IF EXISTS mfa_wiederherstellung_private.abweichungen();
DROP TABLE IF EXISTS mfa_wiederherstellung_private.freigabe;
DROP TABLE IF EXISTS mfa_wiederherstellung_private.codes;
DROP TABLE IF EXISTS mfa_wiederherstellung_private.saetze;
DROP SCHEMA IF EXISTS mfa_wiederherstellung_private;

NOTIFY pgrst, 'reload schema';

COMMIT;
