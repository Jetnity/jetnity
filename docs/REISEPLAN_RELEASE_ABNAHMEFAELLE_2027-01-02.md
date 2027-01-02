# Reiseplan-Release – kontrollierte Abnahmefälle

**Vorbereitet am 02.01.2027, noch nicht ausgeführt.** Jeder Fall steht auf OFFEN, bis jemand Ergebnis, Umgebung, Commit und Zeit einträgt. Die Ausführung braucht einen eigenen Auftrag des Technical Lead.

## Voraussetzungen

- Die vollständige CI einschliesslich PG17 ist auf dem Exact Head grün.
- Umgebung und Commit sind notiert. Zuerst Preview, danach Production.
- Testkonto und Testreisen enthalten keine echten Reisendaten. Am Ende werden sie gelöscht.
- Geprüft wird in Safari auf einem iPhone, in Chrome auf einem Android-Gerät und in einem Desktop-Browser.
- Die Entwicklerwerkzeuge zeichnen Netzwerk und Konsole auf. Keine Buchung, keine Zahlung.
- Fälle mit echten Anbietern (F3 bis F5, K3 bis K5, C1 bis C4) nur mit ausdrücklicher Freigabe. Ein Flugvergleich und «Karte laden» lösen echte Abrufe aus.

## Gastreise

| Nr. | Schritte | Erwartet | Stand |
|---|---|---|---|
| G1 | Ohne Konto unter `/planen` eine Reise mit drei Zielen und Zeitraum erstellen | Reise öffnet sich, Ziele und Daten stimmen | OFFEN |
| G2 | Seite neu laden, Browser schliessen und wieder öffnen | Reise ist unverändert da | OFFEN |
| G3 | Eintrag anlegen, ändern, auf einen anderen Tag verschieben, löschen | Jede Änderung bleibt nach dem Neuladen | OFFEN |
| G4 | Zweite Reise ohne Konto erstellen | Hinweis, dass ohne Konto eine Reise möglich ist; die erste bleibt erhalten | OFFEN |
| G5 | Reise ohne Zeitraum und Reise mit 21 Tagen öffnen | «Zeitraum noch offen» statt erfundener Daten; spätere Tage lassen sich öffnen | OFFEN |

## Kontoreise

| Nr. | Schritte | Erwartet | Stand |
|---|---|---|---|
| A1 | Mit der Gastreise aus G1 anmelden | Genau eine Reise im Konto, mit allen Einträgen | OFFEN |
| A2 | Eintrag ändern, auf einem zweiten Gerät öffnen | Gleicher Stand | OFFEN |
| A3 | Dieselbe Reise in zwei Tabs ändern, zuerst im einen, dann im anderen speichern | Der zweite Tab meldet den Konflikt, nichts wird still überschrieben | OFFEN |
| A4 | Netz trennen, speichern, Netz verbinden, erneut speichern | Fehlermeldung, Eingabe bleibt, am Ende genau ein Eintrag | OFFEN |
| A5 | Adresse der Reise mit einem zweiten Testkonto öffnen | Kein Zugriff und keine Reisedaten | OFFEN |

## Orte und Ideen

| Nr. | Schritte | Erwartet | Stand |
|---|---|---|---|
| O1 | An einem leeren Tag «Ort hinzufügen», eigenen Ort eintragen | Der Eintrag steht an diesem Tag | OFFEN |
| O2 | Für Tokio und Kyoto je eine Idee hinzufügen | Genau ein Eintrag, die Idee ist danach ausgeblendet | OFFEN |
| O3 | Schnell doppelt auf dieselbe Idee tippen | Genau ein Eintrag | OFFEN |
| O4 | Ein Ziel ohne Ideen öffnen, zum Beispiel Osaka | Ehrlicher Hinweis mit Weg zu «Organisieren» | OFFEN |
| O5 | Ortsnamen mit Umlauten, Emoji und langem Text eintragen | Gespeichert oder mit klarer Meldung abgelehnt, nie gekürzt | OFFEN |

## Flugvergleich

| Nr. | Schritte | Erwartet | Stand |
|---|---|---|---|
| F1 | Ohne Einwilligung suchen | Hinweis zur Einwilligung, kein Abruf beim Anbieter | OFFEN |
| F2 | Premium Economy und First Class ansehen | «Derzeit nicht verfügbar», keine Suche | OFFEN |
| F3 | Mit Einwilligung in Economy und Business suchen | Ergebnisse in der gewählten Klasse; Buchung erst beim Partner | OFFEN |
| F4 | Formular ausfüllen, Einwilligung ändern, Seite neu laden | Eingaben bleiben, keine automatische Suche | OFFEN |
| F5 | Manuelle Flugroute mit vier Abschnitten speichern | Gespeichert; ein fünfter Abschnitt ist nicht möglich | OFFEN |

## Karten

| Nr. | Schritte | Erwartet | Stand |
|---|---|---|---|
| K1 | Optionale Cookies ablehnen, Reiseplan öffnen | Plan und Jetnity-Karte sind nutzbar, kein Abruf bei Google | OFFEN |
| K2 | Tag wählen, danach «Ganze Reise» | Karte und Plan zeigen dieselbe Auswahl | OFFEN |
| K3 | «Karte laden» antippen | Google Maps lädt erst jetzt | OFFEN |
| K4 | «Kartenzustimmung widerrufen» | Karte verschwindet, keine weiteren Abrufe, Plan bleibt bedienbar | OFFEN |
| K5 | Nach K4 neu laden | Google Maps bleibt aus | OFFEN |

Die Routenberechnung bleibt gesperrt. «Weg anzeigen» darf keinen Abruf bei Google Routes auslösen.

## CMP-Widerruf

| Nr. | Schritte | Erwartet | Stand |
|---|---|---|---|
| C1 | Flugvergleich in Tab A offen, in Tab B unter «Datenschutz-Einstellungen» alles ablehnen | Der Rahmen in Tab A verschwindet, keine neuen Abrufe | OFFEN |
| C2 | In Tab A «Erneut laden», navigieren, neu laden | Kein Abruf ohne neue Einwilligung | OFFEN |
| C3 | Erneut zustimmen, ohne zu suchen | Keine automatische Suche | OFFEN |
| C4 | Nach C3 bewusst neu suchen | Flugvergleich funktioniert wieder | OFFEN |
| C5 | Während der ganzen Prüfung Konsole beobachten | Kein CSP-Verstoss zu `eval`, keine unbehandelten Fehler | OFFEN |

## Abbruch

Sofort stoppen und melden, wenn Daten verloren gehen, fremde Reisen sichtbar sind, ein Anbieter ohne Einwilligung angefragt wird oder ein Eintrag doppelt entsteht.

## Was schon automatisch geprüft ist

Lokal decken `reise-ablauf`, `reise-entdecken` und `reise-rahmen` (Gast, Konto, Orte, Ideen, Karte), `travelpayouts-consent-p1` und `release.browser.test.ts` (Flugvergleich und Widerruf in zwei Tabs) sowie `kartenrahmen` (Karte und Widerruf) diese Abläufe mit Chromium und künstlichen Antworten ab. Sie ersetzen weder echte Geräte noch den echten Banner oder echte Anbieter.
