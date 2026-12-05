# Workspace Premium Redesign D — Umsetzung und Work-Auftrag

**Nachtrag 04.12.2026:** Die Work-Abnahme auf `61461c658aba38575893d4b0da3b14dbdffd43ba` ist **FAIL**. Der [Korrektur- und Nachtestauftrag](WORKSPACE_PREMIUM_REDESIGN_D_RETEST_2026-12-04.md) beschreibt die nachfolgend beauftragten Änderungen an Hinweis, nativer Felddarstellung und Rückkehrfokus sowie die weiterhin offenen Transportmeldungen. Die unten beschriebenen ursprünglichen Änderungen ohne Text-/Handleranpassung und die damaligen Prüfresultate sind historische Stände, keine Aussage über den neuen Korrekturdiff oder eine bestandene Work-Abnahme.

## Auftrag, Basis und Freigabegrenze

PO-Bau-Go von Sasa am 03.12.2026, [versionierter Auftrag](WORKSPACE_PREMIUM_REDESIGN_D_TASK_2026-12-03.md).
Ein Branch `feat/workspace-premium-redesign-d`, ein Draft-PR, alle Korrekturen
im selben PR. Root ist einziger Writer; kein Cursor. Basis und vor dem Push
erneut gelesener Main: `9b1d9d36d4c6db698900b1822b971d75bb880df7`.
Main-CI [#5084](https://github.com/Jetnity/jetnity/actions/runs/47154763184):
12/12 `completed/success` auf diesem SHA.

PR C #1336 ist mit diesem Main-Commit gemergt. Sein tatsächliches Work-FAIL
und die ausdrücklich auf C-Head `10d223d8da04aa86d7a118890cdb9d1fec1f151e`
begrenzte PO-Ausnahme bleiben historische Evidence. **Für D gelten die
regulären CI-, TL-, Work- und separaten PO-Gates. Keine Übertragung der Ausnahme.**

Dieser versionierte Text dokumentiert die Umsetzung und den Prüfauftrag.
PR-Nummer, aktueller Exact-Head, Pflicht-CI und unabhängiger TL-Review werden
in der zugehörigen PR-Beschreibung zurückgelesen; dieser Text ist kein
vorweggenommenes CI-, TL-, Work-, Merge- oder Production-PASS.

## Was sich ändert

Vier bestehende Vorbereitungsabschnitte erhalten einen ruhigeren Einstieg,
gut getrennte Überschriften und Statuszeilen, flachere Listen sowie konsistente
Felder, Aktionen und Fokusrahmen. Offene Reisenden-/Dokumenteditoren und eigene
Punkte bleiben in derselben Struktur. Der eingebettete Einreiseprüfer trennt
Zielland, Pässe, Vorbelegung, ausdrückliche Aktion und Ergebnis deutlicher.
Land beziehungsweise Person bildet die Ergebniskarte; Themen und Quellen
stehen als lesbare Zeilen darin. Hell/Dunkel nutzen vorhandene Tokens.

Produktiver TSX-Diff: zusätzliche `wdp-*`-/`wde-*`-Klassen, zwei CSS-Imports
im bestehenden Reise-Layout und zwei Marker in `TripWorkspace`. Keine
geänderten Texte, Handler, Hooks, Keys, IDs, Fachlogik, Datenzuordnungen oder
Schreibverträge. Jede neue
CSS-Regel verlangt den tatsächlichen D-Reisemarker unter `.workspace-content`;
die Vorbereitungsregeln zusätzlich den Vorbereitungsroot. Öffentliche
`/einreise` erhält keinen solchen Marker.

Zwei konkrete lokale Befunde wurden in D-CSS korrigiert:

- 320 px / verdoppelte berechnete Schrift: Die Rasterspalte im Titel
  «Tickets & Buchungsbestätigungen» darf schrumpfen; lange Wörter umbrechen.
  Kein Abschneiden, kein Verstecken des Überlaufs und keine kleinere Schrift.
- WebKit Pointer→Tab: Titel, Detailtext und Pfeil der Haupt-Summary geben
  Pointerereignisse an die echte Summary weiter. Nur dekorative `span`/`svg`
  erhalten `pointer-events:none`. Keine programmatische Fokusreparatur,
  keine eigene Tab-Steuerung und kein geänderter Offen-Handler.

Persönliches Häkchen bleibt persönlich. Fehlend, veraltet, unbekannt und
nicht verfügbar bleiben sichtbar; Quellen und Stand erhalten. Unterschiedliche
Person-/Passergebnisse bleiben standardmässig offen, strengere Einzelangaben
werden durch eine positive Einzelangabe nicht verdeckt.

Unverändert: öffentliche Kopfzeile, Theme-System, #1332-Dateien, A/B/C-Fachflächen,
API/Auth/DB/RLS/Provider, Abhängigkeiten und `vercel.json`. Keine Migration,
Providerfreigabe, neue Suche, Unsplash-Aktivierung oder Konfigurationsänderung.

## Lokale Prüfung und Aussagegrenzen

### Korrektur nach Pflicht-CI #5086

Der erste D-Head `7a79b91f88d2102fdc7d4c1f8291d9a4948f881b` besteht
[CI #5086](https://github.com/Jetnity/jetnity/actions/runs/47171419326) nicht:
10/12 Jobs `success`, `Repository verification` und das davon abhängige
Sammel-Gate `Typecheck, Lint & Build` `failure`. Im Core-Lauf sind 12 Tests
fehlgeschlagen (11160 PASS, 2 SKIP). Diese neuen D-Integrationsfehler werden
nicht mit den unten dokumentierten alten Zusatzharness-Befunden gleichgesetzt.

- Fünf bestehende Node-/Harness-Prüfungen luden die neuen direkten CSS-Imports
  von `TripWorkspace` als JavaScript. Beide D-Imports stehen jetzt wie B/C im
  Reise-Layout. Die expliziten realen CSS-Dateien im Browserbundle bleiben.
  Kein CSS-Mock, neuer Loader oder geänderter bestehender Test.
- Die neue D-Klasse stand vor `jet-wahl`; der bestehende Auswahlfeldvertrag
  verlangt diese zentrale Klasse am Anfang. Nur die Klassenreihenfolge wurde
  wiederhergestellt, ohne Klassen oder Prüfungen zu entfernen.
- Sechs D-Browsertests brachen im gemeinsamen Start-Hook ab, weil der Runner
  kein gebündeltes Playwright-Chromium vorhält. D übernimmt den bestehenden
  C-Fallback auf installiertes Chrome, ausschliesslich bei
  `Executable doesn't exist`. Andere Startfehler werden weiterhin geworfen;
  kein Skip, zusätzlicher Download oder neuer Runner.

Der neue Head braucht eigene vollständig grüne Pflicht-CI und einen neuen
unabhängigen TL-PASS. Der von Work bestätigte READY-Preview-Stand auf `7a79b91f`
ist kein READY-Nachweis für die Korrektur. Beide bereits branchgebundenen
Dev-Variablen bleiben bestehen; keine Vercel-Konfiguration durch den Writer.
Work startet erst nach allen Startgates auf identischem korrigiertem Head.

Lokaler Korrektur-Nachweis: alle sechs zuvor betroffenen bestehenden
Testdateien vollständig **106/106 PASS**, 0 Skip. Die D-Suite erneut mit
tatsächlich gebautem CSS und Chromium/Linux-WebKit **10/10 PASS**, 0 Skip.
Vollständiger Next-Build einschliesslich Typecheck bestanden; Lint 0 Fehler
und dieselben drei bestehenden Hook-Warnungen. Das gebaute Manifest der
öffentlichen `/einreise` enthält keinen D-Style-Chunk, die Reiseseite enthält
die D-Styles. Die D-Suite bestätigt deren Darstellung und die unveränderte
öffentliche Komponentenprobe nach der Importverschiebung.

Der lokale npm-Prebuild-Aufruf scheiterte zunächst am bekannten
`tsx`-Unix-Pipe-Limit; derselbe Setupcheck wurde über `node --import tsx`
ausgeführt. Zwei anschliessende Buildversuche erreichten beim
TypeScript-Worker das lokale 2-GB-Limit. Der erfolgreiche vollständige Build
übergab 4 GB ausdrücklich über `NODE_OPTIONS` auch an den Worker. Telemetrie
blieb deaktiviert. Kein Typecheck übersprungen, keine CI-Konfiguration oder
Abhängigkeit dafür geändert. Lokale Ergebnisse ersetzen keine neue Pflicht-CI.

### Implementierungsprüfung vor der CI-Korrektur

Node 22.23.5; lokale Builds mit `NEXT_TELEMETRY_DISABLED=1`. Der erste
Buildansatz wurde wegen nicht ausdrücklich deaktivierter Next-Telemetrie
von der automatischen Freigabeprüfung gestoppt und mit deaktivierter
Telemetrie wiederholt. Turbopack benötigt echte lokale Abhängigkeiten statt
eines Links ausserhalb der Projektwurzel; unveränderte Abhängigkeiten wurden
deshalb lokal kopiert. Ein erster Typecheck erreichte das 2-GB-Limit, der
erneute Typecheck mit 4 GB bestand. Keine dieser Anpassungen änderte das Repo.

Die D-Prüfung unter `lib/ui/workspace-premium-d/browser.test.ts` nutzt echte
Gast-Workspace-Komponenten, eine synthetische Reise, lokale Geist-Referenzschrift
und ausschliesslich lokale Antworten. Externe Requests und Browserfehler
werden erfasst; keine Providerantwort als erfolgreich ausgegeben.
Der abgeschlossene Gesamtlauf mit tatsächlich gebautem CSS und beiden
Browsermotoren besteht **10/10 Tests**, ohne Skip oder unterdrückten Fehler.

- 59 gezielte fachliche Vertragsprüfungen bestanden: Vorbereitung,
  Einreiseanzeige, Vorbelegung und bestehender Prüfer.
- Typecheck und Next-Build bestanden; Lint ohne Fehler. Drei bestehende
  Hook-Warnungen in unverändertem `TripWorkspace`-Code bleiben ausgewiesen.
- Hygiene: Dead Code, Exporte, Abhängigkeiten, API-Schutz, Schema-Bezug und
  Operating Mode bestanden. Keine Gates abgeschwächt.
- D-Browserprüfung: Chromium und Linux-Playwright-WebKit, Hell/Dunkel,
  320/375/1280 px, offene Bereiche/Editoren und Passzeilen. Zusätzliche
  tatsächlich verdoppelte berechnete Schriften/Zeilenhöhen im D-Inhalt bei
  320 px. Geometrie, effektive 44-px-Ziele und messbare Kontrastpaare geprüft.
- Gemischte Einreiseergebnisse sind eine ausdrücklich synthetische
  SSR-Komponentenprobe, kein amtlicher Preview-Nachweis. Quellen, strengere
  Angabe und offene Personendetails werden bei 320 px / 200 % mitgeprüft.
- Native Tastaturkontrolle sowie natürliche Tab-/Shift+Tab-/Enter-/Space-
  und Pointer→Tab-Wege; kein `focus()` als Testreparatur. Dies ist ein
  Linux-Browsernachweis, kein Mac-WebKit-, echter Safari- oder Geräte-PASS.
- Eigener Gastpunkt über echte UI angelegt, Status geändert, Reload und
  unabhängiger lokaler Readback, anschliessend gelöscht. Der vorhandene
  Lösch-Abschlussbeleg ist keine weiterhin gespeicherte Bestandszeile.
  Kein Datenbank-PASS aus diesem Test.
- Öffentliche Einreisekomponenten mit und ohne zusätzlich geladenes D-CSS
  bei Chromium/375 px in Hell/Dunkel pixelgleich. Für beide Aufnahmen wird
  nur der ausblendende Browser-Scrollbalken stabilisiert. Das ersetzt keine
  echte öffentliche Navigation aus dem Workspace und keinen Work-Vergleich.

Die globale 200-%-Schriftänderung samt Reisekopf, Live/Preview-Vergleich,
Mac-WebKit sowie Dev-Serverspeichern bleiben Work-Aufgaben. Die lokalen
Screenshot-Fixtures sind keine 20 Work-Vergleichspaare. Qualitätsmassstab
#1264/#1278 und «keine Verschlechterung gegenüber Live» benötigen diese
separate Sichtabnahme. Android/TalkBack sowie inaktive Unsplash-Ortsfotos
bleiben gemäss PO NOT_RUN, kein daraus erfundenes PASS.

### Alte zusätzliche Browserharnesses: ausdrücklich kein Grün

Die zusätzlich ausgeführte alte Datei
`scripts/trip-personal-preparation-workflow-completion-1/personal-preparation-workflow-ui.test.ts`
ergab 20 Tests, 4 PASS und 16 FAIL. Ein zweiter Agent führte genau diese
Datei vollständig auf dem unveränderten C-Baseline-Tree
`8792b333ce572f2ccad944c4ab9852efb6435cfb` aus (derselbe Tree wie D-Basis-Main):
alle 20 Namen, Ergebnisse, Fehlertypen und Fehlerzeilen identisch. 15 der 16
Fehlermeldungen sind identisch; eine enthält zusätzlich nur die neue
Darstellungsklasse im protokollierten Markup. Der isolierte Harness lädt kein
Workspace-CSS. Die Ergebnisse bleiben 16 FAIL, kein App-/Work-PASS; Ursachen
im alten Harness, der Umgebung oder im bestehenden Produkt sind damit nicht
abschliessend getrennt. Ein neuer D-Fehler ist durch diesen Vergleich nicht belegt.

`arbeitsbereich.test.ts` (6 Fälle) und `mounted-residence.test.ts` (3 Fälle)
brachen bereits beim Browser-Bundling von unverändertem Servercode mit
`node:crypto` ab. Kein Laufzeitnachweis. Die unveränderte öffentliche
Theme-Prüfung bestand 2/2. Insgesamt dieser Zusatzlauf: 31 Tests,
6 PASS / 16 FAIL / 9 abgebrochen. Keine Tests gelöscht, umgeschrieben oder
aus der Pflicht-CI ausgeschlossen. Die neue D-Suite ist über den bestehenden
`lib/**/*.test.ts`-Selektor Bestandteil der regulären Core-Prüfung.

## Paste-fertiger Work-Auftrag: Preview vorbereiten

> Jetnity-Aufgabe übernehmen — Preview-Vorbereitung PR D.
>
> Branch `feat/workspace-premium-redesign-d` muss bereits auf GitHub stehen.
> Zugehörigen einzigen Draft-PR und aktuellen Head zurücklesen. Nur das
> bestehende kostenlose Vercel-Projekt und seine Preview verwenden.
> `NEXT_PUBLIC_SUPABASE_URL` und `NEXT_PUBLIC_SUPABASE_ANON_KEY` prüfen und
> nur falls fehlend mit den bestehenden bestätigten Dev-Werten setzen:
> Environment ausschliesslich Preview, Branch ausschliesslich
> `feat/workspace-premium-redesign-d`. Dev-Ziel `yfvbxvijcorffwxbxahl` vorab
> bestätigen; öffentlicher App-Key mit anon-Rolle, niemals Admin-/Service-Key
> in einer NEXT_PUBLIC-Variable. Keine Werte oder Tokens in Bericht/Screenshots.
>
> Falls für die neuen Buildvariablen notwendig, ausschliesslich die bestehende
> kostenlose Preview dieses Heads neu bauen. Kein neues Projekt, kein Tarif,
> keine Production-Variable, keine Änderung des Zugangsschutzes oder an anderen
> Branches. Danach Readback ohne Werte: beide Namen, nur Preview, nur D-Branch,
> Dev-Zuordnung/anon-Rolle bestätigt; Deployment-ID, READY, URL und identische
> Git-SHA. Bei kostenpflichtigem Schritt, falschem Projekt oder fehlendem
> Branch stoppen und BLOCKED melden. Keine Provider-/Unsplash-Aktivierung.
> Kein Ready, Merge oder Production-Deploy. Release 2 HOLD, keine Überwachung.

## Paste-fertiger Work-Auftrag: Sichtabnahme und Dev-Probe

> Jetnity-Aufgabe übernehmen — vollständige Sichtabnahme PR D
> (Vorbereitung/Einreise). Dies ist ein begrenzter Prüfauftrag; keine
> Ready-, Merge-, Code-, Konfigurations- oder Production-Freigabe.
>
> **Startgate:** Draft, Exact-Head, vollständig grüne Pflicht-CI,
> unabhängiger TL-PASS auf genau diesem Head und READY-Preview mit identischer
> SHA bestätigen. Bei Abweichung stoppen. PR-Head/CI-Lauf/Preview-Deployment
> und frisch zurückgelesenen Live-Alias mit Deployment/SHA im Bericht nennen.
> Basis ist der aktuelle D-PR, nicht ein historischer Screenshot-Head.
>
> **Hauptmatrix:** 20 Vergleichspaare / 40 neue Hauptbilder mit gleicher
> synthetischer Reise und gleichen offenen Zuständen in Live und Preview.
> Pro Fläche: Hell mobil, Dunkel mobil, Hell Desktop, Dunkel Desktop.
> Mobil 375×900 WebKit, Desktop 1280×900 Chromium.

| Paare | Fläche | Zu zeigender Zustand |
|---|---|---|
| D01–D04 | Einreise & Visum in Vorbereitung | Übersicht, fehlender/ungeprüfter Stand, Länder-/Personenhinweise |
| D05–D08 | Reisende & Dokumente | Mehrere Reisende, fehlende Angaben, geöffneter synthetischer Editor |
| D09–D12 | Tickets & Buchungsbestätigungen | Vorhandene persönliche Zustände und ihre ehrliche Einordnung |
| D13–D16 | Eigene Vorbereitung | Gefüllte Liste, unterschiedliche Zustände, geöffnete Bearbeitung |
| D17–D20 | Einreise im Reise-Workspace | Zielland, mehrere Pässe, Reise-Vorbelegung, ausdrückliche Aktion |

> Qualitätsmassstab #1264/#1278, ausschliesslich Hell/Dunkel, keine
> Verschlechterung gegenüber Live. Keine privaten Kontodaten kopieren.
> Lokale Gastfixture als Testvorbereitung kennzeichnen; daraus keine
> UI-Erstellung oder serverseitige Speicherung ableiten. Tatsächliche
> Nichtverfügbarkeit klar von synthetischen Ergebnisproben trennen. Keine
> amtliche Freigabe, Provider- oder Unsplash-Aktivierung zum Testen.
> Nicht verfügbare amtliche Preview-Zustände als NOT_RUN/BLOCKED ausweisen;
> eine gesonderte synthetische Komponentenprobe ersetzt keinen echten
> Preview-Nachweis. Keine API-Antwortkörper für einen positiven Nachweis ersetzen.
>
> **Zusatzfälle:** 320 und 390 px, Chromium mobil und WebKit Desktop;
> berechnete Schriftgrössen und numerische Zeilenhöhen auf der ganzen Seite
> tatsächlich verdoppeln, einschliesslich Reisekopf, Navigation und später
> eingeblendeter Fehlertexte. 0 px horizontaler
> Seiten-/Dialogüberlauf, keine abgeschnittenen relevanten Texte. Leer,
> gefüllt, keine Filtertreffer, lange Titel, eigene Punkte offen/erledigt/
> nicht relevant/veraltet; fehlende Staatsangehörigkeit oder Dokumentangaben,
> mehrere Pässe und Dokumentzuordnungen. Keine Passnummern oder echten Namen.
>
> Effektive Trefferflächen mindestens 44×44 px, auch Desktop, Quellenlinks,
> Status- und Entfernen-Aktionen; repräsentative Randklicks tatsächlich
> ausführen. Gemessener Textkontrast mindestens 4,5:1, Bedienkanten und Fokus
> mindestens 3:1; sichtbarer Fokus. Keine pauschale WCAG-Zertifizierung.
>
> **Bedienwege:** Vorbereitungsanker; Haupt-Summaries jeweils per Titel,
> Detailtext und Pfeil schliessen, danach Tab/Shift+Tab. Native Reisenden-
> und Ergebnisdetails, Enter/Space, Felder, Speichern/Abbrechen, Löschfrage,
> Direktlink zu konkretem Bereich/Reisenden, Reload, Zurück/Vorwärts,
> Rückkehrfokus und Wechsel Vorbereitung↔Einreise. Vorbelegung allein startet
> keine Abfrage. Pass hinzufügen/entfernen, Land/Passwechsel und bestehende
> Ergebnisinvalidierung erhalten. Persönliche Bestätigung wird nie amtlich.
> Veraltete und fehlende Informationen sichtbar; strengere Einzelergebnisse
> samt Quelle/Stand nicht in einer positiven Gesamtaussage verdecken.
>
> **WebKit/Fehlerprotokoll:** Vorab eine native Offline-Kontrolle mit Input,
> Select, Button und Link im selben Prozess durchführen. Browser/Plattform
> und Tastaturnavigationseinstellung dokumentieren; keine stille Umstellung,
> kein erzwungenes focus() und kein Option-Tab als Ersatzbeweis. Bei einer
> Plattformgrenze den App-Weg BLOCKED lassen. C-Ausnahme gilt nicht für D.
> Browserfehler vor/während/nach Schriftänderung mit genau einer Sekunde
> Nachlauf getrennt erfassen, nichts unterdrücken und daraus keinen längeren
> Stabilitätsnachweis ableiten. Bei Zugriffskontrollfehlern
> Request-Art, bereinigten Zielpfad, Status/Redirect und zugehörigen Klick
> erfassen. Ohne diese Daten nicht «nur Prefetch» behaupten. Ausgewählte
> tatsächliche Navigationsziele einzeln benennen und gegen Live prüfen.
>
> **Kontrollflächen:** Öffentliche `/einreise` unverändert in beiden Themes,
> auch nach Besuch des Workspace; angrenzende Übersicht/Reiseplan/Organisieren
> kurz auf Darstellung, Navigation und Zustandserhalt prüfen. Kein Testwert
> in Production speichern. Android/TalkBack und nicht aktive Unsplash-Ortsfotos
> ausdrücklich NOT_RUN, gemäss PO kein Blocker; echte Safari-/Geräte- oder
> Screenreaderprüfung nur behaupten, wenn tatsächlich erfolgt.
>
> **Begrenzter Dev-Serverspeichernachweis:** Vor jedem Schreiben bestätigtes
> Dev-Ziel `yfvbxvijcorffwxbxahl`, keine Production. Genau eine neue eigene
> synthetische Identität U und eine Testreise T. Keine bestehende Kontoübernahme,
> kein Zugriff auf andere Reisen, keine echten Personendaten, keine E-Mail.
> Wie beim C-B1-Nachweis darf der vorhandene autorisierte Auth-Admin-Kanal nur
> U neu anlegen und später U löschen. Keine administrative App-Rolle. Alle
> Reiseaktionen und Readbacks mit öffentlichem App-Key und normaler eigener
> Sitzung; keine Service-/Admin-Schlüssel im Browser oder in Belegen.
>
> T über echte Produkt-UI erstellen. Einen eigenen Vorbereitungspunkt anlegen,
> Titel und Status bearbeiten und ausdrücklich speichern; synthetische
> Reisenden-/Dokumentzuordnung im veränderten Editor speichern. Stabile IDs,
> Eigentümer U, Werte und Zuordnungen vor/nachher über frischen unabhängigen
> Server-Readback belegen; lokale Ansicht und Reload allein reichen nicht.
> Zweiter anfangs leerer Browserkontext mit normaler Anmeldung als U bestätigt
> die gespeicherten Werte. Keinen nichtleeren Bestand behaupten, wenn nur
> leere Listen geprüft wurden. Keine bestehende Dev-Reise öffnen oder verändern.
>
> **Cleanup:** Eigene Vorbereitungspunkte und T über eigene Produkt-UI löschen;
> frische Abwesenheit von T und sämtlichen zuvor erfassten eigenen Kind-IDs
> (einschliesslich Vorbereitung und Reisenden-/Dokumentzuordnungen) belegen.
> Beide Testsitzungen abmelden, genau U löschen und Abwesenheit bestätigen.
> Eigene lokale Gastfixtures entfernen, Kontexte/Teststeuerung schliessen.
> Kein globaler «15/15 unverändert»-Claim ohne tatsächlich erlaubten Nachweis.
> Falls ein eigener Datensatz nicht bereinigt werden kann: BLOCKED mit eigener
> ID und offenem Cleanup melden, keine fremden Daten zum Vergleich öffnen.
>
> **Bericht:** Exact-Head, Startgates, Paarindex D01–D20, 40 Hauptbilder,
> Zusatzmessungen, native Kontrolle, tatsächliche Navigationsbelege,
> Server-Readbacks ohne Secrets und Cleanup. Historische Bilder als historisch
> ausweisen. PASS/FAIL/BLOCKED/NOT_RUN ehrlich getrennt, keine stillen
> Nachbesserungen oder Ausnahmetransfers. PR bleibt Draft bis separatem PO-Go.
> Kein Merge, kein Deploy, Release 2 HOLD. Keine Kosten, keine Überwachung.

## Hinweise für «Jetnity Release & Production 2»

Release 2 bleibt HOLD. D benötigt keine Migration, neuen Provider,
Produktionsvariable oder neuen Dienst. Die branchgebundenen Dev-Werte dürfen
nicht in Production übernommen werden. Ein künftiger Merge erfordert
separate PO-Freigabe und gültige Gates am unveränderten Head; dieses Draft
erteilt keinen Merge-/Deployauftrag. Späteren Merge-SHA erst nach dem
tatsächlichen autorisierten Merge melden. #1332 und die C-Ausnahme bleiben
getrennte historische Vorgänge.
