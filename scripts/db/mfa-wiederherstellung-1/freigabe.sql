-- SCHREIBT und SCHALTET EIN. Nur nach ausdrücklichem PO-Go und nach nachpruefung.sql.
-- Die Durchsetzung gilt danach innerhalb von etwa 30 Sekunden, ohne neuen Deploy.
--
-- Hält fest, dass die Installation stimmt und höchstens so viele Konten mit 2FA
-- ohne gültige Codes sind wie erlaubt. Sonst bricht der Aufruf ab und ändert
-- nichts. Eine Zahl über 0 ist eine eigene PO-Entscheidung: Diese Konten kommen
-- ohne ihre Authenticator-App nicht mehr hinein.
--
-- Die ausgegebene Kennung sofort als JETNITY_MFA_AAL2_ENFORCEMENT eintragen und neu
-- deployen. Erst dann übersteht die Durchsetzung auch den Verlust dieser Zeile. Nach
-- einem Widerruf und einer neuen Freigabe gehört die neue Kennung hinein.

SELECT mfa_wiederherstellung_private.freigeben(0) AS kennung;
