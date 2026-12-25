# Abo und KI-Testkontingent 1

Datenbank-Kandidat für die Frage, wer eine KI-Anfrage stellen darf. **Nicht angewendet**, weder auf Development noch auf Production. Kein Workflow und kein Skript führt ihn aus. Er liegt deshalb bewusst nicht in `supabase/migrations/`.

| Datei | Zweck | Schreibt |
|---|---|---|
| `install.sql` | Schema `abo_private` mit drei Tabellen und zwei RPCs nur für `service_role`. Idempotent, eine Transaktion. Gibt nichts frei. | ja |
| `nachpruefung.sql` | Bricht ab, wenn Form, Rechte oder Freigabe nicht zusammenpassen. Zeigt Kontingent und Freigabe. | nein |
| `kontingent-setzen.sql` | Ändert das Testkontingent ohne Deploy, bis auf 0. | ja |
| `freigabe.sql` | **Schaltet ein** und schliesst zugleich den bisherigen Weg ohne Konto. | ja |
| `widerruf.sql` | Nimmt die Freigabe zurück. Verbrauch und Abos bleiben. | ja |
| `rollback.sql` | Nimmt genau diese Objekte zurück. Bricht bei Freigabe oder eingetragenem Verbrauch ab. | ja |

Reihenfolge und Bedingungen: [`docs/ABOSYSTEM_SLICE_1_2026-12-24.md`](../../../docs/ABOSYSTEM_SLICE_1_2026-12-24.md).

Wird `public.modell_kontingent_beanspruchen` nach der Freigabe neu angelegt oder erneut für `service_role` freigegeben, ist der alte Weg wieder offen. Danach immer `nachpruefung.sql` ausführen; sie bricht in diesem Fall ab.

Lokaler Nachweis gegen eine kurzlebige PostgreSQL-Instanz, ohne gehostete Datenbank:

```bash
env -u SUPABASE_ACCESS_TOKEN -u SUPABASE_PROJECT_REF \
  node --import ./scripts/server-only-test-register.mjs --import tsx \
  --test lib/abo/ki-kontingent-native.test.ts
```
