# RP-02-D0 — Architekturvorbereitung Reiseplan

Stand: 27.12.2026  
Auftrag: verbindlicher TL-Auftrag Arbeitsplan Update 14, Auftrag F, RP-02-D0, Priorität 2, PO-Punkt 9  
Basis: `main` `e14cdfabc550455be0147c3cf0ac73938a8a38d3`  
Branch: `diagnose/workspace-rp02-d0-20261227`  
Schreibkorridor: dieses Dokument und `scripts/workspace-rp02-d0/**`  
Unverändert: 0 Bestandsdateien, kein Produktcode, keine Migration, keine Provider, keine Google-Routes, CHF 0  
Kein Ready, kein Merge, kein Deploy.

PR #1407 (`integration/workspace-a-d-20261227`, Exact-Head `1829e74eddb8b9528f9539aec567a73205223869`) wurde nur lesend herangezogen. Dieser Diagnosebranch merged #1407 nicht.

Kundennahe Texte in einem späteren Produktslice verwenden Schweizer `ss` und niemals das Label «KI». Wo ein Produktname nötig ist, gilt «Jetnity Pro».

## 1. Zweck

Dieser Schritt bereitet den nächsten Ausbau des Reiseplans vor. Massstab sind die beobachtbaren Abläufe von Wanderlog, Lambus und Rome2Rio: schnell zwischen Tagen wechseln, vorhandene Stopps sehen, Aufenthalt, Tagesaktivität und Transportabschnitt auseinanderhalten, im Kontext etwas hinzufügen, später Einträge verschieben. Jetnity baut dafür keine zweite Reisewahrheit. Der vorhandene Graph bleibt die Quelle.

RP-02-D0 liefert Inventar, Architekturentscheid und den Vorschlag für den ersten kleinen Produktslice. Es implementiert nichts davon.

## 2. Ist-Inventar auf `main`

Alle Aussagen stammen aus dem Arbeitsbaum von `e14cdfabc550455be0147c3cf0ac73938a8a38d3`. Der maschinelle Nachweis liegt in `scripts/workspace-rp02-d0/inventar.json`.

### 2.1 Reisegraph

| Symbol | Datei | Rolle |
| --- | --- | --- |
| `Trip`, `Reisegraph` | `types/trips.ts` | Ein Graph für Gast und Konto |
| `TripStage` | `types/trips.ts` | Aufenthalt; einzige Graph-Ebene mit `latitude` / `longitude` |
| `TripDay` | `types/trips.ts` | Reisetag mit `dayIndex`, optionalem `dayDate`, `stageId`, `items` |
| `TripItem` | `types/trips.ts` | Planpunkt: `flight`, `stay`, `activity`, `transfer`, `rental_car`, `note` |
| `ohneTag` | `types/trips.ts` | Punkte ohne Tag, nicht still dem letzten Tag zugeordnet |
| `TRIP_ITEM_KINDS` | `types/trips.ts` | Arten wie `trip_items.kind` |

`TripItem` trägt Tag, Etappe, Titel, Notiz, Position, lokale Zeiten, Preis, Providerfelder, Buchungsstand und bei Transfer/Mietwagen Ortsnamen bzw. `placeId`. Es trägt **keine** `latitude` / `longitude`.

Schema: `supabase/migrations/20260817120000_reiseschema.sql` legt `trip_stages.latitude` / `longitude` an. `trip_items` hat diese Spalten nicht. Spätere Migrationen ergänzen Buchung, Mobilität, Mietwagen und Route, aber keine Item-Koordinaten.

### 2.2 Ableitungen, die der Plan schon verwendet

| Symbol | Datei | Verwendung im Plan |
| --- | --- | --- |
| `chronologischeLaeufe` | `lib/trips/n12-chronology-1/laeufe.ts` | Kalendarische Läufe; Vor/Zurück folgt dieser Folge |
| `routeModell` | `lib/trips/ux-u1c-route-design-alignment-1/route.ts` | Routenzeilen Start / Strecke / Aufenthalt |
| `planStrecken` | `lib/trips/reiseplan.ts` | Transportabschnitte aus `mobilitaetsAbdeckung` |
| `streckenUmAufenthalt` | `lib/trips/reiseplan.ts` | Anreise und Weiterreise eines Aufenthalts |
| `aufenthalte`, `aufenthaltTeile` | `lib/trips/aufenthalt.ts` | Ankommen, Bleiben, Unternehmen, Weiterreisen |
| `etappenAgenda` | `lib/trips/etappen-tagesagenda.ts` | Tagesvorschau mit bis zu drei vorhandenen Stopps |
| `tagesTimelineAbleiten` | `lib/trips/trip-timeline-core-1.ts` | Morgen / Mittag / Nachmittag / Abend / ohne Uhrzeit |
| `planTageFolgen`, `planTagNavigator`, `tagStreifenZiel` | `lib/trips/trip-plan-premium-experience-4.ts` | Tagesfolge, Schritt, sichtbarer Streifen |
| `verschiebeAenderung` | `lib/trips/reiseplan.ts` | Verschieben auf einen anderen Tag |
| `tageNachAufenthalt` | `lib/trips/reiseplan.ts` | Zielauswahl gruppiert nach Aufenthalt |
| `tripMapStops` | `lib/maps/trip-map.ts` | Karte nur aus Etappenkoordinaten, ohne Geocoding |
| `manuellBearbeitbar` | `lib/trips/manuelle-reisedaten.ts` | Inhaltsschutz |
| `punktAendern` | `lib/trips/trip-plan-integrated/manual.ts` | Platzierung ändert Preis, Buchung, Route und Provider nicht |
| `istGebucht` | `lib/trips/buchung.ts` | `bookingStatus === 'booked'` |

### 2.3 Oberfläche des Reiseplans

Einstieg: `components/trips/TripWorkspace.tsx` rendert `components/trips/TripWorkspacePlan.tsx`.

Drei Ansichten in `TripWorkspacePlan`:

1. **Route** — `components/trips/reiseplan/Route.tsx` plus `PlanRahmen.tsx`. Ganze Reise, Liste und optional Karte.
2. **Aufenthalt** — `Aufenthalt.tsx` mit `EtappenTage.tsx`. Überblick eines Stopps.
3. **Tag** — `Tagesansicht.tsx` mit `PlanEintrag.tsx`.
4. **Strecke** — `Strecke.tsx`. Ein Transportabschnitt.

Tagesnavigation heute:

- `Tagesleiste.tsx` zeigt im Aufenthalt «Überblick» und die Tage **dieses** Laufs. Ein Punkt unter dem Datum sagt nur, dass etwas geplant ist. Die vorhandenen Stopps stehen dort nicht.
- `EtappenTage.tsx` zeigt im Überblick bereits eine Vorschau: bis zu drei Einträge aus `etappenAgenda`, Rest zusammengefasst, erste sieben Tage sichtbar.
- `Tagesansicht.tsx` hat «Vorheriger Tag» / «Nächster Tag» über `planTagNavigator`. Der Schritt folgt `chronologischeLaeufe`, der Text behält `dayIndex`.
- Auf der Route gibt es keinen Tagesstreifen, ausser die Chronologie ist ungültig.

«Eintrag hinzufügen» steht an drei Stellen: Route (`Route.tsx`), Aufenthaltsüberblick (`TripWorkspacePlan.tsx`) und Tagesansicht (`Tagesansicht.tsx`). `hinzufuegen` setzt fest `kind: 'activity'` und den aktuellen bzw. ersten Tag. Kontext für Unterkunft und Strecke existiert getrennt: `onUnterkunft`, `streckeVorgabe`, `onEtappensuche`.

Verschieben heute: `PlanEintrag.tsx` `TagWaehlen` mit `<select>`, gruppiert über `tageNachAufenthalt`. Kein Drag-and-drop, keine Tastatur-Umsortierung, keine Touch-Geste im Reiseplan.

Rahmen und Sidebar:

- `PlanRahmen.tsx` / `etappen.css`: Container `reiseplan`. Ab `56rem` Plan und Karte nebeneinander. Darunter Liste/Karte nur in der Routenansicht. Unter `30rem` Containerbreite steht die Uhrzeit über dem Eintrag.
- `components/workspace/workspace.css`: unter `64rem` keine feste Sidebar, untere Navigation. Ab `64rem` Schiene `4.5rem`. Ab `80rem` offene Sidebar `15rem`. Die Planbreite ist deshalb nicht gleich der Viewportbreite.

### 2.4 Tests, die den Ist-Stand tragen

- `lib/trips/reiseplan.test.ts`
- `lib/trips/etappen-tagesagenda.test.ts`
- `lib/trips/trip-plan-premium-experience-4.test.ts`
- `lib/trips/trip-timeline-core-1.test.ts`
- `lib/trips/n12-chronology-1/laeufe.test.ts`
- `lib/trips/aufenthalt.test.ts`
- `lib/trips/buchung.test.ts`
- `lib/maps/runtime.test.ts`
- `lib/trips/ux-u1b-route-detail-1/browser.test.ts`
- `lib/trips/ux-u1c-route-design-alignment-1/workspace-browser.test.ts`
- `lib/trips/n12-chronology-1/browser.test.ts`

### 2.5 Lesende Referenz RP-01 in #1407

Auf `main` fehlt `components/trips/reiseplan/InDeinerReise.tsx`. Auf #1407 Exact-Head `1829e74eddb8b9528f9539aec567a73205223869` existiert die Datei. RP-01 ergänzt den Planrahmen und den zugeklappten Block «In deiner Reise» über `organisierenBestand`. `scripts/reiseplan-rp01/STAND.md` und `scripts/reiseplan-rp01/nachweis.mjs` liegen nur auf dem Integrationsbranch.

Folge für RP-02: Die Tagesnavigation darf RP-01 nicht voraussetzen. Wenn #1407 später auf `main` liegt, bleibt «In deiner Reise» ein Bestandsblock neben der Tagesnavigation, keine zweite Tagesliste.

## 3. Lücken gegenüber dem Benchmark

| Bedarf | Ist auf `main` | Lücke |
| --- | --- | --- |
| Tages-Schnellnavigation mit Stopp-Vorschau | Streifen nur im Aufenthalt, ohne Titel der Stopps; Vorschau nur in `EtappenTage` | Kein schneller Tageswechsel über die ganze Reise mit sichtbaren vorhandenen Stopps |
| Trennung Aufenthalt / Tagesaktivität / Transport | Graph und UI trennen das bereits über `kind`, `aufenthaltTeile`, `planStrecken` | Die Tagesleiste vermischt die Arten zu einem Punkt; der Überblick zeigt sie getrennt |
| Kontext «Eintrag hinzufügen» | Knopf vorhanden, Vorgabe meist Aktivität | Kein Wahlmenü je Kontext Tag / Aufenthalt / Strecke |
| Reisegraph wiederverwenden | Ableitungen oben sind vollständig genug für RP-02 | Keine neue Persistenz nötig |
| Verschieben per Tastatur, Touch, Drag-and-drop | Nur Select + Bestätigung | Späterer Slice; RP-02 darf den Select nicht entfernen |
| Buchungen und manuelle Eingaben erhalten | `punktAendern` Platzierung und `manuellBearbeitbar` | Jede neue Geste muss denselben Schreibpfad nutzen |

## 4. Synthetisches Beispiel

Klar gekennzeichnet in `scripts/workspace-rp02-d0/beispiel-rundreise.json`.

Sieben Tage, drei synthetische Orte A → B → C, Rückflug. Alle `latitude` / `longitude` sind `null`. Keine `placeId`, kein Katalog, keine Datenbank.

Lesarten im Beispiel:

- Aufenthalt: Unterkunft A und B über mehrere Nächte
- Tagesaktivität: Spaziergang A, Besichtigung B ohne Uhrzeit, ein leerer Tag
- Transportabschnitt: Hinflug, Bahn, Bus, Rückflug
- Bestätigte Buchungen: Hinflug, Unterkunft A, Rückflug mit unverändertem Preis
- Manuelle Eingabe ohne Tag: eine Notiz in `ohneTag`

Das Beispiel ist keine Fixture des Produkts und wird von keinem bestehenden Test geladen.

## 5. Architekturentscheid Tagesnavigation

**Entscheid:** RP-02 erweitert die vorhandene Tagesnavigation im Plan. Es entsteht keine zweite Sidebar und keine neue URL-Wahrheit. Die kanonische Auswahl bleibt der gewählte Tag in `TripWorkspace`.

### 5.1 Quelle der Vorschau

Die Vorschau kommt aus `etappenAgenda` bzw. denselben `TripDay.items`. Keine neue Sortierung, keine erfundenen Stopps. Fehlt ein Titel, gilt `ART_BEZEICHNUNG`. Leere Tage bleiben «Noch frei», nicht ein Fehler.

### 5.2 Reichweite

Im Aufenthalt bleibt der Streifen auf die Tage dieses Laufs begrenzt, ergänzt um die Stopp-Vorschau. Zusätzlich erhält die Routenansicht denselben Streifen über `planTageFolgen(chronologie.laeufe)`, damit ein Tag ohne Umweg über den Aufenthalt erreichbar ist. Ungültige Chronologie behält den heutigen Fallback.

### 5.3 Desktop, 320 px, Sidebar

Die Planfläche misst sich am Container `reiseplan`, nicht am Viewport. Die Workspace-Sidebar ändert die verfügbare Breite:

| Lage | Viewport | Sidebar | Plan |
| --- | --- | --- | --- |
| 320 px | schmal | keine feste Sidebar, untere Leiste | eine Spalte; Streifen horizontal scrollbar; Vorschau höchstens eine Zeile bzw. Zähler plus erster Stopp |
| 390 px | schmal | wie 320 px | wie 320 px, etwas mehr Chipbreite |
| 1024 px | `64rem` | Schiene `4.5rem` | oft noch unter `56rem` Container: Liste oder Karte, nicht beides |
| 1440 px | `80rem` | offene Sidebar `15rem` | Container kann `56rem` erreichen: Plan und Karte nebeneinander; Streifen bleibt in der Planspalte |

Regeln:

- Der Streifen bleibt in `.et-panel`. Er wandert nicht in `WorkspaceShell`.
- `tagStreifenZiel` bleibt der einzige Scrollhelfer des Streifens.
- Bei 320 px und 200 % Schrift dürfen Tageschips umbrechen oder horizontal scrollen; sie dürfen die Seite nicht seitlich aufziehen. `overflow-x: clip` von `.et-atlas` bleibt.
- Die Vorschau darf auf 320 px nicht drei volle Titel erzwingen. `etappenAgenda` liefert die Daten; die Darstellung kürzt.
- Liste/Karte-Umschalter bleibt nur auf der Route. Die Tagesnavigation öffnet keine Karte.
- Untere Workspace-Navigation und «Zurück nach oben» bleiben unberührt. Der Streifen liegt im Inhalt, nicht über der unteren Leiste.

### 5.4 Was RP-02 nicht entscheidet

Drag-and-drop, Item-Koordinaten, neue Kartenmarker für Aktivitäten und ein kontextuelles Hinzufügen-Menü gehören nicht in denselben kleinen Slice, ausser das Menü bleibt eine reine Öffnung des bestehenden Editors ohne neuen Schreibpfad. Empfehlung: das Menü als eigenen Folgeslice nach der Tagesvorschau.

## 6. Trennung Aufenthalt, Tagesaktivität, Transportabschnitt

Die Trennung existiert im Graphen und in den Ableitungen. RP-02 macht sie in der Schnellnavigation sichtbar, ohne Arten umzudeuten.

| Lesart | Graph | Heutige Fläche |
| --- | --- | --- |
| Aufenthalt | `TripStage` + `kind: 'stay'` über Nächte | `Aufenthalt.tsx` Teil `bleiben` |
| Tagesaktivität | `kind: 'activity'` oder `note` an einem `TripDay` | `Tagesansicht.tsx`, `EtappenTage.tsx` |
| Transportabschnitt | `kind: 'flight'` oder `transfer`, Kante aus `planStrecken` | `Route.tsx`, `Strecke.tsx`, Aufenthaltsteile `ankommen` / `weiterreisen` |

Ein Flug bleibt am Abflugtag. Die Ankunft am Folgetag bleibt Hinweis aus `chronologischeLaeufe`, kein zweiter Planpunkt. Eine Unterkunft bleibt ein Eintrag über mehrere Nächte, nicht eine Kopie je Tag.

## 7. Kontext «Eintrag hinzufügen»

Vorbereitung, noch nicht RP-02-Pflicht:

| Kontext | Heutige Vorgabe | Spätere Wahl |
| --- | --- | --- |
| Tag | `activity` + `tagId` | Aktivität, Notiz, optional Transfer mit demselben Tag |
| Aufenthalt | Überblick-Knopf ebenfalls `activity` auf erstem Tag; Unterkunft eigener Knopf | Unterkunft, Aktivität, Notiz |
| Strecke | `streckeVorgabe` → `flight` oder `transfer` | unverändert, kein Aktivitätsdefault |

Jeder Weg öffnet weiter `PlanpunktEditor` über `EintragVorgabe`. Kein zweites Formular.

## 8. Späteres Verschieben

Heute: Select, dann `verschiebeAenderung` → `punktAendern`. Gebuchte oder anbietergebundene Punkte wechseln nur `dayId` (`art: 'platzierung'`). Eigene manuelle Punkte dürfen das Datum mitnehmen, wenn es zum bisherigen Tag passt.

Späteres Konzept, eigener Slice nach RP-02:

1. Dieselbe Schreibfunktion. Keine neue Mutation.
2. Tastatur: Eintrag fokussieren, «Verschieben» öffnet die bestehende Zielwahl; Pfeile allein verschieben nicht still.
3. Touch: sichtbarer Griff oder Menü, kein unsichtbares Long-Press als einziger Weg. Ziele mindestens 44 px.
4. Drag-and-drop nur zusätzlich, nie als einziger Weg. Abbruch stellt den alten Tag wieder her.
5. Screenreader: Ansage von Titel, bisherigem Tag, Zieltag, Erfolg oder Fehler.
6. Mobile: kein Drag über die Kartenfläche. Tagesstreifen bleibt Navigation, kein Drop-Ziel im ersten Bewegungs-Slice, solange 320 px die Chips nicht sicher treffen.
7. Bestätigte Buchung: Drop oder Tastatur darf Preis, Zeiten, Provider und `bookingStatus` nicht ändern.

## 9. Datenintegrität

Unverändert lassen:

- `bookingStatus`, `bookingSource`, `bookingConfirmedAt`
- `priceAmount`, `priceCurrency` und vorhandene Preisnachweise
- `provider`, `externalRef`, `bookingUrl`, `routeItinerary`
- gespeicherte manuelle Titel, Notizen, Ortsnamen und Zeiten, ausser der bestehende Pfad `verschiebeAenderung` das Datum ausdrücklich mitnimmt

`punktAendern` prüft die Identität des Originals und wirft `KONFLIKT`, wenn der Punkt inzwischen anders ist. RP-02 und jedes spätere Verschieben bleiben auf diesem Pfad.

## 10. Vorschlag erster Produktslice RP-02

Kleinster sinnvoller Slice nach D0: **Tages-Schnellnavigation mit Vorschau der vorhandenen Stopps.**

### 10.1 Dateikorridor RP-02

Erlaubt, erst nach TL-Freigabe dieses D0:

- `components/trips/reiseplan/Tagesleiste.tsx`
- `components/trips/reiseplan/EtappenTage.tsx` nur falls die Vorschau dort und im Streifen dieselbe Kürzung braucht
- `components/trips/TripWorkspacePlan.tsx` nur zum Einbinden des Streifens auf der Route
- `components/trips/reiseplan/etappen.css`
- `lib/trips/etappen-tagesagenda.ts` nur falls die Vorschau eine zusätzliche Lesart braucht, ohne neue Wahrheit
- zugehörige Tests unter `lib/trips/`
- `docs/ACTIVE_WORK_STATUS.md` im Produktslice, nicht in diesem D0

Nicht in RP-02: `types/trips.ts`, Migrationen, `lib/maps/**` ausser unveränderte Nutzung, Organisieren, Provider, `package.json`, CI.

### 10.2 Abnahmekriterien RP-02

1. Im Aufenthalt zeigt jeder Tageschip die vorhandenen Stopps bzw. eine ehrliche Kürzung, nicht nur einen Punkt.
2. Ein leerer Tag bleibt sichtbar und heisst frei, nicht fehlerhaft.
3. Die Vorschau verwendet nur gespeicherte `TripDay.items`.
4. Tippen oder Aktivieren eines Chips öffnet denselben Tag wie heute.
5. Vor/Zurück und `dayIndex` bleiben unverändert.
6. 320 px, 390 px, 1024 px mit Schiene, 1440 px mit offener Sidebar, Hell/Dunkel, 200 % Schrift: kein seitlicher Überlauf, Chip und Vorschau bedienbar.
7. Bestätigte Buchungen und Preise ändern sich durch die Navigation nicht.
8. Tastatur: Streifen erreichbar, sichtbarer Fokus, `aria-current` bleibt.
9. Keine neuen Dependencies, keine Provider, CHF 0.
10. Bestehende Reiseplan-Tests bleiben grün; neue Tests decken Vorschau, leeren Tag und 320-px-Kürzung.

### 10.3 Risiken RP-02

- Zu lange Vorschau sprengt 320 px. Deshalb kürzen, nicht den Streifen verbreitern.
- Route plus Aufenthalt mit zwei Streifen kann doppelt wirken. Auf der Route nur zeigen, wenn kein Aufenthalt offen ist.
- RP-01 «In deiner Reise» darf nicht mit der Tagesvorschau verschmelzen.
- Containerbreite hängt an der Sidebar. Abnahme muss 1024 px mit Schiene messen, nicht nur 1440 px.
- Browser-Tests, die `[data-plan-tag-streifen]` zählen, müssen die neue Route-Leiste kennen.

## 11. Spätere Datenmodellerweiterungen, getrennt von RP-02

Nicht Teil von RP-02 und nicht Teil dieses D0:

1. **`TripItem`-Koordinaten.** Heute nur `TripStage.latitude` / `longitude`. `tripMapStops` setzt Marker nur für Etappen. Aktivitäten, Unterkünfte und Transferenden haben keine eigenen Koordinaten. Eine Erweiterung bräuchte Schema, Mapper, Gastspeicher, RLS-unveränderte Spaltenrechte, Schreibvertrag und eine ehrliche Leerlage, wenn Koordinaten fehlen. Keine erfundenen Werte, kein stilles Geocoding.
2. Optionale Item-`placeId` für Aktivitäten, falls der Katalog das später trägt. Heute haben Transfer/Mietwagen `originPlaceId` / `destinationPlaceId`; Aktivitäten nicht als eigenes Feld auf `TripItem`.
3. Sortierung innerhalb eines Tages über `position` ist vorhanden; eine sichtbare Umsortierung wäre UI plus bestehender Schreibpfad, keine neue Spalte.
4. Drag-and-drop braucht keine Schemaänderung, solange nur `dayId` und optional das Datum über `verschiebeAenderung` wechseln.

Diese Punkte bleiben eigene Aufträge mit eigenem PO-/TL-Schnitt. RP-02 darf sie nicht vorziehen.

## 12. Wiederverwendung des Reisegraphen

RP-02 liest:

- `reise.days`, `TripDay.items`, `TripDay.stageId`, `TripDay.dayIndex`, `TripDay.dayDate`
- `chronologischeLaeufe` für die Folge
- `etappenAgenda` für die Vorschau
- `planTagNavigator` / `tagStreifenZiel` für Schritt und Scroll
- `ART_BEZEICHNUNG` für fehlende Titel

RP-02 schreibt nichts. Es legt keine Stage, keinen Tag und keinen Punkt an.

## 13. Nachweis

```bash
node scripts/workspace-rp02-d0/nachweis.mjs
```

Geschützte Blob-SHAs auf der Basis, Arbeitsbaum gleich Basis:

| Datei | Blob |
| --- | --- |
| `types/trips.ts` | `15b8506a5c005bb7a5afcc466bc26881e3083d6d` |
| `lib/trips/reiseplan.ts` | `b9dde92d3a06f297f39c19431f5d1295afe147a6` |
| `lib/trips/aufenthalt.ts` | `2c522c9faae663d2b4268a7119d9910315e07d8e` |
| `lib/trips/etappen-tagesagenda.ts` | `bc0de4050cea0fcb54de1995f0f8afdbbee1e834` |
| `components/trips/TripWorkspacePlan.tsx` | `3adcab45eed3c6ffba406c20bfb077232289c647` |
| `components/trips/reiseplan/Tagesleiste.tsx` | `1b407aa75d193b55540d4a28d87b7e2c310583e4` |
| `docs/ACTIVE_WORK_STATUS.md` | `90bb112f8006faf5285d51b9fcfeb2183556beb8` |

Vollständige Liste: `scripts/workspace-rp02-d0/hashes.json`.

`docs/ACTIVE_WORK_STATUS.md` bleibt in diesem Diagnosekorridor unverändert. Der Stand dieses Auftrags steht in diesem Dokument.

## 14. Nächster Schritt

STOP zur unabhängigen TL-Abnahme von RP-02-D0. RP-02 als Produktslice startet erst nach dieser Abnahme und einem eigenen versionierten Auftrag. #1407 bleibt unberührt.
