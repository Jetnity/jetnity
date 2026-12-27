# RP-WEG-P1 – Isoliertes lesendes Weg-Verbinder-Modell

Stand: 27. Dezember 2026  
Auftrag: «Jetnity Arbeitsplan Update 14», Folgeauftrag nach `DIAGNOSE-TL-PASS` auf PR #1412  
Zustand: `PREPARED_DISABLED`  
Branch: `feat/workspace-rp-weg-p1-20261227`  
Basis: `53d85c310e9aa9962a3f952c152534ecbf196100`  
Kosten: CHF 0  
Ready/Merge/Deploy: nein

`docs/ACTIVE_WORK_STATUS.md`, `ROADMAP.md`, `DESIGN_SYSTEM.md` und `DECISIONS.md` bleiben unverändert, weil der Schreibkorridor nur die acht neuen Dateien zulässt. Dieser Bericht ist der Live-Handoff dieses Slices.

PR #1412 bleibt eingefroren. Es gibt keine Imports aus `scripts/workspace-rp-weg-d0`, aus #1407 oder aus #1411.

## Ziel

Ein isoliertes, rein lesendes Weg-Verbinder-Modell. Es darf in diesem Slice von keinem produktiven Verbraucher importiert werden. Ein Weg-Kandidat ist keine bestätigte Route, keine Buchung und keine Verkehrsmittelentscheidung.

## Architektur

```
Trip (kanonischer Reisegraph)
  → chronologischeLaeufe()     Tagesfolge; ungültig = keine Tageskandidaten
  → etappenAgenda()            Vorschau, max. 3 Einträge, bestehende Sortierung
  → planStrecken()             vorhandene Aufenthaltsstrecken und Zuordnung
  → wegKandidatenLesen()       mögliche Weg-Kandidaten, PREPARED_DISABLED
```

Wiederverwendet, nicht kopiert:

- `chronologischeLaeufe` aus `lib/trips/n12-chronology-1/laeufe.ts`
- `etappenAgenda` aus `lib/trips/etappen-tagesagenda.ts`
- `planStrecken` aus `lib/trips/reiseplan.ts`
- Typen `Trip`, `TripDay`, `TripItem`, `TripStage` aus `types/trips.ts`

Die Agenda-Vorschau liefert dieselben Planpunkt-Instanzen. Das Modell speichert Eintrags-IDs und liest Ortsfelder, ohne Planpunkte zu klonen.

## Vertrag

`wegKandidatenLesen(reise)` liefert:

- `zustand: 'PREPARED_DISABLED'`
- bei gültiger Chronologie: `tage` und `aufenthalte`
- bei ungültiger Chronologie: `chronologieGueltig: false`, `tage: []`, Aufenthaltskandidaten ohne zeitlich gesicherte Verbindung

Identitäten bleiben getrennt:

- Eintrag: `vonEintragId` / `nachEintragId`
- Etappe: `vonEtappeId` / `nachEtappeId`, nur wenn die kanonische Etappe genau einmal existiert
- Ort: `vonPlaceId` / `nachPlaceId`
- Kante: `kanteId` der bestehenden `planStrecken()`-Referenz

Regeln:

1. Zwei verschiedene belegte Place-IDs können `ortsstand: 'moeglich'` begründen. Das ist keine Route.
2. Fehlende richtungsbezogene Endpunkte bleiben `ort_fehlt`. Der andere Endpunkt wird nicht eingesetzt.
3. Gleichnamige Orte ohne eindeutige Place-ID bleiben `mehrdeutig`.
4. Bei mehr als drei Agenda-Einträgen bleibt der vollständige Wegverlauf offen. Es gibt keinen Ersatzsortierer.
5. Ungültige Chronologie, `Zeit prüfen`, fehlende Uhrzeit oder ungültiges Datum setzen `zeitlichGesichert: false`.
6. `zuordnungStand` und `buchungStatus` bleiben getrennt von `ortsstand`.
7. Dieselbe Place-ID führt wiederholte Aufenthalte nicht zusammen. `stage-basel-1` und `stage-basel-2` bleiben verschieden.
8. `dauerMinuten` und `distanzMeter` bleiben `null`.
9. Nachtfahrten bleiben ein Originaleintrag. Der Ankunftstag erhält keine Kopie.

Die vollständige Tagesreihenfolge über drei Einträge hinaus würde eine Änderung von `etappenAgenda()` erfordern. Dieser Slice ändert das Architekturmodul nicht und lässt den Wegverlauf in diesem Fall offen.

## Fixtures und Nachweise

`lib/trips/rp-weg-1/fixture.ts` enthält die 17 D0/R1-Szenarien als synthetische Reisen.  
`lib/trips/rp-weg-1/modell.test.ts` prüft diese Szenarien plus die fünf P1-Auflagen.  
`scripts/workspace-rp-weg-p1/nachweis.json` hält den Szenarienstand fest.

## Nicht-Verwendung

Kein produktiver Pfad unter `app/`, `components/`, `hooks/`, `lib/` ausserhalb dieses Moduls, `types/`, `config/` oder `utils/` importiert `lib/trips/rp-weg-1`. Nachweis:

- `lib/trips/rp-weg-1/modell.test.ts`
- `node scripts/workspace-rp-weg-p1/pruefen.mjs`

## Geschützte Hashes

Algorithmen: `git hash-object` und SHA-256 auf der Basis `53d85c310e9aa9962a3f952c152534ecbf196100`. Dieselben Werte prüft `scripts/workspace-rp-weg-p1/geschuetzte-hashes.json`.

## Nicht-Ziele

- keine UI-Aktivierung
- keine Änderung bestehender Reiseplan-Komponenten
- kein Routing, kein Geocoding, keine Provider-Abfrage
- keine DB-, Auth- oder RLS-Änderung
- keine Übernahme aus #1412, #1407 oder #1411
- kein Ready, kein Merge, kein Deploy

## Nächster Schritt

STOP zur unabhängigen Exact-Head-Abnahme durch «Jetnity Arbeitsplan Update 14».
