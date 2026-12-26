# TW9-FLAKE-F1 – Rückkehrkorrektur Browser-Test

Stand: 26.12.2026  
Auftrag: verbindlicher TL-Auftrag TW9-FLAKE-F1 und Nacharbeit TW9-FLAKE-F1-R1 aus «Jetnity Arbeitsplan Update 14»  
Art: eigenständiger Testfix. Produktcode unverändert.  
Branch: `fix/tw9-route-hinweise-flake-f1-20261226`  
Basis: `main` `7dc3279fc2476d8f7c03f60fc3eac7406bdf8815`  
Kein Ready, kein Merge, kein Deploy. CHF 0. Keine Provideraufrufe.

`docs/ACTIVE_WORK_STATUS.md`, `components/trips/TripWorkspace.tsx`, `components/layout/BackToTop.tsx`, `app/`, `components/` und der übrige Produktcode bleiben unverändert. PR [#1387](https://github.com/Jetnity/jetnity/pull/1387) bleibt unverändert.

Main-Sync: Post-Merge-Main-CI [#5387](https://github.com/Jetnity/jetnity/actions/runs/52012596564) auf `7fc51b35a972cf75e4e1d48c5e433009b42f129f` ist nicht vollständig grün (`Repository verification` FAIL). Der Branch bleibt auf der bisherigen Basis.

## 1. Diagnosegrundlage

PR [#1393](https://github.com/Jetnity/jetnity/pull/1393) / TW9-FLAKE-D0: Der Test «Rückkehrkorrektur endet bei zu kleinem Sichtband ohne 1-px-Oszillation» zählte jeden `requestAnimationFrame`, der während `[data-rueckkehr-sicht-halten]` angefordert wurde. Unter 1280×112 blieb oft ein fremder `BackToTop.konturFolgen`-Frame offen. Die Sofortassertion `holdRaf === 0` sah dann `1 !== 0`, obwohl die Rückkehrkorrektur bereits beendet war.

## 2. Korrektur F1 und Nacharbeit R1

Schreibkorridor: Testdatei, `scripts/tw9-route-hinweise-flake-f1/**` und dieses Dokument.

F1 trennte Korrekturframes von unabhängigen Frames. Die erste Erkennung las Callback-Quellen per `Function.prototype.toString()`. TL-Prüfung F1-R1: diese Textsuche ist fragil. Nach einer Umstrukturierung könnten keine Korrekturframes mehr erkannt werden, und `holdRaf === 0` bliebe still grün.

R1 ersetzt die Textsuche durch eine ausschliesslich im Test-Bundle wirksame Instrumentierung:

- `bundeln(false, undefined, [tw9KorrekturInstrumentierung()])` lädt `TripWorkspace.tsx` nur für dieses Test-Bundle.
- Die vier `requestAnimationFrame`-Stellen in `rueckkehrSichtHalten` werden mit `__tw9KorrekturFrame` markiert.
- Findet das Plugin nicht genau vier Stellen, bricht das Bundle mit einem Messfehler ab.
- Fehlt die Markierung zur Laufzeit, bricht die Messung mit `Messfehler: Rückkehrkorrektur-Instrumentierung fehlt oder ist ungültig` ab.
- Der reguläre Test verlangt zusätzlich `korrekturErfasst > 0`.
- Browsertest und Gegenprobe verwenden dieselbe Messimplementierung in `instrumentierung.ts`.

Die Assertion bleibt `holdRaf === 0`, unmittelbar nach Hold-Ende und nach der 8-s-Ruhebeobachtung. Fokus, Bestlage, Listenerzahl, Scrollruhe, Abbruchbedingungen, Timeouts und Viewports bleiben. Es gibt keine pauschale Zulassung von `holdRaf = 1`, keinen Skip, keine zusätzliche Wartezeit und kein höheres Timeout.

## 3. Nachweise R1

Umgebung: Node `v22.24.0`, Playwright Chromium `140.0.7339.16`. Rohdaten: `scripts/tw9-route-hinweise-flake-f1/evidence/`.

| Serie | Läufe | PASS | FAIL |
| --- | --- | --- | --- |
| Gesamte Datei `route-hinweise-browser.test.ts` | 13 Tests | 13 | 0 |
| Isoliert, Flake-Test | 20 | 20 | 0 |
| Parallel 4, Flake-Test | 8 | 8 | 0 |
| Gegenprobe | 1 | PASS | 0 |
| Messfehler-Probe ohne Instrumentierung | 1 | PASS | 0 |

Gegenprobe: Instrumentierung `stellen = 4`. Während des Halts `holdRaf = 1` bei `korrekturErfasst > 0`. Nach Hold-Ende `holdRaf = 0`, roh blieben unabhängige Frames offen. Ohne Cancel bleibt `holdRaf > 0`.

Lokal danach: `lint` 0 Fehler, `typecheck` PASS, Hygiene PASS, Production-Build PASS.

## 4. Schreibkorridor

- `lib/trips/trip-audit-v1/route-hinweise-browser.test.ts`
- `scripts/tw9-route-hinweise-flake-f1/**`
- `docs/WORKSPACE_TW9_ROUTE_HINWEISE_FLAKE_F1_2026-12-26.md`

## 5. STOP

Draft zur unabhängigen Exact-Head-TL-Abnahme. Kein Ready. Kein Merge. Kein Deploy.
