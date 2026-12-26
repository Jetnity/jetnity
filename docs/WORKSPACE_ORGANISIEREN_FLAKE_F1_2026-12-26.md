# ORGANISIEREN-FLAKE-F1 — Test-Fix Unterkunft-Zähler

Stand: 26.12.2026  
Auftrag: TL-Auftrag ORGANISIEREN-FLAKE-F1 aus «Jetnity Arbeitsplan Update 14», nach DIAGNOSE-TL-PASS für PR #1403 `ORGANISIEREN-FLAKE-D0`  
Basis: `main` `7fc51b35a972cf75e4e1d48c5e433009b42f129f`  
Branch: `fix/organisieren-flake-f1-20261226`  
Schreibkorridor: `lib/trips/organisieren/bedienung.browser.test.ts`, `scripts/organisieren-flake-f1/**`, dieses Dokument  
Unverändert: gesamter Produktcode, `components/trips/organisieren/suchleiste/Suchpopover.tsx` (Blob `21d0598b0f9220b9ce8a56f9b536df1f1017d909`), CI-Workflows, `package.json`, `docs/ACTIVE_WORK_STATUS.md`, alle übrigen Tests  
Kein Ready, kein Merge, kein Deploy, CHF 0.

## Ursache, unverändert aus D0

Klassifikation A: Der Originaltest verlor intermittierend genau einen Zählerschritt, weil der zweite Playwright-Klick in `druecken(..., 2)` die Taste nicht erreichte. `force: true` umging die Aktionsprüfung. Zwischen den zwei Klicks las der Test den Zähler nicht. Das ist nicht der #1387-Stale-State-Fehler.

## Umsetzung

Nur der Originaltest wurde geändert.

1. Die drei regulären Unterkunft-Folgen «Erwachsene hinzufügen», «Kinder hinzufügen» und «Kinder verringern» laufen über den neuen Helfer `zaehlenSynchron()`.
2. Jeder dieser Klicks nutzt die normale Playwright-Aktionsprüfung ohne `force: true`.
3. Nach jedem Klick bestätigt der Test den exakten Zwischenstand in den drei `<output>`-Feldern, bevor der nächste Klick folgt:
   - Erwachsene: `['2','0','1']`, dann `['3','0','1']`
   - Kinder plus: `['3','1','1']`, dann `['3','2','1']`
   - Kinder minus: `['3','1','2']`, dann `['3','0','2']`
4. Die Stay22-Zusicherungen `['3','2','2']` und `['3','0','2']` sowie die Unterscheidung offen / ausdrückliche Null / positive Anzahl bleiben unverändert.
5. `druecken()` bleibt unverändert und wird weiter in den Flug- und Verbindungs-Grenzprüfungen verwendet.
6. Der #1387-Schutz liegt in einem eigenen Fall «Unterkunft zählt zwei rasche native Klicks ohne Zwischenstand»: zwei synchrone native `click()` ohne Zwischenstandswartezeit. Erwartet `['3','2','1']` und danach `['3','0','1']`.
7. Keine Test-Skips, keine `sleep`/`waitForTimeout`, keine erhöhten Timeouts, keine Klick-Retries.

Originaltest-Blob auf `main`: `970ad8f1b69595064c0a21e53a35f674057ef437`  
Test-Blob nach F1: `9c61d5c001a6d4ee4c867902625468a32092f3f9`

## Lokale Nachweise

Umgebung: Node `v22.24.0`, Playwright `1.55.0`, Chromium, 4 Kerne.  
Skripte: `scripts/organisieren-flake-f1/`.

| Nachweis | Ergebnis | Datei |
| --- | --- | --- |
| 40 isolierte Läufe des Stay22-Falls | **40/40 PASS**, 0 FAIL | `scripts/organisieren-flake-f1/ergebnisse/isoliert-40.json` |
| 8 Läufe unter CPU-Last plus parallelem Browserlauf | **8/8 PASS**, 0 FAIL | `scripts/organisieren-flake-f1/ergebnisse/last-8.json` |
| Gesamte Datei `bedienung.browser.test.ts` | **7/7 PASS**, 0 FAIL, 0 skipped | `scripts/organisieren-flake-f1/ergebnisse/nachweis.json` |
| #1387 rasche native Klicks | **PASS** | dieselbe Nachweisdatei |
| Grenzen Unterkunft | **PASS**, Fall enthält `['9','8','8','1','0','1']` | dieselbe Nachweisdatei |
| Grenzen Flug | **PASS** | dieselbe Nachweisdatei |
| Grenzen Verbindung | **PASS** | dieselbe Nachweisdatei |
| Lint | **0 Fehler**, 227 bestehende Warnungen | `scripts/organisieren-flake-f1/ergebnisse/lint.txt` |
| Typecheck | **PASS** nach Heap-Retry | `scripts/organisieren-flake-f1/ergebnisse/typecheck.txt` |
| Production-Build | **PASS** | `scripts/organisieren-flake-f1/ergebnisse/build.txt` |

Isolierte Läufe: 16826–19421 ms, Mittel 18547 ms.  
Lastläufe: 28436–33031 ms, Mittel 30052 ms. Last wie in D0: 4 CPU-Schleifen plus ein dauernd wiederholter paralleler Lauf desselben Stay22-Falls.

Typecheck: der erste Lauf `npm run typecheck` endete in dieser VM mit Node-Heap-OOM (Exit 134), ohne Typfehler. Der Wiederholungslauf `NODE_OPTIONS=--max-old-space-size=4096 npm run typecheck` war grün. Der Production-Build lief mit demselben Heap und war grün, inklusive TypeScript im Build.

## Exact-Head und CI

Implementierungscommit: `049041797aaa037715f673cc84fbd713af3617c8`  
Tree dieses Commits: `07eb53e548bff8b4ad83661dfdcb89e55ac618a8`

Exact-Head mit abgeschlossener CI: `3f0c52f8c62788bae076261c874672517b6eab64`  
Tree: `577704bc40b5257d196b53ff66f6ec568e076d3a`  
CI-Lauf: [52020893424](https://github.com/Jetnity/jetnity/actions/runs/52020893424), Versuch 1, Head `3f0c52f8c62788bae076261c874672517b6eab64`.

Ergebnis: **14/14 Checks SUCCESS**, 0 FAIL. Darunter Repository verification, Typecheck, Lint & Build, Auth-Konfiguration und Vercel.

In Repository verification, Job [160844760643](https://github.com/Jetnity/jetnity/actions/runs/52020893424/job/160844760643):

- Typecheck, Lint, Production-Build: SUCCESS
- Core: 12332 Tests, 12330 PASS, 0 FAIL, 2 SKIP
- `lib/trips/organisieren/bedienung.browser.test.ts`: 7/7 PASS
- «Unterkunft trennt offen, null und Anzahl bis zur Stay22-Adresse»: PASS
- «Unterkunft zählt zwei rasche native Klicks ohne Zwischenstand»: PASS
- Flug- und Verbindungsfälle: PASS

Der bekannte TW9-Flake in `route-hinweise-browser.test.ts` ist in diesem Lauf nicht aufgetreten.

Dieser Dokumentationseintrag rückt den Review-Head um einen Commit vor. Der danach gültige Exact-Head-SHA, Tree-SHA und das zugehörige CI-Ergebnis stehen im PR-Body. Die eigene Commit-SHA kann nicht in demselben Commit stehen, ohne den Head zu verschieben.

## Unverändert gelassen

- Produktcode, Suchpopover, Zähler-Ref-Schutz
- CI, `package.json`, `docs/ACTIVE_WORK_STATUS.md`
- Production, Provider, Secrets, Datenbank, RLS, Auth

## STOP

F1 lokal und auf Exact-Head `3f0c52f8c` in der CI nachgewiesen. Draft only. Nächster Schritt: unabhängige Technical-Lead-Exact-Head-Abnahme. Kein Ready, kein Merge.
