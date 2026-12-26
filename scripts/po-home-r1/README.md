# PO-HOME-R1/R2 – Startseiteninhalt und Darstellung

Nachweise für den Draft-Slice `feat/po-home-r1-20261226`.

Ausgangsbasis: `c9016ecb13e7fce73e254a50da6b67cff2f63bb1` (`main`).
Vorzustand der entfernten Abschnitte: `f7a7fdff`.

R1 hat die Abschnitte zwischen Header und Footer wiederhergestellt. R2 korrigiert zwei Darstellungsfehler:

- Kostenbeträge der Beispielreise bleiben unumbrochen; das Raster folgt der Behälterbreite.
- Bei 200 % Schrift bleiben Planungsbutton, Beispielreise und Startseiteninhalt lesbar und bedienbar. Die kompakte Hero-Proportion bei 100 % bleibt.

Die R1-Originalnachweise des Head `09adbe816c84b627ad58992e325de865ed0517b2` liegen unter `evidence/archiv-09adbe81/`.

## Lauf

Gegen einen lokalen Next-Server:

```bash
PO_HOME_R1_BASE=http://127.0.0.1:3000 node scripts/po-home-r1/nachweis.mjs
```

Der Lauf prüft SSR, 11 FAQ, JSON-LD, kein «KI», Hero-Kompaktheit, Planungseinstieg, unumbrochene Beispielpreise, Hell/Dunkel, 1440/1024/390/320 und 200 % Schrift bei 1440/390/320. Screenshots und `protokoll.json` liegen unter `scripts/po-home-r1/evidence/`.
