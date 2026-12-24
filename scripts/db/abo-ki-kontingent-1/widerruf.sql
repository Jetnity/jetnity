-- SCHREIBT. Nimmt freigabe.sql zurück. Verbrauch und Abos bleiben stehen.
--
-- Danach gilt wieder der Weg von vor der Freigabe, sobald JETNITY_KI_ABO leer ist: KI auch
-- für Gäste, begrenzt durch die Kostenschranke. Wer KI ganz abschalten will, nimmt
-- stattdessen JETNITY_MODELL_AKTIV.

BEGIN;

UPDATE abo_private.ki_regel SET freigegeben = false, geaendert_um = now();
GRANT EXECUTE ON FUNCTION public.modell_kontingent_beanspruchen(text, text, text, uuid) TO service_role;

COMMIT;
