# Lokales Testprotokoll WORKSPACE-A-D-INTEGRATION-1

Stand nach den vier Merges, vor dem Evidence-Commit. Production-Build auf `127.0.0.1:3477`. WebKit über TLS-Vorsatz `https://127.0.0.1:3478`. CHF 0.

## Pflichtprüfungen

| Prüfung | Ergebnis |
| --- | --- |
| `typecheck` | PASS (`NODE_OPTIONS=--max-old-space-size=6144`; Standard-Heap reichte in dieser VM nicht) |
| `lint` | PASS, 0 errors, 227 bestehende warnings |
| `check:exports` | PASS, 2433 Dateien, 0 ohne Aufrufer |
| `check:dead` | PASS |
| `check:deps` | PASS |
| `check:api-schutz` | PASS |
| `check:schema-bezug` | PASS |
| `check:operating-mode` | PASS |
| `build` | PASS |

## Relevante Tests

| Lauf | Ergebnis |
| --- | --- |
| Unit-/Vertragsauswahl SEO, PWA, RP-01, Stay22, Einreise, Konto, TW9, Buchung | 283/283 PASS |
| `lib/ui/oeffentliche-seiten.browser.test.ts` | 15/15 PASS |
| `lib/ui/white-mint-home-workspace-1/browser.test.ts` | 15/15 PASS |
| Organisieren, Premium B/C, TW9-Workspace, Route-Hinweise, Kontoeinstellungen, Viator-Harness, Route-Detail | 118/118 PASS |
| `scripts/reiseplan-rp01/nachweis.mjs` | PASS |
| `scripts/po-canvas-r1/token-pruefung.mjs` | PASS |
| `scripts/po-nav-planen-r1/abnahme.mjs` gegen Production | PASS |
| `scripts/po-canvas-r1/nachweis.mjs` gegen Production | 48/48 PASS; UI-Audit-Kontoflächen in Production SKIP, erwartet |
| Integrations-Browser-Matrix | 79 Messungen, 0 FAIL, 0 Provider-Aufrufe |

## Hinweise ohne Produktkorrektur

- Hero 320 px Chromium: `664.390625` vs Ziel `629` (`+35.39 px` / `+5.63 %`). PO-HOLD, unverändert.
- Hero 320 px WebKit: `660` vs Ziel `629`. Ebenfalls unverändert dokumentiert.
- `scripts/stay22-browser.mjs` sucht «Hotelsterne» ohne «Lage und Filter» zu öffnen. Die Fläche selbst ist da; der gepflegte Premium-C-Test und der Integrations-Smoke sind grün. Kein Produktcode geändert.
- `scripts/po-home-r1/nachweis.mjs` wurde nicht gegen den Arbeitsbaum geschrieben, damit die Slice-A-Evidence-Blobs unverändert bleiben. Die Startseite ist in der Integrationsmatrix gemessen.
