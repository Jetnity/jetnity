# RP-02-P3 – Kontextbezogene Schnell-Einträge im Reiseplan

Stand: 29. Dezember 2026  
Auftrag: «Jetnity Arbeitsplan Update 15», RP-02-P3  
Zustand: `UI_INTEGRATION_CANDIDATE`  
Branch: `feat/rp-02-p3-schnelleintraege-20261229`  
Basis: `main` `a654eccc7c0de0d5d498e8be42dba3d7546909a3`  
Basis-CI laut Auftrag: #5495, 12/12 SUCCESS  
Kosten: CHF 0  
Ready/Merge/Deploy: nein

`docs/ACTIVE_WORK_STATUS.md` bleibt bytegleich, Blob `90bb112f8006faf5285d51b9fcfeb2183556beb8`. Dieser Bericht ist der Live-Handoff dieses Slices.

Live vor dem Commit erneut geprüft: `main` steht weiter auf `a654eccc7c0de0d5d498e8be42dba3d7546909a3`. PR #1422 ist offen und Draft, Head `b5767d1215179fcbe325033fb395a99f2462c083`. Ein Main-Sync ist deshalb nicht fällig.

## Ziel

Die generische Plus-Aktion eines Reisetages öffnet zuerst die Wahl des Eintragstyps. Danach öffnet sich der bestehende Editor mit diesem Typ und dem zugeordneten Tag.

Erreichbar:

- Aktivität
- Unterkunft
- Flug
- Verbindung
- Mietwagen
- Notiz

Kein neues Datenmodell, kein neuer Provider, keine Persistenzänderung. Die Wahl speichert nichts.

## Architektur

```
Plus am Reisetag / Überblick / Route
  → EintragSchnellwahl          sechs bestehende TripItemKind-Werte
  → PlanpunktEditor             bestehender Editor, initialKind + tagId
  → onPunktAnlegen              unveränderter Speichervertrag
```

Wiederverwendet, nicht kopiert:

- `PlanpunktEditor` mit `initialKind` und `tagId`
- `EintragVorgabe` und `onPunktAnlegen`
- bestehende Verbindungswege über `streckeVorgabe` und `onUnterkunft`

`components/trips/reiseplan/Aufenthalt.tsx` bleibt unverändert. Die Verbindungs- und Unterkunftsknöpfe dort rufen weiter `onStrecke` bzw. `onUnterkunft` auf und öffnen nicht die Schnellwahl.

Unter 640 px zeigt die Schnellwahl zwei Spalten, darüber drei. So bleiben die sechs Beschriftungen bei 375 px und 390 px ungebrochen.

## Nutzerwirkung

- Plus öffnet «Was möchtest du eintragen?»
- Die Wahl öffnet den Editor, schreibt aber noch nichts
- Abbrechen der Wahl oder des Editors lässt den Graphen unverändert
- Escape und Abbrechen geben den Fokus an «Eintrag hinzufügen» zurück
- Kundennahe Texte verwenden Schweizer Schreibweise und niemals die Bezeichnung «KI»

## Schreibkorridor

- `components/trips/TripWorkspacePlan.tsx`
- `components/trips/reiseplan/Tagesansicht.tsx`
- `components/trips/reiseplan/Aufenthalt.tsx` (unverändert, im Korridor belassen)
- `components/trips/reiseplan/EintragSchnellwahl.tsx`
- `lib/trips/rp02-p3/**`
- `docs/WORKSPACE_RP02_P3_2026-12-29.md`

Die 18 Dateien von FLUG-INLINE-P2 (#1422) sind nicht berührt.

## Prüfregeln

```bash
node --import ./scripts/server-only-test-register.mjs --import tsx --test lib/trips/rp02-p3/vertrag.test.ts lib/trips/rp02-p3/browser.test.ts
node --import ./scripts/server-only-test-register.mjs --import tsx --test lib/trips/rp02-tagesnavigation-1/modell.test.ts lib/trips/rp02-p2/vertrag.test.ts lib/trips/rp02-p2/browser.test.ts
RP02_P3_WEBKIT=1 node --import ./scripts/server-only-test-register.mjs --import tsx --test lib/trips/rp02-p3/browser.test.ts
```

Playwright-WebKit ist kein natives Safari.

## Lokale Verifikation vor dem Commit

| Nachweis | Ergebnis |
| --- | --- |
| Typecheck | PASS |
| Lint (`eslint . --quiet`) | PASS, 0 errors |
| Production-Build | PASS mit `NODE_OPTIONS=--max-old-space-size=6144`. Ohne erhöhten Heap brach der TypeScript-Schritt lokal mit Heap-OOM ab. CI-Build bleibt der Exact-Head-Nachweis. |
| `check:dead` / `check:exports` / `check:deps` | PASS |
| P3-Vertrag | PASS |
| P3 Chromium P301–P308 inkl. Matrix 1280/768/390/375 hell und dunkel | PASS |
| P3 WebKit-Matrix mit `RP02_P3_WEBKIT=1` | PASS |
| P1-Modell inkl. Verbraucher-Isolation | PASS |
| P2-Vertrag und P2-Chromium | PASS |
| `docs/ACTIVE_WORK_STATUS.md` Blob | `90bb112f8006faf5285d51b9fcfeb2183556beb8` |

## Bestehende Plus-Tests ausserhalb des Korridors

`npm run test:core` nimmt `lib/**/*.test.ts`. Mehrere bestehende Browserprüfungen klicken «Eintrag hinzufügen» und erwarten sofort `form[aria-label="Neuer Eintrag"]` bzw. das Feld «Titel». Diese Dateien liegen ausserhalb des Schreibkorridors und bleiben unverändert.

Lokal rot, weil nach dem Plus zuerst die Schnellwahl erscheint:

- `lib/trips/ux-u1b-route-detail-1/browser.test.ts` – `locator.fill: Timeout 30000ms exceeded`, wartend auf `getByLabel('Titel')`
- `lib/trips/ux-u1c-route-design-alignment-1/workspace-browser.test.ts` – Datei-Timeout nach Klick auf «Eintrag hinzufügen»
- `lib/ui/white-mint-home-workspace-1/browser.test.ts` – Datei-Timeout nach Klick auf «Eintrag hinzufügen»
- `lib/ui/workspace-premium-b/browser.test.ts` – Datei-Timeout nach Klick auf «Eintrag hinzufügen»

`lib/trips/n12-chronology-1/browser.test.ts` bleibt grün; dort wird «Eintrag hinzufügen» nur fokussiert.

P310 verlangt 14/14 grüne Exact-Head-Prüfungen. Solange der Korridor diese vier Testdateien nicht enthält, kann `Repository verification` rot werden. Die Anpassung braucht eine eigene TL-Freigabe. Der Agent ändert den Korridor nicht eigenmächtig und startet bei roter CI keinen Rerun.

## Nicht-Ziele

- keine DB-, Auth-, RLS-, Provider- oder Persistenzänderung
- kein neuer Editor
- keine Änderung der Verbindungsaktionen
- kein Ready, kein Merge, kein Deploy

## Nächster Schritt

STOP zur unabhängigen Exact-Head-Abnahme durch «Jetnity Arbeitsplan Update 15». Der PR bleibt Draft.
