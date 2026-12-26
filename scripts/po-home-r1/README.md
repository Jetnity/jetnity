# PO-HOME-R5 – kompakte Hero-Proportionen

Nachweise für den Draft-Slice `feat/po-home-r1-20261226`.

Ausgangsbasis: `c9016ecb13e7fce73e254a50da6b67cff2f63bb1` (`main`).
R4-Head vor R5: `fd6622f4d8563eab837ef3b7b26879ac6570e496`.
Alte Referenz: `cfab7861c0a9aa4a2f102cadcfedf9c593dc47ac`.
Kompakte Bannerreferenz: R3 / `#1387`, Zielhöhen 544 / 544 / 593 / 629 px.

R5 stellt die kompakte Hero-Proportion über Abstände, Innenabstände und responsive Anordnung wieder her. Sichtbarer Hero-Inhalt, Zitrus-Button `#DFF47A` nur im Startseiten-Hero, Gastreise-Fortsetzung und 200-%-Umbruch bleiben.

Die historischen R1-, R2- und R3-Originalnachweise sind in `evidence/ARCHIV.md` mit Archiv-SHA-256 `3165dce90c4924572398303a7b583610104924b5b3eec9750317a417e5ba062e` dokumentiert. Das ZIP liegt nicht mehr im aktuellen Dateibaum.

## Lauf

Gegen einen lokalen Production-Server, damit die interaktive Beispielreise hydriert:

```bash
PO_HOME_R1_BASE=http://127.0.0.1:3002 node scripts/po-home-r1/nachweis.mjs
PO_HOME_R5_BASE=http://127.0.0.1:3002 PO_HOME_R5_REF=http://127.0.0.1:3001 node scripts/po-home-r1/vergleich.mjs
```

Der Lauf prüft SSR, alten Hero-Inhalt, Suchkarte, Zitrus-Planungsbutton `#DFF47A`, 4 FAQ, JSON-LD, kein «KI», Planungseinstieg, die drei Zustände der Lissabon-Beispielreise, Hell/Dunkel, 1440/1024/390/320 und 200 % Schrift bei 1440/390/320. Die Hero-Höhe wird gegen 544 / 593 / 629 px geprüft, nicht gegen eine pauschale 980-px-Grenze. Der Vergleich legt alte Referenz und R5 bei derselben Breite nebeneinander.
