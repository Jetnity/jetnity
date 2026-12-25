# Stripe-Vorbereitung 2

Lokale Prüfwerkbank für den dauerhaften Ereignis- und Zuordnungsvertrag. Kein Anbieteraufruf, keine gehostete Datenbank, keine Aktivierung.

```bash
node scripts/stripe-vorbereitung-2/pruefen.mjs
```

Das SQL-Paket liegt unter `scripts/db/stripe-ereignisvertrag-1/` und bleibt `UNAPPLIED`.
Die Nachweise des zuvor geprüften Heads `ee8d3afa` bleiben unter `evidence/vorher-ee8d3afa/`. Die älteren Stände bleiben unter `evidence/vorher-144b65a0b/` und `evidence/vorher-64e1de1b4/`.
