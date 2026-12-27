# AT-V1-S4-D1 – Isolierter V4-Readback-Vertrag, PREPARED_DISABLED

Stand: 27.12.2026  
Status: **DRAFT / PREPARED_DISABLED / RESEARCH_ONLY / CHF 0 / R1**  
Auftrag: «Jetnity Hauptplan 112», AT-V1-S4-D1 und Nacharbeit AT-V1-S4-D1-R1.  
Basis: `main` `e14cdfabc550455be0147c3cf0ac73938a8a38d3`.  
Vorheriger Head: `eb5448deb1c310f98bb12f53c4248a6283121e24`.  
Branch: `cursor/at-v1-s4-d1-v4-readback-contract-eb46`.  
PR: #1406 bleibt Draft.

Kein Ready, kein Merge, kein Deploy, keine Aktivierung, keine Production-Abfrage, keine DB-, Auth-, RLS- oder ENV-Änderung. Official Truth bleibt RESEARCH_ONLY.

## Was dieser Slice leistet

Isolierter, strikt prüfender Decoder für den synthetischen V4-Readback. Der Decoder beurteilt nur die syntaktische und zeitliche Eignung. Ein gültiger Readback ergibt einen internen Vertragsnachweis. Daraus folgen keine Quellenautorität, keine Publikationsberechtigung und keine tatsächlich bestätigte Production-Charge.

Die öffentliche Antwort bleibt in jedem Fall die neutrale Nichtverfügbarkeit. Es gibt keinen produktiven Importpfad, keine API-Anbindung und keinen Datenbankzugriff.

## Schreibkorridor

Nur diese drei Dateien, ohne Änderung einer Bestandsdatei:

- `lib/readiness/official-truth-at-v1-s4/v4-readback-contract.ts`
- `lib/readiness/official-truth-at-v1-s4/contract.test.ts`
- dieses Handoff

Unverändert bleiben V1–V4-Bestand, S1–S3, die produktive API-Route, `at-visitor-display.ts`, `APPROVED_COPY`, Besucherflags, SQL, BG1, CI, `package.json`, Lockfile und `docs/ACTIVE_WORK_STATUS.md`. Der TL-Auftrag verbietet Bestandsänderungen in diesem Slice ausdrücklich. Es gibt keinen neuen JSON-Parser und keine neue Dependency.

## Quellen aus dem vorhandenen V4-Paket

Das Antwortformat ist eindeutig aus dem Repository ableitbar. Es wurden keine neuen V4-Paketidentitäten und keine Änderungen der BG1-Kette vorgenommen.

| Quelle | Ableitung |
| --- | --- |
| `scripts/db/official-truth-at-source-v4/module-facts-v4.sql` | `read_ch_v4` liefert bei Erfolg `status`, `sourceAuthorityVersion` 4, `citizenshipCountryCode` `CH`, `destinationCountryCode` `AT`, `documentType` `passport`, `visaEffect` `not_required`, `visaMode` `visa_exempt`, `semanticScope`, `ruleVersion`, `sourceCheckedAt`, `verifiedAt`, `expiresAt`, `sourceUrls`. Sonst `{status:'unavailable', destinationCountryCode:'AT'}`. |
| `scripts/db/official-truth-at-source-v4/production-source-v4.COMMIT-CANDIDATE.sql` | Dieselbe Antwort und dieselben Fakt-CHECKS: `source_checked_at<=verified_at`, `verified_at<expires_at`, `expires_at<=verified_at+1 hour`, `expires_at<=source_checked_at+3600 seconds`. Lesen nur wenn `instant_at>=verified_at` und `instant_at<expires_at`. |
| `scripts/db/official-truth-at-source-v4/assemble.mjs` | `PRIMARY_MAX_AGE_SECONDS = 3600`, `SEMANTIC_SCOPE = CH_AT_VALID_SWISS_PASSPORT_DIRECT_ENTRY_TOURIST_UP_TO_THREE_MONTHS_VISA_ONLY`. |
| `scripts/db/official-truth-at-source-v4/PACKAGE-MANIFEST.json` | Dieselben Werte, Status `CANDIDATE_UNAPPLIED`, `visitorScopeEnforcement = MISSING_ACTIVATION_PREREQUISITE`. |
| `scripts/db/official-truth-at-source-v4/module-source-v4.sql` | Quellenfrische: `p_requested<=p_at AND p_at<p_requested+interval '3600 seconds'`. Alter zählt ab dem frühesten Abrufauftrag. |
| `lib/readiness/official-truth-at-method-v1/at-source-v4-package.test.ts` | V4-Antwort bleibt für den bestehenden Besucherdecoder undisplayable. `sourceAuthorityVersion` 4 und `semanticScope` ändern daran nichts. |
| `lib/readiness/official-truth-at-method-v1/at-visitor-display.ts` | Bestehender Decoder akzeptiert nur `sourceAuthorityVersion` 3 und kennt `semanticScope` nicht. Diese Datei bleibt unverändert. |
| `docs/OFFICIAL_TRUTH_AT_CH_V4_HANDOFF_2026-12-23.md` | ATV4-F1: gültig ist ein Alter unter 3600 Sekunden, exakt 3600 Sekunden ist abgelaufen. ATV4-F2: exakter `semanticScope`. |
| S1–S3 unter `lib/readiness/official-truth-at-v1-s1` bis `s3` | Isolationsmuster, Schutz-Pins und Fail-closed-Grenzen. Historische S1-/S2-Testevidenz wird nicht übernommen. |

V3-Antwort zum Vergleich, `scripts/db/official-truth-at-stage2/renewal-core.CANDIDATE.sql`: dieselben Felder ohne `semanticScope` und mit `sourceAuthorityVersion` 3. Der S4-Decoder lehnt V3 ab.

## Feld- und Typvertrag

Nur ein einfaches Objekt mit genau diesen 13 Schlüsseln wird angenommen. Fehlende und unbekannte Felder werden abgelehnt. Typen sind strikt; Zeichenketten ersetzen keine Zahlen.

| Feld | Typ und Wert |
| --- | --- |
| `status` | exakt `'accepted'` |
| `sourceAuthorityVersion` | ganze Zahl, exakt `4` |
| `citizenshipCountryCode` | exakt `'CH'` |
| `destinationCountryCode` | exakt `'AT'` |
| `documentType` | exakt `'passport'` |
| `visaEffect` | exakt `'not_required'` |
| `visaMode` | exakt `'visa_exempt'` |
| `semanticScope` | exakt `CH_AT_VALID_SWISS_PASSPORT_DIRECT_ENTRY_TOURIST_UP_TO_THREE_MONTHS_VISA_ONLY` |
| `ruleVersion` | ganze Zahl von 1 bis 2147483646, Grenzen inklusive |
| `sourceCheckedAt` | kanonisches UTC `YYYY-MM-DDTHH:MM:SS.sssZ` |
| `verifiedAt` | kanonisches UTC `YYYY-MM-DDTHH:MM:SS.sssZ` |
| `expiresAt` | kanonisches UTC `YYYY-MM-DDTHH:MM:SS.sssZ` |
| `sourceUrls` | genau die drei amtlichen URLs in der V4-Reihenfolge BMI-Einreise, BMI-Visummatrix, Bern |

Die drei URLs:

1. `https://www.bmi.gv.at/202/fremdenpolizei_und_grenzkontrolle/start.html`
2. `https://www.bmi.gv.at/202/fremdenpolizei_und_grenzkontrolle/visumpflichtige_laender/start.html`
3. `https://www.bmeia.gv.at/oeb-bern/reise-nach-oesterreich/einreise-und-aufenthalt/wie-stelle-ich-einen-antrag/`

## R1-F1 – Eingabeidentität

Der Decoder nimmt nur eindeutige JSON-kompatible Dateneigenschaften an.

- Eigene Schlüssel werden mit `Reflect.ownKeys()` gelesen, Descriptoren mit `Object.getOwnPropertyDescriptor()`.
- Unbekannte eigene Eigenschaften, einschliesslich nicht-aufzählbarer Schlüssel und Symbol-Schlüssel, werden abgelehnt.
- Accessor-, Getter- und Setter-Eigenschaften auf gewöhnlichen Eingabeobjekten werden abgelehnt.
- Nicht-aufzählbare Pflichtfelder werden abgelehnt.
- Die zulässigen Werte werden genau einmal aus den geprüften Data-Property-Descriptors übernommen. Die weitere Prüfung und der eingefrorene interne Nachweis verwenden nur diese einmalig erfasste Datenbasis.
- `sourceUrls` wird ebenso einmal aus den Array-Descriptoren übernommen.
- `trustedServerTime` ist nur ein Uhrzeitparameter. Daraus entsteht keine Quellenautorität, keine Publikationsberechtigung und keine bestätigte Production-Charge.

Diese Prüfung gilt für gewöhnliche Objekte mit den genannten Descriptor-Eigenschaften. Sie behauptet nicht, sämtliche manipulierten JavaScript-Laufzeitobjekte erkennen zu können, insbesondere nicht beliebige Proxies.

## Zeitvertrag

Die vertrauenswürdige Serverzeit ist eine explizite zweite Eingabe `trustedServerTime`. Fehlt sie, wird abgelehnt. Clientzeit im Readback ist ein unbekanntes Feld und wird abgelehnt.

- Ungültige oder nicht kanonische Zeitstempel werden abgelehnt.
- `sourceCheckedAt` oder `verifiedAt` nach der Serverzeit werden als zukünftig abgelehnt.
- Es gilt `sourceCheckedAt <= verifiedAt < expiresAt`.
- Quellenalter strikt `< 3600` Sekunden. `3599.999` Sekunden liegt innerhalb der Frist. Exakt `3600` Sekunden ist abgelaufen.
- Faktgültigkeit `expiresAt - verifiedAt` über 3600 Sekunden wird abgelehnt. Zusätzlich gilt `expiresAt <= sourceCheckedAt + 3600` Sekunden.
- Ein bereits abgelaufener Fakt (`Serverzeit >= expiresAt`) wird abgelehnt, auch wenn die Quelle noch frisch ist.
- Massgeblich ist die früheste Frist aus Quellenende und Faktende.

## Identitäten

Widersprüchliche Identitäten, etwa `CH` mit Ziel `DE` oder Ziel `AT` mit anderer Staatsangehörigkeit, werden abgelehnt. Fehlt eine Identität, greift die Feldprüfung. Andere vollständige, aber fremde Identitäten werden als Identitätsabweichung abgelehnt.

## Ergebnisobjekte

Erfolg:

- `status: 'internal_contract_proof'`
- `publicationAllowed: false`
- `sourceAuthorityClaimed: false`
- `productionBatchConfirmed: false`
- `customerAnswer` bleibt die neutrale Nichtverfügbarkeit

Ablehnung:

- `status: 'rejected'`
- `proof: null`
- dieselbe öffentliche Nichtverfügbarkeit

`projectAtV1S4PublicAnswer` gibt unabhängig vom internen Ergebnis nur die Nichtverfügbarkeit zurück.

## Pflichtprüfungen

`contract.test.ts` deckt die 12 TL-Fälle und die bisherigen Zusatzfälle:

1. Vollständig gültiger synthetischer V4-Readback ergibt einen internen Vertragsnachweis.
2. V3 statt V4 wird abgelehnt.
3. Abweichender CH→AT-Scope wird abgelehnt.
4. Fehlendes oder unbekanntes Feld wird abgelehnt.
5. Ungültiger oder zukünftiger Zeitstempel wird abgelehnt.
6. Quellenalter 3'599,999 Sekunden liegt innerhalb der Quellenfrist.
7. Quellenalter exakt 3'600 Sekunden ist abgelaufen.
8. Faktgültigkeit über 3'600 Sekunden wird abgelehnt.
9. Ein bereits abgelaufener Fakt wird abgelehnt.
10. Fehlende vertrauenswürdige Serverzeit wird abgelehnt.
11. Öffentliche Auskunft oder produktiver Import bleiben unmöglich.
12. Alle 28 bisherigen S1–S3-Schutz-Pins bleiben unverändert.
13. Widersprüchliche und fehlende Identitäten bleiben abgelehnt.

R1 ergänzt:

14. Nicht-aufzählbare eigene Properties, Symbol-Properties sowie Getter/Setter werden abgelehnt.
15. Nach der Prüfung bleibt der eingefrorene Nachweis unverändert, auch wenn das Originalobjekt danach mutiert wird.
16. `ruleVersion` an `min` und `max` inklusive wird angenommen, `min - 1` und `max + 1` werden abgelehnt.
17. Fehlende, doppelte, zusätzliche, vertauschte und abweichende Quellen-URLs werden abgelehnt.
18. Eine Faktgültigkeit innerhalb von 3'600 Sekunden wird abgelehnt, wenn `expiresAt` die Quellenfrist überschreitet.

## Lokale Prüfergebnisse nach R1

```text
node --import ./scripts/server-only-test-register.mjs --import tsx --test lib/readiness/official-truth-at-v1-s4/contract.test.ts
→ 18/18 PASS (13 bisherige Fälle plus fünf R1-Gegenproben)

node --import ./scripts/server-only-test-register.mjs --import tsx --test lib/readiness/official-truth-at-v1-s1/contract.test.ts lib/readiness/official-truth-at-v1-s1/browser.test.ts lib/readiness/official-truth-at-v1-s2/contract.test.ts lib/readiness/official-truth-at-v1-s3/contract.test.ts
→ 42/42 PASS
```

```text
NODE_OPTIONS=--max-old-space-size=8192 npm run typecheck
→ PASS

npm run lint
→ 0 Fehler, 227 bestehende Warnungen

NODE_OPTIONS=--max-old-space-size=8192 npm run build
→ PASS

npm run check:exports
→ PASS
```

CI auf Head `a564e6447a099f9abd29f2632dc0fb16e6e539ce` scheiterte an `check:exports`: die beiden Regelversionsgrenzen waren exportiert, aber ohne Aufrufer. Sie sind jetzt exportiert und werden von `contract.test.ts` für die Grenzwertprüfung verwendet.

## Schutzgrenzen

- Kein `fetch`, kein `supabase`, kein `pg`, kein RPC, kein HTTP-, Netz- oder DNS-Aufruf im Decoder.
- Kein Import aus S1, S2, S3, V2-Evidenz oder `at-visitor-display.ts`.
- Kein Modul unter `app/`, `components/`, `hooks/` oder ein bestehendes `lib/`-Modul importiert S4.
- Die produktive Route und der bestehende V3-Besucherdecoder bleiben byte-identisch.
- `docs/ACTIVE_WORK_STATUS.md` bleibt unverändert, weil der Schreibkorridor Bestandsdateien verbietet.

Die 28 Schutz-Pins sind die Vereinigung der bisherigen S1-, S2- und S3-Pinlisten.

## Restgrenzen

`PREPARED_DISABLED`. Kein Produktivpfad, keine Verdrahtung der bestehenden API-Route, keine Aktivierung, keine öffentliche positive Antwort. Der bestehende Web-Decoder bleibt bei V3. Runtime-Durchsetzung von Zweck und Dauer, `APPROVED_COPY`, V1-Publikationssperre und Besucherflag bleiben eigene Aktivierungsvoraussetzungen.

Nächster Schritt: Pflicht-CI auf dem neuen Draft-Head, danach STOP zur unabhängigen Exact-Head-TL-Abnahme. Kein Ready, kein Merge.
