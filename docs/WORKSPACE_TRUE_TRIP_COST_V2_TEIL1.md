# True Trip Cost V2, Teil 1 – erfasste Kosten in der Übersicht

Stand: 20.12.2026  
Branch: `feat/true-trip-cost-v2-teil1`  
Basis: `975e3ad2bf7c8ca8d683dbf1c58de13d6cc95bd8`

Die Kostenkarte der Reiseübersicht zeigt gespeicherte Beträge als **erfasste Kosten**. Rechnung und Preislesung bleiben `kostenbild()` und `preisLesen()`. Es gibt keine Währungsumrechnung, keine neue Route und keine Anbieterpreise.

## Anzeige

- Jede Währung steht für sich. Die Summe heisst «Erfasste Kosten».
- Fehlen relevante Preise, sind Preise ungültig oder Originale widersprüchlich, steht das direkt bei den Summen. Die bestehenden Zähler `ohnePreis`, `ungueltig` und `mehrdeutig` bleiben die Grundlage. Es gibt keine neue Abdeckungsquote.
- Leere Reise, fehlende Preise und ausschliesslich ungültige Angaben bleiben unterscheidbar.
- Ein gültiger Nullpreis bleibt erfasst. Eine Notiz ohne Preis bleibt kein fehlender Preis.
- Der Budgetrest ist der rechnerische Unterschied zwischen Budget und erfassten Kosten. Bei unvollständigen Angaben steht kein unqualifiziertes «Noch … frei». Unvergleichbare Währungen erzeugen keinen Budgetrest.
- Die Aufschlüsselung gruppiert nur die bereits gelesenen Kostenposten nach Art und Währung. Zwischensummen treffen die bestehende Währungssumme.
- «Gebucht» bleibt eine Nutzermarkierung.

## Unverändert

Eigene Unterkunftspreise aus #1348 bleiben im normalen Produkt deaktiviert. Transfer- und Mietwagenpreise, Datenmodell, Schreibadapter und Speicherverträge bleiben unverändert. Speicherinstallation bleibt NO-GO.

Auch bei vollständig erfassten Angaben behauptet die Karte keine garantierten tatsächlichen Reisekosten und keine aktuellen Anbieterpreise.
