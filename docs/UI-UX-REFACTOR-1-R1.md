# UI-UX-REFACTOR-1-R1 · Prüfbericht für Draft #1430

Der R1-Diff beginnt bei `e18ee7874b3ab19bb149d87cd6fee81d8345b81e`
(Tree `797775cc5375bd49db6bdad4a30155ac04339b44`).
Die bisherige Basis ist `3f61e676cea776c3f7212681cc20917f8edd28b0`.
Der ausgecheckte Branch ist `feat/ui-ux-refactor-1-20261229`.

## Fachliche Prüfung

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

## Gesperrte Integration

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
