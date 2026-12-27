# Konfliktprotokoll WORKSPACE-A-D-INTEGRATION-1

Stand: 27.12.2026. Kein Rebase, kein Force-Push.

## Merge-Konflikte

Keine. Alle vier Exact-Heads wurden in der verbindlichen Reihenfolge per regulärem Merge übernommen.

| Schritt | Exact-Head | Merge-Commit | Konflikt |
| --- | --- | --- | --- |
| A #1396 | `31488e75a77a8a38a7c0656f62d583dce4c0b4cd` | `078a26adf1f5d665fd0f5ff317f7dad2326b3b10` | keiner |
| B #1399 | `5b6e3cb93e56aa0abbcf97371ad0f2b9929b7cb0` | `647dbaac33cb45069c07f1eaa1c940c6724cbd74` | keiner; `lib/ui/white-mint-home-workspace-1/browser.test.ts` automatisch zusammengeführt |
| C #1397 | `7f8f5ef28f6d2aad210bf201d1719b98817d42c0` | `84a75868bf78958f43b880266eb951a8103b50be` | keiner |
| D #1400 | `65f92235ab2887484fb0f0f02c39ec58a3f74429` | `db421aadab64fbe369ca005c464a55e70b1890f2` | keiner; `lib/ui/oeffentliche-seiten.browser.test.ts` automatisch zusammengeführt |

## Gemeinsame Testdateien

Beide Dateien änderten disjunkte Stellen. Es gab keinen manuellen Konfliktlöser.

1. `lib/ui/oeffentliche-seiten.browser.test.ts`
   - A behält den alten Startseiteninhalt: «Dein Flug ändert sich. Jetnity denkt die Reise weiter.»
   - D behält den hellen Canvas `rgb(242, 247, 244)` und den dunklen Canvas `rgb(17, 21, 20)`.
   - Integrationsblob `305193d391ba7149c55518c2b536e7be9d66d96f`
2. `lib/ui/white-mint-home-workspace-1/browser.test.ts`
   - A behält die Startseiten-Zusicherungen, den neuen Beispielblock `#reisebeispiel` und die FAQ-Texte.
   - B behält die eingeklappte 72-px-Leiste, Hover/Tastatur/Escape, 1920 px und `seitenleisteZeigen`.
   - Integrationsblob `dff9ed26c8b78c6aa15a58584b31a25c22bf4a9c`

Die zusammengeführten Browser-Tests liefen lokal grün: öffentliche Seiten 15/15, White-Mint 15/15.

## Produktcode

Kein fachlicher Merge-Konflikt. Keine Produktcodekorrektur. Die 95 übrigen Slice-Dateien behalten die freigegebenen Blobs bzw. Löschstände.
