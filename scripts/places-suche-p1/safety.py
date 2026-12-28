#!/usr/bin/env python3
"""Sicherheitsgrenzen für den PLACES-P1-R1-Diagnose-Runner.

Nur neu angelegte Verzeichnisse, nur der eigene Wegwerf-Cluster,
keine geerbten Verbindungsparameter, kein Löschen fremder Daten.
"""
from __future__ import annotations

import json
import os
import socket
import subprocess
from pathlib import Path

PG_BIN = Path("/usr/lib/postgresql/16/bin")
OWNER_MARKER = "places_p1_r1.owner.json"

# Alle geerbten Libpq-/URL-Parameter, die auf fremde Cluster zeigen könnten.
GEERBTE_VERBINDUNGSVARIABLEN = (
    "PGHOST",
    "PGHOSTADDR",
    "PGPORT",
    "PGUSER",
    "PGPASSWORD",
    "PGDATABASE",
    "PGPASSFILE",
    "PGSERVICE",
    "PGSERVICEFILE",
    "PGSSLMODE",
    "PGREQUIRESSL",
    "PGSSLROOTCERT",
    "PGSSLCERT",
    "PGSSLKEY",
    "PGAPPNAME",
    "PGOPTIONS",
    "PGTARGETSESSIONATTRS",
    "PGCHANNELBINDING",
    "PGDATA",
    "DATABASE_URL",
    "SUPABASE_DB_URL",
    "SUPABASE_URL",
)


class SafetyError(RuntimeError):
    """Fail-fast-Abbruch ohne Seiteneffekt auf fremde Daten."""


def neues_verzeichnis(pfad: Path) -> Path:
    ziel = Path(pfad)
    if ziel.exists():
        raise SafetyError(f"Zielverzeichnis existiert bereits und wird nicht verwendet: {ziel}")
    try:
        ziel.mkdir(parents=True, exist_ok=False)
    except FileExistsError as exc:
        raise SafetyError(f"Zielverzeichnis existiert bereits und wird nicht verwendet: {ziel}") from exc
    if any(ziel.iterdir()):
        raise SafetyError(f"Neu angelegtes Verzeichnis ist unerwartet nicht leer: {ziel}")
    return ziel


def verzeichnis_muss_fehlen_oder_leer_sein(pfad: Path) -> None:
    ziel = Path(pfad)
    if not ziel.exists():
        return
    if not ziel.is_dir():
        raise SafetyError(f"Zielpfad ist kein Verzeichnis: {ziel}")
    if any(ziel.iterdir()):
        raise SafetyError(f"Zielverzeichnis ist nicht leer und wird nicht überschrieben: {ziel}")
    raise SafetyError(f"Zielverzeichnis existiert bereits und wird nicht wiederverwendet: {ziel}")


def arbeits_und_artefaktverzeichnisse_pruefen(workdir: Path, artifacts: Path) -> None:
    verzeichnis_muss_fehlen_oder_leer_sein(workdir)
    verzeichnis_muss_fehlen_oder_leer_sein(artifacts)
    if Path(workdir).resolve() == Path(artifacts).resolve():
        raise SafetyError("Arbeits- und Artefaktverzeichnis müssen verschieden sein.")


def geerbte_verbindungsvariablen_entfernen(quelle: dict[str, str] | None = None) -> dict[str, str]:
    env = dict(os.environ if quelle is None else quelle)
    for name in list(env):
        if name in GEERBTE_VERBINDUNGSVARIABLEN or name.startswith("PG"):
            env.pop(name, None)
    env.pop("DATABASE_URL", None)
    return env


def isolierte_pg_umgebung(
    socket_dir: Path,
    port: int,
    user: str,
    database: str,
    quelle: dict[str, str] | None = None,
) -> dict[str, str]:
    env = geerbte_verbindungsvariablen_entfernen(quelle)
    env["PGHOST"] = str(socket_dir)
    env["PGPORT"] = str(port)
    env["PGUSER"] = user
    env["PGDATABASE"] = database
    env["PGSSLMODE"] = "disable"
    return env


def freier_lokaler_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        sock.listen(1)
        return int(sock.getsockname()[1])


def postmaster_pid_lesen(pgdata: Path) -> int:
    pid_datei = Path(pgdata) / "postmaster.pid"
    if not pid_datei.is_file():
        raise SafetyError(f"postmaster.pid fehlt in {pgdata}")
    erste = pid_datei.read_text(encoding="utf-8").splitlines()[0].strip()
    return int(erste)


def owner_marker_schreiben(pgdata: Path, inhalt: dict) -> Path:
    marker = Path(pgdata) / OWNER_MARKER
    marker.write_text(json.dumps(inhalt, indent=2) + "\n", encoding="utf-8")
    return marker


def owner_marker_lesen(pgdata: Path) -> dict:
    marker = Path(pgdata) / OWNER_MARKER
    if not marker.is_file():
        raise SafetyError(f"Owner-Marker fehlt in {pgdata}")
    return json.loads(marker.read_text(encoding="utf-8"))


def cluster_identitaet_pruefen(
    pgdata: Path,
    run_id: str,
    erwartete_pid: int | None = None,
    port: int | None = None,
) -> dict:
    marker = owner_marker_lesen(pgdata)
    if marker.get("run_id") != run_id:
        raise SafetyError(
            f"Cluster gehört nicht zu diesem Lauf: marker={marker.get('run_id')} erwartet={run_id}"
        )
    pid = postmaster_pid_lesen(pgdata)
    if erwartete_pid is not None and pid != erwartete_pid:
        raise SafetyError(f"Cluster-PID weicht ab: aktuell={pid} erwartet={erwartete_pid}")
    if marker.get("pid") != pid:
        raise SafetyError(f"Owner-Marker-PID {marker.get('pid')} passt nicht zu postmaster.pid {pid}")
    if port is not None and int(marker.get("port")) != int(port):
        raise SafetyError(f"Cluster-Port weicht ab: marker={marker.get('port')} erwartet={port}")
    try:
        os.kill(pid, 0)
    except OSError as exc:
        raise SafetyError(f"Cluster-PID {pid} ist nicht aktiv") from exc
    return marker


def cluster_stoppen_nur_eigen(
    pgdata: Path,
    run_id: str,
    erwartete_pid: int,
    port: int,
) -> None:
    cluster_identitaet_pruefen(pgdata, run_id, erwartete_pid=erwartete_pid, port=port)
    ergebnis = subprocess.run(
        [str(PG_BIN / "pg_ctl"), "-D", str(pgdata), "-m", "fast", "stop"],
        check=False,
        text=True,
        capture_output=True,
    )
    if ergebnis.returncode != 0:
        raise SafetyError(f"Stoppen des eigenen Clusters fehlgeschlagen:\n{ergebnis.stderr}")
    pid_datei = Path(pgdata) / "postmaster.pid"
    if pid_datei.exists():
        raise SafetyError("Eigenes Cluster meldet nach Stop weiterhin postmaster.pid")
