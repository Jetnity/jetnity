# Workspace – Stabilisierung der Routenhinweis-Browserprüfung

Stand: 25.12.2026  
Auftrag: TL-Entwicklungsauftrag A, Jetnity Arbeitsplan Update 13  
Branch: `fix/workspace-route-hinweise-browser-stabilitaet-20261225`  
Ausgangsbasis: `cb24085712d470f7c3e2d1e00cd46c7d2af931d9`  
Main-CI #5316, Run 51704596210: SUCCESS  
Status: Draft zur unabhängigen Exact-Head-TL-Nachabnahme nach A03-R1. Kein Ready, kein Merge, kein Deploy.

`docs/ACTIVE_WORK_STATUS.md`, `ROADMAP.md` und `DECISIONS.md` bleiben unverändert, weil Auftrag A08 diese Dateien byte-identisch verlangt.

## Ausgangsbefund

Wiederkehrende Abweichung in `lib/trips/trip-audit-v1/route-hinweise-browser.test.ts`, Test «Aufklappknopf der Routenhinweise bleibt nach Öffnen und Schliessen sichtbar», Assertion nach dem Schliessen.

CI #5305, Run 51658784024, Attempt 1, Job 159682605913:

```
light Space: Knopf nach dem Schliessen vollständig sichtbar {"aktiv":true,...,"rand":0,"oben":494.3921813964844,"unten":538.3921508789062,"voll":false,...,"y":1165,"kopfUnten":73}
```

CI #5307, Job 159751743642, gleiche Signatur:

```
"oben":494.4144592285156,"unten":538.4144287109375,"voll":false,"y":1165
```

In beiden CI-Fällen war der Knopf fokussiert, `aria-expanded=false`, drei Hinweise, sichtbare Kontur, `rand:0`. `oben`/`unten` lagen vollständig zwischen Kopfunterkante 73 und Viewport 960. `unten - oben` ergibt `43.999969482421875`.

CI startete Chrome `158.0.8127.88` über den Channel-Fallback, weil das Playwright-Chromium-Executable fehlte. Andere Browserprüfungen desselben Laufs protokollierten `kanal=chrome version=158.0.8127.88`.

## Ursachenanalyse auf unverändertem Ausgangs-SHA

Gelesen: aktueller Test, `WorkspaceRouteOverview.tsx`, `.workspace-route-hinweise-weitere { min-height: 44px }`, Fokusregel `outline-offset: -4px`, `aufklappKnopfLage()`, `fokusScrollAbwarten()`.

`voll` verlangte bisher zusätzlich `rect.height >= 44` aus `getBoundingClientRect()`. Die Sichtbarkeitskanten selbst waren in den Fehler-JSON erfüllt.

Lokale Reproduktion auf unverändertem Test:

| Laufserie | Browser | Ergebnis |
| --- | --- | --- |
| 20 Original-Läufe | Chrome 148.0.7778.96, Channel-Fallback | 19 PASS, 1 FAIL Lauf 6, `light Space`, `oben 495.0268859863281`, `unten 539.02685546875`, `y 1145` |
| 40 Original-Läufe | Playwright Chromium 140.0.7339.16 | 39 PASS, 1 FAIL Lauf 6, `light Space`, `oben 494.8923645019531`, `unten 538.892333984375`, `y 1145` |
| 30 Original-Läufe nach Wiederherstellung | Playwright Chromium 140.0.7339.16 | 30 PASS |

Beide lokalen Fehler haben wieder `unten - oben = 43.999969482421875`. Der Knopf blieb im Viewport. Ein Produktdefekt der Sichtbarkeit ist damit nicht belegt.

Kontrollmessung: ein 44-CSS-px-Knopf mit `min-height: 44px` wurde per `translateY` auf die beobachteten Fehler-Tops gesetzt. Chromium 140, Chrome 148 und WebKit 26.0 lieferten dabei:

| Ziel-Top | gemessenes Top | gemessenes Bottom | `getBoundingClientRect().height` | `offsetHeight` | computed |
| --- | --- | --- | --- | --- | --- |
| 494.4144592285156 (CI #5307) | 494.4144592285156 | 538.4144287109375 | 43.999969482421875 | 44 | 44px |
| 495.0268859863281 (lokal) | 495.0268859863281 | 539.02685546875 | 43.999969482421875 | 44 | 44px |
| 494.8923645019531 (lokal) | 494.8923645019531 | 538.892333984375 | 43.999969482421875 | 44 | 44px |
| 494.859375 (typischer PASS) | 494.859375 | 538.859375 | 44 | 44 | 44px |

Die lokalen Fehler-JSON und CI #5307 stimmen in Top und Bottom mit dieser Messung überein. Die Layout-Höhe bleibt 44 CSS-px. `getBoundingClientRect()` rundet Top und Bottom unabhängig; die Differenz kann `44 - 2^-15` sein.

Weitere Negativbefunde, keine Gegenursache:

- 40 Chromium-Höhensuchen, 20 Chromium- und 20 Chrome-Frame-Serien à 90 Frames nach dem Schliessen: keine `height < 44`.
- Scrollscan ±32 px nach dem Schliessen: 65/65 Proben `44|44|44|44px`.
- DPR 1 / 1.25 / 1.5 / 2 und Viewports 1280×960 / 1280×680: Ruhehöhe 44.
- Historisch mass CI auf `7fba6a88e` bereits 43.99997 px. `min-height: 45px` wurde später zurückgenommen. Dieser Slice ändert kein CSS.

Ursache: Die Prüfung band die volle Sichtbarkeit an die Float-Höhe von `getBoundingClientRect()`. Das ist ein Test-Messfehler, kein nachgewiesener Produktfehler an Fokus, Scroll oder 44-px-Tippfläche.

Zusätzliche Wartezeit nach dem Schliessen wäre keine fachliche Korrektur: die Rundung hängt an der Subpixel-Lage, nicht an einem unfertigen Layoutabschluss. Die bestehenden Wartepunkte bleiben: 20. Hinweis nach dem Öffnen, drei Hinweise nach dem Schliessen, Fokus-Scroll vor dem Öffnen.

## Minimaler Fix

Nur `lib/trips/trip-audit-v1/route-hinweise-browser.test.ts`.

- Volle Sichtbarkeit bleibt: Oberkante unter dem Header, Unterkante im Viewport, linke und rechte Kante im Viewport.
- Erster Messvertrag nach der Ursachenanalyse: 44-CSS-px-Tippfläche über `offsetHeight >= 44`, weil `getBoundingClientRect().height` den Float-Wert `43.999969482421875` liefern kann.
- `fokusScrollAbwarten()` und G/Sicht verwendeten dieselbe Layout-Höhe. Die Breitenprüfung in G/Sicht bleibt `boundingBox().width >= 44`.
- Playwright `Locator.evaluate` typisiert das Element als `HTMLElement | SVGElement`. `offsetHeight` existiert nur auf `HTMLElement`. G/Sicht prüft deshalb `instanceof HTMLElement`, bevor `offsetHeight` gelesen wird.
- Assertion-JSON enthält jetzt `height`, `offsetHeight`, `links` und `rechts`.

Nicht geändert: Produktkomponente, CSS, Timeouts, Retries, SKIPs, Sichtbarkeitskanten, Hinweisreihenfolge, 3/20-Zählung.

## A03-R1 – Layout-Höhe und geometrische Höhe gemeinsam

TL-Restauftrag nach Exact-Head `6f6e43a25a06a54b1129bba798dd28df37c989cf`: `offsetHeight >= 44` allein garantiert wegen ganzzahliger Rundung keine tatsächliche Mindesthöhe von 44 CSS-px. 43,6 CSS-px kann in `offsetHeight` auf 44 gerundet werden.

Aktueller Messvertrag an allen drei Stellen (`aufklappKnopfLage().voll`, `fokusScrollAbwarten()`, G/Sicht):

- Layout-Höhe `offsetHeight >= 44`
- geometrische Höhe `getBoundingClientRect().height >= 44 - 0.0001`
- Toleranz nur für den nachgewiesenen Float-Fehler `44 - 43.999969482421875 = 2^-15 < 0.0001` CSS-px
- Sichtbarkeitskanten unverändert

Gegenproben in derselben Datei, Test «A03-R1: Tippfläche verlangt Layout- und geometrische Höhe, Float-Toleranz bleibt eng»:

| Fall | Erwartung |
| --- | --- |
| 44 CSS-px | PASS |
| dokumentierter Float-Messwert 43.999969482421875 bei Layout-Höhe 44 | PASS |
| tatsächliche Layout-Höhe 43,6 CSS-px | FAIL; Browserprobe: computed/rect unter 44, `offsetHeight` 44 |
| tatsächliche Layout-Höhe 43 CSS-px | FAIL |
| nicht vollständig sichtbarer Knopf | FAIL; `voll` bleibt false, Sichtbarkeitskanten unverändert |

## Erster Exact-Head und Typecheck

Head `f15a46f24a631195742b32a10aa93f9e604c96bc`, CI-Run 51721116450: Repository verification scheiterte am Typecheck.

```
lib/trips/trip-audit-v1/route-hinweise-browser.test.ts(134,69): error TS2339: Property 'offsetHeight' does not exist on type 'HTMLElement | SVGElement'.
```

Ursache: G/Sicht las `element.offsetHeight` ohne HTMLElement-Eingrenzung. Der Messvertrag bleibt `offsetHeight >= 44`.

Derselbe Head: Vercel-Status FAILURE, Deployment `dpl_4b9dGSjFZJ293VAqkgSMk3KvZS3R`, 2026-12-25T04:02:06Z. Build-Logs waren nicht lesbar: Vercel-MCP 404/403, CLI `login_required`. `tsconfig.json` schliesst `lib` ein, deshalb typprüft `next build` dieselbe Testdatei. Das ist eine mögliche gemeinsame Ursache mit TS2339, aber ohne Vercel-Log nicht nachgewiesen. Auftrag B Head `c55540f0c5f9e3faef4299a121f3726a56535c8d` hatte Vercel SUCCESS.

Nach dem HTMLElement-Guard: lokaler Typecheck PASS. G/Sicht PASS. Gesamte Datei erneut 12/12 PASS.

## Lokale Prüfmatrix nach dem Fix

Playwright Chromium 140.0.7339.16 und Playwright WebKit 26.0. Originalviewport 1280×960, zusätzlich 1280×680. Light und Dark. Öffnen Enter / Schliessen Space und Öffnen Space / Schliessen Enter. Bestehende Mausbedienung. Audit-Rückkehr nach aufgeklappter Route.

| Prüfung | Ergebnis |
| --- | --- |
| Gesamte Datei `route-hinweise-browser.test.ts` | 12/12 PASS; nach Typeguard erneut 12/12 PASS; nach A03-R1 13/13 PASS inkl. Gegenproben |
| Typecheck nach HTMLElement-Guard | PASS |
| G/Sicht nach HTMLElement-Guard | PASS |
| Originaltest 20 unabhängige Chromium-Läufe | 20/20 PASS; nach A03-R1 erneut 20/20 PASS |
| Typecheck nach A03-R1 | PASS |
| A03-R1-Gegenproben | PASS |
| Chromium-Matrix inkl. 20 Light/Space-Stabilitätsläufe | PASS, nach dem Schliessen `height 44`, `offsetHeight 44`, `voll true` |
| WebKit-Matrix inkl. 20 Light/Space-Stabilitätsläufe | PASS, 20/20; Lauf 9 hatte andere Scrolllage `y 980`, blieb vollständig sichtbar |

Kompakte Ansicht und 200 % Schrift: kein Produktfix an Darstellung oder Scroll. Die bestehende G/Sicht-Prüfung deckt 320/390/1280 und 100/200 % weiter ab und war 12/12 im Dateilauf enthalten.

## Geschützte Bereiche

Unverändert: `.github/workflows/ci.yml`, Hash-Pins, BG1, Official Truth, Auth/2FA/Admin/RLS, `proxy.ts`, `supabase/`, `.env.example`, Abo-/Stripe-Verträge, `DECISIONS.md`, `ROADMAP.md`, `docs/ACTIVE_WORK_STATUS.md`, Unsplash-Draft #1353.

Auftrag B / Draft PR #1385, zuletzt beobachteter Head `ea3954649c6c41115c7c723fab2b809cb2b3c84c`, ändert nur Stripe-/Abo-Dateien. Keine Dateiüberschneidung mit diesem Korridor.

Main blieb `cb24085712d470f7c3e2d1e00cd46c7d2af931d9`. Kein Main-Sync nötig.

## Evidence

Ablage ausserhalb des Produktbaums: `/opt/cursor/artifacts/route-hinweise-stabilitaet/`. SHA-256 nach dem Evidence-Stand in `SHA256SUMS`.

## STOP

Draft-PR. Unabhängige Exact-Head-TL-Nachabnahme nach A03-R1. Kein Ready. Kein Merge. Kein Deploy. CHF 0.
