#!/usr/bin/env python3
"""Sicherheitsgrenzen für den PLACES-P1-Diagnose-Runner.

Nur neu angelegte absolute Verzeichnisse, nur der eigene private
Unix-Socket, keine geerbten Verbindungsparameter, kein Löschen fremder Daten.
"""
from __future__ import annotations

import json
import os
import socket
import subprocess
from pathlib import Path

PG_BIN = Path("/usr/lib/postgresql/16/bin")
OWNER_MARKER = "places_p1_r1.owner.json"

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
    "PGSYSCONFDIR",
    "DATABASE_URL",
    "SUPABASE_DB_URL",
    "SUPABASE_URL",
)


class SafetyError(RuntimeError):
    """Fail-fast-Abbruch ohne Seiteneffekt auf fremde Daten."""


def kanonischer_absoluter_pfad(pfad: Path | str, zweck: str) -> Path:
    roh = Path(pfad)
    if not roh.is_absolute():
        raise SafetyError(f"{zweck} muss ein absoluter Pfad sein: {pfad}")
    if ".." in roh.parts:
        raise SafetyError(f"{zweck} darf keine '..'-Segmente enthalten: {pfad}")
    return roh.resolve()


def unix_socket_pfad_pruefen(socket_dir: Path | str, workdir: Path | str | None = None) -> Path:
    sock = kanonischer_absoluter_pfad(socket_dir, "Unix-Socket")
    text = str(sock)
    if text.startswith("@") or "://" in text or text.startswith("127.") or text == "localhost":
        raise SafetyError(f"Nur ein lokaler Unix-Socket-Pfad ist zulässig: {socket_dir}")
    if workdir is not None:
        wurzel = kanonischer_absoluter_pfad(workdir, "Arbeitsverzeichnis")
        try:
            sock.relative_to(wurzel)
        except ValueError as exc:
            raise SafetyError(f"Unix-Socket liegt nicht im eigenen Arbeitsverzeichnis: {sock}") from exc
    return sock


def neues_verzeichnis(pfad: Path) -> Path:
    ziel = kanonischer_absoluter_pfad(pfad, "Zielverzeichnis")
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
    ziel = kanonischer_absoluter_pfad(pfad, "Zielverzeichnis")
    if not ziel.exists():
        return
    if not ziel.is_dir():
        raise SafetyError(f"Zielpfad ist kein Verzeichnis: {ziel}")
    if any(ziel.iterdir()):
        raise SafetyError(f"Zielverzeichnis ist nicht leer und wird nicht überschrieben: {ziel}")
    raise SafetyError(f"Zielverzeichnis existiert bereits und wird nicht wiederverwendet: {ziel}")


def arbeits_und_artefaktverzeichnisse_pruefen(workdir: Path, artifacts: Path) -> tuple[Path, Path]:
    work = kanonischer_absoluter_pfad(workdir, "Arbeitsverzeichnis")
    arts = kanonischer_absoluter_pfad(artifacts, "Artefaktverzeichnis")
    verzeichnis_muss_fehlen_oder_leer_sein(work)
    verzeichnis_muss_fehlen_oder_leer_sein(arts)
    if work == arts:
        raise SafetyError("Arbeits- und Artefaktverzeichnis müssen verschieden sein.")
    return work, arts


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
    workdir: Path | None = None,
) -> dict[str, str]:
    sock = unix_socket_pfad_pruefen(socket_dir, workdir)
    env = geerbte_verbindungsvariablen_entfernen(quelle)
    env["PGHOST"] = str(sock)
    env["PGPORT"] = str(port)
    env["PGUSER"] = user
    env["PGDATABASE"] = database
    env["PGSSLMODE"] = "disable"
    # Deterministisch von ~/.pgpass und Service-Dateien isolieren.
    isolat = (kanonischer_absoluter_pfad(workdir, "Arbeitsverzeichnis") if workdir is not None else sock.parent)
    env["PGPASSFILE"] = str(isolat / "no-pgpass")
    env["PGSERVICEFILE"] = str(isolat / "no-pgservice.conf")
    env["PGSYSCONFDIR"] = str(isolat / "no-pgsysconf")
    if not Path(env["PGHOST"]).is_absolute():
        raise SafetyError(f"PGHOST muss absolut sein: {env['PGHOST']}")
    if "PGHOSTADDR" in env or "PGPASSWORD" in env or "DATABASE_URL" in env:
        raise SafetyError("Isolierte Umgebung enthält weiterhin unsichere Verbindungsparameter")
    return env


def verbindung_vor_nutzung_pruefen(env: dict[str, str], socket_dir: Path, port: int, workdir: Path) -> None:
    sock = unix_socket_pfad_pruefen(socket_dir, workdir)
    host = env.get("PGHOST", "")
    if not host or not Path(host).is_absolute():
        raise SafetyError(f"PGHOST ist kein absoluter Unix-Socket: {host}")
    if Path(host).resolve() != sock:
        raise SafetyError(f"PGHOST zeigt nicht auf den eigenen Socket: {host}")
    if env.get("PGHOSTADDR"):
        raise SafetyError("PGHOSTADDR ist unzulässig")
    if env.get("PGPORT") != str(port):
        raise SafetyError(f"PGPORT weicht ab: {env.get('PGPORT')} erwartet {port}")
    if env.get("PGPASSWORD") or env.get("DATABASE_URL"):
        raise SafetyError("Persönliche Zugangsdaten dürfen nicht in der Verbindungsumgebung stehen")
    passfile = env.get("PGPASSFILE", "")
    if not passfile or not Path(passfile).is_absolute():
        raise SafetyError("PGPASSFILE muss auf eine isolierte absolute Datei zeigen")
    if Path(passfile).resolve() == Path.home() / ".pgpass":
        raise SafetyError("Persönliche .pgpass darf nicht verwendet werden")


def freier_lokaler_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        sock.listen(1)
        return int(sock.getsockname()[1])


def postmaster_pid_lesen(pgdata: Path) -> int:
    pid_datei = kanonischer_absoluter_pfad(pgdata, "pgdata") / "postmaster.pid"
    if not pid_datei.is_file():
        raise SafetyError(f"postmaster.pid fehlt in {pgdata}")
    erste = pid_datei.read_text(encoding="utf-8").splitlines()[0].strip()
    return int(erste)


def owner_marker_schreiben(pgdata: Path, inhalt: dict) -> Path:
    marker = kanonischer_absoluter_pfad(pgdata, "pgdata") / OWNER_MARKER
    marker.write_text(json.dumps(inhalt, indent=2) + "\n", encoding="utf-8")
    return marker


def owner_marker_lesen(pgdata: Path) -> dict:
    marker = kanonischer_absoluter_pfad(pgdata, "pgdata") / OWNER_MARKER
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
        [str(PG_BIN / "pg_ctl"), "-D", str(kanonischer_absoluter_pfad(pgdata, "pgdata")), "-m", "fast", "stop"],
        check=False,
        text=True,
        capture_output=True,
    )
    if ergebnis.returncode != 0:
        raise SafetyError(f"Stoppen des eigenen Clusters fehlgeschlagen:\n{ergebnis.stderr}")
    pid_datei = kanonischer_absoluter_pfad(pgdata, "pgdata") / "postmaster.pid"
    if pid_datei.exists():
        raise SafetyError("Eigenes Cluster meldet nach Stop weiterhin postmaster.pid")
