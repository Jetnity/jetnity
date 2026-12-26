# TW9-FLAKE-F1 – Rückkehrkorrektur Browser-Test

Stand: 26.12.2026  
Auftrag: verbindlicher TL-Auftrag aus «Jetnity Arbeitsplan Update 14»  
Art: eigenständiger Testfix. Produktcode unverändert.  
Branch: `fix/tw9-route-hinweise-flake-f1-20261226`  
Basis: `main` `7dc3279fc2476d8f7c03f60fc3eac7406bdf8815`  
Kein Ready, kein Merge, kein Deploy. CHF 0. Keine Provideraufrufe.

`docs/ACTIVE_WORK_STATUS.md`, `components/trips/TripWorkspace.tsx`, `components/layout/BackToTop.tsx`, `app/`, `components/` und der übrige Produktcode bleiben unverändert. PR [#1387](https://github.com/Jetnity/jetnity/pull/1387) bleibt unverändert.

## 1. Diagnosegrundlage

PR [#1393](https://github.com/Jetnity/jetnity/pull/1393) / TW9-FLAKE-D0: Der Test «Rückkehrkorrektur endet bei zu kleinem Sichtband ohne 1-px-Oszillation» zählte jeden `requestAnimationFrame`, der während `[data-rueckkehr-sicht-halten]` angefordert wurde. Unter 1280×112 blieb oft ein fremder `BackToTop.konturFolgen`-Frame offen. Die Sofortassertion `holdRaf === 0` sah dann `1 !== 0`, obwohl die Rückkehrkorrektur bereits beendet war.

D0 mass auf damaligem `main`: isoliert 11/20 FAIL, parallel 2/8 FAIL, immer dieselbe Assertion. Eine 1-px-Oszillation nach Hold-Ende war nicht belegt.

## 2. Korrektur

Nur `lib/trips/trip-audit-v1/route-hinweise-browser.test.ts`.

`holdRaf` zählt nur noch Frames der Rückkehrkorrektur. Die Erkennung liest die Callback-Quelle im unminifizierten Workspace-Bundle:

- Korrektur: `lageFertig` zusammen mit `gleiten` oder `if (!aktiv) return`
- unabhängig: `fokusIstFremd`, `animationLaeuft` oder `konturFolgen`

Die Assertion bleibt `holdRaf === 0`, unmittelbar nach Hold-Ende und nach der 8-s-Ruhebeobachtung. Fokus, Bestlage, Listenerzahl, Scrollruhe, Abbruchbedingungen, Timeouts und Viewports bleiben. Es gibt keine pauschale Zulassung von `holdRaf = 1`, keinen Skip, keine zusätzliche Wartezeit und kein höheres Timeout.

## 3. Nachweise

Umgebung: Node `v22.24.0`, Playwright Chromium `140.0.7339.16`. Rohdaten: `scripts/tw9-route-hinweise-flake-f1/evidence/`.

| Serie | Läufe | PASS | FAIL |
| --- | --- | --- | --- |
| Gesamte Datei `route-hinweise-browser.test.ts` | 13 Tests | 13 | 0 |
| Isoliert, Flake-Test | 20 | 20 | 0 |
| Parallel 4, Flake-Test | 8 | 8 | 0 |
| Gegenprobe | 1 | PASS | 0 |

Gegenprobe `scripts/tw9-route-hinweise-flake-f1/gegenprobe.ts`:

- Während des Halts: klassifiziertes `holdRaf = 1`, roh mehr Frames inklusive BackToTop.
- Nach Hold-Ende: klassifiziertes `holdRaf = 0`, roh blieben unabhängige Frames offen, darunter `konturFolgen`.
- Injizierter unabhängiger Frame wird nicht als Korrektur gezählt.
- Wird der Korrektur-Cancel unterbunden, bleibt `holdRaf = 2` nach Hold-Ende. Die Assertion `holdRaf === 0` würde fehlschlagen.

Die übrigen fachlichen Assertions der Datei liefen in der Gesamtdatei mit.

Lokal danach: `lint` 0 Fehler, `typecheck` PASS, `check:dead` / `check:exports` / `check:deps` / `check:api-schutz` / `check:schema-bezug` PASS, Production-Build PASS. Typecheck und Build liefen mit `NODE_OPTIONS=--max-old-space-size=8192`, weil der Standard-Heap in dieser Umgebung bei etwa 2 GB abbrach.

## 4. Schreibkorridor

- `lib/trips/trip-audit-v1/route-hinweise-browser.test.ts`
- `scripts/tw9-route-hinweise-flake-f1/**`
- `docs/WORKSPACE_TW9_ROUTE_HINWEISE_FLAKE_F1_2026-12-26.md`

## 5. STOP

Draft zur unabhängigen Exact-Head-TL-Abnahme. Kein Ready. Kein Merge. Kein Deploy.
