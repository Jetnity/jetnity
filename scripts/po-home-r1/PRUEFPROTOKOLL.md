# PO-HOME-R4 Prüfprotokoll

Stand: 26.12.2026. Branch `feat/po-home-r1-20261226`. Ausgangsbasis `c9016ecb13e7fce73e254a50da6b67cff2f63bb1`. R3-Head `92b6c8d06be465c88b80cd2412b417fdbd863955`. Alte Referenz `cfab7861c0a9aa4a2f102cadcfedf9c593dc47ac`.

## Umsetzung

R4.1: Der sichtbare Hero-Inhalt folgt `cfab7861`: Eyebrow, Headline, alter Beschreibungstext, Suchkartenoptik, Zitrus-Planungsbutton `#DFF47A` nur im Startseiten-Hero, Hinweiszeile und drei Zusagen. Die kompakte Bannergrösse aus #1387, die R2-Regeln für 200 % Schrift, die Gastreise-Fortsetzung und `StartzielForm.tsx` bleiben.

R4.2: Geändert sind nur `components/home/HomeHero.tsx`, Hero-Regeln in `styles/startseite.css`, sichtbare Hero-Konstanten in `lib/seo/final-homepage.ts`, der Vertragstest, `lib/home/beispielreise.ts` und `scripts/po-home-r1/**`.

Guardian: Die historischen PNG-Nachweise von R1, R2 und R3 liegen in `evidence/archiv-r1-r2-r3.zip`. Archiv-SHA-256 `3165dce90c4924572398303a7b583610104924b5b3eec9750317a417e5ba062e`. `unzip -t` und interne `SHA256SUMS` sind bestätigt. `lib/home/beispielreise.ts` hatte ausserhalb des künstlichen R3-Tests keine Verwendung mehr und ist entfernt. SEO-Aussagen und sichtbarer PO-Inhalt sind getrennte Verträge.

## Abweichungen vom alten Quellcode

1. Header, kompakte Hero-Proportion und Footer bleiben der Stand aus #1387. Der alte grosse Hero mit `lg:min-h-[640px]` ist nicht wiederhergestellt.
2. `StartzielForm.tsx` bleibt die aktuelle Planungstechnik. Die alte Suchkartenoptik entsteht über `.hs-suchkarte` und den Hero-Kontext.
3. Der Zitrus-Planungsbutton gilt nur im Startseiten-Hero. Globale Primärbuttons bleiben unverändert.
4. Die Gastreise-Fortsetzung «In eigenen Worten beschreiben» / «Deine Reise fortsetzen» bleibt zusätzlich zur alten Hinweiszeile.
5. Das ⓘ bleibt oben rechts, weil `lib/trips/my-trips-premium-hub-ux-1.test.ts` diese Lage festhält.
6. SEO-Metadaten, JSON-LD und Manifest bleiben der aktuelle fachliche Stand. Der sichtbare Hero-Satz ist nicht mehr wortgleich mit der Entity-Beschreibung.
7. Die R2-Hero-Regeln für 200 % Schrift bleiben.
8. `DESIGN_SYSTEM.md` erwähnt `lib/home/beispielreise.ts` weiter. Die Datei liegt ausserhalb des Schreibkorridors.
9. `docs/ACTIVE_WORK_STATUS.md` bleibt unverändert, weil parallele Aufträge dieselbe Datei schreiben und der Schreibkorridor sie nicht enthält.

Die wiederhergestellten sichtbaren Texte enthalten Aussagen zu Funktionen, die noch nicht vollständig verfügbar sind. Das ist für den Draft freigegeben und keine technische Bestätigung und keine Production-Freigabe.

## Prüfungen lokal

- `lib/seo/final-homepage.test.ts`: 17/17 PASS
- `lib/ui/white-mint-home-workspace-1/browser.test.ts` und `lib/ui/oeffentliche-seiten.browser.test.ts`: 30/30 PASS, inklusive Hero-Kontrast, dunkle Flächen, CTA im ersten Bildschirm und 200 % Schrift
- `scripts/po-home-r1/nachweis.mjs` gegen Production `http://127.0.0.1:3002`: PASS, 14 Läufe
- Hero-Knopf gemessen `rgb(223, 244, 122)` / `#DFF47A` in Hell und Dunkel
- Planungseinstieg: Lissabon aus der Liste gewählt, Weiterleitung `/planen?zielId=geonames%3A2267057`
- Vergleich alt/R4 bei 1440, 1024, 390 und 320 px
- TypeScript: PASS
- Lint: 0 Fehler, 227 bestehende Warnungen
- `check:dead`, `check:exports`, `check:deps`, `check:api-schutz`, `check:schema-bezug`, `check:operating-mode`: PASS
- Production-Build: PASS
