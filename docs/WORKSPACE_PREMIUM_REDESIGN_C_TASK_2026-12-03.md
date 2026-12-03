# Workspace Premium Redesign – PR C: Organisieren

## Auftrag und Ausgang

PO-Bau-Go im laufenden Chat am 3. Dezember 2026 für den angenommenen Organisieren-Plan auf `main` `f7f3aadb5efdcc7ad6105642deeea9df209c0823` (Merge von PR B #1333). Nur Darstellung. Ein Draft-PR, Korrekturen im selben PR. Kein Cursor. Keine Kosten, keine Überwachung. Release 2 bleibt HOLD; kein Merge ohne separate PO-Freigabe.

Der Main-Stand wurde live zurückgelesen. Main-CI [#5076](https://github.com/Jetnity/jetnity/actions/runs/47088007126) wurde vor der Produktumsetzung und dem ersten Remote-Push mit **12/12 erfolgreichen Jobs** bestätigt. Erst danach wurde `feat/workspace-premium-redesign-c` auf genau diesem SHA auf GitHub angelegt und zurückgelesen.

## Zuständigkeit

Genau ein Writer: ChatGPT `/root`. Unteragenten lesen Quellcode und Diff unabhängig und dürfen isolierte Prüfhilfen ausserhalb des Repositories erstellen. Keine parallelen Quelländerungen. Tatsächliche Sessions, Befunde und Prüfgrenzen stehen im Handoff. Kein Cursor-Aufruf und keine Guardian-Identität. Ready/Merge sind in diesem Bauauftrag nicht freigegeben.

## Korrekturauftrag nach Work-FAIL auf `528b740b`

Der PO meldete am 3. Dezember 2026 nach 20 Live-/Preview-Vergleichspaaren vier offene Punkte und beauftragte die Korrektur ausdrücklich **im bestehenden Draft #1336**:

1. Pointer → Tab in WebKit nach dem Schliessen von «Lage und Filter» reparieren. Der Befund besteht auch auf Live, gehört jetzt aber ausdrücklich zur Workspace-Korrektur. Ein reiner Enter-/Tab-Test ersetzt diesen gemischten Bedienweg nicht.
2. Den gemeldeten horizontalen Überlauf von 94 px in der Unterkunftssuche bei 200 % Schrift beseitigen; auch 320 px prüfen. Wichtige Inhalte dürfen nicht durch `overflow: hidden` verdeckt werden.
3. Alle von Work benannten Trefferflächen auf mindestens 44 × 44 px bringen. Auch Links, Checkbox-Labels und geöffnete Auswahlzustände gehören zur Prüfung; die bisherige Messung nur von Buttons und Summary ist dafür nicht ausreichend.
4. Einen echten serverseitigen Dev-Speichernachweis ohne Übernahme bestehender Konten festlegen. Der PO erlaubt dafür ausdrücklich ein neu angelegtes synthetisches Dev-Testkonto oder einen geeigneten automatisierten Nachweis. Gast-LocalStorage und lokale CI-Datenbanken belegen keine Speicherung im bereitgestellten Dev-Projekt.

Der verlinkte HTML-Bericht liegt auf dem Mac des PO und war zu Korrekturbeginn weder im Arbeitsverzeichnis noch im PR verfügbar. Work übermittelte danach auf ausdrücklichen Auftrag des PO den vollständigen Berichtstext im Chat, einschliesslich Paarindex und Methode. Die 40 Bilddateien wurden dadurch nicht übertragen; eine eigene Sichtung dieser Bilder wird nicht behauptet.

Konkrete Befunde: F1 Pointer → Tab auf der Filter-Summary; F2 WebKit-Reiseziel-Select bei 320 px und tatsächlich verdoppelten berechneten Schriftgrössen/Zeilenhöhen (414 statt 320 px Seitenbreite); F3 übersprungene Buttons im macOS-WebKit auch beim reinen Tastaturweg; F4 «Erneut laden» im Omio-Katalog-Fallback mit 24 px Höhe bei präzisem Pointer; F5 Desktop-Label «Nur Direktflüge» mit 19,5 px Höhe. B1 war durch den früheren Ausschluss neuer Kontoreisen blockiert; der aktuelle PO-Auftrag erlaubt genau einen eigenen synthetischen Dev-Nachweis ohne bestehende Kontoübernahme. F3 wird mit einer nativen Kontrollseite vom Projektverhalten getrennt und bleibt bis zum echten Mac-Nachtest offen.

Der Umfang bleibt Darstellung und Bedienbarkeit in Hell/Dunkel. Keine neue Suche, Anbieter- oder Unsplash-Arbeit, keine Auth-/Datenbank-Produktänderung, keine Vercel-Konfigurationsänderung. Für die Korrektur sind grüne Pflicht-CI am neuen Exact-Head, erneuter unabhängiger TL-Review und ein vollständiger Work-Nachtest der betroffenen Vergleichspaare einschliesslich 320 px, 200 % Schrift, Chromium/WebKit und Dev-Speicherung mit Cleanup nötig. Draft, separater PO-Merge-Entscheid und Release-2-HOLD bleiben verbindlich.

## Umfang

- Die fünf bestehenden Kategorien Flüge, Unterkunft, Aktivitäten, Mietwagen und Verbindungen erhalten einen zum A/B-Workspace passenden Rahmen, klare Auswahl, ruhige Typografie und konsistente Abstände.
- Gespeicherte Leistungen stehen weiterhin vor der ausdrücklich geöffneten Suche. Titel, Datum, tatsächlicher Status und gespeicherter Betrag sollen auch bei langen Angaben gut unterscheidbar sein. «Alle anzeigen» und konkrete Eintragsnavigation bleiben erhalten.
- Bestehende Suchformulare und Ergebnisflächen werden visuell angeglichen. Mehrfach verschachtelte Rahmen werden reduziert; Feldkanten, Lade-, Leer-, Fehler- und Nichtverfügbarkeitszustände bleiben erkennbar. Suchaktionen bleiben vollständig erreichbar. Die Hotelaktion steht in DOM- und sichtbarer Reihenfolge nach den zugehörigen Feldern; eine nur in Organisieren gesetzte Darstellungsoption erhält das bisherige Markup der Standalone-Verwendungen.
- Etappenkarten behalten bestehende Bild-/Fallback-Komponenten und Daten. Ortsnamen und Datum erhalten eine mitwachsende Darstellung ohne Text auf unkontrolliertem Bildgrund.
- Hell/Dunkel, kleine Ansichten, grosse Schrift, Tastatur, Fokus und Touch gehören zum selben Auftrag.

Erwartete Dateien: Darstellungsmarkup von `Organisieren.tsx` und bei Bedarf `OrganisierenBestand.tsx` / `Hotelsuche.tsx`, ein eigener gekapselter Stil `workspace-premium-c.css`, dessen Import im Reise-Layout, lokale Browserregression und Continuity. Nur tatsächlich nötige Dateien ändern. Alle neuen Gestaltungsregeln gelten ausschliesslich unter dem PR-C-Root; vorhandene `--wn-*`-Tokens statt eigener Palette.

## Unveränderliche Verträge und Grenzen

- Ein gewöhnlicher Kategorienwechsel startet keine Suche. Ausdrücklich besuchte Suchbereiche bleiben montiert; Eingaben bleiben erhalten, inaktive Bereiche bleiben `hidden` und `inert`. Die bestehende Rücksetzung von `ManualOffer` beim Kategorienwechsel wird nicht geändert.
- Gespeicherte Leistungen öffnen den ursprünglichen `itemId` im Reiseplan derselben Reise. Etappe, Verbindung, Unterkunftsort und Rückkehrtag bleiben erhalten.
- Keine Änderung an W1/W2/W3, Speicherung/Neuladen, Buchungsschutz, Konflikten, Undo, Beträgen/Rappen, Währungen, Preisstand oder der Bedeutung von nutzerseitigen Buchungsmarkierungen.
- Bestehende Hinweise zu externen Angeboten, manueller Erfassung und Buchungsbestätigung bleiben vollständig. Unbekannt bleibt unbekannt.
- Keine neue Suche, kein neuer Anbieter, keine Provideraktivierung und keine Unsplash-Arbeit. Bestehende Bildquelle, neutraler Fallback und separater Bildnachweis bleiben erhalten; echter Unsplash-End-to-End-Nachweis bleibt ausserhalb von C.
- Keine Auth-, API-, Datenbank-, Supabase-, Official-Truth- oder Abhängigkeitsänderung. Keine Migration und keine laufenden Kosten.
- Globale Kopfzeile, Reisekopf, Navigation, Übersicht, Reiseplan, Vorbereitung, Einreise sowie die Dateien aus #1332 werden nicht umgebaut. Kein Production-Deploy; `vercel.json` bleibt erhalten.

## Risiken und Prüfplan

Darstellungsrisiken: CSS-Spezifität und Importreihenfolge, verdeckte Panels, abgeschnittene Popovers, lange Status-/Geldangaben, 200 % Schrift, Formreihenfolge, erreichbare erste Bestandszeile über dem mobilen Dock und Bildnachweis ausserhalb des Etappenbuttons.

- Bestehende gezielte Tests zu Bestand, Navigation, Zeilen-Erreichbarkeit, Workspace-Zustand, Rückkehr, Unterkunftskontext, Buchungsmarkierung und Geld.
- Echte lokale Gast-Workspace-Komponente mit synthetischen Reisen und ausschliesslich lokalen Antworten. Externe Requests werden blockiert; kein Anbieter-/Kontonachweis aus diesem Harness.
- Browserprüfung Chromium und WebKit: alle fünf Kategorien, 320/375/1280 px, Hell/Dunkel, 100/200 % Schrift, Bestand/Suche geschlossen und offen, konkrete Eintragsnavigation, Zustandserhalt, Tastatur, leere Reise und vorhandene Fehlerzustände.
- Kein Überlauf/Clipping wichtiger Inhalte, mindestens 44 px Touch-Ziele, mindestens 4,5:1 Textkontrast und sichtbarer Fokus. CSS zusätzlich aus dem tatsächlichen Next-Build prüfen.
- Typecheck, Lint, Hygiene, Operating-Mode-Guard und lokaler Production-Build; vollständige Pflicht-CI auf dem veröffentlichten PR-Head.
- Unabhängiger technischer Review des vollständigen Diffs am exakten Head. Arbeitsstandsreview ist kein TL-PASS.

## Preview und Work-Sichtabnahme

Nur die bestehende kostenlose Vercel-Git-Preview von `jetnity-app`. Der Writer ändert dort keine Konfiguration. Falls erforderlich, erhält der PO nach der Branchanlage einen paste-fertigen Auftrag für «Jetnity-Aufgabe übernehmen»: `NEXT_PUBLIC_SUPABASE_URL` und `NEXT_PUBLIC_SUPABASE_ANON_KEY` nur für Preview und nur für `feat/workspace-premium-redesign-c`, bestätigtes Dev-Projekt und anon-Rolle; Readback ohne Werte. Zugangsschutz und Production unverändert.

Work prüft Live gegen die geschützte Preview am exakten PR-Head: **20 Vergleichspaare / 40 tatsächliche Screenshots** = fünf Kategorien × Hell/Dunkel × Mobil/Desktop × Live/Preview. Gleiche Reise und gleiche Zustände pro Paar; Qualität mindestens wie #1264/#1278, keine Verschlechterung gegenüber Live. Zusätzlich 320 px, 200 % Schrift, Chromium/WebKit, Fokus/Touch, gespeicherte Einträge, Kategorien-/Suchwechsel, Rückkehrtag, leere und gefüllte Reise sowie Dev-Speicherung/Neuladen. Reale Geräte und Emulation werden getrennt ausgewiesen. Fehlende Preview-/Anbieterfähigkeit ist kein Produkt-PASS und wird nicht durch Aktivierung umgangen.

## Lieferung und Stopppunkt

Draft-PR mit Umsetzung, nachvollziehbaren lokalen Ergebnissen, CI-Verweis, unabhängiger Review-Evidence, Preview-/Work-Auftrag und offenen Gates. Kein Ready, kein Merge, kein Deploy. Erst grüne CI, TL-PASS, Work-PASS auf demselben Head **und separate PO-Merge-Freigabe** erlauben einen späteren Merge. Release 2 bleibt HOLD.
