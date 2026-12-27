# WORKSPACE-A-D-INTEGRATION-1 – Integrationsbericht

Auftrag: verbindlicher TL-Auftrag Arbeitsplan Update 14, Schritt 4.
Stand: 27.12.2026. Draft only. Kein Ready, kein Merge nach `main`, kein Production-Deploy, CHF 0.

## Ausgangsbasis

- `origin/main` vor Start: `e14cdfabc550455be0147c3cf0ac73938a8a38d3`
- Branch: `integration/workspace-a-d-20261227`
- Die vier ursprünglichen PR-Branches #1396, #1399, #1397 und #1400 sind unverändert.

## Integrierte Exact-Heads

| Reihenfolge | PR | Slice | Exact-Head |
| --- | --- | --- | --- |
| 1 | #1396 | A PO-HOME-R5 | `31488e75a77a8a38a7c0656f62d583dce4c0b4cd` |
| 2 | #1399 | B PO-NAV-PLANEN-R1 | `5b6e3cb93e56aa0abbcf97371ad0f2b9929b7cb0` |
| 3 | #1397 | C RP-01 | `7f8f5ef28f6d2aad210bf201d1719b98817d42c0` |
| 4 | #1400 | D PO-CANVAS-R1 | `65f92235ab2887484fb0f0f02c39ec58a3f74429` |

Merge-Kette ohne Produktkorrektur:

1. `078a26adf1f5d665fd0f5ff317f7dad2326b3b10` Parents `e14cdfabc` + `31488e75`
2. `647dbaac33cb45069c07f1eaa1c940c6724cbd74` Parents `078a26ad` + `5b6e3cb9`
3. `84a75868bf78958f43b880266eb951a8103b50be` Parents `647dbaac` + `7f8f5ef2`
4. `db421aadab64fbe369ca005c464a55e70b1890f2` Tree `e13d0e58f047202ff89279b76176b0ece3bf92e7` Parents `84a75868` + `65f92235`

Der erste Evidence-Commit ist `72409e129fbeb700d547eb1a606084e8a6d8a07d` und ergänzt nur `scripts/workspace-a-d-integration-1/**`. Der Exact-Head des Draft-PR ist der Branch-Tip nach dem abschliessenden Berichtsnachzug und steht in der PR-Beschreibung.

## Dateikorridor und Blob-Parität

- 97 unterschiedliche Slice-Dateien aus A–D
- 95 Dateien mit unverändertem freigegebenem Blob bzw. Löschstand
- 2 zusammengeführte Testdateien mit allen fachlichen Zusicherungen beider Slices
- zusätzlich nur `scripts/workspace-a-d-integration-1/**`

Nachweis: `nachweise/blob-paritaet.json`. Konfliktprotokoll: `KONFLIKTPROTOKOLL.md`.

Gelöscht durch A und im Integrationsstand ebenfalls gelöscht: `components/home/HomeFragen.tsx`, `components/home/HomeNutzen.tsx`, `lib/home/beispielreise.ts`.

## Abnahmematrix

| Punkt | Ergebnis |
| --- | --- |
| Startseite: alter Inhalt, neuer Header/Footer, kompakter Hero, Zitrus `#DFF47A` | PASS. Chromium 1440 Hero `544`. Knopf `rgb(223, 244, 122)` |
| Farbe Hell `#F2F7F4`, Dunkel `#111514`, Karten/Kontrast | PASS. Canvas-Nachweis 48/48, Tokenprüfung PASS |
| Sidebar 72/240, kein Layout-Shift, Hover, Tastatur, Escape, Touch | PASS bei 1440 und 1920 |
| Planen: beide Trennstriche `0px`, Formular und Gastreise | PASS |
| Reiseplan: Rahmen, «In deiner Reise» auf-/zuklappbar, gruppierte Einträge | PASS. Preise CHF 640 / CHF 200, gebucht vs. geplant |
| Organisieren: fünf Kategorien direkt, kein alter Bestandsblock | PASS |
| Datenintegrität: keine Duplikate, keine Schreiboperation beim Aufklappen, Preise/Buchungsstand unverändert | PASS |
| Regressionen TW9, Stay22, Konto, Einreise, SEO, PWA | PASS in den gepflegten Tests. Stay22 ohne Provider-Aufruf vor der Suche |

## Browser-Matrix

- Viewports 1440, 1024, 390, 320; Sidebar zusätzlich 1920
- Hell und Dunkel
- 200 % Schrift bei 1440, 390, 320
- Chromium und Playwright-WebKit
- Kein horizontaler Überlauf in den gemessenen Läufen
- Keine echten Provider-Aufrufe

Protokoll: `nachweise/browser-matrix.json`. Bilder: `nachweise/bilder/`.

## PO-HOLD Hero 320 px

Unverändert, nicht korrigiert:

- Chromium Hell/Dunkel: `664.390625` vs Ziel `629`, Delta `+35.39 px` / `+5.63 %`
- WebKit Hell/Dunkel: `660` vs Ziel `629`

Der wiederhergestellte Beschreibungstext, der Headline-Umbruch und die drei Zusagen bleiben sichtbar.

## Dokumentationsrestpunkte

Siehe `DOKUMENTATIONSRESTPUNKTE.md`. Nicht im Produktcode oder Design-System geändert.

## Lokale Prüfungen

Siehe `TESTPROTOKOLL.md`. Typecheck, Lint, Build, `check:exports` und die relevanten Tests sind lokal grün.

## Grenzen

Draft. Nicht Ready, nicht mergen, nicht deployen. STOP zur unabhängigen Gesamt-TL-Integrationsabnahme durch Arbeitsplan Update 14.
