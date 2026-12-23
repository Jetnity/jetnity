-- Nimmt nur die Objekte aus install.sql zurück. Kein CASCADE: Hängt etwas
-- anderes daran, bricht der Rückbau ab und löscht nichts.
-- Vorher JETNITY_MFA_AAL2_ENFORCEMENT und danach JETNITY_MFA_RECOVERY_CODES
-- ausschalten. Alle gespeicherten Codes werden dabei ungültig.

BEGIN;

DROP FUNCTION IF EXISTS public.mfa_wiederherstellung_loeschen(uuid);
DROP FUNCTION IF EXISTS public.mfa_wiederherstellung_einloesen(uuid, uuid, text);
DROP FUNCTION IF EXISTS public.mfa_wiederherstellung_versuch(uuid);
DROP FUNCTION IF EXISTS public.mfa_wiederherstellung_ersetzen(uuid, text, text, text[]);
DROP FUNCTION IF EXISTS public.mfa_wiederherstellung_stand(uuid);
DROP TABLE IF EXISTS mfa_wiederherstellung_private.codes;
DROP TABLE IF EXISTS mfa_wiederherstellung_private.saetze;
DROP SCHEMA IF EXISTS mfa_wiederherstellung_private;

NOTIFY pgrst, 'reload schema';

COMMIT;
