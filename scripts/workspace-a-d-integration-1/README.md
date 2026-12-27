# WORKSPACE-A-D-INTEGRATION-1

Integrationsnachweis für Arbeitsplan Update 14, Schritt 4.

Basis: `main` `e14cdfabc550455be0147c3cf0ac73938a8a38d3`.
Branch: `integration/workspace-a-d-20261227`.
Draft only. Kein Ready, kein Merge nach `main`, kein Production-Deploy, CHF 0.

## Reihenfolge

1. PR #1396 PO-HOME-R5 `31488e75a77a8a38a7c0656f62d583dce4c0b4cd`
2. PR #1399 PO-NAV-PLANEN-R1 `5b6e3cb93e56aa0abbcf97371ad0f2b9929b7cb0`
3. PR #1397 RP-01 `7f8f5ef28f6d2aad210bf201d1719b98817d42c0`
4. PR #1400 PO-CANVAS-R1 `65f92235ab2887484fb0f0f02c39ec58a3f74429`

Die vier ursprünglichen PR-Branches bleiben unverändert.

## Lauf

```bash
node scripts/workspace-a-d-integration-1/blob-paritaet.mjs
WORKSPACE_AD_BASE=http://127.0.0.1:3477 WORKSPACE_AD_WEBKIT_BASE=https://127.0.0.1:3478 \
  node scripts/workspace-a-d-integration-1/nachweis.mjs
```

WebKit braucht den lokalen TLS-Vorsatz, weil der Production-Build `upgrade-insecure-requests` sendet. Die CSP bleibt unverändert.

Siehe `BERICHT.md`.
