# FLUG-INLINE-P2 — Flugresultate mit einem Seiten-Scroll

Stand: 29.12.2026  
Branch: `fix/flug-inline-p2-20261229`  
Ausgangsbasis: `b57665063c86276e96be688cab128971c78c5417`  
Aktueller `main` im Branch: `ee7178548b9050a7a081b6b765362a6af8ee3309` (AIRALO-P1 #1420, regulärer Merge)  
Priorität: P1 · Budget: CHF 0  
Status: Umsetzung zur unabhängigen TL-Abnahme. Kein Ready, kein Merge, kein Deploy.

## Auftrag

Nach ausdrücklicher Suche müssen die eingebetteten Flugangebote im normalen Seitenfluss stehen. Ein zweites vertikales Scrollfenster und abgeschnittene Ergebnisse oder Filter sind der vom Product Owner abgelehnte Zustand aus PR #1418.

Sasa verzichtet auf eine eigene Sichtabnahme vor Production. Die TL-Abnahme mit echten Ergebnisnachweisen (F33) bleibt verbindlich.

Zusatz FLUG-P2-QA-STABILITÄT-1: Ursache klären, warum `lib/trips/flug-inline-p1.browser.test.ts` im Fall «chromium: Premium Economy und First Class im geladenen Ergebnis» in der GitHub-CI `#angebot-stand` nach «Angebot öffnen» teils hidden lässt. Premium Economy und First Class bleiben vollständig geprüft. Keine entfernten Assertions, keine Skip-Logik, keine pauschale Timeout-Erhöhung.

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

App und Widget-Host müssen gemeinsam freigegeben werden. Ein älterer Host ohne Höhenmeldung erfüllt den Vertrag nicht. Diese Freigabe ist nicht Teil dieses Drafts.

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

### Korrektur ohne Abschwächung

Nach «Suchen», «Aktualisieren» und «Erneut laden» wartet der Test zuerst auf die Ladefläche dieses Laufs. Danach auf die aktuelle iframe-src und Kabinenkennung, Frame-Load und Frame-URL, Überschrift und Kabine, `data-flug-hoehe`, Ende von `data-flug-phase`, Laden und Overlay weg. Erst dann folgt der sichtbare Knopf «Angebot öffnen», der Klick und das sichtbare `#angebot-stand`.

Die Kabinenfälle Premium Economy und First Class bleiben vollständig. Alle bisherigen Assertions bleiben. Der Standard-Timeout bleibt 30000 ms. Es gibt keine Skip-Logik und keinen Retry. `context.setDefaultTimeout(30_000)` entspricht dem bisherigen Playwright-Standard.

Die P2-Sichtmatrix bleibt hinter `FLUG_INLINE_P2_VISUAL=1`.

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

Simulation und echte Anbieterprüfung sind getrennt. Die Werkbank fängt den Anbieterrahmen ab. Die echte Prüfung nutzt den lokalen Widget-Host und die freigegebene Travelpayouts-Widget-Nutzung.

## Tests

Nach dem regulären Merge von `main` `ee7178548b9050a7a081b6b765362a6af8ee3309`, ohne Retry:

- Fall «Premium Economy und First Class»: 5/5 PASS
- Derselbe Fall unter vier CPU-Lastprozessen: 5/5 PASS
- Volle P1-Suite Chromium unter derselben Last: 6/6 PASS
- P1+P2 Chromium: 9/9 PASS
- P1+P2 Chromium und Playwright-WebKit: 18/18 PASS
- Organisieren-Bedienung Chromium: 8/8 PASS
- AIRALO-P1 Browser Chromium: 26/26 PASS
- Travelpayouts `suche.test.ts`, `rahmen.test.ts`, `bootstrap.test.ts` plus die drei Hinweis-Assertions: 34/34 PASS
- `typecheck`: PASS
- `lint`: 0 Fehler, 228 bestehende Warnungen
- `check:exports`, `check:dead`, `check:deps`, `check:api-schutz`, `check:schema-bezug`: PASS
- Production-Build: PASS (`NODE_OPTIONS=--max-old-space-size=6144 npm run build`, Exit 0)

Drei bestehende Tests ausserhalb des genannten Schreibkorridors prüften den ersetzten Hinweiswortlaut bzw. die alte Lage unter der Suchkarte. Ohne diese Anpassung wäre F35 nicht grün. Geändert sind nur die betroffenen Assertions:

- `lib/trips/angebot-buchung-anzeige.test.ts`
- `lib/trips/organisieren/navigation-eigene-reise.test.ts`
- `lib/providers/discovercars/affiliate/links.test.ts`

`docs/ACTIVE_WORK_STATUS.md` ist wegen der Fortschreibungspflicht ergänzt.

Main-CI #5492 auf `ee717854` ist SUCCESS. Die Exact-Head-CI dieses Drafts steht im PR, sobald der Head gepusht ist.

## Grenzen

- Live-Host `https://jetnity-flight-widget.vercel.app` erlaubt das Einbetten nur von den freigegebenen Jetnity-Origins. Die echte lokale Prüfung läuft deshalb gegen den lokalen Widget-Host mit demselben Widget.
- Der Widget-Host in Production ist unverändert, bis Release & Production App und Host gemeinsam freigibt.
- Physisches iPhone/Safari ist nicht Teil dieses Nachweises. Playwright-WebKit ist kein natives Safari.
- Keine ENV-, DNS-, Vercel-, Production-, Datenbank- oder Auth-Änderung.
- `ARCHITECTURE.md` und `DECISIONS.md` sind im genannten Schreibkorridor nicht enthalten. Der Höhenvertrag steht in diesem Bericht und in `widgets/travelpayouts/README.md`.

## Nächster Schritt

STOP zur unabhängigen TL-Exact-Head-Abnahme. Kein Ready, kein Merge.
