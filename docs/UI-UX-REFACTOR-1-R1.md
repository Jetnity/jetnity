# UI-UX-REFACTOR-1-R1 · Prüfbericht für Draft #1430

Der R1-Diff beginnt bei `e18ee7874b3ab19bb149d87cd6fee81d8345b81e`
(Tree `797775cc5375bd49db6bdad4a30155ac04339b44`).
Die bisherige Basis ist `3f61e676cea776c3f7212681cc20917f8edd28b0`.
Der ausgecheckte Branch ist `feat/ui-ux-refactor-1-20261229`.

## Fachliche Prüfung vor dem Sync

| Befund | Änderung und Nachweis |
| --- | --- |
| F01 | Die Belegung ist ein lokaler, editierbarer Suchvorschlag. Bei 1, 2, 4 und 9 Personen ist ein Zimmer vorbelegt. Bei 10 und 14 bleibt die Belegung offen. Die Tests prüfen Zurücksetzen, explizite Null, fehlende Kinderalter und unveränderte Reisedaten. |
| F02 | Die Kostenkarte zeigt Preisquelle, fehlende Beträge und die Abgrenzung zu Live-Preisen vor den geschlossenen Einzellisten. Währungstrennung, Nullbeträge und unklare Beträge verwenden weiterhin das bestehende Kostenmodell. |
| F03 | Umkreistreffer behalten den Namen des gefundenen Flughafens. Ländertreffer werden nach IATA-Code zusammengefasst. Tests decken PA, CO, PE, CH, JP und FR ab. Bei LI ohne Treffer bleibt die manuelle Wahl von Zürich möglich. |
| F04 | Reisefakten und Reisendenangaben werden getrennt ausgewiesen. Bei voller Reise öffnet «Person tauschen» nur Hinweise und Vorlagen. Es gibt keine Übernahmeaktion und keinen automatischen Austausch. Zusätzliche Pässe ohne Zuordnung gelten nur für die aktuelle Prüfung. Behördenhinweise und «N/A» bleiben erhalten. |
| F05 | Neben Eintragszahlen bleiben offene Hin- und Rückreisen, Übernachtungen und Weiterreisen sichtbar. Identische Strecken an verschiedenen Tagen werden über Datum und Etappen unterschieden. Geplante und manuelle Verbindungssuche werden separat geprüft. Anbieterbestätigung und mögliche Provision bleiben sichtbar. |
| F06 | Die Einzelwahl nutzt gruppierte Tasten mit `aria-pressed`. Prüfungen umfassen Pfeiltasten, Home/End, Tab, Escape, sichtbaren Fokus und Fokusrückgabe sowie beide Ränder und die Mitte scrollbarer Ziele. Die Referenzsuchen bei 1280 px behalten die Grenzen 76/150 px und die strengeren 44-px-Trefferflächen. |
| F07 | Die Chromium-Matrix umfasst Gast- und isolierte Kontoreise, 1440, 1280, 768, 390 und 375 px, jeweils hell und dunkel. Erfasst werden die fünf Hauptbereiche, alle fünf Suchen und der mobile Drawer. Zusätzliche Prüfungen verwenden 200 % Schrift. Playwright-WebKit ist lokal nicht installiert. Der Browserdownload erhielt HTTP 403. WebKit ist NOT_RUN. |
| F08 | Der Main-Sync bleibt bis zur separaten SHA-Freigabe des TL gesperrt. Die fünf mit #1428 überlappenden Dateien sind im R1-Diff unverändert. |
| F09 | Das separate Evidence-ZIP enthält den tatsächlichen Commit und Tree, Diff ab R1-Start, Protokolle, Screenshots, Vorher-/Nachher-Daten, Ergebnismatrix und SHA256SUMS. Die PR-Beschreibung dokumentiert den Stand der externen Checks für diesen Commit. |

## Isolation und Grenzen

Die Browserprüfungen verwenden synthetische Reisen ohne produktive Anmeldung.
Der Bestandsvergleich erfasst den gesamten an den Workspace übergebenen Reisegraphen,
den Gastspeicher und die Kontovorlage. Insbesondere werden Identitäten, Reihenfolge,
Reisende, Pässe, Beträge, Währungen und Buchungsstatus verglichen. Schreibaktionen
der Kontoreise werden im Prüfaufbau abgefangen und als Fehler gewertet.

Die bestehende lokale Flugwerkbank simuliert den Anbieter. Geprüft werden der
geladene Zustand für Economy, Premium Economy, Business und First Class, die
gemeldete Höhe, das letzte Angebot und der horizontale Überlauf. Bei Ablehnung
oder Widerruf bleibt der Reiseplan bedienbar. Ein erneuter Suchversuch bei
verweigerter Einwilligung darf keinen weiteren Anbieterrahmen anfordern.
Das belegt das Verhalten des R1-Zweigs vor dem gesondert freizugebenden CMP-Sync.

## Ursprüngliche Integrationssperre vor der TL-Freigabe

#1428 wurde auf `main` als `74e9d046fc2c745cd471e2fa32522d50519e353c`
integriert. GitHub meldete daraufhin einen Konflikt für #1430. Die überlappenden
Dateien sind `Aktivitaeten.tsx`, `Flugsuche.tsx`, `flug-inline-p1.browser.test.ts`,
`flug-inline-p2.browser.test.ts` und `organisieren/bedienung.browser.test.ts`.
Die spätere Integrationsprüfung muss Sperren, Widerruf, erneutes Einhängen,
bewusste neue Suche und die unabhängige Flugfreigabe gemeinsam abdecken.

Die drei vorhandenen Produktionsfreigaben bleiben false. Der in #1428
hinzugekommene Schalter `CMP_BANNER_RELEASE_AUTHORIZED` ist am oben genannten
Main-Commit false und auf der bisherigen Basis noch nicht vorhanden. Es gab
keine Änderungen an Anbietern, Tracking, API, Auth, RLS, Datenbank, Paketen,
CI oder globalen HOLDs. Der PR bleibt im Entwurf zur unabhängigen TL-Abnahme.

## UI-UX-REFACTOR-1-R1-SYNC

Der TL hat den regulären Merge für genau diese Eltern freigegeben.

| Reihenfolge | Stand | Commit |
| --- | --- | --- |
| 1 | R1 auf dem Draft-Branch | `e09f65fe9dce7a4971e15faa179e1dc373dbf749` |
| 2 | Main mit CMP #1428, CI #5535, Versuch 2 | `74e9d046fc2c745cd471e2fa32522d50519e353c` |

### Auflösung der Überschneidungen

Nur `Aktivitaeten.tsx` enthielt Konfliktmarker. Im Formular bleibt die
Länderwahl von R1 erhalten. Beim Wechsel der Etappe wird die Suche geleert.
Der von CMP geprüfte Submit-Handler startet eine ausdrückliche Suche nur bei
einem vertrauenswürdigen Ereignis. Die Ergebnisansicht verwendet den
Suchkontext aus #1428 mit Widerrufsstatus und separater nativer Suche. Die
manuelle Aktion steht einmal direkt unter dem Suchbereich.

Git hat `Flugsuche.tsx` und die drei gemeinsamen Browsertests automatisch
zusammengeführt. Die Buchungsalternative aus #1428 steht bei gesperrtem
Flugrahmen zur Verfügung. Die Tests verwenden den lokal simulierten Banner
und die Test-Origin aus #1428 zusammen mit den R1-Prüfungen für die Reise-UI.

### Abnahme des kombinierten Stands

Der Vergleich gegen beide Eltern, die Ausführung der unveränderten
CMP-R105-F1/F2-Tests sowie die R1-Prüfungen sind im separaten, an den
Merge-Commit gebundenen Nachweis unter SYNC01–SYNC12 dokumentiert.
Die Messungen zu den vier Kabinenklassen verwenden lokale Testangebote.
Die PR-Beschreibung ordnet die externen Checks dem geprüften Head zu.

`CMP_BANNER_RELEASE_AUTHORIZED`, `CMP_RELEASE_AUTHORIZED`,
`VENDOR_SCRIPT_EXECUTION_AUTHORIZED` und `FLUG_INLINE_P2_RELEASE_AUTHORIZED`
bleiben im kombinierten Produktcode false. Die bisherigen HOLDs, AIRALO-P2
und No-Gap bleiben unverändert. #1430 bleibt im Entwurf zur TL-Abnahme.

## R1-SYNC-F1 · Nachprüfung der drei TL-Befunde

Ausgangs-Head und einziger Parent des Folgecommits ist
`2f9f6737912bd7f34b297b36afdb673d600a09cf`. Die Main-Basis bleibt
`74e9d046fc2c745cd471e2fa32522d50519e353c`. Die frühere grüne CI #5536
hat die folgenden Lücken in den Assertions nicht erkannt.

| Befund | Korrektur und Messung |
| --- | --- |
| SF101–SF102 | Die ursprüngliche Bedienungsmatrix prüft bei 1280 × 960 und 1280 × 680 mit 100 % Schrift wieder 76 px für eine und 150 px für zwei Zeilen. Sie prüft den Leistentyp je Kategorie. In 24 Messungen mit der Originalreise lagen Verbindungen bei 57,98 px, Aktivitäten bei 109,59 px, Unterkunft bei 109,98 px und Flüge sowie Mietwagen bei 148 px. Deshalb bleibt das Produkt-CSS unverändert. Die gesonderte Prüfung in Workspace Premium C bleibt bestehen. |
| SF103 | Bisher genügte bei überstehenden Elementen ein scrollbarer Vorfahr. Jetzt prüft die Matrix im gesamten aktiven Suchbereich beide Ränder und die Mitte jeder Taste durch Scrollen. Der Test stellt die Scrollposition wieder her. Er beanstandet auch Leisten, die nur per Skript verschiebbar sind. |
| SF104 | Der Vergleich umfasst den vollständigen Bestandssatz und die vollständige Lücke. Erwartet werden die offene Hin- und Rückreise, 21 Nächte in Panama-Stadt, Cartagena und Cusco in dieser Reihenfolge sowie zwei offene Strecken zwischen den Zielen. |

Die Testdaten, alle bisherigen Fälle, Trefferflächen, Fokus-, Tastatur-,
Vergrösserungs- und Überlaufprüfungen sowie Zeitgrenzen bleiben erhalten.
Der separate Bericht SF101–SF109 und die PR-Beschreibung ordnen die
Protokolle und die CI dem tatsächlichen Folgecommit zu.

Zum historischen Stand gehören der lokale P1-Timeout im Sammellauf auf
`2f9f67379` (isoliert und in CI bestanden), die korrigierte Fokus-Fixture
der Zusatzmessung und WebKit `NOT_RUN` wegen fehlender Laufzeit und
blockiertem Download. Der Draft bleibt bis zur unabhängigen TL-Nachabnahme offen.
