# TW9-FLAKE-F1 – Nachweise

Wiederholung des korrigierten Browsertests und Gegenprobe der Frame-Zurechnung.

Die Messimplementierung liegt in `instrumentierung.ts`. Browsertest und Gegenprobe verwenden dieselbe Datei.

```
TW9_FLAKE_LAEUFE=20 node scripts/tw9-route-hinweise-flake-f1/wiederholen.mjs
TW9_FLAKE_LAEUFE=8 TW9_FLAKE_PARALLEL=4 TW9_FLAKE_LABEL=parallel4 node scripts/tw9-route-hinweise-flake-f1/wiederholen.mjs
node --import ./scripts/server-only-test-register.mjs --import tsx scripts/tw9-route-hinweise-flake-f1/gegenprobe.ts
```

`holdRaf` zählt nur markierte Rückkehrkorrektur-Frames. Fehlt die Instrumentierung, bricht die Messung mit einem Messfehler ab.
