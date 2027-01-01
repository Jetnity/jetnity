# Reiseplan-Neugestaltung, Schritte 2 bis 5

Stand 31.12.2026. Auftrag REISEPLAN-NEUGESTALTUNG-02. Lokal fertig, nicht gepusht, wartet auf die Exact-Head-Abnahme durch den Technical Lead. Entscheide: ADR-0285 und ADR-0286. Gestaltung: `DESIGN_SYSTEM.md` 6.33 und 6.34.

Nachtrag 01.01.2027: Der Stand liegt im Draft-PR [#1444](https://github.com/Jetnity/jetnity/pull/1444), CI grün. Der Eintrag in `ROADMAP.md` ist nachgeführt. Fortsetzung: [Schritte 6 bis 8](REISEPLAN_NEUGESTALTUNG_03_2027-01-01.md).

## Umgesetzt

| Schritt | Ergebnis |
|---|---|
| 2 Tagesfarben | Acht Farben für Hell und Dunkel, ab Tag 9 von vorn. Datum oder Tagesnummer steht immer daneben. |
| 3 Desktop | Ab 50 rem Inhaltsbreite Plan links, Karte rechts über die verfügbare Höhe. Sonst eine Spalte. Ohne Position keine Kartenfläche. |
| 4 Handy | Eine Tagesleiste oben, unten Plan, Karte, Organisieren. Kompakter Kopf. Scrollposition und Entwurf bleiben beim Kartenwechsel. |
| 5 Abschnitte | Noch zu erledigen, Reservierungen, Entdecken, Budget, Notizen, Reiseplan, Einreise und Vorbereitung. Alle auf- und zuklappbar. |

## Alle bisherigen Wege

| Funktion | Weg am Computer | Weg auf dem Handy |
|---|---|---|
| Übersicht, `?ansicht=uebersicht` | Seitenleiste | Tagesleiste «Übersicht» |
| Reiseplan, `?ansicht=plan` | Seitenleiste | unten «Plan», Tagesleiste «Route» |
| Tag, `&tag=` | Tage in der Seitenleiste | Tagesleiste |
| Eintrag und Verbindung, `&punkt=`, `&kante=` | im Plan | im Plan |
| Organisieren mit fünf Tabs | Seitenleiste | unten «Organisieren» |
| Vorbereitung, `?ansicht=vorbereitung` | Seitenleiste | «…» in der Titelkarte, Menü |
| Einreise & Visum, `?ansicht=einreise` | Seitenleiste | «…» in der Titelkarte, Menü |
| Budget und Notizen | Seitenleiste springt zum Abschnitt | Abschnitt in der Übersicht, Menü |
| Reise ändern, Reiseoptionen | Titelkarte | Titelkarte |

## Unverändert

- `components/trips/TripWorkspacePlan.tsx`; `components/trips/reiseplan/PlanEintrag.tsx` genau wie in `main` nach #1436
- Inhalt von «Organisieren», Vorbereitung und Einreise sowie die Flugsuche
- Datenbank, Anmeldung, Zugriffsrechte, Umgebungswerte, Einwilligung, Anbieter und Schutzpin
- RP-06 und RP-07 bleiben gesperrt. Keine Routenberechnung.

## Befund aus der CI von #1444

[#1444](https://github.com/Jetnity/jetnity/pull/1444) (Schritte 0 und 1) ist in der [CI #5575](https://github.com/Jetnity/jetnity/actions/runs/53015472574) an einem Test gescheitert: Test 5315, «200 % Schrift und langer Reisename», bei 320 px und Dunkelmodus am Knopf «Reiseoptionen». Kein weiterer Test ist dort gescheitert.

**Ursache.** Die Lücke zwischen Text und Pfeil wuchs mit der Schrift und der Text durfte nicht umbrechen. Bei 320 px blieben neben Pfeil, Lücke und Innenabstand rund 184 px für den Text. Mit der lokalen Schrift ist er 193 px breit und nahm sich den Rest vom Innenabstand. Mit DejaVu Sans, einer breiteren Ersatzschrift, sind es 226 px: 10 px Überlauf. Mit dieser Schrift lässt sich der Fehler auf `788b0cb9` lokal auslösen; der Name der Schrift auf dem CI-Rechner steht nicht im Protokoll.

**Korrektur.**

- Die Lücke hängt schmal an der Bildschirmbreite. «Reiseoptionen» passt damit in eine Zeile. Reicht es mit einer breiteren Schrift nicht, trennt der Text als «Reise-optionen».
- Das geöffnete Menü hatte denselben Fehler: «Vorbereitung» und «Zusammenfassung teilen» liefen bei 200 % aus dem Feld, und es verdeckte den Knopf zum Teil. Beides ist behoben.
- Die Route in der Titelfläche bricht bei grosser Schrift um. Schritt 4 hatte dort eine Reihe zum Wischen eingeführt und den Test dafür gelockert. Der Originaltest gilt jetzt wieder wortgleich.

**Absicherung.** Neuer Test bei 320 und 390 px, 200 % Schrift, Übersicht und Reiseplan, mit normaler und breiterer Laufweite: nichts abgeschnitten, Menü per Tastatur öffnen, jeder Eintrag im Fokus sichtbar, Rückfrage beim Löschen, Escape und Fokus zurück auf dem Knopf.

## Tagesansicht und Übersicht bei 200 % Schrift

Beim Nachprüfen fiel auf: Titel und Notizen der Einträge liefen bei 320 und 390 px Buchstabe für Buchstabe nach unten, und bei 320 px war «Verschieben» abgeschnitten. Das war schon auf `788b0cb9` so. Uhrzeit, Symbol und «…» stehen dort jetzt über dem Text. In der Übersicht brachen Wörter in Schrittkarten und Überschriften ohne Trennstrich; dort nutzt der Text jetzt die ganze Karte. Nur CSS, `PlanEintrag.tsx` bleibt wie in `main`. Zwei neue Tests sichern beides ab.

## Abgleich mit main

`main` `bd1c073a` (mit [#1434](https://github.com/Jetnity/jetnity/pull/1434) und [#1436](https://github.com/Jetnity/jetnity/pull/1436)) ist lokal übernommen, ohne Konflikt. Jede Datei, die `main` seit der Basis geändert hat, ist unverändert enthalten. Die Verschiebe-Vorschau zeigt im neuen Plan «Bisher» und «Neu» und speichert erst nach Bestätigung. RP-06-Reihenfolge und RP-07 bleiben aus.

## Offen

- «Organisieren» scrollt bei 320 und 390 px mit 200 % Schrift und einem sehr langen Ortsnamen seitlich. Das war vorher schon so; die Ansicht war gesperrt.
- `/planen` ist bei 320 px und 200 % Schrift 65 px zu breit. Auch das war vorher so.
- `scripts/premium-redesign-a/fixtures.ts` bricht an der Sperre für eigene Preise ab, und der Foto-Prüfstand in `scripts/unsplash-ortsbilder` zeigt lokal keine Fotos. Die an `ADR-0285` angepassten Foto-Prüfungen sind deshalb nur ohne Fotos gelaufen.
- Nicht geprüft (NOT_RUN): WebKit und Safari, Android, TalkBack, ein echtes Telefon, der echte Cookie-Banner und die Google-Karte.
