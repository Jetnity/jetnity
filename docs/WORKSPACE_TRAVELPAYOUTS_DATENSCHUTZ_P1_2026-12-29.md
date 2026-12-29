# TRAVELPAYOUTS-DATENSCHUTZ-P1 – Datenschutzerklärung zur Travelpayouts-Flugsuche

Stand: 29. Dezember 2026  
Auftrag: «Jetnity Arbeitsplan Update 15», TRAVELPAYOUTS-DATENSCHUTZ-P1 und TRAVELPAYOUTS-DATENSCHUTZ-P1-SYNC-1  
Zustand: Draft, technische Release-Pflichtprüfung, keine juristische Abschlussbestätigung  
Branch: `docs/travelpayouts-datenschutz-p1-20261229`  
TL-abgenommener Ausgangs-Head: `77bf2d7f4c2d4db30212e2bd4e5c82bab5882915`  
Freigegebene Main-Basis: `83c2d7157b86b20e92d4821286c991a5f0f45b82`  
Kosten: CHF 0  
Ready/Merge/Deploy: nein

`docs/ACTIVE_WORK_STATUS.md` bleibt bytegleich (`90bb112f8006faf5285d51b9fcfeb2183556beb8`), weil der Schreibkorridor diese Datei nicht erlaubt. Dieser Bericht ist der persistierte Arbeitsstand dieses Slices.

## Ziel

Die Datenschutzerklärung bildet die tatsächliche Travelpayouts-Flugsuche und den getrennten Widget-Host ab. Keine Änderung an der Flugsuche, keine Provider-Aktivierung, keine neuen Verträge.

## Schreibkorridor

Gegenüber `main` `83c2d7157b86b20e92d4821286c991a5f0f45b82` dürfen nur diese Pfade geändert oder angelegt werden:

- `app/(public)/privacy/page.tsx`
- `lib/legal/travelpayouts-datenschutz-p1/`
- `docs/WORKSPACE_TRAVELPAYOUTS_DATENSCHUTZ_P1_2026-12-29.md`

Flugsuche, Widgets, Provider, `docs/ACTIVE_WORK_STATUS.md` und die 18 Dateien von FLUG-INLINE-P2 bleiben unverändert gegenüber `main`.

## Main-Sync

Nach technischem TL-PASS für `77bf2d7f4c2d4db30212e2bd4e5c82bab5882915` wurde `main` `83c2d7157b86b20e92d4821286c991a5f0f45b82` mit `git merge --no-ff` übernommen. Kein Rebase, kein Squash, kein Force-Push.

Die 18 FLUG-INLINE-P2-Dateien sind bytegleich zu diesem `main`:

- `components/trips/LeistungsStatus.tsx`
- `components/trips/organisieren/Suchabschnitt.tsx`
- `components/trips/organisieren/fluege/Flugergebnisse.tsx`
- `components/trips/organisieren/fluege/flugsuche.css`
- `docs/WORKSPACE_FLUG_INLINE_P2_2026-12-29.md`
- `lib/providers/discovercars/affiliate/links.test.ts`
- `lib/providers/travelpayouts/bootstrap.test.ts`
- `lib/providers/travelpayouts/rahmen.test.ts`
- `lib/providers/travelpayouts/rahmen.ts`
- `lib/providers/travelpayouts/suche.test.ts`
- `lib/trips/angebot-buchung-anzeige.test.ts`
- `lib/trips/flug-inline-p1.browser.test.ts`
- `lib/trips/flug-inline-p2.browser.test.ts`
- `lib/trips/organisieren/navigation-eigene-reise.test.ts`
- `widgets/travelpayouts/README.md`
- `widgets/travelpayouts/bootstrap.js`
- `widgets/travelpayouts/index.html`
- `widgets/travelpayouts/style.css`

## Beobachteter Code-Stand

Die folgenden Aussagen stammen aus dem Arbeitsbaum nach dem Main-Sync auf `83c2d7157b86b20e92d4821286c991a5f0f45b82`.

### Ladezeitpunkt

- `components/trips/organisieren/Flugsuche.tsx` zeigt die native Suche. Der Anbieterrahmen entsteht erst, wenn `Flugvergleich` einen Suchauftrag setzt.
- `components/trips/organisieren/fluege/Flugvergleich.tsx` setzt den Auftrag bei «Suchen» bzw. «Aktualisieren».
- `components/trips/organisieren/fluege/Flugergebnisse.tsx` lädt den Rahmen über `flugRahmen` und bietet «Erneut laden».
- Das Öffnen der Reise oder des Flugreiters lädt den Rahmen nicht.
- `components/trips/organisieren/Organisieren.tsx` hält einen besuchten Flugreiter gemountet und blendet ihn mit `hidden` aus. Ein bereits geladener Rahmen kann beim Reiterwechsel bestehen bleiben.

### Übermittelte Suchdaten

`lib/providers/travelpayouts/suche.ts` setzt auf dem getrennten Widget-Ursprung nur:

- `flightSearch`: Flughäfen, Flugtermine ohne Jahr, Kabinenkürzel, Erwachsene, Kinder, Babys
- `origin_airports` und `destination_airports`: `0` oder `0,1`

Kabinenkürzel in `FLUG_KABINE_CODE`: Economy ohne Präfix, Premium Economy `w`, Business `c`, First Class `f`.

Nicht übergeben werden Reise-IDs, Namen, Budgets, Notizen, gespeicherte Buchungen und Kontodaten. `widgets/travelpayouts/bootstrap.js` akzeptiert nur diese drei Query-Schlüssel und lädt danach `https://tpwgts.com/wl_web/main.js?wl_id=24468`.

### Kabinenprüfung im Bootstrap

Auf dem aktuellen `main` prüft `widgets/travelpayouts/bootstrap.js` das Muster

`^[A-Z]{3}\d{4}[A-Z]{3}(?:\d{4}|-[A-Z]{3}\d{4})?[wcf]?[1-9][0-9]{0,2}$`

Damit sind Economy ohne Präfix, Premium Economy mit `w`, Business mit `c` und First Class mit `f` vom URL-Muster gedeckt. Unbekannte Kabinenkürzel bleiben abgelehnt. Dieser Datenschutzslice ändert den Bootstrap nicht. Die tatsächlich installierte Wrapper-Version und die Anbieterannahme der vier Kabinen im geladenen Widget bleiben eine Aussage des FLUG-INLINE-P2-Stands, nicht eine neue Messung dieses Slices.

### Getrennter Widget-Host

- `lib/providers/travelpayouts/suche.ts` verlangt einen eigenen Ursprung und lehnt `jetnity.com` ab.
- `next.config.js` erlaubt in `frame-src` den öffentlichen Host `https://jetnity-flight-widget.vercel.app`.
- Live gelesen am 29.12.2026 vor dem Sync: `https://jetnity-flight-widget.vercel.app/` lieferte dasselbe Bootstrap-Dokument wie der damalige Repo-Stand. Nach FLUG-INLINE-P2 muss App und Widget-Host gemeinsam freigegeben werden. Dieser Slice deployed den Widget-Host nicht.
- Der iframe setzt `referrerPolicy = 'origin'`. Der Widget-Host erhält damit die Herkunftsadresse, nicht den vollständigen Jetnity-Seitenpfad.

### Einwilligung und Widerruf

`lib/providers/travelpayouts/rahmen.ts` auf dem aktuellen `main`:

- Ohne erlaubte Datenschutzeinstellung entsteht kein iframe; die Phase ist `datenschutz`.
- Eine ausdrückliche CMP-Lesung erlaubt den Rahmen nur, wenn alle optionalen Kategorien erfüllt sind.
- Fehlt die CMP-API, war sie nie beobachtet und ist `CMP_RELEASE_AUTHORIZED` falsch, darf der Rahmen laden. `CMP_RELEASE_AUTHORIZED` ist in `lib/privacy/privacybee-cmp/vertrag.ts` `false`.
- `privacybee:consent-changed`, Fokus und `pageshow` prüfen erneut. Ablehnung oder Widerruf entfernen den Rahmen, sofern eine CMP-Entscheidung vorliegt.
- Eine zuvor beobachtete CMP, die später fehlt, öffnet den Rahmen nicht wieder. Die Beobachtung liegt in `sessionStorage` unter `jetnity:flugsuche-cmp-observed`.
- Die Fusszeilen-Schaltfläche «Datenschutz-Einstellungen» bleibt unsichtbar, solange das gebackene CMP-Gate nicht erlaubt (`components/privacy/PrivacyBeeCmpPreferences.tsx`).

**Release-Blocker:** Das Laden bei fehlender CMP-API, solange `CMP_RELEASE_AUTHORIZED` falsch ist und die CMP nie beobachtet wurde, bleibt unverändert. Dieser Slice ändert CMP-, Rahmen- oder Widget-Code nicht. Der kundensichtbare Text darf deshalb keine verfügbare Widerrufsoberfläche und keine bereits erteilte Einwilligung vortäuschen.

### Nicht Gegenstand der aktuellen App-Einbettung

`widgets/travelpayouts/entdecken.html` und `entdecken.js` liegen auf dem Widget-Host. Im App-Code setzt derzeit nur `rahmen.ts` den Pfad `/entdecken.html` als erlaubten iframe-Pfad. Eine aktuelle Organisieren-Suche lädt diesen Pfad nicht.

## PrivacyBee-Abgleich

Öffentlich gelesen am 29.12.2026:

- https://jetnity.com/privacy
- https://app.privacybee.io/v/cmuj24t7p05512zwul6dghfhu?lang=de&type=dsgvo

Die veröffentlichte PrivacyBee-Fassung vom 17. Dezember 2026 nennt Verantwortliche, allgemeine Grundsätze, Cookies, Supabase, Infomaniak, Vercel und PrivacyBee. Travelpayouts, Stay22, Booking.com, Omio, DiscoverCars, Viator, GetYourGuide und Unsplash kommen darin nicht vor. Die Jetnity-Seite ergänzt die eingebundenen Dienste unterhalb der PrivacyBee-Einbettung.

Auf localhost und Preview bleibt die PrivacyBee-Einbettung wegen der Host-Sperre auf `jetnity.com` aus. Der Travelpayouts-Abschnitt ist trotzdem Teil der serverseitig gerenderten Jetnity-Seite.

## Offizielle Travelpayouts-Hinweise

Erneut gelesen am 29.12.2026 für SYNC-1:

1. Travelpayouts Privacy Policy, Fassung 24.12.2026  
   https://support.travelpayouts.com/hc/en-us/articles/360004121052-Privacy-Policy  
   Verantwortliche: Go Travel Un Limited, Hongkong-Gesellschaft, company number 1658681, business registration number 58937560, Sitz 31/F, Tower Two, Times Square, 1 Matheson Street, Causeway Bay, Hongkong.  
   Gilt für travelpayouts.com, App, Partnerkonto und Support. Deckt ausdrücklich **nicht** die Verarbeitung von Besucherdaten auf Partnerwebsites durch Widgets, Affiliate-Links oder Drive. Die dort genannte Speicherung in den Niederlanden betrifft diese Plattformfassung, nicht automatisch die Widget-Einbettung.

2. Travelpayouts Tools Privacy Policy, Fassung 24.12.2026  
   https://support.travelpayouts.com/hc/en-us/articles/42058019787794-Travelpayouts-Tools-Privacy-Policy  
   Dieselbe Verantwortliche. Gilt für Widgets und Suchformulare. Beim Öffnen einer Seite mit Widget verarbeitet Travelpayouts nach eigener Angabe IP-Adresse, Browser-User-Agent, Seitenadresse, Widget-Einstellungen und den Marker. Suchangaben wie Route, Daten und Passagierzahl dienen dem Öffnen der Ergebnisse.  
   Speicherort laut derselben Policy: Drive-Daten in den USA auf AWS; Daten der übrigen Tools können in der Europäischen Union und in anderen Ländern gespeichert werden, in denen die Anbieter tätig sind. Übermittlungen in Drittländer ausserhalb des EWR sollen über Angemessenheitsbeschluss oder Standardvertragsklauseln laufen.  
   Aufbewahrung laut derselben Policy: keine festen Tagesfristen für Serverdaten, sondern Kriterien wie Betrieb, Sicherheit, Belohnung und gesetzliche Ansprüche. Cookie-Fristen sind getrennt beschrieben; Drive-Cookies und Affiliate-Cookies sind nicht als gemessene Jetnity-Widget-Cookies belegt.  
   Wo Cookie-Einwilligung nötig ist, weist die Policy die Einholung dem Website-Betreiber zu.

3. Cookie Policy der Travelpayouts-Website  
   https://support.travelpayouts.com/hc/en-us/articles/360004121072-Cookie-Policy  
   Beschreibt Cookies auf travelpayouts.com, nicht die Jetnity-Einbettung.

4. Partner-ID / Marker  
   https://support.travelpayouts.com/hc/en-us/articles/203955653-ID-and-SubID-Affiliate-marker-and-additional-marker  
   Die Partner-ID wird Affiliate-Werkzeugen einschliesslich White Labels zugeordnet.

5. White Label Widget  
   https://support.travelpayouts.com/hc/en-us/articles/26857907357458-Setting-up-a-White-Label-with-Widget-type  
   Bestätigt das Ladeskript `https://tpwgts.com/wl_web/main.js?wl_id=…`.

6. Aviasales Privacy Policy, als möglicher Zielanbieter nach Widget-Nutzung  
   https://www.aviasales.com/privacy  
   Die Tools-Policy sagt, dass geöffnete Markenwebsites eigene Verantwortliche sind.

Die kundensichtbare Seite verlinkt die Tools Privacy Policy, weil nur sie die Widget-Besucher abdeckt.

Anbieteridentität, Anbieterangaben zu Verarbeitung, Speicherort und Aufbewahrung sind von unbestätigten tatsächlichen Verarbeitungsorten dieser Jetnity-Einbettung zu unterscheiden. Der Sitz in Hongkong belegt die genannte Gesellschaft, nicht einen gemessenen Verarbeitungsort.

## Kundensichtbare Ergänzung

In `app/(public)/privacy/page.tsx`:

- Inhaltsverzeichnis-Eintrag `Flugsuche mit Travelpayouts`
- Abschnitt `#travelpayouts` mit Suchdaten, Ladezeitpunkt, Verbindungsdaten, Partnerzuordnung, Cookies oder ähnlichen Technologien
- belegte Anbieteridentität Go Travel Un Limited mit Sitz in Hongkong
- Anbieteraussagen zu Speicherkriterien und möglichen Speicherorten, ausdrücklich getrennt von nicht unabhängig gemessenen tatsächlichen Verarbeitungsorten und Aufbewahrungsdauern
- Hinweis, dass das Öffnen der Suche keine Einwilligung ist und derzeit keine freigeschaltete Widerrufsoberfläche besteht
- Link auf die Tools Privacy Policy

## Offene Punkte

- Die PrivacyBee-Fassung selbst nennt Travelpayouts weiterhin nicht. Dieser Slice ändert nur den Jetnity-Abschnitt.
- Ob und welche Cookies das White-Label-Widget `wl_id=24468` im getrennten Rahmen tatsächlich setzt, wurde hier nicht im Browser gegen den Anbieter gemessen.
- Die numerische Partnerkennung `804084` steht in `widgets/travelpayouts/README.md` und in `entdecken.js`, nicht in der White-Label-iframe-URL. Der kundensichtbare Text nennt deshalb die Partnerkennung ohne Zahl.
- **Release-Blocker:** `CMP_RELEASE_AUTHORIZED` bleibt `false`. Fehlt die CMP-API und wurde sie nie beobachtet, darf der Flugrahmen laden. Die sichtbare Fusszeilensteuerung «Datenschutz-Einstellungen» ist nicht freigeschaltet. Eine verfügbare Widerrufsoberfläche besteht auf dem aktuellen Stand nicht.
- Der README-Hinweis auf die anbieterseitige `citizenship: "RU"` ist unverändert offen und wird hier nicht als Jetnity-Übermittlung dargestellt.
- Tatsächliche Speicherorte, Speicherdauern und Tracking durch Travelpayouts oder Zielanbieter sind nur in deren eigenen Hinweisen beschrieben und hier nicht unabhängig geprüft.
- App und Widget-Host aus FLUG-INLINE-P2 müssen gemeinsam freigegeben werden. Dieser Slice deployed nichts.
- Physische Geräte, Production-Einbettung nach Merge und eine juristische Abschlussprüfung sind nicht Teil dieses Slices.

## Tests

Lokal ausgeführt nach dem Main-Sync und der Textkorrektur:

- `lib/legal/travelpayouts-datenschutz-p1/seite.test.ts`
- `lib/legal/privacybee-integration.test.ts`
- `lib/activities/getyourguide/grenze.test.ts`
- `lib/providers/travelpayouts/suche.test.ts`
- `lib/providers/travelpayouts/bootstrap.test.ts`
- `lib/providers/travelpayouts/rahmen.test.ts`

Ergebnis: 39/39 PASS. Die bisherigen fachlichen P1-Prüfungen bleiben erhalten. Das pauschale Wortverbot für Hongkong, Drittland und Aufbewahrung ist durch fachliche Assertions auf belegte, qualifizierte Angaben ersetzt.

Keine Änderung an TypeScript-Verträgen der Flugsuche. Production-Build und Pflicht-CI folgen auf dem Draft-PR.

## Nächster Schritt

STOP zur unabhängigen Exact-Head-Nachabnahme durch den Technical Lead. Kein Ready, kein Merge nach `main`, kein Deploy. Die Datenschutzkorrektur bleibt Production-Release-Blocker.
