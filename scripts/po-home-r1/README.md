# PO-HOME-R4 – alten Hero-Inhalt wiederherstellen

Nachweise für den Draft-Slice `feat/po-home-r1-20261226`.

Ausgangsbasis: `c9016ecb13e7fce73e254a50da6b67cff2f63bb1` (`main`).
R3-Head vor R4: `92b6c8d06be465c88b80cd2412b417fdbd863955`.
Alte Referenz: `cfab7861c0a9aa4a2f102cadcfedf9c593dc47ac`.

R4 holt den sichtbaren Hero-Inhalt aus `cfab7861` zurück. Die kompakte Bannergrösse aus #1387, die R2-Regeln für 200 % Schrift, die Gastreise-Fortsetzung und die aktuelle Planungstechnik bleiben. Header und Footer aus #1387 bleiben. SEO-Metadaten und JSON-LD bleiben der aktuelle fachliche Stand.

Die historischen R1-, R2- und R3-Originalnachweise liegen in `evidence/archiv-r1-r2-r3.zip`. Zuordnung und Prüfsummen: `evidence/ARCHIV.md`.

## Lauf

Gegen einen lokalen Production-Server, damit die interaktive Beispielreise hydriert:

```bash
PO_HOME_R1_BASE=http://127.0.0.1:3002 node scripts/po-home-r1/nachweis.mjs
PO_HOME_R4_BASE=http://127.0.0.1:3002 PO_HOME_R4_REF=http://127.0.0.1:3001 node scripts/po-home-r1/vergleich.mjs
```

Der Lauf prüft SSR, alten Hero-Inhalt, Suchkarte, Zitrus-Planungsbutton `#DFF47A`, 4 FAQ, JSON-LD, kein «KI», Planungseinstieg, die drei Zustände der Lissabon-Beispielreise, Hell/Dunkel, 1440/1024/390/320 und 200 % Schrift bei 1440/390/320. Der Vergleich legt alte Referenz und R4 bei derselben Breite nebeneinander.
