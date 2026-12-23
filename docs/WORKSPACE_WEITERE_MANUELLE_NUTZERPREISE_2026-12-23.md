# Weitere manuelle Nutzerpreise als deaktiviertes Vorbereitungspaket

Stand: 23.12.2026  
Auftrag: verbindlicher TL-Auftrag, PO-Bau-Go 23.12.2026  
Implementierer: Grok Build  
Reviewer: «Jetnity Arbeitsplan Update 13»  
Basis: `main` `8ff95ca891469f666b595944a6407e22a2d6bad2`  
Tree: `9211af038eae33f432eea4a47c2d741713c08b21`  
Main-CI: [#5218](https://github.com/Jetnity/jetnity/actions/runs/51340541381), 12/12 PASS  

Draft only. Kein Ready, kein Merge, kein Production-Deploy, keine Speicherinstallation, keine Aktivierung.

## Ausgangsbasis

Live geprüft vor der Umsetzung:

| Prüfung | Ergebnis |
| --- | --- |
| `main` | `8ff95ca891469f666b595944a6407e22a2d6bad2` |
| Tree | `9211af038eae33f432eea4a47c2d741713c08b21` |
| Main-CI | #5218, Attempt 1, completed/success, 12/12 |
| #1364 | gemergt |
| Offene PRs | nur Draft [#1353](https://github.com/Jetnity/jetnity/pull/1353) Unsplash. Unberührt. |

## Kanonischer Vertrag

Wiederverwendet werden die bestehenden Felder `priceAmount` / `priceCurrency` bzw. `price_amount` / `price_currency`. Es gibt kein zweites Preisfeld und keine zweite Kostenrechnung.

Fachliche Lesung:

- Manueller Flug: eigener Gesamtpreis des Originalplanpunkts. Keine Aufteilung auf Segmente, keine Multiplikation mit der Reisendenzahl.
- Manuelle Aktivität: eigener Gesamtpreis des Originalplanpunkts. Keine Preisberechnung pro Person.
- Unterkunft: ausschliesslich `#1348` `userStayPrice`. `#1348` bleibt deaktiviert.
- Verbindung und Mietwagen: unveränderter bestehender Nutzerpreisvertrag.
- Notiz: kein eigener Preisvertrag. `kostenbild()` zählt Notizen nicht als fehlenden Preis. Notizen werden nicht automatisch zur kostenpflichtigen Reiseleistung.
- Fehlender Preis bleibt unbekannt. `0` bleibt ein gültiger kostenloser Betrag.
- Nutzerpreise sind Nutzerangaben, keine Anbieterangebote und keine Buchungsbestätigung.

`types/trips.ts` bleibt der installierte Pin. Der Workspace-Vertrag liegt in `lib/trips/weitere-nutzerpreise.ts`.

Preiszeitpunkt und Herkunft folgen `#1364`. Bei geändertem Betrag oder geänderter Währung gilt jedes Nachweisfeld einzeln. Nutzer dürfen keine Anbieterherkunft schreiben.

## Consumer- und Konfliktmatrix

| Verbraucher | Rolle | Änderung in diesem Slice |
| --- | --- | --- |
| `types/trips.ts` | installierter Pin | unverändert |
| `lib/trips/planpunkt-preis.ts` / `kostenbild()` | einzige Preislesung und Summen | unverändert; liest vorhandene Flug- und Aktivitätsbeträge bereits einmal |
| `lib/trips/weitere-nutzerpreise.ts` | Workspace-Vertrag | neu |
| `lib/trips/manuelle-reisedaten.ts` | Verbindung/Mietwagen | unverändert |
| `lib/trips/unterkunft-nutzerpreis.ts` | `#1348` | unverändert deaktiviert |
| `PlanpunktEditor` | Aktivitätseditor | Preisfelder nur mit isoliertem Vertrag |
| `FlugBestand` | Flugdetail | Preisfelder nur mit isoliertem Vertrag |
| `gastspeicher` / `account-write` | Persistenz | Schreiben nur mit Vertrag |
| `alsNutzlast` / Handelsfelder | Gast→Konto | bestehendes Streichen unbewiesener Flug-/Aktivitätspreise bleibt; verlustfreie Übernahme ist Installationsgate |
| Commercial-Writer | Anbieter-Authority | unverändert |
| `#1360` / `#1361` / `#1362` / `#1364` | eigene Pakete | unverändert deaktiviert |

## Aktivierungsgrenze

Der installierte Trigger `trip_items_flug_handelsfelder_schuetzen` setzt Client-Preise für Flug und Aktivität weiter auf den Altbestand bzw. beim Insert auf `null`. Deshalb bleibt der normale Produktpfad deaktiviert.

- Kein ENV-Schalter.
- Keine automatische Aktivierung durch Merge oder Build.
- Produkteditoren übergeben `vorbereiteterWeitereNutzerpreiseVertrag` nicht.
- Neue Schreibversuche ohne Vertrag scheitern fail-closed.
- Vorhandene Flug- und Aktivitätspreise bleiben ohne Vertrag erhalten.
- Fehlende Felder behalten den Bestand. Explizite Leerwerte löschen nur mit Vertrag.
- `#1348` bleibt deaktiviert.

## SQL-Kandidat

Datei: `scripts/db/weitere-nutzerpreise-1/flight-activity-user-price.CANDIDATE.sql`

Nicht in `supabase/migrations/`. Nicht installiert. Keine Ausführung gegen Supabase Dev, Production oder eine bestehende persistente Datenbank.

Inhalt: Nachfolger des bestehenden Guard-Triggers aus `20260829140000`. Manuelle Flug- und Aktivitätszeilen dürfen Nutzerpreise nur im zulässigen Originalzustand behalten: keine Provider-Identität, Flug nicht `booked`, Aktivität `unconfirmed` ohne Buchungsquelle. Anbieterfelder bleiben untrusted. Anbieterzeilen und gebuchte oder kommerziell markierte Zeilen behalten ihre gespeicherten Preise. Stay und Note bleiben fail-closed. Transfer und Mietwagen behalten den installierten Preisweg. `reise_anlegen()` bleibt unverändert. Die übrigen `trip_items`-Schutztrigger bleiben unverändert.

Zulässige Buchungszustände, vollständig gleich in Gast, Konto und SQL-Kandidat:

| Art | Gast `nutzerpreisBearbeitbar` | Konto-Schreibbedingung | SQL-Kandidat |
| --- | --- | --- | --- |
| Flug | manueller Flug, `bookingStatus !== 'booked'` | `kind = flight`, `booking_status = unconfirmed`, keine Provider-Identität | Insert/Update nur wenn `booking_status` nicht `booked`; gebuchte Zeilen behalten den gespeicherten Preis |
| Aktivität | manuell, nicht `booked`, `bookingSource` und `bookingConfirmedAt` leer | `booking_status = unconfirmed` | Insert/Update nur bei `unconfirmed` ohne `booking_source` und ohne `booking_confirmed_at` |

`buchungsstatusLesen` kennt nur `unconfirmed` und `booked`. Deshalb ist `bookingStatus !== 'booked'` derselbe zulässige Flug- und Aktivitätszustand wie `unconfirmed`. Der SQL-Kandidat bleibt unverändert und nicht installiert. Preisnachweisbindung bleibt der `#1364`-Vertrag: geänderter Betrag oder geänderte Währung übernimmt keine alten Nachweise.

Rollback-Grenze: Vorgängerfunktion aus `20260829140000` wiederherstellen.

## Notizen

Der bestehende Produktvertrag sieht für Notizen keinen eigenen Preis vor. Dieser Slice ergänzt keinen Notizpreis.

## Lokale Pflichtfälle

| Fall | Test | Ergebnis |
| --- | --- | --- |
| M01 | `M01 Manueller Flugpreis mit gültigem Betrag und Währung` | PASS |
| M02 | `M02 Manueller Aktivitätspreis mit gültigem Betrag und Währung` | PASS |
| M03 | `M03 Fehlender Preis bleibt unbekannt` | PASS |
| M04 | `M04 Nullbetrag unterscheidbar von fehlendem Betrag` | PASS |
| M05 | `M05 Negative und ungültige Beträge` | PASS |
| M06 | `M06 Dezimal- und Rundungsvertrag` | PASS |
| M07 | `M07 Ungültige oder fehlende Währung` | PASS |
| M08 | `M08 Flugpreis wird nicht je Segment multipliziert` | PASS |
| M09 | `M09 Aktivitätspreis wird nicht je Reisenden multipliziert` | PASS |
| M10 | `M10 Bestehender Unterkunftspreisvertrag unverändert` | PASS |
| M11 | `M11 Verbindungspreise unverändert` | PASS |
| M12 | `M12 Mietwagenpreise unverändert` | PASS |
| M13 | `M13 Anbieterpreis nicht überschreibbar` | PASS |
| M14 | `M14 Keine Anbieterherkunft durch Nutzereingabe` | PASS |
| M15 | `M15 Buchungsstatus und Referenzen unverändert` | PASS |
| M16 | `M16 Gast-Save und Reload` | PASS |
| M17 | `M17 Isolierter Konto-Save und kanonischer Readback` | PASS |
| M18 | `M18 Verlustfreie zukünftige Gastübernahme bleibt gesperrt` | PASS |
| M19 | `M19 Bearbeitung derselben Original-ID` | PASS |
| M20 | `M20 Preis löschen ohne verwaisten Nachweis` | PASS |
| M21 | `M21 Betragsänderung mit korrekter Nachweisbindung` | PASS |
| M22 | `M22 Währungsänderung mit korrekter Nachweisbindung` | PASS |
| M23 | `M23 Partielle Herkunfts- und Zeitangaben gemäss #1364` | PASS |
| M24 | `M24 Unveränderter Preis erhält seinen Nachweis` | PASS |
| M25 | `M25 Fehlende Felder und explizite Leerwerte` | PASS |
| M26 | `M26 Keine inkompatiblen Schreibversuche ohne Vertrag` | PASS |
| M27 | `M27 Keine Doppelzählung in True Trip Cost` | PASS |
| M28 | `M28 Währungen getrennt` | PASS |
| M29 | `M29 Bestehender Budgetvergleich unverändert` | PASS |
| M30 | `M30 Reiseänderung und What-if schützen Originalpreise` | PASS |
| M31 | `M31 Rücknahme, Retry und Revisionskonflikt` | PASS |
| M32 | `M32 Ältere Clients und Bestandsschutz` | PASS |
| M33 | `M33 Native SQL-/TypeScript-Vertragsparität` | PASS |
| M34 | `M34 Kompatibilität mit allen vorbereiteten Speicherverträgen` | PASS |
| M35 | `M35 Keine automatische Aktivierung durch Build` | PASS |
| M36 | `M36 Keine Providerrequests oder neuen Kosten` | PASS |

Native PostgreSQL 17: `nativer SQL-Vertrag weitere Nutzerpreise` PASS.  
Browser: Chromium und Playwright-WebKit, 320/390/768/1280×960/1280×680, Hell/Dunkel, isolierter Harness und Produktpfad, 200 % Schrift: 22/22 PASS.  
Typecheck: PASS. `check:exports`: PASS. Regression `#1348`, `#1355`, `#1364`, Flugroute, Handelsfelder: PASS.

CI auf `099260328576907b50a6e3950f819108d27a8f49`: Run [`51349087341`](https://github.com/Jetnity/jetnity/actions/runs/51349087341), FAILURE. Zwei Gastspeicher-Tests, danach korrigiert.

CI auf `a1e9e322ce5a7d8bd112354f8f467e58597e6695`: Run [`51355081798`](https://github.com/Jetnity/jetnity/actions/runs/51355081798), FAILURE. Repository verification 11660 Tests, 11656 PASS, 2 FAIL, 2 bestehende SKIP. M01–M36 PASS. FAIL: unveränderter Official-Truth-Beweis M04/N11 Katalogvergleich nach temporärem Deferred-Trigger. Lokal danach M04 native inklusive N11 PASS. Official-Truth-Tests unverändert.

CI auf `24f6794240ab064a1b71c085778b458b787bc48e`: Run [`51362278141`](https://github.com/Jetnity/jetnity/actions/runs/51362278141), CI #5222, SUCCESS, 14/14.

## TL-Korrektur B01–B04

Ausgangs-Head `24f6794240ab064a1b71c085778b458b787bc48e`.

| Fall | Nachweis | Ergebnis |
| --- | --- | --- |
| B01 | neue Reise ohne Vorgänger mit manuellem Flug- oder Aktivitätspreis; fehlender Vertrag; unveränderter Bestand; Anbieterbestand; kein Schreibaufruf | PASS |
| B02 | Nachweisbindung ohne `#1364`; vier Vertragskombinationen; Gast und Konto; Schreibanzahl | PASS |
| B03 | Konto-Readback mit ID, Eigentümer, Reise, Typ, Betrag, Währung, Revision, Buchungswerten; abweichender Readback; Retry; Revisionskonflikt | PASS, Mock, nicht gehostet |
| B04 | native PostgreSQL 17: manuelle Preise, Anbieterpreise, Buchungszustände, Typwechsel, Stay/Note/Transfer/Rental, `#1364`-Spalten | PASS |

## TL-Restkorrektur B02-R1, B03-R1, B04

Ausgangs-Head `f3386c7b3714e334daf9f6f388e6ed3a7bd67891`.

| Fall | Nachweis | Ergebnis |
| --- | --- | --- |
| B02-R1 | `gastFlugPreisSetzen` verwendet `preisnachweisSchreibspalten`. Geänderter Preis: fehlende Herkunft und fehlender Preisstand werden unbekannt; partielle Angaben lassen das fehlende Feld unbekannt; ausdrückliche Löschung ergibt `null`; unveränderter Preis erhält fehlende Felder. Gast und Konto liefern dasselbe Ergebnis. | PASS |
| B03-R1 | Neuanlage und Retry über `clientRef` bestätigen ID, Reise, Eigentümer, Typ, Betrag, Währung, Nachweis, Revision und geschützte Buchungswerte. Abweichender Readback ist kein Erfolg. Retry mit widersprüchlichem Preis meldet Konflikt. Keine doppelte Erstellung. | PASS, Mock, nicht gehostet |
| B04 | Buchungszustände dokumentiert. SQL-Kandidat unverändert. Native PG17 mit `#1364` einschliesslich Nachweisbindung. | PASS |

Lokal nach der Restkorrektur: M01–M36 PASS, B01–B04 PASS, B02-R1 PASS, B03-R1 PASS, native PostgreSQL 17 PASS, Typecheck PASS, `check:exports` PASS. Regression `#1364`, Konto-Manual und Flugroute PASS.

FAIL: keine auf dem lokalen Restkorrekturstand. BLOCKED: Pflicht-CI des neuen Heads. NOT_RUN: gehostete Preview-Sichtprüfung, native Safari, gehosteter Konto-Readback. SKIP: keine neuen SKIPs.

Playwright-WebKit ist keine native Safari-Abnahme. Der isolierte Harness und der Produktpfad sind getrennt.

## Spätere Installations- und Aktivierungsgates

1. Unabhängige Exact-Head-TL-Abnahme.
2. Separates PO-Go für Speicherinstallation.
3. Installation nur des geprüften Kandidaten, nicht durch Merge.
4. Kanonischer Konto-Readback nach Installation.
5. Verlustfreie Gastübernahme der neuen Nutzerpreise.
6. Erst danach gemeinsame Aktivierung von Gast und Konto.
7. Vollständige SQL-/TypeScript-Validierungsparität aus `#1364`, einschliesslich Jahre unter 0100.
8. Anbieterkennzeichnung erst nach autorisiertem Planpunkt-Readback.
9. Keine Aktivierung von `#1348`, `#1360`, `#1361`, `#1362` oder `#1364` durch dieses Paket.
