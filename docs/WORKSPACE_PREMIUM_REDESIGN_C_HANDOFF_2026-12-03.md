# Workspace Premium Redesign C — Organisieren

## Freigabe und Basis

PO-Bau-Go vom 3. Dezember 2026, [versionierter Auftrag](WORKSPACE_PREMIUM_REDESIGN_C_TASK_2026-12-03.md). Branch `feat/workspace-premium-redesign-c`, Basis `f7f3aadb5efdcc7ad6105642deeea9df209c0823` (Merge von PR B [#1333](https://github.com/Jetnity/jetnity/pull/1333)). Main-CI [#5076 / 47088007126](https://github.com/Jetnity/jetnity/actions/runs/47088007126) vor Produktumsetzung und erstem Remote-Push live mit **12/12 erfolgreichen Jobs** bestätigt.

Ein Draft-PR, Korrekturen im selben PR. Root `/root` ist alleiniger Repository-Writer; unabhängige Unteragenten prüfen nur lesend. Kein Cursor. Keine Kosten, keine Überwachung. Kein Ready oder Merge ohne separate PO-Freigabe nach CI-, TL- und Work-PASS am selben Head. **Release 2 bleibt HOLD; kein Production-Deploy.**

Dieser versionierte Text dokumentiert auch die Korrekturrunde nach Work-FAIL. Den tatsächlichen veröffentlichten Korrektur-SHA, CI-Lauf und den späteren TL-/Work-Status in [Draft #1336](https://github.com/Jetnity/jetnity/pull/1336) zurücklesen; ein lokaler Testlauf ist kein Hosted- oder Work-PASS.

## Work-FAIL und Korrekturauftrag

Work prüfte `528b740be6e953f1c9c4476b815deafd97ce1183` am 3. Dezember 2026 von 14:02:52 bis 14:27:40 CET. CI [#5078](https://github.com/Jetnity/jetnity/actions/runs/47098608041) hatte 12/12 erfolgreiche Jobs. Die geprüfte Preview `dpl_AtjRRpBT7oSJvJPe6h17X1P6tjzN` war READY auf demselben SHA. Live: `dpl_45BwGcahorD8a7kWnjUk7A6gMbNn`, SHA `f62baeb2189c516c0a87686ec9d5f4f702270478`. Diese Angaben stammen aus dem vom PO übermittelten Work-Bericht und sind keine neue Live-Bestätigung für einen späteren Head.

Der vollständige Berichtstext mit Paarindex wurde im Chat übermittelt. Die Mac-lokalen HTML-/Bilddateien wurden nicht übertragen. Work protokollierte 20 Paare / 40 Hauptbilder, zusätzliche Breiten-/Browserprüfungen und die Prüfgrenzen ausdrücklich. **Gesamt Work-FAIL; serverseitige Dev-Speicherung separat BLOCKED.** Frühere lokale PASS-Ergebnisse ersetzen dieses Ergebnis nicht.

| Befund | Korrektur und verbleibender Nachweis |
|---|---|
| F1: Pointer-Schliessen der Filter-Summary hält WebKit-Tab fest | Rein visuelle Summary-Kinder erhalten C-lokal `pointer-events: none`. Der native Summary verarbeitet den Pointer selbst; keine Fokus-JavaScript- oder Tabindex-Änderung. Echte Maus-/Touch-Proben, danach Tab zu Suchen und nochmals Tab zu «Alle Reiseziele ansehen». Mac-Work-Nachtest bleibt erforderlich. |
| F2: Reiseziel-Select, WebKit 320 px / 200 %, +94 px bei Work | Das bisher für Filter verwendete `white-space: normal` gilt auch für das native Reiseziel-Select. Lokale Gegenprobe mit verdoppelten berechneten Schriftgrössen und numerischen Zeilenhöhen: gleiche Fehlerklasse mit +108 px bei anderer synthetischer Reise/Referenzschrift, danach 0 px; Schrift bleibt 32 px, Optionen und Werte bleiben erhalten. Kein Verstecken des Überlaufs. |
| F3: macOS-WebKit überspringt Buttons auch beim reinen Tab-Weg | Unter Linux nicht reproduziert; native Input-/Select-/Button-/Link-Kontrolle besteht dort. Mac-/Browserpräferenz ist nur eine Hypothese. Work muss in derselben Mac-Sitzung eine native Kontrollseite und Live/Preview prüfen. Kein PASS aus der F1-Korrektur ableiten, keine positive Tabindex-Reihenfolge oder erzwungene Refokussierung. |
| F4: «Erneut laden» im Verbindungs-Fallback nur 24 px | C-lokal mindestens 44 × 44 px auch bei `pointer: fine`; vorhandene Wiederholungsaktion bleibt erhalten. Lokaler Vorher-/Nachher-Beleg 93 × 24 → 93 × 44 px. |
| F5: «Nur Direktflüge» am Desktop nur 19,5 px | Effektives, tatsächlich klickbares Checkbox-Label mindestens 44 × 44 px. Lokaler Vorher-/Nachher-Beleg 116 × 19,5 → 116 × 44 px; mobile 44 px bleiben erhalten. |
| B1: früher keine neue Kontoreise erlaubt | Der neue PO-Auftrag erlaubt ein neues eigenes synthetisches Dev-Testkonto. Unten ist ein enger UI-Schreib-/Server-Readback-/Cleanup-Weg festgelegt; noch kein tatsächlicher Dev-PASS. |

Die bisherige Browsermatrix verwendete auch am Desktop `hasTouch: true` und prüfte nur Button-/Summary-Ziele. Der Korrekturtest ergänzt präzise Mauszeiger, native Felder, Links und die effektiven Checkbox-Labels. Die Work-Methode der Schriftverdopplung wird zusätzlich zur bisherigen rem-Matrix geprüft. Der Pointer-Test verändert den Fokus zwischen Schliessen und den beiden Tab-Schritten nicht.

**Grenze der Schrift-Testvorbereitung:** Die direkte globale Verdopplung nach dem Mount löst im lokalen WebKit bei 375 px einen bestehenden `ResizeObserver`-Zyklus im Workspace-Kopf aus. Sechs Timingvarianten ändern daran nichts. Dieser Rohbefund bleibt sichtbar und wird nicht weggefiltert oder als PASS bezeichnet. Der Regressionstest misst deshalb zuerst alle tatsächlichen Schriftgrössen/numerischen Zeilenhöhen bei 100 %, lädt dieselbe Seite mit genau deren doppelten Werten bereits vor React-Mount neu und öffnet denselben Zustand erneut. Jede vorbereitete Schrift/Zeilenhöhe wird zurückgeprüft; Browserfehler- und Requestlisten bleiben über Messphase und Reload vollständig erhalten. Die unabhängige Gegenprobe bei 320/375/1280 px belegt identische Schriftwerte und relevante Endgeometrien vor/nach dem ungültigen Submit, ohne Browserfehler im vorbereiteten Zustand. Das belegt den 200-%-Layoutzustand, nicht eine fehlerfreie globale Mutationssequenz. Kalender und erst später erzeugter Fehlertext werden weiterhin gezielt im geöffneten Zustand verdoppelt. Work protokolliert seine echte Mac-Vorgehensweise separat.

Die feinere Reload-Gegenprobe bestätigt Schrift, Zeilenhöhe, Breite, Höhe und horizontale Position aller erfassten HTML-Elemente; Scrollposition und vertikale Koordinaten können durch die erneute Bedienung abweichen. Ein strenger zusätzlicher Diagnosevergleich erfasste ausserdem eine abweichende Sichtbarkeitsklasse des globalen BackToTop-Buttons in Chromium. Sein Rohstatus bleibt deshalb fehlgeschlagen; er wird nicht als vollständiger PASS ausgegeben. Diese Grenzen ändern weder die Layoutmessung noch die unverändert strenge Fehlerprüfung des eigentlichen Regressionstests.

Der gezielt geöffnete Kalender zeigte bei 320 px / 200 % zusätzlich zwei direkt verwandte Darstellungsgrenzen: nebeneinander bleibende Datumsfelder liefen im Dialog über, und sieben Tagesziele waren wegen der Innenränder nur rund 43,7 px breit. C-lokal stehen die Datumsfelder im schmalen Container untereinander; 5 px Monats-Innenrand lassen bei 320 px sieben vollständige 44-px-Ziele zu. Die isolierte Gegenprobe in beiden Browsern/Themes belegt 0 px internen Überlauf, 44 × 44 px Tagesziele, Datumsauswahl/Übernahme und Fokus-Rückkehr. Der neue Browsertest hält diese Fälle fest. Kein Kalender-State oder Datumskontrakt wurde geändert.

Die Korrektur bleibt im selben Draft #1336. Noch vor einer erneuten Work-Freigabe sind die vollständige Pflicht-CI und der unabhängige TL-Review am neuen veröffentlichten Exact-Head zu bestätigen. Der spätere Work-Nachtest ist ein eigenes Gate; der Merge bleibt unabhängig davon gesperrt, bis der PO ihn ausdrücklich freigibt.

### Lokaler Prüfstand der Korrektur

Node 22.23.5; Telemetrie deaktiviert. Produktdiff gegenüber `528b740b`: ausschliesslich gekapseltes C-CSS. Keine neue Abhängigkeit, keine Migration oder Konfigurationsänderung.

| Prüfung | Ergebnis vor Veröffentlichung |
|---|---|
| Vollständige C-Browserregression mit tatsächlichem Next-Build-CSS | 16/16 PASS, Chromium und WebKit, keine Skips |
| Präzisierte Wiederherstellung des Gästezustands beim Schrift-Reload | Abschliessender gezielter Build-CSS-Lauf 2/2 PASS, Chromium/WebKit, keine Skips |
| Kalender nach abschliessender Datumsstabilisierung | 2/2 PASS mit Build-CSS, Chromium/WebKit; nativer Wechsel zum nächsten Monat vor der Schriftverdopplung verhindert eine Abhängigkeit von verbleibenden Monatstagen |
| Bestehende Organisieren-Routingregression | 3/3 PASS, einschliesslich 50 Kategorie-/Breiten-/Theme-Kombinationen |
| Typecheck / Lint | PASS; 0 Fehler, dieselben 218 vorhandenen Warnungen; geänderter Test zusätzlich einzeln lint-geprüft |
| Setup / Hygiene | PASS: Dead Code, Exporte, Abhängigkeiten, API-Schutz, Schema-Bezug |
| Next-Production-Build | PASS mit allen Korrektur-CSS-Regeln |
| Unabhängiger Arbeitsstandsreview | Kein offener Produkt-/Scopebefund; finaler Nachreview und Bindung an veröffentlichten SHA folgen |
| Pflicht-CI / READY-Preview / Work am neuen Head | Noch separat zurückzulesen beziehungsweise auszuführen; tatsächlichen Stand in #1336 dokumentieren |

Die unabhängigen Fokus-, Schrift-/Geometrie-, Trefferflächen- und Kalenderproben sowie die fehlgeschlagenen Diagnosevarianten bleiben getrennt von den endgültigen Regressionsergebnissen dokumentiert. Ein früher fehlgeschlagener Sammellauf wird nicht rückwirkend als grün dargestellt. Die gezielte Korrekturrunde ist kein erneuter Hosted- oder Work-PASS.

## Ursprüngliche Umsetzung auf `528b740b`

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

## Frühere lokale Prüfungen und ihre Grenzen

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

**Historischer WebKit-Befund auf `528b740b`:** Nach Pointer-Schliessen einer strukturierten `summary` blieb der nächste Tab-Schritt auf der Summary. Das war auch ohne React oder Projekt-CSS reproduzierbar und wurde damals als offene Work-Grenze dokumentiert. Work bestätigte F1 auf Live und Preview. Der PO hat die Behebung jetzt ausdrücklich autorisiert; die Korrektur und der davon getrennte Mac-Befund F3 stehen oben. Das frühere Vorgehen mit ausschliesslich reiner Tastaturprüfung gilt nicht mehr als ausreichende Abnahme.

## Bestehende Preview

Work hat `NEXT_PUBLIC_SUPABASE_URL` und `NEXT_PUBLIC_SUPABASE_ANON_KEY` bereits ausschliesslich für Preview / `feat/workspace-premium-redesign-c` gesetzt: Dev-Projekt `yfvbxvijcorffwxbxahl`, Rolle anon. Diese Vorbereitung ist PASS. Der Writer verändert keine Vercel-Konfiguration. Nur die bestehende kostenlose Git-Preview von `jetnity-app`; Zugangsschutz und Production bleiben unverändert.

Nach dem Korrektur-Push muss eine READY-Preview exakt zum neuen Head vorliegen. Das alte Deployment auf `528b740b` genügt nicht. Fehlende oder abweichende Konfiguration wird als konkreter Work-Auftrag gemeldet; keine zusätzliche Infrastruktur, Variablen oder Anbieteraktivierung als Testvorbereitung.

## Vollständiger Work-Nachtest der betroffenen Stellen

Vor Beginn unveränderten PR-Head, Draft, erfolgreiche Pflicht-CI, TL-PASS, READY-Deployment und dessen Git-SHA zurücklesen. Live-Alias und Live-Deployment neu festhalten. Prüfungen und Befunde müssen jeweils dem geprüften Head und Browser zugeordnet sein; keine geerbten PASS ohne Kennzeichnung.

- **Zehn betroffene Hauptpaare neu aufnehmen:** C03/C04 (Flüge, Desktop Hell/Dunkel), C05–C08 (Unterkunft, Mobil/Desktop Hell/Dunkel) und C17–C20 (Verbindungen, Mobil/Desktop Hell/Dunkel). Gleiche synthetische Reise, Zustand, Viewport und Schrift auf Live/Preview. Ursprünglichen Index C01–C20 beibehalten; die übrigen Paare als frühere Evidenz kennzeichnen und bei unerwartetem Seiteneffekt gezielt wiederholen. Qualitätsmassstab #1264/#1278 und keine Verschlechterung gegenüber Live. Provider-Fallbacks nur als jeweils vorhandene Varianten beurteilen.
- **F2:** Unterkunft bei 320/375/1280 px, Hell/Dunkel, Chromium/WebKit, tatsächlich verdoppelten berechneten Schriftgrössen und numerischen Zeilenhöhen prüfen. Schrift- und Breitenmessung dokumentieren, insbesondere Reiseziel-Select und Dokument. Offene Filter, Belegung sowie neu erzeugten Fehlertext einschliessen. Bei 320 px / 200 % auch An-/Abreisekalender öffnen, interne Breite und 44-px-Tagesziele prüfen, Datum auswählen, übernehmen und erneut öffnen/schliessen; Fokus muss zum Auslöser zurückkehren. Ziel 0 px Seiten-/Dialogüberlauf; keine verdeckten Inhalte. Native Auswahl, gewähltes Ziel und Datumswerte müssen erhalten bleiben. Reiner rem-Test oder Bildvergrösserung ersetzt diesen Nachtest nicht.
- **F4/F5:** Effektive Klickflächen messen und bedienen: «Erneut laden» im vorhandenen Verbindungs-Fallback bei 375/1280 px mit präzisem Pointer sowie «Nur Direktflüge» am Desktop und auf Mobil. Mindestens 44 × 44 px, auch am Labelrand tatsächlich bedienbar. Kein echter Anbieteraufruf als Ersatz für die fehlende Variante.
- **F1:** In derselben Mac-WebKit-Version wie zuvor, Hell/Dunkel und 375 px, zusätzlich 320 px / 200 %: Filter öffnen, EUR wählen, sichtbaren Titel/Detailtext bzw. Pfeil per Pointer schliessen. Danach ohne `focus()` zweimal Tab. In Preview: Suchen, dann «Alle Reiseziele ansehen». Reines Enter/Space sowie Suchen → Shift+Tab → Währung → Tab → Suchen zusätzlich prüfen. Chromium und Live als getrennte Kontrollen protokollieren.
- **F3:** Falls WebKit weiter Buttons überspringt, in derselben sichtbaren Browsersitzung eine vollständig native Offline-Seite mit Input → Select → Button → Link → Input ohne Projekt-CSS/JS prüfen. Native und App-Reihenfolge einschliesslich Button → Shift+Tab → Select → Tab dokumentieren. Keine Betriebssystem-/Browserpräferenz verändern, keine erzwungene Fokusreparatur und kein Option-Tab als Ersatz für normales Tab-PASS. Scheitert auch die native Kontrolle, Plattformgrenze belegt melden; der betroffene App-Weg bleibt BLOCKED/FAIL bis zur Klärung. Besteht nativ, scheitert aber Preview, bleibt das ein zu korrigierender Produktbefund.
- Bestand, konkrete Planpunktnavigation/Zurück, erhaltene Suchwerte, versteckte/inaktive Suchflächen, Kontrast/Fokus und bestehende Hinweise in den betroffenen Wegen mitprüfen. Reale Geräte, Safari und Screenreader bleiben ausdrücklich NOT_RUN, solange nur Playwright-Emulation verwendet wurde.

Keine echte Anbietersuche/-buchung, keine Anbieteraktivierung, kein Unsplash-End-to-End-Test und keine Production-Schreibaktion. Die bereits getrennt verschobene Unsplash-Abnahme bleibt Release-2-Arbeit nach eigener Freigabe.

## Zulässiger serverseitiger Dev-Speichernachweis für B1

Der PO erlaubt jetzt **genau eine neue eigene synthetische Dev-Testidentität und eine neue eigene Dev-Kontoreise mit Cleanup**. Bestehende Konten oder Kontoreisen dürfen dafür nicht übernommen, geöffnet, geändert, zurückgesetzt oder gelöscht werden. Work führt den folgenden endlichen Nachweis aus; der Writer hat weder ein Konto noch eine serverseitige Testreise angelegt.

1. Exaktes Dev-Ziel `https://yfvbxvijcorffwxbxahl.supabase.co` und Preview-Zuordnung vor jeder Schreibaktion bestätigen. Einen frischen Browserkontext ohne bestehende Sitzung und ohne Gastfixture verwenden: Die vorhandene Gastreisebrücke könnte sonst lokale Reisen importieren.
2. Über den bereits berechtigten Dev-Auth-Kanal eine vollständig neue Zufallsidentität mit starkem Einmalpasswort und bestätigter Testadresse anlegen. Dafür ist das enge Muster aus `scripts/account/kontoloeschung-nachweis.ts`, Funktion `nutzerAnlegen`, geeignet (`auth.admin.createUser` beziehungsweise `POST /auth/v1/admin/users`, `email_confirm: true`). Keine E-Mail verschicken, kein bestehendes Konto ersetzen und keine Auth-Konfiguration verändern. Bei Kollision neue Zufallsidentität oder Abbruch; kein Reset. Admin-Schlüssel ausschliesslich intern auf dem serverseitigen Testkanal, niemals im Browser, in Vercel-Preview-Variablen oder in Evidenz. Ohne berechtigten Kanal: B1 BLOCKED melden, keinen Ersatzweg erzwingen.
3. Danach normaler Passwortlogin auf der exakten C-Preview. Alle Reise-Writes und Readbacks laufen mit dem öffentlichen App-Key und **der eigenen normalen authentifizierten Sitzung**. Keine administrative Anwendungsrolle vergeben; keine Profilzeile anlegen oder nachtragen. Das vorhandene Datenmodell erlaubt Consumer-Reisen auch ohne Profilzeile. `scripts/auth/testkonto.ts` nicht unverändert verwenden: Es kann gleichnamige Konten löschen und standardmässig `owner` vergeben. Auch den vollständigen Kontolöschungsnachweis nicht ausführen.
4. Genau eine kurze synthetische Kontoreise manuell über die vorhandene UI anlegen; nur vorhandene Dev-Orte, keine KI-/Provideraktion. Neue Konto-UUID `U`, Reise-UUID `T`, Revision und eigene Kind-IDs festhalten. Dann wie im ersten Work-Lauf über «Reise ändern» → Reisetitel → «Auswirkungen ansehen» → «Änderung ausdrücklich übernehmen» einen eindeutigen synthetischen Titelmarker speichern. Keine Merkliste oder zusätzliche Kontodaten nötig.
5. Echten unabhängigen Server-Readback unter derselben eigenen Identität führen: genau `T` mit `user_id = U`, neuer Titel, Revision und unveränderte eigene Etappen-/Tage-/Planpunkt-IDs. Danach in einem zweiten leeren Kontext mit genau `U` normal anmelden und `T` neu öffnen; derselbe Marker muss ohne lokale Gastdaten erscheinen. Der vorhandene Produktpfad prüft zusätzlich Revision, Mutations-ID und Fingerabdruck nach `reise_aendern`. Gast-LocalStorage, eine Erfolgsmeldung allein oder ein Service-Role-Write zählen nicht als Nachweis.
6. Genau `T` über die eigene UI löschen. Mit derselben authentifizierten Sitzung frische Nullzeilen für `T` und seine zuvor erfassten Kind-IDs bestätigen. Anschliessend die eigenen Testsitzungen abmelden und nur die bei Neuanlage erhaltene UUID `U` über denselben berechtigten Dev-Auth-Admin-Kanal entfernen. Kontoabwesenheit bestätigen und die isolierten Kontexte schliessen. Kein breit gefiltertes Löschen. Cleanup-Fehler ergeben BLOCKED.

Belegausgabe: Projektzuordnung, neue eigene UUIDs, Revision-/Marker-/Eigentumsvergleich und Zeilenzahlen vor/nach Cleanup; keine Passwörter, Schlüssel, Cookies, Tokens oder vollständigen Auth-Antworten. Bestehende Dev-Reisen werden nicht adressiert. Ein unverifizierter Gesamtbestand darf nicht als «15/15 unverändert» behauptet werden; reine Anzahlgleichheit würde einen Inhaltsvergleich ohnehin nicht ersetzen.

Technische Quellen für diesen Testweg: `lib/trips/anlegen.ts`, `lib/reiseaenderung/aktionen.ts`, `lib/reiseaenderung/direct/speichern.ts`, `lib/trips/foundation-e-select.ts`, `docs/AUTH.md`, `docs/DATENBANK.md`; [Supabase Admin-Neuanlage](https://supabase.com/docs/reference/javascript/auth-admin-createuser) und [Entfernung](https://supabase.com/docs/reference/javascript/auth-admin-deleteuser), geprüft am 3. Dezember 2026. Keine Auth-/Datenbank-Produktänderung oder CI-Erweiterung erforderlich.

Work liefert PASS/BLOCKED/FAIL je F1–F5 und B1 mit Belegen am neuen Exact-Head. Korrekturen bleiben in Draft #1336. **Kein Ready, Merge oder Production-Deploy; Release 2 HOLD und separater PO-Merge-Go bleiben verbindlich.**

## Jetnity Release & Production 2

PR B #1333 ist mit `f7f3aadb5efdcc7ad6105642deeea9df209c0823` in Main enthalten. C ist ein separater Draft auf dieser Basis und nicht für Production freigegeben. Kein Merge-SHA für C behaupten, solange kein Merge erfolgt ist. Production-Alias, Zugangsschutz und `vercel.json` werden durch C nicht verändert. Echte Unsplash-E2E-Abnahme bleibt separat NOT_RUN. **Release 2 bleibt HOLD.**
