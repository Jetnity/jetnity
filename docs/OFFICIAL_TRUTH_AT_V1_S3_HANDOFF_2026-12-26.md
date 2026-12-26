# AT-V1-S3 – Isolierte HTTP-Grenze und sichere Antwortprojektion, PREPARED_DISABLED

Stand: 26.12.2026  
Status: **DRAFT / PREPARED_DISABLED / RESEARCH_ONLY / CHF 0**  
Auftrag: «Jetnity Hauptplan 112», AT-V1-S3.  
Basis: `main` `7fc51b35a972cf75e4e1d48c5e433009b42f129f`.  
Branch: `feat/official-truth-at-v1-s3-20261226`.

Kein Ready, kein Merge, kein Deploy, keine Aktivierung, keine Production-Abfrage, keine DB-, Auth-, RLS- oder ENV-Änderung. Official Truth bleibt RESEARCH_ONLY.

## Was dieser Slice leistet

Isolierte Vorbereitung der späteren HTTP-Grenze:

- nur `POST`
- nur `application/json`, optional mit `; charset=utf-8`
- Byte-Obergrenze 1'024, auch bei fehlendem oder zu kleinem `Content-Length`
- Abbruch über `AbortSignal` vor und während des Body-Lesens
- Roh-JSON über den abgenommenen S2-Umschlag, inklusive Ablehnung doppelter Schlüssel
- Server-Evidenz und Serverzeit nur über einen getrennten serverseitigen Parameter
- jede interne Entscheidung wird auf dieselbe öffentliche Nichtverfügbarkeitsantwort projiziert

Auch ein vollständig gültiger Scope bleibt geschlossen. Es gibt keine Kundenauskunft, keine Datenbankabfrage und keine Veröffentlichung.

## Schreibkorridor

Neu und isoliert:

- `lib/readiness/official-truth-at-v1-s3/request-boundary.ts`
- `lib/readiness/official-truth-at-v1-s3/public-response.ts`
- `lib/readiness/official-truth-at-v1-s3/contract.test.ts`
- dieses Handoff

Unverändert bleiben V1–V4, S1, S2, die produktive API-Route, Besucherflags, SQL, BG1, CI, `package.json`, Lockfile, `DECISIONS.md`, `ROADMAP.md` und `docs/ACTIVE_WORK_STATUS.md`.

## S2 ohne Duplikation

`request-boundary.ts` prüft nur Transport: Methode, Content-Type, Byte-Cap, Abort, UTF-8 sowie clientseitige Header-, Query- und Request-Autorität. Danach ruft es direkt `parseAtV1S2RequestEnvelope` und `evaluateAtV1S2DisabledGate` auf. Scope-, Bestätigungs-, Duplikat- und Evidenzregeln bleiben in S2.

`boundAtV1S2ConfirmedScope` wird nur in `contract.test.ts` als Fixture verwendet. `request-boundary.ts` und `public-response.ts` importieren diese Testhilfe nicht und ersetzen fehlende Evidenz nicht durch historische Testdaten.

## Sicherheits- und Leckagegarantien

- Client-Payload, Header und Query können Evidenz, Freigaben oder Serverzeit nicht als Serverwerte einschleusen.
- Fehlende oder abgelaufene Server-Evidenz bleibt intern `missing_evidence` bzw. `expired_evidence` und öffentlich `unavailable`.
- `public-response.ts` gibt in allen Fällen denselben eingefrorenen Körper `{ status, title, message }` plus `Cache-Control: no-store` und `Content-Type: application/json; charset=utf-8` aus.
- Interne Gründe, Forschungszitate, Quellen, Zeitstempel und Stacktraces erscheinen nicht in der öffentlichen Antwort.

## Prüfbefehle und lokale Ergebnisse

```text
node --import ./scripts/server-only-test-register.mjs --import tsx --test lib/readiness/official-truth-at-v1-s3/contract.test.ts
→ 10/10 PASS

node --import ./scripts/server-only-test-register.mjs --import tsx --test lib/readiness/official-truth-at-v1-s2/contract.test.ts
→ 15/16 PASS, Fall 16 FAIL

node --import ./scripts/server-only-test-register.mjs --import tsx --test lib/readiness/official-truth-at-v1-s1/contract.test.ts
→ 10/10 PASS

NODE_OPTIONS=--max-old-space-size=8192 npm run typecheck
→ PASS

npm run lint
→ 0 Fehler, 227 bestehende Warnungen

npm run check:dead / check:exports / check:deps
→ PASS

NODE_OPTIONS=--max-old-space-size=8192 npm run build
→ PASS
```

S3-Fälle: gültiger POST, falsche Methode und Content-Type, Byte-Cap inklusive Stream ohne oder mit falschem `Content-Length`, exakte 1'024-Byte-Grenze, Abort, doppelte Schlüssel, ungültiges JSON, ungültiger Scope, fehlende Bestätigung, manipulierte Client-Autorität, fehlende oder abgelaufene Server-Evidenz, neutrale Projektion, null DB-/Netzwerkaufrufe, null produktive S3-Importpfade.

## Null DB, null Netzwerk, null produktive S3-Pfade

`request-boundary.ts` und `public-response.ts` enthalten kein `fetch`, `supabase`, `pg`, `http`/`https`, `net` oder `dns`. Kein Modul unter `app/`, `components/`, `hooks/` oder ein bestehendes `lib/`-Modul ausserhalb von `lib/readiness/official-truth-at-v1-s3/` importiert S3. Die produktive Route bleibt byte-identisch.

## Offener Konflikt mit dem unveränderten S2-Fall 16

S2-Fall 16 behandelt jede Nicht-Testdatei ausserhalb von `lib/readiness/official-truth-at-v1-s2/` als produktiven Verbraucher, sobald sie S2 erwähnt. Der S3-Auftrag verlangt den direkten S2-Aufruf und verbietet zugleich jede S2-Änderung. Deshalb schlägt der unveränderte S2-Fall 16 fehl und nennt genau die beiden neuen S3-Module. Die produktive Route, `/einreise` und der V3/V4-Decoder bleiben ohne S2-Import.

Empfehlung für die TL-Abnahme: den S2-Verbraucherscan um den isolierten S3-Korridor erweitern, analog zur bestehenden Ausnahme für das S2-Verzeichnis. Das braucht eine ausdrückliche Korridorfreigabe. Ohne diese Änderung bleibt die Pflicht-CI auf diesem Head voraussichtlich rot.

## Restgrenzen

`PREPARED_DISABLED`. Kein Produktivpfad, keine Verdrahtung der bestehenden API-Route, keine Aktivierung. Nächster Schritt: Pflicht-CI auf dem Draft-Head, danach STOP zur unabhängigen Exact-Head-TL-Abnahme. Kein Ready, kein Merge.
