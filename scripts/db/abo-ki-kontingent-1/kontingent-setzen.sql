-- SCHREIBT. Ändert das kostenlose Testkontingent ohne neuen Deploy. Zahl anpassen:
-- 0 schaltet es ab. Gilt für die nächste Anfrage jedes Kontos.
--
-- Schon verbrauchte Anfragen zählen weiter. Eine höhere Zahl schenkt deshalb jedem
-- Konto die Differenz und ist ein ausdrücklicher Produktentscheid.

UPDATE abo_private.ki_regel SET gratis_anfragen = 0, geaendert_um = now() RETURNING gratis_anfragen;
