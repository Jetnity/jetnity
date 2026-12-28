# PLACES-P1 / P1-R1 / P1-R2 / P1-R3 / R3-F1 – isolierte Ortssuche-Diagnose

Reine lokale Nachstellung der `places`-Suche. Keine hosted Datenbank, keine Production-Daten, keine Produktänderung.

## Sicherheit

Der Runner verwendet nur neu angelegte, absolute Arbeits- und Artefaktverzeichnisse mit Modus `0700`. Pfade dürfen nur ASCII-Alphanumerik sowie `/`, `_`, `-` und `.` enthalten. Die Allowlist gilt vor und nach der kanonischen Auflösung. Relative Pfade, Anführungszeichen, Backslash und andere Syntaxzeichen werden vor jeder Seitenwirkung abgelehnt. Existiert ein Ziel bereits, bricht er ab und löscht nichts. Verbindungen gehen nur über genau einen eigenen privaten Unix-Socket des Wegwerf-Clusters. Der Cluster setzt `unix_socket_permissions = 0700`. Geerbte `PG*`- / `DATABASE_URL`-Variablen und persönliche `.pgpass` werden isoliert; libpq-Pfadvariablen zeigen in das eigene Arbeitsverzeichnis. Gestoppt wird nur der selbst gestartete Cluster.

## Voraussetzungen

- PostgreSQL 16 mit `pg_trgm` (`postgresql-contrib`)
- Python 3.12 Standardbibliothek

## Lauf

Zuerst die Negativtests inklusive lokalem PostgreSQL-16-Cluster. R3 und R3-F1 sind Safety-only und starten keinen Benchmark:

```bash
python3 -m py_compile scripts/places-suche-p1/*.py
python3 scripts/places-suche-p1/query_forms.py
python3 scripts/places-suche-p1/test_runner_safety.py
python3 scripts/places-suche-p1/run_diagnosis.py \
  --r3-safety-proof \
  --workdir /tmp/places-suche-p1-r3-f1-<neu> \
  --artifacts /tmp/places-suche-p1-r3-f1-arts-<neu>
```

`--workdir` und `--artifacts` müssen absolut sein, dürfen nicht existieren und müssen `chmod 0700` zulassen. Nach Cluster-Stopp schreibt der Runner `SHA256SUMS`.

Historische R1-/R2-Benchmark-Läufe bleiben dokumentiert, sind für R3 und R3-F1 aber nicht erneut auszuführen.

## Dateien

- `schema.sql` – Tabellen-, Index- und `pg_trgm`-Nachbau
- `generate_catalog.py` – deterministischer synthetischer Katalog
- `query_forms.py` – Rekonstruktion der App-/PostgREST-Filter
- `safety.py` – Allowlist-Pfade, `0700`, Unix-Socket, Umgebungs- und Cluster-Identität
- `run_diagnosis.py` – Wegwerf-Cluster, R1-A/B, R2-Parallel-A/B, R3/R3-F1-Safety-Nachweis
- `test_runner_safety.py` – Negativtests der Schutzmechanismen
