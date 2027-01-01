# ORGANISIEREN-FLAKE-D0

Diagnose des Browsertests `lib/trips/organisieren/bedienung.browser.test.ts`,
Fall «chromium: Unterkunft trennt offen, null und Anzahl bis zur Stay22-Adresse».

Originaltest und Produktcode bleiben unverändert. Dieses Verzeichnis startet nur
Läufe, Spuren und Last.

## Voraussetzungen

Im Repository-Wurzelverzeichnis, mit installierten Abhängigkeiten und Playwright-Chromium.

## Läufe

```bash
# Ein isolierter Originallauf des fehlgeschlagenen Falls
node scripts/organisieren-flake-d0/original-lauf.mjs

# 20 isolierte Originalläufe
node scripts/organisieren-flake-d0/serie.mjs --modus isoliert --anzahl 20

# 8 Originalläufe unter CPU- und Parallellast
node scripts/organisieren-flake-d0/serie.mjs --modus last --anzahl 8

# Instrumentierte Spur: zwei Force-Klicks wie `druecken` im Originaltest,
# native Doppelklicks, Zählerstand, Klickzahl, Stay22-Adresse
node --experimental-test-module-mocks --import ./scripts/server-only-test-register.mjs --import tsx scripts/organisieren-flake-d0/spur.ts --wiederholungen 20
```

`serie.mjs` schreibt JSON nach `scripts/organisieren-flake-d0/ergebnisse/`.
`spur.ts` schreibt JSON nach stdout und optional `--ausgabe DATEI`.

Kein Fix, kein Wait im Originaltest, keine aufgeweichte Zusicherung.
