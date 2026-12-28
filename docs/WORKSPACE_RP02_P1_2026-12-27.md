# RP-02-P1 – Lesendes Tagesvorschau-Modell

Stand: 27. Dezember 2026  
Auftrag: «Jetnity Arbeitsplan Update 14»  
Sync: RP-02-P1-SYNC-2  
Zustand: `PREPARED_DISABLED`  
Branch: `feat/workspace-rp02-p1-20261227`  
Ursprungsbasis: `5b212d7024a0ef0bb5f33de6af9d23daa61d62ca`  
SYNC-1-Basis: `5fac559aa4b5518e31669dc6235618b06bfac33a`  
Zielbasis: `5bfda5ac98d17b87f1190ec4ebab86099496fc16`  
Kosten: CHF 0  
Ready/Merge/Deploy: nein

`docs/ACTIVE_WORK_STATUS.md` bleibt unverändert, weil der Schreibkorridor nur neue Dateien in den drei erlaubten Pfaden zulässt. Dieser Bericht ist der Live-Handoff dieses Slices.

## Ziel

Ein isoliertes, rein lesendes Tagesvorschau-Modell für den späteren Reiseplan. Es darf in diesem Slice von keinem produktiven Verbraucher importiert werden.

## Architektur

```
Trip (kanonischer Reisegraph)
  → chronologischeLaeufe()
  → planTageFolgen()          nur Tages-ID und Tagesnummer
  → Lookup in reise.days      kanonische TripDay-Objekte
  → etappenAgenda()           bestehende Vorschau, max. 3 Einträge
  → Tagesvorschau             restAnzahl = anzahl − sichtbare Vorschau
```

Wiederverwendet, nicht kopiert:

- `chronologischeLaeufe` aus `lib/trips/n12-chronology-1/laeufe.ts`
- `planTageFolgen` aus `lib/trips/trip-plan-premium-experience-4.ts`
- `etappenAgenda` aus `lib/trips/etappen-tagesagenda.ts`
- Typen `Trip`, `TripDay`, `TripItem` aus `types/trips.ts`

`planTageFolgen()` liefert keine Einträge. Das Modell greift deshalb über die zurückgegebenen IDs auf dieselben `TripDay`-Instanzen in `reise.days` zu. Es gibt keine zweite Tagesliste mit eigenem Zustand.

Die Agenda wird nur für Vorschau, Anzahl und `restAnzahl` gelesen. Ihre eigene Datumssortierung bestimmt die Tagesfolge nicht. Die Folge bleibt die Chronologie.

## Vertrag

`tagesvorschauLesen(reise)` liefert:

- `zustand: 'PREPARED_DISABLED'`
- bei gültiger Chronologie je Tag: `id`, `dayIndex`, `dayDate`, `kanonisch`, `leer`, `anzahl`, `vorschau`, `restAnzahl`, `hinweise`
- bei ungültiger Chronologie: `chronologieGueltig: false`, `grund: 'tageskennung' | 'tagesindex'`, `tage: []`

Regeln:

1. Leere Tage bleiben in der Folge.
2. Einträge bleiben auf dem Tag, an dem sie gespeichert sind. Eine mehrtägige Unterkunft und ein tagübergreifender Transport werden nicht auf Folgetage kopiert.
3. `hinweise` der Chronologie dürfen denselben Punkt auf dem Ankunftstag nennen. Das ist kein zweiter Eintrag.
4. Ungültige Chronologie erzeugt keine Ersatzreihenfolge.
5. Buchungen, Preise, Zeiten und manuelle Eingaben werden nicht geschrieben.
6. `ohneTag`-Punkte erscheinen in keiner Tagesvorschau.

## Fixtures

`lib/trips/rp02-tagesnavigation-1/fixture.ts` enthält vollständig typisierte synthetische Reisen:

- Mehrtages-Rundreise Zürich–Malpensa–Milano–Firenze–Zürich
- leere Tage
- mehrtägige Unterkunft
- tagübergreifender Nachtzug
- bestätigte Buchungen mit Preis und Zeit
- fünf Einträge an einem Tag
- ungültige Tageskennung
- ungültiger Tagesindex

## Nicht-Verwendung

Kein produktiver Pfad unter `app/`, `components/`, `hooks/`, `lib/` ausserhalb dieses Moduls, `types/`, `config/` oder `utils/` importiert `lib/trips/rp02-tagesnavigation-1`. Nachweis:

- `lib/trips/rp02-tagesnavigation-1/modell.test.ts`
- `node scripts/workspace-rp02-p1/pruefen.mjs`

`TripWorkspacePlan.tsx`, `Tagesleiste.tsx` und `etappen.css` bleiben unverändert.

## RP-02-P1-SYNC-1

Regulärer Merge von `main` `5fac559aa4b5518e31669dc6235618b06bfac33a` in denselben Draft-PR. Kein Rebase, kein Force-Push. Ausgangs-Head `52880931048274c45a610db716a60a3e42d7952e`.

Die vier TypeScript-Dateien unter `lib/trips/rp02-tagesnavigation-1/` bleiben byte-identisch:

| Datei | Blob |
| --- | --- |
| `fixture.ts` | `b6238d1fc9fe5641792dcd10c543d5b71604e0aa` |
| `modell.test.ts` | `f89f11ccb6fdd48977ee069324dc2aa5746732c3` |
| `modell.ts` | `b1b418c1325850b7ee033bd84450ada8f13c892c` |
| `zustand.ts` | `68db8adc98cef34d200ef65ab0fee7f78d27c079` |

Wiederverwendete Verträge sind auf der neuen Basis unverändert: `chronologischeLaeufe`, `planTageFolgen`, `etappenAgenda` und `types/trips.ts`. `TripWorkspacePlan.tsx` liest weiter `chronologischeLaeufe(reise)` und `planTageFolgen(chronologie.laeufe)`. Es gibt keine fachliche Abweichung für das isolierte Lesemodell.

Vorgelagerte Main-Änderung an geschützten Dateien, ausschliesslich aus RP-01 / WORKSPACE-A-D (`8b64bddfd`, Merge `#1407`):

| Datei | Alter Blob | Neuer Blob | Grund |
| --- | --- | --- | --- |
| `components/trips/TripWorkspacePlan.tsx` | `3adcab45eed3c6ffba406c20bfb077232289c647` | `86eec155716d64c3b94d38ba6b19e721f2a8e6b8` | RP-01 blendet den Bestand «In deiner Reise» über dem Planinhalt ein. Chronologie und Tagesfolge bleiben. |
| `components/trips/reiseplan/PlanRahmen.tsx` | `1b1dced38de7bfa21caea6507dc09cce24397e3a` | `6b6903f8436bfb51d58e8c28fbd8403c9a5c941b` | RP-01 setzt `data-plan-rahmen` am Planpanel. |
| `components/trips/reiseplan/etappen.css` | `929fedb267e363a0083038410c82caa16f323d34` | `d6b65dbfb59360402012205a5f0c9d8a787bfe05` | RP-01 gibt dem Planpanel Rahmen, Radius und Kartenhintergrund; Marken-Schatten folgen `--card`. |

Die übrigen 14 geschützten Dateien behalten denselben Blob.

## RP-02-P1-SYNC-2

Regulärer Merge von `main` `5bfda5ac98d17b87f1190ec4ebab86099496fc16` in denselben Draft-PR. Kein Rebase, kein Squash, kein Force-Push. Ausgangs-Head `c319983a7499c644767bd137b389415686a104e2`. Vorgelagert auf `main`: `#1408` RP-02-D0, `#1413` Stay22-Audit, `#1409` MERKLISTE-M0. Post-Merge-Main-CI `#5442` / `52144172607` Attempt `#2` war 12/12 SUCCESS.

Die vier TypeScript-Dateien bleiben byte-identisch zu den SYNC-1-Blobs. Die 17 geschützten Hashes sind gegenüber `5fac559aa4b5518e31669dc6235618b06bfac33a` unverändert. Hash-Deltas: keine. Die kanonischen Verträge `chronologischeLaeufe`, `planTageFolgen`, `etappenAgenda` und `types/trips.ts` (`15b8506a5c005bb7a5afcc466bc26881e3083d6d`) bleiben unverändert. Keine fachliche Abweichung.

Die historische SYNC-1-Evidence bleibt in diesem Dokument erhalten.

## Geschützte Hashes

Algorithmus: `git hash-object` auf der Zielbasis `5bfda5ac98d17b87f1190ec4ebab86099496fc16`. Dieselben Werte prüft `scripts/workspace-rp02-p1/geschuetzte-hashes.json`. Die Blob-Werte sind identisch mit der SYNC-1-Basis.

| Datei | Blob |
| --- | --- |
| `components/trips/TripWorkspacePlan.tsx` | `86eec155716d64c3b94d38ba6b19e721f2a8e6b8` |
| `components/trips/reiseplan/Aufenthalt.tsx` | `57429e436ed296f8732af5e92a137d53131754b7` |
| `components/trips/reiseplan/Etappenkarte.tsx` | `cce01d1ff9a97eb4c9b267be673b602ab56e528b` |
| `components/trips/reiseplan/EtappenTage.tsx` | `2cee9512eb669111ee7826522424baabdc3295bd` |
| `components/trips/reiseplan/PlanEintrag.tsx` | `7bdf1454a4a15b3025f3554415851e66791197e8` |
| `components/trips/reiseplan/PlanRahmen.tsx` | `6b6903f8436bfb51d58e8c28fbd8403c9a5c941b` |
| `components/trips/reiseplan/Route.tsx` | `1bdd2a8ce1b71094be2779e48b5f2810ff395e08` |
| `components/trips/reiseplan/StoppForm.tsx` | `27086b849a52728f1bc74c1dffa8cb24b2913ac2` |
| `components/trips/reiseplan/StoppVorschau.tsx` | `47e12c29da20baeee313e9f077cf6e10a352a280` |
| `components/trips/reiseplan/Strecke.tsx` | `135d2950cbdfbba297025168704822b8ea885545` |
| `components/trips/reiseplan/Tagesansicht.tsx` | `c081ae6483d3bc7a4a4e3ae6cf60c2f5f62288bf` |
| `components/trips/reiseplan/Tagesleiste.tsx` | `1b407aa75d193b55540d4a28d87b7e2c310583e4` |
| `components/trips/reiseplan/etappen.css` | `d6b65dbfb59360402012205a5f0c9d8a787bfe05` |
| `components/trips/reiseplan/knoepfe.ts` | `ff7250ac5081113fb3a4979ba8c8de214520725f` |
| `lib/trips/etappen-tagesagenda.ts` | `bc0de4050cea0fcb54de1995f0f8afdbbee1e834` |
| `lib/trips/n12-chronology-1/laeufe.ts` | `789c61cfff345c7c351c50248b64032ce2414dbd` |
| `lib/trips/trip-plan-premium-experience-4.ts` | `612b69c55392869ec6db13f7c2bb1ed782cc11db` |

## Lokale Verifikation vor dem ersten Commit

| Prüfung | Ergebnis |
| --- | --- |
| `modell.test.ts` | 8/8 PASS, auch innerhalb von `test:core` |
| `typecheck` | PASS (`NODE_OPTIONS=--max-old-space-size=6144`; erster Lauf ohne erhöhtes Heap-Limit endete mit OOM) |
| `lint` | 0 Fehler, bestehende Warnungen unverändert |
| `check:dead` / Unerreichbarer Code | PASS, 0 verwaiste Dateien, keine Ausnahme ergänzt |
| `check:exports` / Exporte ohne Aufrufer | PASS, 0 unbegründete Exporte, keine Ausnahme ergänzt |
| `check:deps` | PASS |
| `scripts/workspace-rp02-p1/pruefen.mjs` | PASS, 0 produktive Verbraucher, 0 geänderte Bestandsdateien |
| `test:core` lokal | 12000 PASS, 32 FAIL, 20 cancelled, 10 skipped. Die RP-02-P1-Tests sind grün. |

Lokale `test:core`-Abweichungen, die auf derselben Basis `5b212d70` ohne diesen Slice ebenfalls auftreten:

- native PostgreSQL-Nachweise, weil lokal keine PostgreSQL-16/17-Binaries vorhanden sind
- `cancelled canonical trip read cannot initiate a legacy fallback query` in `lib/readiness/official-truth-ch-de-application-pilot-1/cancellation.test.ts`
- `guest discard and account deletion stay reachable in both headers` in `lib/trips/ux-u1c-route-design-alignment-1/workspace-browser.test.ts`

Diese lokalen Abweichungen gehören nicht zu RP-02-P1. Der massgebende Gesamtlauf bleibt die GitHub-CI auf dem Exact-Head.

## Revalidierung nach RP-02-P1-SYNC-1

| Prüfung | Ergebnis |
| --- | --- |
| `modell.test.ts` | 8/8 PASS |
| 17 geschützte Hashes gegen `5fac559aa4b5518e31669dc6235618b06bfac33a` | 17/17 PASS |
| produktive Verbraucher | 0 |
| Slice-Dateien gegenüber `main` | genau 7, 0 Bestandsdateien geändert |
| TypeScript unter `lib/trips/rp02-tagesnavigation-1/` | byte-identisch |
| `scripts/workspace-rp02-p1/pruefen.mjs` | PASS, `PREPARED_DISABLED` |

## Revalidierung nach RP-02-P1-SYNC-2

| Prüfung | Ergebnis |
| --- | --- |
| `modell.test.ts` | 8/8 PASS |
| 17 geschützte Hashes gegen `5bfda5ac98d17b87f1190ec4ebab86099496fc16` | 17/17 PASS, keine Hash-Deltas |
| kanonische Verträge | unverändert |
| produktive Verbraucher | 0 |
| Slice-Dateien gegenüber `main` | genau 7, 0 Bestandsdateien geändert |
| TypeScript unter `lib/trips/rp02-tagesnavigation-1/` | byte-identisch |
| `scripts/workspace-rp02-p1/pruefen.mjs` | PASS, `PREPARED_DISABLED` |

`docs/ACTIVE_WORK_STATUS.md`, `package.json`, CI-Workflow und bestehende ProduktDateien wurden nicht geändert.

## Nicht-Ziele

- keine UI-Aktivierung
- keine Änderung bestehender Reiseplan-Komponenten
- keine neuen Koordinaten, keine Geocodierung, keine Provider
- keine DB-, Auth- oder RLS-Änderung
- kein Ready, kein Merge, kein Deploy

## Nächster Schritt

STOP zur unabhängigen Exact-Head-Nachabnahme von RP-02-P1-SYNC-2 durch «Jetnity Arbeitsplan Update 14».
