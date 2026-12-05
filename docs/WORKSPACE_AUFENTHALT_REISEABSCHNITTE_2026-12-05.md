# Reise-Workspace vor Launch – Bauauftrag und Prüfstand

Status: in Arbeit, nur Draft; unabhängiges TL-Review und danach eigene Work-Sichtabnahme offen. Release 2 HOLD.

## Verbindliche Basis

- PO-Auftrag vom 05.12.2026, neuer Branch `feat/workspace-aufenthalt-reiseabschnitte`.
- Exakter Ausgang: `34d8796e9b91dd5c92f4259d2b867835ec228bf5` (main).
- Main-CI [#5106](https://github.com/Jetnity/jetnity/actions/runs/47563706627): 12/12 Jobs erfolgreich, vor Branch-Anlage unabhängig gelesen.
- PR D #1337 ist enthalten. Der zuvor blockierte Ausgang `b634a8da5` wird nicht als neue Basis verwendet.

Alles in diesem Auftrag bleibt manuell, ohne KI und kostenlos für Besucher nutzbar. Keine Vorbereitung oder Aktivierung von KI, Abo oder Zahlung. Keine neuen Anbieter, Schlüssel, laufenden Kosten oder Überwachung. Kein Ready, Merge oder Deploy durch Work.

## Bestehender main

Der kanonische Reisegraph enthält Einträge mit stabiler ID, Tag und Etappe. Gast- und Kontopfad haben manuelle Editoren, Versions-/Konfliktprüfung, Tageszuordnung, ausdrücklich als Nutzerangabe markierte Buchungen, getrennte Währungssummen, Nachtfahrt-Fortsetzungen und als Luftlinie bezeichnete Kartensegmente. Ein mehrtägiger Aufenthalt ist bereits ein einzelner Unterkunftseintrag.

Der neue Bereich verwendet diese Daten und Schreibwege weiter. Er erzeugt keine Kopien für Ankunft, Weiterreise, Kosten oder Tagesfortsetzungen.

## Umsetzung in getrennten Commits

1. Aufenthalte aus dem vorhandenen Graphen in Ankommen / Hier bleiben / Hier unternehmen / Weiterreisen darstellen. Strukturierte Orts- und Datumsbezüge auswerten, Mehrdeutigkeit offenlassen; beide Enden öffnen dieselbe Eintrags-ID.
2. Die vorhandene manuelle Bearbeitung und dauerhafte Speicherung für bereits unterstützte Felder vervollständigen. Gemerkt/eingeplant und Nutzerbuchung klar unterscheiden. Bestehende Herkunft, Buchungsschutz, Identität und Konfliktschutz erhalten.
3. Chronologie, Nächte, Preis-/Währungswahrheit und Luftlinien gemeinsam prüfen. Fehlende Zeitzonen ergeben keine behauptete Reisedauer.
4. Isolierte Gast-/Kontotests, Regressionen, Typecheck, Lint, Build und Hygieneprüfungen. Lokale Browsernachweise mit synthetischen Daten; die abschliessende Work-Sichtabnahme folgt separat nach grüner Pflicht-CI und TL-PASS.

Betroffene Module: `lib/trips`, `lib/mobility`, bestehende Reiseplan-/Editor-Komponenten, lokale Tests und Dokumentation. Keine neuen Anbieter-/KI-APIs. Keine zusätzlichen Pakete vorgesehen. Risiken sind falsche Mehrfachzuordnung bei wiederholten Orten, doppelte Preise, Zeitdeutung ohne Zeitzone und verlorene Änderungen; diese werden fachlich und über die vorhandenen Schreibgrenzen geprüft.

## Speicherlücken: separates PO-Go erforderlich

Keine Migration, Supabase-, Auth-, RLS- oder Production-Änderung in diesem Auftrag. Die folgenden Anforderungen sind mit dem bestehenden Konto-Speichervertrag noch nicht vollständig umsetzbar:

| Angabe | Betroffener Weg | Kleinste erforderliche Vertragsänderung, noch nicht umgesetzt |
| --- | --- | --- |
| Zeitzone für Abfahrt und Ankunft | `TripItem` → `trip_items`, Gastübernahme und Rücklesen; nur ein altes `time_zone`-Feld vorhanden | Zwei nullable IANA-Zeitzonen samt Validierung, Abbildung und endpointgerechten Zeit-Constraints; keine Gerätezeitzone als Ersatz |
| Eigene Autofahrt | `mobility_mode` erlaubt rail/bus/ferry/transfer | Expliziter Auto-Modus; Mietabholung/-rückgabe weiterhin eigenständige Fakten, kein stiller Bedeutungswechsel |
| Preisstand | `TripItem`/`trip_items` haben Betrag/Währung, keinen Preiszeitpunkt | Nullable Zeitpunkt mit Nutzer-/Anbieterherkunft; bis dahin Preisstand ausdrücklich unbekannt |
| Manuell erfasster Flugpreis | Bestehender Flug-Trigger schützt kommerzielle Felder | Separat freigegebener Nutzerpreisvertrag; Provider-/Buchungsschutz nicht abschwächen |
| Unterlagen am Abschnitt | Kein persistenter Datei-/Belegvertrag am `TripItem` | Typisierte, zugriffsgeschützte Eintragsbindung mit Upload-/Löschvertrag und einmaliger Referenz; keine Freitext- oder Browser-Ersatzablage |

Die Lücken werden nicht durch Metadaten, Freitext, nur lokale Browserfelder oder erfundene externe Bestätigungen verdeckt. Nicht ausreichend belegte Zuordnungen bleiben offen. Alle unabhängigen Teile werden weitergeführt.

## Spätere Schritte, nicht Teil dieses PRs

Hotel-, Mietwagen- und Aktivitätenangebote, bepreiste Verbindungen sowie Flugstatus erst nach eigenem Auftrag mit geeigneten Anbieter-, Datenschutz- und Kostenfreigaben. Keine Suche oder Aktivierung in diesem Auftrag.

## Abnahme

Nachtfähre A → B, Unterkunft 10.–13. (drei Nächte), anschliessender Zug; gleiche ID an beiden Orten und einmalige Kosten. Gast-/Konto-Reload und alte Reisen erhalten. CHF/EUR getrennt, Nullbetrag/fehlender Preis/fehlender Preisstand unterscheidbar. Fehlende und mehrdeutige Zeitangaben nicht zu definitiven Dauern hochstufen. Hell/Dunkel, 320 px, 200 %, Tastatur und Fokus. Durch Migration blockierte Fälle ausdrücklich offen, kein vollständiges Work-PASS dafür.
