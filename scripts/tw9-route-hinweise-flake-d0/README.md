# TW9-FLAKE-D0 Diagnose

Nur Diagnose. Keine Änderung an Produkt- oder Originaltestcode.

```
TW9_FLAKE_LAEUFE=20 node scripts/tw9-route-hinweise-flake-d0/wiederholen.mjs
node --import ./scripts/server-only-test-register.mjs --import tsx scripts/tw9-route-hinweise-flake-d0/original-nah.ts
node --import ./scripts/server-only-test-register.mjs --import tsx scripts/tw9-route-hinweise-flake-d0/probe.ts
```

Evidence und `SHA256SUMS` liegen unter `evidence/`. Bericht: `docs/WORKSPACE_TW9_ROUTE_HINWEISE_FLAKE_D0_2026-12-26.md`.
