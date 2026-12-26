# TW9-FLAKE-F1 – Nachweise

Wiederholung des korrigierten Browsertests und Gegenprobe der Frame-Zurechnung.

```
TW9_FLAKE_LAEUFE=20 node scripts/tw9-route-hinweise-flake-f1/wiederholen.mjs
TW9_FLAKE_LAEUFE=8 TW9_FLAKE_PARALLEL=4 TW9_FLAKE_LABEL=parallel4 node scripts/tw9-route-hinweise-flake-f1/wiederholen.mjs
node --import ./scripts/server-only-test-register.mjs --import tsx scripts/tw9-route-hinweise-flake-f1/gegenprobe.ts
```

`holdRaf` zählt nur Rückkehrkorrektur-Frames. Unabhängige Frames wie `BackToTop.konturFolgen` bleiben sichtbar in der Gegenprobe, gehen aber nicht in die Assertion `holdRaf === 0` ein.
