# PLACES-P1 / P1-R1 / P1-R2 – isolierte Ortssuche-Diagnose

Reine lokale Nachstellung der `places`-Suche. Keine hosted Datenbank, keine Production-Daten, keine Produktänderung.

## Sicherheit

Der Runner verwendet nur neu angelegte, absolute Arbeits- und Artefaktverzeichnisse. Relative Pfade werden abgelehnt. Existiert ein Ziel bereits, bricht er ab und löscht nichts. Verbindungen gehen nur über den eigenen privaten Unix-Socket des Wegwerf-Clusters. Geerbte `PG*`- / `DATABASE_URL`-Variablen und persönliche `.pgpass` werden isoliert. Gestoppt wird nur der selbst gestartete Cluster.

## Voraussetzungen

- PostgreSQL 16 mit `pg_trgm` (`postgresql-contrib`)
- Python 3.12 Standardbibliothek

## Lauf

Zuerst die Negativtests inklusive lokalem PostgreSQL-16-Cluster, erst danach der Benchmark:

```bash
python3 -m py_compile scripts/places-suche-p1/*.py
python3 scripts/places-suche-p1/query_forms.py
python3 scripts/places-suche-p1/test_runner_safety.py
python3 scripts/places-suche-p1/run_diagnosis.py \
  --r2-parallel \
  --workdir /tmp/places-suche-p1-r2-<neu> \
  --artifacts /opt/cursor/artifacts/places-suche-p1-r2-<neu>
```

`--workdir` und `--artifacts` müssen absolut sein und dürfen nicht existieren. Nach Cluster-Stopp schreibt der Runner `SHA256SUMS`.

## Dateien

- `schema.sql` – Tabellen-, Index- und `pg_trgm`-Nachbau
- `generate_catalog.py` – deterministischer synthetischer Katalog
- `query_forms.py` – Rekonstruktion der App-/PostgREST-Filter
- `safety.py` – absolute Pfade, Unix-Socket, Umgebungs- und Cluster-Identität
- `run_diagnosis.py` – Wegwerf-Cluster, R1-A/B und R2-Parallel-A/B
- `test_runner_safety.py` – Negativtests der Schutzmechanismen
