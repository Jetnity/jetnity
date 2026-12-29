# RP-02-P3 – Kontextbezogene Schnell-Einträge im Reiseplan

Stand: 29. Dezember 2026  
Auftrag: «Jetnity Arbeitsplan Update 15», RP-02-P3 und RP-02-P3-R1  
Zustand: `UI_INTEGRATION_CANDIDATE`  
Branch: `feat/rp-02-p3-schnelleintraege-20261229`  
Ausgangs-Head R1: `64947fcd2a8382a6655acdd8d62c0660e3c017a6`  
Basis: `main` `a654eccc7c0de0d5d498e8be42dba3d7546909a3`  
Kosten: CHF 0  
Ready/Merge/Deploy: nein  
Main-Sync: nicht jetzt. Erst nach Merge und Schlussabnahme von #1422 und separater Freigabe.

`docs/ACTIVE_WORK_STATUS.md` bleibt bytegleich, Blob `90bb112f8006faf5285d51b9fcfeb2183556beb8`. Dieser Bericht ist der Live-Handoff dieses Slices.

## Ziel

Die Plus-Aktion eines Reisetages öffnet zuerst die Wahl des Eintragstyps. Danach öffnet sich der bestehende Editor mit diesem Typ und dem zugeordneten Tag. Erst ausdrückliches Speichern schreibt.

Erreichbar: Aktivität, Unterkunft, Flug, Verbindung, Mietwagen, Notiz.

Die Schnellwahl bleibt. Sie ist ein nichtmodaler Inline-Bereich, kein Dialog.

## R1

### RP-P3-R1.1

Die sechs Plus-Klick-Prüfungen wählen nach «Eintrag hinzufügen» zuerst «Aktivität» in der Schnellwahl. Danach bleiben alle bisherigen fachlichen Prüfungen unverändert.

- `lib/trips/ux-u1b-route-detail-1/browser.test.ts`
- `lib/trips/ux-u1c-route-design-alignment-1/workspace-browser.test.ts`
- `lib/ui/white-mint-home-workspace-1/browser.test.ts`
- `lib/ui/workspace-premium-b/browser.test.ts`

Keine Testlöschung, keine Timeouterhöhung, kein Skip, keine abgeschwächte Assertion.

### RP-P3-R1.2

- `EintragSchnellwahl` ist `role="region"` ohne `aria-modal`
- Plus-Knöpfe setzen `aria-expanded` und `aria-controls="rp02-p3-schnellwahl"`
- Die Schnellwahl steht unmittelbar nach dem Plus, auch am belegten Tag
- Erstfokus scrollt den gewählten Typ in den Viewport
- Escape und Abbrechen geben den Fokus an den tatsächlich verwendeten Plus-Knopf zurück
- Tages-, Ansichts- und Reisewechsel schliessen eine offene Schnellwahl
- `Route.tsx` übergibt den Plus-Auslöser und zeigt dieselbe Schnellwahl. Die Routenlogik bleibt unverändert.

Explizite Unterkunfts- und Verbindungsaktionen bleiben direkte Wege in den Editor.

### RP-P3-R1.3

Der Harness lädt `styles/white-mint.css`. Die Matrix prüft wirksame Hintergrund-, Karten- und Textfarben in Hell und Dunkel, nicht nur das Theme-Attribut. Viewport-Screenshots entstehen unmittelbar nach dem Plus-Klick.

## Schreibkorridor R1

Bisheriger Korridor plus:

- `components/trips/reiseplan/Route.tsx`
- `lib/trips/ux-u1b-route-detail-1/browser.test.ts`
- `lib/trips/ux-u1c-route-design-alignment-1/workspace-browser.test.ts`
- `lib/ui/white-mint-home-workspace-1/browser.test.ts`
- `lib/ui/workspace-premium-b/browser.test.ts`

`lib/trips/flug-inline-p1.browser.test.ts` bleibt unverändert.

## Prüfregeln

```bash
node --import ./scripts/server-only-test-register.mjs --import tsx --test lib/trips/rp02-p3/vertrag.test.ts lib/trips/rp02-p3/browser.test.ts
RP02_P3_WEBKIT=1 RP02_P3_EVIDENCE_DIR=/opt/cursor/artifacts/rp02-p3-r1-viewport node --import ./scripts/server-only-test-register.mjs --import tsx --test lib/trips/rp02-p3/browser.test.ts
```

Playwright-WebKit ist kein natives Safari. Pflicht-CI bleibt Chromium; WebKit läuft mit `RP02_P3_WEBKIT=1`.

## Historischer CI-Lauf

Exact-Head #5498 auf `64947fcd` bleibt rot und wird nicht erneut gestartet. Der Flugtest `lib/trips/flug-inline-p1.browser.test.ts` ist bytegleich zu `main`. Die Behebung gehört zu #1422. P310 mit 14/14 gilt erst nach RP-02-P3-SYNC-1.

## Nicht-Ziele

- keine DB-, Auth-, RLS-, Provider- oder Persistenzänderung
- kein neuer Editor
- keine Änderung der Verbindungsaktionen
- kein Main-Sync in R1
- kein Ready, kein Merge, kein Deploy
- kein Rerun von #5498

## Nächster Schritt

STOP zur unabhängigen Exact-Head-Abnahme von RP-02-P3-R1. Der PR bleibt Draft.
