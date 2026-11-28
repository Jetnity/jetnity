# Official Truth Durchstich A — AT-Leseadapter

**Stand:** 28. November 2026, nach TL CHANGES REQUIRED. Draft #1325.
Branch `official-truth-throughput-a-20261128`. Kein Ready, kein Merge, kein Deploy.
Vollzähler **1'358**. #1319 bleibt das Gedächtnis.

## Was der Adapter ist

`official_v3_throughput_read_private.read_at_v1(passport, as_of)` liest vorhandene Objekte. Er legt keine Faktentabelle an und nimmt keinen Hash, keine Methode und kein Original vom Aufrufer entgegen.

Research-Text für K1 entsteht nur, wenn `official_v3_at_private.whole_originals_v2` den BMI-Matrixkörper mit generiertem Digest enthält, der Katalog-Alarm `official_v3_guard_private.alarm_status_v1()` wirklich `current` ist, und `at_bmi_matrix_source_binding_v1` die Zeile liefert. CH bleibt `ch_fza_free_movement`, DE `eu_free_movement`, AT nur bei Klasse `H` Eigenstaat. Die produktive Antwort bleibt `derzeit nicht verfügbar`. `qualifiedFact` bleibt falsch.

Ein CH-Fact aus `verified_visas_v3` wird nur angezeigt, wenn seine `chain_digest` zur Kette der gespeicherten Originale passt und `as_of` im damaligen Fenster liegt. Ausserhalb des Fensters ist er abgelaufen. DE und AT erben diese Methode nicht. `ch_visa_facts_v4` hat in diesem Repository keine Definition und ist `NOT_RUN`.

## Abdeckung in dieser Umgebung

| Pass | Slot | Zustand | Grund |
| --- | --- | --- | --- |
| CH, DE | K1 | unavailable | Originalkörper 498'415 Bytes / `fcec70eb…` nicht vorhanden. Ein kürzerer Körper scheitert am echten Check. |
| AT | K1 | unavailable | Dieselbe fehlende Matrix. Eigenstaat wird nicht erfunden. |
| CH, DE, AT | K2 | unavailable | Dokumentoriginal nicht an den Pass gebunden. |
| CH, DE, AT | K3 | unavailable | Freizügigkeitsaufenthalt nicht aus dem Körper gelesen. Drittstaaten-90/180 wird nicht übertragen. |
| CH, DE, AT | K4 | unavailable | Sozialministerium-Original nicht geladen. Keine allgemeine Impffreiheit. |
| CH, DE, AT | K5 | unavailable | MeldeG-Original nicht geladen. Visumformulare gelten nicht als Freizügigkeitsmeldung. |
| CH, DE, AT | K6 | unavailable | Registriername `bmi-child-entry` ist keine geprüfte Minderjährigenregel. |
| CH, DE, AT | Z1–Z4 | unavailable, nicht blockierend | Original nicht geladen. Vollprofil bleibt 0. |
| CH | historischer Fact | nicht angezeigt | Originalkette fehlt. Fact 144 auf `ch_visa_facts_v4`: `NOT_RUN`. |
| FR | F13512 | keine Vollabnahme | Installer nennt 93'694 Bytes / `a49a6e0b…`, `research_only`, 0 positive Fakten. Relation hier nicht geladen. Weitere FR-Originale und Scopebindung fehlen. |

`AT:bmeia-visa-fees` mit 555'669 Bytes passt nicht in den Check `observations_v1` (Maximum 131'072). Die Körper von Grenz-, Kinder- und Gesundheitsbelegen sind hier nicht vorhanden. Hash und HTTP 200 sind kein Rechtsbeleg.

## Gemessen

Wegwerf-PostgreSQL 17, keine gehostete Verbindung:

```sh
node --experimental-test-module-mocks --import ./scripts/server-only-test-register.mjs --import tsx --test --test-concurrency=1 \
  lib/readiness/official-truth-v3-throughput-read-contract-a-1.test.ts
```

2 bestanden, 0 fehlgeschlagen. Der Lauf benutzt die bestehenden Definitionen von `whole_originals_v2` und `verified_visas_v3`, weist einen Stub-Alarm zurück und hält die produktive Antwort aus.

`NOT_RUN`: positive K1-Texte, Live-BG1, MA1-Freigabe, `ch_visa_facts_v4`, gehostete Installation, Preview, G1–G5.

Phase-0-CI und `vercel.json` sind unverändert. Die Selektor-Pins aus dem vorherigen Head bleiben, weil die Dateiliste nicht erneut geändert wurde.
