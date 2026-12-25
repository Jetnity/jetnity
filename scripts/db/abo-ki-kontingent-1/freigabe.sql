-- SCHREIBT und SCHALTET EIN. Nur nach ausdrücklichem PO-Go und nach nachpruefung.sql.
-- Bedingungen in README.md.
--
-- Entzieht zugleich dem bisherigen Weg das Recht. Fehlt später JETNITY_KI_ABO in der
-- Umgebung, ruft die App den alten Weg auf und bekommt ein Nein statt einer Anfrage
-- ohne Konto und Kontingent.

BEGIN;

REVOKE EXECUTE ON FUNCTION public.modell_kontingent_beanspruchen(text, text, text, uuid)
  FROM PUBLIC, anon, authenticated, service_role;
UPDATE abo_private.ki_regel SET freigegeben = true, geaendert_um = now();

DO $$
BEGIN
  IF has_function_privilege('service_role', 'public.modell_kontingent_beanspruchen(text,text,text,uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Der bisherige Weg ist noch offen';
  END IF;
  IF (SELECT count(*) FROM abo_private.ki_regel WHERE freigegeben) <> 1 THEN
    RAISE EXCEPTION 'Die Regel fehlt';
  END IF;
END;
$$;

COMMIT;
