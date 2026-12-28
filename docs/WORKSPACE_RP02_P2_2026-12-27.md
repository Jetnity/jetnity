# RP-02-P2 – Tages-Schnellnavigation mit Stopp-Vorschau

Stand: 28. Dezember 2026  
Auftrag: «Jetnity Arbeitsplan Update 14», Auftrag A  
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

## Lokale Verifikation vor dem Draft

| Prüfung | Ergebnis |
| --- | --- |
| `modell.test.ts` + `vertrag.test.ts` | 17/17 bzw. danach zusammen mit Browser 23/23 PASS |
| `lib/trips/rp02-p2/browser.test.ts` | 6/6 PASS, Chromium und WebKit |
| Browser-Matrix `abnahme.mjs` | 32/32 PASS: Chromium/WebKit, Hell/Dunkel, 320/390/1024/1440, 16/32 px Schrift |
| `pruefen.mjs` dauerhaft / historisch | PASS / PASS |
| `gegenprobe.mjs` | 3/3 PASS, nur isolierte Klone |
| Typecheck | PASS |
| Lint | 0 Fehler, bestehende Warnungen unverändert |
| `check:dead` / `check:exports` / `check:deps` | PASS |
| n12-, U1-A2-, U1-C-Workspace-, Agenda- und Reiseplan-Tests | PASS |
| Workspace-Niveau Browser | PASS nach Korrektur: Vorschautext mindestens 13 px, Chip-Rahmen mindestens 3:1 |
| U1-B- und U1-C-Route-Browser | FAIL, siehe offene Punkte ausserhalb des Korridors |
| Android/TalkBack | NOT_RUN, kein Blocker |
| Production-Build | NOT_RUN in diesem lokalen Lauf; massgebend bleibt die Pflicht-CI |
| natives Safari / echtes Gerät | NOT_RUN |

## Nicht-Ziele

- kein Drag-and-drop
- keine Weg-Verbinder (RP-WEG-P2 HOLD)
- keine Koordinaten, kein neuer Editor, keine Datenmodelländerung
- keine DB-, Auth-, RLS- oder Provider-Änderung
- kein Ready, kein Merge, kein Deploy

## Offene Punkte ausserhalb des Schreibkorridors

Drei bestehende Regressionen erwarten auf der Route noch keine Tageschips. Die Route-Schnellnavigation ist Auftragsziel, deshalb schlagen sie fehl. Die Dateien wurden nicht geändert:

| Datei | Stelle | Bisherige Annahme |
| --- | --- | --- |
| `lib/trips/ux-u1c-route-design-alignment-1/browser.test.ts` | Zeile 130 | `[data-timeline-tag]` auf der Route = 0 |
| `lib/trips/ux-u1b-route-detail-1/browser.test.ts` | Zeilen 169 und 238 | `.et-days` auf der Route = 0 |

Nötige Folgeänderung nach Korridor-Freigabe: diese drei Annahmen an die neue Route-Leiste anpassen. RP-02-D0 hatte das bereits angekündigt.

CI auf Head `070b05768` (Run `52196779836`) war rot: dieselben drei Route-Annahmen, dazu 11-px-Vorschautext, zu schwacher Chip-Rahmen und ein P2-WebKit-Test, der ohne installiertes WebKit hart fehlschlug. Die drei Korridorpunkte sind danach behoben. Die U1-B-/U1-C-Dateien bleiben unverändert.

`docs/ACTIVE_WORK_STATUS.md`, `ROADMAP.md` und `DECISIONS.md` liegen ausserhalb des Korridors und bleiben unverändert.

## Nächster Schritt

STOP zur unabhängigen Exact-Head-Abnahme durch «Jetnity Arbeitsplan Update 14». Der PR bleibt Draft.
