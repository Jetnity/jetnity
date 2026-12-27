# ORGANISIEREN-FLAKE-F1

Test-Fix für den Unterkunft-Zählerflake in
`lib/trips/organisieren/bedienung.browser.test.ts`. Produktcode bleibt unverändert.

Die regulären Folgen «Erwachsene hinzufügen», «Kinder hinzufügen» und
«Kinder verringern» nutzen `zaehlenSynchron()`: normale Playwright-Klicks und
nach jedem Klick den Output-Zwischenstand. `druecken()` bleibt für Grenzprüfungen.
Der Schutz aus #1387 liegt in einem eigenen Fall mit raschen nativen Klicks.

## Läufe

```bash
# Ein isolierter Lauf des Stay22-Falls
node scripts/organisieren-flake-f1/lauf.mjs

# 40 isolierte Läufe
node scripts/organisieren-flake-f1/serie.mjs --modus isoliert --anzahl 40

# 8 Läufe unter CPU- und Parallellast
node scripts/organisieren-flake-f1/serie.mjs --modus last --anzahl 8

# Gesamte Datei, #1387, Grenzen Flug/Verbindung/Unterkunft
node scripts/organisieren-flake-f1/nachweis.mjs
```

Ergebnisse liegen unter `scripts/organisieren-flake-f1/ergebnisse/`.
