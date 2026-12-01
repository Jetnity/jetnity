-- UNAPPLIED. Eine Transaktion, kein COMMIT.
-- Vorher muss der Production-Guard V8 stehen und assert_catalog_v1 bestehen.
-- Fehlt er, bricht guard-anfang.sql ab, bevor ein Unsplash-Objekt entsteht.
-- Die vier Development-Dateien bleiben unverändert. nachpruefung.sql wird nicht
-- eingebunden: ihr eigenes COMMIT würde die Transaktion vorzeitig schliessen.
-- Dieselbe Prüfung ohne COMMIT liegt in integritaet.sql.
--
--   psql -v ON_ERROR_STOP=1 -f anwenden.sql
--   -- Ergebnis lesen, dann in derselben Sitzung COMMIT oder ROLLBACK.

\set ON_ERROR_STOP on
BEGIN;
SELECT set_config('jetnity.unsplash_production_install', 'kandidat', true);
\ir guard-anfang.sql
\ir ../unsplash-budget-1/vorpruefung.sql
\ir ../unsplash-budget-1/install.sql
\ir guard-objekte.sql
\ir guard-ende.sql
\ir integritaet.sql
\ir guard-assert.sql
