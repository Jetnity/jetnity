# PR D #1337 — Work-FAIL korrigieren und begrenzt nachprüfen

## Dritter Work-Nachtest

Work-FAIL auf `b6a52a1108a36c2171472c9115aa2fbc25d91cae`. Der Protokollnachtrag
vom 04.12.2026 benennt das Feld **«Pass 3: Land suchen» in der eingebetteten
Einreise**. Bei 1280 × 900 px, 100 % Schrift, Hell, Mac-WebKit 26.0, stand die
Unterkante nach dem fünften einfachen Tab in der Preview bei 901,59375 px
(Höhe 56 px), auf Live bei 897,59375 px (Höhe 44 px). Gemessen wurde die
Feldbox relativ zum Viewport. Der äussere Fokusrahmen war in der Preview im
Bild angeschnitten. Ein Beschneiden durch einen Elterncontainer wurde nicht
gemessen. Filter/Rückkehrfokus, Länderwerte, native Randbedienung und Cleanup
haben auf b6 bestanden. Der zwischenzeitlich untersuchte Suchfilter in
«Eigene Vorbereitung» ist ein anderes Feld. Er entspricht wieder dem Stand b6.

Die eingebettete Einreise prüft nach natürlichem Fokuswechsel einmal die
Feldbox und den äusseren Fokusrahmen des weiterhin aktiven Ländersuchfelds.
Nur fehlende ganze Pixel werden gescrollt. Im lokalen Linux-WebKit erreichte
ein echter Tabweg bei 1280 × 900 das dritte Passfeld einschliesslich der
zusätzlichen Zwischenstopps auf Chips und Entfernen-Buttons. Vor der Korrektur
lag die Unterkante bei 900,59375 px. Ein CSS-Scrollabstand allein genügte in
dieser Gegenprobe nicht. Die öffentliche Einreiseseite liegt ausserhalb des
betroffenen Workspace-Abschnitts.

**ResizeObserver.** Work protokollierte 14 native Fehlerereignisse, je sieben
auf Live und Preview. Acht fielen in die Schriftumstellung bei 375 px in
Chromium/WebKit und Hell/Dunkel. Sechs fielen in WebKit Dunkel auf den Aufbau
bzw. die erneute Schriftumstellung beim Wechsel von «Eigene Vorbereitung»
zu «Organisieren». Zehn zusätzliche WebKit-`pageerror`-Zeilen begleiten
native Ereignisse. In den anschliessenden Filteraktionsfenstern wurden keine
weiteren Ereignisse erfasst. Bei R9, R10, R12 und R13 ist nur der Vorbereitungsschritt bekannt.

Im lokalen Workspace liess sich eine Ursache isolieren. Beim Skalieren der
Schrift änderte die mobile Navigation synchron den für sie reservierten
Platz und damit die Höhe des beobachteten Dokuments. Die Messung wird jetzt
für den nächsten Animationsframe gebündelt. In der lokalen Gegenprobe
(Normal → Gross → Normal) fielen die Fensterfehler in Chromium und WebKit
von je drei auf null. Leistenhöhe und Scroll-Padding waren vor und nach
der Korrektur in allen drei Zuständen gleich. Die Zuordnung jedes einzelnen
historischen Mac-Ereignisses bleibt offen.
Auch beim dunklen 375-px-Wechsel zu Organisieren entstanden lokal Fehler in
der Schriftumstellung, ohne Dokumentwechsel einmal und mit erneutem Skalieren
im Folgedokument zweimal. Nach der Korrektur blieben beide Varianten ohne
ResizeObserver-Ereignis.

**Zugriffsmeldungen.** Alle neun traten in Mac-WebKit auf. Z1 auf Preview
betraf die synthetische Gastreise beim Wiederöffnen. Z2–Z5 (Preview) und
Z6–Z9 (Live) betrafen je `/privacy`, `/terms`, `/impressum` und `/login`
beim Wechsel von der öffentlichen Einreiseseite zur Gastreise. Es gibt drei
separate erfolgreiche Dokument-GETs (R001679, R002218, R003580, je HTTP 200,
`requestfinished`). Für die neun Fehlermeldungen sind Request-ID, Methode,
HTTP-Status und Redirect nicht eindeutig zugeordnet. **Ursache OPEN**.
Die vorher vereinbarten Übergänge ergaben **NOT_REPRODUCED**. Ein zusätzlicher
App-Transportfehler ist durch diese Belege nicht nachgewiesen.

**Einfacher Tab.** Im selben Mac-WebKit-Prozess übersprang bereits das
native Kontrollformular Button und Link. Chromium erreichte beide.
Die technische Ursache einer bestimmten Systemeinstellung ist offen. Der
vollständige einfache Tastaturweg bleibt in diesem Prüfprofil **BLOCKED**.
Für den regulären D-Merge braucht es den geforderten Funktionsnachweis in
einer geeigneten Umgebung oder eine explizite PO-Ausnahme für den geprüften
Head. Die C-Ausnahme gilt ausschliesslich für C.

**Begrenzter Nachtest nach grüner Pflicht-CI und unabhängigem TL-PASS**

1. Offenen Draft, Head und Git-SHA der bestehenden READY-Preview abgleichen.
   Live-Basis erfassen. Dieselbe eigene lokale Gastfixture mit drei Pässen
   und den Zielchips Österreich/Thailand in der eingebetteten Einreise öffnen.
   Mac-WebKit, 1280 × 900, normale Schrift, zuerst Hell, danach Dunkel.
   Zielland mit dem Zeiger öffnen, Escape, fünf einfache Tabs mit je 1 s
   Nachlauf. Die erreichten Felder bezeichnen. Bei «Pass 3: Land suchen»
   Feldbox, Viewport, Scrollposition und sichtbaren Fokusrahmen mit Bild
   belegen. Vor der Messung keine Scroll- oder Fokushilfe. Live mit demselben
   Weg vergleichen. In Chromium den tatsächlichen Tabweg protokollieren.
2. Bei 375 px Schrift und numerische Zeilenhöhen auf 200 % setzen und
   zurückstellen. Chromium und WebKit, Hell/Dunkel. Im dunklen WebKit
   «Eigene Vorbereitung» → «Organisieren» jeweils ohne und mit anschliessender
   Dokumentnavigation prüfen. Je 1 s Nachlauf, `window.error` und
   `pageerror` getrennt erfassen, Dubletten kennzeichnen und die Geometrie
   der unteren Navigation kontrollieren.
3. Beim Wiederöffnen der Gastreise und beim Wechsel von öffentlicher
   `/einreise` zur Gastreise nur die betroffenen Übergänge einmal in WebKit
   Live/Preview vergleichen. Aktion, Dokument, Zeit, bereinigten Pfad,
   Request-ID und tatsächliches Navigationsergebnis erfassen. Umgebung
   und Nachweisgrenze je Meldung angeben.
4. Bei übersprungenen Buttons eine native Gegenprobe im selben Prozess.
   Ein bereits voll tastaturfähiges Setup kann den vollständigen App-Pfad
   separat belegen. Nur die eigene Gastfixture entfernen und vor dem
   Schliessen je Kontext den Null-Readback bestätigen. Keine neue
   Dev-Identität oder Kontoreise. Release 2 HOLD.

## Zweiter Work-Nachtest und anschliessende Korrektur

Work auf `a9373b28c6d69f830ce67db7ecb458e303b5e079` meldet **Work-FAIL**.
Im abgeschlossenen Lauf bestanden Feldgrössen (48 Kombinationen, mindestens
206 × 46 px), gemessene Kontraste, CH–DE-Hinweis, reguläre Dev-Speicherung,
Abbrechen/Entfernen und der Fokus nach später Dev-Antwort. Die damaligen
Messungen und die beiden FAILs bleiben diesem Head zugeordnet.

- Bei 375 px/200 % in beiden Mac-WebKit-Themes erhielt nach «Erledigt» und
  «Alle» das grosse umgebende DIV den Fokus. Nach erneutem Öffnen lag die
  Taste «Abbrechen» bei y = 7’670,42 px ausserhalb des Fensters.
  Der aktivierte Filter erhält jetzt selbst den Fokus. Mit vorhandenem
  Eingabefeld braucht der Bereich keinen eigenen Fokusstopp. Beim Öffnen,
  Abbrechen und Filtern folgt die Sichtkorrektur einmal an das aktive Ziel,
  nachdem die Liste neu gezeichnet ist. Sie berücksichtigt auch Überdeckung.
- Bei 320 px/200 % waren im Dokumenteditor ausgewählte Werte abgeschnitten,
  auch auf Live. Das native Select bleibt in der Vorbereitung bedienbar.
  Sein sichtbarer Wert kann in der Feldbox umbrechen. Der native Wert,
  die zugängliche Beschriftung und die Speicherverträge bleiben massgebend.

**Transport.** Vier neue Pageerrors erschienen im alten Dokument bei drei
Hauptdokumentwechseln in Preview-WebKit: zweimal `/entdecken`, zweimal
`/login?next=…`, jeweils mit RSC-Markierung. Die Fehler folgten den
protokollierten Navigationsstarts um 0,18–0,63 ms und gingen `pagehide`
voraus. Mehrere Requests kamen infrage. Die Fehlermeldungen tragen keine
Request-ID. Vier neue und fünf historische Ursachen bleiben **OPEN**.
Die fünf historischen Meldungen wurden in den drei vereinbarten
Transportfenstern nicht reproduziert. Die geprüften Navigationen gelangen.
Eine Änderung an Auth, Schutz oder Router lässt sich daraus nicht ableiten.

**Native Bedienung.** Beide Randtreffer sind am nativen Kontrollfeld belegt.
Bestätigter Auswahlwechsel und Popup-Abbruch bleiben **BLOCKED**, auch
Chromium lieferte im automatisierten Kontrollpfad keinen eindeutigen Beleg.
Separat übersprang nur Mac-WebKit auch im nativen Tab-Vergleich Buttons und
Links. Die Mac-Abnahme folgt mit demselben Gerät und denselben Einstellungen.

**Cleanup.** Der abgeschlossene Dev-Lauf ist bereinigt: Reise und zehn
beobachtete Kindkennungen abwesend, Testidentität gelöscht, beide eigenen
Sitzungen und die Kontrollsitzung mit HTTP 204 abgemeldet, eigene Schlüssel
null und keine Auth-Cookies in sechs Kontexten. OPEN bleiben Belege aus
einem früher unterbrochenen Lauf vor Anlage von U/T sowie historische Lücken.

**Umfang für Work auf dem nächsten Head**

1. Offenen Draft, Head, grüne Pflicht-CI, unabhängigen TL-PASS und
   Git-SHA der READY-Preview zu Beginn zurücklesen. Live-Alias dokumentieren.
   Nur eigene lokale Gastfixtures und die bestehende kostenlose Preview.
2. Bei 375 px und wirklich verdoppelter Schrift/Zeilenhöhe (ganze Seite)
   in beiden Themes die erste Entfernen-Bestätigung öffnen. Mit einer
   erfolglosen Suche ausblenden, Suche leeren, «Erledigt», «Alle», abbrechen,
   ausdrücklich neu öffnen. Jeweils aktivierter Filter bzw. Auslöser oder
   «Abbrechen» sichtbar, vollständig im Fenster und an beiden Kanten frei.
   Vor dem nächsten Klick nach 1 s aktives Element, Box, Scrollposition und
   Treffer oben/unten festhalten. Kein zweiter Klick oder Test-Fokus.
   Mac-WebKit gegen Chromium und die betroffenen Live-Zustände vergleichen.
3. Bei 320 px/200 % gewählten Ländernamen und Dokumentzuordnung in beiden
   Themes/Engines prüfen (CH, HR und ein langer Name). Vollständiger Text,
   reale Feldbox ≥44 × 44 px, 0 px Seitenüberlauf und freie Trefferfläche.
   Kurze Kontrolle bei normaler Schrift. Native Auswahl in beiden betroffenen
   Formularen an einer geraden Feldkante 3 px innen öffnen, einen anderen Wert
   übernehmen, erneut am anderen Rand öffnen, Auswahl ansteuern und abbrechen.
   Vorher-/Nachherwerte und sichtbares Menü belegen. Wo möglich reale
   Mac-Bedienung. Bei Blockade identischen nativen Select im selben Prozess
   vergleichen. Tab-Reihenfolge und Menübedienung einzeln beurteilen.
4. Die drei **neuen** Übergänge gezielt prüfen: nach Reisende/Dokumente
   1280 px/200 % Hell und Dunkel beim Hauptwechsel in Vorbereitung, sowie
   vom Bereichsanker Eigene Vorbereitung beim Wechsel zu Organisieren.
   Gleiche Aktion zunächst ohne Seitenwechsel als Kontrolle. Kurze
   WebKit-Live-/Preview-Gegenprobe. Zeit, alte/neue Dokument-ID, tatsächlichen
   URL-Fingerprint ohne Werte, Request-ID, Weiterleitung, Ende/Fehler,
   sichtbares Ziel und Console erfassen. Nur eindeutige Korrelationen werten.
   Schritte bei Schriftumstellung und Filterwechsel mit einem 1-s-Nachlauf
   auch für ResizeObserver belegen: 16 Meldungen auf dem alten Preview-Head
   bei 375 px/200 % ohne Zuordnung zu einem konkreten Observer, weiterhin OPEN.
5. Öffentliche `/einreise` kurz als Kontrollfläche. Aktuelle Gastfixtures
   vor Schliessen entfernen, eigene Schlüssel null und Abwesenheit der
   Auth-Cookies in jedem Testkontext bestätigen; Prozesse schliessen.
   Für diese UI-/Transportänderung ist keine weitere Dev-Identität/Testreise
   nötig. Vergangene Cleanup-Lücken sind nicht rückwirkend prüfbar.

Aktuelle und historische Ergebnisse getrennt ausgeben, mit Bildern,
Messwerten und Grenzen. Personen-Direktziel OPEN, amtliche Mischfälle,
Android/TalkBack und Unsplash weiterhin NOT_RUN, soweit nicht ausdrücklich
anders belegt. Die Ausnahme für C gilt nicht. Release 2 HOLD.

## Auftrag und unveränderte Grenzen

PO beauftragt die Korrekturen ausschliesslich im bestehenden Draft-PR
[#1337](https://github.com/Jetnity/jetnity/pull/1337), Branch
`feat/workspace-premium-redesign-d`. Ausgangsstand der Work-Abnahme:
`61461c658aba38575893d4b0da3b14dbdffd43ba`; Preview
`dpl_SQ5qP5pcVtQwoDqm4FkS3AVXBDSp`, Live
`dpl_45BwGcahorD8a7kWnjUk7A6gMbNn` auf
`f62baeb2189c516c0a87686ec9d5f4f702270478`.

Das historische Gesamtergebnis bleibt **Work-FAIL**. 20 Vergleichspaare,
0 px gemessener Seitenüberlauf und begrenzter Dev-Servernachweis waren
bestanden; zu kleine WebKit-Auswahlen, falscher Speicherhinweis und fehlender
Rückkehrfokus waren FAIL. Mac-WebKit-Tabwege blieben BLOCKED, fünf
Zugriffskontrollmeldungen und Teile der Zusatzabnahme/Cleanup-Evidence OPEN.
Diese Ergebnisse werden nicht auf einen neuen Head übertragen.

Nur Darstellung und die ausdrücklich beauftragte Bedienkorrektur;
Hell/Dunkel, Qualitätsmassstab #1264/#1278, keine Verschlechterung gegenüber
Live. Öffentliche `/einreise` bleibt unveränderte Kontrolle. Keine eigene
Vercel-Konfiguration, API-/Auth-/DB-/RLS-/Provideränderung, Migration,
Abhängigkeit oder Aktivierung. #1332 bleibt unberührt. Root ist einziger
Writer; unabhängiger TL prüft ohne Implementierungsbeitrag.

**Draft, kein Ready/Merge ohne separates PO-Go, kein manueller oder
Production-Deploy. Release 2 HOLD. Keine Kosten, keine Überwachung.
Die Ausnahme für PR C gilt nicht für D.**

## Drei konkrete UI-Korrekturen

1. `KontoArbeitsbereich` sagt im nicht verfügbaren CH–DE-Piloten nur noch:
   **«Die CH–DE-Prüfung ist derzeit nicht verfügbar.»** Die falsche pauschale
   Behauptung über nicht speicherbare Angaben entfällt. Verfügbarkeit der
   Prüfung, reguläre Speicherhandler und die serverseitigen Verträge ändern
   sich nicht. Der bestehende Vertragsfall prüft beide Verfügbarkeitszweige.
2. Die nativen Selects im Reisendeneditor und eingebetteten Einreiseformular
   erhalten im D-Scope `appearance: none` mit vorhandenem CSS-Pfeilmuster.
   Damit kann die bestehende Mindesthöhe auch die tatsächliche Feldbox
   bestimmen. Es bleiben echte Selects, Suchfilter, Optionen und Werte;
   keine eigene Popup- oder Tastaturimplementierung. Öffentliche `/einreise`
   erhält keinen D-Marker und damit auch diese Regeln nicht.
3. Beim ausdrücklichen Öffnen beginnt die Bestätigung eigener Punkte bei
   «Abbrechen». Abbruch führt
   zum zugehörigen «Entfernen»-Auslöser zurück. Beim bestätigten Entfernen
   wechselt der Fokus synchron vor Wegfall des Knopfes zum nächsten
   sichtbaren Bestandspunkt, sonst zum vorherigen oder zur Eingabe eines
   neuen Punktes. Falls diese Eingabe nicht vorhanden ist, bleibt der
   fokussierbare eigene Bereich als Rückfallziel. Empfangsbelege werden
   nicht als Bestand behandelt. Die unveränderte Lifecycle-Steuerung
   bestätigt keine Löschung vorzeitig und holt bei späterer Antwort keinen
   inzwischen anderweitig benutzten Fokus zurück.

### Ergänzung nach dem ersten Korrekturhead

Auf `53fd9f864c17a210bf6f8e0f9350393942442264` wurde ein zusätzlicher
Fokusfehler vor Work-Start bestätigt: Eine offene Bestätigung, die durch
Suche/Filter ausgeblendet und danach neu in React montiert wurde, holte
den Fokus ohne neue Öffnungsaktion zurück. Der gezielte Browsernachweis
schlug erwartungsgemäss fehl; der unabhängige TL bestätigte den Codepfad
und öffnete seinen bisherigen PASS für `53fd…` wieder.

Der Anfangsfokus reagiert deshalb nur noch auf den ausdrücklichen Übergang
von geschlossener zu geöffneter Bestätigung, nicht auf ihren erneuten Mount.
Suche, Filter, erhaltene Bestätigung und Löschauftrag bleiben unverändert.
Die bestehenden vier Fokusfälle prüfen zusätzlich Suche aus/ein und Filter
weg/zurück samt erhaltenem Nutzerfokus. Der neue Head benötigt eigene
CI/TL/READY-Gates; ein eventuelles Ergebnis der CI auf `53fd…` genügt nicht.

Der erweiterte Ablauf belegte zusätzlich in WebKit einen korrekten, aber
nach der unmittelbaren Listenänderung oberhalb des Viewports liegenden
Fokus (−90,41 bis −46,41 px). Beim Entfernen wird der Fokus deshalb ohne
vorzeitiges Scrollen gesetzt. Ein einziger folgender Frame scrollt nur bei
Bedarf und nur, wenn dasselbe verbundene Ziel im sichtbaren eigenen Bereich
weiterhin aktiv ist. Kein zweites `focus()`, kein wiederholtes Nachsteuern
und kein Scrollen bei inzwischen anderem Fokus. Das ist auf die unmittelbare
Layoutänderung begrenzt; spätere Account-Layouts und mögliche Überdeckung
durch feste Navigation bleiben im tatsächlichen Work-Nachtest zu belegen.

## Fünf Zugriffskontrollmeldungen — weiterhin OPEN

Quelle ist der von PO übermittelte Work-Protokollnachtrag, ausschliesslich
gespeicherte Belege vom 03.12.2026. E-/N-Nummern sind Arraypositionen, keine
Zeitpunkte. `_rsc`-Werte wurden von Work entfernt.

| Ereignis | Umgebung und Zustand | Zugeordnete Phase, jedoch keine eindeutige Request-Korrelation |
| --- | --- | --- |
| E63 | Live, WebKit 1280 Hell, synthetische Reise | Reisende/Dokumente, vor Schriftänderung; Dokument 200 und Fetch 200 im Abschnitt |
| E64 | Preview, WebKit 1280 Hell, gleiche Reise | Reisende/Dokumente, vor Schriftänderung; Dokument 200 im Abschnitt |
| E154 | Live, WebKit 1280 Hell, gleiche Reise | Offizielle Anforderungen, vor Schriftänderung; Dokument 200 im Abschnitt |
| E155 | Preview, WebKit 1280 Hell, gleiche Reise | Offizielle Anforderungen, vor Schriftänderung; Dokument 200 im Abschnitt |
| E197 | Preview, WebKit 375 Dunkel, `/login` | Direkter Wechsel Workspace → `/einreise`; ein Fetch `cancelled`, sechs Fetches 200 im Abschnitt, kein zugeordneter Login-Klick |

Alle fünf Meldungen betreffen `_rsc`-URLs. Der lokal installierte Next-Code
nutzt diesen Parameter für RSC-Abrufe einschliesslich verschiedener
Prefetch-Strategien. Er ist keine einmalige Request-ID. Ein fehlender
Prefetch-Header beweist ebenfalls keine Klicknavigation. Die Quellen sind
`node_modules/next/dist/esm/client/components/router-reducer/fetch-server-response.js`,
`set-cache-busting-search-param.js`, `segment-cache/cache.js` und
`app-router-headers.js` der unverändert gebundenen Next-Version.

App-Prüfung: Der Proxy schützt diese öffentlichen Zielpfade nicht mit einem
neuen D-Redirect. Die synthetische Nicht-UUID-Reise nutzt den Gastweg.
Vorhandene Next-Links zur Gastreise und zu `/login` sind mögliche Auslöser;
die öffentliche Kontrollseite enthält ebenfalls Login-Links. D ändert
weder diese Transportwege noch Auth, CSP oder Weiterleitungsregeln. Geänderte
Sichtbarkeit kann bestehendes Link-Verhalten zeitlich beeinflussen; aus dem
unveränderten Transportcode folgt deshalb kein vollständiger Nichtregressionsbeweis.

Abbruch eines alten Dokuments und ein neuer RSC-Abruf aus `/einreise` bleiben
für E197 verschiedene Kandidaten. HTTP 200 ist noch kein Nachweis eines
vollständig abgeschlossenen Streams. Später erfolgreiche Navigation und
`redirect: null` identifizieren den verursachenden Request nicht.

**Kein App-Fehler nachgewiesen, Ursache nicht abschliessend klassifiziert.**
Kein pauschales `prefetch={false}`, kein Unterdrücken von Fehlermeldungen,
keine Änderung von Schutz/CSP und keine Umwertung in PASS. Der lokale
D-Komponentenharness verwendet Router-/Link-Shims und kann die historische
Mac-/Vercel-Transportfrage nicht beantworten.

## Lokale Nachweise und Startgates

Abgeschlossene lokale Prüfung des ersten Korrekturstands `53fd9f…` am
04.12.2026, vor dem zusätzlichen Remount-Fokusbefund:

- Bestehende Speicher-/Lifecycle-Verträge **39/39 PASS**, 0 Skip.
- Vollständige D-Suite **18/18 PASS mit Quell-CSS und erneut 18/18 PASS
  mit tatsächlich gebautem CSS**, Chromium und Linux-WebKit, 0 Skip.
- Vollständiger Next-Build einschliesslich Typecheck bestanden; Lint der
  geänderten TypeScript-Dateien ohne Fehler/Warnungen. Next-Telemetrie aus.
- Dead-Code-, Export-, Abhängigkeits-, API-Schutz- und Schema-Bezugsprüfungen
  bestanden. Kein Build-/Testgate abgeschwächt, keine Abhängigkeit verändert.

Die 18er-Läufe bleiben historische Nachweise dieses Stands. Der ergänzte
Guard samt einmaliger Scrollkorrektur besteht den gezielten Browserlauf
aller **6/6 betroffenen Fälle**, 0 Skip (vier Fokusfälle in beiden Themes/
Browsern und zwei Async-Fälle). Die 39 bestehenden Verträge wurden erneut
bestanden. Vollständiger Build/Typecheck, Lint und neuer Exact-Head werden
getrennt in der PR gebunden; keine Behauptung eines neuen vollständigen
18er-Laufs. Der Zwischenstand vor der Scrollkorrektur war 4 PASS/2 FAIL;
diese Fehler wurden nicht als Plattformgrenze umgewertet.
Ein versehentlich parallel zum Neubau begonnener Build-CSS-Lauf brach schon
im Start-Hook ab, weil das Manifest während des Neubaus fehlte; keiner seiner
18 Fälle wurde ausgeführt. Er ist kein PASS. Der gezielte Nachlauf startet
erst nach dem abgeschlossenen Build; keine Änderung am Harness dafür.

Vorläufe machten lokale Prüfvoraussetzungen sichtbar: fehlende WebKit-
Bibliothek, ein Testklick ausserhalb der geraden Kante eines abgerundeten
Feldes, ein Folgeklick während nativen Fokus-Scrollens und die fehlende
Typisierung der neuen synthetischen Testbrücke. Diese Vorläufe sind keine
PASS-Nachweise; die oben genannten vollständigen Läufe erfolgten danach.
Die native Scrollbewegung wird weder abgeschaltet noch durch einen zweiten
Versuch verborgen. App-Transportfehler werden dadurch nicht klassifiziert.

Die gezielten bestehenden Speicher-/Lifecycle-Verträge werden vollständig
ausgeführt. Die D-Suite ergänzt tatsächliche native Select-Randbedienung,
Fokus nach Pointer-/Tastaturabbruch und erstem/mittlerem/letztem/einzigem
Entfernen. Eine ausdrücklich synthetische Account-Komponentenprobe mit
echtem Lifecycle hält den Auftrag offen und liefert danach Erfolg oder
Fehler: Bestand, Fehlerwahrheit, genau ein Auftrag und inzwischen benutzter
Fokus müssen erhalten bleiben. Das ist kein Dev-Datenbanknachweis.

Die Suite prüft ausserdem gebautes CSS, Reflow, 44-px-Geometrie und Kontrast
in Chromium/Linux-WebKit sowie die unveränderte öffentliche Komponentenprobe
pixelgenau in beiden Browsern/Themes. Linux-WebKit ersetzt keine Mac-Abnahme.
Der Test lässt nativen Fokus-Scroll begrenzt auslaufen und prüft dann die
aktive, ruhende Feldbox vollständig innerhalb des Viewports; er setzt
keinen Fokus und deaktiviert keine Animation. Eine Überdeckung durch feste
Kopf-/Navigationsflächen ist damit nicht ausgeschlossen und bleibt Work.

Tatsächliche lokale Ergebnisse, neuer Exact-Head, vollständige Pflicht-CI,
unabhängiger TL-Receipt und identische READY-Preview werden in der
PR-Beschreibung gebunden. Erst wenn alle Startgates belegt sind, darf der
folgende Work-Nachtest beginnen. Die vorherige grüne CI/READY/TL auf
`61461c…` genügt dafür nicht. Fehlende Preview-Variablen gehen ausschliesslich
als Auftrag an Work; kein erneutes Setzen bei bereits gültiger Branchbindung.

## Work-Nachtest — betroffene Punkte und kurze Regression

### Start

Exact-Head, Draft/offen, Pflicht-CI, TL-PASS und READY-Git-SHA frisch gegen
die PR-Beschreibung prüfen; Live-Alias ebenfalls zurücklesen. Bei Abweichung
BLOCKED melden. Aktuelle Nachtestbilder getrennt von den historischen 20
Paaren führen. Eigene identische synthetische Gastfixture pro Umgebung;
Live nur lesen beziehungsweise lokale Gastdaten verwenden. Keine bestehenden
Kontoreisen und keine Production-Schreibaktionen.

### Hinweis und Felder

- Den korrigierten CH–DE-Hinweis in der eigenen Dev-Kontoreise in Hell/Dunkel
  belegen. Reguläres Speichern und nicht verfügbare amtliche Prüfung bleiben
  getrennt; kein falsches Speicher- oder Prüfungsergebnis. Eine Kontofläche
  nicht mit einer abweichenden Live-Gastfläche als gleichwertig ausgeben.
- Reisendeneditor und eingebettetes Einreiseformular: Chromium und
  Mac-Playwright-WebKit, Hell/Dunkel, 320/375/1280 px, normale und tatsächliche
  200-%-Schrift auf der gesamten Seite einschliesslich Kopf/Navigation.
  Berechnete Schriftgrössen und numerische Zeilenhöhen vorab erfassen und
  verdoppeln, nachträglich erzeugte Texte/Fehlermeldungen einschliessen.
- Alle betroffenen nativen Selects tatsächlich mindestens 44 × 44 px messen,
  einschliesslich Dokumenttyp und Staatsbürgerschaft-Zuordnung im Editor.
  Je Formular oben/unten drei Pixel innerhalb der geraden Feldkante wirklich
  klicken, öffnen, auswählen und abbrechen; gewählten Wert, Label/Suche und
  native Tastaturfunktion belegen. Keine programmgesteuerte Auswahl als
  Pointerbeweis, kein erzwungenes Fokus-PASS.
- Kein Seitenüberlauf, verdeckter Feld-/Fokustext oder kleinere Schrift als
  Ersatz. Feld- und Fokuskontrast der betroffenen Elemente nachmessen.

### Eigene Punkte und Fokus

Erster/mittlerer/letzter/einziger eigener Eintrag: Bestätigung per Pointer
und Tastatur öffnen, sicher abbrechen, wieder öffnen und entfernen.
Abbruch kehrt zum Auslöser zurück, Entfernen zum nächsten/vorherigen Eintrag
oder zur Eingabe. Nach natürlichem Scrollende sinnvolles sichtbares Ziel,
nie BODY, verborgenes oder entferntes Element. Tab/Shift+Tab und Fokusrahmen
in beiden Themes/Browsern, schmal sowie bei 200 % prüfen.

Mit geöffneter Bestätigung einen nicht passenden Suchtext eingeben und
wieder leeren; danach per Statusfilter aus-/einblenden. Der Fokus bleibt
im benutzten Suchfeld beziehungsweise am Filter. Erst erneutes ausdrückliches
Öffnen beginnt wieder bei «Abbrechen»; keine zweite Löschaktion auslösen.

Eine eigene Dev-Antwort begrenzt verzögern, ohne Antwortkörper zu ersetzen;
währenddessen anderes Feld benutzen. Späte Antwort darf diesen Fokus nicht
zurückholen oder die inzwischen benutzte Ansicht zurückscrollen. Den
tatsächlichen Kontoweg zusätzlich nach abgeschlossenem Server-Readback/
Refresh auf sinnvollen, unverdeckten Fokus prüfen; der lokale Ein-Frame-
Nachweis deckt einen späteren Account-Layoutwechsel nicht ab.
Wenn ein natürlicher Fehler nicht sicher herstellbar ist:
Work-Fehlerfall NOT_RUN, den getrennten lokalen synthetischen Nachweis
referenzieren, keinen echten Serverfehler erfinden oder absichtlich fremde
Daten beeinflussen. Vor WebKit-Taburteilen native Kontrolle im selben
Prozess; keine Systemeinstellung ändern, kein Option-Tab als Ersatz.

### Kleiner Transportnachtest

1. WebKit 1280 Hell, Live und Preview: gleiche synthetische Gastreise,
   Reisende/Dokumente und offizielle Anforderungen **vor** der Schriftänderung.
2. WebKit Preview 375 Dunkel: Workspace → direkte Navigation `/einreise`
   wie im alten Ablauf; alte und neue Dokumente getrennt erfassen. Danach
   den vorhandenen `/login`-Link tatsächlich bedienen; Live als Kontrolle.
3. Für jeden tatsächlich gestarteten Request eigene stabile Kennung,
   Kontext-/Seiten-/Dokumentkennung, monotonen Start-/Antwort-/Ende-/Fehlerzeitpunkt,
   Methode, bereinigte URL, Art und Navigationsflag erfassen. Relevante
   RSC-/Prefetch-Header nur selektiv und bereinigt; keine Auth-/Cookiewerte.
4. Status, Content-Type, endgültige URL, Redirect-Kette und
   `requestfinished` **oder** `requestfailed` aufnehmen. `goto`-Beginn,
   `pagehide`, Hauptframe-Wechsel und Console-Ereignisse auf dieselbe
   Zeitachse legen. Console-Meldung nur bei eindeutigem Kandidaten einem
   Request zuordnen; sonst Mehrdeutigkeit dokumentieren.
5. Sichtbares Navigationsziel, Zurück/Vorwärts und exakt einen begrenzten
   1-s-Nachlauf je kritischem Schritt belegen; danach beenden. RSC-/Login-
   und Gastreiseabrufe nicht durch die Teststeuerung sperren. Andere
   notwendige Testblockierungen und spätere Kontextschliessung gesondert
   protokollieren. Bei Reproduktion eine kleine Chromium-Gegenprobe.

Nicht wieder aufgetreten ist nur NOT_REPRODUCED im neuen Lauf, keine
rückwirkende Erklärung oder PASS der fünf historischen Meldungen. Bei
eindeutigem App-/Navigationsfehler FAIL mit Beleg; Korrektur weiter im selben
PR. Ohne eindeutige Klassifikation bleibt der betreffende Punkt OPEN.

### Kurze Regression und bekannte Grenzen

Neue Live-/Preview-Belege nur für betroffene Zustände. Vier
Vorbereitungsbereiche, Bereichsanker/Personen-Direktziel, Validierung,
Ergebnisverwerfen bei Land-/Passwechsel, kein automatischer Prüfstart,
Reload/Zurück/Vorwärts kurz prüfen. Persönliches Häkchen ist keine amtliche
Bestätigung; fehlende/veraltete Angaben und strengere Einzelangaben bleiben
sichtbar. Öffentliche `/einreise` in beiden Themes/Browsern als Kontrolle,
Übersicht/Organisieren kurz unverändert bestätigen. Nicht verfügbare
amtliche Mischzustände nicht durch erfundene Antworten ersetzen.

ResizeObserver mit tatsächlichem Schritt und 1-s-Nachlauf getrennt
protokollieren. Bestehende Mac-WebKit-Tabgrenze, übrige offene Fokus-/Kanten-,
Dialog-/Direktlinknachweise und amtliche NOT_RUN-Fälle bleiben mit Umfang
sichtbar, soweit dieser begrenzte Nachtest sie nicht tatsächlich klärt.
Keine Übertragung der C-Ausnahme und keine stillschweigende Work-Freigabe.
Android/TalkBack und Unsplash NOT_RUN gemäss PO; echte Safari-/Geräte- und
Screenreaderabnahme nicht aus Browseremulation ableiten.

### Begrenzter Dev-Nachweis und vollständiges Cleanup

Nur `yfvbxvijcorffwxbxahl / develop`, genau eine neue eigene synthetische
Identität U und eine UI-Testreise T. Bereits zugelassener Auth-Admin-Kanal
ausschliesslich für U-Neuanlage/Löschung; normale eigene Sitzung und
öffentlicher App-Key für Reise-Writes/Readbacks. Keine Kontoübernahme,
administrative App-Rolle, echte Personendaten, E-Mail oder Profilanlage.

Eigenen Vorbereitungspunkt/Titel/Status und synthetische Länder-/Dokument-
Zuordnung über Produkt-UI speichern. Frischer unabhängiger Server-Readback
und zweiter anfangs leerer Kontext müssen die konkreten Werte/IDs bestätigen.
Nur tatsächlich vorhandene Planpunkte zählen; kein künstlicher Nichtleer-PASS.

Cleanup: eigene T über UI löschen, frische Nullzeilen für T und zuvor erfasste
Kind-IDs unter eigener Sitzung belegen. **Beide eigenen Sitzungen vor der
Löschung von U abmelden**; Logout-Status korrekt ausweisen, 403 nicht als
Erfolg zählen. Eigene Gastfixtures und Test-/Sitzungsschlüssel in allen
isolierten Kontexten entfernen und vor Schliessung ausdrücklich
`getItem(key) === null` beziehungsweise Cookie-Abwesenheit bestätigen,
ohne Werte auszugeben. Danach genau U löschen, Abwesenheit bestätigen und
Kontexte/Prüfprozesse schliessen. Keine Behauptung eines ungeprüften
Gesamtbestands. Der historische Cleanup-OPEN bleibt historisch OPEN.

### Rückgabe

Je Befund PASS/FAIL/BLOCKED/OPEN/NOT_RUN, neue Messwerte und aktuelle Bilder,
Request-Zuordnung, Fehlerjournal, Dev-/Cleanup-Belege und Aussagegrenzen
getrennt melden. Gesamturteil nicht aus lokalen Tests oder grüner CI ableiten.
Kein Ready, Merge, Deploy, Konfigurationswechsel oder neuer PR.
**Release 2 HOLD.**
