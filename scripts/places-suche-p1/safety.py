#!/usr/bin/env python3
"""Sicherheitsgrenzen für den PLACES-P1-Diagnose-Runner.

Nur neu angelegte absolute private Verzeichnisse (0700), nur der eigene
eindeutige Unix-Socket, keine geerbten Verbindungsparameter, kein Löschen
fremder Daten.
"""
from __future__ import annotations

import json
import os
import re
import socket
import stat
import subprocess
from pathlib import Path

PG_BIN = Path("/usr/lib/postgresql/16/bin")
OWNER_MARKER = "places_p1_r1.owner.json"
PRIVAT_MODUS = 0o700
# Nur ASCII-Alphanumerik plus /, _, -, . ; alles andere kann in postgresql.conf
# oder libpq-Hostlisten als Syntax statt als Dateiname wirken.
PFAD_ERLAUBT = re.compile(r"^[A-Za-z0-9/_.-]+$")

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
    "PGSSLCRL",
    "PGSSLCRLDIR",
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

LIBPQ_PFADVARIABLEN = (
    "PGPASSFILE",
    "PGSERVICEFILE",
    "PGSYSCONFDIR",
    "PGSSLROOTCERT",
    "PGSSLCERT",
    "PGSSLKEY",
    "PGSSLCRL",
    "PGSSLCRLDIR",
)


class SafetyError(RuntimeError):
    """Fail-fast-Abbruch ohne Seiteneffekt auf fremde Daten."""


def pfad_zeichen_pruefen(pfad: Path | str, zweck: str) -> str:
    text = str(pfad)
    if text == "":
        raise SafetyError(f"{zweck} ist leer")
    if "\0" in text:
        raise SafetyError(f"{zweck} enthält ein Nullbyte")
    if not PFAD_ERLAUBT.fullmatch(text):
        raise SafetyError(f"{zweck} enthält unzulässiges oder mehrdeutiges Zeichen: {text!r}")
    return text


def kanonischer_absoluter_pfad(pfad: Path | str, zweck: str) -> Path:
    text = pfad_zeichen_pruefen(pfad, zweck)
    roh = Path(text)
    if not roh.is_absolute():
        raise SafetyError(f"{zweck} muss ein absoluter Pfad sein: {pfad}")
    if ".." in roh.parts:
        raise SafetyError(f"{zweck} darf keine '..'-Segmente enthalten: {pfad}")
    kanon = roh.resolve()
    pfad_zeichen_pruefen(kanon, zweck)
    return kanon


def modus_lesen(pfad: Path) -> int:
    return stat.S_IMODE(os.stat(pfad).st_mode)


def modus_oktal(pfad: Path) -> str:
    return oct(modus_lesen(pfad))


def modus_nachweis(pfad: Path, zweck: str, erwartet: int = PRIVAT_MODUS) -> dict[str, str | int]:
    ziel = Path(pfad)
    st = os.stat(ziel)
    modus = stat.S_IMODE(st.st_mode)
    if modus != erwartet:
        raise SafetyError(f"{zweck} hat Modus {oct(modus)}, erwartet {oct(erwartet)}: {ziel}")
    return {
        "path": str(ziel),
        "mode_oct": oct(modus),
        "mode_int": modus,
        "st_mode": st.st_mode,
        "stat": f"{ziel}: mode={oct(modus)} uid={st.st_uid} gid={st.st_gid}",
    }


def modus_0700_setzen_und_pruefen(pfad: Path, zweck: str) -> dict[str, str | int]:
    ziel = Path(pfad)
    os.chmod(ziel, PRIVAT_MODUS)
    return modus_nachweis(ziel, zweck)


def unix_socket_pfad_pruefen(socket_dir: Path | str, workdir: Path | str | None = None) -> Path:
    sock = kanonischer_absoluter_pfad(socket_dir, "Unix-Socket")
    text = str(sock)
    if "," in text or text.startswith("@") or "://" in text or text.startswith("127.") or text == "localhost":
        raise SafetyError(f"Nur ein eindeutiger lokaler Unix-Socket-Pfad ist zulässig: {socket_dir}")
    if workdir is not None:
        wurzel = kanonischer_absoluter_pfad(workdir, "Arbeitsverzeichnis")
        try:
            sock.relative_to(wurzel)
        except ValueError as exc:
            raise SafetyError(f"Unix-Socket liegt nicht im eigenen Arbeitsverzeichnis: {sock}") from exc
        if sock == wurzel:
            raise SafetyError("Unix-Socket darf nicht das Arbeitsverzeichnis selbst sein")
    return sock


def neues_verzeichnis(pfad: Path) -> Path:
    ziel = kanonischer_absoluter_pfad(pfad, "Zielverzeichnis")
    if ziel.exists():
        raise SafetyError(f"Zielverzeichnis existiert bereits und wird nicht verwendet: {ziel}")
    alte_umask = os.umask(0o077)
    try:
        ziel.mkdir(parents=False, exist_ok=False, mode=PRIVAT_MODUS)
    except FileExistsError as exc:
        raise SafetyError(f"Zielverzeichnis existiert bereits und wird nicht verwendet: {ziel}") from exc
    except FileNotFoundError as exc:
        raise SafetyError(f"Elternverzeichnis fehlt, es wird nichts angelegt: {ziel}") from exc
    finally:
        os.umask(alte_umask)
    modus_0700_setzen_und_pruefen(ziel, "Zielverzeichnis")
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
    # Zuerst alle Pfade prüfen, bevor irgendein Verzeichnis entsteht.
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
    if workdir is None:
        raise SafetyError("Isolierte Zugangsdatenpfade brauchen das eigene Arbeitsverzeichnis")
    wurzel = kanonischer_absoluter_pfad(workdir, "Arbeitsverzeichnis")
    sock = unix_socket_pfad_pruefen(socket_dir, wurzel)
    env = geerbte_verbindungsvariablen_entfernen(quelle)
    env["PGHOST"] = str(sock)
    env["PGPORT"] = str(port)
    env["PGUSER"] = user
    env["PGDATABASE"] = database
    env["PGSSLMODE"] = "disable"
    env["PGPASSFILE"] = str(wurzel / "no-pgpass")
    env["PGSERVICEFILE"] = str(wurzel / "no-pgservice.conf")
    env["PGSYSCONFDIR"] = str(wurzel / "no-pgsysconf")
    env["PGSSLROOTCERT"] = str(wurzel / "no-sslrootcert")
    env["PGSSLCERT"] = str(wurzel / "no-sslcert")
    env["PGSSLKEY"] = str(wurzel / "no-sslkey")
    env["PGSSLCRL"] = str(wurzel / "no-sslcrl")
    env["PGSSLCRLDIR"] = str(wurzel / "no-sslcrldir")
    zugangsdatenpfade_pruefen(env, wurzel)
    if not Path(env["PGHOST"]).is_absolute():
        raise SafetyError(f"PGHOST muss absolut sein: {env['PGHOST']}")
    if "PGHOSTADDR" in env or "PGPASSWORD" in env or "DATABASE_URL" in env:
        raise SafetyError("Isolierte Umgebung enthält weiterhin unsichere Verbindungsparameter")
    return env


def zugangsdatenpfade_pruefen(env: dict[str, str], workdir: Path) -> None:
    wurzel = kanonischer_absoluter_pfad(workdir, "Arbeitsverzeichnis")
    for name in LIBPQ_PFADVARIABLEN:
        wert = env.get(name)
        if not wert:
            raise SafetyError(f"{name} fehlt in der isolierten Umgebung")
        pfad = kanonischer_absoluter_pfad(wert, name)
        try:
            pfad.relative_to(wurzel)
        except ValueError as exc:
            raise SafetyError(f"{name} liegt nicht im eigenen Arbeitsverzeichnis: {pfad}") from exc
        if pfad == Path.home() / ".pgpass":
            raise SafetyError("Persönliche .pgpass darf nicht verwendet werden")


def verbindung_vor_nutzung_pruefen(env: dict[str, str], socket_dir: Path, port: int, workdir: Path) -> None:
    sock = unix_socket_pfad_pruefen(socket_dir, workdir)
    host = env.get("PGHOST", "")
    pfad_zeichen_pruefen(host, "PGHOST")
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
    zugangsdatenpfade_pruefen(env, workdir)


def socket_datei(socket_dir: Path, port: int) -> Path:
    return unix_socket_pfad_pruefen(socket_dir) / f".s.PGSQL.{port}"


def cluster_berechtigungen_pruefen(workdir: Path, sock: Path, pgdata: Path, port: int) -> dict:
    work = kanonischer_absoluter_pfad(workdir, "Arbeitsverzeichnis")
    sock = unix_socket_pfad_pruefen(sock, work)
    pgdata = kanonischer_absoluter_pfad(pgdata, "pgdata")
    sock_datei = socket_datei(sock, port)
    if not sock_datei.exists():
        raise SafetyError(f"Socket-Datei fehlt: {sock_datei}")
    # Verzeichnisse, die wir selbst angelegt haben, dürfen nachgezogen werden.
    # Die Socket-Datei erzeugt PostgreSQL; deren Modus wird nur gelesen, nicht nachträglich gesetzt.
    nachweis = {
        "workdir": modus_0700_setzen_und_pruefen(work, "Arbeitsverzeichnis"),
        "socket_dir": modus_0700_setzen_und_pruefen(sock, "Socketverzeichnis"),
        "pgdata": modus_0700_setzen_und_pruefen(pgdata, "PGDATA"),
        "socket_file": modus_nachweis(sock_datei, "Socket-Datei"),
    }
    return nachweis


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
