# RP-02-D0 Nachweis

Isolierte Diagnose für den Reiseplan. Keine Produktänderung, keine Provider, keine Datenbank, CHF 0.

```bash
node scripts/workspace-rp02-d0/nachweis.mjs
```

Das Skript liest den aktuellen Arbeitsbaum, optional den lesenden Referenzstand von PR #1407 (`origin/integration/workspace-a-d-20261227`), schreibt die JSON-Nachweise in diesen Ordner und prüft, dass ausserhalb des Schreibkorridors keine Bestandsdatei vom Exact-Head `e14cdfabc550455be0147c3cf0ac73938a8a38d3` abweicht.

Erzeugte Dateien:

- `inventar.json` — Dateipfade, Symbole, Tests, RP-01-Referenz
- `hashes.json` — Blob-SHAs der geschützten Bestandsdateien
- `beispiel-rundreise.json` — synthetisches Beispiel, keine Persistenz
- `bericht.json` — zusammengefasster Nachweis
