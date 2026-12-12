# Änderungen an einer Reise ausprobieren

**Stand 12.12.2026.** #1343 ist gemergt. #1344 ergänzt die deutsche Dauer-0-Meldung, #1346 den Gastnachweis für eine zweite Übernahme nach Reload. CI, Work-Bedienumfang und verbleibende Prüfgrenzen sind im [Funktionsinventar](WORKSPACE_FUNKTIONSSTAND_2026-12-12.md) den jeweiligen Heads zugeordnet.

Unter «Reise ändern» öffnet «Änderung ausprobieren» das bestehende manuelle Formular. Ausprobieren, weiter bearbeiten, zurücksetzen und verwerfen arbeiten im Speicher der geöffneten Ansicht. Ein Wechsel der Bearbeitungsart verwirft die Variante. Die echte Übersicht und «Als Nächstes» behalten den gespeicherten Reisebestand.

## Welche Änderungen möglich sind

Abreise, Gesamtdauer, Dauer bestehender Etappen, Verteilung vorhandener Tage und Budgetziel verwenden dieselben Eingaben und Operationen wie die manuelle Bearbeitung. Das Formular unterstützt auch seine vorhandenen Grunddaten. Die Laufzeitprüfung erlaubt gemeinsame Änderungen nur gemäss dem bestehenden Operationsvertrag. Eine Verteilung mit gleichzeitiger Änderung der Gesamtdauer oder der Etappenstruktur wird abgewiesen. Geschützte Einträge können die Verteilung einschränken. Eine Verkürzung zeigt die entfallenden Tage und ihre betroffenen Leistungen vor der Übernahme an. Alle Planpunkte dieser Tage bleiben ohne Tageszuordnung erhalten.

Neue Orte mit Katalogabfrage, erfundene Alternativen und die sechs offenen Speicherverträge aus #1340 gehören nicht zum Simulator. Preise stammen aus dem Kostenbild. Ein Nullbetrag bleibt ein Preis, jede Währung hat ihre eigene Summe. Die Differenz erfasster Beträge setzt zwei vergleichbare Währungssummen voraus. Das Budgetziel hat eine eigene Differenz.

## Auswertung und Übernahme

Der Aufrufer liefert den bereits geladenen, autorisierten Reisebestand des Workspace und den manuellen Entwurf. Die Variante entsteht intern durch die geprüften Operationen. Die echte Revision gilt weiter. Eine Vorschaukennung liefert die Identitäten neu angelegter Tage. Trip Audit V2 prüft beide Seiten mit denselben Regeln zu Nächten, Besuchen, Flügen, Übergängen, Terminen, Kosten und gespeicherten Reisedokumenten. Für eine veränderte Route oder Reisedaten gibt es einen erneuten Prüfhinweis. Die Variante erhält keine amtliche Bewertung.

Die beiden Vergleichskarten zeigen den Prüfumfang des aktuellen Plans und der Variante. Aufklappbar sind alle sieben Auditbereiche mit ihrem Status und ihren fachlichen Details, die Gründe der Zeitprüfung und der extern nicht geprüfte Umfang. Das gilt auch für Bereiche ohne Einzelbefund. Ein unbekannter Preisstand oder eine offene Etappenzuordnung bleibt sichtbar. Teilweise bewertbare Angaben verhindern für sich allein keine Übernahme. Ein Auswertungsfehler oder ein erreichtes Berichtslimit bleibt eine Übernahmegrenze.

Befunde werden über Originalreferenzen und fachliche Belege zugeordnet. Bei Zeitpaaren liefern die ursprünglichen Einträge, Regel und Vergleichsbasis den Nachweis. Segmentpositionen gelten nur innerhalb eines einzelnen Bestands. Mehrdeutige Paare, abgeschnittene Ausgaben und unvergleichbare Belege bleiben offen. Allein das Verschwinden eines Eintrags oder einer Warnung belegt keine Verbesserung. Eine Beziehung zu einer geänderten Leistung wird in den bestehenden Detailgruppen gesondert angezeigt.

Die Node-Foundation behält ihre eigene Eingabeprüfung für gespeicherte Snapshots. Gemeinsam sind die Grenzen für kanonischen Prüfaufwand und die Zuordnung von Zeitpaaren zu Originaleinträgen. Der Browser erhält weder eine Eingabeschnittstelle für einen zweiten Graphen noch eine neue Speicherberechtigung. Eine übereinstimmende Reise-ID begründet keine Zugriffsberechtigung.

Erst «Änderungen übernehmen» ruft den bestehenden Gast- oder Kontospeicherweg auf. Die Anfrage enthält Operationseingaben, eine Basisrevision und Fingerprints von Ausgangs- und Zielbestand. Die Prüfung der Ausgangsfassung erfolgt nach autoritativem Lesen und vor dem Schreiben. Für einen bereits verbuchten Versuch gelten die vorhandene Mutationskennung und der Readback. Dadurch bleibt eine verlorene Antwort erneut prüfbar. Der bestehende Rückgängig-Weg entscheidet separat über die Umkehrbarkeit. Bei überschrittenem Berichtslimit ist die Variante nur eine Vorschau.

## Reproduzierbare Nachweise

- Fachliche und isolierte Speichertests laufen mit `node --import tsx --test lib/reiseaenderung/simulation/*.test.ts`.
- Die lokale Browsermatrix läuft mit `node --import tsx scripts/workspace-simulation/matrix.ts VERZEICHNIS`. Sie lädt ausschliesslich synthetische Gastdaten und lokale Assets. Chromium und WebKit prüfen 320, 390, 430 und 1280 CSS-Pixel bei beiden Themes und beiden Schriftgrössen. Vier Bildzustände bei 390 und 1280 Pixeln und beiden Themes ergeben 16 Bildbelege.
- Das Node-Eingangsmodul und seine Negativtests bleiben Teil der bestehenden Change-Impact-Regressionen. Vergleichbare Zeitpaare mit belegten absoluten Zeitpunkten und solche mit lokalen Uhrzeiten behalten den jeweiligen Vertrag der Zeitprüfung.

### Lokale Kalenderregression F1–F3

Der Test montiert das manuelle Formular für «Direkt bearbeiten» und «Änderung ausprobieren» im bestehenden Bearbeitungsdialog. Als Zeitraumkalender dient die Hotelsuche mit synthetischer Reise. Der Test führt keine Suche aus. Eine Content Security Policy sperrt Fremd- und Verbindungsanfragen.

`node --import tsx scripts/workspace-simulation/kalender.ts ZIELORDNER` misst im Browser die gerenderten Textfarben mit wirksamem Hintergrund, die ungerundeten Button-Rechtecke, sieben Spalten, überlappende Tage und horizontalen Überlauf. `--nur-html` erstellt dieselbe lokale Prüfseite für einen vorhandenen Browser.

Auf Ausgangshead `4bb59f374b67676183b3d79c3e25f8af72a9e066` schlugen 62 von 108 lokalen Fällen fehl. Nach der CSS-Korrektur bestanden 108/108 in Chrome 157.0.8103.52 auf macOS 27.0.1 (ARM). Geprüft wurden 320, 359, 360, 640, 641, 725, 726, 727 und 1280 CSS-px bei 950 px Höhe, Hell und Dunkel sowie 100 und 200 % Schrift. Die Beschriftung erreicht im Dunkelmodus 11,95:1, der Datumswert 16,45:1. Bei 1280 px wächst die Buttonhöhe von 57,9921875 auf 112 px. Für zwei Monate braucht das Dialoginnere 692 px. Bei 725 px erschien ein Monat, ab 726 px erschienen zwei. Alle sichtbaren Tagesbuttons erreichten mindestens 44 × 44 px. [Messwerte je Prüffall vor und nach der Korrektur](evidence/workspace-simulation/kalender-f1-f3.csv)

Die separate gehostete Sichtabnahme auf dem Ausgangshead ergab 5 PASS, 11 FAIL und 16 BLOCKED. Ihre 16 Pflichtbilder und 50 Zusatzbilder gehören ausschliesslich zu diesem Head. Playwright-WebKit war beim Prozessstart blockiert (Exit 134). Die gehostete Sichtabnahme der Korrektur sowie ein echter Safari-Lauf sind NOT_RUN und folgen dem unabhängigen TL-Entscheid.
