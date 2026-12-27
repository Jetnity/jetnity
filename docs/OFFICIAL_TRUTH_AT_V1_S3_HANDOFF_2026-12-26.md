# AT-V1-S3 – Isolierte HTTP-Grenze und sichere Antwortprojektion, PREPARED_DISABLED

Stand: 27.12.2026  
Status: **DRAFT / PREPARED_DISABLED / RESEARCH_ONLY / CHF 0 / R1**  
Auftrag: «Jetnity Hauptplan 112», AT-V1-S3 und Nacharbeit AT-V1-S3-R1.  
Basis: `main` `7fc51b35a972cf75e4e1d48c5e433009b42f129f`.  
Vorheriger Head: `bd5b647221d23f540b7a2d3ca65411a14cdd3c72`.  
Branch: `feat/official-truth-at-v1-s3-20261226`.  
PR: #1405 bleibt Draft.

Kein Ready, kein Merge, kein Deploy, keine Aktivierung, keine Production-Abfrage, keine DB-, Auth-, RLS- oder ENV-Änderung. Official Truth bleibt RESEARCH_ONLY.

## Was dieser Slice leistet

Isolierte Vorbereitung der späteren HTTP-Grenze:

- nur `POST`
- nur `application/json`, optional mit `; charset=utf-8`
- Byte-Obergrenze 1'024, auch bei fehlendem oder zu kleinem `Content-Length`
- Abbruch über `AbortSignal` vor und während des Body-Lesens
- Roh-JSON über den abgenommenen S2-Umschlag, inklusive Ablehnung doppelter Schlüssel und führendem Unicode-BOM
- Server-Evidenz und Serverzeit nur über einen getrennten serverseitigen Parameter
- jede interne Entscheidung wird auf dieselbe öffentliche Nichtverfügbarkeitsantwort projiziert

Auch ein vollständig gültiger Scope bleibt geschlossen. Es gibt keine Kundenauskunft, keine Datenbankabfrage und keine Veröffentlichung.

## Schreibkorridor nach R1

Neu und isoliert:

- `lib/readiness/official-truth-at-v1-s3/request-boundary.ts`
- `lib/readiness/official-truth-at-v1-s3/public-response.ts`
- `lib/readiness/official-truth-at-v1-s3/contract.test.ts`
- dieses Handoff

R1 ändert zusätzlich genau eine Bestandsdatei:

- `lib/readiness/official-truth-at-v1-s2/contract.test.ts`

`public-response.ts` bleibt gegenüber Head `bd5b647221d23f540b7a2d3ca65411a14cdd3c72` unverändert. S2-Laufzeitmodule, die produktive API-Route, V1–V4, S1, SQL, BG1, CI, `package.json`, Lockfile, `DECISIONS.md`, `ROADMAP.md` und `docs/ACTIVE_WORK_STATUS.md` bleiben unverändert.

## R1-F1 – S2-Verbraucherscan

S2-Fall 16 lässt nur diese beiden repository-relativen Pfade als isolierte S2-Verbraucher zu:

- `lib/readiness/official-truth-at-v1-s3/request-boundary.ts`
- `lib/readiness/official-truth-at-v1-s3/public-response.ts`

Beide Verbraucher werden weiterhin nachgewiesen. Jeder andere Verbraucher bleibt ein Testfehler. Es gibt keine pauschale Ausnahme für das gesamte S3-Verzeichnis. Synthetische Gegenproben erkennen zusätzliche, nicht zugelassene Verbraucher.

Neuer Git-Blob von `lib/readiness/official-truth-at-v1-s2/contract.test.ts`: `d3e4158933143d146ae56fd9f441a5f1f0688dee`. Nur dieser eine S3-Pin wurde fortgeschrieben.

## R1-F2 – BOM bleibt S2-Ablehnung

Der S3-Decoder setzt `ignoreBOM: true` und entfernt ein führendes U+FEFF nicht. Der unveränderte S2-Umschlag weist das BOM weiter als `invalid_json` ab. Die öffentliche Antwort bleibt neutral `unavailable`.

## S2 ohne Duplikation

`request-boundary.ts` prüft nur Transport: Methode, Content-Type, Byte-Cap, Abort, UTF-8 sowie clientseitige Header-, Query- und Request-Autorität. Danach ruft es direkt `parseAtV1S2RequestEnvelope` und `evaluateAtV1S2DisabledGate` auf. Scope-, Bestätigungs-, Duplikat- und Evidenzregeln bleiben in S2.

`boundAtV1S2ConfirmedScope` wird nur in `contract.test.ts` als Fixture verwendet. `request-boundary.ts` und `public-response.ts` importieren diese Testhilfe nicht und ersetzen fehlende Evidenz nicht durch historische Testdaten.

## Sicherheits- und Leckagegarantien

- Client-Payload, Header und Query können Evidenz, Freigaben oder Serverzeit nicht als Serverwerte einschleusen.
- Fehlende oder abgelaufene Server-Evidenz bleibt intern `missing_evidence` bzw. `expired_evidence` und öffentlich `unavailable`.
- `public-response.ts` gibt in allen Fällen denselben eingefrorenen Körper `{ status, title, message }` plus `Cache-Control: no-store` und `Content-Type: application/json; charset=utf-8` aus.
- Interne Gründe, Forschungszitate, Quellen, Zeitstempel und Stacktraces erscheinen nicht in der öffentlichen Antwort.

## Prüfbefehle und lokale Ergebnisse nach R1

```text
node --import ./scripts/server-only-test-register.mjs --import tsx --test lib/readiness/official-truth-at-v1-s1/contract.test.ts
→ 10/10 PASS

node --import ./scripts/server-only-test-register.mjs --import tsx --test lib/readiness/official-truth-at-v1-s2/contract.test.ts
→ 16/16 PASS

node --import ./scripts/server-only-test-register.mjs --import tsx --test lib/readiness/official-truth-at-v1-s3/contract.test.ts
→ 12/12 PASS (10 bisherige Fälle plus BOM-Test 5b und Verbraucher-Gegenprobe 11)
```

```text
NODE_OPTIONS=--max-old-space-size=8192 npm run typecheck
→ PASS

npm run lint
→ 0 Fehler, 227 bestehende Warnungen

NODE_OPTIONS=--max-old-space-size=8192 npm run build
→ PASS
```

## Null DB, null Netzwerk, null produktive Importpfade

`request-boundary.ts` und `public-response.ts` enthalten kein `fetch`, `supabase`, `pg`, `http`/`https`, `net` oder `dns`. Kein produktives Modul ausserhalb der zwei zugelassenen S3-Dateien importiert S2. Kein Modul unter `app/`, `components/`, `hooks/` oder ein bestehendes `lib/`-Modul ausserhalb von `lib/readiness/official-truth-at-v1-s3/` importiert S3. Die produktive Route bleibt byte-identisch.

## Restgrenzen

`PREPARED_DISABLED`. Kein Produktivpfad, keine Verdrahtung der bestehenden API-Route, keine Aktivierung. Nächster Schritt: Pflicht-CI auf dem neuen Draft-Head, danach STOP zur unabhängigen Exact-Head-TL-Abnahme. Kein Ready, kein Merge.
