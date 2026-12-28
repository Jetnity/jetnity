# PO-NAV-PLANEN-R1 Nachweis

Isolierte Browserabnahme für die wiederhergestellte Auto-Collapse-Sidebar und die entfernten Trennstriche auf `/planen`.

Voraussetzung: die App läuft unter `http://localhost:3000` (oder `PO_NAV_PLANEN_BASE_URL`).

```bash
PO_NAV_PLANEN_EVIDENCE_DIR=/tmp/po-nav-planen-r1 node scripts/po-nav-planen-r1/abnahme.mjs
```

Der Lauf schreibt `bericht.json` und Screenshots in das Nachweisverzeichnis. Exit 0 nur, wenn alle Abnahmepunkte halten.

Nach einem Mausklick in der Leiste bleibt sie eingeklappt, bis sich der Zeiger bewegt. So bleibt der Inhalt neben der Symbolleiste klickbar. Hell und Dunkel stehen auf Desktop in einer Spalte, damit sie beim Aufklappen nicht die Plätze tauschen.
