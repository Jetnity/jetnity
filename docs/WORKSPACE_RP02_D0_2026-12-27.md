# RP-02-D0 — Architekturvorbereitung Reiseplan

Stand: 27.12.2026, nachgeführt durch RP-02-D0-SYNC-2  
Auftrag: verbindlicher TL-Auftrag Arbeitsplan Update 14, Auftrag F, RP-02-D0, danach SYNC-1 und SYNC-2  
Historische Basis der Erstdiagnose: `main` `e14cdfabc550455be0147c3cf0ac73938a8a38d3`, Head `7a347a7ebc3e8a0728433356a721a1cbe67fcad4`  
Vorige Sync-Basis: `main` `5fac559aa4b5518e31669dc6235618b06bfac33a`, Head `d7e0f1d47401b3be40128e23b353f4bc46a39be4`  
Zielbasis der Nachführung: `main` `033f8d486eaf504e934c73394c66f58e3994295d`  
Branch: `diagnose/workspace-rp02-d0-20261227`  
Schreibkorridor SYNC-2: dieses Dokument, `scripts/workspace-rp02-d0/hashes.mjs`, `inventar.mjs`, `nachweis.mjs`, `beispiel.mjs` nur zur getrennten Evidence-Ausgabe, `scripts/workspace-rp02-d0/nachweise/sync-033f8d48/**`  
Unverändert: geschützte Originaldateien, historische Evidence inklusive `nachweise/sync-5fac559a/**`, kein RP-02-P2, keine Migration, keine Provider, CHF 0  
Kein Ready, kein Merge, kein Deploy.

Die Abschnitte 2 bis 14 beschreiben den historischen Ist-Stand auf `e14cdfabc`. Abschnitt 15 führt denselben Befund auf `5fac559a` nach. Abschnitt 16 führt ihn auf `033f8d48` nach. Der fachliche Diagnoseinhalt bleibt unverändert.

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

## 14. Nächster Schritt der Erstdiagnose

STOP zur unabhängigen TL-Abnahme von RP-02-D0. RP-02 als Produktslice startet erst nach dieser Abnahme und einem eigenen versionierten Auftrag. #1407 bleibt unberührt.

## 15. RP-02-D0-SYNC-1 — Nachführung auf `main` `5fac559a`

Reguläre Merge-Synchronisation, kein Rebase, kein Force-Push. `origin/main` stand vor dem Merge genau auf `5fac559aa4b5518e31669dc6235618b06bfac33a`. Main-CI #5431 auf diesem Head war laut Auftrag 12/12 SUCCESS.

Historische Evidence der Erstdiagnose bleibt bytegleich zum Ausgangs-Head `7a347a7ebc3e8a0728433356a721a1cbe67fcad4`:

| Datei | Blob auf `7a347a7e` |
| --- | --- |
| `scripts/workspace-rp02-d0/README.md` | `8441f0abf8b73d7a59c66083580793a3e513eb04` |
| `scripts/workspace-rp02-d0/beispiel-rundreise.json` | `8e31068121e2e3bbd791d4507cef9a0cfd48ff38` |
| `scripts/workspace-rp02-d0/bericht.json` | `7fa0de8f3034cd9648d529429b73c21930f43b54` |
| `scripts/workspace-rp02-d0/hashes.json` | `d046e412fc186815c1bd16e5b00972e59c4262bc` |
| `scripts/workspace-rp02-d0/inventar.json` | `35c0f54695ef287dc4600f8901096faab1aa2399` |

Neue Evidence liegt nur unter `scripts/workspace-rp02-d0/nachweise/sync-5fac559a/`.

### 15.1 Vorgelagerte Main-Änderungen seit `e14cdfabc`

| Merge auf `main` | Grund |
| --- | --- |
| #1406 `5b212d702` | AT-V1-S4-D1 V4-Readback-Vertrag. Kein Reiseplan. |
| #1410 `53d85c310` | M04-N11-D2 Katalog-Diff. Kein Reiseplan. |
| #1407 `5fac559aa` | WORKSPACE-A-D: PO-HOME-R5, PO-NAV-PLANEN-R1, RP-01, PO-CANVAS-R1, danach SEO-R1 auf dem Integrationsstand. |

Dieser Diagnosebranch hat #1407 nicht selbst gemerged. #1407 ist über `main` in den Branch gekommen.

### 15.2 RP-01 jetzt auf `main`

`components/trips/reiseplan/InDeinerReise.tsx` fehlt auf der historischen Basis `e14cdfabc` und existiert auf `5fac559a`, Blob `a9f75c2b7faababe9b7389cc8382bf80f75a98b6`. `TripWorkspacePlan.tsx` bindet `<InDeinerReise />` vor dem Planinhalt ein. Organisieren zeigt den Bestand nicht mehr. Der Block bleibt eine Bestandsgruppierung über `organisierenBestand`, keine zweite Tagesliste.

Die frühere Aussage in 2.5 gilt nur für den historischen Head `7a347a7e` und die damalige Lesereferenz #1407 `1829e74ed`. Der tatsächliche Main-Bestand ist davon getrennt.

### 15.3 Hash-Pins alt und neu

Unverändert zwischen `e14cdfabc` und `5fac559a`: Reisegraph, Agenda, Tagesnavigator, `Tagesleiste.tsx`, `Tagesansicht.tsx`, `Aufenthalt.tsx`, `EtappenTage.tsx`, `Route.tsx`, `Strecke.tsx`, `PlanEintrag.tsx`, `types/trips.ts`, Buchungs- und Schreibpfade.

| Datei | Alt `e14cdfabc` | Neu `5fac559a` | Grund |
| --- | --- | --- | --- |
| `components/trips/TripWorkspacePlan.tsx` | `3adcab45eed3c6ffba406c20bfb077232289c647` | `86eec155716d64c3b94d38ba6b19e721f2a8e6b8` | RP-01 bindet «In deiner Reise» ein |
| `components/trips/reiseplan/PlanRahmen.tsx` | `1b1dced38de7bfa21caea6507dc09cce24397e3a` | `6b6903f8436bfb51d58e8c28fbd8403c9a5c941b` | RP-01 setzt `data-plan-rahmen` |
| `components/trips/reiseplan/etappen.css` | `929fedb267e363a0083038410c82caa16f323d34` | `d6b65dbfb59360402012205a5f0c9d8a787bfe05` | RP-01 Planrahmen; Container `56rem` / `30rem` bleiben |
| `components/trips/reiseplan/InDeinerReise.tsx` | fehlend | `a9f75c2b7faababe9b7389cc8382bf80f75a98b6` | RP-01 neu auf `main` |
| `components/trips/organisieren/Organisieren.tsx` | `84f875a4d85c345694d8630d8157d5f3544d08b7` | `2d9d31600477f2809292aff18291666ef5336d2e` | RP-01 entfernt den Bestand aus Organisieren |
| `components/workspace/WorkspaceShell.tsx` | `54641f08843744361a8fd3417dac6d83b444e7e9` | `e2f4c30b273ae816e600402c922197077bc6ca32` | PO-NAV: Leiste bleibt nach Klick zu |
| `components/workspace/workspace.css` | `798ec74d7a5e9ffe71146a93d0d6ddedafb0a27a` | `34b1e02215c360596da34b7173d4f0612904b580` | PO-NAV: Inhalt bleibt auf Schienenbreite |

### 15.4 Erneut geprüfte Verträge

Kanonischer Reisegraph, `etappenAgenda`, `planTagNavigator`, `tagStreifenZiel`, `Tagesleiste` ohne Stopp-Vorschau und der Select-Verschiebepfad sind unverändert. `TripItem` hat weiter keine Koordinaten.

Die Sidebar-Lesart aus 2.3 und 5.3 galt für `e14cdfabc`: ab `80rem` offene Sidebar `15rem`. Auf `5fac559a` bleibt der Hauptinhalt ab `64rem` auf der Schiene `4.5rem`. Die aufgeklappte Leiste liegt über dem Inhalt, statt die Planfläche dauerhaft zu verschmälern. Der Architekturentscheid bleibt: der Tagesstreifen sitzt in `.et-panel`, nicht in der Sidebar. RP-02 muss die neue Schienenbreite messen, nicht die historische 15-rem-Annahme.

Das synthetische Beispiel ist fachlich unverändert. `beispiel.mjs` schreibt nur die getrennte Sync-Kopie und vergleicht sie mit der historischen JSON-Datei.

### 15.5 Folge für RP-02

RP-02 darf «In deiner Reise» jetzt als vorhandenen Main-Bestand voraussetzen, darf ihn aber nicht mit der Tagesvorschau verschmelzen. Keine Umsetzung von RP-02-P2 in diesem Auftrag.

### 15.6 Nächster Schritt

```bash
node scripts/workspace-rp02-d0/nachweis.mjs
```

STOP zur unabhängigen TL-Abnahme von RP-02-D0-SYNC-1. Der PR bleibt Draft.

## 16. RP-02-D0-SYNC-2 — Nachführung auf `main` `033f8d48`

Reguläre Merge-Synchronisation, kein Rebase, kein Force-Push. Ausgangs-Head `d7e0f1d47401b3be40128e23b353f4bc46a39be4`. `origin/main` stand vor dem Merge genau auf `033f8d486eaf504e934c73394c66f58e3994295d`. Post-Merge-Main-CI #5438, Run `52123837047`, war laut Auftrag 12/12 SUCCESS.

Vorgelagerte Main-Änderung seit `5fac559a`: Merge #1413 Stay22-Audit. Betroffen sind `docs/WORKSPACE_STAY22_AUDIT_R1_2026-12-27.md`, `scripts/stay22-browser.mjs` und `scripts/workspace-stay22-audit-r1/**`. Kein Reiseplan, keine der 31 geschützten Dateien.

### 16.1 Historische Evidence

Bytegleich zum Ausgangs-Head `d7e0f1d4`:

| Datei | Blob |
| --- | --- |
| `scripts/workspace-rp02-d0/README.md` | `8441f0abf8b73d7a59c66083580793a3e513eb04` |
| `scripts/workspace-rp02-d0/beispiel-rundreise.json` | `8e31068121e2e3bbd791d4507cef9a0cfd48ff38` |
| `scripts/workspace-rp02-d0/bericht.json` | `7fa0de8f3034cd9648d529429b73c21930f43b54` |
| `scripts/workspace-rp02-d0/hashes.json` | `d046e412fc186815c1bd16e5b00972e59c4262bc` |
| `scripts/workspace-rp02-d0/inventar.json` | `35c0f54695ef287dc4600f8901096faab1aa2399` |
| `scripts/workspace-rp02-d0/nachweise/sync-5fac559a/beispiel-rundreise.json` | `8e31068121e2e3bbd791d4507cef9a0cfd48ff38` |
| `scripts/workspace-rp02-d0/nachweise/sync-5fac559a/bericht.json` | `ee2271964bde2140b155d9fdfe5ed551332a91c7` |
| `scripts/workspace-rp02-d0/nachweise/sync-5fac559a/hashes.json` | `407fb6adb35ec390b3da180b6627d0c59c82264d` |
| `scripts/workspace-rp02-d0/nachweise/sync-5fac559a/inventar.json` | `794ec79df80613c7e3a3a2ac85a82bfb152d1719` |

Neue Evidence liegt nur unter `scripts/workspace-rp02-d0/nachweise/sync-033f8d48/`.

### 16.2 Hash-Deltas der 31 geschützten Blobs

Alle 31 geschützten Blobs sind zwischen `5fac559a` und `033f8d48` unverändert. Es gibt kein Hash-Delta. RP-01 «In deiner Reise» bleibt Blob `a9f75c2b7faababe9b7389cc8382bf80f75a98b6`. Reisegraph, Agenda, Tagesnavigation, Sidebar-Lesart aus Abschnitt 15 und das synthetische Beispiel bleiben fachlich unverändert.

### 16.3 Nächster Schritt

```bash
node scripts/workspace-rp02-d0/nachweis.mjs
```

STOP zur unabhängigen TL-Abnahme von RP-02-D0-SYNC-2. Der PR bleibt Draft.
