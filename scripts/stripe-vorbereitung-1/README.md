# Stripe-Vorbereitung 1

Lokale Prüfwerkbank für den Slice `PREPARED_DISABLED`. Kein Netz, keine Stripe-Schlüssel, keine Datenbank.

```bash
node scripts/stripe-vorbereitung-1/pruefen.mjs
```

Die Werkbank führt die isolierten Stripe-Tests und die bestehenden Abo-Anbindungstests aus, prüft die geschützten Dateihashs und schreibt die Protokolle nach `scripts/stripe-vorbereitung-1/evidence/`. Native Abo-Tests ohne lokales PostgreSQL bleiben `NOT_RUN`.
