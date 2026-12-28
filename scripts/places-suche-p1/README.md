# PLACES-P1 / P1-R1 – isolierte Ortssuche-Diagnose

Reine lokale Nachstellung der `places`-Suche. Keine hosted Datenbank, keine Production-Daten, keine Produktänderung.

## Sicherheit

Der Runner verwendet nur neu angelegte Arbeits- und Artefaktverzeichnisse. Existiert ein Ziel bereits, bricht er ab und löscht nichts. Verbindungen gehen nur über den eigenen Unix-Socket des Wegwerf-Clusters. Geerbte `PG*`-/`DATABASE_URL`-Variablen werden entfernt. Gestoppt wird nur der selbst gestartete Cluster.

## Voraussetzungen

- PostgreSQL 16 mit `pg_trgm` (`postgresql-contrib`)
- Python 3.12 Standardbibliothek

## Lauf

Zuerst die Negativtests, erst danach der Benchmark:

```bash
python3 -m py_compile scripts/places-suche-p1/*.py
python3 scripts/places-suche-p1/query_forms.py
python3 scripts/places-suche-p1/test_runner_safety.py
python3 scripts/places-suche-p1/run_diagnosis.py \
  --workdir /tmp/places-suche-p1-r1-<neu> \
  --artifacts /opt/cursor/artifacts/places-suche-p1-r1-<neu>
```

`--workdir` und `--artifacts` müssen fehlen. Nach Cluster-Stopp schreibt der Runner `SHA256SUMS`.

## Dateien

- `schema.sql` – Tabellen-, Index- und `pg_trgm`-Nachbau
- `generate_catalog.py` – deterministischer synthetischer Katalog
- `query_forms.py` – Rekonstruktion der App-/PostgREST-Filter
- `safety.py` – Verzeichnis-, Umgebungs- und Cluster-Identitätsgrenzen
- `run_diagnosis.py` – Wegwerf-Cluster, kontrollierter A/B-Lauf
- `test_runner_safety.py` – Negativtests der Schutzmechanismen
