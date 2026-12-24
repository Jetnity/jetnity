-- SCHREIBT. Der einzige Weg, die serverseitige Durchsetzung zu beenden. Sie endet
-- ohne neuen Deploy innerhalb von etwa 30 Sekunden. Codes bleiben gültig.
--
-- Die Zeile bleibt mit dem Zeitpunkt des Widerrufs stehen. Nie stattdessen löschen:
-- Verschwundene Freigaben gelten als Störung und halten die Durchsetzung.

UPDATE mfa_wiederherstellung_private.freigabe SET widerrufen_um = clock_timestamp() WHERE widerrufen_um IS NULL;
