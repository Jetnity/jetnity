# Reiseprüfung und «Als Nächstes»

**Stand 12.12.2026.** #1342 ist gemergt. #1346 belegt den Weg vom bearbeiteten Original über den neuen Kostenbefund zur Fähre und zurück. Die headgebundenen Work-Abnahmen und offenen Browser- und Kontonachweise stehen im [Funktionsinventar](WORKSPACE_FUNKTIONSSTAND_2026-12-12.md).

Die Übersicht leitet ihre Empfehlungen aus den gespeicherten Einträgen der aktuellen Reise ab. Sie öffnet den vorhandenen Planpunkt, Reisetag oder das Formular der betroffenen Person. Die Prüfung selbst schreibt keine Daten. Gast- und Kontoreisen verwenden dieselbe Ableitung. Die Karte «Deine Route» zeigt denselben Bericht nur als Ausschnitt zu Aufenthalten, Verbindungen, Flügen und Zeiten; siehe [Route Feasibility, Teil 1](WORKSPACE_ROUTE_FEASIBILITY_TEIL1.md).

## Bewertungsgrundlage

| Bereich | Daten und Grenzen |
| --- | --- |
| Aufenthalte und Verbindungen | Zusammenhängende Besuche, lokale Daten und belegte Endpunkte aus dem Aufenthaltsmodul. Hin- und Rückflug bleiben getrennt. Unklare Zuordnungen bleiben offen. Ein freier Tag braucht keine Aktivität. |
| Nächte | Gespeicherte Belegungsintervalle und nachgewiesene Fahrnächte. Ein lokaler Datumswechsel bei einem Flug belegt keine Nacht an Bord. Eine manuell ausdrücklich als Nachtfähre oder Nachtzug bezeichnete Verbindung kann genau die Übergangsnacht zwischen ihren eindeutig zugeordneten Besuchen abdecken. Mehrdeutige Verbindungen, vermerkte Umstiege und widersprüchliche Ortszeiten lassen die Nacht offen. Gleichzeitig gespeicherte Unterkünfte können mehrere Personen betreffen. |
| Termine | Der bestehende Zeitprüfer unterscheidet absolute Zeitpunkte, Ortszeiten und Schätzungen. Fehlende Zeitzonen erlauben keine sichere Umsteigezeit. Geschützte Einträge behalten beim Verschieben ihr gespeichertes Datum. |
| Kosten | Das bestehende Kostenbild summiert Originaleinträge einmal pro Währung. Ein fehlender Betrag, ein ungültiger Betrag und ein gespeicherter Nullbetrag haben verschiedene Bedeutungen. Der Budgetvergleich folgt derselben Währungsvoraussetzung wie die Kostenkarte. |
| Einreise | Vorhandene Readiness-Anzeige und gespeicherte Personendaten. Der Dokumenteditor ist nur bei vorhandenem Bearbeitungsweg ein Handlungsziel. Eine unbekannte amtliche Prüfung bleibt offen. |

«Als Nächstes» priorisiert belegte Konflikte, dann belegte zeitnahe Aufgaben, Planungslücken, ergänzbare Angaben und übrige Empfehlungen. Ein zugeordneter Reisetag heute oder morgen sowie ein entsprechend fälliges Dokument machen eine Aufgabe zeitnah. Befunde ohne Handlung bleiben als Information zugänglich. Kritische Sicherheitswarnungen sind auch ohne Aktion unmittelbar sichtbar. Die bis zu drei Empfehlungen bleiben separat. Die stabile Befund-ID entscheidet Gleichstände. Die Berichtsgrenzen und die getrennten Angaben zur Auswertbarkeit gelten auch für die Übersicht.

## Reproduzierbare Prüfungen

| Szenarien | Testgegenstand |
| --- | --- |
| A01–A03, A16–A17 | Freie Tage, gezielte Unterkunftslücke, Nachtfähre, Nacht beim Umstieg, Neuberechnung nach Korrektur, leerer Plan |
| A04–A09 | Überschneidung mit Originalreferenzen, lokale oder absolute Zeitbasis, fehlender Weg, vorhandener Zug, Flugteile mit Umstieg und Rückreise, wiederholter Ort |
| A10–A12, A15 | Fehlender Preis gegenüber Null, CHF/EUR, einmalige Kosten, eigene Buchungsmarkierung |
| A13–A14 | Amtlicher Status bei fehlender Grundlage, Dokumenthinweis und erreichbare Person |
| A18–A21 | Priorität, Gruppierung, gleicher Graph für Gast und Konto, unveränderte Daten beim Öffnen, begrenzte Auswertung ungültiger Daten |

Die fachlichen Fälle stehen in `lib/trips/trip-audit-v1/workspace.test.ts` neben den bestehenden Regressionen für Zeit- und Verbindungsvergleiche. `workspace-browser.test.ts` öffnet den Workspace mit synthetischen Gastdaten, kontrolliert Netzwerkzugriffe, Reisebestand, Kontrast, Überlauf, Tippflächen und Rückkehrfokus. Auf dem Mac schliesst `TRIP_AUDIT_WEBKIT=1` WebKit zusätzlich zu Chromium ein.

## Offene Speicherverträge

Separate Zeitzonen für Abfahrt und Ankunft, Flugnummer je Segment, eigene Autofahrt, Preiszeitpunkt und Herkunft, manuelle Preise für Flug/Unterkunft/Aktivität/Notiz sowie Dokumente am Reiseabschnitt erfordern weiterhin separate Verträge.
