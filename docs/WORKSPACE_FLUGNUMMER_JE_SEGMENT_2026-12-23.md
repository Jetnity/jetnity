# Flugnummer je Segment als deaktiviertes Vorbereitungspaket

Stand: 23.12.2026  
Auftrag: verbindlicher TL-Auftrag, PO-Bau-Go 23.12.2026  
Implementierer: Grok Build  
Reviewer: «Jetnity Arbeitsplan Update 13»  
Basis: `main` `f9db5d0e98dee4b6cde697a10eca2483f96c70f7`  
Tree: `e9d53f2347ffc704e20ef94aaf8fed0a2f654abc`  
Main-CI: [#5204](https://github.com/Jetnity/jetnity/actions/runs/51244510494), 12/12 PASS  

Draft only. Kein Ready, kein Merge, kein Production-Deploy, keine Speicherinstallation, keine Aktivierung.

## Ausgangsbasis

Live geprüft vor der Umsetzung:

| Prüfung | Ergebnis |
| --- | --- |
| `main` | `f9db5d0e98dee4b6cde697a10eca2483f96c70f7` |
| Parents | `51f469c75bbd4beb7e6f17277862025f6b7bb960`, `a1ae4490fda70e11f033692795c299ac5b8c037d` |
| Tree | `e9d53f2347ffc704e20ef94aaf8fed0a2f654abc` |
| Main-CI | #5204, completed/success, 12/12 |
| #1361 | gemergt, Merge `f9db5d0e98dee4b6cde697a10eca2483f96c70f7` |
| Offene PRs | nur Draft [#1353](https://github.com/Jetnity/jetnity/pull/1353) Unsplash. Unberührt. |

## Kanonischer Vertrag

Optionales Feld `flightNumber` je bestehendem Flugsegment in `routeItinerary`.

`lib/route/domain.ts` bleibt der Official-Truth-Pin (2711 Bytes, SHA-256 `6de9776bd37a3359e8aab549f80ba11c25b12fbf8722a510bfa8278fd5e07cb8`). `types/trips.ts` bleibt unverändert. Der Workspace-Vertrag liegt in `lib/trips/flugnummer-segment.ts`. Die additive Lesung liegt in `lib/route/flugnummer.ts` und `lib/route/schema.ts`.

Die Flugnummer ist eine Nutzerangabe. Sie bestätigt keine Buchung, keine Airline und keinen Anbieterstatus. Sie ist weder PNR noch Ticketnummer noch externe Buchungs-ID.

Leere Angaben bleiben offen. Zulässig sind 1–16 Zeichen aus `A–Z`, `0–9` und einzelnen Leerzeichen, mit mindestens einer Ziffer. Normalisierung: trimmen, innere Leerzeichen auf eines reduzieren, Grossbuchstaben. Steuerzeichen, Satzzeichen und Überlänge werden abgewiesen. Es gibt keine Airline-Datenbank.

Anbieter-Flugnummern aus `FlugOption` werden nicht in die Route übernommen.

## Consumer- und Konfliktmatrix

| Verbraucher | Rolle | Änderung in diesem Slice |
| --- | --- | --- |
| `lib/route/domain.ts` | Official-Truth-Pin | unverändert |
| `types/trips.ts` | installierter Pin | unverändert |
| `lib/route/flugnummer.ts` | Validierung | neu |
| `lib/route/schema.ts` | untrusted/trusted Lesen | optionales `flightNumber` |
| `lib/route/itinerary.ts` | Kanonisierung | erhält gültige Nutzerangabe; übernimmt keine Optionsnummer |
| `lib/trips/schema.ts` | manuelle Segmente | optionales Feld |
| `lib/trips/flugnummer-segment.ts` | Workspace-Vertrag | neu |
| `FlugBestand` / `FlugRoute` | Editor und Anzeige | Feld nur mit isoliertem Vertrag; Anzeige gespeicherter Nummern |
| Gastspeicher, Kontoschreiber, Übernahme | Persistenz | Schreiben nur mit Vertrag; Übernahme mit Nummern gesperrt |
| `flug_route_itinerary_metadata` | SQL-Kanonisierer | installiert unverändert; Kandidat erhält Nummern |
| `#1361` Endpunktzeitzonen | eigenes Paket | unverändert deaktiviert |
| `#1360` `car` | eigenes Paket | unverändert deaktiviert |
| `#1348` Unterkunftspreis | eigenes Paket | unverändert deaktiviert |
| `ManuelleVerbindung` | Kalender-Hash-Pin | unverändert |
| `components/trips/MobilitaetBereich.tsx` | Official-Truth-Pin | unverändert |

## Aktivierungsgrenze

Der installierte SQL-Kanonisierer verwirft `flightNumber`. Deshalb bleibt der normale Produktpfad deaktiviert.

- Kein ENV-Schalter.
- Keine automatische Aktivierung durch Merge oder Build.
- Produkteditoren übergeben `vorbereiteterFlugnummernvertrag` nicht.
- Neue Schreibversuche ohne Vertrag scheitern fail-closed.
- Vorhandene Nummern bleiben ohne Vertrag erhalten.
- Fehlende Felder behalten den Bestand. `null` und leere Zeichenfolge löschen nur mit Vertrag.
- Gastübernahme mit Flugnummern bleibt gesperrt.
- Isolierter Nachweis nur mit dem vorbereiteten Vertrag.

## SQL-Kandidat

Datei: `scripts/db/flugnummer-segment-1/flight-number.CANDIDATE.sql`

Nicht in `supabase/migrations/`. Nicht installiert. Keine Ausführung gegen Supabase Dev, Production oder eine bestehende persistente Datenbank.

Inhalt: derselbe Kanonisierer wie `20260824140000`, ergänzt um die optionale Segmentnummer. Keine neue Tabelle oder Spalte. `reise_anlegen()` bleibt unverändert, damit `#1360` und `#1361` ihre Funktionskörper nicht gegenseitig überschreiben.

Rollback-Grenze: Vorgängerfunktion wiederherstellen. Bereits gespeicherte Nummern gingen beim nächsten kanonischen Schreiben verloren.

## Pflichtfälle N01–N24

| Fall | Test | Ergebnis |
| --- | --- | --- |
| N01 | `N01 direkter Flug mit optionaler Flugnummer` | PASS |
| N02 | `N02 zwei Teilflüge mit unterschiedlichen Nummern` | PASS |
| N03 | `N03 drei oder mehr Segmente ohne Zuordnungsverlust` | PASS |
| N04 | `N04 fehlende Flugnummer bleibt offen` | PASS |
| N05 | `N05 zulässige alphanumerische Flugnummer` | PASS |
| N06 | `N06 ungültige und überlange Eingaben` | PASS |
| N07 | `N07 bearbeiten genau eines Segments` | PASS |
| N08 | `N08 Segmentreihenfolge und Originalidentität erhalten` | PASS |
| N09 | `N09 Gast-Save und Reload` | PASS |
| N10 | `N10 isolierter Konto-Save und Readback` | PASS |
| N11 | `N11 verlustfreie zukünftige Gastübernahme und gesperrter normaler Produktpfad` | PASS |
| N12 | `N12 bestehende Flüge ohne neue Angaben unverändert` | PASS |
| N13 | `N13 Endpunktzeitzonen bleiben erhalten` | PASS |
| N14 | `N14 Reiseänderung und What-if erhalten die Flugnummer` | PASS |
| N15 | `N15 Rücknahme, Retry und Revisionskonflikt` | PASS |
| N16 | `N16 keine Anbieterbestätigung` | PASS |
| N17 | `N17 keine Änderung geschützter Buchungsreferenzen` | PASS |
| N18 | `N18 keine Preis-, Provider- oder Zahlungsänderung` | PASS |
| N19 | `N19 keine inkompatiblen Schreibversuche ohne installierten Vertrag` | PASS |
| N20 | `N20 Bestandsschutz bei undefined, null und leeren Eingaben` | PASS |
| N21 | statischer SQL-Kandidat plus nativer temporärer PostgreSQL-16-Lauf | PASS |
| N22 | `N22 Kompatibilität mit vorbereiteten Speicherverträgen` | PASS |
| N23 | `N23 keine automatische Aktivierung durch Build` | PASS |
| N24 | `N24 keine externen Requests oder neuen Kosten` | PASS |

Lokale Browser: Chromium und Playwright-WebKit, Produktpfad 320/390/768/1280×960/1280×680, Hell/Dunkel, isolierte Segmente und 200 %. 22/22 PASS. Playwright-WebKit ist keine native Safari-App-Abnahme. Gehostete Preview-Sichtprüfung folgt der Exact-Head-CI.

## CI-Timeout auf `130b4dc00`

CI [#5206](https://github.com/Jetnity/jetnity/actions/runs/51257407392) hatte 0 Testfehler. `Repository verification` endete nach 30 Minuten während `npm run test:core`. Die Browsernachweise bleiben vollständig: dieselben Viewports, Themes, isolierte Segmente und 200 %. Die neue Browserdatei startet Chromium und die beiden Harness-Bundles einmal und prüft die Fälle nacheinander auf einer geteilten Seite. Unit- und SQL-Nachweise N01–N24 bleiben unverändert. `ci.yml`, `package.json` und die Official-Truth-Pins bleiben unverändert.

## CI-Korrektur auf `13728cbe1`

CI [#5205](https://github.com/Jetnity/jetnity/actions/runs/51251303395) war rot. Die beiden Flugeditor-Fälle verloren die Array-`superRefine`-Fehler `destination` und `origin`, weil das Segment-Schema als Zod-Effekt mit `superRefine` und `transform` gebaut war. Sobald ein Segmentfeld ungültig war, lief die bestehende Anschlussprüfung nicht mehr. Die optionale Flugnummer bleibt ein gewöhnliches Segmentfeld; die Prüfung liegt wieder in derselben Array-`superRefine`. Die bestehenden Tests bleiben unverändert.

`Aufklappknopf der Routenhinweise bleibt nach Öffnen und Schliessen sichtbar` gehört nicht zu diesem Diff. Die Route-Hinweis-Seite, der Aufklappknopf und der Test sind unverändert. Die Fixture meldet «Kein Flug eingetragen». Lokal lief die Route-Hinweis-Suite 3/3 grün, einschliesslich dieses Falls. Der CI-Messwert zeigte den Knopf vertikal im Fenster; `voll` blieb trotzdem falsch. Das entspricht dem bekannten Fokus-/Scroll-Messfenster dieser Prüfung, nicht einer neuen Flugnummernanzeige.

## TL-Nachbesserung B01–B03 auf `efc206979`

Ausgangs-Head `efc206979c3ae1e93c35d528e66a7d450f3dfa23`, Tree `100fb97ffc8dce7c1942f956ded5f244c9a2e39b`. CI #5207 war unabhängig bestätigt.

B01: Die Segmentidentität ist das Flughafenpaar plus Abflug- und Ankunftsdatum/-zeit. Die Position allein reicht nicht. Fehlt eine eindeutige Zuordnung einer vorhandenen Nummer, bleibt der Schreibweg fail-closed. Es gibt keine neue Segment-ID. Bestandsschutz prüft die Nummer am tatsächlichen Segment.

Restkorrektur auf `ecc3cbe12aac16e7e051972062bdeaf81d9a3d81`: Der Positions-Fallback bei gleicher Segmentanzahl und gleichen Flughäfen gilt nur noch für unnummerierte Segmente. Ein nummeriertes Segment ohne vollständige Identitätsübereinstimmung übernimmt keine Nummer über Position und Flughäfen. Datums- oder Uhrzeitwechsel ohne ausdrückliche neue Angabe bleiben fail-closed. Unnummerierte Routen bleiben bei Datums- oder Zeitwechsel speicherbar. Gast- und Kontoschreibweg bleiben ohne Schreibaufruf, wenn die Zuordnung unklar ist. B02 unverändert.

B02: SQL prüft den JSON-Typ vor der Textumwandlung und weist Steuerzeichen vor der Whitespace-Normalisierung ab. Zahl, Boolean, Array und Objekt sind keine Flugnummer. Eine ungültige optionale Angabe beschädigt die übrige Route nicht. Native Prüfung lokal auf PostgreSQL 17.12; Core-CI stellt PostgreSQL 16 bereit und bleibt der verbindliche Fallback. TypeScript-Parität in `B02 TypeScript-Validierungsparität`.

B03: Ohne Vertrag schreibt das Konto keine neue Nummer, entfernt keine vorhandene Nummer und löst bei unklarer Routenänderung keinen erfolgreichen Bestand aus. Tests prüfen Schreibnutzlast, Schreibanzahl und Readback, inklusive Retry und Revisionskonflikt. Endpunktzeitzonen und geschützte Buchungsfelder bleiben erhalten.

Red: `flugnummer-b01-b03-red.log`, 9 FAIL. Green: B01–B03, N01–N24 und Formularvalidierung 61/61 PASS. Browser Chromium 11/11 PASS. FAIL nach der Korrektur: keine. BLOCKED: keine. NOT_RUN: gehostete Preview-Sichtprüfung. SKIP: keine.

Restkorrektur Red auf `ecc3cbe12`: `flugnummer-b01-b03-fallback-red.log`, 6 FAIL. Die bisherigen Fälle übernahmen die Nummer nach Datums- oder Zeitwechsel; der Kontoschreibweg schrieb erfolgreich. Green: B01–B03, N01–N24 und SQL 50/50 PASS. Formularvalidierung und Browser 27/27 PASS. `flug-manuell` 51/51 PASS. Typecheck PASS. Pins unverändert. FAIL nach der Restkorrektur: keine.

## Grenzen

Keine Speicherinstallation. Keine Production-, DB-, Auth-, RLS-, ENV- oder Provideränderung. #1348, #1360 und #1361 bleiben deaktiviert. #1353 bleibt getrennt. Official Truth bleibt RESEARCH_ONLY. Production HOLD. Unsplash Production AUS.
