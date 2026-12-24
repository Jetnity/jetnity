# BG1 V11: BG1 Provider Change Contract V1 (Incident 109)

**CANDIDATE / UNAPPLIED.** Keine Datei hier wurde auf Production oder Dev ausgeführt.

**Der Vertrag ist vollständig, die Installation ist nicht freigegeben.** `installable: true` im Manifest heisst nur, dass kein Vertragswert mehr offen ist. Die Sperre `BG1_PROVIDER_CONTRACT_INCOMPLETE` greift beim eingecheckten Vertrag deshalb nicht mehr. Offen bleiben die [operativen Nachweise](../../../docs/OFFICIAL_TRUTH_BG1_PROVIDER_CHANGE_INC109_2026-12-24.md#operativ-offen), das TL-PASS auf den Exact-Head und das PO-Go.

| Datei | Zweck |
| --- | --- |
| `object-classification.v1.json` | Wer verwaltet ein Objekt. Nur Beschriftung. |
| `provider-change-contract.v1.json` | Der eine geprüfte Änderungsschritt mit allen belegten Werten |
| `assemble.mjs` | Prüft den Vertrag und baut alle `production-*.sql` und das Manifest |
| `install-open.sql`, `guard-helper.sql`, `install-table.sql`, `install-close.sql` | Bausteine |
| `preflight-template.sql`, `readback-template.sql` | Vorlagen der Leseabfragen |
| `production-*.sql`, `PACKAGE-MANIFEST.json` | Erzeugt, nicht von Hand ändern |

Neu bauen: `node scripts/db/official-truth-bg1-provider-contract-1/assemble.mjs`

## Release-Preflight (Pflicht)

Vor **jeder** Ausführung einer `production-*.sql`, auch der reinen Leseabfrage. Das SQL prüft nur, ob die Freigabe-Angaben zusammenpassen. Es kennt weder den Commit noch den Hash seiner eigenen Datei und authentifiziert keine Person.

`HEAD_OK`, `DATEI` und `SHA_OK` stammen aus der schriftlichen TL-Abnahme, nicht aus dem Checkout oder dem Manifest.

```bash
set -euo pipefail
git fetch origin
git switch --detach "$HEAD_OK"
test "$(git rev-parse HEAD)" = "$HEAD_OK"
test -z "$(git status --porcelain)"
P=scripts/db/official-truth-bg1-provider-contract-1
node "$P/assemble.mjs" >/dev/null
test -z "$(git status --porcelain)"
echo "$SHA_OK  $P/$DATEI" | sha256sum --check --strict
wc -c "$P/$DATEI"
```

1. Jede Abweichung heisst STOP. Nicht neu bauen, nicht von Hand anpassen.
2. Danach genau diese Datei ausführen, nicht einen kopierten Ausschnitt. Nach einer Änderung oder einem neuen Head beginnt die Prüfung von vorn.
3. Überträgt ein Werkzeug den Text ohne letzten Zeilenumbruch, gilt `sqlSha256` aus der TL-Abnahme.
4. Bei Probe und Installation setzt die Sitzung vorher `jetnity.bg1_provider_approvals`. Diese Zeile gehört nicht zur Datei und ist vom Hash nicht erfasst. `packageHead` muss dort gleich `HEAD_OK` sein; das prüft der Ausführende, nicht das SQL.
5. Head, Datei, SHA-256, Bytezahl, Zeitpunkt und Ergebnis im Release-Nachweis festhalten.

Ablauf, Sicherheitsanalyse und Grenzen: [docs/OFFICIAL_TRUTH_BG1_PROVIDER_CHANGE_INC109_2026-12-24.md](../../../docs/OFFICIAL_TRUTH_BG1_PROVIDER_CHANGE_INC109_2026-12-24.md)
