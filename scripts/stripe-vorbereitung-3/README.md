# Stripe-Vorbereitung 3

Lokale Prüfwerkbank für die deaktivierte serverseitige Integration. Kein Anbieteraufruf, keine gehostete Datenbank, keine Aktivierung.

```bash
node scripts/stripe-vorbereitung-3/pruefen.mjs
```

Der Live-Pfad bleibt `PREPARED_DISABLED`. Das SQL-Paket aus Slice 2 bleibt `UNAPPLIED`.

Die Nachweise des Ausgangsstands `10072a34` liegen unter `evidence/vorher-10072a34/`.
