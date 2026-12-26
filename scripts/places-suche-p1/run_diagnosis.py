#!/usr/bin/env python3
"""PLACES-P1: isolierte lokale Diagnose der Ortssuche.

Startet einen eigenen PostgreSQL-Cluster, lädt synthetische Daten,
misst Baseline und Varianten. Keine hosted DB, keine Production-Daten.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import os
import shutil
import statistics
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

HIER = Path(__file__).resolve().parent
PG_BIN = Path("/usr/lib/postgresql/16/bin")
PORT = 55432
HOST = "127.0.0.1"
DB = "places_p1"

sys.path.insert(0, str(HIER))
from query_forms import (  # noqa: E402
    baseline_sql,
    messarten,
    ort_namensfilter,
    selbstcheck,
    suchklassen,
    variant_materialized_sql,
)


def lauf(cmd: list[str], env: dict[str, str] | None = None, check: bool = True) -> subprocess.CompletedProcess[str]:
    return subprocess.run(cmd, env=env, check=check, text=True, capture_output=True)


def pg_env(pgdata: Path) -> dict[str, str]:
    env = os.environ.copy()
    env["PGHOST"] = HOST
    env["PGPORT"] = str(PORT)
    env["PGDATABASE"] = DB
    env["PGUSER"] = os.environ.get("USER", "ubuntu")
    env["PGDATA"] = str(pgdata)
    return env


def psql(env: dict[str, str], sql: str, db: str | None = None, tuples: bool = False) -> str:
    cmd = [str(PG_BIN / "psql"), "-v", "ON_ERROR_STOP=1", "-X", "-q"]
    if tuples:
        cmd.extend(["-A", "-t"])
    if db:
        cmd.extend(["-d", db])
    cmd.extend(["-c", sql])
    ergebnis = lauf(cmd, env=env)
    return ergebnis.stdout


def psql_file(env: dict[str, str], pfad: Path) -> None:
    lauf([str(PG_BIN / "psql"), "-v", "ON_ERROR_STOP=1", "-X", "-q", "-d", DB, "-f", str(pfad)], env=env)


def cluster_starten(pgdata: Path, log: Path) -> None:
    if pgdata.exists():
        lauf([str(PG_BIN / "pg_ctl"), "-D", str(pgdata), "-m", "fast", "stop"], check=False)
        shutil.rmtree(pgdata)
    pgdata.parent.mkdir(parents=True, exist_ok=True)
    lauf([
        str(PG_BIN / "initdb"),
        "-D", str(pgdata),
        "--locale=C.UTF-8",
        "--encoding=UTF8",
        "--auth=trust",
        "--username", os.environ.get("USER", "ubuntu"),
    ])
    conf = pgdata / "postgresql.conf"
    with conf.open("a", encoding="utf-8") as fh:
        fh.write(
            "\n# PLACES-P1 isolierte Diagnose\n"
            f"port = {PORT}\n"
            "listen_addresses = '127.0.0.1'\n"
            f"unix_socket_directories = '{pgdata.parent}'\n"
            "shared_buffers = 256MB\n"
            "work_mem = 16MB\n"
            "maintenance_work_mem = 256MB\n"
            "effective_cache_size = 1GB\n"
            "max_connections = 40\n"
            "autovacuum = off\n"
            "fsync = off\n"
            "full_page_writes = off\n"
            "synchronous_commit = off\n"
            "statement_timeout = 0\n"
        )
    start = lauf([str(PG_BIN / "pg_ctl"), "-D", str(pgdata), "-l", str(log), "-w", "start"], check=False)
    if start.returncode != 0:
        raise RuntimeError(f"pg_ctl start failed:\n{start.stderr}\n{log.read_text(encoding='utf-8') if log.exists() else ''}")


def cluster_stoppen(pgdata: Path) -> None:
    lauf([str(PG_BIN / "pg_ctl"), "-D", str(pgdata), "-m", "fast", "stop"], check=False)


def percentile(werte: list[float], p: float) -> float:
    if not werte:
        return float("nan")
    geordnet = sorted(werte)
    if len(geordnet) == 1:
        return geordnet[0]
    k = (len(geordnet) - 1) * p
    f = int(k)
    c = min(f + 1, len(geordnet) - 1)
    if f == c:
        return geordnet[f]
    return geordnet[f] + (geordnet[c] - geordnet[f]) * (k - f)


def kennzahlen(werte: list[float]) -> dict[str, float]:
    return {
        "n": len(werte),
        "p50_ms": round(percentile(werte, 0.50), 3),
        "p95_ms": round(percentile(werte, 0.95), 3),
        "max_ms": round(max(werte), 3) if werte else float("nan"),
        "min_ms": round(min(werte), 3) if werte else float("nan"),
        "mean_ms": round(statistics.fmean(werte), 3) if werte else float("nan"),
    }


def query_ids(env: dict[str, str], sql: str) -> list[str]:
    # Unterabfrage behält ORDER BY/LIMIT der Originalform.
    out = psql(env, f"SELECT id FROM ({sql}) AS q", tuples=True)
    return [zeile for zeile in out.splitlines() if zeile]


def zeit_query(env: dict[str, str], sql: str) -> float:
    start = time.perf_counter()
    psql(env, sql, tuples=True)
    return (time.perf_counter() - start) * 1000.0


def explain(env: dict[str, str], sql: str) -> str:
    return psql(env, f"EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT) {sql}")


def plan_kurz(plan: str) -> dict[str, str | float | None]:
    dauer = None
    planzeit = None
    knoten = None
    index = None
    for zeile in plan.splitlines():
        if zeile.startswith("Execution Time:"):
            dauer = float(zeile.split(":")[1].replace("ms", "").strip())
        elif zeile.startswith("Planning Time:"):
            planzeit = float(zeile.split(":")[1].replace("ms", "").strip())
        elif knoten is None and ("Seq Scan" in zeile or "Index Scan" in zeile or "Bitmap" in zeile or "Sort" in zeile):
            knoten = zeile.strip()
        if index is None and "Index Scan using " in zeile:
            index = zeile.split("Index Scan using ", 1)[1].split()[0]
        if index is None and "Bitmap Index Scan on " in zeile:
            index = zeile.split("Bitmap Index Scan on ", 1)[1].split()[0]
        if index is None and "Index Only Scan using " in zeile:
            index = zeile.split("Index Only Scan using ", 1)[1].split()[0]
    return {
        "execution_ms": dauer,
        "planning_ms": planzeit,
        "first_scan_node": knoten,
        "index": index,
        "uses_population_idx": "places_population_id_idx" in plan,
        "uses_name_trgm": "places_name_trgm" in plan,
        "uses_keywords_trgm": "places_keywords_trgm" in plan,
        "seq_scan_places": "Seq Scan on places" in plan,
    }


def messen_serie(env: dict[str, str], sql: str, n: int, warmup: int) -> list[float]:
    for _ in range(warmup):
        zeit_query(env, sql)
    return [zeit_query(env, sql) for _ in range(n)]


def messen_parallel(env: dict[str, str], sql: str, clients: int, runden: int) -> list[float]:
    werte: list[float] = []

    def einmal() -> float:
        return zeit_query(env, sql)

    for _ in range(runden):
        with ThreadPoolExecutor(max_workers=clients) as pool:
            futs = [pool.submit(einmal) for _ in range(clients)]
            for fut in as_completed(futs):
                werte.append(fut.result())
    return werte


def katalog_lesen(env: dict[str, str]) -> dict:
    sql = """
    SELECT json_build_object(
      'rows', (SELECT count(*) FROM public.places),
      'by_typ', (SELECT json_object_agg(typ, n) FROM (SELECT typ, count(*) n FROM public.places GROUP BY typ) s),
      'table_bytes', pg_relation_size('public.places'),
      'total_bytes', pg_total_relation_size('public.places'),
      'indexes', (
        SELECT json_agg(json_build_object(
          'name', c.relname,
          'bytes', pg_relation_size(c.oid),
          'def', pg_get_indexdef(c.oid)
        ) ORDER BY c.relname)
        FROM pg_index i
        JOIN pg_class c ON c.oid = i.indexrelid
        WHERE i.indrelid = 'public.places'::regclass
      ),
      'pg_trgm', (SELECT extversion FROM pg_extension WHERE extname = 'pg_trgm')
    );
    """
    return json.loads(psql(env, sql, tuples=True).strip())


def index_nutzung(env: dict[str, str]) -> list[dict]:
    sql = """
    SELECT json_agg(json_build_object(
      'index', indexrelname,
      'idx_scan', idx_scan,
      'idx_tup_read', idx_tup_read,
      'idx_tup_fetch', idx_tup_fetch
    ) ORDER BY indexrelname)
    FROM pg_stat_user_indexes
    WHERE relname = 'places';
    """
    roh = psql(env, sql, tuples=True).strip()
    return json.loads(roh) if roh else []


def sha256_datei(pfad: Path) -> str:
    h = hashlib.sha256()
    with pfad.open("rb") as fh:
        for block in iter(lambda: fh.read(1024 * 1024), b""):
            h.update(block)
    return h.hexdigest()


def timeout_probe(env: dict[str, str], sql: str) -> dict:
    start = time.perf_counter()
    try:
        psql(env, f"SET statement_timeout = '3s'; {sql}")
        return {"timeout": False, "ms": round((time.perf_counter() - start) * 1000.0, 3), "sqlstate": None}
    except subprocess.CalledProcessError as exc:
        text = (exc.stderr or "") + (exc.stdout or "")
        return {
            "timeout": "57014" in text or "statement timeout" in text,
            "ms": round((time.perf_counter() - start) * 1000.0, 3),
            "sqlstate": "57014" if "57014" in text or "statement timeout" in text else "error",
            "stderr": text[-500:],
        }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--workdir", default="/tmp/places-suche-p1")
    parser.add_argument("--artifacts", default="/opt/cursor/artifacts/places-suche-p1")
    parser.add_argument("--serial-n", type=int, default=15)
    parser.add_argument("--warmup", type=int, default=3)
    parser.add_argument("--parallel-rounds", type=int, default=4)
    args = parser.parse_args()

    selbstcheck()
    assert ort_namensfilter("Thailand") and 'name.ilike."Thailand%"' in ort_namensfilter("Thailand")

    work = Path(args.workdir)
    artifacts = Path(args.artifacts)
    artifacts.mkdir(parents=True, exist_ok=True)
    (artifacts / "explain").mkdir(exist_ok=True)
    (artifacts / "logs").mkdir(exist_ok=True)
    pgdata = work / "pgdata"
    log = artifacts / "logs" / "postgres.log"
    csv_pfad = work / "places_synth.csv"

    meta = {
        "auftrag": "PLACES-P1",
        "postgres": lauf([str(PG_BIN / "postgres"), "--version"]).stdout.strip(),
        "seed": 20261226,
        "serial_n": args.serial_n,
        "warmup": args.warmup,
        "parallel_rounds": args.parallel_rounds,
        "host": HOST,
        "port": PORT,
        "hinweis": "Nur lokaler isolierter Cluster. Keine hosted DB.",
    }
    (artifacts / "run-meta.json").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")

    cluster_starten(pgdata, log)
    env = pg_env(pgdata)
    try:
        psql(env, f"CREATE DATABASE {DB}", db="postgres")
        psql_file(env, HIER / "schema.sql")
        lauf([sys.executable, str(HIER / "generate_catalog.py"), "--out", str(csv_pfad)])
        psql(
            env,
            "\\copy public.places (id, source, source_id, name, typ, country, country_code, region, lat, lon, iata, keywords, updated_at, population, feature_code) "
            f"FROM '{csv_pfad}' WITH (FORMAT csv, HEADER true, NULL '')",
        )

        katalog_ohne_analyze = katalog_lesen(env)
        (artifacts / "catalog-before-analyze.json").write_text(
            json.dumps(katalog_ohne_analyze, indent=2) + "\n", encoding="utf-8"
        )

        # Phase A: ohne ANALYZE (Planner ohne belastbare Statistik)
        phase_ohne = messen_phase(env, artifacts, "ohne_analyze", args, explain_speichern=True)

        psql(env, "ANALYZE public.places")
        katalog = katalog_lesen(env)
        (artifacts / "catalog-after-analyze.json").write_text(json.dumps(katalog, indent=2) + "\n", encoding="utf-8")

        phase_analyze = messen_phase(env, artifacts, "nach_analyze", args, explain_speichern=True)

        # Statistik-Target erhöhen, nur lokal in der Diagnose-DB
        psql(
            env,
            "ALTER TABLE public.places ALTER COLUMN name SET STATISTICS 1000;"
            "ALTER TABLE public.places ALTER COLUMN keywords SET STATISTICS 1000;"
            "ALTER TABLE public.places ALTER COLUMN population SET STATISTICS 1000;"
            "ANALYZE public.places;",
        )
        phase_stats = messen_phase(env, artifacts, "stats_1000", args, explain_speichern=False)

        # Query-Form-Variante: MATERIALIZED CTE, gleiche Resultate
        phase_mat = messen_phase(
            env, artifacts, "materialized", args, explain_speichern=True, sql_fn=variant_materialized_sql
        )

        aequivalenz = pruefe_aequivalenz(env, artifacts)
        timeouts = timeout_proben(env, artifacts)
        parallel_timeout = timeout_parallel(env, artifacts)
        nutzung = index_nutzung(env)
        (artifacts / "index-usage-after-workload.json").write_text(json.dumps(nutzung, indent=2) + "\n", encoding="utf-8")

        zusammenfassung = {
            "meta": meta,
            "catalog": katalog,
            "ohne_analyze": phase_ohne,
            "nach_analyze": phase_analyze,
            "stats_1000": phase_stats,
            "materialized": phase_mat,
            "equivalence": aequivalenz,
            "timeout_probe_3s": timeouts,
            "timeout_parallel_3s": parallel_timeout,
            "index_usage": nutzung,
        }
        (artifacts / "summary.json").write_text(json.dumps(zusammenfassung, indent=2) + "\n", encoding="utf-8")
        schreibe_tabellen(artifacts, zusammenfassung)
        schreibe_sha256(artifacts)
        print(json.dumps({"ok": True, "rows": katalog["rows"], "artifacts": str(artifacts)}, indent=2))
    finally:
        cluster_stoppen(pgdata)


def sql_fuer(phase: str, art: str, q: str, sql_fn) -> str:
    if sql_fn is not None:
        return sql_fn(art, q)
    return baseline_sql(art, q)


def messen_phase(env, artifacts: Path, phase: str, args, explain_speichern: bool, sql_fn=None) -> dict:
    zeilen = []
    roh_pfad = artifacts / f"latency-{phase}.csv"
    with roh_pfad.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.writer(fh)
        writer.writerow(["phase", "klasse", "q", "art", "modus", "clients", "p50_ms", "p95_ms", "max_ms", "n"])
        for fall in suchklassen():
            for art in messarten():
                try:
                    sql = sql_fuer(phase, art, fall["q"], sql_fn)
                except ValueError:
                    continue
                serial = messen_serie(env, sql, args.serial_n, args.warmup)
                k = kennzahlen(serial)
                writer.writerow([phase, fall["klasse"], fall["q"], art, "serial", 1, k["p50_ms"], k["p95_ms"], k["max_ms"], k["n"]])
                eintrag = {
                    "klasse": fall["klasse"],
                    "q": fall["q"],
                    "art": art,
                    "serial": k,
                    "parallel": {},
                }
                if explain_speichern:
                    plan = explain(env, sql)
                    plan_pfad = artifacts / "explain" / f"{phase}__{art}__{fall['q']}.txt"
                    plan_pfad.write_text(sql + "\n\n" + plan, encoding="utf-8")
                    eintrag["plan"] = plan_kurz(plan)
                # Parallel nur für die teuren/kurzen Fälle und die Keyword-/Namensarten
                if fall["klasse"] in {"sehr_kurz", "kurz", "nicht_treffend", "selten"} and art in {"name", "schluessel", "exakt"}:
                    for clients in (4, 8):
                        parallel = messen_parallel(env, sql, clients, args.parallel_rounds)
                        pk = kennzahlen(parallel)
                        writer.writerow([phase, fall["klasse"], fall["q"], art, "parallel", clients, pk["p50_ms"], pk["p95_ms"], pk["max_ms"], pk["n"]])
                        eintrag["parallel"][str(clients)] = pk
                zeilen.append(eintrag)
                print(
                    f"{phase} {art} {fall['q']}: serial p50={k['p50_ms']} p95={k['p95_ms']} max={k['max_ms']}",
                    flush=True,
                )
    return {"rows": zeilen}


def pruefe_aequivalenz(env, artifacts: Path) -> dict:
    abweichungen = []
    geprueft = 0
    for fall in suchklassen():
        for art in messarten():
            try:
                a = baseline_sql(art, fall["q"])
                b = variant_materialized_sql(art, fall["q"])
            except ValueError:
                continue
            ids_a = query_ids(env, a)
            ids_b = query_ids(env, b)
            geprueft += 1
            if ids_a != ids_b:
                abweichungen.append({
                    "q": fall["q"],
                    "art": art,
                    "baseline": ids_a,
                    "materialized": ids_b,
                })
    bericht = {"checked": geprueft, "mismatches": abweichungen, "equivalent": not abweichungen}
    (artifacts / "equivalence.json").write_text(json.dumps(bericht, indent=2) + "\n", encoding="utf-8")
    return bericht


def timeout_parallel(env, artifacts: Path) -> dict:
    """8 parallele Baseline-Suchen unter 3s statement_timeout, analog Tipp-Burst."""
    sql = baseline_sql("name", "zü")
    clients = 8

    def einmal() -> dict:
        return timeout_probe(env, sql)

    with ThreadPoolExecutor(max_workers=clients) as pool:
        werte = [fut.result() for fut in as_completed([pool.submit(einmal) for _ in range(clients)])]
    bericht = {
        "q": "zü",
        "art": "name",
        "clients": clients,
        "timeouts": sum(1 for w in werte if w.get("timeout")),
        "runs": werte,
        "latency": kennzahlen([w["ms"] for w in werte]),
    }
    (artifacts / "timeout-parallel-3s.json").write_text(json.dumps(bericht, indent=2) + "\n", encoding="utf-8")
    return bericht


def schreibe_sha256(artifacts: Path) -> None:
    zeilen = []
    for pfad in sorted(p for p in artifacts.rglob("*") if p.is_file() and p.name != "SHA256SUMS"):
        rel = pfad.relative_to(artifacts).as_posix()
        zeilen.append(f"{sha256_datei(pfad)}  {rel}")
    (artifacts / "SHA256SUMS").write_text("\n".join(zeilen) + "\n", encoding="utf-8")


def timeout_proben(env, artifacts: Path) -> list[dict]:
    proben = []
    for q, art in (("zü", "schluessel"), ("ja", "schluessel"), ("abcxyz", "name"), ("züt", "schluessel"), ("ja", "name")):
        sql = baseline_sql(art, q)
        ergebnis = timeout_probe(env, sql)
        ergebnis.update({"q": q, "art": art, "form": "baseline"})
        proben.append(ergebnis)
        sql_m = variant_materialized_sql(art, q)
        ergebnis_m = timeout_probe(env, sql_m)
        ergebnis_m.update({"q": q, "art": art, "form": "materialized"})
        proben.append(ergebnis_m)
    (artifacts / "timeout-probe-3s.json").write_text(json.dumps(proben, indent=2) + "\n", encoding="utf-8")
    # statement_timeout zurücksetzen
    return proben


def schreibe_tabellen(artifacts: Path, zusammenfassung: dict) -> None:
    pfad = artifacts / "summary-serial.csv"
    with pfad.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.writer(fh)
        writer.writerow(["phase", "klasse", "q", "art", "p50_ms", "p95_ms", "max_ms", "index", "uses_population_idx", "uses_name_trgm", "uses_keywords_trgm"])
        for phase in ("ohne_analyze", "nach_analyze", "stats_1000", "materialized"):
            for row in zusammenfassung[phase]["rows"]:
                plan = row.get("plan") or {}
                writer.writerow([
                    phase, row["klasse"], row["q"], row["art"],
                    row["serial"]["p50_ms"], row["serial"]["p95_ms"], row["serial"]["max_ms"],
                    plan.get("index"), plan.get("uses_population_idx"), plan.get("uses_name_trgm"), plan.get("uses_keywords_trgm"),
                ])


if __name__ == "__main__":
    main()
