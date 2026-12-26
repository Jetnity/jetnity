# AT-V1-S2 – Produktive Scope-Durchsetzung vorbereiten, PREPARED_DISABLED

Stand: 26.12.2026  
Status: **DRAFT / PREPARED_DISABLED / RESEARCH_ONLY / CHF 0**  
Auftrag: «Jetnity Hauptplan 112», DEVELOPMENT GO / PREPARED_DISABLED.  
Basis: `main` `7dc3279fc2476d8f7c03f60fc3eac7406bdf8815`.  
Branch: `feat/official-truth-at-v1-s2-20261226`.

Kein Ready, kein Merge, kein Deploy, keine Aktivierung, keine Production-Abfrage, keine DB-, Auth-, RLS- oder ENV-Änderung. Official Truth bleibt RESEARCH_ONLY.

## Was dieser Slice leistet

Isolierte Vorbereitung der späteren produktiven Scope-Durchsetzung. Der Vertrag nimmt nur den engen CH→AT-Visum-Scope an und bleibt danach geschlossen:

- Schweizer Staatsangehörigkeit
- gültiger Schweizer Reisepass
- Österreich als Zielland
- direkte touristische Einreise
- Aufenthalt bis drei Monate
- ausschliesslich Visumpflicht

Kanonische Werte folgen dem unveränderten V2-Vertrag, insbesondere `citizenshipCountryCode: CH`, `documentType: swiss_passport` und `purpose: tourist_short_stay`. Fehlende Angaben werden nicht ergänzt. Bestätigungen sind an die aktuellen Feldwerte gebunden.

Auch ein vollständig gültiger Scope löst keine Kundenauskunft, keine Datenbankabfrage und keine Veröffentlichung aus.

## Schreibkorridor

Neu und isoliert:

- `lib/readiness/official-truth-at-v1-s2/scope-input.ts`
- `lib/readiness/official-truth-at-v1-s2/request-envelope.ts`
- `lib/readiness/official-truth-at-v1-s2/disabled-gate.ts`
- `lib/readiness/official-truth-at-v1-s2/contract.test.ts`
- dieses Handoff

Unverändert bleiben V1/V2, V3/V4, S1, die produktive API-Route `app/api/readiness/at-visa/route.ts`, `APPROVED_COPY`, Besucherflags, SQL, BG1, CI, `package.json` und `docs/ACTIVE_WORK_STATUS.md`. Der TL-Auftrag verbietet Bestandsänderungen in diesem Slice ausdrücklich.

## Transport und Fail-closed

- Anfragegrenze 1'024 Bytes wie die bestehende AT-Visa-API.
- Nur rohes JSON. Bereits geparste Objekte, ungültiges JSON und doppelte Schlüssel werden abgewiesen.
- Unbekannte Felder, falsche Typen und clientseitige Freigabe-, Quellen- oder Evidenzangaben werden abgewiesen.
- Fehlende oder abgelaufene Evidenz ergibt keine Auskunft. Historische V2-Testdaten ersetzen fehlende Evidenz nicht.
- `RESEARCH_ONLY` und `PREPARED_DISABLED` halten die Veröffentlichung geschlossen.
- Geschlossene Ergebnisobjekte enthalten keinen positiven Forschungsentscheid, kein Besucherpaket und keine amtliche Aussage.

## S1-Schutzauflage

S1 bleibt unverändert und isoliert. S2 übernimmt nicht:

- den automatischen Ersatz fehlender Evidenz durch historische Testdaten;
- interne positive Forschungsentscheidungen innerhalb geschlossener Darstellungsobjekte;
- Bestätigungen, die nach einer Änderung der zugehörigen Eingabefelder bestehen bleiben.

## Pflichtfälle

`contract.test.ts` deckt die 16 TL-Fälle: gültiger Scope mit gesperrter Veröffentlichung, fehlende Pflichtangabe, fehlende Bestätigung, mehrere Staatsangehörigkeiten, anderes Land, ungültiger Pass oder ID-Karte, Arbeit statt Tourismus, Aufenthalt über drei Monate, Transit, unbekannte Felder oder falsche Typen, manipulierte Freigabe- oder Evidenzangaben, doppelte JSON-Schlüssel, fehlende oder abgelaufene Evidenz, gültiger Scope bei RESEARCH_ONLY, null Datenbank- und Netzwerkaufrufe, null produktive Importpfade.

## Geschützte Identitäten auf der Basis

| Datei | Git-Blob |
| --- | --- |
| `app/api/readiness/at-visa/route.ts` | `b96ce92aa9786e66156a919dccfd9ca8b82aabed` |
| `lib/readiness/official-truth-at-ch-product-v2/contract.ts` | `5eea0889756263fd79073de7091057755d7c4144` |
| `lib/readiness/official-truth-at-method-v1/at-visa-http.ts` | `f442c3888c709c5ec306a9abcae8d58dc268e0a2` |
| `lib/readiness/official-truth-at-method-v1/at-visitor-release-server.ts` | `59adf0c343b47c88b9f3a93bca52c2da4503e571` |
| `docs/ACTIVE_WORK_STATUS.md` | `90bb112f8006faf5285d51b9fcfeb2183556beb8` |
| `package.json` | `e90bafaf7f7e99ba241527bde40584973c0467c9` |
| `.github/workflows/ci.yml` | `dedd9922cfdc0f42955f82a2ecc43adae9d21591` |

S1-Dateien bleiben auf den Basis-Blobs. Der Vertragstest prüft die vollständige Schutzliste.

## Produktiver Importpfad

Kein Modul unter `app/`, `components/`, `hooks/` oder ein bestehendes `lib/`-Modul importiert S2. Die produktive Route bleibt byte-identisch und enthält `official-truth-at-v1-s2` nicht.

## Nächster Schritt

Pflicht-CI auf dem Draft-Head, danach STOP zur unabhängigen Exact-Head-TL-Abnahme. Kein Ready, kein Merge, keine Aktivierung.
