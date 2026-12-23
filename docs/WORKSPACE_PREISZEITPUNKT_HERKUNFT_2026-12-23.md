# Preiszeitpunkt und Herkunft als deaktiviertes Vorbereitungspaket

Stand: 23.12.2026  
Auftrag: verbindlicher TL-Auftrag, PO-Bau-Go 23.12.2026  
Implementierer: Grok Build  
Reviewer: «Jetnity Arbeitsplan Update 13»  
Basis: `main` `0aaf4ebbed43d589e3a07ac1b04c1899cbf765e7`  
Tree: `2fe711f450fb224c27fe2bc89bbc7357c3f3b1bf`  
Main-CI: [#5213](https://github.com/Jetnity/jetnity/actions/runs/51303546458), 12/12 PASS  

Draft only. Kein Ready, kein Merge, kein Production-Deploy, keine Speicherinstallation, keine Aktivierung.

## Ausgangsbasis

Live geprüft vor der Umsetzung:

| Prüfung | Ergebnis |
| --- | --- |
| `main` | `0aaf4ebbed43d589e3a07ac1b04c1899cbf765e7` |
| Parents | `68e34d9aeaaaacb1bae07de1853b5556413dfb41`, `c78116dafe8cfe3c7e3f5936daef3e96e7797ab2` |
| Tree | `2fe711f450fb224c27fe2bc89bbc7357c3f3b1bf` |
| Main-CI | #5213, Attempt 1, completed/success, 12/12 |
| #1362 | gemergt, Merge `68e34d9aeaaaacb1bae07de1853b5556413dfb41` |
| #1363 | gemergt, Merge `0aaf4ebbed43d589e3a07ac1b04c1899cbf765e7` |
| `.github/workflows/ci.yml` | 53746 Bytes, SHA-256 `e4d5b0d435ae324f9d960dfc0068655bfa991b9e97258fbf0564feee1039f840` |
| Offene PRs | nur Draft [#1353](https://github.com/Jetnity/jetnity/pull/1353) Unsplash. Unberührt. |

## Kanonischer Vertrag

Wiederverwendet werden die S5-A-Quellen `user_intake`, `manual`, `live_api`, `provider_snapshot` und `persisted_snapshot`. Es gibt kein zweites Herkunfts-Enum.

Fachliche Lesung:

- Nutzerangabe: gespeicherte `priceOrigin` ist `user_intake` oder `manual`.
- Belegte Anbieterangabe: nur aus einem autorisierten Commercial-Provenance-Nachweis, der an Planpunkt, Betrag, Währung und bestehende Nachweisidentität gebunden ist und ein tatsächliches `retrievedAt` trägt.
- Herkunft unbekannt: fehlende Angabe, Altbestand, nur ein Anbietername, oder fehlende bzw. widersprüchliche Bindung.
- Die normale Produktdarstellung kennzeichnet keinen Anbieterpreis. Der Workspace liest `trip_item_commercial_provenance` nicht an die Planpunkt-ID gebunden zurück. Ein übergebenes Nachweisobjekt ist keine vertrauenswürdige Planpunktbindung. Die spätere autorisierte Readback-Bindung bleibt Aktivierungsgate.

`types/trips.ts` bleibt der installierte Pin (SHA-256 `cdf7a10fa6060cc732e923c7e7239dafe58f26e1e79cd057e62ea14ebefcf3d4`). Die Workspace-Felder liegen additiv in `lib/trips/preiszeitpunkt-herkunft.ts`:

- `priceOrigin` / `price_origin`
- `priceAsOf` / `price_as_of`

Ein Datum bleibt `YYYY-MM-DD` und erscheint als `23.12.2026`. Eine Uhrzeit wird nicht ergänzt. Ein Zeitpunkt braucht eine Zone. Ungültige Kalenderdaten, Uhrzeiten und Offsets werden abgelehnt und nicht auf Folgetage normalisiert. `created_at`, `updated_at`, Reisedatum, Buchungsdatum und die Browseruhr erzeugen keinen Preiszeitpunkt.

Ein Preisnachweis gilt nur für denselben Betrag und dieselbe Währung. Bei geändertem Betrag oder geänderter Währung gilt jedes Nachweisfeld einzeln: ausdrücklich neu angegeben wird übernommen, fehlend wird unbekannt, ausdrückliche Löschung wird `null`. Unveränderter Preis erhält fehlende Felder. Unbekannte Herkunft wird nicht automatisch zu `user_intake`.

Nutzer dürfen keine Anbieterquelle schreiben. Commercial Provenance bleibt unverändert. `production_write_path_allocated` bleibt unverändert.

## Consumer- und Konfliktmatrix

| Verbraucher | Rolle | Änderung in diesem Slice |
| --- | --- | --- |
| `types/trips.ts` | installierter Pin | unverändert |
| `lib/trips/planpunkt-preis.ts` / `kostenbild()` | einzige Preislesung und Summen | unverändert |
| `lib/trips/preiszeitpunkt-herkunft.ts` | Workspace-Vertrag | neu |
| `lib/trips/schema.ts` | Gastlesen | optionale Felder, ohne Default |
| `lib/trips/abbildung.ts` | Konto-Readback und Übernahme | liest neue Spalten; Übernahme gesperrt |
| `lib/trips/gastspeicher.ts` | Gastschreiben | fail-closed ohne Vertrag |
| `manual.ts` / `account-write.ts` | Bearbeitung | Schreiben nur mit Vertrag |
| `LeistungsStatus` | Anzeige | neue Labels nur wenn Nachweisfelder oder Provenance vorliegen |
| `PlanpunktEditor` | Editor | Preisstandfeld nur mit isoliertem Vertrag |
| `kostenbild` / True Trip Cost V2 | Summen | unverändert |
| Commercial-Provenance-Writer | Anbieter-Authority | unverändert |
| `#1348` / `#1360` / `#1361` / `#1362` | eigene Pakete | unverändert deaktiviert |
| `reise_anlegen()` | Gast→Konto | unverändert; Kandidat ersetzt die Funktion nicht |

## Aktivierungsgrenze

Die installierte Datenbank hat die neuen Spalten nicht. Deshalb bleibt der normale Produktpfad deaktiviert.

- Kein ENV-Schalter.
- Keine automatische Aktivierung durch Merge oder Build.
- Produkteditoren übergeben `vorbereiteterPreiszeitpunktvertrag` nicht.
- Neue Schreibversuche ohne Vertrag scheitern fail-closed.
- Vorhandene Nachweise bleiben ohne Vertrag erhalten.
- Fehlende Felder behalten den Bestand. `null` und leere Zeichenfolge löschen nur mit Vertrag.
- Gastübernahme mit Preisnachweisen bleibt gesperrt.
- Isolierter Nachweis nur mit dem vorbereiteten Vertrag.
- `#1348` bleibt deaktiviert. Neue Nutzerpreise gelten nur für Verbindung und Mietwagen.

## SQL-Kandidat

Datei: `scripts/db/preiszeitpunkt-herkunft-1/price-origin-time.CANDIDATE.sql`

Nicht in `supabase/migrations/`. Nicht installiert. Keine Ausführung gegen Supabase Dev, Production oder eine bestehende persistente Datenbank.

Inhalt: additive nullable Spalten `price_origin` und `price_as_of` mit CHECKs. Der Format-CHECK prüft tatsächliche Kalenderdaten, Uhrzeiten und Offsets. Keine neue Tabelle. Keine neue Datenbankfunktion. Keine historische Umschreibung. `reise_anlegen()` bleibt unverändert, damit `#1360`, `#1361` und `#1362` ihre Funktionskörper nicht gegenseitig überschreiben.

Installationsrestpunkt: TypeScript `Date.UTC` bildet Jahre unter 0100 auf 1900–1999 ab. Deshalb lehnt `preiszeitpunktLesen('0096-02-29')` ab, während der SQL-CHECK dasselbe Datum als Schaltjahr zulassen kann. Diese Randabweichung bleibt dokumentiert. Vollständige Validierungsparität ist zwingendes Gate vor Installation. Keine neue DB-Funktion und keine SQL-Neuimplementierung in diesem Restauftrag.

Rollback-Grenze: Spalten und Constraints entfernen. Bereits gespeicherte Herkunft und Preisstände gingen verloren.

## Pflichtfälle P01–P30

| Fall | Test | Ergebnis |
| --- | --- | --- |
| P01 | `P01 Nutzerpreis mit freiwilligem Preisstand` | PASS |
| P02 | `P02 Nutzerpreis ohne Preisstand` | PASS |
| P03 | `P03 Altpreis mit unbekannter Herkunft` | PASS |
| P04 | `P04 Altpreis mit unbekanntem Zeitpunkt` | PASS |
| P05 | `P05 Belegter Anbieterpreis mit tatsächlichem Abrufzeitpunkt` | PASS |
| P06 | `P06 Anbietername allein begründet keine belegte Herkunft` | PASS |
| P07 | `P07 Nutzer kann keine Anbieterherkunft erzeugen` | PASS |
| P08 | `P08 Keine automatische Zeitstempel-Erfindung` | PASS |
| P09 | `P09 Datumsangabe bleibt ohne erfundene Uhrzeit` | PASS |
| P10 | `P10 Ungültige Zeit- und Herkunftsangaben` | PASS |
| P11 | `P11 Gast-Save und Reload` | PASS |
| P12 | `P12 Isolierter Konto-Save und kanonischer Readback` | PASS |
| P13 | `P13 Verlustfreie zukünftige Gastübernahme bleibt gesperrt` | PASS |
| P14 | `P14 Bearbeitung derselben Original-ID` | PASS |
| P15 | `P15 Fehlende Felder erhalten vorhandene Werte` | PASS |
| P16 | `P16 Explizite Leerwerte und Löschabsichten` | PASS |
| P17 | `P17 Keine inkompatiblen Schreibversuche ohne Vertrag` | PASS |
| P18 | `P18 Geschützte Anbieterpreise bleiben unverändert` | PASS |
| P19 | `P19 Buchungsstatus und Referenzen unverändert` | PASS |
| P20 | `P20 True Trip Cost ohne Doppelzählung` | PASS |
| P21 | `P21 Unterschiedliche Währungen unverändert getrennt` | PASS |
| P22 | `P22 Budgetdifferenz unverändert` | PASS |
| P23 | `P23 Reiseänderung und What-if erhalten Preisnachweise` | PASS |
| P24 | `P24 Rücknahme, Retry und Revisionskonflikt` | PASS |
| P25 | `P25 Keine falsche Live-Preis- oder Verfügbarkeitsaussage` | PASS |
| P26 | `P26 SQL-/TypeScript-Validierungsparität` | PASS |
| P27 | `P27 Kompatibilität mit allen vorbereiteten Speicherverträgen` | PASS |
| P28 | `P28 Ältere Clients und Bestandsschutz` | PASS |
| P29 | `P29 Keine automatische Aktivierung durch Build` | PASS |
| P30 | `P30 Keine Providerrequests oder neuen Kosten` | PASS |

Native PostgreSQL 17: `nativer SQL-Vertrag Preiszeitpunkt` PASS, inklusive ungültigem Monat, ungültigem Tag, 31. Februar, Schaltjahr und Nichtschaltjahr, ungültiger Uhrzeit und ungültigem Offset.  
Browser: Chromium und Playwright-WebKit, 320/390/768/1280×960/1280×680, Hell/Dunkel, isolierter Harness und Produktpfad, 200 % Schrift: 22/22 PASS.  
Typecheck: PASS. Regression `#1348`, `#1355`, `#1360`, `#1361`, `#1362`: PASS.

## TL-Nachbesserung B01–B05

Ausgangs-Head `2af75689e43f4cb777c7012eb9942a8bd4dd4f05`. Red vor der Korrektur: 16 FAIL. Green nach der Korrektur: B01–B05 PASS, P01–P30 unverändert PASS.

| Fund | Korrektur |
| --- | --- |
| B01 | Anbieterherkunft nur bei autorisiertem, gebundenem Nachweis |
| B02 | SQL- und TypeScript-Kalenderparität ohne neue DB-Funktion |
| B03 | Nachweis an Betrag und Währung gebunden |
| B04 | fehlend, `null`, leer und gültig bleiben unterscheidbar |
| B05 | Reiseänderung schützt den Originalbestand |

## TL-Restauftrag B03/B04, B01, B02

Ausgangs-Head `bf462cceaed8f6220a930ce7f9cca4ebf661481c`.

- B03/B04: bei Preisänderung gilt jedes Nachweisfeld einzeln.
- B01: Produktdarstellung bleibt fail-closed, solange kein autorisierter Planpunkt-Readback existiert.
- B02: Jahresabweichung unter 0100 dokumentiert; Parität bleibt Installationsgate.

FAIL: keine. BLOCKED: keine. NOT_RUN: gehostete Preview-Sichtprüfung, native Safari. SKIP: keine neuen SKIPs.

Playwright-WebKit ist keine native Safari-Abnahme. Der isolierte Harness und der Produktpfad sind getrennt.

## Spätere Installations- und Aktivierungsgates

1. Unabhängige Exact-Head-TL-Abnahme.
2. Separates PO-Go für Speicherinstallation.
3. Installation nur des geprüften Kandidaten, nicht durch Merge.
4. Kanonischer Konto-Readback nach Installation.
5. Erst danach gemeinsame Aktivierung von Gast und Konto.
6. Anbieterkennzeichnung erst nach autorisiertem Readback, der Commercial Provenance an die konkrete Planpunkt-ID bindet.
7. Vollständige SQL-/TypeScript-Validierungsparität, einschliesslich Jahre unter 0100.
8. Keine Aktivierung von `#1348`, `#1360`, `#1361` oder `#1362` durch dieses Paket.
