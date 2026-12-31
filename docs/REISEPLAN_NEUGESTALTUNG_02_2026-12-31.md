# Reiseplan-Neugestaltung, Schritte 2 bis 5

Stand 31.12.2026. Auftrag REISEPLAN-NEUGESTALTUNG-02. Lokal fertig, nicht gepusht, wartet auf die Exact-Head-Abnahme durch den Technical Lead. Entscheide: ADR-0285 und ADR-0286. Gestaltung: `DESIGN_SYSTEM.md` 6.33 und 6.34.

Der Eintrag in `ROADMAP.md` fehlt bewusst: [#1440](https://github.com/Jetnity/jetnity/pull/1440) und [#1437](https://github.com/Jetnity/jetnity/pull/1437) ändern dieselbe Datei. Er folgt nach deren Übernahme.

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

- `components/trips/TripWorkspacePlan.tsx` und `components/trips/reiseplan/PlanEintrag.tsx`
- Inhalt von «Organisieren», Vorbereitung und Einreise sowie die Flugsuche
- Datenbank, Anmeldung, Zugriffsrechte, Umgebungswerte, Einwilligung, Anbieter und Schutzpin
- RP-06 und RP-07 bleiben gesperrt. Keine Routenberechnung.

## Befund aus der CI von #1444

[#1444](https://github.com/Jetnity/jetnity/pull/1444) (Schritte 0 und 1) ist in der CI an einem Test gescheitert: Bei 320 px und 200 % Schrift war «Reiseoptionen» abgeschnitten. Der Text wird dort etwas breiter gezeichnet als lokal. Der Knopf bricht jetzt um, und der Test prüft zusätzlich mit grösserer Laufweite. Kein weiterer Test ist dort gescheitert.

## Offen

- «Organisieren» scrollt bei 320 und 390 px mit 200 % Schrift und einem sehr langen Ortsnamen seitlich. Das war vorher schon so; die Ansicht war gesperrt.
- `/planen` ist bei 320 px und 200 % Schrift 65 px zu breit. Auch das war vorher so.
- `scripts/premium-redesign-a/fixtures.ts` bricht an der Sperre für eigene Preise ab, und der Foto-Prüfstand in `scripts/unsplash-ortsbilder` zeigt lokal keine Fotos. Die an `ADR-0285` angepassten Foto-Prüfungen sind deshalb nur ohne Fotos gelaufen.
- Nicht geprüft (NOT_RUN): WebKit und Safari, Android, TalkBack, ein echtes Telefon, der echte Cookie-Banner und die Google-Karte.
