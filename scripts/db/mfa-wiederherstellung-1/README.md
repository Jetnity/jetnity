# MFA-Wiederherstellung 1

Datenbank-Kandidat für Einmal-Wiederherstellungscodes. **Nicht angewendet**, weder auf Development noch auf Production. Kein Workflow und kein Skript führt ihn aus. Er liegt deshalb bewusst nicht in `supabase/migrations/`.

| Datei | Zweck | Schreibt |
|---|---|---|
| `install.sql` | Schema `mfa_wiederherstellung_private`, zwei Tabellen, fünf RPCs nur für `service_role`. Idempotent, eine Transaktion. | ja |
| `nachpruefung.sql` | Bricht ab, wenn Form oder Rechte nicht stimmen. | nein |
| `rollout-bereitschaft.sql` | Zählt Konten mit 2FA, mit und ohne gültige Codes. Keine Kennungen. | nein |
| `rollback.sql` | Nimmt genau diese Objekte zurück. Alle Codes werden ungültig. | ja |

Reihenfolge: `install.sql` → `nachpruefung.sql` → Schalter Wiederherstellung → `rollout-bereitschaft.sql` → Schalter Durchsetzung. Bedingungen und Rückweg stehen in [`docs/MFA_WIEDERHERSTELLUNG_UND_AAL2_ROLLOUT_2026-12-23.md`](../../../docs/MFA_WIEDERHERSTELLUNG_UND_AAL2_ROLLOUT_2026-12-23.md).

Lokaler Nachweis gegen eine kurzlebige PostgreSQL-16-Instanz, ohne gehostete Datenbank:

```bash
env -u SUPABASE_ACCESS_TOKEN -u SUPABASE_PROJECT_REF \
  node --import ./scripts/server-only-test-register.mjs --import tsx \
  --test lib/auth/wiederherstellung-native.test.ts
```
