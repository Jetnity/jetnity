# Official Truth Durchstich A — V3-Lesevertrag K1–K6

**Stand:** 28. November 2026. Draft #1325, Branch `official-truth-throughput-a-20261128`.
Ausgang `6b50107d2278b706d7131f50325ca72fb16ef539`. Kein Ready, kein Merge, kein Deploy.
Vollzähler **1'358** unverändert. #1319 bleibt das Gedächtnis.

## Dateien

- `scripts/db/official-truth-v3-throughput-read-contract-a-1/candidate.sql` — unapplied Nachfolger
- `scripts/db/official-truth-v3-throughput-read-contract-a-1/predecessor-fixture.sql` — nur lokaler PG17-Unterbau
- `scripts/db/official-truth-v3-throughput-read-contract-a-1/README.md`
- `lib/readiness/official-truth-v3-throughput-read-contract-a-1/contract.ts`
- `lib/readiness/official-truth-v3-throughput-read-contract-a-1/reader.ts`
- `lib/readiness/official-truth-v3-throughput-read-contract-a-1.test.ts`
- `scripts/official-truth-v3-test-selection.mjs` und `scripts/official-truth-v3-test-selection.test.mjs` — eine zusätzliche hosted-PG17-Pflichtprüfung
- `lib/readiness/official-truth-aa-revision-probe-1-policy.ts` — exakte Byte-Pins dieser beiden Dateien

`.github/workflows/ci.yml` und `vercel.json` bleiben auf dem Phase-0-Stand. Die CI-Datei ist weiterhin 53'746 Bytes, SHA-256 `c0caf615d5fb00a9905bba326abe3056879d919165ef3690a4891e34f436c33d`.

## Schutz- und Schemaabhängigkeit

Der Kandidat legt nur `official_v3_throughput_read_private` an. Er erwartet die vorhandenen Namen

- `jetnity_global_research_private.destinations_v1`, `passport_priority_v1`, `cases_v1`, `topics_v1`
- `jetnity_source_registry_private.sources_v1`, `passport_scope_v1`, `topic_scope_v1`
- `jetnity_release_review_private.passport_topic_status_v1`
- `public.official_v3_guard_alarm_status_v1()` und `official_v3_guard_private.ma1_status_v1()`

und verweigert die Installation, wenn Fälle qualifiziert, Themen positiv erlaubt oder die Release-Sicht eine positive Antwort enthält. Die 26 Themen bleiben der Locator. Die Launch-Slots sind die Projektion aus #1323 `beb3e4015bd59215e1ce9daf51408756cc7f4d78`:

| Slot | Historische Themen | Tor |
| --- | --- | --- |
| K1 | visa, electronic_travel_authorization, entry_fees | Kern |
| K2 | passport, identity_document, passport_validity, blank_passport_pages | Kern |
| K3 | stay_limit | Kern |
| K4 | required_vaccinations, recommended_vaccinations, health_measures, health_documents | Kern |
| K5 | entry_forms, form_costs | Kern |
| K6 | minors, parental_consent | Kern |
| Z1 | financial_means | optional |
| Z2 | onward_return_ticket | optional |
| Z3 | transit | optional |
| Z4 | customs | optional |

Weiter nur historisch: insurance, fraud_warnings, booking_or_travel_document, dual_nationals, recent_changes, official_actions. #1324 `587751fe3ec25c4556e7d25539b3aed7df228181` bleibt unverändert; `K1_visa` … `Z4_customs` sind Aliase derselben zehn Slots.

Ob die genannten Research-Objekte auf einem gehosteten Dev- oder Production-Projekt bereits installiert sind, wurde nicht abgefragt. Die lokalen Tests benutzen eine kleine Fixture mit denselben Fail-closed-Invarianten, nicht die gehosteten Installer und nicht die Kardinalität 10'300.

## Vertrag

Identität ist Ziel, Passherkunft, Dokumentart, Zweck, Route, Regelklasse, Slot, Item und Bedingung. EU-Freizügigkeit (`DE`, `AT`), CH-FZA und Eigenstaat sind verschiedene Regelklassen. `CN-HK` und `CN-MO` bleiben eigene Ziele und sind keine Pässe. `GO` und `B_BEDINGT` verlangen im Aufruf die Originalbytes; gespeichert werden nur Digest und Länge. `N_A` ohne Rechtsgrundlage, fehlende Felder, abgelaufene Fenster, fremde Methode, fremder Pass, BG1 ungleich `current` und MA1 ungleich `approved` bleiben geschlossen. Ein abweichender Wiederimport bricht ab und lässt die alte Version stehen. Gleiche Bytes sind idempotent. Ein Widerruf ist eine neue Zeile. Optionale Lücken setzen ein vollständiges Kernprofil nicht auf null. `qualifiedFact` und `publicationAllowed` bleiben falsch. Die Besucherfunktion antwortet immer `derzeit nicht verfügbar`, und das Flag kann in diesem Paket nicht auf true gestellt werden. `/einreise` importiert den Vertrag nicht.

## Pilot

CH, DE und AT nach FR métropolitaine, gewöhnlicher Pass, touristischer Kurzaufenthalt: echte TL-Metadaten mit `HOLD` / `french_original_bytes_unavailable`. Amtliche URL nur `https://www.service-public.gouv.fr/particuliers/vosdroits/F13512` und als Formularhinweis `https://www.service-public.gouv.fr/particuliers/vosdroits/F33458`. Keine Originalbytes, kein neuer Abruf, keine Umgehung der 403-/JS-Hürde. Positive technische Fälle sind als `synthetic` gekennzeichnet.

## Gemessen und nicht gemessen

Gemessen lokal, Wegwerfcluster PostgreSQL 17, keine gehostete Verbindung:

```sh
node --experimental-test-module-mocks --import ./scripts/server-only-test-register.mjs --import tsx --test --test-concurrency=1 \
  lib/readiness/official-truth-v3-throughput-read-contract-a-1.test.ts
```

Ergebnis: 2 bestanden, 0 fehlgeschlagen. Der Lauf prüft kanonische Identität, alle zehn Slots, gebundenes `GO` ohne Qualifikation, `HOLD`, `N_A`, Originalbytes, Quelle, Daten, Ablauf, Widerspruch, Widerruf, fremden Pass, fremde Methode, Rechte, Doppelimport, Konflikt, atomaren Abbruch, Besucher-OFF, unveränderte Marker und die historischen Selektor-Bytes.

`NOT_RUN`: gehostete Installation, gehostete Kardinalität, BG1-Generation auf einem echten Projekt, Originalabruf, Preview, Browser, G1–G5, Production-Readback.

## Spätere G1-Voraussetzungen, nicht ausgeführt

Ein späteres Paket braucht ein eigenes PO-Go: Backup, Preflight, SHA, Rollback-Probe und Readback. Dieser Kandidat enthält kein `BEGIN` ausserhalb seiner eigenen Datei für ein gehostetes Ziel und wird hier nicht angewandt. Das Besucherflag braucht einen neuen Nachfolger; ein Update dieser Zeile ist durch den Check ausgeschlossen. Echte positive Pilotdaten brauchen zusätzlich die fehlenden französischen Originalbytes, Scope, Methode und Rechtsbeleg. Bis dahin bleibt die konkrete Antwort gesperrt.
