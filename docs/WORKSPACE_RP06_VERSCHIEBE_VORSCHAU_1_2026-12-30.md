# RP-06 · Vorschau beim Verschieben

30. Dezember 2026 · Lokaler Produktkandidat · Basis `81f80c9de5efaace17088344490628f30c9067b9`

## Bedienung

Im Reiseplan oder in den Einzelheiten «Verschieben» wählen. Bei einem noch freien Eintrag heisst die Aktion «Einplanen». Nach Auswahl des Zieltags erscheinen «Bisher» und «Neu» direkt über den vorhandenen Schaltflächen. Eine andere Auswahl aktualisiert die Vorschau. «Tag wählen» leert sie. Erst der bisherige Bestätigungsknopf löst das Speichern aus. Escape und «Abbrechen» schliessen die Auswahl ohne Schreibauftrag.

- Eine eigene Unterkunft vom 10. bis 13. Dezember verschiebt sich zum Beispiel auf den 11. bis 14. Dezember. Auch ein Jahreswechsel ist sichtbar.
- Bei einem Flug, einer als gebucht markierten Leistung oder geschützten Angaben erklärt die Vorschau, wenn nur der Platz im Plan wechselt. Dasselbe gilt bei fehlendem oder abweichendem Ausgangsdatum. Ein Anbietername belegt keine Buchung.
- Zeitkonflikte beziehen sich ausschliesslich auf den gewählten Eintrag im vorgeschlagenen Plan. Mögliche Konflikte bleiben als solche formuliert. Ein fehlender Hinweis ist keine Zusicherung, dass alle Termine passen.

## Grenzen des Eingriffs

`TagWaehlen` in `components/trips/reiseplan/PlanEintrag.tsx` ist der gemeinsame Einstieg. `lib/trips/rp06-verschiebe-vorschau-1/vorschau.ts` liest den Rückgabewert von `verschiebeAenderung` mit demselben Ausgangs- und Zieltag wie `TripWorkspacePlan`. Die Datumsanzeige verwendet `reisezeitraumAnzeigen` und `tagText`. Es gibt keine eigene Berechnung von Dauer oder Datum.

`punktAendern` prüft die Änderung für die Vorschau rein im Speicher. Nur der daraus abgeleitete Graph geht in `tripZeitpruefung` und `ueberschneidungenJeEintrag`. `ueberschneidungText` behält die bestehende Abstufung bei. Scheitert die Projektion, etwa bei einem veralteten Original, erscheint ein Hinweis auf die fehlende Zeitprüfung. Die Vorschau löst weder die Schreibfunktion noch Rückgängig aus. Die Bestätigung übergibt wie bisher allein die Ziel-ID. Die verbindliche Prüfung bleibt beim bestehenden Speichervorgang.

Der Statusbereich ist mit der Auswahl verknüpft und meldet Änderungen zusammenhängend. Ein Speicherfehler bleibt bei der Auswahl sichtbar und wird beim Wechsel des Ziels verworfen. Es gibt keine neue Bestätigung, Sortierung oder Drag-and-drop-Funktion.

## Lokale Prüfung

Mit vorhandenen Abhängigkeiten und lokalem Chromium im Repository ausführen.

```sh
node --import ./scripts/server-only-test-register.mjs --import tsx --test --test-concurrency=1 \
  lib/trips/reiseplan.test.ts lib/trips/rp06-verschiebe-vorschau-1/{vertrag,browser}.test.ts
npm run typecheck
npm run lint
npm run build
```

Der Browsertest lädt die Originalkomponenten, das Projekt-CSS und synthetische Reisen. Der Test ersetzt die Speicherung durch einen flüchtigen Aufrufnachweis mit `punktAendern`. Er simuliert die Ablehnung optionaler Cookie-Zwecke, blockiert Fremdabrufe und prüft Cookies und Web Storage. `RP06_EVIDENCE_DIR` ermöglicht lokale Screenshots. Der Test belegt keine echte Anmeldung, Kontospeicherung oder CMP-Auslieferung.

Chromium prüft 320, 375, 390 und 1280 CSS-Pixel, helle und dunkle Darstellung, Tastatur, simulierte Touch-Eingabe, Konflikte, Einzelheiten, Abbruch und Speicherfehler. WebKit, natives Safari, Android und TalkBack bleiben `NOT_RUN`. Eine simulierte Touch-Eingabe ersetzt keine Geräteabnahme.

## Freigabe

RP-03, RP-04, CMP und Flüge bleiben in ihrem bisherigen Stand. Keine Änderungen an Anbietern, Datenbank, RLS, Authentifizierung, Migrationen, Infrastruktur oder Statuspin. Zusatzkosten CHF 0. Der Branch bleibt lokal bis zur unabhängigen TB02-Abnahme. Der koordinierte Cookie-Banner- und Flug-Release hat Vorrang. Die Live-Abnahme durch Work steht aus.
