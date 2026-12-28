# RP-WEG-D0 – Weg-Verbinder zwischen Reisestopps

Stand: 27. Dezember 2026  
Auftrag: «Jetnity Arbeitsplan Update 14», Auftrag H, Priorität 2, Architekturdiagnose  
Nacharbeit: **RP-WEG-D0-R1**  
Sync: **RP-WEG-D0-R1-SYNC-1**, danach **RP-WEG-D0-R1-SYNC-2**  
Branch: `diagnose/workspace-rp-weg-d0-20261227`  
Ursprüngliche Basis: `53d85c310e9aa9962a3f952c152534ecbf196100`  
Zielbasis SYNC-1: `5fac559aa4b5518e31669dc6235618b06bfac33a`  
Zielbasis SYNC-2: `9aa5f894b583d9a563189fe3ea1d6626505b28fa`  
Ausgangs-Head vor R1: `ef6103e217b42dbb78008a8eeaea9434f5731c01`  
Ausgangs-Head vor SYNC-1: `60b9a3729d792021bf7a2b44a48279a760ebb17d`  
Ausgangs-Head vor SYNC-2: `48fe8c7bbe1db8662fe42950f1dcb6cd8782e7d3`  
Merge-Commit SYNC-2: `6eca98f6a30ea2f07e4ebb5317aa162ab0bae7e5`  
Zustand: **DIAGNOSE_ONLY**  
Kosten: CHF 0  
Ready/Merge/Deploy: nein

`docs/ACTIVE_WORK_STATUS.md`, `ROADMAP.md`, `DESIGN_SYSTEM.md` und `DECISIONS.md` bleiben unverändert, weil der Schreibkorridor nur neue Dateien zulässt. Dieser Bericht ist der Live-Handoff dieses Slices.

Keine Google Routes API, kein Geocoding, keine Provider-Abfrage, kein Öffnen externer Kartenlinks. Keine Schemaänderung, keine produktive UI, keine Übernahme von Code aus #1407 oder #1411.

## Ziel

Klären, welche vorhandene Architektur spätere Weg-Verbinder zwischen Reisestopps tragen kann und wo Daten fehlen. Illustrative Zielrichtung, noch ohne Produktimplementierung:

Unterkunft → Weg noch nicht bestimmt → Route ansehen → Besichtigung → Verbindung offen → Weiterreise.

## Schreibkorridor

D0 legte nur neue Dateien an. R1 ändert ausschliesslich:

- `scripts/workspace-rp-weg-d0/diagnose.ts`
- `scripts/workspace-rp-weg-d0/fixture.ts`
- `scripts/workspace-rp-weg-d0/gegenproben.ts`
- `scripts/workspace-rp-weg-d0/typen.ts`
- `scripts/workspace-rp-weg-d0/nachweis-lauf.json`
- dieses Dokument

0 Bestandsdateien von `main` geändert. Nachweis: `node scripts/workspace-rp-weg-d0/pruefen.mjs`.

SYNC-1 ändert nach dem Merge nur:

- `docs/WORKSPACE_RP_WEG_D0_2026-12-27.md`
- `scripts/workspace-rp-weg-d0/geschuetzte-hashes.json`
- `scripts/workspace-rp-weg-d0/pruefen.mjs`
- `scripts/workspace-rp-weg-d0/nachweis-lauf.json`

Diagnose-, Fixture- und Gegenprobenlogik bleiben unverändert.

SYNC-2 ändert nach dem Merge nur die Nachweisbasis:

- `docs/WORKSPACE_RP_WEG_D0_2026-12-27.md`
- `scripts/workspace-rp-weg-d0/geschuetzte-hashes.json`
- `scripts/workspace-rp-weg-d0/pruefen.mjs`

`nachweis-lauf.json` blieb byte-gleich. `diagnose.ts`, `fixture.ts`, `gegenproben.ts`, `typen.ts`, `laufen.ts` und `inventar.ts` bleiben byte-identisch.

## Ist-Inventar

### 1. Streckenmodell `lib/trips/reiseplan.ts`

`planStrecken()` liest `mobilitaetsAbdeckung()` und legt `PlanStrecke` zwischen Origin und Aufenthalten. Stand: `eingetragen` | `offen` | `unklar`. `streckenTitel()` rät kein Verkehrsmittel. `streckeVorgabe()` belegt nur bekannte Start-, Ziel- und Tagesangaben.

Wiederverwendbar für Wege **zwischen Aufenthalten**. Nicht vorhanden: Verbinder zwischen Unterkunft, Besichtigung und anderen Stopps **innerhalb eines Tages**.

### 2. Mobilitätskanten `lib/mobility/kanten.ts`

Kanten entstehen aus Origin, Etappen in kanonischer `position` und vorhandenen Flug-/Transferpunkten. `durationMinutes` bleibt `null`. Es gibt keine angenommenen Wegezeiten zwischen Hotel, Bahnhof oder Besichtigung.

Wichtige Grenze: `selberOrt()` vergleicht Place-IDs nur, wenn beide Seiten eine ID tragen. Sonst gilt Namensgleichheit. Zwei Aufenthalte namens «Springfield» ohne Place-ID erzeugen deshalb **keine** Verbindungskante. Die Strecke verschwindet, statt ehrlich als mehrdeutig zu erscheinen.

### 3. Routen- und Streckendarstellung

`routeModell()` in `lib/trips/ux-u1c-route-design-alignment-1/route.ts` reiht Läufe und `connection`-Kanten. `components/trips/reiseplan/Route.tsx` und `Strecke.tsx` zeigen Hinreise, Aufenthalt, Weiterreise, Rückreise. Offene Strecken bleiben «Noch offen», unklare «Noch nicht zugeordnet».

Das ist Routenprüfung zwischen Aufenthalten, keine Tagesnavigation und kein Weg zwischen zwei Tagesstopps.

### 4. Tagesagenda und kanonische Eintragsreihenfolge

`chronologischeLaeufe()` liefert die Tagesfolge. `etappenAgenda()` sortiert Einträge und zeigt höchstens drei Vorschauzeilen. Die Sortierung nutzt die Agenda-Zeitangabe: strukturierter Flug mit erster tatsächlicher Abflugzeit, Eintrag mit ausschliesslicher Endzeit, ungültige Zeit oder ungültiges Datum als «Zeit prüfen». `Tagesansicht.tsx` nutzt `planTagNavigator()` für den Wechsel zum vorherigen oder nächsten Tag. Nachtfahrten bleiben ein Originaleintrag; der Ankunftstag erhält nur einen Fortsetzungshinweis.

R1 verwendet genau diese öffentliche Agenda-Vorschau. Es entsteht keine zweite vermeintlich kanonische Tagesreihenfolge. Bei mehr als drei Einträgen weist die Diagnose die Architekturgrenze aus und bildet keine vollständige Stoppfolge. Die Agenda selbst verbindet die Stopps nicht.

### 5. Karten- und externe Kartenlinks

- `TripStage` darf `latitude`/`longitude` tragen. `tripMapStops()` setzt fehlende oder ungültige Paare auf `null`.
- `TripItem` hat **keine** eigenen Koordinaten. Diese Diagnose nimmt das nicht an.
- `reiseKarteninhalt()` setzt Hotel- und Besuchsorte echter Reisen auf `position: null`. Nur das Paris-Beispiel trägt feste Demo-Koordinaten.
- `wegauswahl()` wählt nur Pins **mit** Position. Ohne Item-Koordinaten gibt es keine ehrliche Hotel→Besichtigung-Auswahl.
- `POST /api/reisekarte/weg` existiert, aber `ROUTES_WEG_KOSTENVERTRAG_FREIGEGEBEN = false`. Dieser Slice ruft die Route nicht auf.
- `components/trips/organisieren/omio/Streckenkarte.tsx` baut `https://www.google.com/maps/dir/`. Ein kostenfreier externer Kartenlink bleibt eine spätere Möglichkeit und braucht einen eigenen TL-Auftrag. Dieser Slice öffnet den Link nicht.
- `etappenVerbindung()` kann zwischen zwei Stage-Pins eine Luftlinie rechnen. Das ist keine Wegezeit.

### 6. Abgrenzung zu RP-02-P1 und RP-02-P2

RP-02-P1 (#1411) ist seit Main `9aa5f894b583d9a563189fe3ea1d6626505b28fa` ein lesendes Tagesvorschau-Modell unter `lib/trips/rp02-tagesnavigation-1/`: Chronologie, `planTageFolgen()`, Lookup der kanonischen Tage, `etappenAgenda()`. Es erzeugt keine Weg-Verbinder. Die D0-Diagnose importiert dieses Modul nicht. `inventar.ts` bleibt byte-identisch und trägt deshalb weiter den historischen Satz «RP-02-P1 liegt nicht auf dieser Basis»; die fachliche Abgrenzung bleibt: RP-WEG-D0 erzeugt keine zweite Tagesliste.

RP-02-P2 wäre die spätere UI-Aktivierung dieser Tagesnavigation. RP-WEG darf diese Tagesliste nicht ersetzen und keine zweite Navigation bauen.

RP-WEG-D0 bleibt die Architekturdiagnose der Verbinder. RP-WEG-P1 wäre ein späterer isolierter Lesemodell-Slice, kein UI-Slice.

Vorhandene Routenprüfung beantwortet: Welche Strecke verbindet zwei Aufenthalte, und ist sie offen, unklar oder eingetragen?  
Tagesnavigation beantwortet: Welcher Reisetag ist aktiv, und welche Einträge stehen dort?  
Weg-Verbinder müssten später beantworten: Welche Lücke liegt zwischen zwei vorhandenen Stopps desselben Tages oder zwischen zwei Aufenthalten, ohne Route oder Dauer zu erfinden?

## Datenlücken

1. Tagesstopps vom Typ Unterkunft oder Aktivität haben keine Place-ID und keine Koordinaten.
2. Der Titel eines Planpunkts ist keine Ortsidentität.
3. Stage-Koordinaten beschreiben den Aufenthalt, nicht Hotel oder Museum.
4. Ohne belegte Endpunktzeitzonen bleibt `dauerFuerPunkt()` offen. Kanten tragen keine Dauer.
5. Gleichnamige Orte ohne Place-ID sind in `kanten.ts` nicht als Mehrdeutigkeit sichtbar.

## Architekturvarianten

**A. Nur bestehende Aufenthaltsstrecken erweitern.**  
Geringer Aufwand, deckt Weiterreise ab. Tagesstopps bleiben unsichtbar. Empfehlung: wiederverwenden, nicht allein verwenden.

**B. Isoliertes Lesemodell für Stopp-Paare.**  
Liest Chronologie, Agenda-Reihenfolge, `planStrecken()` und vorhandene Place-IDs. Kennzeichnet `ort_fehlt`, `mehrdeutig`, `offen`, `unklar`. Keine Route, keine Dauer, keine UI. Empfehlung für RP-WEG-P1.

**C. Sofortige Routing- oder Geocoding-Anbindung.**  
Würde Kosten-, Provider- und Wahrheitsgates kreuzen. Der Kostenvertrag der Routes-API ist geschlossen. Nicht empfohlen.

**D. Nur externer Kartenlink.**  
Kann später «Route ansehen» tragen, ersetzt aber keine ehrliche Lückenkennzeichnung im Plan. Separater TL-Auftrag.

**Empfehlung:** Variante B, gespeist aus A. C bleibt gesperrt. D bleibt optional und später.

## R1-Korrekturen

**D0-R1.1** `tageskandidaten()` nimmt für den vorhergehenden Eintrag nur dessen Zielort und für den nachfolgenden nur dessen Startort. Fehlt der richtungsbezogene Endpunkt, bleibt der Stand `ort_fehlt`. Der jeweils andere Endpunkt wird nicht eingesetzt.

**D0-R1.2** Die Tagesfolge kommt aus `etappenAgenda().vorschau`. Strukturierter Flug, reine Endzeit und ungültige Angaben folgen dem Agenda-Vertrag. Bei mehr als drei Einträgen ist `reihenfolgeVollstaendig` falsch, die Architekturgrenze steht im Diagnosetext, und es entstehen keine Stopp-Paare aus einer nachgebauten Vollfolge.

**D0-R1.3** `vonStoppId` / `nachStoppId` sind Eintrags- oder Etappenkennungen. Place-IDs bleiben in `von.placeId` / `nach.placeId`. `kanteId` erhält die bestehende Kantenreferenz. Wiederholte Aufenthalte mit derselben Place-ID bleiben über `stage-basel-1` und `stage-basel-2` unterscheidbar.

**D0-R1.4** PASS verlangt konkrete Objekte. Eine leere Trefferliste allein reicht nicht. Die fehlende Springfield-Kante ist eine eigene PASS-Bedingung.

`laufen.ts` bleibt unverändert, weil R1 diese Datei nicht im Schreibkorridor hat. Der Lauf führt trotzdem alle 17 Proben aus `alleGegenproben()` aus. Die Schlusszeile «8/8» stammt vom unveränderten Skript und zählt die R1-Fälle nicht mit.

## Pflicht-Gegenproben

Aufruf: `node --import tsx scripts/workspace-rp-weg-d0/laufen.ts`

| Nr. | Gegenprobe | Ergebnis |
| --- | --- | --- |
| D0-1 | Zwei Stopps mit bekannten Orten → eindeutige Verbindungskandidaten | PASS. Tageskandidat `stop-tram-museum`→`stop-tram-park`, Orte `place-kunstmuseum`→`place-museumscafe`. Kante `connection:stage-basel:stage-bern` eingetragen, Stopps `stage-basel`→`stage-bern`. |
| D0-2 | Fehlender Ort eines Planpunkts → keine erfundene Position | PASS. Genau ein Kandidat `ort_fehlt`. Zwei Kartenpunkte Hotel/Besuch ohne Position. |
| D0-3 | Leerer Reisetag → keine künstliche Verbindung | PASS. `day-leer-2` mit Anzahl 0, ohne Stopps und ohne Kandidaten. |
| D0-4 | Zwei gleichnamige Orte → keine unbelegte Zuordnung | PASS. `mobilitaetsAbdeckung` liefert 0 Kanten. Lücke `stage-springfield-a`→`stage-springfield-b` ist `mehrdeutig`. |
| D0-5 | Nachtzug oder Nachtflug → keine Duplizierung des Originaleintrags | PASS. Original genau einmal. Ankunftstag leer, nur ein Fortsetzungshinweis. |
| D0-6 | Bestätigte Buchung → vollständig unverändert | PASS. Gesamter Graph unverändert. Status `booked`, Preis 640 CHF, Zeiten und Bestätigung unverändert. |
| D0-7 | Offene oder mehrdeutige Strecke → ehrliche Kennzeichnung | PASS. Genau drei Strecken: `unklar`, `unklar`, `offen`. |
| D0-8 | Fehlende Wegezeit → keine geschätzte Dauer ohne Grundlage | PASS. Genau vier Kandidaten, alle `dauerMinuten: null`. Drei Transfers ohne berechnete Dauer. |
| R1-1 | Fehlender Ankunftsort bei bekanntem Abfahrtsort | PASS. Start `place-hotel-rhein` bleibt. Kandidat `ort_fehlt`, `von` leer, kein Ersatz durch den Start. |
| R1-2 | Fehlender Abfahrtsort bei bekanntem Ankunftsort | PASS. Ziel `place-park-rhein` bleibt. Kandidat `ort_fehlt`, `nach` leer, kein Ersatz durch das Ziel. |
| R1-3 | Strukturierter Flug mit eigener Abflugzeit | PASS. Agenda-Label `2. Jan. 2027 · 00:30`, nicht `12:34`. Folge `stop-frueh`, `stop-strukturflug`. |
| R1-4 | Eintrag mit ausschliesslicher Endzeit | PASS. Folge `stop-mit-start`, `stop-nur-ende`. Labels `10:00` und `Bis 17:00`. |
| R1-5 | Ungültige Zeit- oder Datumsangabe | PASS. `datumUngueltig=true`, Label `Zeit prüfen`. |
| R1-6 | Tagesfolge mit mehr als drei Einträgen | PASS. Anzahl 4, Vorschau drei IDs, `reihenfolgeVollstaendig=false`, Architekturgrenze gesetzt, 0 Kandidaten. |
| R1-7 | Wiederholter Aufenthalt mit derselben Place-ID | PASS. Etappen `stage-basel-1` und `stage-basel-2` bleiben getrennt. Kanten nutzen diese Etappen-IDs, nicht `place-basel`. |
| R1-8 | Exakter Springfield-Befund einschliesslich fehlender kanonischer Kante | PASS. `bestimmbar=true`, 0 Kanten, 0 `planStrecken`, `connection:stage-springfield-a:stage-springfield-b` fehlt, Diagnose-Lücke `mehrdeutig`. |
| R1-9 | Vollständige Unverändertheit des Reisegraphen bei bestätigter Buchung | PASS. `structuredClone`-Vergleich gleich, Buchung `booked`. |

Rohdaten: `scripts/workspace-rp-weg-d0/nachweis-lauf.json`.

## Vorschlag RP-WEG-P1

Kleiner späterer Implementierungsslice, eigener TL-Auftrag:

- nur neue Dateien, Zustand `PREPARED_DISABLED`
- Lesemodell für Stopp-Paare aus Chronologie, vollständiger Agenda-Reihenfolge und `planStrecken()`
- Verbindungskandidat nur bei zwei verschiedenen Place-IDs
- fehlender Ort, leerer Tag, gleichnamige Orte, Nachtfahrt, Buchung und fehlende Dauer wie in den Gegenproben
- keine UI, keine Routes API, kein Geocoding, keine Schemaänderung
- externer Kartenlink nicht in P1
- RP-02-Tagesnavigation unangetastet

Nicht in P1: Koordinaten an `TripItem`, produktive Anzeige, Routing, Übernahme aus #1407/#1411.

## Main-Sync auf `5fac559aa4b5518e31669dc6235618b06bfac33a`

Regulärer Merge von `origin/main`, kein Rebase, kein Force-Push. `main` stand zum Sync genau auf der Zielbasis. Main-CI #5431 auf dieser Basis war 12/12 SUCCESS.

Keine fachliche Abweichung der Weg-Diagnose: `planStrecken`, `mobilitaetsAbdeckung`, `etappenAgenda`, Kartenprojektion und `TripItem` sind unverändert. `TripWorkspacePlan.tsx` bindet weiter `planStrecken()`. Der neue Block `InDeinerReise` listet vorhandenen Bestand und legt keine Weg-Verbinder an.

Vorgelagerte Main-Änderungen an geschützten Dateien:

| Datei | Alter Blob | Neuer Blob | Grund |
| --- | --- | --- | --- |
| `components/trips/TripWorkspacePlan.tsx` | `3adcab45eed3c6ffba406c20bfb077232289c647` | `86eec155716d64c3b94d38ba6b19e721f2a8e6b8` | RP-01 / #1407: Block «In deiner Reise» im Reiseplan. `planStrecken()` bleibt. |
| `DESIGN_SYSTEM.md` | `0b22a046dd175b6567c5497ad58844f0ce4b6fea` | `7b15d0c40f0adce086300b9f5fb1eaba49ba5190` | PO-CANVAS-R1 / #1407: heller Seitengrund `#F2F7F4`. Keine Weg- oder Ortslogik. |

Die übrigen 23 geschützten Blobs sind gegenüber der alten Basis unverändert.

## Main-Sync auf `9aa5f894b583d9a563189fe3ea1d6626505b28fa`

Regulärer Merge von `origin/main` `9aa5f894b583d9a563189fe3ea1d6626505b28fa`, kein Rebase, kein Force-Push. `main` stand zum Sync genau auf der Zielbasis. Main-CI #5444 / Run `52156345849` auf dieser Basis war 12/12 SUCCESS.

Merge-Commit: `6eca98f6a30ea2f07e4ebb5317aa162ab0bae7e5`  
Eltern: `48fe8c7bbe1db8662fe42950f1dcb6cd8782e7d3` und `9aa5f894b583d9a563189fe3ea1d6626505b28fa`

Keine fachliche Abweichung der Weg-Diagnose: alle 25 geschützten Blobs sind gegenüber SYNC-1 unverändert. `planStrecken`, `mobilitaetsAbdeckung`, `etappenAgenda`, Kartenprojektion und `TripItem` bleiben byte-gleich. RP-02-P1 liegt jetzt auf der Basis, ändert aber keines der 25 Schutzmodule und legt keine Weg-Verbinder an.

Hash-Deltas geschützter Dateien: **keine**. 25/25 Pins bleiben.

Vorgelagerte Main-Dateien seit `5fac559aa`, ohne Änderung der 25 Schutzhashes: MERKLISTE-M0, RP-02-D0, RP-02-P1, Stay22-Audit-R1.

## Lesende Prüfung: blockiert #1412 spätere unabhängige PRs?

Bei #1414 liegt das G08-Problem darin, dass `lib/trips/rp-weg-1/modell.test.ts` `scripts/workspace-rp-weg-p1/pruefen.mjs` aufruft. `test:core` lädt `lib/**/*.test.ts`. `pruefen.mjs` vergleicht `git diff --name-only` gegen eine eingefrorene Basis und erlaubt nur die acht P1-Dateien. Nach einem Merge von #1414 würde deshalb jeder spätere unabhängige PR, der irgendeine andere Datei ändert, in der Pflicht-CI an G08 scheitern.

#1412 hat dieses Muster nicht:

- Es gibt keine Datei `*.test.ts` in diesem Slice.
- `scripts/official-truth-v3-test-selection.mjs` lädt `lib/**/*.test.ts` plus eine feste Skriptliste; `scripts/workspace-rp-weg-d0/**` steht dort nicht.
- `.github/workflows/ci.yml` und `package.json` rufen `laufen.ts` und `pruefen.mjs` nicht auf.
- `check:dead` und `check:exports` beobachten `scripts/` nicht.
- `tsconfig.json` nimmt `scripts/workspace-rp-weg-d0` nicht in `include` auf.

`pruefen.mjs` selbst würde nach einem Merge auf `main` bei späteren unabhängigen Diffs lokal fehlschlagen, weil es denselben eingefrorenen Korridor prüft. Das ist ein manuelles Nachweisskript, kein regulärer CI-Test. Ein Merge von #1412 würde spätere unabhängige PRs über die Pflicht-CI deshalb nicht blockieren.

Diese Prüfung ändert nichts. G08 von #1414 bleibt ein eigenes, offenes Risiko jenes PRs.

## Geschützte Hashes

Algorithmus `git hash-object` auf Basis `9aa5f894b583d9a563189fe3ea1d6626505b28fa`. Dieselben Werte prüft `scripts/workspace-rp-weg-d0/geschuetzte-hashes.json`. Die Blob-Werte sind gegenüber SYNC-1 unverändert.

| Datei | Blob |
| --- | --- |
| `lib/trips/reiseplan.ts` | `b9dde92d3a06f297f39c19431f5d1295afe147a6` |
| `lib/mobility/kanten.ts` | `7d34a1d0b90932129b5b8f693a45d796c15a99d4` |
| `lib/trips/etappen-tagesagenda.ts` | `bc0de4050cea0fcb54de1995f0f8afdbbee1e834` |
| `lib/trips/n12-chronology-1/laeufe.ts` | `789c61cfff345c7c351c50248b64032ce2414dbd` |
| `lib/trips/trip-plan-premium-experience-4.ts` | `612b69c55392869ec6db13f7c2bb1ed782cc11db` |
| `lib/trips/ux-u1c-route-design-alignment-1/route.ts` | `304bb4a13e3c4035eb6a0f34e33e92bc3fa3d3f9` |
| `lib/trips/endpunkt-zeitzonen.ts` | `62b4ebb66f3649523e499cc7fc26c0bf265ece75` |
| `lib/maps/reisekarte.ts` | `40bd91f4dbbd5964138a8c0e6ff9189a39e0d062` |
| `lib/maps/trip-map.ts` | `cbabbda99b8b54efdc059df0cc39d19999cf483c` |
| `lib/maps/planstrecken.ts` | `019c6abd297bd5bde7eeedfb9edcc3fac0a052ff` |
| `lib/maps/etappen-kartenauswahl.ts` | `9591856d7e9e5372cb824130a2a6d8a0b21bc65b` |
| `lib/maps/routes-kostenvertrag.ts` | `e17319967e7e7ff704500ba7a572d9aa796ad336` |
| `types/trips.ts` | `15b8506a5c005bb7a5afcc466bc26881e3083d6d` |
| `components/trips/TripWorkspacePlan.tsx` | `86eec155716d64c3b94d38ba6b19e721f2a8e6b8` |
| `components/trips/reiseplan/Strecke.tsx` | `135d2950cbdfbba297025168704822b8ea885545` |
| `components/trips/reiseplan/Route.tsx` | `1bdd2a8ce1b71094be2779e48b5f2810ff395e08` |
| `components/trips/reiseplan/Tagesansicht.tsx` | `c081ae6483d3bc7a4a4e3ae6cf60c2f5f62288bf` |
| `components/trips/reiseplan/EtappenTage.tsx` | `2cee9512eb669111ee7826522424baabdc3295bd` |
| `components/trips/organisieren/omio/Streckenkarte.tsx` | `91ed3d547a1b1ee2b079f2a0877ec2f97d70c8b4` |
| `docs/ACTIVE_WORK_STATUS.md` | `90bb112f8006faf5285d51b9fcfeb2183556beb8` |
| `ROADMAP.md` | `aa27be6b455c98f11460f2d85e93d53ee2254585` |
| `DESIGN_SYSTEM.md` | `7b15d0c40f0adce086300b9f5fb1eaba49ba5190` |
| `DECISIONS.md` | `1f01051e43b26e035d785fc8472d0435235b35f6` |
| `package.json` | `e90bafaf7f7e99ba241527bde40584973c0467c9` |
| `.github/workflows/ci.yml` | `dedd9922cfdc0f42955f82a2ecc43adae9d21591` |

## STOP

Kein Ready, kein Merge, kein Deploy. Nächster Schritt: unabhängige SYNC-2-Abnahme durch den Technical Lead.
