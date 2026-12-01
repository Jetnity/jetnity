# Unsplash Production-Budget, BG1-Nachfolger

Stand: 1. Dezember 2026. PO-Gesamtfreigabe für die technische Vorbereitung. Nicht angewendet.

Dieses Paket bereitet die Production-Installation des bereits in DEVELOPMENT abgenommenen Pakets `scripts/db/unsplash-budget-1/` vor. Es ändert die vier Dateien dort nicht. Die CI wendet nichts an. Es liegt nicht unter `supabase/migrations`. Release & Production 2 installiert es später, nicht dieser Entwurf.

## Was BG1 tatsächlich sieht

`official_v3_guard_private.catalog_status_v1()` in der V6-Fassung listet `unsplash_budget_private` nicht unter den Schemas und die fünf öffentlichen Funktionen nicht in der öffentlichen Namensliste. Deshalb erfasst BG1 von diesem Paket nur neue `shared:`-Abhängigkeiten auf geschützte Rollen.

Sichtbar und erlaubt sind genau fünf: `EXECUTE` für `service_role` auf

- `public.unsplash_budget_reservieren()`
- `public.unsplash_budget_freigeben()`
- `public.unsplash_budget_sperren(integer, uuid)`
- `public.unsplash_budget_darf_senden()`
- `public.unsplash_budget_sendung_schliessen(uuid)`

Nicht in dieser Erfassung, aber vom Nachfolger trotzdem gezählt und bei Abweichung abgelehnt:

| Bestand | Soll |
| --- | ---: |
| privates Schema | 1 |
| Tabellen mit `FORCE RLS` | 3 |
| Indizes | 4 |
| Sequenz | 1 |
| Constraints | 8 |
| Policies | 3 |
| private Funktion `ist_dienst()` | 1 |

Eine weitere Tabelle, ein weiteres Recht oder eine geänderte bestehende Katalogzeile ist `UNSPLASH_BG1_FREMDE_ABWEICHUNG` oder `UNSPLASH_BG1_BESTAND`. Der Nachfolger übernimmt keinen ganzen Katalog und keinen erfundenen Production-Digest. Die Digests entstehen in der Installationssitzung aus dem Katalog davor und danach.

`assert_catalog_v1()` wird nicht ersetzt. Stage 3 ist unangewendet, und ein frischer Production-Readback liegt hier nicht vor. Existiert die Funktion, ruft `sollstand.sql` sie am Ende auf. Lehnt sie den Katalog ab, schreibt die Transaktion nicht fest. Die Übernahme in den bestehenden Guard bleibt bei Release & Production 2, in derselben Transaktion.

## Reihenfolge, erst nach separatem Release-Go

Dieselbe Sitzung, Rolle `postgres` oder `supabase_admin`, keine Fixture-Datei:

1. `SELECT official_v3_guard_private.assert_catalog_v1();` muss vorher bestehen.
2. `BEGIN`.
3. `CREATE TEMP TABLE unsplash_bg1_vorher (katalog jsonb) ON COMMIT DROP;`
4. `INSERT INTO unsplash_bg1_vorher SELECT official_v3_guard_private.catalog_status_v1();`
5. `SELECT set_config('jetnity.unsplash_production_install', 'kandidat', true);`
6. `scripts/db/unsplash-budget-1/vorpruefung.sql`
7. `scripts/db/unsplash-budget-1/install.sql` (ihr `BEGIN` fällt in die offene Transaktion, sie hat kein `COMMIT`)
8. `scripts/db/unsplash-budget-production-1/sollstand.sql`
9. `COMMIT` nur, wenn Schritt 8 ohne Fehler durch ist.

`nachpruefung.sql` des Development-Pakets nicht in dieser Transaktion ausführen: ihr eigenes `COMMIT` würde vor dem Guard schliessen. Die Bestandsprüfung steckt in `sollstand.sql`.

Rückbau, nur nach separatem Go: zuerst `rollback.sql` dieses Pakets, danach `scripts/db/unsplash-budget-1/rollback.sql`. Das Guard-Schema bleibt.

`erfassung-fixture.sql` ist nur die isolierte PostgreSQL-17-Prüfung. Sie ersetzt die produktive Erfassung nicht und läuft auf keiner gehosteten Datenbank.

Prüfsummen: `checksums.sha256`.
