# PO-HOME-R5 Prüfprotokoll

Stand: 26.12.2026. Branch `feat/po-home-r1-20261226`. Ausgangsbasis `c9016ecb13e7fce73e254a50da6b67cff2f63bb1`. R4-Head `fd6622f4d8563eab837ef3b7b26879ac6570e496`. Alte Referenz `cfab7861c0a9aa4a2f102cadcfedf9c593dc47ac`. Kompakte Bannerreferenz R3 / `#1387`.

## Umsetzung

R5 stellt die kompakte Hero-Proportion über Abstände, Innenabstände und responsive Anordnung wieder her. Sichtbar bleiben Eyebrow, Headline, alter Beschreibungstext, Suchkarte, Zitrus-Planungsbutton `#DFF47A` nur im Startseiten-Hero, Hinweiszeile, Gastreise-Fortsetzung und die drei Zusagen. `StartzielForm.tsx`, Header, Footer, restliche Startseite und die globale Hintergrundfarbe bleiben unverändert.

Schreibkorridor: `styles/startseite.css`, `scripts/po-home-r1/**`. `components/home/HomeHero.tsx` blieb unverändert, weil die Anordnung über Hero-CSS reicht.

Evidence: Die byte-identischen Paare `light-*.png` / `r4-*.png` sind entfernt. Das historische ZIP ist aus dem aktuellen Dateibaum entfernt. Archiv-SHA-256 `3165dce90c4924572398303a7b583610104924b5b3eec9750317a417e5ba062e` bleibt in `evidence/ARCHIV.md`.

## Hero-Höhen, CSS-Pixel, 100 % Schrift

| Breite | Referenz | R4 | R5 | Ziel | Delta R5 zu Ziel |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1440 | 544 | 660.69 | 544 | 544 | 0 |
| 1024 | 544 | 660.69 | 544 | 544 | 0 |
| 390 | 592.50 | 803.09 | 592.47 | 593 | −0.53 |
| 320 | 628.86 | 900.64 | 664.39 | 629 | **+35.39** |

Bei 320 px bleibt der Hero **35.39 CSS-Pixel** über dem Ziel 629 px. Ursache: der wiederhergestellte längere Beschreibungstext, der Headline-Umbruch von «Intelligent an einem Ort.» und die drei Zusagen. Inhalt ist vollständig sichtbar, Schrift bleibt lesbar, nichts ist abgeschnitten oder ausgeblendet. Diese Abweichung liegt Sasa zur ausdrücklichen Annahme vor.

Bei 200 % Schrift bleibt vollständiger Umbruch wichtiger als eine feste Bannerhöhe.

## Prüfungen lokal

- `lib/seo/final-homepage.test.ts`: 17/17 PASS
- `lib/ui/white-mint-home-workspace-1/browser.test.ts` und `lib/ui/oeffentliche-seiten.browser.test.ts`: 30/30 PASS, inklusive Hero-Kontrast, CTA im ersten Bildschirm und 200 % Schrift
- `scripts/po-home-r1/nachweis.mjs` gegen Production `http://127.0.0.1:3002`: PASS, 14 Läufe, mit dokumentierter 320-px-Abweichung
- Hero-Knopf gemessen `rgb(223, 244, 122)` / `#DFF47A` in Hell und Dunkel
- Vergleich alt/R5 bei 1440, 1024, 390 und 320 px
- TypeScript: PASS
- Lint: 0 Fehler, 227 bestehende Warnungen
- `check:dead`, `check:exports`, `check:deps`, `check:api-schutz`, `check:schema-bezug`, `check:operating-mode`: PASS
- Production-Build: PASS

`DESIGN_SYSTEM.md` und `docs/ACTIVE_WORK_STATUS.md` bleiben unberührt.
