# Reiseplan-Neugestaltung, Schritte 9 und 10

Stand 01.01.2027. Auftrag REISEPLAN-NEUGESTALTUNG-04 auf `8668cd487d0ffa90436a23630c219584db7f725b`. Lokal fertig, nicht gepusht, wartet auf die Exact-Head-Abnahme durch den Technical Lead. Entscheid: ADR-0289. Gestaltung: `DESIGN_SYSTEM.md` 6.36. Vorher: [Schritte 6 bis 8](REISEPLAN_NEUGESTALTUNG_03_2027-01-01.md).

## Schritt 9 · Entdecken

- Tokio und Kyoto haben je zehn Ideen mit Name, Thema und ein bis zwei eigenen Sätzen. Die sieben Thailand-Ideen werden wiederverwendet.
- Die Texte warten auf die Inhaltsfreigabe durch den Product Owner. Textpaket mit Quellen und Prüfdatum: [REISEIDEEN_QUELLEN.md](REISEIDEEN_QUELLEN.md).
- Zugeordnet wird über die gespeicherte Ortskennung. Geplantes fällt weg, auch bei anderer Schreibweise und ohne Tag.
- In der Übersicht öffnet «Eintragen» das bestehende Formular mit dem gewählten Tag. Im Plan trägt «Hinzufügen» die Idee direkt am gewählten Tag ein, über den Speicherweg aus Schritt 6b.
- Ziele ohne Ideen sagen das und führen zu «Organisieren».
- `lib/trips/organisieren/katalog.ts` und die Flughafen-Vorschläge sind bytegleich.

## Schritt 10 · Gesamtabnahme

| Bereich | Ergebnis |
|---|---|
| Sechs Testreisen (normal, langer Name, leere Tage, 21 Tage, ein Ziel, ohne Zeitraum) bei 320, 390, 900 und 1440 px, hell und dunkel | 96 Bilder ohne seitliches Scrollen, Skriptfehler oder fremde Abrufe |
| 200 % Schrift, drei Reisen, vier Breiten, hell und dunkel | 24 Prüfungen ohne seitliches Scrollen, abgeschnittenen Text oder zu kleine Trefferflächen |
| «Organisieren» mit fünf Reitern, Vorbereitung, Einreise | 56 Bildpaare gegen `main`; höchstens 4 Pixel Unterschied je Bild |
| CMP-Proben 1 bis 3 (Karte ohne, mit und nach widerrufener Zustimmung) | bestanden im ganzen Arbeitsbereich bei 1440 und 390 px |
| CMP-Probe 4 (Widerruf im zweiten Tab), Flugsuche, Kabinenwahl, Formularerhalt | bestanden in den bestehenden Browser-Tests |
| Kernsuite, 1088 Testdateien | 1086 bestanden, 2 rot wegen dieser Umgebung (siehe unten) |
| BG1 | 7 Offline-Prüfungen bestanden |

Neu ist ein Browser-Test für Ideen in der Kontoreise. Bestehende Tests sind unverändert, auch die Originaltests 5315 (`lib/ui/reise-stil.browser.test.ts`) und 5430 (`lib/ui/reise-ablauf.browser.test.ts`).

**Rot in dieser Umgebung**

- `lib/trips/trip-ownership-native-rls-1.test.ts` und `scripts/dev-reference-local-pg-prep-1/nativ.test.ts` scheitern am letzten Aufräumpunkt, weil beendete Datenbankprozesse im Container nicht abgeräumt werden. Auf `main` scheitert hier derselbe Punkt.

Die Datenbanktests liefen als eigener Benutzer, weil PostgreSQL nicht als root startet. Die zwei Airalo-Browser-Tests liefen auf ihrem CI-Weg mit Chromium; ihre 28 WebKit-Fälle sind NOT_RUN.

**Nicht mehr verwendeter Code:** keiner gefunden. `check:dead`, `check:exports` und ein Abgleich aller Stilklassen des Reiseplans ergaben nichts zum Entfernen.

## Verbleibende Abweichungen vom Prototyp

| Prototyp | Heute | Grund |
|---|---|---|
| Einträge ziehen, «Nach oben», «Nach unten» | Verschieben auf einen anderen Tag mit Vorschau | RP-06 gesperrt |
| Pins und Kilometer zwischen Einträgen, Ortsvorschläge beim Tippen | Karte zeigt Ziele, keine eigenen Orte | RP-07 gesperrt |
| Google-Karte in der Farbe des Tages | nur die Jetnity-Karte trägt die Tagesfarbe | Anbieterkarte hier nicht echt prüfbar |
| Fotos bei Einträgen und Ideen | Symbole; Ortsbild nur beim Ziel | kein belegtes Bild je Ort, Unsplash in Production aus |
| Ideen für jedes Ziel | Bangkok, Ko Chang, Phuket, Tokio, Kyoto | nur geprüfte Inhalte |
| Eigener Menüpunkt «Notiz bearbeiten» | Notiz unter «Bearbeiten» | ein Weg statt zwei |
| «Organisieren» als neues Fenster | bisherige Ansicht | im Prototyp nur Platzhalter |
| Alles auf einer Seite | Übersicht und Reiseplan sind zwei Ansichten im selben Rahmen | bestehende Adressen bleiben gültig |
| Titelfläche mit Verkehrsmittel («Flug», «Zug fehlt») und Rückreise | Titelfläche zeigt Start, Ziele und Nächte; offene Strecken und Rückreise stehen in Route und Tagesablauf | bewusst schlanker Kopf |
| Farbige Kartenpins für die ganze Reise | neutrale Pins; Tagesfarbe nur am Ziel des gewählten Tages | ein Ziel umfasst mehrere Tage (ADR-0285, E6) |
| «Entdecken» mit «Sehenswertes», «Essen» und Eintrittspreisen | Themen Kultur, Natur, Wasser; keine Preise | keine geprüften Preise, kein Thema Essen im Bestand |
| «Teilen» im Kopf | «Zusammenfassung teilen» unter «Reiseoptionen» | im Prototyp nicht angeschlossen |
| Aufgabe als «Erledigt» abhaken | offene Punkte verschwinden, sobald die Angabe gespeichert ist | abgeleitet aus der Reise, kein eigenes Feld |

## Unverändert

Datenbank, Anmeldung, Zugriffsrechte, Umgebungswerte, Einwilligung, Anbieter und Schutzpin. RP-06 und RP-07 bleiben deaktiviert, Stripe bleibt PREPARED_DISABLED, Unsplash bleibt in Production aus.

## Offen

- Inhaltsfreigabe der 20 Ideentexte.
- Nicht geprüft (NOT_RUN): WebKit und Safari, Android, TalkBack, ein echtes Telefon, der echte Cookie-Banner, die Google-Karte und echte Unsplash-Fotos.
- «Organisieren» mit sehr langem Ortsnamen und `/planen` scrollen bei 200 % Schrift auf schmalen Handys seitlich, wie zuvor auf `main`.
