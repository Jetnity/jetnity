-- SCHREIBT. Nur nach ausdrücklichem PO-Go und nach nachpruefung.sql.
--
-- Hält fest, dass die Installation stimmt und höchstens so viele Konten mit 2FA
-- ohne gültige Codes sind wie erlaubt. Sonst bricht der Aufruf ab und ändert
-- nichts. Eine Zahl über 0 ist eine eigene PO-Entscheidung: Diese Konten kommen
-- ohne ihre Authenticator-App nicht mehr hinein.

SELECT mfa_wiederherstellung_private.freigeben(0);
