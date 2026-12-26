# Stripe-Vorbereitung 3

Lokale Prüfwerkbank für die deaktivierte serverseitige Integration. Kein Anbieteraufruf, keine gehostete Datenbank, keine Aktivierung.

```bash
node scripts/stripe-vorbereitung-3/pruefen.mjs
```

Der Live-Pfad bleibt `PREPARED_DISABLED`. Das SQL-Paket aus Slice 2 bleibt `UNAPPLIED`.

Die Nachweise des R5-Stands `72771b42` liegen unter `evidence/vorher-72771b42/`. Die älteren Stände bleiben unter `evidence/vorher-8e45f1b4/`, `evidence/vorher-4cfe38e9/`, `evidence/vorher-09c16bc3/`, `evidence/vorher-fce8c1be/` und `evidence/vorher-10072a34/`. Die historischen SHA256SUMS-Dateien bleiben unverändert. Relative Archivreferenzen sind in `evidence/ARCHIV_REFERENZEN.md` dokumentiert.
