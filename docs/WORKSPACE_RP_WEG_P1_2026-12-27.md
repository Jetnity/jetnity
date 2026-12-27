# RP-WEG-P1 – Isoliertes lesendes Weg-Verbinder-Modell

Stand: 27. Dezember 2026  
Auftrag: «Jetnity Arbeitsplan Update 14», Folgeauftrag nach `DIAGNOSE-TL-PASS` auf PR #1412  
Nacharbeit: **RP-WEG-P1-R1** nach `CHANGES REQUIRED – P1-R1`  
Zustand: `PREPARED_DISABLED`  
Branch: `feat/workspace-rp-weg-p1-20261227`  
Basis: `53d85c310e9aa9962a3f952c152534ecbf196100`  
Ausgangs-Head P1: `78e3be9d6e4da28d078ef262bbcf5e04d4291469`  
Kosten: CHF 0  
Ready/Merge/Deploy: nein

`docs/ACTIVE_WORK_STATUS.md`, `ROADMAP.md`, `DESIGN_SYSTEM.md` und `DECISIONS.md` bleiben unverändert, weil der Schreibkorridor nur die acht P1-Dateien zulässt. Dieser Bericht ist der Live-Handoff dieses Slices.

PR #1412 bleibt eingefroren. Es gibt keine Imports aus `scripts/workspace-rp-weg-d0`, aus #1407 oder aus #1411.

`lib/trips/rp-weg-1/zustand.ts` und `scripts/workspace-rp-weg-p1/geschuetzte-hashes.json` bleiben byte-identisch.

## Ziel

Ein isoliertes, rein lesendes Weg-Verbinder-Modell. Es darf in diesem Slice von keinem produktiven Verbraucher importiert werden. Ein Weg-Kandidat ist keine bestätigte Route, keine Buchung und keine Verkehrsmittelentscheidung.

## Architektur

```
Trip (kanonischer Reisegraph)
  → chronologischeLaeufe()     kanonische Tagesfolge
  → etappenAgenda().vorschau   Eintragsfolge je Tag, max. 3
  → planStrecken()             vorhandene Aufenthaltsstrecken, belegt und Zuordnung
  → wegKandidatenLesen()       mögliche Weg-Kandidaten, PREPARED_DISABLED
```

Wiederverwendet, nicht kopiert:

- `chronologischeLaeufe` aus `lib/trips/n12-chronology-1/laeufe.ts`
- `etappenAgenda` aus `lib/trips/etappen-tagesagenda.ts`
- `planStrecken` aus `lib/trips/reiseplan.ts`
- `lokalePlanzeit` aus `lib/trips/trip-timeline-core-1.ts`
- Typen `Trip`, `TripDay`, `TripItem`, `TripStage` aus `types/trips.ts`

Die Agenda-Vorschau liefert dieselben Planpunkt-Instanzen. Das Modell speichert Eintrags-IDs und liest Ortsfelder, ohne Planpunkte zu klonen.

## Vertrag

`wegKandidatenLesen(reise)` liefert:

- `zustand: 'PREPARED_DISABLED'`
- bei gültiger Chronologie: `tage` in Chronologiefolge und `aufenthalte`
- bei ungültiger Chronologie: `chronologieGueltig: false`, `tage: []`, Aufenthaltskandidaten ohne zeitlich gesicherte Verbindung

Identitäten bleiben getrennt:

- Eintrag: `vonEintragId` / `nachEintragId`
- Etappe: `vonEtappeId` / `nachEtappeId`, nur wenn Kantenkennung und Ortsendpunkte zu genau einer kanonischen Etappe passen
- Ort: `vonPlaceId` / `nachPlaceId`
- Kante: `kanteId` der bestehenden `planStrecken()`-Referenz
- Zuordnungsbeleg: `belegt` aus `PlanStrecke.belegt`

Regeln:

1. Zwei verschiedene belegte Place-IDs können `ortsstand: 'moeglich'` begründen. Das ist keine Route.
2. Fehlende richtungsbezogene Endpunkte bleiben `ort_fehlt`. Der andere Endpunkt wird nicht eingesetzt. `startOrt()` / `zielOrt()` gelten nur für Mobilitätseinträge.
3. Gleichnamige Orte ohne eindeutige Place-ID bleiben `mehrdeutig`.
4. Bei mehr als drei Agenda-Einträgen bleibt der vollständige Wegverlauf offen. Es gibt keinen Ersatzsortierer.
5. `zeitlichGesichert` gilt nur mit Tagesdatum, Endzeit des Vorgängers und Startzeit des Nachfolgers. Eine reine Endzeit wie «Bis 17:00» ist keine Startzeit. Fehlende, ungültige, überlappende oder nicht vergleichbare Angaben bleiben `zeitlichGesichert: false`.
6. `zuordnungStand`, `belegt`, `buchungStatus` und `ortsstand` bleiben getrennt. Ein nur datumsbezogen zugeordneter Flug bleibt `belegt: false`.
7. Dieselbe Place-ID führt wiederholte Aufenthalte nicht zusammen.
8. `dauerMinuten` und `distanzMeter` bleiben `null`.
9. Nachtfahrten bleiben ein Originaleintrag. Der Ankunftstag erhält keine Kopie.
10. Die Tagesfolge kommt ausschliesslich aus `chronologischeLaeufe()`. Die Eintragsfolge kommt ausschliesslich aus `etappenAgenda().vorschau`.

## R1

- P1-R1.1: Zeitvertrag unterscheidet Endzeit des Vorgängers und Startzeit des Nachfolgers.
- P1-R1.2: Kantenkennung wird gegen kanonische Etappen und Ortsendpunkte geprüft. `belegt` bleibt erhalten.
- P1-R1.3: Tagesfolge aus der Chronologie, Eintragsfolge aus der Agenda-Vorschau.
- P1-R1.4: `pruefen.mjs` erlaubt genau die acht P1-Dateien und prüft Root-Dateien sowie P1-Importe.

## Fixtures und Nachweise

`lib/trips/rp-weg-1/fixture.ts` enthält die 17 D0/R1-Szenarien und die G01–G08-Fälle.  
`lib/trips/rp-weg-1/modell.test.ts` prüft die bisherigen 21 Tests plus G01–G08.  
`scripts/workspace-rp-weg-p1/nachweis.json` hält den Szenarienstand fest.

## Nicht-Verwendung

Kein produktiver Pfad unter Root-Dateien, `app/`, `components/`, `hooks/`, `lib/` ausserhalb dieses Moduls, `types/`, `config/`, `utils/` oder `styles/` importiert `lib/trips/rp-weg-1`. Nachweis:

- `lib/trips/rp-weg-1/modell.test.ts`
- `node scripts/workspace-rp-weg-p1/pruefen.mjs`

## Geschützte Hashes

Algorithmen: `git hash-object` und SHA-256 auf der Basis `53d85c310e9aa9962a3f952c152534ecbf196100`. Dieselben Werte prüft die unveränderte Datei `scripts/workspace-rp-weg-p1/geschuetzte-hashes.json`.

## Nicht-Ziele

- keine UI-Aktivierung
- keine Änderung bestehender Reiseplan-Komponenten
- kein Routing, kein Geocoding, keine Provider-Abfrage
- keine DB-, Auth- oder RLS-Änderung
- keine Übernahme aus #1412, #1407 oder #1411
- kein Ready, kein Merge, kein Deploy

## Nächster Schritt

STOP zur unabhängigen Exact-Head-Abnahme durch «Jetnity Arbeitsplan Update 14».
