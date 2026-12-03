# Workspace Premium Redesign C — Organisieren

## Freigabe und Basis

PO-Bau-Go vom 3. Dezember 2026, [versionierter Auftrag](WORKSPACE_PREMIUM_REDESIGN_C_TASK_2026-12-03.md). Branch `feat/workspace-premium-redesign-c`, Basis `f7f3aadb5efdcc7ad6105642deeea9df209c0823` (Merge von PR B [#1333](https://github.com/Jetnity/jetnity/pull/1333)). Main-CI [#5076 / 47088007126](https://github.com/Jetnity/jetnity/actions/runs/47088007126) vor Produktumsetzung und erstem Remote-Push live mit **12/12 erfolgreichen Jobs** bestätigt.

Ein Draft-PR, Korrekturen im selben PR. Root `/root` ist alleiniger Repository-Writer; unabhängige Unteragenten prüfen nur lesend. Kein Cursor. Keine Kosten, keine Überwachung. Kein Ready oder Merge ohne separate PO-Freigabe nach CI-, TL- und Work-PASS am selben Head. **Release 2 bleibt HOLD; kein Production-Deploy.**

Dieser versionierte Text beschreibt den Stand vor Veröffentlichung. Den tatsächlichen veröffentlichten SHA, PR, CI-Lauf und den späteren Review-/Work-Status in der PR-Beschreibung zurücklesen; ein lokaler Testlauf ist kein Hosted- oder Work-PASS.

## Ergebnis und Entscheidung

Die fünf bestehenden Kategorien erhalten eine gemeinsame, deutlich gewählte Kategorieauswahl und ruhigere Bestands-/Suchflächen. Gespeicherte Leistungen stehen weiterhin zuerst. Titel und Datum haben eine eigene Hauptspalte; Status, Betrag und Preisstand bleiben vollständig sichtbar und dürfen bei grosser Schrift umbrechen. Der Bestand wird dafür etwas höher. Das ist die bewusste Abwägung zugunsten lesbarer Angaben.

Die ausdrücklich geöffnete Suche hat eine zusammenhängende Fläche. Der bestehende Hinweis zu externen Angeboten bleibt vollständig; zusätzliche Kartenrahmen im Formular entfallen. Unterkunftsetappen umbrechen statt in einem schmalen horizontalen Streifen zu verschwinden. Formulare reagieren auf die verfügbare Containerbreite und Schriftgrösse.

Die Unterkunftsaktion steht im Organisieren-Workspace nach sämtlichen Feldern, Filtern und Fehlermeldungen — auch in der DOM- und Tab-Reihenfolge. Die neue Darstellungsoption `suchaktionAmEnde` ist standardmässig `false`; bestehende Standalone-Verwendungen behalten die bisherige Buttonposition. Genau ein Submit-Button, derselbe Submit-Handler, dieselben Disabled-Bedingungen und Ergebnis-Keys.

Etappenkarten verwenden dieselben `Reisefoto`-/Fallback-Daten. Ort und Datum stehen auf einer eigenen, mitwachsenden Fläche unter dem Bild. Der separate Bildnachweis bleibt ausserhalb des Etappenbuttons. Keine neue Bildquelle, keine Unsplash-Aktivierung und kein echter Unsplash-End-to-End-Test.

Alle neuen Regeln sind auf `.workspace-shell .workspace-content [data-workspace-organisieren='premium-c']` begrenzt und verwenden die vorhandenen `--wn-*`-Tokens. Der Import folgt im Reise-Layout auf die vorhandenen Organisieren-Stile. Die gemeinsame Kopfzeile, A/B-Ansichten, Vorbereitung und die Dateien aus #1332 werden nicht umgebaut.

## Nachgewiesene Vertragsgrenzen

- Organisieren-State, Effects, Callbacks, Kategoriensteuerung und konkrete Item-Navigation bleiben unverändert. Ein Kategorienwechsel startet keine Suche.
- Besuchte Suchflächen bleiben montiert; inaktive Bereiche behalten `hidden` und `inert`. Bestehende Entwürfe, Etappen-/Ergebnis-Keys und die bewusste `ManualOffer`-Rücksetzung bleiben erhalten.
- Der Hotel-Submit-Handler ist bytegleich zur Basis. Kein neuer Request, keine neue Suche und keine neue Validierungslogik.
- Bestands-, Buchungs-, Geld- und Rückkehrmodule sind unverändert. CHF/Rappen, andere Währungen, Nullbetrag, fehlender Preis, Preisstand und nutzerseitige Buchungsmarkierung behalten ihre Bedeutung.
- Keine Auth-, API-, Datenbank-, Provider-, Abhängigkeits- oder Deployment-Konfigurationsänderung. Keine Migration. Keine Kontoreise angelegt oder bearbeitet.

## Lokale Prüfungen und Grenzen

Node 22.23.5, Telemetrie deaktiviert. Die Browserprüfung nutzt echte Gast-Workspace-Komponenten, eine synthetische Reise, lokal geladene Geist-Schrift und ausschliesslich lokale API-Antworten. Fremde Requests und Browserfehler werden erfasst und zum Fehler gemacht. Kein Anbieter-, Live-, Konto- oder Speichernachweis wird daraus abgeleitet.

| Prüfung | Stand vor Veröffentlichung |
|---|---|
| Main-Gate | PASS, 12/12 Jobs auf der exakten Basis |
| 79 gezielte Funktions-/Domainregressionen | PASS: Bestand, Item-Navigation, Rückkehr, Hotelkontext/Belegung, Buchungsanzeige/-schutz, Geld und Themes |
| Typecheck und Lint | PASS; Lint ohne Fehler, 218 vorhandene Warnungen |
| Setup und Hygiene | PASS: Setup, Dead Code, Exporte, Abhängigkeiten, API-Schutz, Schema-Bezug |
| Lokaler Next-Production-Build | PASS, erneut nach den letzten Reflow-/Select-Korrekturen |
| C-Browsermatrix | PASS, vollständige Suite mit tatsächlichem Next-Build-CSS: 10/10 Tests in Chromium/WebKit, keine Skips; nach der letzten Select-Innenrandkorrektur erneuter Build und gezielter Build-CSS-Nachtest 4/4 PASS |
| Bestehende Routing-Browserregression | PASS, 3/3 Tests mit C; 50 Kategorie-/Breiten-/Theme-Kombinationen und freie erste Bestandszeile |
| Operating-Mode-Guard | PASS auf dem vollständigen C-Diff gegen die Main-Basis; Modus NORMAL |
| Unabhängiger Review | Vollständiger Arbeitsstandsreview ohne offenen Codebefund; Nachweise zu offenen Filtern/Fokus ergänzt und geprüft. Endgültige Bindung an den veröffentlichten SHA offen |
| PR-CI, echte Preview und Work-Sichtabnahme | Offen; später in der PR-Beschreibung am exakten Head nachtragen |

Die neue C-Suite prüft fünf Kategorien bei 320/375/1280 px, Hell/Dunkel und 100/200 % Schrift mit geschlossener/geöffneter Suche, konkrete Touch-Navigation und History-Rückkehr, erhaltene Suchwerte, vollständigen Bestand, genau eine Hotelaktion, offene Filter und Fehlerfokus, leeren Bestand sowie den klar bezeichneten nicht verfügbaren Omio-Katalog. Reflow umfasst Seitenbreite, Text innerhalb der Bedienelemente und horizontales Clipping; mindestens 44 px Touch-Ziele, 16 px Feldschrift, 4,5:1 Text und 3:1 Bedienkanten/Fokus. Vertikale Lesbarkeit und Gesamtwirkung werden zusätzlich visuell geprüft.

Die unabhängigen Review-Nachträge zu offenen Filtern bei 200 % und sichtbarem Fokus wurden in dieser Suite ergänzt. Der gezielte Filter-/Fehlerfokuslauf und der reine Hotel-Tastaturlauf bestehen jeweils in Chromium und WebKit. Ein echter WebKit-Überlauf des nativen Select-Inhalts wurde mit C-lokalem `white-space: normal` beseitigt; Filter stehen bei schmaler Breite untereinander. Kein `overflow: hidden` als Korrektur, keine Schriftverkleinerung und keine veränderte native Auswahlfunktion.

Im Executor ist der IPC-Socket des `tsx`-CLI gesperrt. Deshalb lief dasselbe Setup-Programm erfolgreich mit `node --import tsx check-jetnity-setup.ts --ci`; der Build wird danach direkt mit dem unveränderten Next-CLI ausgeführt. Keine Änderung an den Projektskripten oder CI-Gates. WebKit benötigt lokal entpackte Bibliotheken ausserhalb des Repositories; beide Browser starten erfolgreich. Keine Systempaketinstallation und keine Änderung am Projekt-Lockfile.

Unabhängige Prüfungen: `/root/pr_c_regression_baseline` für Verträge und vollständigen Diff, `/root/pr_c_design_baseline` für Baseline und visuelle Kandidatenprüfung, `/root/pr_b_browser_runtime` für isolierte Browserlaufzeit und die WebKit-Gegenprobe. Diese tatsächlichen Sessions ersetzen keine separate Work-Abnahme.

Die unabhängige Sichtprüfung umfasst 40 normale synthetische Zustände gegen die f7-Baseline sowie gezielte schmale Problemfälle. Sie bestätigt die lesbareren Bestandszeilen, klarere Suchhierarchie und mitwachsende Etappentexte ohne zusätzliche Verschlechterung in den normalen Ansichten; 0 px Seitenüberlauf, keine Browserfehler und keine externen Requests. Schmale Datumsfelder, Hotelabschluss und Select-Innenränder wurden anschliessend gezielt nachgeprüft. Lange native Auswahltexte werden weiterhin zusätzlich durch die vorhandene vollständige Filter-Zusammenfassung dargestellt; ein allgemeiner Textumbruch in Chromium-Selects wird nicht behauptet.

**Bekannter lokaler WebKit-Befund:** Im installierten Playwright-WebKit 26.0 bleibt nach Pointer-Schliessen einer strukturierten `summary` der anschliessende Tab-Schritt auf der Summary. Die unabhängige Gegenprobe reproduziert dies ohne React oder Projekt-CSS in einem nativen Formular sowohl mit Submit vor als auch nach den Filtern. Summary-Markup und vorhandene Filter-CSS sind gegenüber der Basis unverändert. Eine neue C-Regression ist dadurch nicht belegt. Der ausdrücklich reine Tastaturtest öffnet/schliesst mit Enter und prüft danach unverändert Tab/Shift+Tab und die echte Reihenfolge. Der gemischte Pointer→Tab-Fall ist damit nicht als bestanden ausgewiesen; Work soll ihn auf Live/Preview vergleichen und einen tatsächlichen Safari-Gerätebefund getrennt dokumentieren.

## Preview-Vorbereitung über Work

Der Branch besteht auf GitHub. Der Writer hat in Vercel ausschliesslich Metadaten gelesen und keine Konfiguration verändert. Bei der ersten branchgefilterten Prüfung waren keine C-spezifischen Variablen vorhanden; der PO erhielt diesen Auftrag für «Jetnity-Aufgabe übernehmen»:

```text
PR C – Preview vorbereiten

Im bestehenden kostenlosen Vercel-Projekt jetnity-app die beiden bereits
für PR B geprüften Dev-Variablen setzen:
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY

Für beide ausschliesslich Environment Preview und Git-Branch
feat/workspace-premium-redesign-c. Dasselbe bestätigte Dev-Projekt
yfvbxvijcorffwxbxahl verwenden, Schlüsselrolle anon.

Readback ohne Werte: Namen, Preview-Scope, exakten Branch,
Dev-Projektzuordnung und anon-Rolle bestätigen. Zugangsschutz unverändert.
Nur die bestehende kostenlose Git-Preview. Keine weiteren Variablen,
keine Anbieter-/Unsplash-Aktivierung, keine Production-Änderung,
keine Kontoreise, keine Kosten, keine Überwachung. Release 2 HOLD.
```

Nach der Codeveröffentlichung muss die Preview READY auf genau dem PR-Head sein. Eine Preview der reinen Branchbasis reicht für die Sichtabnahme nicht. Ein notwendiger Neubau nach der Variablenvorbereitung bleibt ein Work-Schritt im bestehenden kostenlosen Projekt.

## Work-Sichtabnahme nach grüner CI

Vor Beginn PR-SHA, unveränderten Head, erfolgreiche Pflicht-CI, TL-PASS, READY-Deployment und dessen Git-SHA zurücklesen. Live-Alias und Deployment für den Vergleich festhalten. Fehlende Dev-Konfiguration zuerst mit dem Auftrag oben klären; keine Secrets in den Bericht schreiben.

**20 Vergleichspaare / 40 tatsächliche Screenshots:** Flüge, Unterkunft, Aktivitäten, Mietwagen, Verbindungen × Hell/Dunkel × 375 px/1280 px × Live/Preview. Gleiche synthetische Reise, Daten und UI-Zustände pro Paar. Bestand und geöffnete Suchfläche müssen beurteilbar sein; bei Bedarf ergänzende Ausschnitte. Qualität auf dem Niveau von #1264/#1278, keine Verschlechterung gegenüber Live. Lokale Baseline-Aufnahmen ersetzen diesen echten Vergleich nicht.

Zusätzlich: 320 px und 200 % Schrift, Chromium/WebKit, Tastatur/Fokus/Touch, offene Hotelfilter samt Fehlerfokus, lange Titel und Beträge, leere/gefüllte Reise, konkrete gespeicherte Einträge, Kategorienwechsel mit erhaltenen Suchwerten, Rückkehr zum richtigen Reisetag sowie die bestehende Dev-Speicherung mit Neuladen und Cleanup. Vorhandene Dev-Reisen unverändert lassen. Tatsächliches Gerät und Browseremulation getrennt ausweisen.

Keine echte Anbietersuche, keine Anbieteraktivierung, kein Unsplash-End-to-End-Test, keine Kontoreise oder Production-Schreibaktion. Bestehender neutraler Bildfallback genügt für C; der separat vertagte echte Unsplash-Test gehört später in Release 2 nach eigener Freigabe.

Ergebnis am exakten SHA mit PASS/BLOCKED/FAIL und Belegen. Festgestellte C-Korrekturen bleiben im selben Draft-PR; betroffene Prüfungen am neuen Head wiederholen. **Kein Merge ohne PO-Freigabe.**

## Jetnity Release & Production 2

PR B #1333 ist mit `f7f3aadb5efdcc7ad6105642deeea9df209c0823` in Main enthalten. C ist ein separater Draft auf dieser Basis und nicht für Production freigegeben. Kein Merge-SHA für C behaupten, solange kein Merge erfolgt ist. Production-Alias, Zugangsschutz und `vercel.json` werden durch C nicht verändert. Echte Unsplash-E2E-Abnahme bleibt separat NOT_RUN. **Release 2 bleibt HOLD.**
