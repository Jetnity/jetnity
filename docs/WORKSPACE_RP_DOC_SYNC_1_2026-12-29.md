# WORKSPACE-RP-DOC-SYNC-1 – Workspace-Dokumentation am Main-Stand

Stand: 29. Dezember 2026  
Auftrag: «Jetnity Arbeitsplan Update 15», Auftrag A, WORKSPACE-RP-DOC-SYNC-1  
Nacharbeit: WORKSPACE-RP-DOC-SYNC-1-R1 nach TL-Entscheid CHANGES REQUIRED auf Head `65f6db22d80bebc28c5cee6b43a4184dc1c1a7e5`  
Zustand: Dokumentationsnachführung, keine Produktänderung  
Branch: `feat/workspace-rp-doc-sync-1-20261229`  
Ausgangsbasis: `main` `b57665063c86276e96be688cab128971c78c5417`  
Basis-Tree: `e7730aca3c7abffc80921aa0a1df09cf7a6a3c89`  
Start-Gate: Post-Merge nach PR #1419; Main-CI #5486 / Run `52402345359`, 12/12 SUCCESS  
Kosten: CHF 0  
Ready/Merge/Deploy: nein

`docs/ACTIVE_WORK_STATUS.md`, `ROADMAP.md`, Produktcode, Tests, Migrationen, CI, Provider und bestehende Evidence-Dateien bleiben unverändert, weil der Schreibkorridor nur die vier unten genannten Dokumente erlaubt. Dieser Bericht ist der persistierte Arbeitsstand dieses Slices.

Historische Entscheide und Evidence bleiben stehen. Nachgeführt werden nur die aktuelle Lesart und dieser Bericht. Die R1-Nacharbeit schreibt den historischen ADR-0277-Text und den Travelpayouts-Bericht vom 11.11.2026 nicht um; sie ergänzt datierte Nachträge.

## Ziel

Die veraltete Workspace-Dokumentation anhand des tatsächlichen Main-Standes korrigieren. Den Masterplan RP-01 bis RP-08 entsprechend der verbindlichen TL-Tabelle vom 29.12.2026 einordnen. Die vier Pflichtbefunde DOC-R1.1 bis DOC-R1.4 beheben. Keine Produktänderung.

## Schreibkorridor

Gegenüber `main` `b57665063c86276e96be688cab128971c78c5417` dürfen nur diese Dateien geändert oder angelegt werden:

1. `DESIGN_SYSTEM.md` – Abschnitt 6.15 und der unmittelbar betroffene neue Abschnitt 6.15a
2. `DECISIONS.md` – ergänzende, datierte Nachträge zu ADR-0277
3. `docs/TRAVELPAYOUTS_FLUGSUCHE_2026-11-11.md` – datierte Nachträge
4. `docs/WORKSPACE_RP_DOC_SYNC_1_2026-12-29.md` – dieser Bericht

Alle übrigen Dateien bleiben unverändert.

## Beobachteter Main-Stand

Die folgenden Aussagen stammen aus dem Arbeitsbaum von `b57665063c86276e96be688cab128971c78c5417`.

### Organisieren

`components/trips/organisieren/Organisieren.tsx` beginnt jede der fünf Kategorien Flüge, Unterkunft, Aktivitäten, Mietwagen und Verbindungen unmittelbar mit dem Suchbereich. «Das hast du schon» und der Sprunglink über der Suche sind nicht mehr Teil dieser Ansicht. Der Kommentar der Datei sagt: Jede Kategorie beginnt mit der Suche; der gespeicherte Bestand steht kompakt im Reiseplan.

Jede Kategorie nutzt `Suchabschnitt`. Unter der Suchkarte steht `ExterneAngeboteHinweis kompakt` mit dem Wortlaut:

`Preise und Verfügbarkeit beim Anbieter. Buchung erst mit Anbieterbestätigung. Jetnity kann eine Provision erhalten.`

Die Hinweiszeile ist auf diesem Stand noch vorhanden.

### Anbieterladen, initialer Kontext, besuchte Reiter und Fallback

Eine pauschale Aussage, dass alle Organisieren-Kategorien Anbieterinhalt nur nach einem erneuten ausdrücklichen Suchklick laden, ist nicht belegt. Der Code unterscheidet:

- **Besuchte Reiter:** `Organisieren.tsx` merkt besuchte Kategorien in `sitzung.besucht` und lässt deren Suchbereiche gemountet, auch wenn sie `hidden` und `inert` sind. `SuchbereichKontext` hält Suchzustand und Anbieterrahmen im inaktiven Bereich. Ein zuvor geladener Rahmen bleibt erhalten und ist beim Zurückwechseln wieder sichtbar, ohne neuen Suchklick.
- **Flüge:** `Flugsuche.tsx` setzt `Flugergebnisse` erst, nachdem eine Suche einen Auftrag erzeugt hat. Das Öffnen des Reiters erzeugt keinen Travelpayouts-Rahmen. Ohne Widget-Ursprung bleibt `BookingFlugsuche`; der Anbieter öffnet sich erst nach Absenden. Datenschutzsperre und Ladefehler entfernen den Rahmen; «Erneut laden» ist eine neue ausdrückliche Aktion.
- **Unterkunft:** `Hotelsuche.tsx` zeigt `Stay22Ergebnisse` erst, wenn `ergebnis` zum aktuellen Schlüssel passt. `startId` und `startOrt` belegen den Suchkontext vor, starten Stay22 aber nicht. Stay22 darf die Hotelkarte in einem Dialog vergrössern.
- **Aktivitäten:** `Aktivitaeten.tsx` zeigt Ideen und ausgehende GetYourGuide-Tourlinks unabhängig von `gesucht`. Die Partnerfläche erscheint nur bei `gesucht`. Ohne `startId` setzt erst das Absenden `gesucht`. Ein ausdrücklicher Einstieg mit `startId` setzt `gesucht` sofort (`useState(Boolean(startId))`) und gilt als Suche. Ohne Etappe gibt es keine Suche, nur den Hinweis, dass zuerst ein Ziel nötig ist.
- **Verbindungen:** `OmioImReiseplan.tsx` lädt beim Mounten `/api/mobility/omio`. Schlägt der Katalog fehl, erscheint der Fallback `StreckenOhneSuche` mit «Erneut laden». Mit Katalog und ausdrücklichem `kanteId` ist `sofort` wahr; `OmioVergleich` setzt dann `treffer` aus dem Startabschnitt und `useStreckenwerte` lädt den Omio-Vergleich ohne weiteren Klick. Ohne `kanteId` bleibt `treffer` leer, bis «Suchen» oder eine Streckenwahl den Vergleich setzt. Der 12Go-`Fahrplan` lädt erst beim Aufklappen.
- **Mietwagen:** `DiscoverCarsMietwagen.tsx` lädt Angebote erst nach `submit`. `unavailable` zeigt den Direktlink; `DiscoverCarsSuche` erscheint nur bei `discoverCarsWidgetFreigegeben()`.

### Bestand im Reiseplan

`components/trips/reiseplan/InDeinerReise.tsx` zeigt den zugeklappten Block «In deiner Reise». Er gruppiert Flüge, Unterkünfte, Aktivitäten, Mietwagen und Verbindungen über `organisierenBestand`. Eine Zeile öffnet den vorhandenen Eintrag. Bei null Einträgen rendert der Block nichts. `TripWorkspacePlan.tsx` bindet ihn über dem Planinhalt ein.

### Tagesnavigation

`Tagesleiste.tsx` liest `tagesvorschauLesen` aus `lib/trips/rp02-tagesnavigation-1/`. Der Zustand ist `UI_INTEGRATION_CANDIDATE`. Auf der Route zeigt dieselbe Leiste alle Reisetage. Im Aufenthalt bleiben die Tage des Laufs plus «Überblick». Die kanonische Auswahl bleibt der gewählte Tag in `TripWorkspace`. Vorhandene Stopps, Restanzahl und «Noch frei» kommen aus dem gespeicherten Graphen. Die Navigation schreibt nichts.

Bestehende Plus-Aktionen bleiben: «Eintrag hinzufügen» auf Route, Aufenthalt und Tag; «Verbindung eintragen» auf der Strecke. Beide öffnen den vorhandenen Editor.

### Flugsuche: technische Umsetzung und offene Produktabnahme

FLUG-INLINE-P1 ist technisch umgesetzt. `Flugergebnisse.tsx` enthält keinen Dialog, keine Vollbildfläche und kein Overlay. Die Ergebnisse stehen im Seitenfluss unter dem Formular.

Der Product Owner hat diesen Stand am 29.12.2026 um 01:02 CET abgelehnt. Der feste iFrame-Höhenbereich und der innere Scroll bestehen weiter: `.flug-frame` in `flugsuche.css` setzt `height: clamp(650px, 78svh, 950px)`, mobil `75svh` und mindestens `580px`. FLUG-INLINE-P2 ist in Bearbeitung.

Travelpayouts und der Booking.com-Fallback bieten Economy, Premium Economy, Business und First Class. `lib/flights/domain.ts` führt `FLUG_KABINEN` als `economy`, `premium_economy`, `business`, `first`. Der Travelpayouts-Adapter kodiert dieselben Werte als leer, `w`, `c` und `f` und lehnt unbekannte Kabinen ab.

Die URL-Prüfung in `widgets/travelpayouts/bootstrap.js` lautet auf dem geprüften Stand:

`/^[A-Z]{3}\d{4}[A-Z]{3}(?:\d{4}|-[A-Z]{3}\d{4})?c?[1-9][0-9]{0,2}$/`

Das optionale `c` deckt Business. Premium Economy (`w`) und First Class (`f`) passen nicht zu diesem Muster. Die durchgängige Unterstützung von `w` und `f` über den tatsächlichen Anbieterrahmen ist durch die Jetnity-URL-Kodierung allein nicht belegt. Das bleibt ein offener Prüfpunkt von FLUG-INLINE-P2. Die tatsächlich installierte Wrapper-Version wurde nicht unabhängig verifiziert. `lib/trips/flug-inline-p1.browser.test.ts` prüft die Kodierung gegen einen kontrollierten Rahmen und ersetzt diese Wrapper-Prüfung nicht.

Stay22 darf die Hotelkarte weiter in einem Dialog vergrössern. Das ist eine andere Anbieterfläche und ändert die Flugdarstellung nicht.

### Merkliste

MERKLISTE-M0 bleibt die Bestands- und Architekturanalyse. MERKLISTE-M1A bleibt `PREPARED_DISABLED` (`lib/saved-offers/merkliste-m1-1/zustand.ts`), einschliesslich der Kabinen-Kompatibilität. Es gibt keinen produktiven Verbraucher und keine Kontopersistenz. Die Kontopersistenz der Merkliste bleibt gesperrt. Der Kabinennachtrag vom 28.12.2026 gleicht den isolierten Travelpayouts-Suchvertrag an `FLUG_KABINEN` an. Booking.com, der Travelpayouts-Adapter und die produktiven `saved_offers`-Verträge bleiben getrennt.

## Masterplan RP-01 bis RP-08

Die Einordnung folgt der verbindlichen TL-Tabelle vom 29.12.2026. Eine eigene Datei mit dem Wortlaut des Masterplans vom 26.12.2026 liegt auf `main` nicht.

| Slice | Ursprünglicher Umfang | Aktueller Status |
| --- | --- | --- |
| RP-01 | Planrahmen und «In deiner Reise» | Erledigt |
| RP-02 | Tagesnavigation, Stopp-Vorschau, Plus-Aktionen | Kernumfang erledigt |
| RP-03 | Transportabschnitte und externe Wegbeschreibung | Teilweise erledigt |
| RP-04 | Organisieren und einheitliche Merkliste | Teilweise erledigt |
| RP-05 | Plausibilitäts- und Übernachtungslücken-Hinweise | Vorhandener Umfang QA-abgenommen |
| RP-06 | Drag-and-drop, Reihenfolge und Rückgängig | Teilfunktionen vorhanden |
| RP-07 | Persistente Koordinaten und Karten-Pins | HOLD |
| RP-08 | Tagesoptimierung und Jetnity-Pro-Vorschläge | HOLD |

Ergänzender beobachteter Reststand, ohne die TL-Zuordnung zu ändern:

- RP-01 liegt auf `main` über #1397 / #1407. Organisieren zeigt den Bestand nicht mehr.
- RP-02: D0, P1 und P2 sind gemergt (#1408, #1411, #1415). Der Modellzustand bleibt `UI_INTEGRATION_CANDIDATE`. Android/TalkBack blieb in P2 `NOT_RUN`. Playwright-WebKit ist kein natives Safari.
- RP-03: RP-WEG-D0 (#1412) und RP-WEG-P1 (#1414, `PREPARED_DISABLED`) liegen auf `main`. RP-WEG-P2 bleibt HOLD und gesperrt. Eine UI-Aktivierung der Verbinder fehlt.
- RP-04: Suchleisten und Herzen sind aktiv. MERKLISTE-M0 (#1409) und M1A (#1416 / #1419) bleiben Analyse bzw. `PREPARED_DISABLED`. Die Merkliste-Kontopersistenz bleibt gesperrt.
- RP-05: Der vorhandene Umfang der Plausibilitäts- und Übernachtungslücken-Hinweise ist QA-abgenommen. Dieser Dokumentationsslice wiederholt die QA nicht.
- RP-06: Reihenfolge über `verschiebeAenderung` und Auswahl sowie vorhandenes Rückgängig in `ReiseAenderung` sind Teilfunktionen. Drag-and-drop bleibt gesperrt. In `components/trips` gibt es auf dem geprüften Stand kein `draggable` und keinen Drag-Handler.
- RP-07 und RP-08: kein Produktslice auf `main`; beide bleiben HOLD.

Gesperrt bleiben insbesondere RP-WEG-P2, die Merkliste-Kontopersistenz und Drag-and-drop. M1A einschliesslich Kabinen-Kompatibilität bleibt `PREPARED_DISABLED`.

Diese Einordnung startet keinen Folgeslice und hebt keinen HOLD auf.

## WORKSPACE-RP-FLOW-QA-1

WORKSPACE-RP-FLOW-QA-1 ist abgeschlossen.

- Ergebnis: GESAMT-TL-PASS
- Umfang: 14/14 TL-abgenommen
- Aufbau: lokaler synthetischer Prüfaufbau
- Bindung: `main` `b57665063c86276e96be688cab128971c78c5417`
- R1-Evidence SHA-256: `7584e578415416a036cadd2fc93e1660bd02855bcbec8328daf65f46d4c41679`

Prüfgrenzen dieses Nachweises:

- Der PASS gilt für den lokalen synthetischen Prüfaufbau, gebunden an den genannten Main-Stand.
- Er ist keine Production-Abnahme, keine reale Geräteabnahme und keine native Safari- oder TalkBack-Abnahme.
- Er aktiviert weder MERKLISTE-M1A noch RP-WEG-P1 oder RP-WEG-P2.
- Er hebt keinen HOLD auf, insbesondere nicht RP-WEG-P2, Merkliste-Kontopersistenz, Drag-and-drop, RP-07 und RP-08.
- Er ersetzt die offene Produktabnahme von FLUG-INLINE-P2 nicht. Der feste iFrame-Höhenbereich, der innere Scroll und die unbewiesene Wrapper-Annahme von `w` und `f` bleiben dort offen.
- Ein späterer Main-Stand oder ein anderer Prüfaufbau braucht eine neue Bindung.

## R1-Pflichtbefunde

| ID | Befund | Nacharbeit in diesem Korridor |
| --- | --- | --- |
| DOC-R1.1 | Roadmap-Zuordnung RP-01 bis RP-08 und FLOW-QA-1 | Tabelle und FLOW-QA-Abschnitt in diesem Bericht; Verweis in `DESIGN_SYSTEM.md` 6.15a |
| DOC-R1.2 | FLUG-INLINE-P1 technisch umgesetzt, PO-Ablehnung und offene Wrapper-Prüfung | `DESIGN_SYSTEM.md` 6.15; ADR-0277-Nachtrag R1; Travelpayouts-Nachtrag R1 |
| DOC-R1.3 | Differenziertes Anbieterladen | `DESIGN_SYSTEM.md` 6.15; ADR-0277-Nachtrag R1; dieser Bericht |
| DOC-R1.4 | `product-diff.txt` nur Nicht-Doku-Dateien | Evidence ausserhalb des Repositories; erwartet leer |

## Abnahmekriterien dieses Slices

| ID | Kriterium | Nachweis in diesem Korridor |
| --- | --- | --- |
| D01 | Organisieren-Suchbereiche unmittelbar zugänglich und korrekt beschrieben | `DESIGN_SYSTEM.md` 6.15; ADR-0277-Nachträge |
| D02 | «In deiner Reise» mit gruppiertem Bestand im Reiseplan dokumentiert | `DESIGN_SYSTEM.md` 6.15 und 6.15a; ADR-0277-Nachtrag |
| D03 | RP-02-Tagesnavigation, kanonisches Modell, Stopp-Vorschau und bestehende Plus-Aktionen dokumentiert | `DESIGN_SYSTEM.md` 6.15a |
| D04 | Eingebettete Flugergebnisse ohne äusseren Ergebnisdialog; Laden der Flugsuche und der übrigen Kategorien differenziert dokumentiert; fester iFrame-Höhenbereich und innerer Scroll als offener PO-Befund | `DESIGN_SYSTEM.md` 6.15; Travelpayouts-Nachträge |
| D05 | Economy, Premium Economy, Business und First Class von Jetnity angeboten und kodiert; Wrapper-Prüfung `c?` und unbewiesene `w`/`f`-Durchleitung als offener Prüfpunkt; unveränderte Drittanbieter-Grenzen | `DESIGN_SYSTEM.md` 6.15; Travelpayouts-Nachtrag R1; ADR-0277-Nachtrag R1 |
| D06 | Kompakte Anbieterhinweise in allen fünf Organisieren-Tabs, auf diesem Stand noch vorhanden | `DESIGN_SYSTEM.md` 6.15 |
| D07 | MERKLISTE-M0/M1A und Kabinenkompatibilität; M1A bleibt `PREPARED_DISABLED`; Kontopersistenz gesperrt | ADR-0277-Nachträge; Travelpayouts-Nachtrag |
| D08 | Masterplan RP-01 bis RP-08 gemäss TL-Tabelle; FLOW-QA-1 mit Bindung und Prüfgrenzen | dieser Bericht |
| D09 | 0 Änderungen an Produktcode, Tests, Migrationen, CI, Statusdateien, Providern und bestehenden Evidence-Dateien | Diff nur im Schreibkorridor; `product-diff.txt` nur Nicht-Doku-Dateien, erwartet leer |
| D10 | Diff- und SHA-Nachweise, Exact-Head-CI und Vercel | PR und Exact-Head nach dem Push |

## Nicht-Ziele

- keine Produkt-, Test-, Migrations-, CI- oder Provider-Änderung
- keine Änderung von `docs/ACTIVE_WORK_STATUS.md` oder `ROADMAP.md`
- kein Überschreiben historischer ADR-Texte oder der Travelpayouts-Nachweise vom 11.11.2026
- keine Aktivierung von MERKLISTE-M1A, RP-WEG-P1 oder RP-WEG-P2
- kein Ready, kein Merge, kein Deploy, kein Rebase, kein Force-Push
- keine Datenbank-, Auth- oder RLS-Änderung
- CHF 0

Kundennahe UI-Texte bleiben unverändert. Dieser Slice ändert keine Oberfläche.

## Nächster Schritt

STOP zur unabhängigen Exact-Head-Nachabnahme durch «Jetnity Arbeitsplan Update 15». Der PR bleibt Draft.

## Nachtrag RP-02-P3 – 29.12.2026

Auftrag: WORKSPACE-RP02-P3-DOC-SYNC-1, «Jetnity Arbeitsplan Update 15».
Basis-SHA vor Arbeitsbeginn: `9e9ce0c9ad739a48f247932a9fe2f98958351394`.
Schreibkorridor dieses Nachtrags: nur diese Datei. Die historischen Abschnitte und Nachweise oben bleiben unverändert.

PR #1423 ist auf `a68ce5861bfe97fd9ed80af4d633bc5c2c68cdf3` gemergt. Die Post-Merge-Main-CI #5507 / Run `52488709331` auf diesem Merge-SHA ist completed / success, 12/12 Jobs.

Aktuelle Lesart auf dem geprüften Main-Stand, anhand des Codes:

- «Eintrag hinzufügen» auf Route, Aufenthalt und Tag öffnet zuerst `EintragSchnellwahl`. Die Wahl nennt Aktivität, Unterkunft, Flug, Verbindung, Mietwagen und Notiz.
- Die Schnellwahl ist ein nichtmodaler Inline-Bereich: `role="region"` ohne `aria-modal` und ohne Dialog. Plus-Knöpfe setzen `aria-expanded` und `aria-controls="rp02-p3-schnellwahl"`.
- Tastatur: Pfeiltasten, Home und End wechseln die Typen. Escape und «Abbrechen» schliessen die Wahl. Der Fokus geht an den tatsächlich verwendeten Plus-Knopf zurück.
- Eine Typwahl öffnet den bestehenden Editor mit diesem Typ und dem zugeordneten Reisetag. Erst ausdrückliches Speichern schreibt. Die Wahl selbst speichert nichts.
- Die direkten Wege bleiben: Unterkunft «Eintragen» im Aufenthalt und «Verbindung eintragen» auf der Strecke öffnen den Editor ohne Schnellwahl. Anreise- und Weiterreise-«Eintragen» bleiben ebenfalls direkte Editorwege.

RP-02-P3 bleibt `UI_INTEGRATION_CANDIDATE`. Dieser Nachtrag ist keine Production-Abnahme. Android/TalkBack bleibt `NOT_RUN`. Playwright-WebKit ist kein natives Safari.

Die übrigen Roadmap-Entscheide und HOLDs bleiben unverändert: RP-WEG-P2, Merkliste-Kontopersistenz, Drag-and-drop, RP-07 und RP-08. MERKLISTE-M1A bleibt `PREPARED_DISABLED`. Dieser Nachtrag startet keinen Folgeslice.

`docs/ACTIVE_WORK_STATUS.md`, `DESIGN_SYSTEM.md`, Produktcode, Tests, CI, Provider und alle übrigen Dateien bleiben unverändert. `DESIGN_SYSTEM.md` 6.15a beschreibt den Plus-Weg noch ohne Schnellwahl; dieser Korridor ändert das nicht. Kein Ready, kein Merge, kein Deploy. CHF 0.

Nächster Schritt: STOP zur unabhängigen TL-Abnahme. Der PR bleibt Draft.
