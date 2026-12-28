# MERKLISTE-M0 – Bestands- und Architekturanalyse

Stand: 27.12.2026, Sync auf `main` `1fd7803ca547f86f4025fe38d3e5808938a61878`  
Auftrag: Verbindlicher TL-Auftrag «Arbeitsplan Update 14», MERKLISTE-M0, SYNC-1 und SYNC-2  
Ausgangsbasis M0: `main` `e14cdfabc550455be0147c3cf0ac73938a8a38d3`  
Zielbasis SYNC-1: `main` `5fac559aa4b5518e31669dc6235618b06bfac33a`  
Zielbasis SYNC-2: `main` `1fd7803ca547f86f4025fe38d3e5808938a61878`  
Ausgangs-Head SYNC-2: `01f2469c80c3d469e5069d76563c1d5e12ecd1b2`  
Merge-Commit SYNC-2: `306d4cda13cd50c55ff4d0a8d5a8de9bcaf6ca62`  
Branch: `diagnose/workspace-merkliste-m0-20261227`  
Schreibkorridor SYNC-2: dieses Dokument, `scripts/workspace-merkliste-m0/hashes.mjs`, `inventar.mjs`, `korridor.mjs` und `scripts/workspace-merkliste-m0/nachweise/sync-1fd7803c/**`  
Historische Evidence unter `nachweise/*.json`, `nachweise/sync-5fac559a/**` und `pruefen.mjs` bleibt unverändert.  
Kein Ready, kein Merge, kein Production-Deploy, CHF 0. Keine Produktimplementierung, keine Provider-Aufrufe, keine neuen Abhängigkeiten. MERKLISTE-M1 bleibt HOLD.

`docs/ACTIVE_WORK_STATUS.md` bleibt unverändert, weil der Schreibkorridor 0 Bestandsdateien erlaubt. Dieser Bericht ist der persistierte Arbeitsstand dieses Diagnoseblocks.

## 1. Ergebnis in einem Satz

Eine einheitliche Merkliste über alle Organisieren-Kategorien ist heute nur dort wahr, wo Jetnity eigene Karten mit einer speicherbaren HTTPS-Adresse oder einer DiscoverCars-Angebotskennung besitzt. Stay22 und die Flugsuche liefern keine solchen Objekte. Omio und 12Go liefern eigene Karten, aber keine konkrete Abfahrt. Der bestehende Vertrag `saved_offers` speichert Angebotsreferenzen, keine Suchen und keine Preise.

## 2. Ausgangslage und Methode

M0 prüfte den Arbeitsbaum auf Exact-Head `e14cdfabc550455be0147c3cf0ac73938a8a38d3`. SYNC-1 bestätigt dasselbe Inventar auf der neuen Organisieren-Oberfläche von `main` `5fac559aa4b5518e31669dc6235618b06bfac33a`. Jede Aussage unten nennt Datei, Symbol und Zeile. Das Inventarskript bestätigt die Pflichtnadeln erneut. Die historischen 37 Nadeln aus M0 bleiben in `nachweise/inventar.json`.

Organisieren hat fünf Reiter, nicht sechs: Flüge, Unterkunft, Aktivitäten, Mietwagen, Verbindungen (`components/trips/organisieren/Organisieren.tsx` Zeilen 29–35 und 173–186). 12Go ist kein eigener Reiter. Der 12Go-Fahrplan erscheint in Verbindungen unter der Omio-Strecke (`components/trips/organisieren/omio/Fahrplan.tsx` Zeilen 8–28, eingebunden in `OmioVergleich.tsx` Zeile 305).

Auf der Zielbasis ändern sich in diesem Bestand `Organisieren.tsx` und `OrganisierenBestand.tsx`: Der Block «Das hast du schon» steht nicht mehr in Organisieren, sondern kompakt im Reiseplan (`components/trips/reiseplan/InDeinerReise.tsx`). Die sechs Anbieterpfade, die Herz-Komponenten und `saved_offers` sind unverändert. `DESIGN_SYSTEM.md` ändert nur den hellen Seitengrund, nicht Abschnitt 6.15 zum Merken.

Verbindliche Produktgrenze aus ADR-0277 (`DECISIONS.md` Zeilen 7189–7205): Gemerkt wird mit `Merkherz` auf der Karte. Ein Herz neben eingebetteten Flug-, Hotel- und Aktivitätslisten, das nur die Suche merkt, wurde verworfen, weil es ein konkretes Angebot vortäuscht. Einzelne Angebote in Travelpayouts, Stay22, Viator und GetYourGuide liegen in fremden Rahmen und können dort kein Jetnity-Herz tragen.

## 3. Inventar der sechs Pfade

### 3.1 Mietwagen – Referenz der Herz-Funktion

| Gegenstand | Beleg |
| --- | --- |
| Einstieg in Organisieren | `Organisieren.tsx` Zeile 186: `DiscoverCarsMietwagen` |
| Eigene Angebotskarten | `components/trips/rental/DiscoverCarsMietwagen.tsx` Zeilen 235–239: `OfferCard` plus `RentalHeart` |
| Angebotskennung | `lib/providers/discovercars/search/contract.ts` Zeile 76: `offer_id`; Zeile 95: `url.web` nur DiscoverCars-Offer-Pfad |
| Herz | `components/saved-offers/RentalHeart.tsx` Zeilen 20–30: merken und entfernen |
| Merkstand | `components/saved-offers/RentalHearts.tsx` Zeilen 24–38: `savedRentalOfferStates` |
| Speichern | `lib/saved-offers/actions.ts` Zeilen 69–80: `saveRentalOffer` liest das Angebot erneut über `createRentalSearch(key).detail(token)` und speichert `source: 'discovercars'` |
| Referenzschlüssel | `lib/saved-offers/reference.ts` Zeilen 4–6: SHA-256 aus Quelle, `offer_id` und Zeitraum |
| Ablauf der Suche | `contract.ts` Zeile 4: `OFFER_LIFETIME_MS = 30 * 60 * 1000`; die Karte sperrt das Herz bei `expired` (`DiscoverCarsMietwagen.tsx` Zeile 237) |
| Ausfallweg | `DiscoverCarsMietwagen.tsx` Zeilen 175–183: Direktlink; das DiscoverCars-Widget nur wenn `discoverCarsWidgetFreigegeben()` |

Jetnity besitzt hier konkrete Angebotsobjekte: Kennung, Fahrzeugname, Preis zum Suchzeitpunkt, HTTPS-Angebotslink. Beim Merken wird der Preis **nicht** gespeichert. Die Tabelle `saved_offers` enthält keine Preisspalte (`supabase/migrations/20261113173644_saved_offers.sql` Zeilen 2–23, Kommentar Zeile 41).

Gäste sehen das Herz. `savedRentalOfferStates` und `saveRentalOffer` antworten ohne Konto mit der Anmeldeaufforderung (`actions.ts` Zeilen 12, 23–24, 72–73).

`saveRentalOffer` ruft DiscoverCars beim Merken erneut auf. M0 selbst ruft keinen Anbieter auf. Ein späterer Slice darf diesen bestehenden Aufruf nicht still auf andere Anbieter übertragen.

### 3.2 Aktivitäten / Viator – eigene Jetnity-Ergebniskarten

| Gegenstand | Beleg |
| --- | --- |
| Rahmen | `Aktivitaeten.tsx` Zeile 34: `AktivitaetHerzen` um Ideen, Partnersuche und Selbsteintrag |
| Ideen mit Tour-Link | `Aktivitaeten.tsx` Zeilen 61–68: `AktivitaetHerz` nur wenn `idee.tour` gesetzt ist; Katalog z. B. `lib/trips/organisieren/katalog.ts` Zeilen 29–32 |
| Eigene Viator-Karten | `components/trips/AktivitaetKarte.tsx` Zeilen 64–65: Herz nur mit `verweis.productUrl` |
| Verweisvertrag | `lib/activities/client-sicht.ts` Zeilen 42–53: `ActivityViatorVerweis` mit `externalRef` und `productUrl` |
| Partnersuche in Organisieren | `TripWorkspace.tsx` Zeile 1819: `partnerAktivitaeten={aktivitaetensuche}`; Gast und Konto setzen `AktivitaetenBereich` (`GastArbeitsbereich.tsx` Zeilen 413–428, `KontoArbeitsbereich.tsx` Zeilen 336–348) |
| Native Suche | `AktivitaetenBereich.tsx` Zeilen 547–571: eigene Karten aus `antwort.options` |
| Viator-Widget | `ViatorWidgetAktivitaeten.tsx` Zeilen 5–6: «Kein natives API-Angebot und keine Übernahme aus dem Widget.» |
| GetYourGuide-Widget | `GetYourGuideAktivitaeten.tsx`; Einbindung `AktivitaetenBereich.tsx` Zeilen 510–518 |
| Speicherweg | `lib/saved-offers/aktivitaet.ts` Zeilen 116–120: `saveManualOffer` mit `category: 'activity'`, ohne Datum |
| Löschregel | `aktivitaet.ts` Zeilen 6–9 und ADR-0277 Nachtrag: das Aktivitätsherz merkt nur |

Jetnity besitzt konkrete Aktivitätsobjekte, sobald eine eigene Karte eine geprüfte Produktadresse hat. Ideen ohne `tour` haben kein Herz. Widget-Inhalte bleiben im fremden Rahmen.

`AktivitaetHerz` zeigt nichts ausserhalb von `AktivitaetHerzen` (`AktivitaetHerzen.tsx` Zeilen 16–17 und 37–39). Die Adresse muss `safeOfferUrl` bestehen (Zeile 38). Suchseiten und die Startseite fallen heraus (`contract.ts` Zeilen 8–17).

Eine Aktivität gilt als gemerkt, wenn ein undatierter manueller Eintrag dieselbe Adresse hat (`aktivitaet.ts` Zeilen 42–49). Ein Eintrag mit Datum zählt nicht dazu.

### 3.3 Unterkünfte / Stay22 – Suchkontext, keine eigenen Angebotskarten

| Gegenstand | Beleg |
| --- | --- |
| Suche | `Hotelsuche.tsx` Zeilen 206–221: `stay22Suche(...)` erzeugt `Stay22Suche` |
| Ergebnisfläche | `Hotelsuche.tsx` Zeile 99: `Stay22Ergebnisse` |
| iFrame | `Stay22Ergebnisse.tsx` Zeilen 41–42 und 101–104: `stay22Rahmen(host, url)` |
| Such-URL | `lib/providers/stay22/suche.ts` Zeilen 82–114: `https://www.stay22.com/embed/gm` mit Adresse, Daten, Gästen, Filtern |
| Eigene Hotelkennung | keine. Die Datei `Stay22Ergebnisse.tsx` rendert keine Hotelkarte und kein Herz |

Jetnity besitzt den Suchkontext: Ort, Anreise, Abreise, Nächte, Erwachsene, Kinder, Zimmer, Währung, Filter (`Stay22Suche`, `suche.ts` Zeilen 33–45). Die einzelnen Unterkünfte erscheinen nur im Stay22-Rahmen. Ein Herz auf einer Hotelkarte wäre ein Eingriff in den fremden Rahmen und ist nach ADR-0277 ausgeschlossen.

`safeOfferUrl` würde die Embed-Adresse nicht als gespeicherte Suche zulassen wollen: Der manuelle Vertrag verlangt ein konkretes Angebot und lehnt Suchseiten ab (`contract.ts` Zeile 14, `ManualOffer.tsx` Zeilen 35 und 47, Test `lib/saved-offers/contract.test.ts` Zeilen 9–12). Die Stay22-Adresse hat den Pfad `/embed/gm`, nicht `/search`. Trotzdem ist sie eine Suche, kein Hotel. Sie als `saved_offers.url` zu speichern würde den bestehenden Vertrag umgehen.

Transparente Alternative ohne iFrame-Eingriff: die Suche merken, sichtbar als Suche. Gespeichert werden nur die Felder, die Jetnity schon kennt. Kein Hotelname, kein Preis, keine erfundene Verfügbarkeit. Die Merkliste zeigt «Unterkunftssuche in …» und öffnet dieselbe Stay22-Suche erneut. Das ist eine neue Produktentscheidung, weil ADR-0277 ein Herz, das nur die Suche merkt, verworfen hat. Der Unterschied muss in der Beschriftung stehen: nicht «Hotel merken», sondern «Diese Suche merken».

### 3.4 Flüge – Suchparameter, keine eigenen Verbindungskarten

| Gegenstand | Beleg |
| --- | --- |
| Weiche | `Flugsuche.tsx` Zeilen 39–58: mit `NEXT_PUBLIC_TRAVELPAYOUTS_FRAME_ORIGIN` der Vergleich, sonst Booking.com |
| Eigener Rahmen | `Flugvergleich.tsx` Zeilen 39–67: baut `FlugSuchauftrag` |
| iFrame | `Flugergebnisse.tsx` Zeilen 27–41 und 124–127: `flugRahmen` |
| Widget-URL | `lib/providers/travelpayouts/suche.ts` Zeilen 106–113: Host plus `flightSearch`; Pfad `/` |
| Linkout | `BookingFlugsuche.tsx` Zeilen 45–58: Formular an `BOOKING_FLUG_PARTNERLINK` |
| Eigene Flugnummer | keine in der Ergebnisliste |

`FlugSuchauftrag` (`Flugergebnisse.tsx` Zeilen 18–25) hält URL, Strecke, Zeitraum, Gäste und Kabine. Das sind Suchparameter. Konkrete Verbindungen liegen im Travelpayouts-Rahmen oder auf Booking.com.

`safeOfferUrl` lehnt den Pfad `/` ab (`contract.ts` Zeile 14). Die Widget-URL kann deshalb nicht als `saved_offers`-Eintrag gespeichert werden. Das ist richtig: Sie ist keine konkrete Flugverbindung.

Transparente Alternative: die Flugsuche merken, mit denselben Parametern, die Jetnity schon an den Rahmen gibt. Die Merkliste zeigt Strecke, Daten, Gäste und Kabine und startet dieselbe Suche erneut. Kein Preis, keine Flugnummer, kein Eingriff in den Rahmen.

Ohne Widget-Origin gibt es keinen Jetnity-Ergebnisbereich. Dann kann nur der Booking.com-Suchauftrag gemerkt werden, wieder als Suche.

### 3.5 Omio – eigene Richtwertkarten, Merken nur auf dem Gerät

| Gegenstand | Beleg |
| --- | --- |
| Einstieg | `Organisieren.tsx` Zeile 201: `OmioImReiseplan` |
| Katalog | `OmioImReiseplan.tsx` Zeilen 18–28: `GET /api/mobility/omio` |
| Eigene Karten | `OmioVergleich.tsx` Zeilen 247–276: eine Karte je Modus Zug, Bus, Flug, Fähre |
| Inhalt der Karte | Preis «ab …» oder «Preis bei Omio», schnellste Dauer; Kommentar Zeile 295: Richtwerte, Preis und Dauer können von verschiedenen Verbindungen stammen |
| Herz | `OmioVergleich.tsx` Zeilen 265–270: `Merkherz`, Hinweis «Auf diesem Gerät merken» |
| Speicher | Zeilen 35–44 und 117–132: `localStorage` Schlüssel `jetnity:verbindungen:v1:` plus Reise-ID; Wert ist ein Modus je Streckenschlüssel `von/nach/datum` |
| Partnerlink | `lib/providers/omio/katalog.ts` Zeilen 81–94: `omio.sjv.io` mit Suchparametern, optional `travelMode` |
| Konto-Merkliste | kein Schreibweg. `saved_offers` wird von `OmioVergleich` nicht aufgerufen |

Jetnity besitzt Katalog-Richtwerte je Modus, keine buchbare Abfahrt und keine Omio-Angebotskennung. Das Herz merkt den Modus für eine Strecke auf diesem Gerät. Ein zweiter Klick entfernt ihn. Das ist ein anderer Vertrag als Mietwagen und Aktivitäten.

Der Partnerlink ist eine Suche. `ManualOffer` verlangt ausdrücklich, dass der Link nicht nur zu einer allgemeinen Suche führt. Omio-Richtwerte gehören deshalb nicht ungeprüft in `saved_offers`.

`DESIGN_SYSTEM.md` Abschnitt 6.15 Zeile 463 hält den Ist-Stand fest: Aktivitäten und Mietwagen liegen im Konto, Verbindungen auf dem Gerät.

### 3.6 12Go – eigene Fahrplan-Karten, kein Herz

| Gegenstand | Beleg |
| --- | --- |
| Ort in Organisieren | `Fahrplan.tsx` Zeilen 8–28, nur wenn `timetableAnfrageSchema` die Strecke annimmt |
| Karten | `TwelveGoTimetable.tsx` Zeilen 15–35: eine Karte je Verkehrsmittel, Preistext, Dauer, Abfahrtsliste, Link «Bei 12Go prüfen» |
| Linkvertrag | `lib/providers/twelve-go/timetable/schema.ts` Zeilen 46–59: `https://12go.asia/de/{travel\|train\|…}/{von}/{nach}?z=…&curr=CHF` |
| Aussage der Fläche | `TwelveGoTimetable.tsx` Zeile 63: allgemeiner Fahrplan der Zielregionen, nicht für einen bestimmten Reisetag |
| Separater Affiliate-Block | `TwelveGoAffiliateLinks.tsx`; `MobilitaetBereich.tsx` Zeile 242. `TripWorkspace` nimmt `mobilitaetssuche` entgegen (Zeilen 366, 1476–1478), der aktuelle Organisieren-Pfad ist `OmioImReiseplan` |
| Herz | keines auf den 12Go-Karten |

Jetnity besitzt Fahrplan-Zusammenfassungen je Verkehrsmittel, wenn die Strecke einer der geprüften GeoNames-Zuordnungen entspricht (`schema.ts` Zeilen 9–14: Bangkok, Koh Chang, Phuket). Das ist kein konkretes Ticket und kein datumgebundenes Angebot.

Die 12Go-Adresse ist eine Streckenseite, keine Jetnity-Angebotskennung. Ob sie `safeOfferUrl` besteht, hängt am Pfad; der Vertrag von `saved_offers` verlangt trotzdem ein konkretes Angebot. Ein Herz darf deshalb nur merken, was die Karte wirklich zeigt: Verkehrsmittel und Strecke, gekennzeichnet als Fahrplanhinweis.

Der 12Go-Fahrplan lädt über `POST /api/mobility/twelve-go-timetable` (`TwelveGoTimetable.tsx` Zeilen 46–48). M0 hat diesen Endpunkt nicht aufgerufen.

## 4. Bestehende Merkliste-Datenverträge

### 4.1 Datenbank

`supabase/migrations/20261113173644_saved_offers.sql`:

- Tabelle `public.saved_offers`, Eigentümer `user_id`, RLS nur für `authenticated`
- Kategorien: `flight`, `stay`, `activity`, `rental_car`, `transfer`
- Quellen nur `manual` und `discovercars`
- `unique (user_id, offer_ref)`
- URL muss HTTPS sein
- keine Preise, keine Bilder, keine Tokens
- `anon` hat keine Rechte

Typen: `types/supabase.ts` Zeilen 20–39. Export: `lib/account/datenexport.ts` Zeilen 252–264.

Eine neue Quelle, eine Suchkategorie oder ein Gastspeicher in dieser Tabelle braucht eine Migration. Das ist ein späterer Slice und kann ein Product-Owner-Gate für Schema/RLS berühren.

### 4.2 Server und Vertrag

| Symbol | Datei | Vertrag |
| --- | --- | --- |
| `savedOffersList` | `actions.ts` 22–28 | eigene Zeilen, höchstens 500, sonst Fehler; ohne Konto `anmeldung: true` |
| `saveManualOffer` | `actions.ts` 47–50 | `offerInput`, Quelle `manual` |
| `saveRentalOffer` | `actions.ts` 69–80 | Token, erneutes DiscoverCars-Detail, Quelle `discovercars` |
| `savedRentalOfferStates` | `actions.ts` 54–67 | Zuordnung `offer_id` → gespeicherte ID |
| `removeSavedOffer` | `actions.ts` 83–91 | Löschen nur der eigenen UUID |
| `offerInput` / `safeOfferUrl` | `contract.ts` | konkrete HTTPS-Angebotsadresse, keine Suchseite, keine Geheimnisse |
| `offerReference` | `reference.ts` | Duplikatschlüssel |
| `savedOfferEvidence` | `evidence.ts` | «Aktueller Preis und Verfügbarkeit nicht geprüft» |
| `savedOfferToPlan` | `plan-actions.ts` | Übernahme in den Reiseplan, `booking_status: 'unconfirmed'` |

Duplikate: Ein zweites Insert mit demselben `offer_ref` liefert den bestehenden Eintrag (`actions.ts` Zeilen 37–43). Der Client erfährt nicht, ob neu angelegt wurde. Deshalb löscht das Aktivitätsherz nicht.

### 4.3 Oberfläche

- Seite `/account/merkliste`: `app/account/merkliste/page.tsx`, `MerklisteSeite.tsx` unterscheidet Anmeldung, Lesefehler und Liste
- Liste: `SavedOffers.tsx`; Leertext nennt heute Mietwagen, Aktivitäten und die manuelle Erfassung
- Manuell: `ManualOffer.tsx`, alle fünf Kategorien, Pflichtfeld «konkretes Angebot»
- Herz: `Merkherz.tsx`
- Navigation: `KontoStart.tsx`, `WorkspaceShell.tsx`, `PublicNavbar.tsx`

Wiederverwenden in M1: `Merkherz`, `savedOffersList`, `removeSavedOffer`, die Unterscheidung leer/Fehler/Anmeldung, `savedOfferEvidence`. Nicht wiederverwenden als stiller Speicher für Suchen: `saveManualOffer` plus eine Such-URL.

### 4.4 Zweiter Speicher

Omio schreibt `jetnity:verbindungen:v1:{reiseId}` in `localStorage`. Das ist kein Kontovertrag, nicht im Datenexport, nicht auf `/account/merkliste`, nicht zwischen Geräten.

## 5. Gastreisen und angemeldete Reisende

Gastreise: `lib/trips/gastspeicher.ts` Zeilen 5–7 und 98. Die Reise liegt unter `jetnity:reise:v3` im Browser. `saved_offers` verlangt `authenticated` und `auth.uid()`. Ein Gast hat dort keine Zeile.

Ist-Stand der Herzen ohne Konto:

- Mietwagen und Aktivitäten: Herz sichtbar, Speichern verlangt Anmeldung (`RentalHeart.tsx`, `AktivitaetHerzen.tsx` Zeilen 61–62, `aktivitaet.ts` Zeilen 124–125)
- Omio: Merken auf dem Gerät, auch als Gast
- Stay22, Flüge, 12Go: kein Merken

Übernahme der Gastreise: `gastreiseUebernehmen` (`lib/trips/aktionen.ts` Zeilen 200–210) legt die Reise aus der Nutzlast an. `gastspeicher.ts` enthält keinen Bezug auf `saved_offers` oder `jetnity:verbindungen`. Die Kontoübernahme der Reise übernimmt die Merkliste nicht.

Empfehlung für einen späteren Slice, ohne sie in M0 zu bauen:

1. Gast-Merkliste nur für Objekte, die Jetnity schon hat, lokal und mit Rücklesen wie `gastspeicher.ts`.
2. Nach der Anmeldung eine ausdrückliche Übernahme: lokale Einträge werden zu `saved_offers`, Duplikate über denselben `offer_ref` zusammengeführt, lokale Omio-Modi nur wenn der spätere Vertrag Verbindungen im Konto erlaubt.
3. Scheitert die Übernahme, bleibt der lokale Stand und die Oberfläche sagt das. Kein stilles Löschen.
4. Abmelden löscht die Konto-Merkliste nicht aus dem Konto. Der lokale Omio-Stand bleibt gerätebezogen, bis ein Slice ihn ablöst.

Integrität: Gast-IDs der Reise sind keine `saved_offers.user_id`. Die Übernahme darf lokale Einträge nicht an eine fremde Sitzung hängen.

## 6. Preisänderung, fehlende Angebote, Duplikate

Preis: Die Merkliste speichert keinen Preis. `SavedOffers.tsx` Zeile 38 und `evidence.ts` Zeilen 21–22 sagen das. Eine Preisänderung beim Anbieter ändert den gemerkten Eintrag nicht. Die Oberfläche darf keinen alten Suchpreis als aktuellen Preis zeigen. Mietwagen haben `expires_at` aus der Suche; das ist die Frist des Suchbelegs, kein neuer Preis (`evidence.ts` Zeilen 11–14 und 23–28).

Nicht mehr verfügbar: Jetnity prüft gemerkte Angebote nicht erneut gegen den Anbieter, ausser dem bestehenden DiscoverCars-Detailaufruf im Moment des Mietwagen-Merkens. Später gilt: Der Eintrag bleibt als Referenz. Die Merkliste sagt, dass Preis und Verfügbarkeit beim Anbieter neu zu prüfen sind. Ein toter Link bleibt sichtbar und wird nicht durch ein erfundenes Ersatzangebot ersetzt. `safeOfferUrl` verhindert das Öffnen unsicherer Adressen (`SavedOffers.tsx` Zeile 39).

Duplikate:

- Konto: `unique (user_id, offer_ref)` plus Rückgabe des bestehenden Eintrags
- Aktivitäten: gleiche Adresse ohne Datum gilt als derselbe Merkstand
- Mietwagen: gleiche `offer_id` plus gleicher Zeitraum
- Omio: ein Modus je Strecke und Datum auf dem Gerät; ein anderer Modus ersetzt den vorherigen (`OmioVergleich.tsx` Zeilen 120–125)
- Manuell und Herz können dieselbe Aktivitätsadresse treffen; das Herz legt dann nichts Zweites an und löscht den bestehenden Eintrag nicht

Eine einheitliche Merkliste muss diese vier Duplikatregeln sichtbar lassen oder in einem eigenen Vertrag zusammenführen. Sie darf sie nicht still vermischen.

## 7. Empfohlener minimaler Slice M1

M1 baut noch keine Suche-merken-Fläche für Stay22 und Flüge. ADR-0277 hat ein Herz, das nur die Suche merkt, verworfen. Diese Produktfrage gehört vor die Umsetzung an den Product Owner.

M1 vereinheitlicht nur, was schon eigene Karten und einen bestehenden Speicher hat.

### 7.1 Ziel

Angemeldete Reisende sehen Mietwagen, Aktivitäten und – nach der PO-Entscheidung zu Verbindungen – die bereits gemerkten Verbindungshinweise an einem Ort. Gäste behalten einen ehrlichen lokalen Stand oder die Anmeldeaufforderung. Kein iFrame wird gelesen. Kein Angebot wird erfunden.

### 7.2 Dateikorridor für M1, Vorschlag

Nur nach einem neuen versionierten Auftrag:

- `lib/saved-offers/**` und `components/saved-offers/**`
- `components/trips/organisieren/omio/OmioVergleich.tsx` nur wenn Verbindungen ins Konto sollen
- `components/trips/TwelveGoTimetable.tsx` nur wenn 12Go-Karten ein Herz erhalten
- `components/saved-offers/SavedOffers.tsx` und `MerklisteSeite.tsx` für die gemeinsame Liste
- Tests unter `lib/saved-offers/`
- Migration nur wenn der PO eine Schemaänderung freigibt

Nicht in M1: Stay22-Rahmen, Travelpayouts-Rahmen, Viator-Widget, GetYourGuide-Widget, DiscoverCars-Widget, Production, neue Anbieteraufrufe ausser dem bestehenden `saveRentalOffer`.

### 7.3 PO-GO und HOLD für M1

Sasa hat die offenen Produktfragen mit PO-GO entschieden. M0-SYNC-1 dokumentiert den Entscheid. MERKLISTE-M1 bleibt HOLD bis zu einem separaten Implementierungsauftrag.

1. Omio-Verbindungen und 12Go-Fahrplanhinweise gehören in die persönliche Konto-Merkliste.
2. Unterkunfts-Suchen und Flug-Suchen dürfen ausdrücklich gemerkt werden.
3. Gemerkte Suchen müssen von Einzelangeboten unterscheidbar sein.
4. Fahrplanhinweise sind keine bestätigten Reservierungen.
5. Drittanbieter-Widgets bleiben unverändert. Kein Eingriff in Stay22, Travelpayouts, Viator oder GetYourGuide.
6. Keine erfundenen Angebotsdaten, Preise oder Buchungsbestätigungen.

Konkrete Angebote bleiben von allgemeinen Suchkontexten getrennt. Ein Mietwagen mit `offer_id`, eine Aktivität mit Produktadresse und ein manuell erfasstes konkretes Angebot sind Einzelangebote. Eine Stay22- oder Flugsuche ist eine Suche. Ein Omio-Modus und ein 12Go-Fahrplanhinweis sind Verbindungshinweise, keine Abfahrt und keine Reservierung.

ADR-0277 bleibt die Grenze gegen ein Herz, das eine Suche als konkretes Angebot vortäuscht. Der PO-GO erlaubt das Merken einer Suche nur mit sichtbarer Suchbeschriftung.

### 7.4 Risiken

- Such-URL in `saved_offers` speichern verletzt `safeOfferUrl` oder den manuellen Vertrag
- 12Go- und Omio-Karten als konkrete Abfahrt zu merken erzeugt eine falsche Buchungsnähe
- Gastübernahme ohne eigenen Vertrag verliert lokale Omio-Einträge oder schreibt sie dem falschen Konto zu
- `saveRentalOffer` bleibt ein Provider-Aufruf; andere Kategorien haben diesen Aufruf nicht
- Der Organisieren-Bestand steht nach dem Sync im Reiseplan; die Merkliste-Pfade bleiben gleich. M1 muss den dann gültigen `main` neu lesen

### 7.5 Abnahme für M1

- Jede gemerkte Zeile nennt Kategorie, Herkunft und dass Preis und Verfügbarkeit ungeprüft sind
- Mietwagen-Herz bleibt umschaltbar, Aktivitätsherz merkt weiter nur
- Stay22- und Flugrahmen bleiben ohne Herz
- Ein Lesefehler der Merkliste sieht nicht wie eine leere Liste aus
- Gast ohne Konto erhält keine `saved_offers`-Zeile
- Duplikat derselben Referenz erzeugt keine zweite Zeile
- Keine Provider-Aufrufe ausser dem bestehenden Mietwagen-Detail beim Merken
- Typecheck, Lint, Build und die bestehenden Herz-Tests bleiben grün
- Kundenoberfläche ohne das Label «KI»; Schweizer Schreibweise mit `ss`

## 8. Was M0 nicht entscheidet

M0 ändert keinen Produktcode. M0 führt keine Migration aus. Der PO-GO aus SYNC-1 ist dokumentiert, aber nicht umgesetzt. MERKLISTE-M1 bleibt HOLD.

## 9. Nachweise M0 auf der Ausgangsbasis

Skripte: `scripts/workspace-merkliste-m0/pruefen.mjs`.  
Ausgaben: `scripts/workspace-merkliste-m0/nachweise/`. Diese Dateien bleiben der historische M0-Stand auf `e14cdfabc`.

| Lauf | Ergebnis |
| --- | --- |
| `node scripts/workspace-merkliste-m0/pruefen.mjs` | Inventar 37/37, 11472 Bestandsdateien unverändert, Korridor ohne Fremdpfad |
| `npm run check:exports` | PASS, 2428 Dateien, 0 unbegründete Exporte |
| `npm run typecheck` | PASS nach Wiederholung mit `--max-old-space-size=4096`; der erste Lauf endete mit Heap-OOM der lokalen Node-Grenze |
| `npm run lint` | 0 Fehler, 227 bestehende Warnungen |
| `npm run build` | PASS |

## 10. SYNC-1 auf `main` `5fac559aa4b5518e31669dc6235618b06bfac33a`

Reguläre Merge-Synchronisation, kein Rebase, kein Force-Push. Main-CI #5431 auf dieser Zielbasis war 12/12 SUCCESS. `origin/main` stand beim Start von SYNC-1 auf genau diesem SHA.

### 10.1 Vorgelagerte Main-Änderungen seit `e14cdfabc`

| Merge auf `main` | Grund |
| --- | --- |
| #1406 `5b212d702` | Official Truth AT-V1-S4-D1 Readback-Vertrag. Keine Merkliste-Datei. |
| #1410 `53d85c310` | M04-N11-D2 Katalog-Diff und Hosted-Pins. Keine Merkliste-Datei. |
| #1407 `5fac559aa` | WORKSPACE-A-D: Startseite, Navigation/Planen, Reiseplan-Bestand, heller Canvas. Organisieren verliert den Bestandsblock; die sechs Suchpfade bleiben. |

### 10.2 Hash-Pins alt und neu

Unverändert bleiben alle Herz-, Vertrags- und Anbieterdateien der sechs Pfade. Geändert sind nur die Organisieren-Hülle und der Canvas-Token:

| Datei | Blob `e14cdfabc` | Blob `5fac559aa` | Grund |
| --- | --- | --- | --- |
| `components/trips/organisieren/Organisieren.tsx` | `84f875a4d85c345694d8630d8157d5f3544d08b7` | `2d9d31600477f2809292aff18291666ef5336d2e` | Bestand wandert in den Reiseplan |
| `components/trips/organisieren/OrganisierenBestand.tsx` | `065bcba3653f5bd8568c3fff5b2d20f64f7fdb72` | `06566761adf89d6528e559e3c62c4d7c296b8919` | optionale Reiseplan-Überschrift |
| `DESIGN_SYSTEM.md` | `0b22a046dd175b6567c5497ad58844f0ce4b6fea` | `7b15d0c40f0adce086300b9f5fb1eaba49ba5190` | heller Seitengrund `#F2F7F4`; Abschnitt 6.15 Merken unverändert |

Die vollständige Pin-Liste steht in `scripts/workspace-merkliste-m0/nachweise/sync-5fac559a/hash-deltas.txt`.

### 10.3 Sechs Pfade auf der neuen Oberfläche

Erneut bestätigt, ohne fachliche Abweichung:

1. Mietwagen: eigene DiscoverCars-Karten und Konto-Herz, Blob unverändert.
2. Aktivitäten / Viator: eigene Karten und Ideen-Herz; Widgets ohne Herz, Blobs unverändert.
3. Unterkunft / Stay22: weiter nur Suchkontext im iFrame, Blob unverändert.
4. Flüge: weiter iFrame oder Booking.com-Linkout, Blobs unverändert.
5. Omio: eigene Richtwertkarten, Merken weiter nur `localStorage`, Blob unverändert.
6. 12Go: Fahrplan-Karten ohne Herz, Blob unverändert.

Die Einstiege liegen jetzt in `Organisieren.tsx` Zeilen 173–186, weil der Bestandsblock fehlt. Die Komponenten selbst sind dieselben.

### 10.4 Nachweise SYNC-1

Skripte schreiben nur nach `scripts/workspace-merkliste-m0/nachweise/sync-5fac559a/`. Die Hash-Prüfung vergleicht jede auf `main` `5fac559aa` verfolgte Datei mit dem Arbeitsbaum.

Lokal auf dem Sync-Arbeitsbaum:

| Lauf | Ergebnis |
| --- | --- |
| Inventar / Hashes / Korridor | 43/43 Nadeln, 11555 Bestandsdateien unverändert, historische Evidence unverändert |
| `npm run check:exports` | PASS, 2435 Dateien, 0 unbegründete Exporte |
| `npm run typecheck` | PASS |
| `npm run lint` | 0 Fehler, 228 bestehende Warnungen |
| `npm run build` | PASS |

## 11. SYNC-2 auf `main` `1fd7803ca547f86f4025fe38d3e5808938a61878`

Reguläre Merge-Synchronisation, kein Rebase, kein Squash, kein Force-Push. Ausgangs-Head `01f2469c80c3d469e5069d76563c1d5e12ecd1b2`. Merge-Commit `306d4cda13cd50c55ff4d0a8d5a8de9bcaf6ca62` mit Parents `01f2469c80c3d469e5069d76563c1d5e12ecd1b2` und `1fd7803ca547f86f4025fe38d3e5808938a61878`. Post-Merge-Main-CI #5440, Run `52134964877`, 12/12 SUCCESS. `origin/main` stand beim Start von SYNC-2 auf genau der Zielbasis.

### 11.1 Vorgelagerte Main-Änderungen seit `5fac559aa`

| Merge auf `main` | Grund |
| --- | --- |
| #1413 `033f8d486` | Stay22-Browsernachweis R1. Produktcode unverändert. `scripts/stay22-browser.mjs` Blob `dd1e1c1ea280bda1cbbd82f49f9ddc476ff9905f` → `306df540c971ff8dbd69d4977b92f673b688fcf6`. `Stay22Ergebnisse.tsx` und `lib/providers/stay22/suche.ts` unverändert. |
| #1408 `1fd7803ca` | RP-02-D0 Reiseplan-Diagnose. Nur Diagnosedokumente und `scripts/workspace-rp02-d0/**`. Keine Merkliste-Datei. |

Kein geschützter Hash-Pin ändert sich gegenüber `5fac559aa`. Deshalb gibt es kein fachliches Hash-Delta an den 30 Pins. Die vorgelagerten Merges erklären die neuen Dateien auf `main`, nicht eine Änderung der sechs Angebots- oder Suchpfade.

### 11.2 Hash-Pins

Alle 30 Pins aus SYNC-1 bleiben byteidentisch. Die Liste steht in `scripts/workspace-merkliste-m0/nachweise/sync-1fd7803c/hash-deltas.txt`. Jeder Eintrag ist `UNCHANGED`.

### 11.3 Sechs Pfade und PO-GO

Erneut bestätigt, ohne fachliche Abweichung:

1. Mietwagen: eigene DiscoverCars-Karten und Konto-Herz.
2. Aktivitäten / Viator: eigene Karten und Ideen-Herz; Widgets ohne Herz.
3. Unterkunft / Stay22: weiter nur Suchkontext im iFrame.
4. Flüge: weiter iFrame oder Booking.com-Linkout.
5. Omio: eigene Richtwertkarten, Merken weiter nur `localStorage`.
6. 12Go: Fahrplan-Karten ohne Herz.

Sasas PO-GO aus Abschnitt 7.3 bleibt unverändert. Konkrete Angebote bleiben von Suchkontexten getrennt. MERKLISTE-M1 bleibt HOLD.

### 11.4 Nachweise SYNC-2

Skripte schreiben nur nach `scripts/workspace-merkliste-m0/nachweise/sync-1fd7803c/`. Die Hash-Prüfung vergleicht jede auf `main` `1fd7803c` verfolgte Datei mit dem Arbeitsbaum. Das Sync-Delta ist an die festen SHAs `01f2469c8`, `306d4cda1` und `1fd7803ca` gebunden.

Lokal auf dem Sync-Arbeitsbaum:

| Lauf | Ergebnis |
| --- | --- |
| Inventar / Hashes / Korridor | 43/43 Nadeln, 30/30 Pins unverändert, 11643 Bestandsdateien unverändert, historische Evidence unverändert |
| `npm run check:exports` | PASS, 2435 Dateien, 0 unbegründete Exporte |
| `npm run typecheck` | PASS |
| `npm run lint` | 0 Fehler, 228 bestehende Warnungen |
| `npm run build` | PASS |

STOP zur unabhängigen TL-Nachabnahme durch «Arbeitsplan Update 14». MERKLISTE-M1 bleibt HOLD.
