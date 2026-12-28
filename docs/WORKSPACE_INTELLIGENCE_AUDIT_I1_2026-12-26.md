# TW9-I1 Workspace-Intelligence-Audit

Stand: 28.12.2026  
Auftrag: verbindlicher TL-Auftrag A aus «Jetnity Arbeitsplan Update 14» – TW9-I1 Workspace-Intelligence-Audit  
Nacharbeit: CHANGES REQUIRED I1-R1 auf PR #1392  
Synchronisation: TW9-I1-SYNC-1 auf PR #1392  
Art: Offline-Prüfung der bestehenden intelligenten Reiseplanung. Keine Produktkorrektur. Kein Ready, kein Merge, kein Deploy.  
Ursprüngliche Ausgangsbasis: `main` `c9016ecb13e7fce73e254a50da6b67cff2f63bb1`  
Aktuelle Zielbasis: `main` `02f5b569d7862dc5b6cdfce925b30e2be36a220e`  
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

Der Runner unterscheidet drei Gesamtergebnisse:

1. **PASS** – kein fachliches `FAIL`; die vorgesehenen sechs `BLOCKED`-Fälle ausserhalb des Offline-Scopes bzw. TW8 bleiben zulässig.
2. **FAIL** – Prüfungen liefen, aber mindestens ein fachlicher Befund ist `FAIL`. Das gilt nicht als erfolgreicher Intelligence-Gesamtnachweis. Exit-Code 1.
3. **BLOCKED** – Prüfungen konnten wegen fehlender Voraussetzungen nicht vollständig bewertet werden. Exit-Code 2.

## 3. Ergebnisübersicht

Zahlen stammen aus dem erneuten Offline-Lauf nach TW9-I1-SYNC-1 auf der Zielbasis `main` `02f5b569d7862dc5b6cdfce925b30e2be36a220e`.

| Aussage | Status |
| --- | --- |
| Gesamtlauf | **PASS** |
| Intelligence-Szenarien | 45 PASS, 0 FAIL |
| Ausserhalb / TW8 | 6 BLOCKED |
| Produktbefunde mit Korrekturauftrag | keine |
| TW9-Gesamtfreigabe | nicht erteilt |
| TW8 | **BLOCKED** |
| Sieben Vorbereitungspakete | **PREPARED_DISABLED** |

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

## 4. I1-R1 Korrekturen

### I1-R1.1 Zeitliche Machbarkeit

- **S07-02:** Zwei Transfers mit gemeinsamem Flughafen `airport:ZRH` und überlappenden Zeiten. `tripZeitpruefung` liefert `evaluatedPairs: 1` und `possible_conflict`. `tripAuditV1` meldet denselben Zeitbefund mit denselben Original-IDs.
- **S07-06:** Der bisherige Fall ohne Uhrkontext bleibt getrennt. `missing_clock_context`, `evaluatedPairs: 0`, alle Paare `not_evaluable`.

### I1-R1.2 Aussagekraft

- **S02-02:** Leerer Speicher ist `fehlend`, ungültiger Speicher ist `ungueltig`. Beide haben `aktiv=null`, sind aber unterscheidbar.
- **S03-01:** Die Routenprojektion enthält genau die vier Bereiche und dieselben Finding-IDs wie der Audit; `fehlendeBereiche` ist leer.
- **S04-01:** Nächste Aktionen liefern nichtleere Zielreferenzen auf Etappe und Tag.
- **S04-02:** Das Original liegt nach der Verschiebung auf `day-6` und nicht mehr am Ursprungstag; der Eingabegraph bleibt unverändert.
- **S11-02:** Veraltete Revision ergibt Konflikt, `writes: 0`, der fremde Stand bleibt unverändert.

### I1-R1.3 Gesamtlaufstatus

`run.ts` schreibt `gesamtlauf` und setzt den Exit-Code aus PASS / FAIL / BLOCKED. Fachliche `FAIL`-Ergebnisse gehen nicht mehr als Erfolg durch.

## 4a. TW9-I1-SYNC-1

Vorbedingung: PR #1390 (Stripe Slice 3) ist auf `main` gemergt. Post-Merge-Main-CI [#5464](https://github.com/Jetnity/jetnity/actions/runs/52242671465) auf `02f5b569d7862dc5b6cdfce925b30e2be36a220e` war 12/12 SUCCESS.

Ausgangs-Head vor der Synchronisation: `83758affd921c25f7d230b89fbefeb4dc14eff72`.  
Regulärer Merge von `origin/main` `02f5b569d7862dc5b6cdfce925b30e2be36a220e` in den bestehenden Branch. Kein Rebase. Kein Force-Push. Keine Merge-Konflikte.

Die 17 kanonischen Quellenhashes in `pins.json` sind gegenüber dem I1-R1-Lauf unverändert. Der Offline-Lauf auf dem Merge-Stand liefert erneut 45 Intelligence-PASS, 0 FAIL und dieselben sechs BLOCKED-Fälle:

- S01-B1 Browser-/Geräte-Create-Sicht
- S02-B1 Safari-Speicherbeleg
- S03-B1 Gehostete Workspace-Navigation
- S06-B1 TW8 Commercial Surfaces
- S11-B1 Physisches Gerät Rücknahme
- S12-B1 Angemeldeter Konto-Schreibweg bis DB-Readback

TW8 bleibt **BLOCKED**. Die sieben Vorbereitungspakete bleiben **PREPARED_DISABLED**. Keine Produktbefunde.

## 5. Fachlicher Prüfumfang

Reiseplan, Audit und Routenlogik bleiben eine Projektion derselben Quelle. Kostenwahrheit, unbekannte Preise, getrennte Währungen, What-if-Isolation und das Verbot erfundener Einreiseaussagen bleiben unverändert akzeptiert.

Same-Day-Etappe Ancona lässt die Nachtzuordnung fail-closed unbekannt. Das ist die dokumentierte Regel in `lib/trips/naechte-abdeckung.ts`, kein neu festgestellter Runtime-Defekt.

## 6. Szenarien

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
| S07-06 | TW9-07 | PASS |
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

## 7. Produktbefunde

Keine. `evidence/befunde.json` ist leer.

## 8. Vorbereitungspakete und TW8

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

## 9. Schreibkorridor

Nur:

- `scripts/workspace-intelligence-audit-1/**`
- `docs/WORKSPACE_INTELLIGENCE_AUDIT_I1_2026-12-26.md`

## 10. STOP

Draft only. Kein Ready. Kein Merge. Kein Deploy. Keine TW9-Gesamtfreigabe. Nächster Schritt: unabhängige SHA-gebundene Exact-Head-Nachabnahme durch den Technical Lead nach TW9-I1-SYNC-1.
