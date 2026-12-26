# PO-HOME-R3 Prüfprotokoll

Stand: 26.12.2026. Branch `feat/po-home-r1-20261226`. Ausgangsbasis `c9016ecb13e7fce73e254a50da6b67cff2f63bb1`. R2-Head `4ac0584af13789976d21eb249f9db1618fa9fbdf`. Alte Referenz `cfab7861c0a9aa4a2f102cadcfedf9c593dc47ac`.

## Umsetzung

R3.1: Die acht genannten Komponenten sind byte-gleich aus `cfab7861` übernommen. `HomeFragen.tsx` ist entfernt, weil die alte FAQ wieder in `HomeVertrauen.tsx` liegt. `HomeHero.tsx` ist unverändert.

R3.2: `app/(public)/page.tsx` folgt dem alten Seitenkörper. `styles/startseite.css` behält den kompakten Hero und die R2-Hero-Regeln für 200 % Schrift und übernimmt die alten Inhaltsregeln.

R3.3: Die sichtbaren Konstanten in `lib/seo/final-homepage.ts` folgen dem alten Stand, inklusive der ursprünglichen vier FAQ. Hero-Beschreibung, Metadaten und JSON-LD bleiben der aktuelle fachliche Stand.

Die R1-Evidence liegt unter `evidence/archiv-09adbe81/`. Die R2-Evidence liegt unter `evidence/archiv-r2-4ac0584af/`. Beide Archive stimmen mit ihren `SHA256SUMS`.

## Abweichungen vom alten Quellcode

1. Header, kompakter Hero und Footer bleiben der Stand aus #1387. `HomeHero.tsx` ist nicht der alte grosse Hero.
2. Hero-Beschreibung, Metadaten, JSON-LD und Manifest bleiben der aktuelle fachliche Stand. Die alten SEO-Sätze aus `cfab7861` sind nicht wiederhergestellt.
3. Die R2-Hero-Regeln für 200 % Schrift bleiben, damit der kompakte Hero bei grosser Schrift bedienbar bleibt.
4. Dunkle Darstellung: `.hs-flaeche` und `.hs-knoten` nutzen im alten CSS feste helle Flächen. `styles/startseite.css` setzt dafür dunkle Startseitenregeln, sonst bleiben helle Flächen in der dunklen Darstellung stehen.
5. 200 % Schrift: der alte Abschlussknopf verwendete `overflow-wrap:anywhere` und `min-w-0`. Die Startseite hält Wortumbruch und eine nutzbare Knopffläche. Bei 320 px und 390 px ist der Knopf 168 px hoch und dreizeilig, ohne Überlauf.
6. `lib/home/beispielreise.ts` bleibt im Baum, weil die Datei ausserhalb des Schreibkorridors liegt. Die Startseite verwendet sie nicht mehr. Der Vertragstest hält die Datei erreichbar.
7. `lib/ui/oeffentliche-seiten.browser.test.ts` erwartete noch die R1-Überschrift «So sieht deine Reise in Jetnity aus». Ohne die ersetzte Startseiten-Erwartung wäre die Pflicht-CI rot. Kontrast-, Overflow- und Gliederungsprüfungen sind unverändert.
8. Der Footer behält den Link «Häufige Fragen» auf `/#fragen`. Die alte FAQ-Überschrift lautet «Gut zu wissen, bevor es losgeht.»
9. `docs/ACTIVE_WORK_STATUS.md` und `DESIGN_SYSTEM.md` sind unverändert, weil der Schreibkorridor sie nicht enthält.

Die wiederhergestellten sichtbaren Texte enthalten Aussagen zu Funktionen, die noch nicht vollständig verfügbar sind. Das ist für den Draft freigegeben und keine technische Bestätigung und keine Production-Freigabe.

## Prüfungen lokal

- `lib/seo/final-homepage.test.ts`: 16/16 PASS
- `lib/ui/white-mint-home-workspace-1/browser.test.ts`: 15/15 PASS, inklusive 200 % Schrift bei 320 und 1440
- `lib/ui/oeffentliche-seiten.browser.test.ts`: 15/15 PASS
- `scripts/po-home-r1/nachweis.mjs` gegen Production `http://127.0.0.1:3002`: PASS, 14 Läufe
- Drei Zustände der Beispielreise: Dein Plan, Flugänderung, Jetnity passt an
- Vergleich alt/R3 bei 1440, 1024, 390 und 320 px
- TypeScript: PASS
- Lint: 0 Fehler, 227 bestehende Warnungen
- `check:dead`, `check:exports`, `check:deps`, `check:api-schutz`, `check:schema-bezug`, `check:operating-mode`: PASS
- Production-Build (`NODE_OPTIONS=--max-old-space-size=6144 npm run build`): PASS
- `docs/ACTIVE_WORK_STATUS.md` ist unverändert, weil parallele Aufträge dieselbe Datei schreiben und der Schreibkorridor sie nicht enthält.
