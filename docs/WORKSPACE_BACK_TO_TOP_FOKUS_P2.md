# Workspace: «Nach oben» und Fokuskontur, P2

Stand: 22. Dezember 2026  
Branch: `fix/workspace-back-to-top-fokus-p2`  
Basis: `ea944781fefcdb2a9492c8d33e11e74301198b5d` (`main`, Merge von #1355)  
Ausgangs-Head der TL-Nachbesserung: `53e130fb9ec5623b6a31ccbf3b935f0fbb36bb29`  
Status: Draft. Kein Ready, kein Merge, kein Production-Deploy.

## Auftrag

Separater P2-Fix. Der schwebende Knopf «Nach oben» darf im Reise-Workspace eine fremde aktive Fokuskontur nicht überdecken. Agent A baut parallel «Deine Route» auf Draft #1356. Dieser Slice ändert keine Datei aus jenem Diff.

Nicht Bestandteil: schnelle Tabfolge zum Auditknopf, Aktivitäten-Fokus, Notiz-Scrollverschiebung, #1355-F2, Route Feasibility, Kostenfunktionen.

## Beobachteter Fehler auf der Basis

Unveränderte Basis, Gast-Harness, Google Chrome 148.0.7778.96, 1280 × 680 CSS-px, 200 % Grundschrift (`html` 32 px), Light und Dark. Tastatur: programmatischer Fokus mit `focusVisible`, kein Safari Option-Tab.

- Kostenkontrolle der synthetischen Reise, sichtbare Fokuskontur: der Pfeil blieb sichtbar und schnitt die rechte Konturkante. Messung Light: 89 Treffer der Konturpunkte auf dem Pfeil bei 88 × 88 px Knopflage `x1144 y572`. Dark: ebenfalls Überdeckung der rechten Kontur.
- Kontrolle «Mobilität» auf der Übersicht, Light: 43 Konturtreffer auf dem sichtbaren Pfeil. Dark: die Gesamtaufnahme zeigt dieselbe teilweise Überdeckung der rechten Kontur.

Die Originalreise mit 4’178 Bytes und Revision 7 aus der #1355-Abnahme lag hier nicht vor. Die Fälle wurden mit einer synthetischen Gast-Reise derselben Kosten- und Mobilitätskontrollen nachgestellt. Es gibt keine Sonderbehandlung anhand dieser Texte oder Kennungen.

## Korrektur

Nur im Arbeitsbereich (`.workspace-page`) misst der Knopf die gerenderte fremde Fokuskontur, einschliesslich äusserem Outline-Offset und äusserem Ring. Schneidet diese Kontur die Knopflage, tritt der Knopf sofort zurück, ohne die bisherige 200-ms-Ausblendverzögerung. Die letzte messbare Knopflage bleibt erhalten, damit Ausblenden die Geometrie nicht sofort wieder freigibt.

Im Light-Theme wächst der Fokus-Halo per `box-shadow` von 0 auf 6 px. Der Knopf misst deshalb während laufender Fokus-Animationen weiter, bis die Kontur steht. Eine reine Ringüberdeckung, die erst mit dem Halo entsteht, bleibt damit nicht sichtbar.

Unverändert bleiben:

- die fremde Kontrolle, ihr Fokus, ihre Tabfolge und ihre Kontur;
- Scrollschwellen, Ruhe- und Richtungsregeln;
- Modal- und Eingabesperren, Bottom-Navigation, Safe Areas, Reduced Motion beim Scrollen;
- übergeordnete Ausblendregeln;
- öffentliche Seiten ausserhalb des Workspace.

Ist der Knopf selbst fokussiert, gilt die Kollision nicht. Ohne Kollision bleibt er per Tastatur erreichbar. Nach Ende der Kollision gilt wieder das bisherige Sichtbarkeitsverhalten.

## Dateien

- `components/layout/BackToTop.tsx`
- `lib/layout/nach-oben-fokus.ts`
- `lib/layout/nach-oben-fokus.test.ts`
- `lib/ui/back-to-top-fokus/kontur.ts`
- `lib/ui/back-to-top-fokus/browser.test.ts`
- `docs/WORKSPACE_BACK_TO_TOP_FOKUS_P2.md`

Gesperrt und unverändert: Workspace-CSS, Route- und Übersichtskomponenten, `lib/layout/nach-oben.ts`, bestehende gemeinsame Browsertests, `docs/ACTIVE_WORK_STATUS.md`, Paket- und Workflowdateien.

## Lokale Prüfung nach dem Fix

Gast-Harness, synthetische Reise, Chrome 148.0.7778.96.

- Unit: `lib/layout/nach-oben-fokus.test.ts` und unverändertes `lib/layout/nach-oben.test.ts`: 15/15 PASS
- Browser A–J plus Halo-Ring und 390 px: 13/13 PASS
- Unverändertes `lib/ui/workspace-kosten-v2/browser.test.ts`: 1/1 PASS
- Typecheck, Lint 0 Fehler, Hygiene-Checks, lokaler Production-Build: PASS
- Sofort nach Fokus in den Kollisionsfällen: Pfeil `visibility: hidden`, `opacity: 0`, `transition: none`
- Nach stehender Kontur: Light-Halo `extra: 6`, Dark-Mobilität `extra: 4`, Dark-Kostenkontrolle inset `extra: 0`, jeweils 0 Konturtreffer auf dem Pfeil
- Gegenprobe 100 %: Kontur frei, Pfeil bleibt sichtbar
- 320 px: bestehende Flow-Navigation hält den Pfeil auf `display: none`
- 390 px: Pfeil vor Fokus sichtbar über der festen Bottom-Navigation, nach Fokus sofort weg, Kontur frei

## Prüfgrenzen

Nativer Safari, Safari Option-Tab, physisches Gerät und gehostete Preview-Sichtprüfung sind in dieser Linux-Umgebung nicht gelaufen. Playwright WebKit ist kein Safari-Ersatz und hier ebenfalls nicht gelaufen. Die Dateischnittmenge mit Agent A #1356 Head `db467691fe3f5e21ea0e4fb7df518ce67c4198d7` ist leer. Dateifreiheit ist kein gemeinsamer Browser-PASS.

Die lokale Prüfung oben gehört zum Ausgangs-Head `53e130fb9ec5623b6a31ccbf3b935f0fbb36bb29`. Sie ist kein Nachweis für den späteren Abstandskopf.

## TL-Nachbesserung: mobile Eigenfokuskontur

Auftrag: die vollständige, unveränderte Eigenfokuskontur von «Nach oben» bei 390 CSS-px und 16 px Grundschrift innerhalb des Viewports halten. Einstufung durch den Technical Lead: eigenständiger P3. Die zu knappe Abstandsregel `0.25rem` ist bereits im Base-Code vorhanden. Ein nativer Base-A/B-Lauf dieses Falls wurde nicht durchgeführt.

### Beobachtung auf dem Ausgangs-Head

Unveränderter Head `53e130fb9ec5623b6a31ccbf3b935f0fbb36bb29`, Gast-Harness, Google Chrome 148.0.7778.96, 390 × 780, 16 px, Light und Dark. Der Pfeil war vorher sichtbar und mittig treffbar. Tab von «Reise prüfen» erreichte den Pfeil. Eigenfokus und `:focus-visible` standen. Outline `3px solid`, Offset `3px`, Zusatz `6`. Knopfbox `x342` bis `386`, rechter CSS-Abstand `4px`. Äussere Kontur rechts `392`. Kein horizontaler Überlauf. Bedienung war nicht Gegenstand dieser Messung.

Nativer Safari in diesem Lauf: NOT_RUN.

### Korrektur

Nur im Workspace und nur auf Telefonbreite setzt der Knopf den rechten Abstand auf `calc(0.5rem + env(safe-area-inset-right))`. Die bestehende Workspace-Erkennung über `.workspace-page` bleibt. Öffentliche Seiten behalten `0.25rem`. Safe-Area-Zuschlag bleibt. Outline, Outline-Abstand, Bedienzielgrösse, Sichtbarkeit bei Eigenfokus und Kollisionslogik bleiben unverändert.

Nach dem Fix, dieselben 390-px-Fälle: rechter CSS-Abstand `8px`, Knopfbox rechts `382`, Kontur rechts `388`, 2 px sichtbarer Rest zum Viewport. Light und Dark.

### Lokale Prüfung der Nachbesserung

- Red auf Ausgangs-Head, neue Tests K Light und K Dark: FAIL, Kontur rechts `392` bei Viewport `390`. K/320 und öffentliche Gegenprobe I: PASS schon auf dem Ausgangs-Head.
- Green nach dem Abstand: Browser-Suite 16/16 PASS, einschliesslich bestehender Fremdfokus-, Eigenfokus-, Enter/Leertaste- und 390-px-Kollisionsfälle.
- Unit `nach-oben-fokus` plus unverändertes `nach-oben`: 15/15 PASS
- Typecheck und Lint der geänderten Dateien: PASS
- 320 px: Pfeil bleibt `display: none`, 0 × 0. Kein künstliches Einblenden.
- Öffentliche Startseite bei 390 px: rechter Abstand weiter `4px`, Box rechts `386`.

### Weiterhin separat, durch den Abstand nicht behoben

- **FAIL · vorläufig P3** in Chrome Hell beim Aufbau des äusseren Halos von «Mobilität». Örtlicher Rasterrest.
- **FAIL · vorläufig P3** in Chrome Dunkel beim Scrollübergang mit bestehendem Fokus auf «Mobilität». Örtliche Überdeckung der unteren Hauptkontur.
- **FAIL Sichtbarkeit** in Chrome Hell bei 1280 × 960 und Wechsel der CSS-Grundschrift 16 → 32 px. «Mobilität» lag vollständig ausserhalb des Viewports.

Diese drei Befunde bleiben unabhängig von der Abstandskorrektur. Keine Behauptung, sie seien dadurch behoben.

Nächster Schritt: Pflicht-CI auf dem neuen Head, danach unabhängige Exact-Head-Prüfung durch «Jetnity Arbeitsplan Update 12».
