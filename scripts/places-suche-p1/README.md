# PLACES-P1 – isolierte Ortssuche-Diagnose

Reine lokale Nachstellung der `places`-Suche. Keine hosted Datenbank, keine Production-Daten, keine Produktänderung.

## Voraussetzungen

- PostgreSQL 16 mit `pg_trgm` (`postgresql-contrib`)
- Python 3.12 Standardbibliothek
- Schreibrechte auf ein Arbeitsverzeichnis und ein Artefaktverzeichnis

## Lauf

```bash
python3 scripts/places-suche-p1/query_forms.py
python3 scripts/places-suche-p1/run_diagnosis.py \
  --workdir /tmp/places-suche-p1 \
  --artifacts /opt/cursor/artifacts/places-suche-p1
```

Der Lauf startet einen eigenen Cluster auf `127.0.0.1:55432`, lädt 300000 synthetische Zeilen (Seed `20261226`) und schreibt Messwerte, `EXPLAIN (ANALYZE, BUFFERS)` und den Äquivalenzbericht in das Artefaktverzeichnis.

## Dateien

- `schema.sql` – Tabellen-, Index- und `pg_trgm`-Nachbau aus den Places-Migrationen
- `generate_catalog.py` – deterministischer synthetischer Katalog
- `query_forms.py` – Rekonstruktion der App-/PostgREST-Filter und SQL-Form
- `run_diagnosis.py` – Cluster, Laden, Messung, Varianten, Äquivalenz
