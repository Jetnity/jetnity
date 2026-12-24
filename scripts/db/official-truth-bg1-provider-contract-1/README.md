# BG1 Provider-Änderungsvertrag (Incident 109)

**CANDIDATE / UNAPPLIED.** Keine Datei hier wurde auf Production oder Dev ausgeführt. Mit dem eingecheckten Vertrag bricht der Installer mit `BG1_PROVIDER_CONTRACT_INCOMPLETE` ab.

| Datei | Zweck |
| --- | --- |
| `object-classification.v1.json` | Wer verwaltet ein Objekt. Nur Beschriftung. |
| `provider-change-contract.v1.json` | Der eine geprüfte Änderungsschritt, offene Werte markiert |
| `assemble.mjs` | Prüft den Vertrag und baut alle `production-*.sql` und das Manifest |
| `install-open.sql`, `guard-helper.sql`, `install-table.sql`, `install-close.sql` | Bausteine |
| `preflight-template.sql`, `readback-template.sql` | Vorlagen der Leseabfragen |
| `production-*.sql`, `PACKAGE-MANIFEST.json` | Erzeugt, nicht von Hand ändern |

Neu bauen: `node scripts/db/official-truth-bg1-provider-contract-1/assemble.mjs`

Ablauf, Sicherheitsanalyse und Grenzen: [docs/OFFICIAL_TRUTH_BG1_PROVIDER_CHANGE_INC109_2026-12-24.md](../../../docs/OFFICIAL_TRUTH_BG1_PROVIDER_CHANGE_INC109_2026-12-24.md)
