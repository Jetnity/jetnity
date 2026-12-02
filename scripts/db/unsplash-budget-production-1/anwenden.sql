-- UNAPPLIED. Eine Transaktion. psql -f beendet die Sitzung; das COMMIT steht
-- deshalb in dieser Datei und nicht danach in einer interaktiven Sitzung.
-- Der V8-Assert läuft vor dem ersten fachlichen Eingriff. Schlägt er fehl,
-- entsteht kein Unsplash-Objekt und es gibt kein COMMIT.
-- Die vier Development-Dateien bleiben unverändert. nachpruefung.sql wird nicht
-- eingebunden: ihr eigenes COMMIT würde die Transaktion vorzeitig schliessen.
-- Dieselbe Prüfung ohne COMMIT liegt in integritaet.sql.
-- Nicht mit psql -1 aufrufen: die Datei hat ihr eigenes BEGIN und COMMIT.
--
--   psql -v ON_ERROR_STOP=1 -f scripts/db/unsplash-budget-production-1/anwenden.sql

\set ON_ERROR_STOP on
BEGIN;
SELECT set_config('jetnity.unsplash_production_install', 'kandidat', true);
SELECT official_v3_guard_private.assert_catalog_v1();
\ir guard-anfang.sql
\ir ../unsplash-budget-1/vorpruefung.sql
\ir ../unsplash-budget-1/install.sql
\ir guard-objekte.sql
\ir guard-ende.sql
\ir integritaet.sql
\ir guard-assert.sql
COMMIT;
