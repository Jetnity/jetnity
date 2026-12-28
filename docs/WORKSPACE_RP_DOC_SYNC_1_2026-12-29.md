# WORKSPACE-RP-DOC-SYNC-1 – Workspace-Dokumentation am Main-Stand

Stand: 29. Dezember 2026  
Auftrag: «Jetnity Arbeitsplan Update 15», Auftrag A, WORKSPACE-RP-DOC-SYNC-1  
Zustand: Dokumentationsnachführung, keine Produktänderung  
Branch: `feat/workspace-rp-doc-sync-1-20261229`  
Ausgangsbasis: `main` `b57665063c86276e96be688cab128971c78c5417`  
Basis-Tree: `e7730aca3c7abffc80921aa0a1df09cf7a6a3c89`  
Start-Gate: Post-Merge nach PR #1419; Main-CI #5486 / Run `52402345359`, 12/12 SUCCESS  
Kosten: CHF 0  
Ready/Merge/Deploy: nein

`docs/ACTIVE_WORK_STATUS.md`, `ROADMAP.md`, Produktcode, Tests, Migrationen, CI, Provider und bestehende Evidence-Dateien bleiben unverändert, weil der Schreibkorridor nur die vier unten genannten Dokumente erlaubt. Dieser Bericht ist der persistierte Arbeitsstand dieses Slices.

Historische Entscheide und Evidence bleiben stehen. Nachgeführt werden nur die aktuelle Lesart und dieser Bericht.

## Ziel

Die veraltete Workspace-Dokumentation anhand des tatsächlichen Main-Standes korrigieren. Den Masterplan RP-01 bis RP-08 vom 26.12.2026 entsprechend dem aktuellen Implementierungsstand einordnen. Keine Produktänderung.

## Schreibkorridor

Gegenüber `main` `b57665063c86276e96be688cab128971c78c5417` dürfen nur diese Dateien geändert oder angelegt werden:

1. `DESIGN_SYSTEM.md` – Abschnitt 6.15 und der unmittelbar betroffene neue Abschnitt 6.15a
2. `DECISIONS.md` – ergänzender, datierter Nachtrag zu ADR-0277
3. `docs/TRAVELPAYOUTS_FLUGSUCHE_2026-11-11.md` – datierter Nachtrag
4. `docs/WORKSPACE_RP_DOC_SYNC_1_2026-12-29.md` – neu

Alle übrigen Dateien bleiben unverändert.

## Beobachteter Main-Stand

Die folgenden Aussagen stammen aus dem Arbeitsbaum von `b57665063c86276e96be688cab128971c78c5417`.

### Organisieren

`components/trips/organisieren/Organisieren.tsx` beginnt jede der fünf Kategorien Flüge, Unterkunft, Aktivitäten, Mietwagen und Verbindungen unmittelbar mit dem Suchbereich. «Das hast du schon» und der Sprunglink über der Suche sind nicht mehr Teil dieser Ansicht. Der Kommentar der Datei sagt: Jede Kategorie beginnt mit der Suche; der gespeicherte Bestand steht kompakt im Reiseplan.

Jede Kategorie nutzt `Suchabschnitt`. Unter der Suchkarte steht `ExterneAngeboteHinweis kompakt` mit dem Wortlaut:

`Preise und Verfügbarkeit beim Anbieter. Buchung erst mit Anbieterbestätigung. Jetnity kann eine Provision erhalten.`

### Bestand im Reiseplan

`components/trips/reiseplan/InDeinerReise.tsx` zeigt den zugeklappten Block «In deiner Reise». Er gruppiert Flüge, Unterkünfte, Aktivitäten, Mietwagen und Verbindungen über `organisierenBestand`. Eine Zeile öffnet den vorhandenen Eintrag. Bei null Einträgen rendert der Block nichts. `TripWorkspacePlan.tsx` bindet ihn über dem Planinhalt ein.

### Tagesnavigation

`Tagesleiste.tsx` liest `tagesvorschauLesen` aus `lib/trips/rp02-tagesnavigation-1/`. Der Zustand ist `UI_INTEGRATION_CANDIDATE`. Auf der Route zeigt dieselbe Leiste alle Reisetage. Im Aufenthalt bleiben die Tage des Laufs plus «Überblick». Die kanonische Auswahl bleibt der gewählte Tag in `TripWorkspace`. Vorhandene Stopps, Restanzahl und «Noch frei» kommen aus dem gespeicherten Graphen. Die Navigation schreibt nichts.

Bestehende Plus-Aktionen bleiben: «Eintrag hinzufügen» auf Route, Aufenthalt und Tag; «Verbindung eintragen» auf der Strecke. Beide öffnen den vorhandenen Editor.

### Flugsuche

`Flugsuche.tsx` setzt `Flugergebnisse` erst, nachdem eine Suche einen Auftrag erzeugt hat. Die Ergebnisse stehen im Seitenfluss unter dem Formular. `Flugergebnisse.tsx` enthält keinen Dialog, keine Vollbildfläche und kein Overlay.

Travelpayouts und der Booking.com-Fallback bieten Economy, Premium Economy, Business und First Class. `lib/flights/domain.ts` führt `FLUG_KABINEN` als `economy`, `premium_economy`, `business`, `first`. Der Travelpayouts-Adapter kodiert dieselben Werte als leer, `w`, `c` und `f` und lehnt unbekannte Kabinen ab.

Stay22 darf die Hotelkarte weiter in einem Dialog vergrössern. Das ist eine andere Anbieterfläche und ändert die Flugdarstellung nicht.

### Merkliste

MERKLISTE-M0 bleibt die Bestands- und Architekturanalyse. MERKLISTE-M1A bleibt `PREPARED_DISABLED` (`lib/saved-offers/merkliste-m1-1/zustand.ts`). Es gibt keinen produktiven Verbraucher und keine Kontopersistenz. Der Kabinennachtrag vom 28.12.2026 gleicht den isolierten Travelpayouts-Suchvertrag an `FLUG_KABINEN` an. Booking.com, der Travelpayouts-Adapter und die produktiven `saved_offers`-Verträge bleiben getrennt.

## Masterplan RP-01 bis RP-08

Eine eigene Datei mit dem Wortlaut des Masterplans vom 26.12.2026 liegt auf `main` nicht. Die Einordnung folgt dem verbindlichen TL-Auftrag vom 29.12.2026 und dem beobachteten Main-Stand. RP-01 und RP-02 sind im Repository unter diesen Namen belegt. RP-03 bis RP-08 sind auf `main` nicht als eigene Slice-Namen geführt; ihre Einordnung bleibt die TL-Klassifikation, ergänzt um den sichtbaren Reststand.

| Punkt | TL-Einordnung 29.12.2026 | Beobachteter Main-Stand |
| --- | --- | --- |
| RP-01 | erledigt | Planrahmen und «In deiner Reise» sind auf `main` (#1397 / #1407). Organisieren zeigt den Bestand nicht mehr. |
| RP-02 | weitgehend erledigt | D0, P1 und P2 sind gemergt. Die Tagesnavigation mit Stopp-Vorschau ist integriert. Der Zustand bleibt `UI_INTEGRATION_CANDIDATE`. Android/TalkBack blieb in P2 `NOT_RUN`. Playwright-WebKit ist kein natives Safari. |
| RP-03 | teilvorbereitet und P2 HOLD | Auf `main` liegen die Weg-Verbinder als RP-WEG-D0 (Diagnose) und RP-WEG-P1 (`PREPARED_DISABLED`). RP-WEG-P2 bleibt HOLD. Eine UI-Aktivierung der Verbinder fehlt. |
| RP-04 | teilweise erledigt | Die bestehenden Plus-Aktionen öffnen den vorhandenen Editor. Ein kontextuelles Wahlmenü je Tag, Aufenthalt und Strecke fehlt. |
| RP-05 | weitgehend vorhanden, ergänzende QA | Der Reiseplan trägt Route, Aufenthalt, Tag, Strecke, Editor und Verschieben per Auswahl. Ergänzende QA, insbesondere reale Geräte- und Screenreader-Abnahme, bleibt offen. |
| RP-06 | teilweise erledigt, Architekturprüfung offen | Trennung von Aufenthalt, Tagesaktivität und Transport besteht im Graphen. Item-Koordinaten und eine abgeschlossene Architekturprüfung für spätere Karten- oder Wegflächen fehlen. |
| RP-07 | HOLD | Kein Produktslice RP-07 auf `main`. |
| RP-08 | HOLD | Kein Produktslice RP-08 auf `main`. |

Diese Einordnung startet keinen Folgeslice und hebt keinen HOLD auf.

## Abnahmekriterien dieses Slices

| ID | Kriterium | Nachweis in diesem Korridor |
| --- | --- | --- |
| D01 | Organisieren-Suchbereiche unmittelbar zugänglich und korrekt beschrieben | `DESIGN_SYSTEM.md` 6.15; ADR-0277-Nachtrag |
| D02 | «In deiner Reise» mit gruppiertem Bestand im Reiseplan dokumentiert | `DESIGN_SYSTEM.md` 6.15 und 6.15a; ADR-0277-Nachtrag |
| D03 | RP-02-Tagesnavigation, kanonisches Modell, Stopp-Vorschau und bestehende Plus-Aktionen dokumentiert | `DESIGN_SYSTEM.md` 6.15a |
| D04 | Eingebettete Flugergebnisse ohne separaten Ergebnisdialog; Laden erst nach ausdrücklicher Suchaktion | `DESIGN_SYSTEM.md` 6.15; Travelpayouts-Nachtrag |
| D05 | Economy, Premium Economy, Business und First Class sowie unveränderte Drittanbieter-Grenzen | `DESIGN_SYSTEM.md` 6.15; Travelpayouts-Nachtrag; ADR-0277-Nachtrag |
| D06 | Kompakte Anbieterhinweise in allen fünf Organisieren-Tabs | `DESIGN_SYSTEM.md` 6.15 |
| D07 | MERKLISTE-M0/M1A und Kabinenkompatibilität; M1A bleibt `PREPARED_DISABLED` | ADR-0277-Nachtrag; Travelpayouts-Nachtrag |
| D08 | Masterplan RP-01 bis RP-08 wie oben eingeordnet | dieser Abschnitt |
| D09 | 0 Änderungen an Produktcode, Tests, Migrationen, CI, Statusdateien, Providern und bestehenden Evidence-Dateien | Diff nur im Schreibkorridor |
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

STOP zur unabhängigen Exact-Head-Abnahme durch «Jetnity Arbeitsplan Update 15». Der PR bleibt Draft.
