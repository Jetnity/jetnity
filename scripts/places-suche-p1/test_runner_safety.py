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
    neues_verzeichnis,
    owner_marker_schreiben,
    postmaster_pid_lesen,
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
        isoliert = isolierte_pg_umgebung(Path("/tmp/p1r1-sock"), 55499, "ubuntu", "places_p1", verseucht)
        self.assertEqual(isoliert["PGHOST"], "/tmp/p1r1-sock")
        self.assertEqual(isoliert["PGPORT"], "55499")
        self.assertNotEqual(isoliert["PGHOST"], "db.production.example")
        self.assertNotIn("PGPASSWORD", isoliert)
        self.assertNotIn("DATABASE_URL", isoliert)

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
            with self.assertRaises(SafetyError):
                neues_verzeichnis(neu)


if __name__ == "__main__":
    unittest.main(verbosity=2)
