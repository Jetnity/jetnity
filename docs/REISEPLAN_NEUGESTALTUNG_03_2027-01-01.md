# Reiseplan-Neugestaltung, Schritte 6 bis 8

Stand 01.01.2027. Auftrag REISEPLAN-NEUGESTALTUNG-03. Lokal fertig, nicht gepusht, wartet auf die Exact-Head-Abnahme durch den Technical Lead. Entscheid: ADR-0288. Gestaltung: `DESIGN_SYSTEM.md` 6.35. Vorher: [Schritte 2 bis 5](REISEPLAN_NEUGESTALTUNG_02_2026-12-31.md).

## Umgesetzt

| Schritt | Ergebnis |
|---|---|
| 6a Ablauf | Alle Tage untereinander, nach Ziel gruppiert, mit fehlender Unterkunft und «Weiter nach …». Leiste, Karte und Meldungen springen zum Tag. Ab 11 Tagen ist zuerst die erste Woche offen. |
| 6b «Ort hinzufügen» | An jedem Tag, auch am leeren. Eigener Ort oder Idee, danach Bestätigung mit «Bearbeiten». |
| 7 Ruhige Einträge | Symbol, Name, Uhrzeit, «…». Alles Weitere im geöffneten Eintrag. |
| 8 Karte | Umschalter «Ganze Reise» und Tag. Ein Tipp auf ein Ziel der Karte springt im Plan dorthin. Ein Ziel in der Route öffnet weiter den Überblick zum Aufenthalt. |

## Speichern

- Parallele Klicks auf Eingabe und Ideen ergeben einen Speichervorgang.
- Bei Absage oder Verbindungsabbruch bleibt der Text stehen. Der neue Versuch trägt dieselbe Kennung: War der erste doch angekommen, entsteht kein zweiter Eintrag.
- Schliessen, Tageswechsel und Kartenwechsel behalten den angefangenen Text, ein Neuladen nicht.

## Geänderte Klickwege

- Am gewählten Tag steht «Ort hinzufügen». Das volle Formular («Eintrag hinzufügen») liegt dort unter «Etwas anderes eintragen» und in der Route weiter direkt am Knopf.
- Die Notiz eines Eintrags steht im geöffneten Eintrag, nicht mehr in der Zeile.
- Vier bestehende Browser-Tests folgen diesen Wegen. Geprüft wird dasselbe wie vorher.

## Unverändert

- Inhalt von «Organisieren», Vorbereitung und Einreise, Flugsuche und Einwilligung
- Detailseiten für Aufenthalt, Verbindung und Eintrag, Formulare, Verschiebe-Vorschau und Rückfrage beim Löschen
- Anbieterkarte und ihre Dateien (`components/trips/reisekarte/`, `components/trips/Reisekarte.tsx`, `lib/maps/`, `public/maps/`)
- Datenbank, Anmeldung, Zugriffsrechte, Umgebungswerte, Anbieter und Schutzpin
- RP-06 und RP-07 bleiben deaktiviert

## Bewusst anders als im Prototyp

- «Nach oben» und «Nach unten» fehlen im Menü: RP-06.
- Ein eigener Ort hat keinen Pin und keine Entfernung, und beim Tippen gibt es keine Ortsvorschläge: RP-07.
- Das Menü hat keinen eigenen Punkt «Notiz»; sie steht unter «Bearbeiten».
- Ideen gibt es nur für Bangkok, Ko Chang und Phuket. Für andere Ziele steht nur die Eingabe.

## Offen

- Der Karten- und Widerruf-Fix von Codex A war auf GitHub nicht zu finden. Kartennah geändert sind hier `Etappenkarte.tsx`, `ReiseRahmen.tsx` und die Kartenfläche in `TripWorkspace.tsx`; das ist beim Zusammenführen zu prüfen.
- Die Google-Karte trägt die Tagesfarbe nicht. Sie ist hier nicht echt prüfbar.
- «Organisieren» mit sehr langem Ortsnamen und `/planen` scrollen bei 200 % Schrift auf schmalen Handys seitlich, wie zuvor.
- Nicht geprüft (NOT_RUN): WebKit und Safari, Android, TalkBack, ein echtes Telefon, der echte Cookie-Banner und die Google-Karte.
