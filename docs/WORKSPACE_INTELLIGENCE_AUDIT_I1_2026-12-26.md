# TW9-I1 Workspace-Intelligence-Audit

Stand: 26.12.2026  
Auftrag: verbindlicher TL-Auftrag A aus «Jetnity Arbeitsplan Update 14» – TW9-I1 Workspace-Intelligence-Audit  
Art: Offline-Prüfung der bestehenden intelligenten Reiseplanung. Keine Produktkorrektur. Kein Ready, kein Merge, kein Deploy.  
Ausgangsbasis: `main` `c9016ecb13e7fce73e254a50da6b67cff2f63bb1`  
Branch: `feat/workspace-intelligence-audit-i1-20261226`  
Vorgänger: TW9-Evidence-Paket [PR #1373](https://github.com/Jetnity/jetnity/pull/1373), zwölf Prüfgruppen aus [WORKSPACE_TW9_GESAMTPRUEFUNG_2026-12-23.md](WORKSPACE_TW9_GESAMTPRUEFUNG_2026-12-23.md)

## 1. Zweck und Grenze

Dieser Lauf prüft die fachliche Konsistenz der vorhandenen kanonischen Funktionen, unabhängig von der neuen Oberfläche. Er ruft die bestehenden Module auf und baut sie nicht nach.

Nicht Teil dieses Offline-Scopes: Browser, Safari, physisches Gerät, gehostete Preview, Konto-DB-Readback, Production. Diese Punkte bleiben **BLOCKED**.

CHF 0. Keine Provideraufrufe. Keine API-Keys. Die sieben Vorbereitungspakete bleiben deaktiviert. TW8 bleibt **BLOCKED**.

## 2. Reproduktion

```bash
node --import ./scripts/server-only-test-register.mjs --import tsx scripts/workspace-intelligence-audit-1/run.ts
```

Evidence: `scripts/workspace-intelligence-audit-1/evidence/` mit `SHA256SUMS`.  
Kanonische Quellenhashes: `scripts/workspace-intelligence-audit-1/evidence/pins.json`.

Geprüfte kanonische Funktionen, unter anderem:

- `tripAuditV1`, `routeHinweiseAusBericht`, `tripZeitpruefung`
- `kostenbild`, `preisLesen`, `inventar`
- `reiseschritteAbleiten`, `attentionAbleiten`
- `aufenthalte`, `unterkunftAbdeckung`
- `gastreiseAnlegen`, `gastreiseSpeichern`, `gastspeicherLaden`
- `manuellVorschau`, `varianteAusprobieren`, `rueckgaengigSpeichern`
- `buchungsstatusAnwenden`, `istCommercialLiveBehauptungErlaubt`

## 3. Ergebnisübersicht

| Aussage | Status |
| --- | --- |
| Intelligence-Szenarien | 44 PASS, 0 FAIL |
| Ausserhalb / TW8 | 6 BLOCKED |
| Produktbefunde mit Korrekturauftrag | keine |
| TW9-Gesamtfreigabe | nicht erteilt |
| TW8 | **BLOCKED** |
| Sieben Vorbereitungspakete | **PREPARED_DISABLED** |

Gruppenstatus gilt für den Offline-Intelligence-Scope. UI-, Geräte- und Konto-Live-Nachweise bleiben getrennt BLOCKED.

| Gruppe | Name | Intelligence | Ausserhalb |
| --- | --- | --- | --- |
| TW9-01 | Gast-Einstieg | **PASS** | Browser/Gerät/Screenreader **BLOCKED** |
| TW9-02 | Öffnen/Reload | **PASS** | Safari-Speicher **BLOCKED** |
| TW9-03 | Übersicht/Navigation | **PASS** | Gehostete Navigation **BLOCKED** |
| TW9-04 | Etappen/Tage/Originale | **PASS** | — |
| TW9-05 | Aufenthalte/Abschnitte | **PASS** | — |
| TW9-06 | Kosten/Buchung | **PASS** | TW8 Commercial **BLOCKED** |
| TW9-07 | Trip Audit V2 | **PASS** | — |
| TW9-08 | Nächste Aktionen | **PASS** | — |
| TW9-09 | Direkte Bearbeitung | **PASS** | — |
| TW9-10 | What-if | **PASS** | — |
| TW9-11 | Übernahme/Retry/Rücknahme | **PASS** | Physisches Gerät **BLOCKED** |
| TW9-12 | Gast/Konto | **PASS** | Konto-DB-Readback **BLOCKED** |

## 4. Fachlicher Prüfumfang

### 4.1 Reiseplan, Reiseaudit und Routenlogik

`routeHinweiseAusBericht` filtert denselben `tripAuditV1`-Bericht auf stays/mobility/flights/time. Finding-IDs bleiben die des Audits. Das Kostenbild im Audit entspricht `kostenbild`. S03-01, S03-02, S07-05: **PASS**.

### 4.2 Zeitliche Machbarkeit

Überlappende Aktivitäten erzeugen einen Zeitbefund aus `tripZeitpruefung`. Ein leerer Plan erhält keine Machbarkeitsgarantie. S07-01, S07-02: **PASS**.

Same-Day-Etappe Ancona (`arrivalDate === departureDate`) lässt `unterkunftAbdeckung.bekannt === false`. Audit und «Als Nächstes» erfinden dann keine Unterkunftslücke. Mit vollständigem Ancona-Intervall wird eine verkürzte Split-Nacht wieder zur `known_gap`. S05-05, S05-06, S08-06: **PASS**. Das ist die dokumentierte Fail-closed-Regel in `lib/trips/naechte-abdeckung.ts` Zeilen 96–98 und 212–222, kein neu festgestellter Runtime-Defekt.

### 4.3 Kosten

Unbekannter Preis bleibt `ohnePreis`. Null ist ein gespeicherter Betrag. CHF und EUR werden nicht umgerechnet. Gleiche Original-ID zählt einmal; widersprüchliche Doppelung bleibt mehrdeutig. S06-01 bis S06-05: **PASS**.

### 4.4 Nächste Schritte

Fehlende Nacht, offene Verbindung und Ort-/Tag-Widerspruch folgen den kanonischen Auditbefunden. Kostenbefunde werden unter «Als Nächstes» nicht wiederholt. Die Ableitung ist wiederholbar und mutiert die Reise nicht. S08-01 bis S08-06: **PASS**.

### 4.5 What-if

`varianteAusprobieren` lässt die Originalreise unverändert, erfindet keine Preise und ist mit demselben Seed wiederholbar. Ungültige Kombinationen werden abgewiesen. S10-01 bis S10-04: **PASS**.

### 4.6 Revisionen, Undo, Wiederholbarkeit

Rücknahme stellt die Originalbedeutung wieder her und ist idempotent. Veraltete Revision und abgelaufene Frist schreiben nicht. Der Gesamtlauf war wiederholbar. S11-01 bis S11-03: **PASS**.

### 4.7 Original-IDs, Buchungsreferenzen, Quellen

Reload erhält Transfer-ID, `connectionRef`, Nullpreis und `bookingSource: user`. `connectionRef` bleibt am Transfer; das Schema streift das Feld bei anderen Arten (`lib/trips/schema.ts` Zeile 239). Titelvorschau erhält geschützte Buchungsfelder. S02-01, S04-01, S09-03: **PASS**.

### 4.8 Zuordnung zu den zwölf TW9-Gruppen

Jede Intelligence-Prüfung ist genau einer Gruppe TW9-01 bis TW9-12 zugeordnet. Die Matrix steht in Abschnitt 3 und in `evidence/gruppen.json`.

## 5. Szenarien

Vollständige Beobachtungen: `scripts/workspace-intelligence-audit-1/evidence/szenarien.json`.

| ID | Gruppe | Status |
| --- | --- | --- |
| S01-01 | TW9-01 | PASS |
| S01-02 | TW9-01 | PASS |
| S01-03 | TW9-01 | PASS |
| S01-B1 | TW9-01 | BLOCKED |
| S02-01 | TW9-02 | PASS |
| S02-02 | TW9-02 | PASS |
| S02-B1 | TW9-02 | BLOCKED |
| S03-01 | TW9-03 | PASS |
| S03-02 | TW9-03 | PASS |
| S03-B1 | TW9-03 | BLOCKED |
| S04-01 | TW9-04 | PASS |
| S04-02 | TW9-04 | PASS |
| S04-03 | TW9-04 | PASS |
| S05-01 | TW9-05 | PASS |
| S05-02 | TW9-05 | PASS |
| S05-03 | TW9-05 | PASS |
| S05-04 | TW9-05 | PASS |
| S05-05 | TW9-05 | PASS |
| S05-06 | TW9-05 | PASS |
| S06-01 | TW9-06 | PASS |
| S06-02 | TW9-06 | PASS |
| S06-03 | TW9-06 | PASS |
| S06-04 | TW9-06 | PASS |
| S06-05 | TW9-06 | PASS |
| S06-B1 | TW8 | BLOCKED |
| S07-01 | TW9-07 | PASS |
| S07-02 | TW9-07 | PASS |
| S07-03 | TW9-07 | PASS |
| S07-04 | TW9-07 | PASS |
| S07-05 | TW9-07 | PASS |
| S08-01 | TW9-08 | PASS |
| S08-02 | TW9-08 | PASS |
| S08-03 | TW9-08 | PASS |
| S08-04 | TW9-08 | PASS |
| S08-05 | TW9-08 | PASS |
| S08-06 | TW9-08 | PASS |
| S09-01 | TW9-09 | PASS |
| S09-02 | TW9-09 | PASS |
| S09-03 | TW9-09 | PASS |
| S10-01 | TW9-10 | PASS |
| S10-02 | TW9-10 | PASS |
| S10-03 | TW9-10 | PASS |
| S10-04 | TW9-10 | PASS |
| S11-01 | TW9-11 | PASS |
| S11-02 | TW9-11 | PASS |
| S11-03 | TW9-11 | PASS |
| S11-B1 | TW9-11 | BLOCKED |
| S12-01 | TW9-12 | PASS |
| S12-02 | TW9-12 | PASS |
| S12-B1 | TW9-12 | BLOCKED |

## 6. Produktbefunde

Keine. `evidence/befunde.json` ist leer.

Zwei erste FAIL-Läufe waren Fixture-Fehler dieses Audits, keine Produktdefekte:

- Reload prüfte `connectionRef` an einer Unterkunft. Das Schema behält die Referenz nur am Transfer.
- Die Unterkunftslücke wurde auf der Nachtfähre-Reise mit Same-Day-Ancona erwartet. Dort bleibt die Nachtzuordnung unbekannt.

## 7. Vorbereitungspakete und TW8

| Paket | Status |
| --- | --- |
| `#1348` Unterkunftspreise | PREPARED_DISABLED |
| `#1360` Eigene Autofahrt | PREPARED_DISABLED |
| `#1361` Endpunktzeitzonen | PREPARED_DISABLED |
| `#1362` Flugnummer je Segment | PREPARED_DISABLED |
| `#1364` Preiszeitpunkt/Herkunft | PREPARED_DISABLED |
| `#1365` Weitere Nutzerpreise | PREPARED_DISABLED |
| `#1370` Abschnittsunterlagen | PREPARED_DISABLED |
| TW8 Commercial Surfaces | **BLOCKED** |

Produkt-Shells übergeben die Vertragssymbole nicht. `istCommercialLiveBehauptungErlaubt()` bleibt `false`. `MOBILITY_MODES` bleibt `rail`, `bus`, `ferry`, `transfer`.

## 8. Schreibkorridor

Nur neue Dateien:

- `scripts/workspace-intelligence-audit-1/**`
- `docs/WORKSPACE_INTELLIGENCE_AUDIT_I1_2026-12-26.md`

Unverändert: `app/`, `components/`, `lib/`, bestehende Workspace-Produktlogik, `docs/ACTIVE_WORK_STATUS.md`, zentrale Arbeitsplan-/Statusdateien, CI-Workflows, Dependencies, PR #1387, PR #1390.

## 9. Lokale Checks auf diesem Branch

| Prüfung | Ergebnis |
| --- | --- |
| Intelligence-Audit | 44 PASS, 0 FAIL, 6 BLOCKED; wiederholbar; 0 Netzaufrufe |
| `SHA256SUMS` | OK |
| `typecheck` | PASS |
| `lint` | 0 Fehler, bestehende Warnungen unverändert |
| `check:dead` / `exports` / `deps` / `api-schutz` / `schema-bezug` / `operating-mode` | PASS |
| Production-Build | PASS |
| BG1 Offline | 7/7 PASS |
| `test:core` lokal | 11905 PASS, 58 FAIL, 20 cancelled, 10 SKIP. Die FAIL-Fälle sind native PostgreSQL-Nachweise ohne lokale Engine, GitHub-Read-Umgebung und ein Browser-Timeout in `workspace-browser.test.ts`. Dieser Slice ändert keine dieser Dateien. Massgebend ist die Pflicht-CI auf dem Exact-Head. |

## 10. STOP

Draft only. Kein Ready. Kein Merge. Kein Deploy. Keine TW9-Gesamtfreigabe. Nächster Schritt: unabhängige Exact-Head-Abnahme durch den Technical Lead.
