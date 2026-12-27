# WORKSPACE-STAY22-AUDIT-R1 / R2 / R3

Aktualisiert den historischen Browsernachweis `scripts/stay22-browser.mjs`.
Produktcode bleibt unverändert. Keine echte Stay22-Abfrage.

R1-Nachweise: `nachweise/r1/`  
R2-Nachweise: `nachweise/r2/`  
R3-Nachweise: `nachweise/r3/`

## Voraussetzungen

- Platzhalter statt produktiver Zugangsdaten
- Playwright Chromium und WebKit
- für WebKit: lokaler TLS-Vorsatz, weil der Build `upgrade-insecure-requests` sendet
- Zertifikat unter `/tmp/stay22-audit-r1/tls` oder `--cert-dir`

## Lauf

```bash
node scripts/workspace-stay22-audit-r1/matrix.mjs --out scripts/workspace-stay22-audit-r1/nachweise/r3
```

Die R3-Matrix baut den lokalen Production-Stand neu, startet den Server, prüft die bediente Build-ID und schreibt je Browserprofil einen eigenen Laufnachweis.
