# PO-HOME-R3 – alte Startseite aus dem Quellstand wiederherstellen

Nachweise für den Draft-Slice `feat/po-home-r1-20261226`.

Ausgangsbasis: `c9016ecb13e7fce73e254a50da6b67cff2f63bb1` (`main`).
R2-Head vor R3: `4ac0584af13789976d21eb249f9db1618fa9fbdf`.
Alte Referenz: `cfab7861c0a9aa4a2f102cadcfedf9c593dc47ac`.

R3 stellt die alten Abschnitte zwischen dem neuen Header, dem kompakten Hero und dem neuen Footer aus dem exakten alten Quellcode wieder her. Header, Hero und Footer aus #1387 bleiben. SEO-Metadaten, JSON-LD, Manifest und die aktuelle Hero-Beschreibung bleiben.

Die R1-Originalnachweise liegen unter `evidence/archiv-09adbe81/`.
Die R2-Originalnachweise liegen unter `evidence/archiv-r2-4ac0584af/`.

## Lauf

Gegen einen lokalen Production-Server, damit die interaktive Beispielreise hydriert:

```bash
PO_HOME_R1_BASE=http://127.0.0.1:3002 node scripts/po-home-r1/nachweis.mjs
PO_HOME_R3_BASE=http://127.0.0.1:3002 PO_HOME_R3_REF=http://127.0.0.1:3001 node scripts/po-home-r1/vergleich.mjs
```

Der Lauf prüft SSR, 4 FAQ, JSON-LD, kein «KI», Hero-Kompaktheit, Planungseinstieg, die drei Zustände der Lissabon-Beispielreise, Hell/Dunkel, 1440/1024/390/320 und 200 % Schrift bei 1440/390/320. Der Vergleich legt alte Referenz und R3 bei derselben Breite nebeneinander.
