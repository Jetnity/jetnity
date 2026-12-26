# PO-HOME-R2 Prüfprotokoll

Stand: 26.12.2026. Branch `feat/po-home-r1-20261226`. Ausgangsbasis `c9016ecb13e7fce73e254a50da6b67cff2f63bb1`. R1-Head `09adbe816c84b627ad58992e325de865ed0517b2`.

## Umsetzung

R2.1: Die Beispielreise schaltet Spalten nach der eigenen Behälterbreite. Der Gesamtbetrag bleibt `CHF 1’250.00` auf einer Zeile. Die globale Preiskomponente und die Kostenberechnung sind unverändert.

R2.2: Bei 200 % Schrift geben Hero, Planungsbutton, Suchfeld und Beispielkarten dem Inhalt Platz. Wörter bleiben lesbar, der Planungsbutton bleibt bedienbar, es gibt keinen horizontalen Überlauf. Bei 100 % Schrift bleibt der Hero kompakt (1440 px: Höhe 544, CTA-Unterkante 482).

Die R1-Evidence ist unter `scripts/po-home-r1/evidence/archiv-09adbe81/` archiviert.

## Prüfungen lokal

- `lib/seo/final-homepage.test.ts`: 20/20 PASS
- `lib/ui/white-mint-home-workspace-1/browser.test.ts`: 15/15 PASS, inklusive 200 % Schrift bei 320 und 1440
- `scripts/po-home-r1/nachweis.mjs` gegen `http://127.0.0.1:3000`: PASS, 14 Läufe (Hell/Dunkel × 1440/1024/390/320 bei 100 %, zusätzlich 200 % bei 1440/390/320)
- SSR: 11 FAQ in `main`, JSON-LD, `noindex, nofollow`, robots `Disallow: /`, kein «KI»
- TypeScript: PASS
- Lint: 0 Fehler, 227 bestehende Warnungen
- `check:dead`, `check:exports`, `check:deps`, `check:api-schutz`, `check:schema-bezug`, `check:operating-mode`: PASS
- Production-Build (`NODE_OPTIONS=--max-old-space-size=6144 npm run build`): PASS
- `scripts/po-home-r1/evidence/SHA256SUMS`: alle aktuellen PNG und `protokoll.json` stimmen

`docs/ACTIVE_WORK_STATUS.md` ist unverändert, weil parallele Aufträge dieselbe Datei schreiben und der Schreibkorridor sie nicht enthält.
