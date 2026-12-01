# Unsplash Production-Budget, BG1-Nachfolger

Stand: 1. Dezember 2026, Korrektur zu #1329. PO-Gesamtfreigabe für die technische Vorbereitung. Nicht angewendet. Keine gehostete Installation in diesem Entwurf.

Dieses Paket bereitet die Production-Installation des bereits in DEVELOPMENT abgenommenen Pakets `scripts/db/unsplash-budget-1/` vor. Es ändert die vier Dateien dort nicht. Die CI wendet nichts an. Es liegt nicht unter `supabase/migrations`.

## Guard

Maßgeblich ist der Production-Guard V8 aus `scripts/db/official-truth-at-stage3/`, nicht eine verkürzte Erfassung. `anwenden.sql` bricht ab, wenn `catalog_status_v1`, `assert_catalog_v1`, `require_open_v1`, `official_v3_guard_alarm_status_v1` oder `bg1_prod_ch_at_stage3_v8` fehlen oder die Funktionskörper nicht mehr die V8-Pins sind.

Der Nachfolger `official_v3_guard_private.bg1_prod_unsplash_budget_v9` ist append-only. `predecessor_catalog_digest`, `predecessor_baseline_digest`, `source_digest`, `required_generation` und `proof_not_before` werden in der Sitzung aus der V8-Zeile berechnet. Es wird kein Katalogdigest erfunden. `catalog_status_v1()` bleibt der V6-Körper.

`assert_catalog_v1`, `require_open_v1` und der Alarm behalten die historischen Pins und binden den Nachfolger ein. Erlaubt sind nur die neuen Guard-Objekte und genau fünf `EXECUTE`-Rechte für `service_role` auf die öffentlichen Budget-Funktionen. Schema, drei Tabellen mit `FORCE RLS`, vier Indizes, eine Sequenz, acht Constraints, drei Policies und `ist_dienst()` prüft `guard-ende.sql` und noch einmal `integritaet.sql`.

`integritaet.sql` ist `scripts/db/unsplash-budget-1/nachpruefung.sql` ohne die letzte `COMMIT`-Zeile. Die Development-Datei behält ihr `COMMIT` und wird hier nicht aufgerufen.

Auf der synthetischen V8-Komposition schlägt `assert_catalog_v1()` schon vor diesem Paket mit `P7905` fehl. `guard-assert.sql` bleibt deshalb der letzte Schritt vor `COMMIT`: eine echte Production-Sitzung, in der der Assert vorher besteht, schreibt nur fest, wenn er danach besteht. Die synthetische Prüfung darf diesen Fehler nicht in einen Erfolg umdeuten.

## Reihenfolge, erst nach separatem Release-Go

Dieselbe Sitzung, Rolle `postgres` oder `supabase_admin`. Vorher muss `SELECT official_v3_guard_private.assert_catalog_v1();` bestehen. Frische Production-Vorprüfung bleibt Release 2.

```sh
psql -v ON_ERROR_STOP=1 -f scripts/db/unsplash-budget-production-1/anwenden.sql
```

`anwenden.sql` enthält kein `COMMIT`. Die Sitzung liest das Ergebnis und führt danach `COMMIT` oder `ROLLBACK` aus. Ein Fehler davor nimmt Budget, Nachfolger und die ersetzten Funktionen zusammen zurück.

Rückbau, nur nach separatem Go, eine Transaktion:

```sh
psql -v ON_ERROR_STOP=1 -f scripts/db/unsplash-budget-production-1/rollback.sql
```

Zuerst werden die drei gespeicherten V8-Funktionskörper wiederhergestellt, danach nur die bekannten Unsplash-Objekte entfernt. `official_v3_guard_private` bleibt, wenn andere Objekte darin liegen.

## Geschützte Auslieferung

Ein Wechsel von `UNSPLASH_PRODUCTION_ENABLED` oder einer anderen Vercel-Umgebung gilt erst mit einer neuen Auslieferung. Der geschützte Production-Kandidat ist diese Auslieferung ohne Zuweisung der öffentlichen Domain. Erst nach bestandener Abnahme wird dieselbe Auslieferung veröffentlicht. Der Rückfall ist die vorherige Auslieferung oder eine neue Auslieferung mit ausgeschaltetem Schalter. Sichtbar bleibt das neutrale Motiv. Es gibt keine öffentliche Testroute. Preview bleibt Preview.

Prüfsummen: `checksums.sha256`, jede Datei dieses Pakets ausser der Prüfsummendatei selbst.
