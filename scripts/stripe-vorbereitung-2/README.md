# Stripe-Vorbereitung 2

Lokale Prüfwerkbank für den dauerhaften Ereignis- und Zuordnungsvertrag. Kein Anbieteraufruf, keine gehostete Datenbank, keine Aktivierung.

```bash
node scripts/stripe-vorbereitung-2/pruefen.mjs
```

Das SQL-Paket liegt unter `scripts/db/stripe-ereignisvertrag-1/` und bleibt `UNAPPLIED`.
Die Nachweise des zuvor geprüften Heads `64e1de1b4` bleiben unter `evidence/vorher-64e1de1b4/`.
