# WORKSPACE-STAY22-AUDIT-R1

Aktualisiert den historischen Browsernachweis `scripts/stay22-browser.mjs`.
Produktcode bleibt unverändert. Keine echte Stay22-Abfrage.

## Voraussetzungen

- unveränderter Production-Build auf `127.0.0.1:3970`
- Platzhalter statt produktiver Zugangsdaten
- Playwright Chromium und WebKit
- für WebKit: lokaler TLS-Vorsatz, weil der Build `upgrade-insecure-requests` sendet

## Lauf

```bash
# Matrix gegen HTTP (Chromium) bzw. HTTPS-Vorsatz (WebKit)
node scripts/workspace-stay22-audit-r1/matrix.mjs --http http://127.0.0.1:3970 --https https://127.0.0.1:3971
```

Hashes der geschützten Dateien: `node scripts/workspace-stay22-audit-r1/hashes.mjs`.
