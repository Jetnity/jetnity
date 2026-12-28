# AT-V1-S1 – Offline-Durchstich CH→AT, RESEARCH_ONLY

Stand: 26.12.2026  
Status: **DRAFT / RESEARCH_ONLY / isolierter Testharness / CHF 0**  
Auftrag: «Jetnity Hauptplan 112», DEVELOPMENT GO / RESEARCH_ONLY.  
Basis: `main` `c9016ecb13e7fce73e254a50da6b67cff2f63bb1`.  
Branch: `feat/official-truth-at-v1-s1-20261226`.

Kein Ready, kein Merge, kein Deploy, keine Production-Abfrage, keine DB-, Auth-, RLS- oder ENV-Änderung. Official Truth bleibt RESEARCH_ONLY.

## Was dieser Slice leistet

Kleinster isolierter Offline-Durchstich:

amtliche V2-Evidenz → expliziter Scope mit unvorausgewählten Bestätigungen → deterministischer Forschungsentscheid → gemeinsame Darstellung für `/einreise` und Workspace «Einreise & Visum».

Ausschliesslich Schweizer Staatsangehörigkeit, gültiger Schweizer Reisepass, Österreich, direkte Einreise, Tourismus, Aufenthalt bis drei Monate, nur Visumpflicht.

## Schreibkorridor

Neu und isoliert:

- `lib/readiness/official-truth-at-v1-s1/scope.ts`
- `lib/readiness/official-truth-at-v1-s1/decision.ts`
- `lib/readiness/official-truth-at-v1-s1/presentation.ts`
- `lib/readiness/official-truth-at-v1-s1/isolated-harness.tsx`
- `lib/readiness/official-truth-at-v1-s1/contract.test.ts`
- `lib/readiness/official-truth-at-v1-s1/browser.test.ts`
- dieses Handoff

Unverändert bleiben V1/V2-Verträge, die produktive API-Route, der V3/V4-Decoder, `APPROVED_COPY`, Besucherflags, Production-Schalter, SQL, Migrationen, BG1, `package.json`, Lockfile, Pflicht-CI und `docs/ACTIVE_WORK_STATUS.md`. Der TL-Auftrag verbietet die Statusdatei in diesem Slice ausdrücklich.

## Grenzen

- Positive Anzeige nur im lokalen bzw. CI-internen Harness mit kontrollierter Testzeit `2026-12-23T16:20:00.000Z` und der Kennzeichnung `TESTDATEN / kontrollierte Testzeit`.
- Die historische V2-Prüfung `2026-12-23T16:09:06.051Z` wird nicht verlängert. Mit aktuellem Kalenderstand ist die 24-Stunden-Grenze abgelaufen und der Entscheid `unavailable`.
- V4-Frische bleibt 3600 Sekunden.
- Veränderte Quellenbytes bleiben STOP über den unveränderten V2-Prüfkern.
- Keine öffentliche Route, kein ENV-Schalter, kein produktiver Import.
- Sichtbare Harness-Copy verwendet nicht das Wort «KI».

## Aktivierungsgates, unverändert offen

Owner+AAL2-Methodenfreigabe, Produktfreigabe, `APPROVED_COPY`, Besucherflag, Production-Inventar, aktuelle Quellen unter der V4-3600-Sekunden-Grenze, Runtime-Durchsetzung von Zweck und Dauer im bestehenden Webpfad, unabhängige Exact-Head-TL-Abnahme.

## Nächster Schritt

Pflicht-CI auf dem Draft-Head, danach STOP zur unabhängigen Exact-Head-TL-Abnahme. Kein Ready, kein Merge.
