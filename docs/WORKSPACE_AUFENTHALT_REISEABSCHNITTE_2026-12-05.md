# Reise-Workspace vor Launch – Bauauftrag und Prüfstand

Status: in Arbeit, nur Draft; unabhängiges TL-Review und danach eigene Work-Sichtabnahme offen. Release 2 HOLD.

## Lokaler Datums-Kontrastfix (07.12.2026)

PO-Korrektur auf Ausgang `158373665b56e4c536c577256cf26f38658f7b92`: Nur `[data-planpunkt-editor] .reise-datum-trigger strong` übernimmt `var(--wn-text)`. Keine Kalender-, Datums- oder Speicherlogik geändert. Die sichtbaren Anfangs-/Endwerte verwendeten in Dunkel die feste dunkle Ersatzfarbe und erreichten gegen den tatsächlichen Editorhintergrund nur **1,0505620858983105:1**.

Der neue Browser-Regressionstest öffnet den echten Editor mit zwei ausgefüllten Datumswerten, bindet die Messung an beide `strong`-Elemente und verwendet die wirksamen, zusammengesetzten Hintergründe. Er prüft ungerundet mindestens 4,5:1, Kalender öffnen/schliessen, Rückkehr zum Kalenderknopf und unveränderte Gastdaten. Auf unveränderter Ausgangs-CSS: 4/4 dunkle Kombinationen FAIL, 4/4 helle PASS. Nach der Farbkorrektur: Chromium/WebKit × Hell/Dunkel × 390/1280, 8/8 PASS. TypeScript und gezielter Lint PASS. Der anschliessende Work-Nachweis bindet Bilder, Tastaturbefund und Messwerte an den vollständigen lokalen Fix-Commit.

Frühere Flug-, Rückkehrfokus-, Speicher-/Reload- und 20-Paar-Belege bleiben an `158373665b56e4c536c577256cf26f38658f7b92` gebunden; der Farbfix wiederholt keine vollständige Sichtmatrix. Einfaches Mac-WebKit-Tab bleibt BLOCKED, ein ausdrücklich erlaubter Ersatzweg wird getrennt ausgewiesen. Gehostete Sichtabnahme BLOCKED, ihre 20 Paare NOT_RUN. Alle sechs Speicherfragen bleiben offen.

Kein Push, solange das Ausbleiben eines automatischen Vercel-Deployments und Guthabenverbrauchs für diesen Branch nicht nachgewiesen ist. Keine Skip-Marker oder Konfigurationsumgehung. Pflicht-CI für den Fix bis dahin ausstehend. Draft, Release 2 HOLD; kein Ready, Merge oder Deploy.

## TL-Nachkorrektur zu Head 789b9aac (06.12.2026)

Die vier CHANGES-REQUIRED-Befunde werden im selben Draft #1340 korrigiert. Der vollständige neue Head und seine Pflicht-CI werden im PR gebunden; die frühere CI #5112 ist kein Nachweis für den neuen Stand.

| TL-Befund | Korrektur und gezielter Nachweis |
| --- | --- |
| Zulässige Tagesverschiebung über eine Aufenthaltsgrenze verschluckt einen Eintrag | Der vorhandene Änderungsvertrag bleibt unverändert. Unterkunft, Aktivität und Notiz werden nach Verschieben/Reload als offene Zuordnung sowohl am gespeicherten Ort als auch am neuen Tagesort gezeigt. Hinweis nennt beide Orte. Test belegt unveränderte Orts-/Datums-/Preisdaten, gleiche ID, einmalige Kosten und Rückverschieben. |
| Uhrzeit wird beim Sortieren ignoriert | Anzeige und Sortierung verwenden denselben lokalen Zeitpunkt. Bei Ankunft gilt die Ankunft des jeweiligen Abschnitts, sonst dessen Beginn; erst bei gleichen Daten/Uhrzeiten folgen Position und ID. Tests: 18:00/09:00 trotz umgekehrter Position, unterschiedliche Abfahrts-/Ankunftsfolge, Gleichstände und offene Uhrzeit. Keine neue Zeitzone oder Dauer. |
| Einzeichentitel hat zu schmale Trefferfläche | Mindestbreite zusätzlich zur Mindesthöhe: 44 × 44 px. Titel «A» in Chromium/WebKit, Hell/Dunkel bei 1280 px/100 % und 320 px/200 %: gemessen 44 × 44 bzw. 44 × 48 px, vier innere Ecktreffer und tatsächlicher Zeigerklick am Rand öffnen das Original. Langer Titel bleibt umbrochen. |
| Hin-/Rückflug mit Umstieg wird zur falschen Gesamtkante | Vorhandene Legs werden einzeln ausgewertet; pro Leg erster Start und letzte Ankunft, keine Aufhebung der Leg-Grenzen und keine Umdeutung des Umsteigeorts zum Aufenthalt. Zürich → Bangkok und Bangkok → Zürich jeweils über Doha: Bangkok-Ankunft 10.12., 13:30, Weiterreise 13.12., 19:00. Beide öffnen dieselbe Original-ID. Kostenposten einmal, gespeicherter Flugpreis CHF 600 einmal. Dieser Lesebeleg ist keine Freigabe neuer Nutzerpreise. |

Die rein abgeleitete Anzeige enthält eine Referenz auf das Original, den anzuzeigenden lokalen Zeitpunkt und gegebenenfalls den Flugteilindex. Kein neues persistentes Objekt und kein alternativer Schreibweg. Alle sechs Speicherfreigaben bleiben offen. Unabhängiges TL-Review und die separate Live/Preview-Sichtabnahme bleiben erforderlich; die lokale Browserautomation ist keine echte Geräteabnahme. Der frühere offene einfache WebKit-Tabweg wird nicht als PASS umgewertet.

Gezielter Nachtest: 67/67 fachliche Prüfungen PASS (Aufenthalt, Gast-Reload, isolierte Kontoschreibgrenze, Datums-Satzpunkt, Mobilität und bestehende Route). Chromium einschliesslich der bestehenden PR-B-Regressionen 10/10 PASS. Zusätzliche Chromium-/WebKit-Matrix: 36 Fälle PASS (24 bestehende Breite-/Theme-/Schrift-Kombinationen, acht Einzeichentitel-Fälle, vier kombinierte Ortszuordnungs-/Sortier-/Flugteil-Fälle), 24 synthetische lokale Screenshots. Textkontrast im Chromium-Nachtest mindestens 6,78:1 Hell / 9,60:1 Dunkel. Build, Typecheck, Lint der betroffenen Dateien, Export-/Erreichbarkeits-/Paket-, API-Schutz- und Schemabezugsprüfung PASS. Keine Anbieteranfragen oder gehosteten Schreibzugriffe; alle Testbrowser geschlossen. Vollständige Pflicht-CI des neuen Heads und unabhängiges TL-Review werden separat im Draft nachgelesen.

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
| Zeitzone für Abfahrt und Ankunft | `TripItem` → `trip_items`, Gastübernahme und Rücklesen; nur ein altes `time_zone`-Feld vorhanden | Zwei nullable IANA-Zeitzonen samt Validierung, Abbildung und endpointgerechten Zeit-Constraints; keine Gerätezeitzone als Ersatz; heutige Constraints verlangen Anfang vor Ende und verhindern allein bekannte Ankunft sowie lokal rückwärts laufende Datumswechsel |
| Flugnummer je Segment | `RouteSegment` und `flug_route_itinerary_metadata(text,jsonb)` kanonisieren nur Flughäfen und lokale Daten/Uhrzeiten | Nullable Flugnummer im typisierten Segment und im bestehenden SQL-Kanonisierer ergänzen; keine Verwendung der geschützten Provider-/Buchungsreferenz als Ersatz |
| Eigene Autofahrt | `mobility_mode` erlaubt rail/bus/ferry/transfer | Expliziter Auto-Modus; Mietabholung/-rückgabe weiterhin eigenständige Fakten, kein stiller Bedeutungswechsel |
| Preisstand | `TripItem`/`trip_items` haben Betrag/Währung, keinen Preiszeitpunkt | Nullable Zeitpunkt mit Nutzer-/Anbieterherkunft; bis dahin Preisstand ausdrücklich unbekannt |
| Manuell erfasster Flug-/Unterkunfts-/Aktivitäts-/Notizpreis | `trip_items_flug_handelsfelder_schuetzen()` schützt für flight/stay/activity/note alle kommerziellen Felder; nur transfer/rental_car erlauben Nutzerpreise | Separat freigegebener Nutzerpreisvertrag; Provider-/Buchungsschutz nicht abschwächen |
| Unterlagen am Abschnitt | Kein persistenter Datei-/Belegvertrag am `TripItem` | Typisierte, zugriffsgeschützte Eintragsbindung mit Upload-/Löschvertrag und einmaliger Referenz; keine Freitext- oder Browser-Ersatzablage |

Die Lücken werden nicht durch Metadaten, Freitext, nur lokale Browserfelder oder erfundene externe Bestätigungen verdeckt. Nicht ausreichend belegte Zuordnungen bleiben offen. Alle unabhängigen Teile werden weitergeführt.

## Spätere Schritte, nicht Teil dieses PRs

Hotel-, Mietwagen- und Aktivitätenangebote, bepreiste Verbindungen sowie Flugstatus erst nach eigenem Auftrag mit geeigneten Anbieter-, Datenschutz- und Kostenfreigaben. Keine Suche oder Aktivierung in diesem Auftrag.

## Abnahme

Nachtfähre A → B, Unterkunft 10.–13. (drei Nächte), anschliessender Zug; gleiche ID an beiden Orten und einmalige Kosten. Gast-/Konto-Reload und alte Reisen erhalten. CHF/EUR getrennt, Nullbetrag/fehlender Preis/fehlender Preisstand unterscheidbar. Fehlende und mehrdeutige Zeitangaben nicht zu definitiven Dauern hochstufen. Hell/Dunkel, 320 px, 200 %, Tastatur und Fokus. Durch Migration blockierte Fälle ausdrücklich offen, kein vollständiges Work-PASS dafür.

## Gelieferter Teilumfang und verbleibende Grenzen

- Vier Aufenthaltsbereiche öffnen denselben Originaleintrag. Ankunft und Weiterreise werden anhand strukturierter Orte und Daten zugeordnet, nicht anhand eines Titels. Gleiche Ortsnamen, widersprüchliche IDs und wiederholte Aufenthalte bleiben bei fehlender Eindeutigkeit offen.
- Bestehender manueller Editor: Unterkunftstermine, Zug/Fähre/Bus/Transfer mit Endpunkten und Verbindungsnummer sowie Mietwagen mit getrennten Abhol-/Rückgabeangaben. Bereits unterstützte Felder werden über Gast- und Kontopfad gespeichert; kein neuer Seitenkanal. Flugroute weiterhin über den bestehenden manuellen Flugeditor, ohne neue Zeitzonen-/Preisbehauptung.
- Nutzerpreise nur für Verbindung/Mietwagen; CHF/EUR getrennt, 0 und fehlender Betrag unterscheidbar. Die CHF-Unterkunft im synthetischen Lesebeispiel ist ein bestehender gespeicherter Betrag, **kein Beleg für eine neue manuelle Unterkunftspreis-Speicherung oder deren Kontoübernahme**. Der bestehende Handelsfeldschutz bleibt unverändert.
- Geschützte Reiseleistungen bleiben gegen Inhaltsänderung gesperrt. Tageszuordnung übernimmt denselben Eintrag. Eigenes Buchungshäkchen und Verbindungsnummer bleiben Nutzerangaben; keine erreichbare externe Bestätigung wird erfunden.
- Chronologie und drei Unterkunftsnächte sind belegt. Echte Dauer bleibt ohne beide Endpunktzeitzonen offen. Die bestehende Karte nennt direkte Verbindungen weiterhin Luftlinien; kein Routinganbieter wird zugeschaltet.
- Kein vollständiger Nachweis für Zweizeitzonenflug, eigene Autofahrt, frei unabhängige unbekannte Endpunkte, Preiszeitpunkt und Abschnittsunterlage. Die Tabelle oben beschreibt die erforderliche Erweiterung. Aktuelle Endzeit-/Enddatum-Constraints setzen einen Anfang voraus; vollständige Unbekannt-Unterstützung ist damit ebenfalls offen. Bahnhofs-/Hafennamen ohne eindeutige gespeicherte Ortsbindung werden nicht automatisch einem beliebigen gleichnamigen Aufenthaltsort zugeschlagen.

## Lokale Nachweise vom 05.12.2026

| Prüfung | Ergebnis und Reichweite |
| --- | --- |
| Fachliche Regressionen | 507/507 PASS plus zusätzlicher Datumsgrenzentest: neue Aufenthaltsfälle plus bestehende Gast-, Schema-, Kontoabbildungs-/Übernahme-, manuelle Flug-/Unterkunfts-, Buchungs-, Kosten-, Chronologie- und Konflikttests |
| Gast-Reload | Reale bestehende Speicherfunktionen mit lokalem Speicher: Fähre/Mietwagen, gleiche IDs, Nullpreis, veraltete Bearbeitung abgewiesen, selbst gebucht und nach Reload geschützt |
| Kontopfad | Isolierter Datenbankgrenzen-Test: Owner-/Reise-/Tag-/Versionsfilter, einmaliger Write, konkurrierende/fehlende Antwort und geschützte Objekte; **keine gehostete Konto-/Datenbankprüfung** |
| Chromium + WebKit | Je 12 Kombinationen: 320/390/1280 px × Hell/Dunkel × 100/200 %. Vier Bereiche und Editor ohne Seiten-/Textüberlauf; mindestens 44-px-Felder und Knöpfe, Speichern/Reload desselben Fährdatensatzes. Reine Browserautomation, keine echte Geräteabnahme |
| Textkontrast | Gemessen in beiden Engines: mindestens 6,78:1 Hell und 9,60:1 Dunkel in den vier Aufenthaltsbereichen |
| Chromium-Tastatur | Editor per Enter, Escape mit Rückkehr zum selben vollständig sichtbaren Auslöser, sichtbarer 3-px-Fokus und Weiter-Tab geprüft |
| Mac-WebKit einfacher Tab | **BLOCKED/OFFEN**: Nach Escape ist der Auslöser korrekt fokussiert und sichtbar; anschliessender einfacher Tab erreicht den nächsten Knopf nicht. Derselbe Prozess überspringt auch den unveränderten nativen Kontrollknopf zwischen zwei Eingabefeldern. Keine Präferenzänderung oder Option-Tab als Ersatz. Optionaler WebKit-Tastaturtest bleibt dafür rot |
| Bestehende Premium-B-Browserregression | 5/5 Chromium-Fälle PASS: Übersicht/Plan, wiederholte Orte, neutrale Verkehrsarten, manuelle Notiz mit Reload, Fotoausfall; zusammen mit den neuen Chromium-Fällen 8/8 |
| Andere Gerätezeitzone | 8/8 Aufenthaltsfälle zusätzlich mit Prozesszeitzone Pacific/Honolulu PASS; lokale Tage und Nächte unverändert |
| Bestehende Quellverträge | 10/10 PASS für Reiseplan-/Besuchertext-Regressionen |
| Build und Typecheck | Lokal erfolgreich; keine Deployment-Aktion |
| Lint und Hygiene | Lint, Erreichbarkeit, Exporte, Abhängigkeiten, API-Schutz und Schemabezug erfolgreich |
| Vollständiger lokaler Core-Lauf | **Nicht erfolgreich abgeschlossen**, Exit 137. Bereits vorher 9 Top-Level-Fehler in unberührten Bereichen: 3 native Tastaturtests, fehlende lokale PostgreSQL-Binaries, PG16-Nachweise und privater Importer mit macOS-Symlink-Pfaden. Keine Behebung oder Abschwächung dieser fremden Tests in diesem PR |

Die neue Chromium-Suite ist Bestandteil der regulären Core-Testauswahl. WebKit wird ergänzend mit `AUFENTHALT_WEBKIT=1` geprüft. Die Pflicht-CI und der vollständige Head stehen in Draft #1340. Kein lokaler Teilnachweis ersetzt die vollständige grüne Pflicht-CI, unabhängige TL-Abnahme oder spätere Live/Preview-Sichtabnahme.

## Gezielte TL-Korrekturen A/B vom 06.12.2026

Ausgang `7190ca221dd5c90a201863c2ee73314e5fb0888c`; ausschliesslich die zwei verbliebenen Befunde zu mehrteiligen Flügen. Die bereits abgenommenen Korrekturen 1–3 sowie die sechs offenen Speicherfreigaben bleiben bestehen.

- **A – Segmentfolge:** Aufenthaltsendpunkte und angezeigte Ortszeiten nutzen je gespeichertem Flugteil denselben vorhandenen Routenbeweis. Die rekonstruierte Folge ist eine reine Lesesicht; Original-ID, Segmentdaten, Flugteilgrenzen und Kosten bleiben unverändert. Nicht eindeutig verbundene Segmente erzeugen keine Ankunft/Weiterreise. Der betroffene Flugteil bleibt bei seinem gespeicherten Aufenthalt als offen sichtbar, mit verständlichem Hinweis und ohne erfundene Ortszeiten. Andere eindeutig belegte Flugteile bleiben nutzbar.
- **B – Rückkehrfokus:** Die Bearbeiten-Aktion übergibt ihren tatsächlich geklickten Auslöser. Ihre lokale Ansichtskennung enthält Aufenthalt, Tag, Bereich, Original-ID und Flugteil; sie wird nicht gespeichert. Nach dem Schliessen wird genau diese Aktion wiedergefunden. Der Sichtabgleich wartet auf das wieder eingesetzte Aufenthaltslayout und bleibt an die bestehende Fokusgeneration gebunden. Keine Änderung des Speichervorgangs.

Vor der Korrektur schlugen die neuen Regressionen mit fehlender Bangkok-Ankunft und Rückkehr zu `ankommen`/Flugteil 0 fehl. Danach: 61/61 fachliche Tests einschliesslich bestehender Routenchronologie, Gast-/Kontospeichergrenzen, Originalidentität, einmalig CHF 600 und offenem unverbundenem Flugteil bestanden. Die lokale Browserregression prüft die umgekehrt gespeicherte Folge sowie Escape **und** Abbrechen in Chromium und Mac-WebKit, 390 px, Hell/Dunkel. Nach dem Schliessen keine Test-Fokus-/Scrollhilfe: Auslöser, Bereich, Flugteil, Feldbox, beide Randtreffer und sichtbarer Fokus werden gemessen; synthetischer Speicher bleibt bytegleich. Die Pflicht-CI führt diese Regressionen mit Chromium aus.

Die gesonderte, bereits dokumentierte Einschränkung des einfachen Tabs im nativen Mac-WebKit bleibt offen; sie wird nicht durch die bestandene Rückkehrfokusprüfung ersetzt. Keine neue Geräte-/Live-Sichtabnahme, kein KI-/Anbieteraufruf, keine Migration oder Konfigurationsänderung. Unabhängige TL-Nachprüfung erforderlich; Draft und Release 2 HOLD bleiben bestehen.
