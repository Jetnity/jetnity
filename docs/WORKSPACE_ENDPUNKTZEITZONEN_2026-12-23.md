# Abfahrts- und Ankunftszeitzonen als deaktiviertes Vorbereitungspaket

Stand: 23.12.2026  
Auftrag: verbindlicher TL-Auftrag, PO-Bau-Go 23.12.2026  
Implementierer: Grok Build  
Reviewer: «Jetnity Arbeitsplan Update 13»  
Basis: `main` `51f469c75bbd4beb7e6f17277862025f6b7bb960`  
Tree: `8c4af2b7bbdd638a56969f1996196a8a3b520d1c`  
Main-CI: [#5198](https://github.com/Jetnity/jetnity/actions/runs/51208531099), 12/12 PASS  

Draft only. Kein Ready, kein Merge, kein Production-Deploy, keine Speicherinstallation, keine Aktivierung.

## Ausgangsbasis

Live geprüft vor der Umsetzung:

| Prüfung | Ergebnis |
| --- | --- |
| `main` | `51f469c75bbd4beb7e6f17277862025f6b7bb960` |
| Parents | `a2eb1f235691ba80ac6ef1451f07bf73e27d1d92`, `aba6380e65f68fc7450c473f82682fdfeb433d3a` |
| Tree | `8c4af2b7bbdd638a56969f1996196a8a3b520d1c` |
| Main-CI | #5198, completed/success, 12/12 |
| #1359 | gemergt, Merge `a2eb1f235691ba80ac6ef1451f07bf73e27d1d92` |
| #1360 | gemergt, Merge `51f469c75bbd4beb7e6f17277862025f6b7bb960` |
| Offene PRs | nur Draft [#1353](https://github.com/Jetnity/jetnity/pull/1353) Unsplash. Unberührt. |

## Kanonischer Vertrag

Zwei getrennte optionale Angaben:

- `departureTimeZone` / `departure_time_zone` — «Zeitzone bei Abfahrt»
- `arrivalTimeZone` / `arrival_time_zone` — «Zeitzone bei Ankunft»

`types/trips.ts` bleibt der installierte Pin (17666 Bytes, SHA-256 `cdf7a10fa6060cc732e923c7e7239dafe58f26e1e79cd057e62ea14ebefcf3d4`). Die Workspace-Felder liegen additiv in `lib/trips/endpunkt-zeitzonen.ts`.

Gültig sind IANA-Kennungen inklusive `UTC`. Ungültig sind Offsets, `Z` und mehrdeutige Kürzel wie `CST` oder `IST`. Es gibt keine externe Zeitzonen-API.

Das bestehende einzelne Feld `trip_items.time_zone` wird weder gelesen noch in die neuen Felder übernommen. Bestehende Ortszeiten bleiben unverändert.

## Zeitberechnung

Eine rechnerische Dauer entsteht nur bei vollständigem Abfahrtsdatum, Abfahrtszeit, Abfahrtszeitzone, Ankunftsdatum, Ankunftszeit und Ankunftszeitzone. Die Ortszeit muss am jeweiligen Datum eindeutig auflösbar sein.

- Sommer- und Winterzeit folgen den IANA-Regeln des Reisedatums.
- Nicht existierende Ortszeiten in der Sommerzeitlücke bleiben unbestimmt.
- Doppelt vorkommende Ortszeiten in der Winterzeitüberlappung bleiben unbestimmt.
- Eine frühere lokale Ankunftsuhrzeit wird nicht automatisch auf den Folgetag geschoben.
- Negative tatsächliche Zeitfolgen bleiben offen.
- Das Ergebnis hängt nicht von der Gerätezeitzone ab.

Beispiel: Zürich 10.01.2027 18:00 `Europe/Zurich` nach Bangkok 11.01.2027 10:00 `Asia/Bangkok` ergibt 10 Stunden. Das ist keine Anbieterbestätigung und keine garantierte tatsächliche Reisedauer.

Die bestehende Zeitprüfung `tripZeitpruefung()` verwendet eindeutig aufgelöste Endpunktzeiten für Transfer- und Flugsummary-Ereignisse. Mehrsegmentige Flugsegmente erhalten die Gesamtzeitzonen nicht.

## Consumer- und Konfliktmatrix

| Verbraucher | Rolle | Änderung in diesem Slice |
| --- | --- | --- |
| `types/trips.ts` | installierter Pin | unverändert |
| `trip_items.time_zone` | altes Einzelfeld | unverändert, keine Doppelzuordnung |
| `lib/trips/endpunkt-zeitzonen.ts` | Workspace-Vertrag | neu |
| `lib/trips/schema.ts` | Gastlesen | optionale Felder, ohne Default |
| `lib/trips/abbildung.ts` | Konto-Readback und Nutzlast | liest neue Spalten; Übernahme gesperrt |
| `lib/trips/gastspeicher.ts` | Gastschreiben | fail-closed ohne Vertrag |
| `lib/trips/trip-plan-integrated/manual.ts` | Bearbeitung | Schreiben nur mit Vertrag |
| `lib/trips/trip-plan-integrated/account-write.ts` | Kontoschreiber | Schreiben nur mit Vertrag |
| `lib/mobility/schema.ts` / `manuell.ts` | manuelle Verbindung | optionale Zonen, Suche unverändert |
| `PlanpunktEditor` / `FlugBestand` | Editoren | Felder nur mit isoliertem Vertrag |
| `ManuelleVerbindung` | Kalender-Hash-Pin | unverändert; Hash `1257552f…5f2d` |
| `AufenthaltTeile` | Anzeige | Dauer nur bei vollständigen Angaben |
| `trip-timeline-temporal-review-1.ts` | bestehende Zeitprüfung | Instant nur bei eindeutigen Zonen |
| Flugsegmente / `flugRouteManuellSchema` | Segmentvertrag | unverändert |
| `#1360` `car` | eigenes Paket | unverändert deaktiviert |
| `#1348` Unterkunftspreis | eigenes Paket | unverändert deaktiviert |
| Mietwagen | Abholung/Rückgabe | keine Fahrt, keine Zonenpflicht |

## Aktivierungsgrenze

Die installierte Datenbank hat die neuen Spalten nicht. Deshalb bleibt der normale Produktpfad deaktiviert.

- Kein ENV-Schalter.
- Keine automatische Aktivierung durch Merge oder Build.
- Produkteditoren übergeben `vorbereiteterEndpunktzeitzonenvertrag` nicht.
- Neue Schreibversuche ohne Vertrag scheitern fail-closed.
- Vorhandene Zonen bleiben ohne Vertrag erhalten und werden nicht still entfernt.
- Gastübernahme mit neuen Zonen bleibt gesperrt.
- Isolierter Nachweis nur mit dem vorbereiteten Vertrag.

## SQL-Kandidat

Datei: `scripts/db/endpunkt-zeitzonen-1/endpoint-timezones.CANDIDATE.sql`

Nicht in `supabase/migrations/`. Nicht installiert. Keine Ausführung gegen Supabase Dev, Production oder eine bestehende persistente Datenbank.

Inhalt: zwei nullable Spalten, Format-CHECKs, bisherige lokale Reihenfolge für Einträge ohne eindeutig auflösbare Endpunktzonen, `reise_anlegen()` übernimmt die neuen JSON-Felder. `time_zone` bleibt. Keine RLS-, Rollen- oder Auth-Änderung.

Die lokale Reihenfolge entfällt nicht allein wegen zweier Zeitzonenzeichenfolgen. Bei vollständigen Endpunktangaben für `transfer` und `flight` gilt die tatsächliche Zeitfolge: beide Kennungen müssen eindeutig auflösbar sein, und die Ankunft muss tatsächlich nach der Abfahrt liegen. Die Mehrdeutigkeitsprüfung ist nicht auf 60 Minuten beschränkt und erfasst unter anderem 30-, 120- und 180-Minuten-Übergänge. Ungültige Kennungen, lokal aufsteigende aber tatsächlich negative Folgen, DST-Lücken und Mehrdeutigkeiten geben die Zeitfolge nicht frei. Fehlende Angaben, Altbestand ohne Endpunktzonen und andere Eintragsarten behalten den bisherigen Vertrag.

Die statische Z27-Prüfung in `test:core` braucht kein `initdb`. Der native Nachweis startet eine temporäre lokale Instanz: PostgreSQL 17, wenn vorhanden, sonst PostgreSQL 16 wie die übrigen Core-SQL-Verträge. `scripts/official-truth-v3-test-selection.mjs`, `.github/workflows/ci.yml` und `package.json` bleiben die Official-Truth-Pins. `docs/ACTIVE_WORK_STATUS.md` bleibt der `main`-Stand.

Rollback-Grenze: Spalten entfernen, alten Reihenfolge-CHECK und alten Funktionskörper aus `20260829140000` wiederherstellen. Bereits gespeicherte Endpunktzonen gingen dabei verloren und brauchen einen eigenen Rollback-Entscheid.

## Pflichtfälle Z01–Z28

| Fall | Test | Ergebnis |
| --- | --- | --- |
| Z01 | `Z01 vollständige Angaben innerhalb derselben Zeitzone` | PASS |
| Z02 | `Z02 Abfahrt und Ankunft in unterschiedlichen Zeitzonen` | PASS |
| Z03 | `Z03 Nachtverbindung über Mitternacht` | PASS |
| Z04 | `Z04 Überquerung der internationalen Datumsgrenze` | PASS |
| Z05 | `Z05 Sommerzeit am jeweiligen Reisedatum` | PASS |
| Z06 | `Z06 Winterzeit am jeweiligen Reisedatum` | PASS |
| Z07 | `Z07 nicht existierende Ortszeit bei Sommerzeitumstellung` | PASS |
| Z08 | `Z08 mehrdeutige Ortszeit bei Winterzeitumstellung` | PASS |
| Z09 | `Z09 fehlende Abfahrtszeitzone` | PASS |
| Z10 | `Z10 fehlende Ankunftszeitzone` | PASS |
| Z11 | `Z11 fehlendes Datum oder fehlende Uhrzeit` | PASS |
| Z12 | `Z12 ungültige oder mehrdeutige Zeitzonenkennung` | PASS |
| Z13 | `Z13 negative tatsächliche Zeitfolge` | PASS |
| Z14 | `Z14 gültige Zeitfolge trotz früherer lokaler Ankunftsuhrzeit` | PASS |
| Z15 | `Z15 bestehendes einzelnes Zeitzonenfeld ohne automatische Doppelzuordnung` | PASS |
| Z16 | `Z16 bestehende Reisen ohne neue Angaben unverändert lesbar` | PASS |
| Z17 | `Z17 Gast-Save, Reload und Bearbeitung` | PASS |
| Z18 | `Z18 isolierter Konto-Save und kanonischer Readback` | PASS |
| Z19 | `Z19 verlustfreie zukünftige Gastübernahme und gesperrter normaler Produktpfad` | PASS |
| Z20 | `Z20 Reiseänderung, What-if, Rücknahme und Retry erhalten die Originalfelder` | PASS |
| Z21 | `Z21 Zeit- und Konfliktprüfung ohne erfundene Machbarkeit` | PASS |
| Z22 | `Z22 Mehrsegmentflug ohne unzulässige Zeitzonenübertragung` | PASS |
| Z23 | `Z23 bestehende Verkehrsarten und Mietwagen unverändert` | PASS |
| Z24 | `Z24 keine automatische Aktivierung nach regulärem Build` | PASS |
| Z25 | `Z25 keine Providerrequests, keine zusätzlichen Kosten` | PASS |
| Z26 | `Z26 ältere Clients und Bestandsschutz` | PASS |
| Z27 | statischer SQL-Kandidat in Core plus nativer temporärer PostgreSQL-Lauf | PASS |
| Z28 | `Z28 Ergebnis unabhängig von der Geräte- und Browserzeitzone` | PASS |

Lokale Browser: Chromium und Playwright-WebKit, Produktpfad 320/390/768/1280×960/1280×680, Hell/Dunkel, isolierte Auswahl und 200 %. 22/22 PASS. Playwright-WebKit ist keine native Safari-App-Abnahme. Gehostete Preview-Sichtprüfung folgt der Exact-Head-CI.

## TL-Korrektur B01–B03

Ausgangs-Head `deed02f7584ee5a898ab51166a2c9404c7cf36d9`.

Red auf dem Ausgangsstand:

- B01/B03: `B01 ohne Vertrag: undefined, null, leer, einseitig und beidseitig schreiben keine Zeitzonenspalten`, `B01 ohne Vertrag: Anlegen mit null oder leer übergibt keine neuen Spalten`, `B01 Gast und Konto bleiben ohne Vertrag konsistent gesperrt`, `B03 Konto erhält gespeicherte Originalzonen ohne Vertrag` FAIL. Die Nutzlast enthielt `departure_time_zone`/`arrival_time_zone`.
- B02: temporärer PostgreSQL-17.12-Lauf akzeptierte ungültige Kennung, negative tatsächliche Folge, DST-Lücke und rückwärts laufenden Aufenthalt.

Green nach der Korrektur:

- B01: die fünf neuen Tests in `lib/trips/endpunkt-zeitzonen-tl-korrekturen.test.ts` PASS. Ohne Vertrag keine neuen Spalten in der Schreibnutzlast; explizites `null`/`''` und gesetzte Kennungen bleiben gesperrt; fehlende Felder schreiben unverändert.
- B02: `B02 bestehende Einträge ohne Zonen behalten den bisherigen Vertrag`, `B02 gültige Zeitfolge über Zeitzonengrenzen bleibt möglich`, `B02 ungültige Kennung, negative Folge, DST und fremde Art geben die Zeitfolge nicht frei`, `B02 reise_anlegen bleibt der kanonische Vorgänger plus Endpunktzonen`, `B02 #1360 bleibt in beiden Installationsreihenfolgen erhalten` PASS. Native Läufe auf PostgreSQL 17.12, temporäres Schema ohne gehostete Datenbank.
- B03: Originalzonen bleiben bei fehlenden Feldern, `null`, leerer Zeichenfolge, anderer Zone, Tageszuordnung, Retry und Revisionskonflikt erhalten. PASS.
- Z01–Z28 unverändert PASS. Produktpfad weiter ohne `vorbereiteterEndpunktzeitzonenvertrag`.

## Grenzen

Keine Speicherinstallation. Keine Production-, DB-, Auth-, RLS-, ENV- oder Provideränderung. #1348 und #1360 bleiben deaktiviert. #1353 bleibt getrennt. Official Truth bleibt RESEARCH_ONLY. Production HOLD. Unsplash Production AUS.
