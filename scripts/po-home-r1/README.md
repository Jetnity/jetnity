# PO-HOME-R1 – Startseiteninhalt wiederherstellen

Nachweise für den Draft-Slice `feat/po-home-r1-20261226`.

Ausgangsbasis: `c9016ecb13e7fce73e254a50da6b67cff2f63bb1` (`main`).
Vorzustand der entfernten Abschnitte: `f7a7fdff`.

Wiederhergestellt zwischen Header und Footer, ohne Datei-Revert:

- `HomeProduktfenster`
- `HomeUnterschied` mit `HomeMiniUi` und `HomeWerkzeuge`
- `HomeBegleitung`
- `HomeVertrauen` mit den 11 FAQ

Unverändert:

- kompakter Hero aus `#1387`
- Header und Footer
- Launch-Gate und Indexierung
- SEO-Aussagen, Metadaten, JSON-LD, Manifest
- Unsplash als einzige Ortsfotoquelle, Production aus

`docs/ACTIVE_WORK_STATUS.md` bleibt unberührt, weil parallele Aufträge dieselbe Datei schreiben.

## Lauf

Gegen einen lokalen Next-Server:

```bash
PO_HOME_R1_BASE=http://127.0.0.1:3000 node scripts/po-home-r1/nachweis.mjs
```

Der Lauf prüft SSR, 11 FAQ, JSON-LD, kein «KI», Hero-Kompaktheit, Planungseinstieg, Hell/Dunkel, 1440/1024/390/320 und 200 % Schrift. Screenshots und `protokoll.json` liegen unter `scripts/po-home-r1/evidence/`.
