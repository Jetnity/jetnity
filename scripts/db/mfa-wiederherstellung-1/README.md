# MFA-Wiederherstellung 1

Datenbank-Kandidat für Einmal-Wiederherstellungscodes. **Nicht angewendet**, weder auf Development noch auf Production. Kein Workflow und kein Skript führt ihn aus. Er liegt deshalb bewusst nicht in `supabase/migrations/`.

| Datei | Zweck | Schreibt |
|---|---|---|
| `bestand.sql` | Vor dem Deploy: Zahl der Konten mit 2FA und wie viele davon nur ohne zweiten Faktor angemeldet sind. Braucht `install.sql` nicht. | nein |
| `install.sql` | Schema `mfa_wiederherstellung_private`, drei Tabellen, drei Funktionen nur für den Eigentümer, sechs RPCs nur für `service_role`, eine (`mfa_aal2_durchsetzung`) nur für `anon`. Idempotent, eine Transaktion. Gibt nichts frei. | ja |
| `nachpruefung.sql` | Bricht ab, wenn Form oder Rechte nicht stimmen. | nein |
| `rollout-bereitschaft.sql` | Zeigt Installation, Bereitschaft der Konten und Freigabe getrennt. Keine Kennungen. | nein |
| `freigabe.sql` | **Schaltet die Durchsetzung ein** und gibt die Kennung aus. Bricht ab, wenn etwas fehlt. | ja |
| `widerruf.sql` | Der einzige Weg, die Durchsetzung zu beenden. Trägt den Zeitpunkt ein, löscht nichts. Codes bleiben gültig. | ja |
| `rollback.sql` | Nimmt genau diese Objekte zurück. Alle Codes werden ungültig. Bricht bei bestehender Freigabe ab. | ja |

Reihenfolge: `install.sql` → `nachpruefung.sql` → Schalter Wiederherstellung → `rollout-bereitschaft.sql` → `freigabe.sql` → Kennung als `JETNITY_MFA_AAL2_ENFORCEMENT`. Bedingungen und Rückweg stehen in [`docs/MFA_WIEDERHERSTELLUNG_UND_AAL2_ROLLOUT_2026-12-23.md`](../../../docs/MFA_WIEDERHERSTELLUNG_UND_AAL2_ROLLOUT_2026-12-23.md).

Lokaler Nachweis gegen eine kurzlebige PostgreSQL-16-Instanz, ohne gehostete Datenbank:

```bash
env -u SUPABASE_ACCESS_TOKEN -u SUPABASE_PROJECT_REF \
  node --import ./scripts/server-only-test-register.mjs --import tsx \
  --test lib/auth/wiederherstellung-native.test.ts
```
