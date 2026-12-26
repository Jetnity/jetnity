# PO-HOME-R1 Prüfprotokoll

Stand: 26.12.2026. Branch `feat/po-home-r1-20261226`. Ausgangsbasis `c9016ecb13e7fce73e254a50da6b67cff2f63bb1`.

## Umsetzung

Die in `#1387` entfernten Abschnitte sind wieder auf der Startseite: Produktfenster mit der bestehenden Beispielreise, Unterschied mit Mini-Oberflächen und Werkzeugen, drei Schritte, Vertrauen mit den 11 FAQ. Der kompakte Hero, Header, Footer, Launch-Gate, Indexierung, Unsplash-Quelle und die SEO-Aussagen bleiben.

Die alten Versprechen zu Flugüberwachung, automatischer Umplanung, Erinnerungen und Preisvergleich sind nicht zurückgekehrt. Sichtbare Texte nennen «Jetnity Pro» nur dort, wo der bestehende Planen-Weg das bereits tut; die Startseite selbst verwendet «KI» nicht.

## Prüfungen

- `lib/seo/final-homepage.test.ts`: 19/19 PASS
- White-Mint-Browser-Test inklusive FAQ, 200 % Schrift und Gastreise-Fortsetzung: 86/86 PASS im gemeinsamen Lauf mit SEO-, Manifest-, Bildquellen- und Hero-Vertragstests
- `scripts/po-home-r1/nachweis.mjs` gegen `http://127.0.0.1:3000`: PASS, 8 Läufe (Hell/Dunkel × 1440/1024/390/320), zusätzlich 200 % bei 1440 und 320
- TypeScript: PASS
- Lint: 0 Fehler
- `check:dead`, `check:exports`, `check:deps`, `check:api-schutz`, `check:schema-bezug`, `check:operating-mode`: PASS
- Production-Build: PASS
- SSR: 11 FAQ in `main`, JSON-LD, `noindex, nofollow`, Manifest-Beschreibung unverändert

`docs/ACTIVE_WORK_STATUS.md` ist unverändert, weil parallele Aufträge dieselbe Datei schreiben.
