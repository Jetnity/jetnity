-- SCHREIBT. Nimmt die Freigabe zurück. Die serverseitige Durchsetzung endet
-- damit ohne neuen Deploy innerhalb von etwa 30 Sekunden. Codes bleiben gültig.

DELETE FROM mfa_wiederherstellung_private.freigabe;
