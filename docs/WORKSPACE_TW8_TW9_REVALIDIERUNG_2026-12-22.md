# Workspace TW-8/TW-9 Revalidierung

Stand: 22.12.2026  
Auftrag: verbindlicher TL-Auftrag, PO-Go 22.12.2026, 20:51 CET  
Implementierer: Grok Build  
Reviewer: «Jetnity Arbeitsplan Update 13»  
Art: read-only Revalidierung. Keine Produktcodeänderung. Kein Ready, kein Merge, kein Production-Deploy.

## 1. Tatsächlich geprüfte Ausgangsbasis

| Prüfung | Ergebnis |
| --- | --- |
| `main` SHA | `fc16bc63453a8fb5c0eaf7bb869ae6192f879944` |
| Tree | `5975783618436b61d9013859b22824e0d62a7da2` |
| Main-CI | [#5190](https://github.com/Jetnity/jetnity/actions/runs/51114168755), completed/success, 12/12 Pflichtjobs |
| Merge auf diesem Head | [#1356](https://github.com/Jetnity/jetnity/pull/1356) Route Feasibility Teil 1 |
| Offene PRs | nur Draft [#1353](https://github.com/Jetnity/jetnity/pull/1353) Unsplash, Head `9669834f4953504b0a298a32bdcc6e5d420586db`. Nicht verändert. |
| Integriert und Vorfahren von `main` | #1352, #1355, #1357, #1358, #1356 |
| Abweichung zur Auftragsbasis | keine. Kein STOP wegen SHA/CI/PR-Drift. |

Pflichtlektüre auf diesem `main` gelesen. Live-GitHub-Evidenz schlägt historische Statusangaben. `ROADMAP.md` (Stand 21.12.2026) und `docs/ACTIVE_WORK_STATUS.md` beschreiben #1356 noch als offenen Draft. Das ist Dokumentationsnachlauf, kein offener Runtime-Stand. Dieser Slice ändert diese Dateien nicht.

Lokale gezielte Unit-Tests auf diesem Checkout: 75/75 PASS. Protokoll: `/opt/cursor/artifacts/tw8-tw9-unit-tests-2026-12-22.log`. Browser-, Preview-, Geräte- und Production-Läufe dieses Auftrags: NOT_RUN.

## 2. TW-8 Gate-Matrix

Vorhandenes Schema oder vorbereiteter Code ist kein Nachweis einer freigegebenen Commercial-Runtime. Keine Anbieteraufrufe, keine Aktivierung.

| Punkt | Klasse | Befund auf `fc16bc63` |
| --- | --- | --- |
| Gespeicherte manuelle Preise | PARTIAL | Verbindung und Mietwagen speichern `priceAmount`/`priceCurrency` über `manuelleReisedatenSchema` / `ReisedatenFelder`. Flug, Unterkunft, Aktivität und Notiz nehmen im Produkteditor keine eigenen Preise entgegen. `#1348` `userStayPrice` bleibt im normalen Produkt deaktiviert: `PlanpunktEditor` zeigt `data-preisfeld` nur mit `vorbereiteterPreisvertrag`. |
| Erfasste Kosten und Kostenabdeckung | PARTIAL | `#1355` zeigt «Erfasste Kosten» aus `kostenbild()` / `preisLesen()`. Abdeckung über `ohnePreis`, `ungueltig`, `mehrdeutig`. Keine Commercial-Provenance, keine True-Trip-Cost-Runtime, keine Anbieterpreise. |
| Budgetunterschied und unterschiedliche Währungen | IMPLEMENTED | Jede Währung bleibt getrennt. Budgetvergleich nur, wenn alle gespeicherten Preise in der Reisewährung stehen. Sonst: «Nicht verglichen… Jetnity rechnet nicht um.» Unvollständige Angaben erzeugen kein unqualifiziertes «Noch … frei». |
| Nutzerseitige Buchungsmarkierung | IMPLEMENTED | `TRIP_ITEM_BOOKING_SOURCES = ['user']`. `buchungsstatusAnwenden()` setzt immer `bookingSource: 'user'`. Sichttext: «Von dir als gebucht markiert – nicht vom Anbieter bestätigt». |
| Tatsächliche Anbieterbestätigung | NOT_REQUIRED | Label `anbieter_bestaetigt` ist reserviert. `AktuellerLeistungsstand` schliesst es aus. Kein erreichbarer Producer. |
| Preiszeitpunkt und Herkunft | PARTIAL | Gespeicherte Workspace-Preise zeigen «Preisstand unbekannt». S5-A kennt `retrievedAt`/`observedAt`/`freshUntil` nur als Bibliotheksvertrag. DiscoverCars darf einen tatsächlich übermittelten Suchzeitpunkt zeigen; die Detailantwort ohne Zeitpunkt bleibt unbekannt. Persistierter Preiszeitpunkt je Planpunkt fehlt und braucht einen eigenen Speicherentscheid. |
| Bestehende Commercial-Provenance-Verträge | PARTIAL | `lib/commercial-provenance/*`, Migration `20260829140000`, RLS-Lesen, Mint mit Ablehnung von User/LLM. Workspace-Lesen: `TRIP_GRAPH_SELECT_*` lädt `trip_items(*)` ohne Join auf `trip_item_commercial_provenance`. `istCommercialLiveBehauptungErlaubt()` bleibt `false`. |
| Provideraktivierung und echte vertrauenswürdige Writer | BLOCKED | Kein App-Caller von `commercialSnapshotFuerPersistenzMinten`. SQL-Writer EXECUTE nur `jetnity_commercial_writer`. `production_write_path_allocated` default `false`. `flugNachweisAusUmgebung()` gibt `null`. Production-Flugsuche hart aus. `hotelProviderAus()` gibt `null`. `VIATOR_PRODUCTION_QUELLE_OFFEN = false`. |
| Übernahme- und Schutzgrenzen | IMPLEMENTED | User/Guest/LLM minten keine Provider-Truth. `booking_url` wird bei Übernahme nicht erfunden. Kommerzielle Felder bleiben in der Reiseänderung geschützt. Legacy `booking_source: 'provider'` wird nicht als bestätigt gelesen. |

**TW-8 Start-Gate: BLOCKED.** Unverändert gegenüber dem Audit vom 31.08.2026 in der Sache: kein realer Provider-Pfad, kein allokierter Runtime-Writer, kein Workspace-Lesen der Provenance-Tabelle. `#1355` öffnet TW-8 nicht.

## 3. TW-9 Funktions- und Evidence-Matrix

Die zwölf Gruppen aus `docs/WORKSPACE_FUNKTIONSSTAND_2026-12-12.md` plus die Merges #1352, #1355, #1356 und #1357. Fehlende Testnachweise sind keine fehlende Implementierung. TW-9-Gesamtabschluss: nicht freigegeben.

| Gruppe | Implementierter Umfang | Kanonischer Vertrag | UI | Tests / Abnahme | Fehlende Bediennachweise | Fehlende Funktion | Bekannte Defekte | PO-Abhängigkeit |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 Gast-Einstieg | Sitzung, Create-Gate, ein Gastplatz | `einstieg-sitzung`, `gastreiseAnlegen` | `/planen`, Gastreisen | `create-entry.test.ts`, `gast-einstiege.test.ts`; historische #1345-Work-Läufe | aktuelle Head-Matrix, Safari Simple-Tab, Gerät, Screenreader | keine belegt | keine neu belegt | keine für den Kern |
| 2 Öffnen/Reload | leer/belegt/ungültig/unlesbar getrennt | `jetnity:reise:v3`, Revision | `GastReisen`, `GastArbeitsbereich` | `gastspeicher.test.ts`, Draft-Preservation | Safari-Speicherbeleg | keine belegt | keine neu belegt | keine |
| 3 Übersicht/Navigation | Bereich, Tag, Original; #1355 Kosten; #1356 Route; #1357 Nach oben | `arbeitsbereich`, Audit-Deep-Links | `TripWorkspace`, Übersicht | Mode-, Audit-, Route-, Kosten-, Back-to-top-Tests | gehostete Sicht #1356 NOT_RUN; Base-A BLOCKED | keine belegt | #1357 Rest-P3 dokumentiert, auf diesem Head nicht neu gemessen; Hafenbahn-Zusatzabweichung offen | keine für Navigation |
| 4 Etappen/Tage/Originale | stabile Original-ID; #1352 Editorfelder im kurzen Fenster | `TripItem.id`, Tagesagenda | Tagesplan, `PlanpunktEditor` | Agenda-, Speichern-, Chronologie-Browser | Konto-Rundlauf | keine für den Kern | keine neu belegt | Endpunktzonen, Flugnummer: Speicher-PO |
| 5 Aufenthalte/Abschnitte | Ankommen/Bleiben/Unternehmen/Weiterreisen; Bahn/Bus/Fähre/Transfer | `aufenthalt`, `MOBILITY_MODES` ohne Auto | `AufenthaltTeile` | `aufenthalt.test.ts`, Workspace-Aufenthalt-Browser | gehostete 20er-Sicht #1340 historisch BLOCKED | eigene Autofahrt fehlt im Modusvertrag | keine neu belegt | eigener Auto-Modus, Endpunktzonen |
| 6 Kosten/Buchungsmarkierung | #1355 erfasste Kosten, Abdeckung, Budgetunterschied; Nutzermarkierung | `kostenbild`, `preisLesen`, `bookingSource: user` | `TripWorkspaceKosten` | `kostenbild`, `kostenkarte-v2`, Kosten-Browser; dieser Lauf  Unit PASS | aktuelle gehostete Sicht | Nutzerpreise weiterer Typen; Preiszeitpunkt | keine neu belegt | #1348 NO-GO; Speicher-PO für Herkunft und weitere Nutzerpreise |
| 7 Trip Audit V2 | sieben Bereiche, Grenzen, kein positives Gesamturteil | `trip-audit-v1` | «Reise prüfen» | `workspace.test.ts` A01–A21 | aktuelle Head-Matrix | keine für V2 | keine neu belegt | Providerbestätigung ausserhalb |
| 8 Nächste Aktionen | Priorisierung aus kanonischen Befunden | `naechste-schritte` | «Als Nächstes» | Workspace-Tests und Browser | unterschiedliche historische Work-Tiefen | keine belegt | keine neu belegt | keine |
| 9 Direkte Bearbeitung | Vorschau, Dauer ≥ 1 | `direct/entwurf` | «Reise ändern» | `direct-trip-editing-1.test.ts` | Safari-Textnachweis #1344 historisch offen | keine belegt | keine neu belegt | keine |
| 10 What-if | zwei Fassungen, Limit sperrt Übernahme | `simulation/variante` | Variantenvergleich | `variante`, `pruefumfang`, `speichergrenze` | gehostete P2 A/B #1343 historisch | keine belegt | keine neu belegt | keine |
| 11 Übernahme/Retry/Rücknahme | Revision, Idempotenz, 2-Minuten-Rücknahme | `direct/speichern`, `rueckgaengig` | Bestätigen, Rücknahme | Direct-, Rücknahme-, Aufenthalt-Browser | physisches Gerät, #1346 bediente Rücknahme nicht | keine; Funktion vorhanden | keine neu belegt | optionaler Geräte-Nachweis, keine neue Funktion |
| 12 Gast/Konto | unbekannte Sitzung ohne Ersatzschreibweg | Gast- und Kontoschreiber, RLS | getrennte Shells | Einstieg, Account-Manual, Ownership-RLS | angemeldeter Konto-Schreibweg bis DB-Readback in diesen Abnahmen offen | keine für die Grenze | keine neu belegt | Production-RLS nur bei Vertragsänderung |

Nach #1355/#1356/#1357 zusätzlich implementiert, ohne neuen Speichervertrag:

- Kostenkarte: erfasste Kosten, Abdeckung, Budgetunterschied, Aufschlüsselung nach Art.
- «Deine Route»: Projektion der Audit-Bereiche Aufenthalte, Verbindungen, Flüge, Zeiten; höchstens drei Hinweise eingeklappt; Tagesbezug; Rückkehrkorrektur inklusive fehlendem `scrollend`.
- Tagesplan-Editor: fokussierte Textfelder im kurzen Fenster vollständig zeigen.
- «Nach oben»: fremde Fokuskontur im Workspace nicht überdecken; mobile Eigenkontur bei 390 px im Viewport.

## 4. Sechs Speicherverträge

Alle sechs bleiben getrennt. Speicherinstallation NO-GO. `#1348` bleibt deaktiviert. Keine Ersatzspeicherung in Freitext, `localStorage`, Metadaten oder einem Schattenmodell.

| Vertrag | Stand auf `fc16bc63` | Umsetzung in diesem oder dem nächsten Runtime-Slice |
| --- | --- | --- |
| Endpunktzeitzonen | ein Zeitzonenfeld, keine Abfahrts-/Ankunftszone | nicht umsetzen |
| Eigener Auto-Modus | `MOBILITY_MODES = rail, bus, ferry, transfer` | nicht umsetzen; bevorzugter späterer PO-Entscheid, nicht durch allgemeines Workspace-Go freigegeben |
| Flugnummer je Segment | kein allgemeines Nutzerfeld am gespeicherten Segment | nicht umsetzen |
| Preiszeitpunkt und Herkunft | Anzeige «Preisstand unbekannt» | nicht umsetzen |
| Nutzerpreise weiterer Eintragstypen | nur Verbindung/Mietwagen; Unterkunft `#1348` aus | nicht umsetzen |
| Abschnittsunterlagen | kein Dateivertrag an `TripItem` | nicht umsetzen |

## 5. Separate Restpunkte aus #1356

PO-/TL-Nachweis: [Kommentar 7959431539](https://github.com/Jetnity/jetnity/pull/1356#issuecomment-7959431539). Nicht in diesem Slice korrigieren. #1356 nicht wieder öffnen. Kein Auftrag an Work 3. Die abgenommene P2-Rückkehrkorrektur bleibt unverändert.

| Restpunkt | Stand |
| --- | --- |
| Native gehostete Sichtprüfung auf dem abgenommenen Head `bc4e589e` | NOT_RUN |
| Gehostete Hafenbahn-Zusatzabweichung | offen |
| Historische exakte Base-Preview | BLOCKED |
| Nativer Browser ohne `scrollend`-Unterstützung | NOT_RUN |
| Physisches Mobilgerät | NOT_RUN |
| Zwei bekannte Core-SKIPs | unverändert (`SHARED_LAYOUT_AUDIT_BASE` nicht gesetzt) |

Diese Punkte sind Production-Nacharbeiten, keine aktuelle Runtime-Lücke dieses Slices. Production bleibt HOLD wegen Incident 109 / SU-597069.

## 6. Weitere bekannte, nicht neu gemessene Grenzen

- `#1357` dokumentiert drei Restbefunde nach der Abstandskorrektur: Halo «Mobilität» Hell, Scrollübergang Dunkel, Sichtbarkeit bei 1280 × 960 und Schrift 16 → 32. Dieser Auftrag hat sie nicht im Browser reproduziert. Sie sind keine belegte neue Funktionslücke.
- `#1355` F1 ist durch #1357 adressiert. F2 Fokusverlust blieb historisch nicht reproduziert; Zuordnung offen.
- `docs/WORKSPACE_FUNKTIONSSTAND_2026-12-12.md` und `ROADMAP.md` sind hinter dem Live-Stand. Nachführung gehört in einen späteren Continuity-Schritt, nicht in eine Runtime-Änderung.

## 7. Nächster Runtime-Slice

**BLOCKED.**

Es besteht keine verantwortbare reguläre Workspace-Funktion, die ohne neue Speicher-, Datenbank-, Provider-, KI- oder Zahlungsfreigabe als nächster Runtime-Slice umgesetzt werden kann.

Nicht als Runtime-Slice gewählt:

- TW-8 Commercial Surfaces: Start-Gate BLOCKED.
- TW-9 Gesamtabschluss: Evidence und Audits offen; keine pauschale Freigabe.
- Eigene Autofahrt: fehlende Funktion, aber Speicher-PO nötig.
- `#1348` Unterkunftspreise: Installation NO-GO.
- Preiszeitpunkt, weitere Nutzerpreise, Endpunktzonen, Flugnummer, Abschnittsunterlagen: Speicher-PO.
- DiscoverCars-Detail ohne Suchzeit: bewusst unbekannt, kein erfundener Zeitpunkt.
- Verdrahtung von Flug-`retrievedAt` in `FlugKarte`: Production-Suche hart aus; wäre Provider-/TW-8-nah und kein freigegebener Commercial-Schritt.
- #1356-Restpunkte und Work-3-Sichtprüfung: ausdrücklich nicht dieser Slice.
- Unreproduzierte #1357-P3-Reste: zuerst messen, nicht ungeprüft bauen.

**Kleinster benötigter PO-Entscheid:** eigener Speichervertrag für die manuelle Autofahrt (`mobility_mode`), getrennt vom allgemeinen Workspace-Go. Nutzen: Reisende unterscheiden die eigene Fahrt von Transfer und Mietwagen. Ohne diesen Entscheid bleibt die Lücke BLOCKED. Alternative ohne neue Funktion: PO-Go für begrenzte Bediennachweise (Gerät, gehostete Sicht, Konto-Schreibweg). Das wäre Evidence, kein Runtime-Bau.

Es wird kein Umsetzungsauftrag für einen Runtime-Slice vorgeschlagen, weil kein künstlicher Slice erzeugt werden darf.

## 8. STOP-Kriterien für jede spätere Arbeit

STOP, wenn `main` nicht mehr `fc16bc63` ist, ohne neue Live-Prüfung. STOP bei Produktcode in einem Revalidierungs- oder Doku-Slice. STOP bei Speicherinstallation, `#1348`, Provideraktivierung, Production, Secrets, Zahlung, Unsplash-Production, Ready, Merge, Rebase, Force-Push, Squash. STOP bei Änderung von `ACTIVE_WORK_STATUS.md` oder `JETNITY_START_HERE.md` in diesem Vertrag. STOP vor jeder nachgelagerten Runtime ohne neuen versionierten TL-Auftrag.

## 9. Grenzen dieses Nachweises

Gelesen: Code, Tests, GitHub-PR/CI, Pflichtdokumente. Lokal gelaufen: 75 gezielte Unit-Tests, 75 PASS. Nicht gelaufen: Browser-Suiten, Preview, Production, DB-Live-Query, Anbieter. Production-Schema der Provenance-Tabelle nicht neu abgefragt; Continuity und Vertragstests bleiben die Quelle, Rowcount und Gate nicht live re-verifiziert.

STOP zur unabhängigen Prüfung durch «Jetnity Arbeitsplan Update 13». Keine eigenständige Freigabe nachgelagerter Runtime-Arbeiten.
