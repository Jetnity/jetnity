# Workspace TW9 Gesamtprüfung und Feinschliff

Stand: 23.12.2026  
Auftrag: verbindlicher TL-Umsetzungsauftrag – TW9 Workspace-Gesamtprüfung und Feinschliff  
PO: Sasa Feirov  
Implementierer: Grok Build  
Unabhängiger Reviewer: «Jetnity Arbeitsplan Update 13»  
Art: Evidence-Vervollständigung, Bestandsaufnahme und gezielte Qualitätsprüfung. Kein neuer Funktionsslice. Keine Speicherinstallation. Keine Aktivierung. Kein Ready, kein Merge, kein Production-Deploy.

## 1. Start-Gate (live geprüft)

| Prüfung | Ergebnis |
| --- | --- |
| `origin/main` SHA | `3d156aaf07d013b3caec6369059bf1e23e7cb5a1` |
| Tree | `b7990cc5cc7431b8e9013c295496c2888f745928` |
| Parents | `4b6de7fd8b5a9d775c8749b67135083e262ab9be` · `ced12fa7634b07e5ec4976552952e65ec54aa42f` |
| Merge auf diesem Head | [#1370](https://github.com/Jetnity/jetnity/pull/1370) Abschnittsunterlagen |
| Main-CI | [#5252](https://github.com/Jetnity/jetnity/actions/runs/51433117590), Run-ID `51433117590`, completed/success, 12/12 Pflichtjobs |
| Operating mode | `NORMAL` (`.jetnity/operating-mode.json`) |
| Offene PRs bei Start | Draft [#1371](https://github.com/Jetnity/jetnity/pull/1371) Official Truth AT V4 (getrennt); Draft [#1353](https://github.com/Jetnity/jetnity/pull/1353) Unsplash (getrennt, unverändert) |
| Parallelflächen | «Organisieren»-Suchboxen und «Meine Reisen» (`/reisen`) nicht verändert |
| Abweichung zur Auftragsbasis | keine |

Branch: `feat/workspace-tw9-gesamtpruefung-20261223`. Draft-PR [#1373](https://github.com/Jetnity/jetnity/pull/1373). Content-Head `806fbc8e6516560c90304996f284c32b35954232`, Tree `3d1df1c777d526d60d18080a7b801cdc25151651`; Identity-Commit `69fd52e5ec90861cc8dd578b3633bed156e76e2d` trägt die PR-Nummer nach. Exact-Head für CI/Abnahme ist der Branch-Tip. Kein Produktcodediff, weil kein eindeutig reproduzierter, zulässiger Runtime-Defekt gefunden wurde.

## 1b. Main-Sync nach #1371 (23.12.2026)

| Prüfung | Ergebnis |
| --- | --- |
| `origin/main` nach #1371 | `0de557bbf120684ff42fad704267219bdb4743d8` |
| Sync | Regulärer `git merge origin/main` (kein Rebase, kein Force-Push) |
| Konflikt | nur `docs/ACTIVE_WORK_STATUS.md`; TW9- und V4-Stände erhalten |
| Pre-Sync TW9-Tip / CI | `4e722b0831dff725c11b5fa1ec735b7a49e7b19c` / [#5258](https://github.com/Jetnity/jetnity/actions/runs/51438048391) 12/12 |
| Merge-Commit | `ade763ec17458ebfff054baaf7dd7b8cb8e378ec` (Parents `4e722b083` · `0de557bbf`) |
| Official Truth | RESEARCH_ONLY; SQL `CANDIDATE / UNAPPLIED` unverändert über `main` |
| TW9-Produktcode / Pins | unverändert durch diesen Sync |

Der Merge-Head (bzw. ein unmittelbar folgender Continuity-Commit auf demselben Sync) braucht eine eigene Pflicht-CI. CI #5258 gilt nur für den Pre-Sync-Head.

## 2. Gesamtstatus

| Aussage | Status |
| --- | --- |
| TW9 Gesamtfreigabe | **nicht erteilt** |
| TW8 Commercial Surfaces | **BLOCKED** (unverändert; kein Provider-Writer, Provenance-Join fehlt, `istCommercialLiveBehauptungErlaubt() === false`) |
| Zwölf Funktionsgruppen Kern | **IMPLEMENTED** auf dem Produktpfad |
| Sechs Speicherverträge + `#1348` | **PREPARED_DISABLED** |
| Finales Workspace-Intelligence-Audit | **offen**, separater späterer Auftrag |
| Produktionsreife | **keine Prozentangabe**; Evidence und Gates unten |

Live-GitHub- und Code-Evidenz auf diesem Head schlägt ältere Statusangaben in `docs/WORKSPACE_FUNKTIONSSTAND_2026-12-12.md` und `docs/WORKSPACE_TW8_TW9_REVALIDIERUNG_2026-12-22.md` (gebunden an ältere Heads). Historische Work-Berichte bleiben gültig für ihren damaligen Head.

## 3. Evidence-Matrix der zwölf Funktionsgruppen

Zustände: `IMPLEMENTED`, `PREPARED_DISABLED`, `VERIFIED`, `BLOCKED`, `NOT_RUN`, `FAIL`, `SKIP`.

| Gruppe | Implementierung | Kanonischer Vertrag | UI / Produktpfad | Tests auf diesem Head | Bedienung / Abnahme | Status |
| --- | --- | --- | --- | --- | --- | --- |
| TW9-01 Gast-Einstieg | Sitzung, Create-Gate, One-Trip | `einstieg-sitzung`, `create-entry`, `gastreiseAnlegen` | `/planen` | `create-entry`, `gast-einstiege` **PASS** | Aktuelle Head-Matrix: isolierte Tests; Safari Simple-Tab / Gerät / Screenreader **NOT_RUN** | IMPLEMENTED |
| TW9-02 Öffnen/Reload | leer/belegt/ungültig/unlesbar getrennt | `jetnity:reise:v3`, Revision, Lesezustände | `/reisen`, `/reisen/[tripId]` | `gastspeicher`, Draft-Preservation, Read-Recovery **PASS** | Safari-Speicherbeleg **NOT_RUN** | IMPLEMENTED |
| TW9-03 Übersicht/Navigation | Bereich, Tag, Original; Kosten; Route; Nach oben | `arbeitsbereich`, `workspace-mode`, Audit-Deep-Links | `TripWorkspace*` | Mode-, Audit-, Route-, Kosten-, Back-to-top-Tests **PASS**; Browser Chromium/WebKit **PASS** | Gehostete Sicht #1356 **NOT_RUN**; physisches Gerät **NOT_RUN** | IMPLEMENTED |
| TW9-04 Etappen/Tage/Originale | stabile Original-ID; Editor im kurzen Fenster | `TripItem.id`, Tagesagenda | Planansicht, `PlanpunktEditor` | Agenda-, Speichern-, Chronologie-Browser **PASS** | Konto-Rundlauf bis DB-Readback **NOT_RUN** | IMPLEMENTED |
| TW9-05 Aufenthalte/Abschnitte | Ankommen/Bleiben/Unternehmen/Weiterreisen; rail/bus/ferry/transfer; Flug; Unterkunft; Mietwagen | `aufenthalt`, `MOBILITY_MODES` (4 Werte) | `AufenthaltTeile`, Mobilität, Flug, Unterkunft | `aufenthalt*`, Aufenthalt-Browser Chromium+WebKit **PASS** | Eigene Autofahrt / Endpunktzonen siehe Pakete | IMPLEMENTED + PREPARED_DISABLED (Auto, Endpunktzonen) |
| TW9-06 Kosten/Buchung | True Trip Cost je Währung; Abdeckung; Nutzermarkierung | `kostenbild`, `preisLesen`, `bookingSource: user` | `TripWorkspaceKosten` | `kostenbild`, `kostenkarte-v2`, Kosten-Browser **PASS** | Weitere Nutzerpreise / Preiszeitpunkt PREPARED_DISABLED; TW8 **BLOCKED** | IMPLEMENTED (erfasste Kosten); PARTIAL vs TW8 |
| TW9-07 Trip Audit V2 | sieben Bereiche, Grenzen, kein positives Gesamturteil | `trip-audit-v1` | «Reise prüfen» | A01–A21, Route-Hinweise **PASS**; Browser **PASS** | Aktuelle gehostete Matrix **NOT_RUN** | IMPLEMENTED |
| TW9-08 Nächste Aktionen | Priorisierung aus kanonischen Befunden | `naechste-schritte` | «Als Nächstes» | Workspace A18–A20, Browser-Sprung **PASS** | — | IMPLEMENTED |
| TW9-09 Direkte Bearbeitung | Vorschau, Dauer ≥ 1, Originalschutz | `direct/entwurf` | «Reise ändern» | `direct-trip-editing-1` **PASS** | Native Safari-Textnachweis historisch offen **NOT_RUN** | IMPLEMENTED |
| TW9-10 What-if | Original/Variante getrennt; Limit sperrt Übernahme | `simulation/variante` | Variantenvergleich | `variante`, `pruefumfang`, `speichergrenze`, `nachweise` **PASS** | Gehostete P2 A/B historisch | IMPLEMENTED |
| TW9-11 Übernahme/Retry/Rücknahme | Revision, Idempotenz, 2-Minuten-Rücknahme | `direct/speichern`, `rueckgaengig` | Bestätigen, Rücknahme | Direct-, Rücknahme-, Aufenthalt-Kette **PASS** | Physisches Gerät Rücknahme **NOT_RUN** | IMPLEMENTED |
| TW9-12 Gast/Konto | Getrennte Authority; #1368 Retry/Fehler; kein Ersatzschreibweg | Gast-/Kontoschreiber, `uebernahme`, RLS | getrennte Shells, Brücke | Einstieg, Übernahme, Account-Manual, Auth-Tests **PASS** | Angemeldeter Konto-Schreibweg bis gehostetem DB-Readback **NOT_RUN** | IMPLEMENTED (Grenze); Evidence-Lücke Konto-Live |

### Gemeinsame Produktpfade

- Anlegen: `/planen`
- Liste: `/reisen` (Konfliktfläche – in diesem Slice **nicht** geändert)
- Workspace: `/reisen/[tripId]`
- Organisieren: `ansicht=organisieren` (Konfliktfläche – in diesem Slice **nicht** geändert)

## 4. Sechs vorbereitete Speicherverträge (+ `#1348`)

Alle bleiben **PREPARED_DISABLED**. Kein ENV-Schalter. Keine automatische Aktivierung durch Merge oder Build. Produkt-Shells übergeben die Symbol-Verträge nicht. SQL-Kandidaten liegen unter `scripts/db/` und sind nicht in `supabase/migrations/` installiert.

| Paket | Symbol / Gate | Produktpfad | Installationsgate | Dieser Lauf |
| --- | --- | --- | --- | --- |
| `#1348` Unterkunftspreise | `vorbereiteterPreisvertrag` | kein Preis-Intake | RPC `userStayPrice: z.never()` | Offline + Unit **PASS** |
| `#1360` Eigene Autofahrt | `vorbereiteterAutofahrtvertrag` | 4 Modi ohne Vertrag | CHECK ohne `car`; SQL-Kandidat | Offline **PASS**; native SQL **NOT_RUN** (kein PG lokal); Main-CI historisch PASS |
| `#1361` Endpunktzeitzonen | `vorbereiteterEndpunktzeitzonenvertrag` | keine Felder | Spalten nicht migriert | Offline **PASS**; native SQL **NOT_RUN** |
| `#1362` Flugnummer je Segment | `vorbereiteterFlugnummernvertrag` | keine Felder | Metadata droppt `flightNumber` | Offline **PASS**; native SQL **NOT_RUN** |
| `#1364` Preiszeitpunkt/Herkunft | `vorbereiteterPreiszeitpunktvertrag` | «Preisstand unbekannt» | Spalten nicht migriert | Offline **PASS**; native SQL **NOT_RUN** |
| `#1365` Weitere Nutzerpreise | `vorbereiteterWeitereNutzerpreiseVertrag` | Flug/Aktivität ohne Vertrag | Trigger strippt Client-Preise | Offline **PASS**; native SQL **NOT_RUN** |
| `#1370` Abschnittsunterlagen | `vorbereiteterAbschnittsunterlagenVertrag` | kein Upload im Produkt | kein Bucket/Tabelle/RLS | Offline + Browser-Harness **PASS**; Storage/RLS **NOT_RUN** |

Isolierte Harness-Browser (Chromium, Viewports 320/390/768/1280×960/1280×680, Light/Dark, 200 % Schrift wo vorgesehen): **69/69 PASS** (`lib/ui/{eigene-autofahrt,endpunkt-zeitzonen,flugnummer-segment,preiszeitpunkt-herkunft,weitere-nutzerpreise,abschnittsunterlagen}/browser.test.ts`).

## 5. Phase A1 / A2 Schutz (#1368 / #1369)

| Vertrag | Erhalt | Nachweis |
| --- | --- | --- |
| `#1368` Gastübernahme/Retry, Datenexport v2, Bestätigungsmail-Vertrag, Admin-Magic-Link, Admin-Authority/AAL2 | unverändert | `uebernahme.test.ts`, `bestaetigung-erneut`, `admin-magic-link`, `roles`, `admin-access`, `admin-aal` **PASS** |
| `#1369` KAYAK-Testvorschau entfernt; reguläre Suche erhalten; Google-Routen-Kostenvertrag `false` | unverändert | `kayak-vorschau-entfernt`, `routes-kostenvertrag`, `routes-weg`, `routes-sitzung` **PASS** |

Keine Auth-, Provider-, E-Mail- oder Production-Änderung in diesem Slice.

## 6. Intelligenz-Konsistenzprüfung (vorhandene Funktionen)

Gemeinsam geprüft über Unit- und Browser-Ketten auf demselben kanonischen Graphen:

| Fähigkeit | Konsistenznachweis | Ergebnis |
| --- | --- | --- |
| Trip Audit V2 | A01–A21; fehlende Daten bleiben offen; kein positives Gesamturteil | PASS |
| Route Feasibility | leerer/unvollständiger Plan ohne «Reise machbar» | PASS |
| True Trip Cost | einmal je Original/Währung; Null ≠ fehlend | PASS |
| Nächste Aktionen | Priorität aus kanonischen Befunden; Zielnavigation | PASS |
| What-if | Basis bleibt bytegleich; keine erfundenen Preise/Buchungen | PASS |
| Direkte Änderung | Preview ändert Original nicht; geschützte Felder | PASS |
| Rücknahme | Revisionsschutz, Frist, Originalbestand | PASS |
| Originalbestandsschutz | `geschuetzt`, Handelsfelder, Booking-Quellen | PASS |

Dies ist **keine** Freigabe des abschliessenden Workspace-Intelligence-Audits.

## 7. Regressionen T01–T36

Bestehende Tests wiederverwendet. Keine neuen SKIPs. Keine Testabschwächung.

| ID | Thema | Ergebnis | Evidenzklasse |
| --- | --- | --- | --- |
| T01 | Gastreise erstellen/öffnen | **PASS** | Unit |
| T02 | Reload erhält Originaldaten | **PASS** | Unit |
| T03 | Ungültiger Speicher ohne Datenverlust | **PASS** | Unit |
| T04 | Navigation zum Originalplanpunkt | **PASS** | Unit + Browser Chromium/WebKit |
| T05 | Etappen-/Tagesverschiebung | **PASS** | Unit + Browser |
| T06 | Editor im kurzen Desktopfenster | **PASS** | Browser Chronologie 1280×680 |
| T07 | Tastaturabbruch und Fokus-Rückkehr | **PASS** | Browser |
| T08 | Mobile Navigation ohne Überlauf | **PASS** | Browser Niveau-1 / Audit |
| T09 | Schriftvergrösserung und Fokus | **PASS** (Harness) | Browser 100/200 %; Shared-Layout-T09 mit `TRIP_AUDIT_UI_URL` / `SHARED_LAYOUT_AUDIT_BASE` bleibt bestehendes Core-**SKIP** |
| T10 | Kosten je Währung getrennt | **PASS** | Unit |
| T11 | Nullpreis ≠ unbekannter Preis | **PASS** | Unit |
| T12 | Keine doppelte Kostenzählung | **PASS** | Unit |
| T13 | Unvollständige Route ohne Machbarkeitsgarantie | **PASS** | Unit |
| T14 | Zeitkonflikte im Audit | **PASS** | Unit |
| T15 | Nächste Aktion aus Audit-Befund | **PASS** | Unit + Browser |
| T16 | Direkte Änderung schützt Original | **PASS** | Unit |
| T17 | What-if verändert Original nicht | **PASS** | Unit + Browser |
| T18 | Variantenübernahme mit Revisionsschutz | **PASS** | Unit + Browser |
| T19 | Retry ohne doppelte Änderung | **PASS** | Unit |
| T20 | Rücknahme erhält Originalbestand | **PASS** | Unit |
| T21 | Gastübernahme bei Netzwerkfehler | **PASS** | Unit (#1368) |
| T22 | Konto-/Gastgrenze | **PASS** | Unit |
| T23 | Geschützte Buchungs-/Providerwerte | **PASS** | Unit |
| T24 | Deaktivierte Unterkunftspreise | **PASS** | Unit |
| T25 | Deaktivierte eigene Autofahrt | **PASS** | Unit + Harness |
| T26 | Deaktivierte Endpunktzeitzonen | **PASS** | Unit + Harness |
| T27 | Deaktivierte Flugnummer je Segment | **PASS** | Unit + Harness |
| T28 | Deaktivierter Preiszeitpunkt/Herkunft | **PASS** | Unit + Harness |
| T29 | Deaktivierte weitere Nutzerpreise | **PASS** | Unit + Harness |
| T30 | Deaktivierte Abschnittsunterlagen | **PASS** | Unit + Harness |
| T31 | Keine KAYAK-Testvorschau | **PASS** | Unit |
| T32 | Google-Kostenvertrag geschlossen | **PASS** | Unit |
| T33 | Keine tatsächlichen Provideranfragen | **PASS** (verteilte Gates) | Unit/Harness; kein einzelner All-Provider-Trap |
| T34 | Keine Änderung Admin-Authority | **PASS** (bestehende Verträge) | Unit; kein neuer Authority-Diff |
| T35 | Keine Änderung Official-Truth-Pins | **PASS** (bytegleich) | Pin-Hashes + Abschnittsunterlagen D39 |
| T36 | Keine Auto-Aktivierung | **PASS** | Unit F20/Z24/N23/P29/M35/D36 |

### Lokale Laufprotokolle

| Lauf | Ergebnis | Log |
| --- | --- | --- |
| Unit Batch 1 (Einstieg/Gast/Kosten/Agenda) | 353/353 PASS | `/opt/cursor/artifacts/tw9-unit-batch1.log` |
| Unit Batch 2 (Audit/Direct/What-if) | 180/180 PASS | `/opt/cursor/artifacts/tw9-unit-batch2.log` |
| Unit Batch 3 offline (Pakete/#1368/#1369) | 360/360 PASS | `/opt/cursor/artifacts/tw9-unit-batch3-offline.log` |
| Native SQL-Vertragsnachweise | **NOT_RUN** lokal (`initdb`/`PostgreSQL 16|17` fehlen) | `/opt/cursor/artifacts/tw9-unit-batch3.log` |
| Browser Chromium Workspace | 55/55 PASS | `/opt/cursor/artifacts/tw9-browser-chromium.log` |
| Browser WebKit Aufenthalt (+ Audit-Kontrastkette) | 25/25 PASS | `/opt/cursor/artifacts/tw9-browser-webkit.log` |
| Browser Audit Chromium+WebKit | 13/13 PASS | `/opt/cursor/artifacts/tw9-audit-webkit.log` |
| Prepared-disabled Harness Browser | 69/69 PASS | `/opt/cursor/artifacts/tw9-prepared-disabled-browser.log` |
| Viewport/Niveau + Fokus-Unit | 13/13 PASS | `/opt/cursor/artifacts/tw9-viewport-niveau.log` |
| BG1 Offline | 7/7 PASS | `/opt/cursor/artifacts/tw9-bg1-offline.log` |

Playwright-WebKit ist **keine** native Safari-Abnahme.

## 8. Browser- und Viewport-Matrix

| Viewport | Light | Dark | 200 % Schrift | Engine |
| --- | --- | --- | --- | --- |
| 320 CSS-px | PASS (Harness/Audit) | PASS | PASS wo vorgesehen | Chromium + Playwright-WebKit |
| 390 CSS-px | PASS | PASS | PASS | Chromium + Playwright-WebKit |
| 768 CSS-px | PASS (prepared packages) | PASS | — | Chromium |
| 1280 × 960 | PASS | PASS | PASS (Audit/Aufenthalt) | Chromium + Playwright-WebKit |
| 1280 × 680 | PASS (Chronologie/Editor) | PASS | PASS (Fokusfälle) | Chromium |

Tastaturbedienung und Fokus-Rückkehr: PASS in Aufenthalt-, Chronologie- und Audit-Browsern. Isolierte Harnesses und Produktpfad-Harnesses sind in den jeweiligen Testnamen getrennt ausgewiesen.

## 9. Historische Restbefunde (#1355 / #1356 / #1357)

Zuerst gemessen/klassifiziert. Nicht reproduzierte historische Befunde sind **keine neu festgestellten Defekte**. Keine Wiedereröffnung der abgenommenen PRs.

| Restpunkt | Vorgänger | Klassifikation auf `3d156aaf0` |
| --- | --- | --- |
| Hafenbahn-Zusatzabweichung | #1356 | offen / **NOT_RUN** (gehostet) |
| Historisch blockierte Base-Preview | #1356 | **BLOCKED** (historisch) |
| Native Safari-Abnahme | mehrere | **NOT_RUN** |
| Native Browser ohne `scrollend` | #1356 | **NOT_RUN** |
| Physisches Mobilgerät | #1356/#1346 | **NOT_RUN** |
| Fokus-/Halo-Restbefunde #1357 P3 | #1357 | dokumentiert; auf diesem Head **nicht neu gemessen** → kein neuer FAIL |
| Schrift 16 → 32 bei 1280 × 960 | #1357 | dokumentiert; **nicht neu gemessen** |
| Zwei bestehende Core-SKIPs | CI | unverändert (`TRIP_AUDIT_UI_URL`, `SHARED_LAYOUT_AUDIT_BASE`) |
| #1355 F2 Fokusverlust | #1355 | historisch nicht reproduziert; Zuordnung offen |

## 10. Phase C – Befundklassifikation

| Befund-ID | Gruppe | Reproduktion | Erwartung | Beobachtung | Priorität | Korrektur |
| --- | --- | --- | --- | --- | --- | --- |
| — | — | — | — | Kein neu reproduzierter zulässiger Runtime-Defekt | — | Kein Produktcodediff |

Unterschieden gehalten:

- **Defekt:** keiner neu reproduziert
- **Fehlender Nachweis:** Safari nativ, physisches Gerät, gehostete Preview-Sicht, Konto-DB-Readback, native SQL lokal
- **Bewusst deaktiviert:** `#1348`, `#1360`–`#1365`, `#1370`

## 11. Geschützte Pins (bytegleich zu `origin/main`)

| Datei | Git-Blob | SHA-256 |
| --- | --- | --- |
| `types/trips.ts` | `15b8506a5c005bb7a5afcc466bc26881e3083d6d` | `cdf7a10fa6060cc732e923c7e7239dafe58f26e1e79cd057e62ea14ebefcf3d4` |
| `lib/route/domain.ts` | `59de349e313f20a74a2fc0119f2244fd0b65a50b` | `6de9776bd37a3359e8aab549f80ba11c25b12fbf8722a510bfa8278fd5e07cb8` |
| `.github/workflows/ci.yml` | `3b9d84e716bd75ceb7f19a835b921337e6c3f486` | `e4d5b0d435ae324f9d960dfc0068655bfa991b9e97258fbf0564feee1039f840` |
| `package.json` | `e90bafaf7f7e99ba241527bde40584973c0467c9` | `e8da1825fe3a3fb7fef1c79085c255209e3e2b4c2c7a97ab59ca33fa1c2f303c` |
| `scripts/official-truth-v3-test-selection.mjs` | `5647f3d403e208410de9938421df5e00d1c0d2e7` | `c5ce13acfe09dbceb40ff1b01118933de2709035023b524b78a7401e534dd82b` |
| `components/trips/MobilitaetBereich.tsx` | `33835a6f146a70187ff3431f2c983f7bfcb6817a` | `29f48ba7a5a8d2c8cd5cfe84e7926db2ebc947dc3243124fe20679c4c2d967e1` |

Alle sechs Dateien: `git diff --exit-code origin/main` leer.

`#1363` CI-Laufzeitstabilisierung, `#1366`/`#1367` Official Truth Österreich, ADR-0274 und ADR-0275: unverändert belassen. Keine neue AA-Ausführung. Keine Änderung an AA-Policy oder Official-Truth-Tests.

## 12. Installations- und Aktivierungsgates (offen)

1. SQL-Installation und Abnahme je Speichervertrag (`#1360`–`#1365`), jeweils eigener TL-/PO-Entscheid.
2. Storage-Architektur für Abschnittsunterlagen (`#1370`) – eigener TL-/PO-Entscheid vor jeder Bucket-/Tabellenanlage.
3. `#1348` Unterkunftspreise bleibt Installation NO-GO bis eigener Entscheid.
4. TW8: realer Provider-Pfad, allokierter Commercial-Writer, Workspace-Provenance-Lesen.
5. Gehostete Sicht-, Konto-Schreib- und Geräte-Nachweise wo erforderlich.
6. Abschliessendes Workspace-Intelligence-Audit (separater Auftrag nach TW9 Evidence-PASS).

## 13. TW8-Abhängigkeiten

Unverändert **BLOCKED**. `#1355` öffnet TW8 nicht. Keine Commercial-Live-Behauptung. Keine Provideraktivierung. Production-Flugsuche und Hotelprovider bleiben hart aus.

## 14. Empfehlung für das abschliessende Workspace-Intelligence-Audit

Nach unabhängiger TL-Abnahme dieses Evidence-Drafts:

1. Funktionsprüfung der zwölf Gruppen gegen denselben Exact-Head inkl. gehosteter Preview-Sicht.
2. Qualitätsbewertung (UI/UX, A11y, Fokus) mit nativem Safari und mindestens einem physischen Gerät wo möglich.
3. Intelligence-Cross-Check (Audit ↔ Route ↔ Kosten ↔ Nächste Aktionen ↔ What-if ↔ Rücknahme) mit festem Fixture-Set.
4. Verbleibende Roadmap bis Produktionsreife: nur mit berechneter, nachvollziehbarer Gate-Liste; keine Prozentzahl ohne Grundlage.
5. Speicherverträge und TW8 weiterhin getrennt und nicht stillschweigend freigeben.

## 15. PO-Grenzen (eingehalten)

CHF 0 · keine E-Mails · keine Provideranfragen · keine Speicherinstallation · keine Buckets · keine Uploads · keine Aktivierung · Production HOLD · Unsplash Production AUS · Release 2/2B HOLD · Official Truth RESEARCH_ONLY · Q1.1/K5-03 und F6-C unverändert · G2–G5 HOLD · Hosted HOLD · kein Public Launch · kein Work 3 · `#1353` getrennt.

## 16. STOP

Vollständige zulässige Umsetzung = Evidence- und Continuity-Draft ohne Produktcodediff. STOP im Draft zur unabhängigen TL-Abnahme. Kein Ready. Kein Merge. Kein Deploy. Keine Promotion. Keine Speicherinstallation. Keine Aktivierung. Keine eigenmächtige TW9-Gesamtfreigabe. Keine automatische Fortsetzung.
