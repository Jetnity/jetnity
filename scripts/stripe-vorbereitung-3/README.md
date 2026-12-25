# Stripe-Vorbereitung 3

Lokale Prüfwerkbank für die deaktivierte serverseitige Integration. Kein Anbieteraufruf, keine gehostete Datenbank, keine Aktivierung.

```bash
node scripts/stripe-vorbereitung-3/pruefen.mjs
```

Der Live-Pfad bleibt `PREPARED_DISABLED`. Das SQL-Paket aus Slice 2 bleibt `UNAPPLIED`.

Die Nachweise des Ausgangsstands `fce8c1be` liegen unter `evidence/vorher-fce8c1be/`. Der ältere Stand bleibt unter `evidence/vorher-10072a34/`.
