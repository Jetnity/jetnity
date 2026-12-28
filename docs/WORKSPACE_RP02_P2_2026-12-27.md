# RP-02-P2 – Tages-Schnellnavigation mit Stopp-Vorschau

Stand: 28. Dezember 2026  
Auftrag: «Jetnity Arbeitsplan Update 14», Auftrag A, Nacharbeit `RP-02-P2-R2`  
Zustand: `UI_INTEGRATION_CANDIDATE`  
Branch: `feat/workspace-rp02-p2-20261228`  
Basis: `main` `960802ba005a1e7b957bbd01e6f50e7bd6970540` (Merge von PR #1414)  
Post-Merge Main-CI laut Auftrag: #5449 / Run `52190255420`, 12/12 SUCCESS  
Kosten: CHF 0  
Ready/Merge/Deploy: nein

`docs/ACTIVE_WORK_STATUS.md` bleibt unverändert, weil der Schreibkorridor diese Datei nicht enthält. Dieser Bericht ist der Live-Handoff dieses Slices.

## Ziel

Die vorbereitete Tagesvorschau aus RP-02-P1 (#1411) in die vorhandene Tagesnavigation integrieren. Es entsteht keine zweite Reiseplan-Wahrheit. Der kanonische Tag bleibt die Auswahl in `TripWorkspace`.

## Architektur

```
Trip (kanonischer Reisegraph)
  → tagesvorschauLesen()          P1-Modell, Chronologie + etappenAgenda
  → Tagesleiste                   bestehende Leiste, jetzt mit Vorschau
  → onTagWechseln(tagId)          bestehender kanonischer Tageswechsel
```

Wiederverwendet, nicht kopiert:

- `tagesvorschauLesen` / `lib/trips/rp02-tagesnavigation-1/`
- `Tagesleiste.tsx` als einzige Tagesleiste
- `planTageFolgen` / `chronologischeLaeufe` über das P1-Modell
- RP-01 `InDeinerReise` bleibt ein eigener Bestandsblock

Auf der Route zeigt dieselbe Leiste alle Reisetage. Im Aufenthalt bleiben die Tage des jeweiligen Laufs plus «Überblick». Ungültige Chronologie behält den bisherigen Fallback ohne erfundene Vorschau.

## Nutzerwirkung

- Tages-Schnellnavigation über die gesamte Reise
- Im Aufenthalt weiterhin nur die Tage dieses Aufenthalts
- Vorschau vorhandener Stopps aus gespeicherten `TripDay.items`
- Ehrliche Restanzahl (`und N weitere Einträge`)
- Leere Tage bleiben sichtbar und heissen «Noch frei»
- Tippen oder Aktivieren öffnet denselben kanonischen Reisetag wie bisher
- Keine Schreiboperation durch die Tagesnavigation
- Buchungen, Preise und Zeiten bleiben unverändert

Kundennahe Texte verwenden Schweizer `ss` und niemals die Bezeichnung «KI». Der helle Seitengrund bleibt `#F2F7F4`.

## P1-Isolation

Die dauerhafte Prüfung in `lib/trips/rp02-tagesnavigation-1/modell.test.ts` erlaubt jetzt genau die UI-Verbraucher `TripWorkspacePlan.tsx` und `Tagesleiste.tsx`. Der Zustand heisst `UI_INTEGRATION_CANDIDATE` und ist keine Production-Freigabe.

Die historischen P1-Nachweise bleiben erhalten:

- `docs/WORKSPACE_RP02_P1_2026-12-27.md`
- `scripts/workspace-rp02-p1/pruefen.mjs`
- `scripts/workspace-rp02-p1/geschuetzte-hashes.json`

`scripts/workspace-rp02-p1/pruefen.mjs` ist eine historische Exact-Head-Prüfung von P1. Sie darf auf dem P2-Stand nicht mehr grün sein, weil P1 damals 0 Verbraucher und `PREPARED_DISABLED` verlangte. Diese Datei liegt ausserhalb des P2-Schreibkorridors und wurde nicht geändert.

## Prüfregeln

Dauerhaft:

```bash
node scripts/workspace-rp02-p2/pruefen.mjs
node --import ./scripts/server-only-test-register.mjs --import tsx --test lib/trips/rp02-tagesnavigation-1/modell.test.ts lib/trips/rp02-p2/vertrag.test.ts lib/trips/rp02-p2/browser.test.ts
```

Historisch, nur für diese PR-Abnahme:

```bash
node scripts/workspace-rp02-p2/pruefen.mjs --historisch
```

Gegenproben nur in isolierten temporären Klonen:

```bash
node scripts/workspace-rp02-p2/gegenprobe.mjs
```

Volle Browser-Matrix:

```bash
node scripts/workspace-rp02-p2/abnahme.mjs
```

## RP-02-P2-R1

Ausgangs-Head `070b057680634f728de0f89327f9fce3a07706eb`. Architektur unverändert.

- R1.1: Vorschautext mindestens 12 px, Rahmenkontrast mindestens 3:1, Textkontrast mindestens 4,5:1, Ziele mindestens 44 px.
- R1.2: schmale Restanzahl folgt der sichtbaren Ein-Stopp-Vorschau.
- R1.3: WebKit in `browser.test.ts` nur mit `RP02_P2_WEBKIT=1`. Ohne Schalter `NOT_RUN_IN_CI`. Mit Schalter ist ein fehlendes Binary FAIL. Die Vollmatrix bleibt `abnahme.mjs`. Playwright-WebKit ist kein natives Safari.
- R1.4: U1-B und U1-C prüfen die Routen-Tagesleiste positiv.

Historischer Korridor: genau 15 Dateien. Die 12 Hash-Pins bleiben unverändert.

## Lokale R1-Verifikation

| Nachweis | Ergebnis |
| --- | --- |
| R101 P1-Modell und Vertrag | PASS |
| R102 U1-B und U1-C Browser | PASS |
| R103 unverändertes Workspace-Niveau | PASS |
| R104 Restanzahl 0/1/2/3/5 breit und schmal | PASS |
| R105 Schrift >= 12 px, Text >= 4,5:1, Rahmen >= 3:1 | PASS, Matrix mass 12 px bzw. 24 px bei 200 %, Text 12,10:1, Rahmen 3,24:1 |
| R106 Chromium/WebKit-Matrix | 32/32 PASS, sichtbare Stopps, Rest, Schrift und Kontrast gemessen |
| R107 Tastatur, Touch, Fokus, Scroll, Tageswechsel | PASS |
| R108 historischer 15-Dateien-Korridor, 12 Hashes, Gegenproben | PASS |
| R109 Graph und Buchungen unverändert durch Navigation | PASS |
| Android/TalkBack | NOT_RUN |
| Playwright-WebKit | kein natives Safari |

## RP-02-P2-R2

Ausgangs-Head `2dbb3deee51cd67d7552d5f826bc5cfa3efeaca9`. Produktcode, CSS, P1-Modell und die übrigen 12 PR-Dateien bleiben unverändert. Geändert sind nur `scripts/workspace-rp02-p2/abnahme.mjs`, `lib/trips/rp02-p2/browser.test.ts` und dieser Bericht.

- R201: Sollwerte kommen aus der gemessenen Breite von `.et-atlas` und dem Breakpoint `30rem`. Schmal gilt bei `containerBreite <= 30 * remPx`.
- R202: Sichtbare Stopps und Restanzahl werden gegen diese unabhängigen Sollwerte geprüft. Tag 5 hat fünf Einträge: schmal 1 Stopp und `4 weitere`, breit 3 Stopps und `2 weitere`.
- R203: Schrift, Textkontrast, Rahmenkontrast und Bedienfläche werden an leeren, befüllten und ausgewählten Chips gemessen. Mindestschrift ist 12 px bzw. 24 px bei 200 %. Ausgewählte Chips haben `border-color: transparent`; dort gilt der Kontrast der gefüllten Chipfläche gegen die angrenzende Fläche als Rahmen.
- R204: Die Matrix und der Browsertest öffnen einen Touch-Kontext mit `hasTouch: true` und aktivieren den Tag per `tap`. Playwright-WebKit meldet `navigator.maxTouchPoints === 0`; der Nachweis ist der erfolgreiche Tap bis `aria-current="date"`. Tastatur bleibt geprüft.
- R205: Die 32/32-Matrix läuft auf dem gepushten R2-Head. `matrix.json` trägt Head- und Tree-SHA und liegt ausserhalb des Repositories unter `/opt/cursor/artifacts/rp02-p2-r2-matrix.json`.

Lokaler Trockenlauf vor dem Commit, noch ohne R2-Head-SHA: 32/32 PASS. Containerbreiten 296/366/928/1344 px bei 100 % und 272/342/832/1248 px bei 200 %. Bei 1024 px und 200 % ist der Container 832 px und damit schmal gegen 960 px. Mindestwerte über leere, befüllte und ausgewählte Chips: Schrift 12 px bzw. 24 px, Textkontrast 6,64:1, Rahmenkontrast 3,24:1, Ziel mindestens 104×89 px. Touch-Tap setzte `aria-current="date"`.

## Nicht-Ziele

- kein Drag-and-drop
- keine Weg-Verbinder (RP-WEG-P2 HOLD)
- keine Koordinaten, kein neuer Editor, keine Datenmodelländerung
- keine DB-, Auth-, RLS- oder Provider-Änderung
- kein Ready, kein Merge, kein Deploy

`docs/ACTIVE_WORK_STATUS.md`, `ROADMAP.md` und `DECISIONS.md` liegen ausserhalb des Korridors und bleiben unverändert.

## Nächster Schritt

STOP zur unabhängigen Exact-Head-Abnahme durch «Jetnity Arbeitsplan Update 14». Der PR bleibt Draft.
