# FLUG-INLINE-P2 — Flugresultate mit einem Seiten-Scroll

Stand: 29.12.2026  
Branch: `fix/flug-inline-p2-20261229`  
PR: #1422, Draft  
Ausgangsbasis: `b57665063c86276e96be688cab128971c78c5417`  
Aktueller `main` im Branch: `a654eccc7c0de0d5d498e8be42dba3d7546909a3` (SYNC-1, regulärer Merge nach R1)  
Priorität: P1 · Budget: CHF 0  
Status: FLUG-INLINE-P2-R2 zur unabhängigen TL-Nachabnahme. Kein Ready, kein Merge, kein Deploy.

## Auftrag

Nach ausdrücklicher Suche müssen die eingebetteten Flugangebote im normalen Seitenfluss stehen. Ein zweites vertikales Scrollfenster und abgeschnittene Ergebnisse oder Filter sind der vom Product Owner abgelehnte Zustand aus PR #1418.

Sasa verzichtet auf eine eigene Sichtabnahme vor Production. Die TL-Abnahme mit echten Ergebnisnachweisen (F33) bleibt verbindlich.

Zusatz FLUG-P2-QA-STABILITÄT-1: Ursache klären, warum `lib/trips/flug-inline-p1.browser.test.ts` im Fall «chromium: Premium Economy und First Class im geladenen Ergebnis» in der GitHub-CI `#angebot-stand` nach «Angebot öffnen» teils hidden lässt. Premium Economy und First Class bleiben vollständig geprüft. Keine entfernten Assertions, keine Skip-Logik, keine pauschale Timeout-Erhöhung.

FLUG-INLINE-P2-R1: die drei TL-Pflichtbefunde aus CI #5493 vollständig beheben. Keine Erweiterung des Funktionsumfangs. Ausgangs-Head `ceb4ab01fda7a9b9f0ec158634c4f6793df9cbe2`, Tree `d1a35308f19f1fd5827db15230b5ba267aa637db`.

## F21 Ursachenbeweis

Mit vollständig geladenen echten Anbieterangeboten, lokalem Widget-Host und der bisherigen Rahmenhöhe:

| Messung | Wert |
| --- | --- |
| iframe-Höhe | 650 px |
| Inhaltshöhe im Rahmen | 2433 px |
| innerer `window.scrollY` nach Scrollversuch | 800 |
| Seitenscroll | 0 |
| letztes sichtbares Angebot im 650-px-Rahmen | nein, `lastTop` 1417 |

Der Anbieter erzwingt keinen eigenen unveränderbaren Scrollbereich. `html`/`body` und die Shadow-Root-Inhalte liegen im Dokumentfluss. Der innere Scroll entsteht, weil der iframe kürzer ist als der Inhalt. Die STOP-Bedingung ist nicht eingetreten.

Vorher-Nachweise: `/opt/cursor/artifacts/flug-inline-p2/f21-vorher/`.

## Umsetzung

Der isolierte Widget-Host misst die gerenderte Inhaltshöhe, einschliesslich offener Shadow Roots, und sendet nur `{ type, status: "hoehe", hoehe, seq }` an die genaue Parent-Origin. Jetnity prüft Source, Origin, ganzzahlige Höhe von 80 bis 20000 und eine steigende Sequenz. Ungültige oder veraltete Nachrichten bleiben wirkungslos. Fehlt nach `bereit` eine brauchbare Höhe, erscheint ein eigener Resize-Ausfall und der abgeschnittene Rahmen wird entfernt.

Die feste CSS-Höhe `clamp(650px, 78svh, 950px)` und die mobile `75svh`/`min-height: 580px` sind entfernt. Bis zur ersten gültigen Höhe bleibt nur eine Ladehöhe von 360 px.

`bootstrap.js` akzeptiert Economy, Premium Economy, Business und First Class (`[wcf]?`). Unbekannte Kabinenkürzel bleiben abgelehnt.

Die bisherige Organisieren-Hinweiszeile ist aus den fünf Suchabschnitten entfernt. Bei der Suchüberschrift steht genau: `Partnerangebote · Jetnity kann Provision erhalten.` Keine Hinweiskarte, keine Trennlinie. AGB, Datenschutz und Buchungsstatus-Hinweise sind unverändert.

App und Widget-Host müssen gemeinsam freigegeben werden. Ein älterer Host ohne Höhenmeldung erfüllt den Vertrag nicht. Ein isolierter App-Deploy mit dem alten Widget-Host ist nicht freigegeben. Diese Freigabe ist nicht Teil dieses Drafts.

## CI-Stabilität der Browsertests

### Beobachteter CI-Fehler

Auf PR #1420, Lauf 52411203171, Job mit `lib/trips/flug-inline-p1.browser.test.ts`:

- Fall: `chromium: Premium Economy und First Class im geladenen Ergebnis`
- Dauer: 31549 ms
- Fehler: `locator.waitFor: Timeout 30000ms exceeded`
- Wartete auf sichtbares «Angebot gewählt»
- 64-mal: `locator resolved to hidden <p hidden="" id="angebot-stand">`
- Stack: `angebotBedienen` nach den Kabinen- und src-Assertions
- Tests 1–3 und 5–6 desselben Laufs: PASS
- Der Klick auf «Angebot öffnen» war zurückgekehrt; der Timeout lag in der anschliessenden Sichtprüfung
- Spätere AIRALO-Läufe mit demselben unveränderten P1-Test waren grün. Der Fehler ist intermittierend.
- Zusätzlich fehlte auf jenem Runner das Playwright-WebKit-Binary. Das brach den AIRALO-Harness. `MOTOREN` bleibt Chromium, solange `ORGANISIEREN_WEBKIT` nicht `1` ist.

Lokal war der unveränderte Originalfall wiederholt grün, auch unter fünf parallelen Wellen mit Bedienung und AIRALO.

### Was die Originalprüfung zuliess

Der Originaltest wartete nur auf irgendeinen `iframe.flug-frame`, die für alle Kabinen gleiche Überschrift «Synthetische Flugangebote» und darauf, dass «Flugsuche wird geöffnet …» hidden ist. `waitFor({ state: 'hidden' })` ist auch dann erfüllt, wenn der Ladeplatzhalter fehlt.

Nach Premium Economy ist First Class ein Remount über `key={url:lauf}`. Direkt nach «Aktualisieren» kann noch der vorherige Premium-Rahmen stehen: gleiche Überschrift, Laden bereits hidden, Overlay weg, `#angebot-stand` vom Premium-Klick bereits sichtbar. Die Kabinenprüfung `innerText` liefert in diesem Fenster sofort «Premium Economy» und würde den First-Class-Fall mit einer Assertion beenden. Der CI-Fehler lag jedoch in `angebotBedienen`, nachdem Kabine und src bereits First Class bzw. `f` bestätigt hatten.

Lokal gemessen nach First-Class-«Aktualisieren»:

| Zeitpunkt | iframe-src | Laden | Overlay |
| --- | --- | --- | --- |
| t = 0 | noch Premium `…w2` | hidden | weg |
| t = 282 ms | First Class `…f2` | sichtbar | sichtbar |
| t = 376 ms | First Class `…f2` | hidden | weg |

Wenn der Playwright-Klick auf «Aktualisieren» lokal erst nach Remount-Beginn zurückkehrte, warteten die alten Checks auf den neuen Rahmen. Deshalb war der Originalfall lokal wiederholt grün.

### Initialisierung, Laden, Rahmen, Interaktion

- Initialisierung: Der Ersatzrahmen setzt den Klick-Listener und meldet danach `bereit`. Mit 250 ms Skriptverzögerung war die Überschrift sichtbar, der Listener noch `0`, das Laden noch sichtbar.
- Ladezustand: Solange `phase === 'laedt'`, liegt die Ladefläche über dem iframe. Playwright kann den Angebotsknopf dann nicht klicken. Ein Klickversuch bei 1500 ms Skriptverzögerung timeoutete; der CI-Klick timeoutete nicht. «Klick vor dem Skript» ist deshalb nicht als alleinige CI-Ursache belegt.
- Rahmenbereitschaft: First-Class-Kabinentext kann sichtbar sein, während der Listener noch `0` ist und das Overlay noch liegt. Die Originalprüfung band weder aktuelle src/Kabine noch Frame-URL noch `data-flug-hoehe`.
- Angebotsinteraktion: `frameLocator` und `getByText('Angebot gewählt')` treffen den jeweils aktuellen iframe. Bleibt `#angebot-stand` 30 s `hidden`, hat der bediente aktuelle Rahmen den Stand nicht geöffnet, oder ein neuer Rahmen hat den geöffneten Stand ersetzt.

Die CI-Spur beweist den Timeout auf dem hidden Stand nach zurückgekehrtem Klick. Die genaue Verschachtelung auf dem Runner ist lokal nicht als einzelner Lauf nachgestellt. Belegt ist das stale Bereitschaftsfenster nach dem Kabinenwechsel und dass die Originalprüfung dieses Fenster nicht an den aktuellen Suchlauf band.

## CI #5493 auf ceb4ab01f

Lauf 52436949232, historisch rot, bleibt erhalten.

- Official-Truth S1–S4: `docs/ACTIVE_WORK_STATUS.md` hatte Blob `2dbf8fd7…` statt Pin `90bb112f8006faf5285d51b9fcfeb2183556beb8`.
- P1-Fall «Flugsuche lädt den Rahmen erst nach «Suchen» und bleibt im Seitenfluss»: Timeout, weil `ladenBeginn()` nur auf sichtbares Overlay wartete. Ein schneller Lauf kann das Overlay schon wieder entfernt haben.
- Bedienung `chromium-390x844-light-100-fluege`: Suche beginnt erst bei `798.46875px`. Grenze ist `oben + 60 <= 844`, also 784 px. Dieselbe CI-Schriftmetrik ist lokal mit DejaVu Sans reproduziert.

## FLUG-INLINE-P2-R1

### R1.1 Schutzkorridor

`docs/ACTIVE_WORK_STATUS.md` ist bytegleich auf Main-Blob `90bb112f8006faf5285d51b9fcfeb2183556beb8` zurückgesetzt. Fortschritt steht nur in diesem Bericht. Die vier Official-Truth-Schutztests und ihre Hash-Pins sind unverändert.

### R1.2 Browserstabilität

`ladenBeginn()` in P1 und P2 markiert den vorherigen iframe und akzeptiert danach die Ladefläche dieses Laufs oder einen ersetzten Rahmen. Das gilt auch bei gleicher URL, weil «Aktualisieren» über `key={url:lauf}` und «Erneut laden» über `versuch` den iframe ersetzen. Ein fertiger Schnelllauf verpasst die Warte nicht mehr.

`bereitWarten` verlangt weiter aktuelle src/Kabine, Frame-Load und Frame-URL, Überschrift, `data-flug-hoehe`, Ende von Ladephase, Laden und Overlay. Angebotsschaltflächen werden erst danach bedient. Economy, Premium Economy, Business und First Class, Fehler, Aktualisierung, Wiederholung, Datenschutz und Tastatur bleiben geprüft. Timeout bleibt 30000 ms. Kein Skip, kein Retry, keine abgeschwächte Assertion.

Schneller Standardlauf 40 ms und kontrolliert langsamer Lauf 26 s sind getrennt nachgewiesen.

### R1.3 Mobile Darstellung

Der kompakte Hinweis bleibt unmittelbar nach der Suchüberschrift. Die Karte hat keinen zusätzlichen oberen Abstand mehr. Wortlaut unverändert: `Partnerangebote · Jetnity kann Provision erhalten.`

390 × 844 px, erstes Suchfeld `.sl`:

| Schrift | vorher | nachher | Grenze |
| --- | --- | --- | --- |
| Standard lokal | 678.140625 | 658.140625 | 784 |
| DejaVu Sans, CI-nah | 798.46875 | 778.46875 | 784 |

Die Bedienungsmatrix einschliesslich 200 % Schrift ist unverändert. Messbedingungen des Bedienungstests sind unverändert.

Vorher/Nachher: `/opt/cursor/artifacts/flug-inline-p2/r1/vorher/` und `/opt/cursor/artifacts/flug-inline-p2/r1/nachher-final/`.

### Höhenkappe 20000 px

Vorher klemmte `bootstrap.js` eine gemessene Inhaltshöhe über 20000 still auf 20000. Probe mit 21000 px Inhalt: Host meldete `hoehe: 20000`, kein Fehler. Der Parent akzeptierte 20000 als gültig. `.flug-frame { overflow: hidden }` hätte den Rest abgeschnitten. Eine gültige Höhenmeldung allein war deshalb kein Nachweis für vollständig sichtbare Angebote.

Jetzt sendet der Host keine nach unten geklemmte Höhe. Liegt die Messung über 20000, meldet er `fehler` und stoppt. Eine sonst gültige Höhenmeldung über 20000 lässt Jetnity den Resize-Ausfall zeigen und den Rahmen entfernen. Echte F33-Höhen lagen bei etwa 2396–2614 px, weit unter der Kappe.

Nachweise: `/opt/cursor/artifacts/flug-inline-p2/r1/hoehe-kappe/vorher-kappe.json` und `nachher-kappe.json`.

## FLUG-INLINE-P2-SYNC-1

Nach R1 Exact-Head-CI #5496 / 52447295098 auf `85f5bee404e08c36bf62975d4ca11185b2a6cf40` wurde `main` `a654eccc7c0de0d5d498e8be42dba3d7546909a3` per regulärem Merge-Commit übernommen. Head danach: `b5767d1215179fcbe325033fb395a99f2462c083`, Tree `ec7f9b3d4fc736cf3d7c42676819e40897c0132d`. Exact-Head-CI #5497 / 52451259903 war 14/14 grün. TL: SYNC-1 PASS. Die Gesamtabnahme blieb CHANGES REQUIRED wegen P1-R2.1.

## FLUG-INLINE-P2-R2

Ausgangs-Head: `b5767d1215179fcbe325033fb395a99f2462c083`.  
Befund P1-R2.1: `flugRahmenHoeheUeberlauf` wurde vor der Sequenzprüfung ausgewertet. Eine veraltete oder doppelte Höhenmeldung über 20000 px konnte einen geladenen Ergebnisrahmen entfernen. Das widerspricht dem Vertrag «Ungültige oder veraltete Nachrichten bleiben wirkungslos.»

Korrektur: Jede Höhenmeldung, unabhängig von der Höhe, prüft dieselbe steigende Sequenz. `seq <= letzteSeq` bleibt wirkungslos. Ein aktueller gültiger Überlauf führt weiter zu `hoehe-fehler` und entfernt den Rahmen. Origin-, Source-, Datenschutz- und Höhenprüfungen bleiben unverändert. Layout und Widget-Host bleiben unverändert.

Vorher: der neue Unit-Fall «stale or duplicate overflow heights leave a loaded result frame unchanged» schlug fehl, weil der Rahmen entfernt wurde. Der P2-Browserfall mit veraltetem Überlauf `seq: 1` entfernte den geladenen Rahmen ebenfalls. Nachher: dieselben Fälle bleiben grün. Ein aktueller Überlauf mit steigender Sequenz entfernt den Rahmen weiter.

Nachweise: `/opt/cursor/artifacts/flug-inline-p2/r2/`.

## Nachweise

Echte Anbieterprüfung, getrennt von der Simulation, mit synthetischer Suche ZRH→BKK, 15.01.2027, 2 Personen, Economy, CHF. Keine Buchung, kein Production-Konto.

Nach dem Fix, nach Einschwingen der Höhe:

| Lauf | iframe | Inhalt | innerer Scroll | letztes Angebot nach Seitenscroll |
| --- | --- | --- | --- | --- |
| Chromium 1280 | 2396 | 2396 | `scrollY` 0 | sichtbar |
| Chromium 390 | 2559 | 2559 | `scrollY` 0 | sichtbar |
| WebKit 1280 | 2471 | 2471 | `scrollY` 0 | sichtbar |
| WebKit 390 | 2614 | 2614 | `scrollY` 0 | sichtbar |

Filter «Direkt» in Chromium 1280: Höhe 2434 → 1137. Mobile Filter öffnen über «Mehr» und bleiben im Seitenfluss. Alle vier Kabinen werden vom Host angenommen; `x` wird abgelehnt.

Nachher-Nachweise: `/opt/cursor/artifacts/flug-inline-p2/f33-nachher/`.  
Responsive Simulationsmatrix Chromium und WebKit, 1440/1280/768/390/375, hell und dunkel: `/opt/cursor/artifacts/flug-inline-p2/f32/`.  
QA-Stabilität: `/opt/cursor/artifacts/flug-inline-p2/qa-stabilitaet/` und `/opt/cursor/artifacts/flug-inline-p2/p1-race/`.  
R1: `/opt/cursor/artifacts/flug-inline-p2/r1/`.  
R2: `/opt/cursor/artifacts/flug-inline-p2/r2/`. Die visuelle Messkampagne wurde nicht wiederholt, weil Layout und Widget-Host unverändert sind.

Simulation und echte Anbieterprüfung sind getrennt. Die Werkbank fängt den Anbieterrahmen ab. Die echte Prüfung nutzt den lokalen Widget-Host und die freigegebene Travelpayouts-Widget-Nutzung.

## Tests

R2 lokal, ohne Retry, ohne weiteren Main-Sync:

- `rahmen.test.ts` vorher: 4/5, neuer Stale-Überlauf-Fall FAIL, weil der geladene Rahmen entfernt wurde
- `rahmen.test.ts` nachher: 5/5 PASS
- Travelpayouts `suche.test.ts`, `rahmen.test.ts`, `bootstrap.test.ts`: 19/19 PASS
- P2-Browserfall «ungültige Höhen» vorher Chromium: FAIL, veralteter Überlauf entfernte den Rahmen
- P1+P2 Chromium: 9/9 PASS
- P1+P2 Chromium und Playwright-WebKit: 18/18 PASS
- `typecheck`: PASS
- ESLint der geänderten Code-Dateien: PASS
- `docs/ACTIVE_WORK_STATUS.md` Blob unverändert `90bb112f8006faf5285d51b9fcfeb2183556beb8`

R1 lokal, ohne Retry, ohne Main-Sync auf `a654eccc`:

- Official-Truth S1 10/10, S2 16/16, S3 12/12, S4 18/18 PASS. `docs/ACTIVE_WORK_STATUS.md` Blob `90bb112f8006faf5285d51b9fcfeb2183556beb8`.
- Fall «Flugsuche lädt den Rahmen erst nach «Suchen»»: 5/5 PASS normal, 5/5 PASS unter vier CPU-Lastprozessen
- Fall «Premium Economy und First Class»: 5/5 PASS normal, 5/5 PASS unter derselben Last
- Volle P1-Suite Chromium unter Last: 6/6 PASS
- Schneller Lauf PASS, kontrolliert langsamer Lauf PASS
- P1+P2 Chromium: 9/9 PASS
- P1+P2 Chromium und Playwright-WebKit: 18/18 PASS
- Organisieren-Bedienung Chromium: 8/8 PASS
- AIRALO-P1 Browser Chromium: 26/26 PASS, Zustand `PREPARED_DISABLED`
- Travelpayouts `suche.test.ts`, `rahmen.test.ts`, `bootstrap.test.ts` plus Hinweis- und AIRALO-Vertragstests: PASS
- `typecheck`: PASS
- `lint`: 0 Fehler, 228 bestehende Warnungen nach Entfernen der temporären Messskripte
- `check:exports`, `check:dead`, `check:deps`, `check:api-schutz`, `check:schema-bezug`: PASS
- Production-Build: PASS (`NODE_OPTIONS=--max-old-space-size=6144 npm run build`, Exit 0)

Drei bestehende Tests ausserhalb des genannten Schreibkorridors prüften den ersetzten Hinweiswortlaut bzw. die alte Lage unter der Suchkarte. Ohne diese Anpassung wäre F35 nicht grün. Geändert sind nur die betroffenen Assertions, in R1 unverändert:

- `lib/trips/angebot-buchung-anzeige.test.ts`
- `lib/trips/organisieren/navigation-eigene-reise.test.ts`
- `lib/providers/discovercars/affiliate/links.test.ts`

`docs/ACTIVE_WORK_STATUS.md` ist in R1 nicht fortgeschrieben. R2 schreibt den Statuspin ebenfalls nicht fort.

Main-CI #5495 auf `a654eccc` war SUCCESS. SYNC-1 Exact-Head-CI #5497 auf `b5767d12` war SUCCESS. Die Exact-Head-CI des R2-Heads steht im PR, sobald der Head gepusht ist. Historischer roter Lauf #5493 bleibt erhalten.

## Grenzen

- Live-Host `https://jetnity-flight-widget.vercel.app` erlaubt das Einbetten nur von den freigegebenen Jetnity-Origins. Die echte lokale Prüfung läuft deshalb gegen den lokalen Widget-Host mit demselben Widget.
- Der Widget-Host in Production ist unverändert, bis Release & Production App und Host gemeinsam freigibt.
- Physisches iPhone/Safari ist nicht Teil dieses Nachweises. Playwright-WebKit ist kein natives Safari.
- Keine ENV-, DNS-, Vercel-, Production-, Datenbank- oder Auth-Änderung.
- `ARCHITECTURE.md` und `DECISIONS.md` sind im genannten Schreibkorridor nicht enthalten. Der Höhenvertrag steht in diesem Bericht und in `widgets/travelpayouts/README.md`.
- Kein weiterer Main-Sync ohne neue Freigabe.
- R2 ändert nur Sequenzprüfung, zugehörige Tests und diesen Bericht.

## Nächster Schritt

STOP zur unabhängigen TL-Exact-Head-Nachabnahme von R2. Kein Ready, kein Merge, kein Deploy.
