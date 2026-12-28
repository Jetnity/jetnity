#!/usr/bin/env python3
"""PLACES-P1: gehärtete lokale Diagnose. R3 ist Safety-only.

Startet ausschliesslich einen neuen Wegwerf-Cluster. Keine hosted DB.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import os
import statistics
import subprocess
import sys
import time
import uuid
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

HIER = Path(__file__).resolve().parent
PG_BIN = Path("/usr/lib/postgresql/16/bin")
DB = "places_p1"
HOST_ART = "unix"

sys.path.insert(0, str(HIER))
from query_forms import (  # noqa: E402
    baseline_sql,
    messarten,
    ort_namensfilter,
    selbstcheck,
    suchklassen,
    variant_materialized_sql,
)
from safety import (  # noqa: E402
    SafetyError,
    arbeits_und_artefaktverzeichnisse_pruefen,
    cluster_berechtigungen_pruefen,
    cluster_identitaet_pruefen,
    cluster_stoppen_nur_eigen,
    freier_lokaler_port,
    isolierte_pg_umgebung,
    kanonischer_absoluter_pfad,
    modus_0700_setzen_und_pruefen,
    neues_verzeichnis,
    owner_marker_schreiben,
    postmaster_pid_lesen,
    unix_socket_pfad_pruefen,
    verbindung_vor_nutzung_pruefen,
)

_VERBINDUNG: dict[str, Path | int] = {}

PLANNER_SHOWS = (
    "server_version",
    "shared_buffers",
    "work_mem",
    "maintenance_work_mem",
    "effective_cache_size",
    "random_page_cost",
    "seq_page_cost",
    "cpu_tuple_cost",
    "default_statistics_target",
    "enable_seqscan",
    "enable_indexscan",
    "enable_bitmapscan",
    "max_parallel_workers_per_gather",
    "max_parallel_workers",
    "jit",
)


def lauf(cmd: list[str], env: dict[str, str] | None = None, check: bool = True) -> subprocess.CompletedProcess[str]:
    return subprocess.run(cmd, env=env, check=check, text=True, capture_output=True)


def verbindungskontext_setzen(workdir: Path, sock: Path, port: int) -> None:
    _VERBINDUNG["workdir"] = kanonischer_absoluter_pfad(workdir, "Arbeitsverzeichnis")
    _VERBINDUNG["sock"] = unix_socket_pfad_pruefen(sock, workdir)
    _VERBINDUNG["port"] = port


def psql(env: dict[str, str], sql: str, db: str | None = None, tuples: bool = False) -> str:
    if not _VERBINDUNG:
        raise SafetyError("Keine geprüfte Verbindungsumgebung gesetzt")
    verbindung_vor_nutzung_pruefen(
        env,
        Path(_VERBINDUNG["sock"]),
        int(_VERBINDUNG["port"]),
        Path(_VERBINDUNG["workdir"]),
    )
    cmd = [str(PG_BIN / "psql"), "-v", "ON_ERROR_STOP=1", "-X", "-q"]
    if tuples:
        cmd.extend(["-A", "-t"])
    if db:
        cmd.extend(["-d", db])
    cmd.extend(["-c", sql])
    return lauf(cmd, env=env).stdout


def psql_file(env: dict[str, str], pfad: Path) -> None:
    if not _VERBINDUNG:
        raise SafetyError("Keine geprüfte Verbindungsumgebung gesetzt")
    verbindung_vor_nutzung_pruefen(
        env,
        Path(_VERBINDUNG["sock"]),
        int(_VERBINDUNG["port"]),
        Path(_VERBINDUNG["workdir"]),
    )
    lauf([str(PG_BIN / "psql"), "-v", "ON_ERROR_STOP=1", "-X", "-q", "-d", DB, "-f", str(pfad)], env=env)


def sha256_datei(pfad: Path) -> str:
    h = hashlib.sha256()
    with pfad.open("rb") as fh:
        for block in iter(lambda: fh.read(1024 * 1024), b""):
            h.update(block)
    return h.hexdigest()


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


def sql_form(form: str, art: str, q: str) -> str:
    if form == "baseline":
        return baseline_sql(art, q)
    if form == "materialized":
        return variant_materialized_sql(art, q)
    raise ValueError(form)


def query_zeilen(env: dict[str, str], sql: str) -> list[str]:
    out = psql(env, sql, tuples=True)
    return [zeile for zeile in out.splitlines() if zeile]


def query_ids(env: dict[str, str], sql: str) -> list[str]:
    out = psql(env, f"SELECT id FROM ({sql}) AS q", tuples=True)
    return [zeile for zeile in out.splitlines() if zeile]


def zeit_und_zeilen(env: dict[str, str], sql: str) -> tuple[float, int]:
    start = time.perf_counter()
    zeilen = query_zeilen(env, sql)
    return (time.perf_counter() - start) * 1000.0, len(zeilen)


def explain(env: dict[str, str], sql: str) -> str:
    return psql(env, f"EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT) {sql}")


def plan_kurz(plan: str) -> dict[str, str | float | bool | None]:
    dauer = None
    planzeit = None
    index = None
    for zeile in plan.splitlines():
        if zeile.startswith("Execution Time:"):
            dauer = float(zeile.split(":")[1].replace("ms", "").strip())
        elif zeile.startswith("Planning Time:"):
            planzeit = float(zeile.split(":")[1].replace("ms", "").strip())
        if index is None and "Index Scan using " in zeile:
            index = zeile.split("Index Scan using ", 1)[1].split()[0]
        if index is None and "Bitmap Index Scan on " in zeile:
            index = zeile.split("Bitmap Index Scan on ", 1)[1].split()[0]
    return {
        "execution_ms": dauer,
        "planning_ms": planzeit,
        "index": index,
        "uses_population_idx": "places_population_id_idx" in plan,
        "uses_name_trgm": "places_name_trgm" in plan,
        "uses_keywords_trgm": "places_keywords_trgm" in plan,
        "seq_scan_places": "Seq Scan on places" in plan,
    }


def planner_lesen(env: dict[str, str]) -> dict[str, str]:
    werte = {}
    for name in PLANNER_SHOWS:
        werte[name] = psql(env, f"SHOW {name}", tuples=True).strip()
    return werte


def statistik_lesen(env: dict[str, str]) -> list[dict]:
    sql = """
    SELECT json_agg(json_build_object(
      'attname', attname,
      'attstattarget', attstattarget
    ) ORDER BY attname)
    FROM pg_attribute
    WHERE attrelid = 'public.places'::regclass
      AND attname IN ('name', 'keywords', 'population')
      AND NOT attisdropped;
    """
    return json.loads(psql(env, sql, tuples=True).strip())


def cluster_starten(pgdata: Path, sock: Path, log: Path, port: int, run_id: str, user: str) -> int:
    pgdata = kanonischer_absoluter_pfad(pgdata, "pgdata")
    sock = unix_socket_pfad_pruefen(sock, pgdata.parent)
    log = kanonischer_absoluter_pfad(log, "Postgres-Log")
    if pgdata.exists():
        raise SafetyError(f"pgdata existiert bereits und wird nicht angefasst: {pgdata}")
    modus_0700_setzen_und_pruefen(sock, "Socketverzeichnis")
    lauf([
        str(PG_BIN / "initdb"),
        "-D", str(pgdata),
        "--locale=C.UTF-8",
        "--encoding=UTF8",
        "--auth=trust",
        "--username", user,
    ])
    modus_0700_setzen_und_pruefen(pgdata, "PGDATA")
    with (pgdata / "postgresql.conf").open("a", encoding="utf-8") as fh:
        fh.write(
            "\n# PLACES-P1-R3 isolierte Diagnose\n"
            f"port = {port}\n"
            "listen_addresses = ''\n"
            f"unix_socket_directories = '{sock}'\n"
            "unix_socket_permissions = 0700\n"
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
    pid = postmaster_pid_lesen(pgdata)
    owner_marker_schreiben(
        pgdata,
        {
            "run_id": run_id,
            "pid": pid,
            "port": port,
            "socket_dir": str(sock),
            "pgdata": str(pgdata),
        },
    )
    cluster_identitaet_pruefen(pgdata, run_id, erwartete_pid=pid, port=port)
    cluster_berechtigungen_pruefen(pgdata.parent, sock, pgdata, port)
    return pid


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


def safety_env_nachweis(env: dict[str, str], sock: Path, port: int) -> dict:
    nachweis = {
        "PGHOST": env.get("PGHOST"),
        "PGPORT": env.get("PGPORT"),
        "PGUSER": env.get("PGUSER"),
        "PGDATABASE": env.get("PGDATABASE"),
        "PGPASSFILE": env.get("PGPASSFILE"),
        "PGSERVICEFILE": env.get("PGSERVICEFILE"),
        "PGSYSCONFDIR": env.get("PGSYSCONFDIR"),
        "PGSSLROOTCERT": env.get("PGSSLROOTCERT"),
        "PGSSLCERT": env.get("PGSSLCERT"),
        "PGSSLKEY": env.get("PGSSLKEY"),
        "PGSSLCRL": env.get("PGSSLCRL"),
        "PGSSLCRLDIR": env.get("PGSSLCRLDIR"),
        "inherited_cleared": True,
        "socket_dir": str(sock),
        "port": port,
        "host_art": HOST_ART,
        "pghost_absolute": Path(env.get("PGHOST", "")).is_absolute(),
    }
    for name in ("PGPASSWORD", "PGSERVICE", "DATABASE_URL", "PGDATA", "PGHOSTADDR"):
        if name in env:
            nachweis["inherited_cleared"] = False
            nachweis[name] = env[name]
    if env.get("PGPASSFILE") == str(Path.home() / ".pgpass"):
        nachweis["inherited_cleared"] = False
    return nachweis


def raw_schreiben(pfad: Path, satz: dict) -> None:
    with pfad.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(satz, ensure_ascii=False) + "\n")
        fh.flush()
        os.fsync(fh.fileno())


def messen_ab_phase(
    env: dict[str, str],
    artifacts: Path,
    phase: str,
    run_id: str,
    serial_n: int,
    warmup: int,
    parallel_rounds: int,
    pgdata: Path,
    erwartete_pid: int,
    port: int,
) -> dict:
    cluster_identitaet_pruefen(pgdata, run_id, erwartete_pid=erwartete_pid, port=port)
    raw_pfad = artifacts / "raw-measurements.jsonl"
    explain_dir = artifacts / "explain" / phase
    results_dir = artifacts / "results" / phase
    explain_dir.mkdir(parents=True, exist_ok=True)
    results_dir.mkdir(parents=True, exist_ok=True)
    aggregat = []
    serial_csv = artifacts / f"latency-{phase}.csv"
    with serial_csv.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.writer(fh)
        writer.writerow([
            "phase", "klasse", "q", "art", "form", "modus", "clients",
            "p50_ms", "p95_ms", "max_ms", "n",
        ])
        for fall in suchklassen():
            for art in messarten():
                try:
                    sqls = {form: sql_form(form, art, fall["q"]) for form in ("baseline", "materialized")}
                except ValueError:
                    continue
                for form, sql in sqls.items():
                    for i in range(warmup):
                        zeit_und_zeilen(env, sql)
                        raw_schreiben(raw_pfad, {
                            "run_id": run_id,
                            "phase": phase,
                            "klasse": fall["klasse"],
                            "q": fall["q"],
                            "art": art,
                            "form": form,
                            "modus": "warmup",
                            "clients": 1,
                            "client_id": 0,
                            "seq": i,
                            "latency_ms": None,
                            "row_count": None,
                            "recorded": False,
                        })
                serien = {"baseline": [], "materialized": []}
                zeilen_n = {"baseline": None, "materialized": None}
                for i in range(serial_n):
                    reihenfolge = ("baseline", "materialized") if i % 2 == 0 else ("materialized", "baseline")
                    for form in reihenfolge:
                        ms, n_rows = zeit_und_zeilen(env, sqls[form])
                        serien[form].append(ms)
                        zeilen_n[form] = n_rows
                        raw_schreiben(raw_pfad, {
                            "run_id": run_id,
                            "phase": phase,
                            "klasse": fall["klasse"],
                            "q": fall["q"],
                            "art": art,
                            "form": form,
                            "modus": "serial",
                            "clients": 1,
                            "client_id": 0,
                            "seq": i,
                            "order": list(reihenfolge),
                            "latency_ms": round(ms, 3),
                            "row_count": n_rows,
                            "recorded": True,
                        })
                eintrag = {
                    "klasse": fall["klasse"],
                    "q": fall["q"],
                    "art": art,
                    "forms": {},
                }
                for form in ("baseline", "materialized"):
                    k = kennzahlen(serien[form])
                    writer.writerow([
                        phase, fall["klasse"], fall["q"], art, form, "serial", 1,
                        k["p50_ms"], k["p95_ms"], k["max_ms"], k["n"],
                    ])
                    plan = explain(env, sqls[form])
                    (explain_dir / f"{form}__{art}__{fall['q']}.txt").write_text(
                        sqls[form] + "\n\n" + plan, encoding="utf-8"
                    )
                    ids = query_ids(env, sqls[form])
                    (results_dir / f"{form}__{art}__{fall['q']}.json").write_text(
                        json.dumps({"ids": ids, "row_count": len(ids)}, indent=2) + "\n",
                        encoding="utf-8",
                    )
                    eintrag["forms"][form] = {
                        "serial": k,
                        "row_count": zeilen_n[form],
                        "plan": plan_kurz(plan),
                        "parallel": {},
                    }
                    print(
                        f"{phase} {form} {art} {fall['q']}: serial p50={k['p50_ms']} p95={k['p95_ms']} max={k['max_ms']}",
                        flush=True,
                    )
                if fall["klasse"] in {"sehr_kurz", "kurz", "nicht_treffend", "selten"} and art in {"name", "schluessel", "exakt"}:
                    for clients in (4, 8):
                        serien_parallel = {"baseline": [], "materialized": []}
                        for runde in range(parallel_rounds):
                            reihenfolge = ("baseline", "materialized") if runde % 2 == 0 else ("materialized", "baseline")
                            order_label = "A/B" if reihenfolge[0] == "baseline" else "B/A"
                            for form in reihenfolge:
                                def einmal(client_id: int, form=form, sql=sqls[form]) -> tuple[int, float, int]:
                                    ms, n_rows = zeit_und_zeilen(env, sql)
                                    return client_id, ms, n_rows

                                with ThreadPoolExecutor(max_workers=clients) as pool:
                                    futs = [pool.submit(einmal, cid) for cid in range(clients)]
                                    for fut in as_completed(futs):
                                        cid, ms, n_rows = fut.result()
                                        serien_parallel[form].append(ms)
                                        raw_schreiben(raw_pfad, {
                                            "run_id": run_id,
                                            "phase": phase,
                                            "klasse": fall["klasse"],
                                            "q": fall["q"],
                                            "art": art,
                                            "form": form,
                                            "modus": "parallel",
                                            "clients": clients,
                                            "client_id": cid,
                                            "seq": runde,
                                            "round_id": f"{phase}:{art}:{fall['q']}:c{clients}:r{runde}",
                                            "order": order_label,
                                            "order_forms": list(reihenfolge),
                                            "latency_ms": round(ms, 3),
                                            "row_count": n_rows,
                                            "recorded": True,
                                        })
                        for form in ("baseline", "materialized"):
                            pk = kennzahlen(serien_parallel[form])
                            writer.writerow([
                                phase, fall["klasse"], fall["q"], art, form, "parallel", clients,
                                pk["p50_ms"], pk["p95_ms"], pk["max_ms"], pk["n"],
                            ])
                            eintrag["forms"][form]["parallel"][str(clients)] = pk
                aggregat.append(eintrag)
    return {"rows": aggregat}


def aequivalenz_aus_dateien(artifacts: Path, phase: str) -> dict:
    results_dir = artifacts / "results" / phase
    abweichungen = []
    paare = []
    geprueft = 0
    for fall in suchklassen():
        for art in messarten():
            base = results_dir / f"baseline__{art}__{fall['q']}.json"
            mat = results_dir / f"materialized__{art}__{fall['q']}.json"
            if not base.exists() or not mat.exists():
                continue
            ids_a = json.loads(base.read_text(encoding="utf-8"))["ids"]
            ids_b = json.loads(mat.read_text(encoding="utf-8"))["ids"]
            geprueft += 1
            gleich = ids_a == ids_b
            paare.append({
                "q": fall["q"],
                "art": art,
                "equal": gleich,
                "baseline_n": len(ids_a),
                "materialized_n": len(ids_b),
            })
            if not gleich:
                abweichungen.append({"q": fall["q"], "art": art, "baseline": ids_a, "materialized": ids_b})
    bericht = {
        "phase": phase,
        "checked": geprueft,
        "mismatches": abweichungen,
        "equivalent": not abweichungen,
        "pairs": paare,
    }
    (artifacts / f"equivalence-{phase}.json").write_text(json.dumps(bericht, indent=2) + "\n", encoding="utf-8")
    return bericht


def p95_vergleiche(phase_block: dict) -> dict:
    schneller = langsamer = gleich = 0
    details = []
    for row in phase_block["rows"]:
        a = row["forms"]["baseline"]["serial"]["p95_ms"]
        b = row["forms"]["materialized"]["serial"]["p95_ms"]
        if b < a:
            schneller += 1
            richtung = "materialized_schneller"
        elif b > a:
            langsamer += 1
            richtung = "materialized_langsamer"
        else:
            gleich += 1
            richtung = "gleich"
        details.append({
            "q": row["q"],
            "art": row["art"],
            "baseline_p95_ms": a,
            "materialized_p95_ms": b,
            "richtung": richtung,
        })
    return {
        "n": len(details),
        "materialized_schneller": schneller,
        "materialized_langsamer": langsamer,
        "gleich": gleich,
        "details": details,
    }


def land_p95_spannen(phase_block: dict) -> dict:
    werte = {
        "baseline": [],
        "materialized": [],
    }
    for row in phase_block["rows"]:
        if row["art"] != "land":
            continue
        werte["baseline"].append(row["forms"]["baseline"]["serial"]["p95_ms"])
        werte["materialized"].append(row["forms"]["materialized"]["serial"]["p95_ms"])
    def spanne(xs: list[float]) -> dict:
        return {"min": min(xs), "max": max(xs), "n": len(xs)} if xs else {}
    return {"baseline": spanne(werte["baseline"]), "materialized": spanne(werte["materialized"])}


def skript_hashes() -> dict[str, str]:
    hashes = {}
    for pfad in sorted(HIER.iterdir()):
        if pfad.is_file():
            hashes[pfad.name] = sha256_datei(pfad)
    return hashes


def schreibe_sha256(artifacts: Path) -> None:
    zeilen = []
    for pfad in sorted(p for p in artifacts.rglob("*") if p.is_file() and p.name != "SHA256SUMS"):
        rel = pfad.relative_to(artifacts).as_posix()
        zeilen.append(f"{sha256_datei(pfad)}  {rel}")
    ziel = artifacts / "SHA256SUMS"
    ziel.write_text("\n".join(zeilen) + "\n", encoding="utf-8")
    with ziel.open("a", encoding="utf-8") as fh:
        fh.flush()
        os.fsync(fh.fileno())


def safety_check_only(args: argparse.Namespace) -> int:
    work, artifacts = arbeits_und_artefaktverzeichnisse_pruefen(Path(args.workdir), Path(args.artifacts))
    neues_verzeichnis(work)
    neues_verzeichnis(artifacts)
    modus_0700_setzen_und_pruefen(work, "Arbeitsverzeichnis")
    modus_0700_setzen_und_pruefen(artifacts, "Artefaktverzeichnis")
    sock = work / "sock"
    neues_verzeichnis(sock)
    unix_socket_pfad_pruefen(sock, work)
    port = freier_lokaler_port()
    env = isolierte_pg_umgebung(sock, port, os.environ.get("USER", "ubuntu"), DB, workdir=work)
    verbindungskontext_setzen(work, sock, port)
    verbindung_vor_nutzung_pruefen(env, sock, port, work)
    nachweis = safety_env_nachweis(env, sock, port)
    nachweis["permissions"] = {
        "workdir": modus_0700_setzen_und_pruefen(work, "Arbeitsverzeichnis"),
        "artifacts": modus_0700_setzen_und_pruefen(artifacts, "Artefaktverzeichnis"),
        "socket_dir": modus_0700_setzen_und_pruefen(sock, "Socketverzeichnis"),
    }
    (artifacts / "safety-env.json").write_text(json.dumps(nachweis, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"ok": True, "mode": "safety-check-only", "workdir": str(work), "artifacts": str(artifacts)}))
    return 0


def r2_parallel_messen(
    env: dict[str, str],
    artifacts: Path,
    run_id: str,
    warmup: int,
    parallel_rounds: int,
    pgdata: Path,
    pid: int,
    port: int,
) -> dict:
    cluster_identitaet_pruefen(pgdata, run_id, erwartete_pid=pid, port=port)
    raw_pfad = artifacts / "raw-measurements.jsonl"
    phase = "r2_parallel_analyze_default"
    aggregat = []
    csv_pfad = artifacts / "latency-r2-parallel.csv"
    problemklassen = {"sehr_kurz", "kurz"}
    with csv_pfad.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.writer(fh)
        writer.writerow([
            "phase", "klasse", "q", "art", "form", "modus", "clients",
            "p50_ms", "p95_ms", "max_ms", "n",
        ])
        for fall in suchklassen():
            if fall["klasse"] not in problemklassen:
                continue
            for art in ("name", "exakt", "schluessel"):
                sqls = {form: sql_form(form, art, fall["q"]) for form in ("baseline", "materialized")}
                for form, sql in sqls.items():
                    for _ in range(warmup):
                        zeit_und_zeilen(env, sql)
                eintrag = {"klasse": fall["klasse"], "q": fall["q"], "art": art, "forms": {"baseline": {"parallel": {}}, "materialized": {"parallel": {}}}}
                for clients in (4, 8):
                    serien = {"baseline": [], "materialized": []}
                    for runde in range(parallel_rounds):
                        reihenfolge = ("baseline", "materialized") if runde % 2 == 0 else ("materialized", "baseline")
                        order_label = "A/B" if reihenfolge[0] == "baseline" else "B/A"
                        for form in reihenfolge:
                            def einmal(client_id: int, sql=sqls[form]) -> tuple[int, float, int]:
                                ms, n_rows = zeit_und_zeilen(env, sql)
                                return client_id, ms, n_rows

                            with ThreadPoolExecutor(max_workers=clients) as pool:
                                futs = [pool.submit(einmal, cid) for cid in range(clients)]
                                for fut in as_completed(futs):
                                    cid, ms, n_rows = fut.result()
                                    serien[form].append(ms)
                                    raw_schreiben(raw_pfad, {
                                        "run_id": run_id,
                                        "phase": phase,
                                        "klasse": fall["klasse"],
                                        "q": fall["q"],
                                        "art": art,
                                        "form": form,
                                        "modus": "parallel",
                                        "clients": clients,
                                        "client_id": cid,
                                        "seq": runde,
                                        "round_id": f"{phase}:{art}:{fall['q']}:c{clients}:r{runde}",
                                        "order": order_label,
                                        "order_forms": list(reihenfolge),
                                        "latency_ms": round(ms, 3),
                                        "row_count": n_rows,
                                        "recorded": True,
                                    })
                    for form in ("baseline", "materialized"):
                        pk = kennzahlen(serien[form])
                        writer.writerow([
                            phase, fall["klasse"], fall["q"], art, form, "parallel", clients,
                            pk["p50_ms"], pk["p95_ms"], pk["max_ms"], pk["n"],
                        ])
                        eintrag["forms"][form]["parallel"][str(clients)] = pk
                        print(
                            f"{phase} {form} {art} {fall['q']} c{clients}: p50={pk['p50_ms']} p95={pk['p95_ms']} max={pk['max_ms']}",
                            flush=True,
                        )
                aggregat.append(eintrag)
    return {"rows": aggregat}


def r2_parallel_lauf(args: argparse.Namespace) -> int:
    selbstcheck()
    work, artifacts = arbeits_und_artefaktverzeichnisse_pruefen(Path(args.workdir), Path(args.artifacts))
    neues_verzeichnis(work)
    neues_verzeichnis(artifacts)
    (artifacts / "logs").mkdir(mode=0o700)
    modus_0700_setzen_und_pruefen(work, "Arbeitsverzeichnis")
    modus_0700_setzen_und_pruefen(artifacts, "Artefaktverzeichnis")
    modus_0700_setzen_und_pruefen(artifacts / "logs", "Logverzeichnis")

    run_id = f"p1r2-{uuid.uuid4().hex}"
    user = os.environ.get("USER", "ubuntu")
    pgdata = work / "pgdata"
    sock = work / "sock"
    neues_verzeichnis(sock)
    unix_socket_pfad_pruefen(sock, work)
    port = freier_lokaler_port()
    log = artifacts / "logs" / "postgres.log"
    csv_pfad = work / "places_synth.csv"
    env = isolierte_pg_umgebung(sock, port, user, DB, workdir=work)
    verbindungskontext_setzen(work, sock, port)
    nachweis = safety_env_nachweis(env, sock, port)
    (artifacts / "safety-env.json").write_text(json.dumps(nachweis, indent=2) + "\n", encoding="utf-8")

    meta = {
        "auftrag": "PLACES-P1-R2",
        "run_id": run_id,
        "postgres_bin": lauf([str(PG_BIN / "postgres"), "--version"]).stdout.strip(),
        "seed": 20261226,
        "warmup": args.warmup,
        "parallel_rounds": args.parallel_rounds,
        "port": port,
        "socket_dir": str(sock),
        "pgdata": str(pgdata),
        "workdir": str(work),
        "artifacts": str(artifacts),
        "script_sha256": skript_hashes(),
        "scope": "gezielter Parallelbenchmark der Problemklassen sehr_kurz und kurz",
        "parallel_order": "je Runde A/B bei gerader seq, B/A bei ungerader seq; nicht alle Baseline-Runden zuerst",
        "serial_matrix_repeated": False,
        "rounding_note": "Aggregat-Nachrechnung darf um höchstens 0.001 ms von gespeicherten P50/P95/Max abweichen.",
        "hinweis": "Nur lokaler Wegwerf-Cluster. Keine hosted DB. R1-Parallelwerte bleiben historisch.",
    }
    (artifacts / "run-meta.json").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")

    pid = None
    try:
        pid = cluster_starten(pgdata, sock, log, port, run_id, user)
        cluster_identitaet_pruefen(pgdata, run_id, erwartete_pid=pid, port=port)
        admin_env = isolierte_pg_umgebung(sock, port, user, "postgres", workdir=work)
        psql(admin_env, f"CREATE DATABASE {DB}", db="postgres")
        psql_file(env, HIER / "schema.sql")
        lauf([sys.executable, str(HIER / "generate_catalog.py"), "--out", str(csv_pfad)])
        katalog_hash = sha256_datei(csv_pfad)
        (artifacts / "catalog.sha256").write_text(f"{katalog_hash}  places_synth.csv\n", encoding="utf-8")
        (artifacts / "places_synth.csv").write_bytes(csv_pfad.read_bytes())
        psql(
            env,
            "\\copy public.places (id, source, source_id, name, typ, country, country_code, region, lat, lon, iata, keywords, updated_at, population, feature_code) "
            f"FROM '{csv_pfad}' WITH (FORMAT csv, HEADER true, NULL '')",
        )
        psql(env, "ANALYZE public.places")
        (artifacts / "planner-analyze-default.json").write_text(
            json.dumps({"planner": planner_lesen(env), "column_statistics": statistik_lesen(env)}, indent=2) + "\n",
            encoding="utf-8",
        )
        katalog = katalog_lesen(env)
        (artifacts / "catalog-after-analyze.json").write_text(json.dumps(katalog, indent=2) + "\n", encoding="utf-8")
        phase = r2_parallel_messen(
            env, artifacts, run_id, args.warmup, args.parallel_rounds, pgdata, pid, port
        )
        zusammenfassung = {
            "meta": meta,
            "catalog_sha256": katalog_hash,
            "catalog": katalog,
            "r2_parallel_analyze_default": phase,
        }
        (artifacts / "summary.json").write_text(json.dumps(zusammenfassung, indent=2) + "\n", encoding="utf-8")
        print(json.dumps({"ok": True, "run_id": run_id, "rows": katalog["rows"], "artifacts": str(artifacts)}, indent=2))
        return 0
    finally:
        if pid is not None:
            cluster_stoppen_nur_eigen(pgdata, run_id, pid, port)
            (artifacts / "cluster-stop.json").write_text(
                json.dumps({"run_id": run_id, "pid": pid, "stopped": True, "postmaster_pid_present": (pgdata / "postmaster.pid").exists()}, indent=2)
                + "\n",
                encoding="utf-8",
            )


def r3_safety_proof(args: argparse.Namespace) -> int:
    work, artifacts = arbeits_und_artefaktverzeichnisse_pruefen(Path(args.workdir), Path(args.artifacts))
    neues_verzeichnis(work)
    neues_verzeichnis(artifacts)
    (artifacts / "logs").mkdir(mode=0o700)
    modus_0700_setzen_und_pruefen(work, "Arbeitsverzeichnis")
    modus_0700_setzen_und_pruefen(artifacts, "Artefaktverzeichnis")
    modus_0700_setzen_und_pruefen(artifacts / "logs", "Logverzeichnis")
    run_id = f"p1r3-{uuid.uuid4().hex}"
    user = os.environ.get("USER", "ubuntu")
    pgdata = work / "pgdata"
    sock = work / "sock"
    neues_verzeichnis(sock)
    port = freier_lokaler_port()
    log = artifacts / "logs" / "postgres.log"
    env = isolierte_pg_umgebung(sock, port, user, "postgres", workdir=work)
    verbindungskontext_setzen(work, sock, port)
    nachweis = safety_env_nachweis(env, sock, port)
    pid = None
    try:
        pid = cluster_starten(pgdata, sock, log, port, run_id, user)
        rechte = cluster_berechtigungen_pruefen(work, sock, pgdata, port)
        gezeigt = psql(env, "SHOW unix_socket_permissions", db="postgres", tuples=True).strip()
        if gezeigt != "0700":
            raise SafetyError(f"unix_socket_permissions ist {gezeigt}, erwartet 0700")
        version = psql(env, "SHOW server_version", db="postgres", tuples=True).strip()
        nachweis.update({
            "run_id": run_id,
            "pid": pid,
            "unix_socket_permissions": gezeigt,
            "server_version": version,
            "permissions": rechte,
            "script_sha256": skript_hashes(),
        })
        (artifacts / "safety-proof.json").write_text(json.dumps(nachweis, indent=2) + "\n", encoding="utf-8")
        stat_zeilen = []
        for eintrag in rechte.values():
            stat_zeilen.append(str(eintrag["stat"]))
        for extra in (work, sock, pgdata, artifacts, artifacts / "logs"):
            st = os.stat(extra)
            stat_zeilen.append(f"{extra}: mode={oct(st.st_mode & 0o777)} uid={st.st_uid} gid={st.st_gid}")
        sock_datei = sock / f".s.PGSQL.{port}"
        stat_cmd = subprocess.run(
            ["stat", "-c", "%a %A %U %G %n", str(work), str(sock), str(pgdata), str(artifacts), str(sock_datei)],
            check=False,
            text=True,
            capture_output=True,
        )
        if stat_cmd.returncode != 0:
            raise SafetyError(f"stat der Cluster-Pfade fehlgeschlagen:\n{stat_cmd.stderr}")
        (artifacts / "permissions-stat.txt").write_text(
            "\n".join(stat_zeilen) + "\n\n" + stat_cmd.stdout,
            encoding="utf-8",
        )
        print(json.dumps({"ok": True, "mode": "r3-safety-proof", "permissions": rechte}, indent=2))
        return 0
    finally:
        if pid is not None:
            cluster_stoppen_nur_eigen(pgdata, run_id, pid, port)
            (artifacts / "cluster-stop.json").write_text(
                json.dumps({
                    "run_id": run_id,
                    "pid": pid,
                    "stopped": True,
                    "postmaster_pid_present": (pgdata / "postmaster.pid").exists(),
                }, indent=2)
                + "\n",
                encoding="utf-8",
            )


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--workdir", required=True)
    parser.add_argument("--artifacts", required=True)
    parser.add_argument("--serial-n", type=int, default=15)
    parser.add_argument("--warmup", type=int, default=3)
    parser.add_argument("--parallel-rounds", type=int, default=4)
    parser.add_argument("--safety-check-only", action="store_true")
    parser.add_argument("--r2-parallel", action="store_true")
    parser.add_argument("--r3-safety-proof", action="store_true")
    args = parser.parse_args()

    try:
        if args.safety_check_only:
            return safety_check_only(args)
        if args.r3_safety_proof:
            code = r3_safety_proof(args)
        elif args.r2_parallel:
            code = r2_parallel_lauf(args)
        else:
            code = voller_lauf(args)
        artifacts = Path(args.artifacts)
        # Prüfsummen erst nach Cluster-Stopp und geschlossenen Logs.
        if artifacts.is_dir() and (artifacts / "cluster-stop.json").is_file():
            schreibe_sha256(artifacts)
        return code
    except SafetyError as exc:
        print(f"SAFETY ABORT: {exc}", file=sys.stderr)
        return 2


def voller_lauf(args: argparse.Namespace) -> int:
    selbstcheck()
    assert ort_namensfilter("Thailand") and 'name.ilike."Thailand%"' in ort_namensfilter("Thailand")

    work, artifacts = arbeits_und_artefaktverzeichnisse_pruefen(Path(args.workdir), Path(args.artifacts))
    neues_verzeichnis(work)
    neues_verzeichnis(artifacts)
    (artifacts / "explain").mkdir(mode=0o700)
    (artifacts / "results").mkdir(mode=0o700)
    (artifacts / "logs").mkdir(mode=0o700)
    modus_0700_setzen_und_pruefen(work, "Arbeitsverzeichnis")
    modus_0700_setzen_und_pruefen(artifacts, "Artefaktverzeichnis")
    modus_0700_setzen_und_pruefen(artifacts / "explain", "Explain-Verzeichnis")
    modus_0700_setzen_und_pruefen(artifacts / "results", "Ergebnisverzeichnis")
    modus_0700_setzen_und_pruefen(artifacts / "logs", "Logverzeichnis")

    run_id = f"p1r2-{uuid.uuid4().hex}"
    user = os.environ.get("USER", "ubuntu")
    pgdata = work / "pgdata"
    sock = work / "sock"
    neues_verzeichnis(sock)
    unix_socket_pfad_pruefen(sock, work)
    port = freier_lokaler_port()
    log = artifacts / "logs" / "postgres.log"
    csv_pfad = work / "places_synth.csv"
    env = isolierte_pg_umgebung(sock, port, user, DB, workdir=work)
    verbindungskontext_setzen(work, sock, port)
    nachweis = safety_env_nachweis(env, sock, port)
    (artifacts / "safety-env.json").write_text(json.dumps(nachweis, indent=2) + "\n", encoding="utf-8")

    meta = {
        "auftrag": "PLACES-P1-R2" if getattr(args, "r2_parallel", False) else "PLACES-P1-R1",
        "run_id": run_id,
        "postgres_bin": lauf([str(PG_BIN / "postgres"), "--version"]).stdout.strip(),
        "seed": 20261226,
        "serial_n": args.serial_n,
        "warmup": args.warmup,
        "parallel_rounds": args.parallel_rounds,
        "port": port,
        "socket_dir": str(sock),
        "pgdata": str(pgdata),
        "workdir": str(work),
        "artifacts": str(artifacts),
        "script_sha256": skript_hashes(),
        "phase_order": [
            "load_without_analyze",
            "analyze_default_ab",
            "statistics_1000_ab",
            "reset_default_statistics_ab",
        ],
        "ab_order": "ABBA: gerade seq baseline dann materialized, ungerade umgekehrt",
        "hinweis": "Nur lokaler Wegwerf-Cluster. Keine hosted DB.",
    }
    (artifacts / "run-meta.json").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")

    pid = None
    cluster_gestoppt = False
    try:
        pid = cluster_starten(pgdata, sock, log, port, run_id, user)
        cluster_identitaet_pruefen(pgdata, run_id, erwartete_pid=pid, port=port)
        admin_env = isolierte_pg_umgebung(sock, port, user, "postgres", workdir=work)
        psql(admin_env, f"CREATE DATABASE {DB}", db="postgres")
        psql_file(env, HIER / "schema.sql")
        lauf([sys.executable, str(HIER / "generate_catalog.py"), "--out", str(csv_pfad)])
        katalog_hash = sha256_datei(csv_pfad)
        (artifacts / "catalog.sha256").write_text(f"{katalog_hash}  places_synth.csv\n", encoding="utf-8")
        (artifacts / "places_synth.csv").write_bytes(csv_pfad.read_bytes())
        psql(
            env,
            "\\copy public.places (id, source, source_id, name, typ, country, country_code, region, lat, lon, iata, keywords, updated_at, population, feature_code) "
            f"FROM '{csv_pfad}' WITH (FORMAT csv, HEADER true, NULL '')",
        )
        katalog_ohne = katalog_lesen(env)
        (artifacts / "catalog-before-analyze.json").write_text(json.dumps(katalog_ohne, indent=2) + "\n", encoding="utf-8")

        psql(env, "ANALYZE public.places")
        planner_default = planner_lesen(env)
        stats_default = statistik_lesen(env)
        (artifacts / "planner-analyze-default.json").write_text(
            json.dumps({"planner": planner_default, "column_statistics": stats_default}, indent=2) + "\n",
            encoding="utf-8",
        )
        katalog = katalog_lesen(env)
        (artifacts / "catalog-after-analyze.json").write_text(json.dumps(katalog, indent=2) + "\n", encoding="utf-8")

        phase_analyze = messen_ab_phase(
            env, artifacts, "analyze_default_ab", run_id, args.serial_n, args.warmup, args.parallel_rounds, pgdata, pid, port
        )
        eq_analyze = aequivalenz_aus_dateien(artifacts, "analyze_default_ab")

        psql(
            env,
            "ALTER TABLE public.places ALTER COLUMN name SET STATISTICS 1000;"
            "ALTER TABLE public.places ALTER COLUMN keywords SET STATISTICS 1000;"
            "ALTER TABLE public.places ALTER COLUMN population SET STATISTICS 1000;"
            "ANALYZE public.places;",
        )
        (artifacts / "planner-stats-1000.json").write_text(
            json.dumps({"planner": planner_lesen(env), "column_statistics": statistik_lesen(env)}, indent=2) + "\n",
            encoding="utf-8",
        )
        phase_stats = messen_ab_phase(
            env, artifacts, "statistics_1000_ab", run_id, args.serial_n, args.warmup, args.parallel_rounds, pgdata, pid, port
        )
        eq_stats = aequivalenz_aus_dateien(artifacts, "statistics_1000_ab")

        psql(
            env,
            "ALTER TABLE public.places ALTER COLUMN name SET STATISTICS -1;"
            "ALTER TABLE public.places ALTER COLUMN keywords SET STATISTICS -1;"
            "ALTER TABLE public.places ALTER COLUMN population SET STATISTICS -1;"
            "ANALYZE public.places;",
        )
        (artifacts / "planner-analyze-reset.json").write_text(
            json.dumps({"planner": planner_lesen(env), "column_statistics": statistik_lesen(env)}, indent=2) + "\n",
            encoding="utf-8",
        )
        phase_reset = messen_ab_phase(
            env, artifacts, "analyze_reset_ab", run_id, args.serial_n, args.warmup, args.parallel_rounds, pgdata, pid, port
        )
        eq_reset = aequivalenz_aus_dateien(artifacts, "analyze_reset_ab")

        zusammenfassung = {
            "meta": meta,
            "catalog_sha256": katalog_hash,
            "catalog": katalog,
            "analyze_default_ab": phase_analyze,
            "statistics_1000_ab": phase_stats,
            "analyze_reset_ab": phase_reset,
            "equivalence": {
                "analyze_default_ab": eq_analyze,
                "statistics_1000_ab": eq_stats,
                "analyze_reset_ab": eq_reset,
            },
            "p95_compare": {
                "analyze_default_ab": p95_vergleiche(phase_analyze),
                "statistics_1000_ab": p95_vergleiche(phase_stats),
                "analyze_reset_ab": p95_vergleiche(phase_reset),
            },
            "land_p95": {
                "analyze_default_ab": land_p95_spannen(phase_analyze),
                "statistics_1000_ab": land_p95_spannen(phase_stats),
                "analyze_reset_ab": land_p95_spannen(phase_reset),
            },
        }
        (artifacts / "summary.json").write_text(json.dumps(zusammenfassung, indent=2) + "\n", encoding="utf-8")
        print(json.dumps({"ok": True, "run_id": run_id, "rows": katalog["rows"], "artifacts": str(artifacts)}, indent=2))
        return 0
    finally:
        if pid is not None and not cluster_gestoppt:
            cluster_stoppen_nur_eigen(pgdata, run_id, pid, port)
            cluster_gestoppt = True
            (artifacts / "cluster-stop.json").write_text(
                json.dumps({"run_id": run_id, "pid": pid, "stopped": True, "postmaster_pid_present": (pgdata / "postmaster.pid").exists()}, indent=2)
                + "\n",
                encoding="utf-8",
            )


if __name__ == "__main__":
    sys.exit(main())
