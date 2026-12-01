# Unsplash Production-Budget, BG1-Nachfolger

Stand: 1. Dezember 2026, Korrektur zu #1329. PO-Gesamtfreigabe für die technische Vorbereitung. Nicht angewendet. Keine gehostete Installation in diesem Entwurf.

Dieses Paket bereitet die Production-Installation des bereits in DEVELOPMENT abgenommenen Pakets `scripts/db/unsplash-budget-1/` vor. Es ändert die vier Dateien dort nicht. Die CI wendet nichts an. Es liegt nicht unter `supabase/migrations`.

## Guard

Maßgeblich ist der Production-Guard V8 aus `scripts/db/official-truth-at-stage3/`, nicht eine verkürzte Erfassung. `anwenden.sql` ruft `assert_catalog_v1()` auf, bevor ein Unsplash-Objekt entsteht. Danach bricht `guard-anfang.sql` ab, wenn `catalog_status_v1`, `assert_catalog_v1`, `require_open_v1`, `official_v3_guard_alarm_status_v1` oder `bg1_prod_ch_at_stage3_v8` fehlen oder die Funktionskörper nicht mehr die V8-Pins sind.

Der Nachfolger `official_v3_guard_private.bg1_prod_unsplash_budget_v9` ist append-only. `predecessor_catalog_digest`, `predecessor_baseline_digest`, `source_digest`, `required_generation` und `proof_not_before` werden in der Sitzung berechnet. `required_generation` ist `GREATEST(V8, state_v1.generation) + 1`. `proof_not_before` liegt nach dem V8-Zeitpunkt und nach `state_v1.last_proof_started`. Es wird kein Katalogdigest erfunden. `catalog_status_v1()` bleibt der V6-Körper.

`assert_catalog_v1`, `require_open_v1` und der Alarm behalten die historischen Pins und binden den Nachfolger ein. Die dauerhafte Katalogprüfung vergleicht `required_generation` nicht mit der laufenden `state_v1.generation`. Diese Formel prüft nur die Installation in `guard-ende.sql`: die geschriebene Generation muss `GREATEST(V8, state_v1.generation) + 1` sein und damit über der Generation zum Installationszeitpunkt liegen. Ein später erreichter Vollnachweis macht den Katalog-Assert nicht ungültig. `require_open_v1()` und der Alarm bleiben die Laufzeitsperre, bis ein frischer abgeschlossener Vollnachweis die verlangte Generation erreicht. Erlaubt sind nur die neuen Guard-Objekte und genau fünf `EXECUTE`-Rechte für `service_role`. Schema, drei Tabellen mit `FORCE RLS`, vier Indizes, eine Sequenz, acht Constraints, drei Policies und `ist_dienst()` prüft `guard-ende.sql` und noch einmal `integritaet.sql`.

`integritaet.sql` ist `scripts/db/unsplash-budget-1/nachpruefung.sql` ohne die letzte `COMMIT`-Zeile. Die Development-Datei behält ihr `COMMIT` und wird hier nicht aufgerufen.

## Reihenfolge, erst nach separatem Release-Go

Dieselbe Datei ist die ganze Transaktion. `psql -f` beendet die Sitzung; ein `COMMIT` danach in einer neuen Sitzung trifft die Transaktion nicht mehr. Nicht `psql -1` verwenden, die Datei hat `BEGIN` und `COMMIT`. Rolle `postgres` oder `supabase_admin`. Frische Production-Vorprüfung bleibt Release 2: dort muss der V8-Assert schon bestehen. Schlägt er fehl, schreibt diese Datei nichts fest.

```sh
psql -v ON_ERROR_STOP=1 -f scripts/db/unsplash-budget-production-1/anwenden.sql
```

Rückbau, nur nach separatem Go, nur solange genau dieser V9-Zustand aktiv ist. Ein späterer Guard mit höherer `required_generation`, ein anderer Funktionskörper oder ein anderer Katalog bricht ab und lässt V9 stehen. Die gespeicherten V8-Körper werden mit `pg_get_functiondef` verglichen, der Katalog mit `vorgaenger_katalog`, und `assert_catalog_v1()` muss als wiederhergestellter V8-Assert bestehen, bevor `COMMIT` läuft. Wiederherstellung und Löschen sind zwei Statements derselben Transaktion: der V9-Plan wird am Ende des ersten Statements freigegeben, solange die Tabelle noch existiert. `DISCARD PLANS` verwirft danach Pläne der gelöschten Relation.

```sh
psql -v ON_ERROR_STOP=1 -f scripts/db/unsplash-budget-production-1/rollback.sql
```

`official_v3_guard_private` bleibt, wenn andere Objekte darin liegen.

Die synthetische Komposition beweist den Abbruch des unveränderten Pakets mit `P7905`. Der positive Übergang mit Assert, `COMMIT`, Readback, frischem Vollnachweis und Rückbau liegt in `scripts/db/unsplash-budget-test-komposition/` und ist kein Production-Katalog. Dort werden nur installationslokale Digests eingesetzt. `vollnachweis.sql` schreibt eine abgeschlossene Generation in die bestehenden Spalten; die Fixture enthält `audit_v1` nicht, und eine Schemaänderung würde den Katalog verschieben. Die historischen Pins in diesem Paket bleiben.

## Geschützte Auslieferung

Ein Wechsel von `UNSPLASH_PRODUCTION_ENABLED` gilt erst mit einer neuen Auslieferung. Keine neue kostenpflichtige Schutzfunktion.

Gemessen am 1. Dezember 2026, 23:24 Uhr Zürich, ohne Anmeldung: `https://jetnity-app.vercel.app/` antwortet HTTP 200. Die Deployment-URL der früheren Production-Auslieferung `https://jetnity-34gmxuzgd-jetnity-e1b93c82.vercel.app/` antwortet HTTP 302 auf `https://vercel.com/sso-api`. Dieselbe Umleitung liefert eine Preview-Deployment-URL. Das ist der vorhandene Vercel-Zugangsschutz. Die öffentlichen Aliase `jetnity.com`, `www.jetnity.com` und `jetnity-app.vercel.app` bleiben öffentlich.

Der eingeschaltete Testkandidat ist genau eine neue Auslieferung dieses geprüften Stands, mit dem Schalter an, **ohne** Zuweisung von `jetnity.com`, `www.jetnity.com` oder `jetnity-app.vercel.app`. Vor jeder Prüfung muss die eigene Deployment-URL ohne Anmeldung HTTP 302 auf `vercel.com/sso-api` liefern. Fehlt diese Umleitung, ist der Kandidat **BLOCKED**: nicht veröffentlichen, keine Domain zuweisen, den Schalter nicht auf einer öffentlichen Adresse einschalten, keine zusätzliche Schutzfunktion kaufen.

Erst nach bestandener Abnahme werden die öffentlichen Aliase **derselben** Auslieferung zugewiesen. Der Rückfall ist die vorherige Auslieferung, deren Schalter aus ist: die Aliase bleiben dort oder werden dorthin zurückgelegt. Der Datenbank-Rückfall ist `rollback.sql` aus genau dem V9-Zustand. Sichtbar bleibt bis zur Abnahme das neutrale Motiv. Es gibt keine öffentliche Testroute. Preview bleibt Preview.

Prüfsummen: `checksums.sha256`, jede Datei dieses Pakets ausser der Prüfsummendatei selbst.
