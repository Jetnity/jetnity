# RP-WEG-P1 – Isoliertes lesendes Weg-Verbinder-Modell

Stand: 27. Dezember 2026  
Auftrag: «Jetnity Arbeitsplan Update 14», Folgeauftrag nach `DIAGNOSE-TL-PASS` auf PR #1412  
Nacharbeit: **RP-WEG-P1-R2** nach `CHANGES REQUIRED – P1-R2`  
Sync: **RP-WEG-P1-R2-SYNC-1** auf Main `5fac559aa4b5518e31669dc6235618b06bfac33a`  
Finaler Sync: Main `03a3e2041fad0e10acfab0e9f4fcb818c382394d` nach Merge von #1412  
Nacharbeit: **RP-WEG-P1-MERGE-R1**  
Korrektur: **RP-WEG-P1-MERGE-R2**  
Zustand: `PREPARED_DISABLED`  
Branch: `feat/workspace-rp-weg-p1-20261227`  
Basis: `03a3e2041fad0e10acfab0e9f4fcb818c382394d`  
Vorherige Basis: `5fac559aa4b5518e31669dc6235618b06bfac33a`  
Ausgangs-Head SYNC-1: `ca03de49d84b6c31b98a88e3b5faba0d20eddebe`  
Kosten: CHF 0  
Ready/Merge/Deploy: nein

`docs/ACTIVE_WORK_STATUS.md`, `ROADMAP.md` und `DECISIONS.md` bleiben gegenüber der neuen Basis unverändert. `DESIGN_SYSTEM.md` wurde auf Main durch PO-CANVAS-R1 geändert und nur als Hash-Pin nachgeführt. Dieser Bericht ist der Live-Handoff dieses Slices.

Es gibt keine Imports aus `scripts/workspace-rp-weg-d0`, aus #1407 oder aus #1411. Main enthält inzwischen #1407 und #1412; P1 liest diese Integrationen nicht.

`lib/trips/rp-weg-1/modell.ts`, `fixture.ts` und `zustand.ts` bleiben byte-identisch zum R2-Head. `modell.test.ts` trennt die dauerhafte Regression von der historischen Exact-Head-Prüfung.

P1-R1.3 bleibt PASS. Die grundlegende Architektur wurde nicht umgebaut.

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
- `routeFactsFuerPunkt` aus `lib/route/ableitung.ts` für strukturierte Flugdaten
- Typen `Trip`, `TripDay`, `TripItem`, `TripStage` aus `types/trips.ts`

Die Agenda-Vorschau liefert dieselben Planpunkt-Instanzen. Das Modell speichert Eintrags-IDs und liest Ortsfelder, ohne Planpunkte zu klonen.

## Vertrag

`wegKandidatenLesen(reise)` liefert:

- `zustand: 'PREPARED_DISABLED'`
- bei gültiger Chronologie: `tage` in Chronologiefolge und `aufenthalte`
- bei ungültiger Chronologie: `chronologieGueltig: false`, `tage: []`, Aufenthaltskandidaten ohne zeitlich gesicherte Verbindung

Identitäten bleiben getrennt:

- Eintrag: `vonEintragId` / `nachEintragId`
- Etappe: `vonEtappeId` / `nachEtappeId`, nur bei gültiger Kantenreferenz
- Ort: `vonPlaceId` / `nachPlaceId`
- Kante: `kanteId` der bestehenden `planStrecken()`-Referenz
- Quellenbefund: `belegt` aus `PlanStrecke.belegt`
- Abgeleitete Zuordnung: `zuordnungBelegt`, nur bei gültiger Kantenreferenz

Regeln:

1. Zwei verschiedene belegte Place-IDs können `ortsstand: 'moeglich'` begründen. Das ist keine Route.
2. Fehlende richtungsbezogene Endpunkte bleiben `ort_fehlt`. Der andere Endpunkt wird nicht eingesetzt. `startOrt()` / `zielOrt()` gelten nur für Mobilitätseinträge.
3. Gleichnamige Orte ohne eindeutige Place-ID bleiben `mehrdeutig`.
4. Bei mehr als drei Agenda-Einträgen bleibt der vollständige Wegverlauf offen. Es gibt keinen Ersatzsortierer.
5. P1 vergibt keine positive zeitliche Freigabe. Lokale Uhrzeiten haben keinen Zeitzonen- oder Clock-Kontext. Vergleichbare Datums- und Uhrzeitzeichenketten ergeben deshalb `zeitlichGesichert: false`. Fehlende Endpunktdaten werden nicht durch das Tagesdatum ersetzt. Strukturierte Flugdaten werden nur über `routeFactsFuerPunkt()` gelesen.
6. `zuordnungStand`, `belegt`, `zuordnungBelegt`, `buchungStatus` und `ortsstand` bleiben getrennt. Ein nur datumsbezogen zugeordneter Flug bleibt `belegt: false`.
7. Dieselbe Place-ID führt wiederholte Aufenthalte nicht zusammen.
8. `dauerMinuten` und `distanzMeter` bleiben `null`.
9. Nachtfahrten bleiben ein Originaleintrag. Der Ankunftstag erhält keine Kopie.
10. Die Tagesfolge kommt ausschliesslich aus `chronologischeLaeufe()`. Die Eintragsfolge kommt ausschliesslich aus `etappenAgenda().vorschau`.
11. Einseitig fehlende oder widersprüchliche Place-IDs gelten nicht als bestätigt. Beidseitig fehlende Place-IDs bleiben als offene Ortsdiagnose sichtbar. Bei `kantenreferenzGueltig: false` sind die abgeleiteten Etappen-IDs `null`.

## R1

- P1-R1.1: Zeitvertrag unterscheidet Endzeit des Vorgängers und Startzeit des Nachfolgers.
- P1-R1.2: Kantenkennung wird gegen kanonische Etappen und Ortsendpunkte geprüft. `belegt` bleibt erhalten.
- P1-R1.3: Tagesfolge aus der Chronologie, Eintragsfolge aus der Agenda-Vorschau. PASS, unverändert.
- P1-R1.4: `pruefen.mjs` erlaubt genau die acht P1-Dateien.

## R2

- P1-R2.1: Konservativer Zeitvertrag. Kein `zeitlichGesichert: true` aus vergleichbaren lokalen Uhrzeiten. Die bisherigen Tests, die bereits `false` erwarteten, bleiben. D0-1 und R1-3 prüfen denselben offenen Zeitstand ausdrücklich, weil lokale Zeiten keinen kanonischen Clock-Kontext haben.
- P1-R2.2: Kantenprüfung bestätigt Place-IDs nur beidseitig. Ungültige Referenzen geben keine abgeleiteten Etappen-IDs aus. `PlanStrecke.belegt` bleibt der unveränderte Quellenbefund; `zuordnungBelegt` trennt die abgeleitete Zuordnung.
- P1-R2.3: `pruefen.mjs` scannt `apps/`, `widgets/`, `supabase/` und Root-Codedateien und prüft P1-Importe gegen eine positive Erlaubnisliste.

## Fixtures und Nachweise

`lib/trips/rp-weg-1/fixture.ts` enthält die 17 D0/R1-Szenarien, die G01–G08-Fälle und die R2-Gegenproben.  
`lib/trips/rp-weg-1/modell.test.ts` prüft die bisherigen 33 Tests plus MERGE-R1-1 bis MERGE-R1-3 und MERGE-R2-1.  
`scripts/workspace-rp-weg-p1/nachweis.json` hält den Szenarienstand fest.

## Nicht-Verwendung

Kein produktiver Pfad unter Root-Dateien, `app/`, `components/`, `hooks/`, `lib/` ausserhalb dieses Moduls, `types/`, `config/`, `utils/`, `styles/`, `apps/`, `widgets/` oder `supabase/` importiert `lib/trips/rp-weg-1`. Nachweis:

- `lib/trips/rp-weg-1/modell.test.ts`
- `node scripts/workspace-rp-weg-p1/pruefen.mjs`

## MERGE-R1

Die historische Exact-Head-Korridorprüfung und die dauerhaft laufende Regressionsprüfung sind getrennt.

Dauerhaft, Standard der regulären Testsuite und von G08:

```
node scripts/workspace-rp-weg-p1/pruefen.mjs
```

Prüft Isolation, positive Import-Erlaubnisliste, Modellvertrag und `PREPARED_DISABLED`. Spätere unabhängige Produktänderungen werden nicht pauschal abgelehnt.

Historisch, nur für die konkrete PR-Abnahme:

```
node scripts/workspace-rp-weg-p1/pruefen.mjs --historisch
```

Prüft genau die acht P1-Dateien, 0 Bestandsänderungen und 25/25 Hash-Pins gegen die Basis `03a3e2041fad0e10acfab0e9f4fcb818c382394d`.

Gegenproben:

- MERGE-R1-2 legt vorübergehend eine unabhängige zulässige Datei an. Die Dauerprüfung und der Modellvertrag bleiben PASS.
- MERGE-R1-3 legt dieselbe unzulässige Extra-Datei an. Die historische Prüfung schlägt fehl.

## MERGE-R2

Kein regulärer Test in `modell.test.ts` / `test:core` verlangt mehr den Erfolg von `--historisch` gegen den aktuellen Repository-Checkout. Die historische Prüfung bleibt separat ausführbar:

```
node scripts/workspace-rp-weg-p1/pruefen.mjs --historisch
node scripts/workspace-rp-weg-p1/pruefen.mjs --historisch --root <isolierter-checkout>
```

`--root` prüft einen isolierten Checkout, ohne die historische Strenge für den echten Checkout zu schwächen.

Alle Gegenproben mit zusätzlichen Dateien oder geänderten Bestandsdateien laufen in einem isolierten temporären Git-Checkout unter `os.tmpdir()`. Der eigentliche Arbeitsbaum wird dafür nicht beschrieben.

Pflichtnachweise:

- M01: reguläre Modelltests auf dem korrigierten Head
- M02: reguläre Modelltests mit zusätzlicher unabhängiger Datei in isoliertem Checkout
- M03: reguläre Modelltests mit Änderung einer unabhängigen Bestandsdatei in isoliertem Checkout
- M04: separate historische Prüfung des sauberen Exact-Heads
- M05: historische Prüfung mit zusätzlicher unerlaubter Datei in isoliertem Checkout, FAIL mit Pfadnachweis
- M06: 25/25 Hashes und unveränderte `modell.ts`, `fixture.ts`, `zustand.ts`, `geschuetzte-hashes.json`
- M07: regulärer Push, Exact-Head eingefroren, CI nicht abwarten

## SYNC-1

Regulärer Merge von Main `5fac559aa4b5518e31669dc6235618b06bfac33a` in den Feature-Branch. Kein Rebase, kein Force-Push.

Von 25 geschützten Dateien sind 23 Hash-Pins unverändert. Zwei Pins folgen vorgelagerten Main-Änderungen; P1 hat diese Originaldateien nicht angefasst:

| Datei | Alter Blob | Neuer Blob | Grund |
| --- | --- | --- | --- |
| `components/trips/TripWorkspacePlan.tsx` | `3adcab45eed3c6ffba406c20bfb077232289c647` | `86eec155716d64c3b94d38ba6b19e721f2a8e6b8` | RP-01 zeigt den Bestand «In deiner Reise». Kein Import von `rp-weg-1`. |
| `DESIGN_SYSTEM.md` | `0b22a046dd175b6567c5497ad58844f0ce4b6fea` | `7b15d0c40f0adce086300b9f5fb1eaba49ba5190` | PO-CANVAS-R1 setzt den hellen Seitengrund auf `#F2F7F4`. |

Die kanonischen Lesemodule `planStrecken()`, `chronologischeLaeufe()`, `etappenAgenda()`, `lokalePlanzeit` und `routeFactsFuerPunkt()` sind byte-gleich zur alten Basis. Es gibt keine fachliche Abweichung des Weg-Lesemodells.

## Finaler Main-Sync

Regulärer Merge von Main `03a3e2041fad0e10acfab0e9f4fcb818c382394d` in den Feature-Branch. Kein Rebase, kein Force-Push.

Alle 25 geschützten Hash-Pins bleiben unverändert. Nur die Hash-Basis wird von `5fac559aa4b5518e31669dc6235618b06bfac33a` auf `03a3e2041fad0e10acfab0e9f4fcb818c382394d` nachgeführt, weil Main nach dem Merge von #1412 keine der geschützten Dateien geändert hat.

## Geschützte Hashes

Algorithmen: `git hash-object` und SHA-256 auf der Basis `03a3e2041fad0e10acfab0e9f4fcb818c382394d`. Dieselben Werte prüft `scripts/workspace-rp-weg-p1/geschuetzte-hashes.json` im historischen Lauf.

## Nicht-Ziele

- keine UI-Aktivierung
- keine Änderung bestehender Reiseplan-Komponenten
- kein Routing, kein Geocoding, keine Provider-Abfrage
- keine DB-, Auth- oder RLS-Änderung
- keine eigene Zeitzonenberechnung und keine Erweiterung der bestehenden Zeitmodule
- keine Übernahme aus #1412, #1407 oder #1411
- kein Ready, kein Merge, kein Deploy

## Nächster Schritt

STOP zur unabhängigen Exact-Head-Abnahme durch «Jetnity Arbeitsplan Update 14».
