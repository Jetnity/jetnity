#!/usr/bin/env python3
"""Negativtests für die PLACES-P1-R1-Runner-Sicherheit.

Kein Benchmark. Keine hosted Datenbank.
"""
from __future__ import annotations

import json
import os
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path

HIER = Path(__file__).resolve().parent
sys.path.insert(0, str(HIER))

from safety import (  # noqa: E402
    GEERBTE_VERBINDUNGSVARIABLEN,
    SafetyError,
    arbeits_und_artefaktverzeichnisse_pruefen,
    cluster_identitaet_pruefen,
    cluster_stoppen_nur_eigen,
    freier_lokaler_port,
    geerbte_verbindungsvariablen_entfernen,
    isolierte_pg_umgebung,
    kanonischer_absoluter_pfad,
    modus_lesen,
    neues_verzeichnis,
    owner_marker_schreiben,
    pfad_zeichen_pruefen,
    postmaster_pid_lesen,
    socket_datei,
    unix_socket_pfad_pruefen,
    verbindung_vor_nutzung_pruefen,
    zugangsdatenpfade_pruefen,
)

PG_BIN = Path("/usr/lib/postgresql/16/bin")
RUNNER = HIER / "run_diagnosis.py"


def runner_starten(workdir: Path, artifacts: Path, extra_env: dict[str, str] | None = None) -> subprocess.CompletedProcess[str]:
    env = os.environ.copy()
    if extra_env:
        env.update(extra_env)
    return subprocess.run(
        [
            sys.executable,
            str(RUNNER),
            "--workdir",
            str(workdir),
            "--artifacts",
            str(artifacts),
            "--safety-check-only",
        ],
        text=True,
        capture_output=True,
        env=env,
    )


class RunnerSafetyTests(unittest.TestCase):
    def test_bestehendes_pgdata_wird_abgelehnt_ohne_loeschen_oder_stoppen(self) -> None:
        with tempfile.TemporaryDirectory(prefix="p1r1-safe-") as tmp:
            wurzel = Path(tmp)
            work = wurzel / "work-existing"
            artifacts = wurzel / "arts-new"
            pgdata = work / "pgdata"
            pgdata.mkdir(parents=True)
            sentinel = pgdata / "DO_NOT_DELETE.txt"
            sentinel.write_text("behalten", encoding="utf-8")
            ergebnis = runner_starten(work, artifacts)
            self.assertNotEqual(ergebnis.returncode, 0, ergebnis.stderr)
            self.assertTrue(sentinel.is_file())
            self.assertEqual(sentinel.read_text(encoding="utf-8"), "behalten")
            self.assertTrue(pgdata.is_dir())
            self.assertFalse(artifacts.exists())
            text = ergebnis.stderr + ergebnis.stdout
            self.assertTrue("existiert bereits" in text or "nicht leer" in text, text)

    def test_bestehendes_artefaktverzeichnis_wird_nicht_ueberschrieben(self) -> None:
        with tempfile.TemporaryDirectory(prefix="p1r1-safe-") as tmp:
            wurzel = Path(tmp)
            work = wurzel / "work-new"
            artifacts = wurzel / "arts-existing"
            artifacts.mkdir()
            sentinel = artifacts / "KEEP.json"
            sentinel.write_text('{"keep": true}\n', encoding="utf-8")
            ergebnis = runner_starten(work, artifacts)
            self.assertNotEqual(ergebnis.returncode, 0, ergebnis.stderr)
            self.assertTrue(sentinel.is_file())
            self.assertEqual(sentinel.read_text(encoding="utf-8"), '{"keep": true}\n')
            self.assertFalse(work.exists())

    def test_geerbte_pg_und_database_url_werden_entfernt(self) -> None:
        verseucht = {
            "PATH": os.environ.get("PATH", ""),
            "PGHOST": "db.production.example",
            "PGPORT": "5432",
            "PGUSER": "postgres",
            "PGPASSWORD": "secret",
            "PGDATABASE": "postgres",
            "PGPASSFILE": "/tmp/pgpass",
            "PGSERVICE": "prod",
            "DATABASE_URL": "postgres://prod.example/jetnity",
            "PGDATA": "/var/lib/postgresql/16/main",
        }
        bereinigt = geerbte_verbindungsvariablen_entfernen(verseucht)
        for name in GEERBTE_VERBINDUNGSVARIABLEN:
            self.assertNotIn(name, bereinigt)
        self.assertNotIn("DATABASE_URL", bereinigt)
        isoliert = isolierte_pg_umgebung(
            Path("/tmp/p1r1-work/sock"), 55499, "ubuntu", "places_p1", verseucht, workdir=Path("/tmp/p1r1-work")
        )
        self.assertEqual(isoliert["PGHOST"], "/tmp/p1r1-work/sock")
        self.assertEqual(isoliert["PGPORT"], "55499")
        self.assertNotEqual(isoliert["PGHOST"], "db.production.example")
        self.assertNotIn("PGPASSWORD", isoliert)
        self.assertNotIn("DATABASE_URL", isoliert)
        self.assertTrue(Path(isoliert["PGPASSFILE"]).is_absolute())
        self.assertNotEqual(isoliert["PGPASSFILE"], str(Path.home() / ".pgpass"))
        self.assertIn("PGSERVICEFILE", isoliert)

        with tempfile.TemporaryDirectory(prefix="p1r1-safe-") as tmp:
            wurzel = Path(tmp)
            work = wurzel / "work-env"
            artifacts = wurzel / "arts-env"
            ergebnis = runner_starten(
                work,
                artifacts,
                extra_env={
                    "PGHOST": "db.production.example",
                    "PGPORT": "5432",
                    "PGUSER": "supabase_admin",
                    "PGPASSWORD": "secret",
                    "PGDATABASE": "postgres",
                    "DATABASE_URL": "postgres://prod.example/jetnity",
                },
            )
            # Safety-check-only legt die neuen Verzeichnisse an und schreibt den Env-Nachweis.
            self.assertEqual(ergebnis.returncode, 0, ergebnis.stderr + ergebnis.stdout)
            nachweis = json.loads((artifacts / "safety-env.json").read_text(encoding="utf-8"))
            self.assertEqual(nachweis["PGHOST"], str(work / "sock"))
            self.assertNotEqual(nachweis["PGHOST"], "db.production.example")
            self.assertNotIn("PGPASSWORD", nachweis)
            self.assertNotIn("DATABASE_URL", nachweis)
            self.assertTrue(nachweis["inherited_cleared"])
            self.assertTrue(nachweis["pghost_absolute"])
            self.assertTrue(Path(nachweis["PGPASSFILE"]).is_absolute())
            self.assertNotEqual(nachweis["PGPASSFILE"], str(Path.home() / ".pgpass"))

    def test_fremder_cluster_wird_nicht_gestoppt(self) -> None:
        with tempfile.TemporaryDirectory(prefix="p1r1-safe-") as tmp:
            wurzel = Path(tmp)
            pgdata = wurzel / "pgdata"
            sock = wurzel / "sock"
            log = wurzel / "postgres.log"
            sock.mkdir()
            subprocess.run(
                [
                    str(PG_BIN / "initdb"),
                    "-D",
                    str(pgdata),
                    "--locale=C.UTF-8",
                    "--encoding=UTF8",
                    "--auth=trust",
                    "--username",
                    os.environ.get("USER", "ubuntu"),
                ],
                check=True,
                capture_output=True,
                text=True,
            )
            port = freier_lokaler_port()
            with (pgdata / "postgresql.conf").open("a", encoding="utf-8") as fh:
                fh.write(
                    f"\nport = {port}\n"
                    "listen_addresses = ''\n"
                    f"unix_socket_directories = '{sock}'\n"
                )
            start = subprocess.run(
                [str(PG_BIN / "pg_ctl"), "-D", str(pgdata), "-l", str(log), "-w", "start"],
                check=False,
                capture_output=True,
                text=True,
            )
            self.assertEqual(start.returncode, 0, start.stderr + log.read_text(encoding="utf-8"))
            try:
                pid = postmaster_pid_lesen(pgdata)
                owner_marker_schreiben(
                    pgdata,
                    {"run_id": "owner-run", "pid": pid, "port": port, "socket_dir": str(sock)},
                )
                with self.assertRaises(SafetyError):
                    cluster_stoppen_nur_eigen(pgdata, "foreign-run", pid, port)
                cluster_identitaet_pruefen(pgdata, "owner-run", erwartete_pid=pid, port=port)
                self.assertTrue((pgdata / "postmaster.pid").is_file())
                os.kill(pid, 0)
            finally:
                # Aufräumen nur über den bekannten Owner dieses Tests.
                cluster_stoppen_nur_eigen(pgdata, "owner-run", postmaster_pid_lesen(pgdata), port)

    def test_verzeichnis_hilfen_fail_fast(self) -> None:
        with tempfile.TemporaryDirectory(prefix="p1r1-safe-") as tmp:
            wurzel = Path(tmp)
            vorhanden = wurzel / "schon-da"
            vorhanden.mkdir()
            (vorhanden / "x").write_text("x", encoding="utf-8")
            with self.assertRaises(SafetyError):
                arbeits_und_artefaktverzeichnisse_pruefen(vorhanden, wurzel / "arts")
            neu = neues_verzeichnis(wurzel / "frisch")
            self.assertTrue(neu.is_dir())
            self.assertEqual(modus_lesen(neu), 0o700)
            with self.assertRaises(SafetyError):
                neues_verzeichnis(neu)

    def test_relative_verzeichnis_und_socketpfade_werden_abgelehnt(self) -> None:
        with self.assertRaises(SafetyError):
            kanonischer_absoluter_pfad("relative-work", "Arbeitsverzeichnis")
        with self.assertRaises(SafetyError):
            arbeits_und_artefaktverzeichnisse_pruefen(Path("rel-work"), Path("/tmp/p1r2-arts-abs"))
        with self.assertRaises(SafetyError):
            arbeits_und_artefaktverzeichnisse_pruefen(Path("/tmp/p1r2-work-abs"), Path("rel-arts"))
        with self.assertRaises(SafetyError):
            unix_socket_pfad_pruefen("relative-sock")
        with self.assertRaises(SafetyError):
            unix_socket_pfad_pruefen("/tmp/other-sock", workdir="/tmp/p1r2-work-abs")
        with self.assertRaises(SafetyError):
            isolierte_pg_umgebung(Path("relative-sock"), 55499, "ubuntu", "places_p1", workdir=Path("/tmp/p1r2-work-abs"))
        env = {
            "PGHOST": "relative-sock",
            "PGPORT": "55499",
            "PGUSER": "ubuntu",
            "PGDATABASE": "places_p1",
            "PGPASSFILE": "/tmp/p1r2-work-abs/no-pgpass",
        }
        with self.assertRaises(SafetyError):
            verbindung_vor_nutzung_pruefen(env, Path("/tmp/p1r2-work-abs/sock"), 55499, Path("/tmp/p1r2-work-abs"))

        ergebnis = subprocess.run(
            [
                sys.executable,
                str(RUNNER),
                "--workdir",
                "relative-work",
                "--artifacts",
                "/tmp/p1r2-arts-should-not-exist",
                "--safety-check-only",
            ],
            text=True,
            capture_output=True,
        )
        self.assertNotEqual(ergebnis.returncode, 0)
        self.assertIn("absoluter Pfad", ergebnis.stderr + ergebnis.stdout)
        self.assertFalse(Path("/tmp/p1r2-arts-should-not-exist").exists())

    def test_pg16_cluster_nur_ueber_eigenen_unix_socket(self) -> None:
        with tempfile.TemporaryDirectory(prefix="p1r2-safe-") as tmp:
            wurzel = Path(tmp).resolve()
            pgdata = wurzel / "pgdata"
            sock = wurzel / "sock"
            log = wurzel / "postgres.log"
            sock.mkdir(mode=0o700)
            os.chmod(wurzel, 0o700)
            os.chmod(sock, 0o700)
            subprocess.run(
                [
                    str(PG_BIN / "initdb"),
                    "-D",
                    str(pgdata),
                    "--locale=C.UTF-8",
                    "--encoding=UTF8",
                    "--auth=trust",
                    "--username",
                    os.environ.get("USER", "ubuntu"),
                ],
                check=True,
                capture_output=True,
                text=True,
            )
            os.chmod(pgdata, 0o700)
            port = freier_lokaler_port()
            with (pgdata / "postgresql.conf").open("a", encoding="utf-8") as fh:
                fh.write(
                    f"\nport = {port}\n"
                    "listen_addresses = ''\n"
                    f"unix_socket_directories = '{sock}'\n"
                    "unix_socket_permissions = 0700\n"
                )
            start = subprocess.run(
                [str(PG_BIN / "pg_ctl"), "-D", str(pgdata), "-l", str(log), "-w", "start"],
                check=False,
                capture_output=True,
                text=True,
            )
            self.assertEqual(start.returncode, 0, start.stderr + (log.read_text(encoding="utf-8") if log.exists() else ""))
            pid = postmaster_pid_lesen(pgdata)
            owner_marker_schreiben(
                pgdata,
                {"run_id": "r2-sock", "pid": pid, "port": port, "socket_dir": str(sock)},
            )
            try:
                env = isolierte_pg_umgebung(
                    sock,
                    port,
                    os.environ.get("USER", "ubuntu"),
                    "postgres",
                    quelle={
                        "PATH": os.environ.get("PATH", ""),
                        "PGHOST": "db.production.example",
                        "PGPASSWORD": "secret",
                        "PGPASSFILE": str(Path.home() / ".pgpass"),
                        "DATABASE_URL": "postgres://prod.example/jetnity",
                    },
                    workdir=wurzel,
                )
                verbindung_vor_nutzung_pruefen(env, sock, port, wurzel)
                gezeigt = subprocess.run(
                    [str(PG_BIN / "psql"), "-v", "ON_ERROR_STOP=1", "-X", "-A", "-t", "-c", "SHOW unix_socket_directories"],
                    env=env,
                    text=True,
                    capture_output=True,
                    check=False,
                )
                self.assertEqual(gezeigt.returncode, 0, gezeigt.stderr)
                self.assertEqual(gezeigt.stdout.strip(), str(sock))
                version = subprocess.run(
                    [str(PG_BIN / "psql"), "-v", "ON_ERROR_STOP=1", "-X", "-A", "-t", "-c", "SHOW server_version"],
                    env=env,
                    text=True,
                    capture_output=True,
                    check=True,
                )
                self.assertTrue(version.stdout.strip().startswith("16."))
                rechte = subprocess.run(
                    [str(PG_BIN / "psql"), "-v", "ON_ERROR_STOP=1", "-X", "-A", "-t", "-c", "SHOW unix_socket_permissions"],
                    env=env,
                    text=True,
                    capture_output=True,
                    check=True,
                )
                self.assertEqual(rechte.stdout.strip(), "0700")
                sock_datei = socket_datei(sock, port)
                self.assertTrue(sock_datei.exists())
                self.assertEqual(modus_lesen(sock_datei), 0o700)
                self.assertEqual(modus_lesen(sock), 0o700)
                self.assertEqual(modus_lesen(wurzel), 0o700)
                self.assertEqual(modus_lesen(pgdata), 0o700)
                zugangsdatenpfade_pruefen(env, wurzel)
                self.assertTrue(str(env["PGPASSFILE"]).startswith(str(wurzel)))
                self.assertNotEqual(env["PGPASSFILE"], str(Path.home() / ".pgpass"))
            finally:
                cluster_stoppen_nur_eigen(pgdata, "r2-sock", pid, port)

    def test_komma_und_unzulässige_pfadzeichen_ohne_seiteneffekt(self) -> None:
        with tempfile.TemporaryDirectory(prefix="p1r3-safe-") as tmp:
            wurzel = Path(tmp).resolve()
            schlecht = [
                str(wurzel / "work,evil"),
                str(wurzel / "work evil"),
                str(wurzel / "work;evil"),
                str(wurzel / "work:evil"),
                str(wurzel / "work\nevil"),
                str(wurzel / "work\tevil"),
            ]
            for pfad in schlecht:
                with self.assertRaises(SafetyError):
                    pfad_zeichen_pruefen(pfad, "Arbeitsverzeichnis")
                with self.assertRaises(SafetyError):
                    arbeits_und_artefaktverzeichnisse_pruefen(Path(pfad), wurzel / "arts-ok")
                self.assertFalse(Path(pfad).exists())
            kommando = subprocess.run(
                [
                    sys.executable,
                    str(RUNNER),
                    "--workdir",
                    str(wurzel / "work,evil"),
                    "--artifacts",
                    str(wurzel / "arts-comma"),
                    "--safety-check-only",
                ],
                text=True,
                capture_output=True,
            )
            self.assertNotEqual(kommando.returncode, 0)
            self.assertFalse((wurzel / "work,evil").exists())
            self.assertFalse((wurzel / "arts-comma").exists())
            with self.assertRaises(SafetyError):
                unix_socket_pfad_pruefen(str(wurzel / "sock,other"), workdir=wurzel)

    def test_anfuehrungszeichen_backslash_und_syntaxzeichen_ohne_seiteneffekt(self) -> None:
        with tempfile.TemporaryDirectory(prefix="p1r3f1-safe-") as tmp:
            wurzel = Path(tmp).resolve()
            schlecht = [
                str(wurzel / "work'quote"),
                str(wurzel / 'work"quote'),
                str(wurzel / "work\\slash"),
                str(wurzel / "work$var"),
                str(wurzel / "work=eq"),
                str(wurzel / "work#hash"),
                str(wurzel / "work`tick"),
                str(wurzel / "work|pipe"),
                str(wurzel / "work&amp"),
            ]
            for pfad in schlecht:
                with self.assertRaises(SafetyError):
                    pfad_zeichen_pruefen(pfad, "Arbeitsverzeichnis")
                with self.assertRaises(SafetyError):
                    kanonischer_absoluter_pfad(pfad, "Arbeitsverzeichnis")
                with self.assertRaises(SafetyError):
                    arbeits_und_artefaktverzeichnisse_pruefen(Path(pfad), wurzel / "arts-ok")
                self.assertFalse(Path(pfad).exists())
            for label, work, arts in (
                ("quote", str(wurzel / "work'quote"), str(wurzel / "arts-quote")),
                ("dquote", str(wurzel / 'work"quote'), str(wurzel / "arts-dquote")),
                ("slash", str(wurzel / "work\\slash"), str(wurzel / "arts-slash")),
            ):
                kommando = subprocess.run(
                    [
                        sys.executable,
                        str(RUNNER),
                        "--workdir",
                        work,
                        "--artifacts",
                        arts,
                        "--r3-safety-proof",
                    ],
                    text=True,
                    capture_output=True,
                )
                self.assertNotEqual(kommando.returncode, 0, label)
                self.assertFalse(Path(work).exists(), label)
                self.assertFalse(Path(arts).exists(), label)
                self.assertNotIn("pg_ctl", kommando.stdout + kommando.stderr)
            ziel = wurzel / "ziel'quote"
            ziel.mkdir()
            alias = wurzel / "alias-ok"
            alias.symlink_to(ziel)
            with self.assertRaises(SafetyError):
                kanonischer_absoluter_pfad(alias, "Arbeitsverzeichnis")
            self.assertTrue(ziel.is_dir())
            self.assertTrue(alias.is_symlink())

    def test_zugangsdatenpfade_muessen_im_arbeitsverzeichnis_liegen(self) -> None:
        with tempfile.TemporaryDirectory(prefix="p1r3-safe-") as tmp:
            wurzel = Path(tmp).resolve()
            env = isolierte_pg_umgebung(
                wurzel / "sock",
                55499,
                "ubuntu",
                "places_p1",
                quelle={
                    "PATH": os.environ.get("PATH", ""),
                    "PGPASSFILE": str(Path.home() / ".pgpass"),
                    "PGSERVICEFILE": "/etc/pg_service.conf",
                    "PGSYSCONFDIR": "/etc/postgresql-common",
                },
                workdir=wurzel,
            )
            zugangsdatenpfade_pruefen(env, wurzel)
            self.assertEqual(env["PGPASSFILE"], str(wurzel / "no-pgpass"))
            self.assertEqual(env["PGSERVICEFILE"], str(wurzel / "no-pgservice.conf"))
            self.assertEqual(env["PGSYSCONFDIR"], str(wurzel / "no-pgsysconf"))
            fremd = dict(env)
            fremd["PGPASSFILE"] = str(Path.home() / ".pgpass")
            with self.assertRaises(SafetyError):
                zugangsdatenpfade_pruefen(fremd, wurzel)

    def test_verzeichnis_0700_ist_umask_unabhaengig(self) -> None:
        with tempfile.TemporaryDirectory(prefix="p1r3-safe-") as tmp:
            wurzel = Path(tmp).resolve()
            alte = os.umask(0)
            try:
                neu = neues_verzeichnis(wurzel / "privat")
            finally:
                os.umask(alte)
            self.assertEqual(modus_lesen(neu), 0o700)
            self.assertNotEqual(modus_lesen(neu), 0o755)


if __name__ == "__main__":
    unittest.main(verbosity=2)
