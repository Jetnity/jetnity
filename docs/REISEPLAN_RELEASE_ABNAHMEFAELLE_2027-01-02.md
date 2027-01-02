# Reiseplan-Release – kontrollierte Abnahmefälle

**Auf echten Geräten noch nicht ausgeführt.** «Stand» bleibt OFFEN, bis jemand Ergebnis, Umgebung, Commit und Zeit einer Preview oder von Production einträgt. Diese Ausführung braucht einen eigenen Auftrag des Technical Lead.

Die Spalte «Lokal» zeigt die Vorprüfung vom 02.01.2027, 13:30 bis 13:45 UTC, am Production-Build von `a85f189f`. Sie lief in Chromium und WebKit auf Linux, mit einer Datenbank aus allen 76 Migrationen, künstlichen Konten und ohne Internet.

| Kürzel | Bedeutung |
|---|---|
| bestanden | In Chromium (1280 px) und WebKit (1280 px) bestanden; G1 bis G5, O1 bis O5 und K1 zusätzlich bei 390 px in Chromium |
| teilweise | Nur ein Teil der Erwartung ist lokal prüfbar oder erfüllt, siehe «Befunde der Vorprüfung» |
| Preview | Lokal nicht ausführbar. Braucht den echten Banner oder Anbieter in der geschützten Preview |

## Voraussetzungen

- Die vollständige CI einschliesslich PG17 ist auf dem Exact Head grün.
- Umgebung und Commit sind notiert. Zuerst Preview, danach Production.
- Testkonto und Testreisen enthalten keine echten Reisendaten. Am Ende werden sie gelöscht.
- Geprüft wird in Safari auf einem iPhone, in Chrome auf einem Android-Gerät und in einem Desktop-Browser.
- Die Entwicklerwerkzeuge zeichnen Netzwerk und Konsole auf. Keine Buchung, keine Zahlung.
- Fälle mit echten Anbietern (F3 bis F5, K3 bis K5, C1 bis C4) nur mit ausdrücklicher Freigabe. Ein Flugvergleich und «Karte laden» lösen echte Abrufe aus.

## Gastreise

| Nr. | Schritte | Erwartet | Lokal | Stand |
|---|---|---|---|---|
| G1 | Ohne Konto unter `/planen` eine Reise mit drei Zielen und Zeitraum erstellen | Reise öffnet sich, Ziele und Daten stimmen | bestanden | OFFEN |
| G2 | Seite neu laden, Browser schliessen und wieder öffnen | Reise ist unverändert da | bestanden | OFFEN |
| G3 | Eintrag anlegen, ändern, auf einen anderen Tag verschieben, löschen | Jede Änderung bleibt nach dem Neuladen | bestanden | OFFEN |
| G4 | Zweite Reise ohne Konto erstellen | Hinweis, dass ohne Konto eine Reise möglich ist; die erste bleibt erhalten | bestanden | OFFEN |
| G5 | Reise ohne Zeitraum und Reise mit 21 Tagen öffnen | «Zeitraum noch offen» statt erfundener Daten; spätere Tage lassen sich öffnen | bestanden | OFFEN |

## Kontoreise

| Nr. | Schritte | Erwartet | Lokal | Stand |
|---|---|---|---|---|
| A1 | Mit der Gastreise aus G1 anmelden | Genau eine Reise im Konto, mit allen Einträgen | bestanden | OFFEN |
| A2 | Eintrag ändern, auf einem zweiten Gerät öffnen | Gleicher Stand | bestanden | OFFEN |
| A3 | Dieselbe Reise in zwei Tabs ändern, zuerst im einen, dann im anderen speichern | Der zweite Tab meldet den Konflikt, nichts wird still überschrieben | bestanden | OFFEN |
| A4 | Netz trennen, speichern, Netz verbinden, erneut speichern | Fehlermeldung, Eingabe bleibt, am Ende genau ein Eintrag | bestanden | OFFEN |
| A5 | Adresse der Reise mit einem zweiten Testkonto öffnen | Kein Zugriff und keine Reisedaten | bestanden | OFFEN |

## Orte und Ideen

| Nr. | Schritte | Erwartet | Lokal | Stand |
|---|---|---|---|---|
| O1 | An einem leeren Tag «Ort hinzufügen», eigenen Ort eintragen | Der Eintrag steht an diesem Tag | bestanden | OFFEN |
| O2 | Für Tokio und Kyoto je eine Idee hinzufügen | Genau ein Eintrag, die Idee ist danach ausgeblendet | bestanden | OFFEN |
| O3 | Schnell doppelt auf dieselbe Idee tippen | Genau ein Eintrag | bestanden | OFFEN |
| O4 | Ein Ziel ohne Ideen öffnen, zum Beispiel Osaka | Ehrlicher Hinweis mit Weg zu «Organisieren» | bestanden | OFFEN |
| O5 | Ortsnamen mit Umlauten, Emoji und langem Text eintragen | Gespeichert oder mit klarer Meldung abgelehnt, nie gekürzt | teilweise | OFFEN |

## Flugvergleich

| Nr. | Schritte | Erwartet | Lokal | Stand |
|---|---|---|---|---|
| F1 | Ohne Einwilligung suchen | Hinweis zur Einwilligung, kein Abruf beim Anbieter | teilweise | OFFEN |
| F2 | Premium Economy und First Class ansehen | «Derzeit nicht verfügbar», keine Suche | bestanden | OFFEN |
| F3 | Mit Einwilligung in Economy und Business suchen | Ergebnisse in der gewählten Klasse; Buchung erst beim Partner | Preview | OFFEN |
| F4 | Formular ausfüllen, Einwilligung ändern, Seite neu laden | Eingaben bleiben, keine automatische Suche | Preview | OFFEN |
| F5 | Manuelle Flugroute mit vier Abschnitten speichern | Gespeichert; ein fünfter Abschnitt ist nicht möglich | bestanden | OFFEN |

## Karten

| Nr. | Schritte | Erwartet | Lokal | Stand |
|---|---|---|---|---|
| K1 | Optionale Cookies ablehnen, Reiseplan öffnen | Plan und Jetnity-Karte sind nutzbar, kein Abruf bei Google | bestanden | OFFEN |
| K2 | Tag wählen, danach «Ganze Reise» | Karte und Plan zeigen dieselbe Auswahl | bestanden | OFFEN |
| K3 | «Karte laden» antippen | Google Maps lädt erst jetzt | Preview | OFFEN |
| K4 | «Kartenzustimmung widerrufen» | Karte verschwindet, keine weiteren Abrufe, Plan bleibt bedienbar | Preview | OFFEN |
| K5 | Nach K4 neu laden | Google Maps bleibt aus | Preview | OFFEN |

Die Routenberechnung bleibt gesperrt. «Weg anzeigen» darf keinen Abruf bei Google Routes auslösen.

## CMP-Widerruf

| Nr. | Schritte | Erwartet | Lokal | Stand |
|---|---|---|---|---|
| C1 | Flugvergleich in Tab A offen, in Tab B unter «Datenschutz-Einstellungen» alles ablehnen | Der Rahmen in Tab A verschwindet, keine neuen Abrufe | Preview | OFFEN |
| C2 | In Tab A «Erneut laden», navigieren, neu laden | Kein Abruf ohne neue Einwilligung | Preview | OFFEN |
| C3 | Erneut zustimmen, ohne zu suchen | Keine automatische Suche | Preview | OFFEN |
| C4 | Nach C3 bewusst neu suchen | Flugvergleich funktioniert wieder | Preview | OFFEN |
| C5 | Während der ganzen Prüfung Konsole beobachten | Kein CSP-Verstoss zu `eval`, keine unbehandelten Fehler | bestanden | OFFEN |

## Befunde der Vorprüfung

- **O5:** Umlaute und Emoji bleiben erhalten. Das Feld nimmt höchstens 120 Zeichen an. Wer 400 Zeichen einfügt, sieht im Feld nur die ersten 120, ohne Hinweis. Gespeichert wird genau, was im Feld steht. Das war schon vor der Sicherheitskorrektur so; ein Hinweis wäre eine UI-Änderung und ist nicht Teil dieses Auftrags.
- **F1:** Ohne eingerichteten Anbieter meldet die Suche «Die Flugsuche ist gerade nicht verfügbar.» und ruft nichts ab. Den Hinweis zur Einwilligung zeigt erst die Preview mit eingerichtetem Anbieter.
- **A4:** Auch wenn die Datenbank speichert und nur ihre Antwort verloren geht, entsteht nach dem erneuten Versuch genau ein Eintrag.

## Abbruch

Sofort stoppen und melden, wenn Daten verloren gehen, fremde Reisen sichtbar sind, ein Anbieter ohne Einwilligung angefragt wird oder ein Eintrag doppelt entsteht.

## Was schon automatisch geprüft ist

Lokal decken `reise-ablauf`, `reise-entdecken` und `reise-rahmen` (Gast, Konto, Orte, Ideen, Karte), `travelpayouts-consent-p1` und `release.browser.test.ts` (Flugvergleich und Widerruf in zwei Tabs) sowie `kartenrahmen` (Karte und Widerruf) diese Abläufe mit Chromium und künstlichen Antworten ab. Sie ersetzen weder echte Geräte noch den echten Banner oder echte Anbieter.
