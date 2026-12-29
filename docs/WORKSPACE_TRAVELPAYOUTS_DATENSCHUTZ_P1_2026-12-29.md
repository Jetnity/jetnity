# TRAVELPAYOUTS-DATENSCHUTZ-P1 – Datenschutzerklärung zur Travelpayouts-Flugsuche

Stand: 29. Dezember 2026  
Auftrag: «Jetnity Arbeitsplan Update 15», TRAVELPAYOUTS-DATENSCHUTZ-P1  
Zustand: Draft, technische Release-Pflichtprüfung, keine juristische Abschlussbestätigung  
Branch: `docs/travelpayouts-datenschutz-p1-20261229`  
Basis: `main` `a654eccc7c0de0d5d498e8be42dba3d7546909a3`  
Kosten: CHF 0  
Ready/Merge/Deploy: nein

`docs/ACTIVE_WORK_STATUS.md` bleibt bytegleich (`90bb112f8006faf5285d51b9fcfeb2183556beb8`), weil der Schreibkorridor diese Datei nicht erlaubt. Dieser Bericht ist der persistierte Arbeitsstand dieses Slices.

## Ziel

Die Datenschutzerklärung bildet die tatsächliche Travelpayouts-Flugsuche und den getrennten Widget-Host ab. Keine Änderung an der Flugsuche, keine Provider-Aktivierung, keine neuen Verträge.

## Schreibkorridor

Gegenüber der Basis dürfen nur diese Pfade geändert oder angelegt werden:

- `app/(public)/privacy/page.tsx`
- `lib/legal/travelpayouts-datenschutz-p1/`
- `docs/WORKSPACE_TRAVELPAYOUTS_DATENSCHUTZ_P1_2026-12-29.md`

Flugsuche, Widgets, Provider, `docs/ACTIVE_WORK_STATUS.md` und die Dateien von PR #1422/#1423 bleiben unverändert.

## Beobachteter Code-Stand

Die folgenden Aussagen stammen aus dem Arbeitsbaum auf Basis `a654eccc7c0de0d5d498e8be42dba3d7546909a3`.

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

Nicht übergeben werden Reise-IDs, Namen, Budgets, Notizen, gespeicherte Buchungen und Kontodaten. `widgets/travelpayouts/bootstrap.js` akzeptiert nur diese drei Query-Schlüssel und lädt danach `https://tpwgts.com/wl_web/main.js?wl_id=24468`.

### Getrennter Widget-Host

- `lib/providers/travelpayouts/suche.ts` verlangt einen eigenen Ursprung und lehnt `jetnity.com` ab.
- `next.config.js` erlaubt in `frame-src` den öffentlichen Host `https://jetnity-flight-widget.vercel.app`.
- Live gelesen am 29.12.2026: `https://jetnity-flight-widget.vercel.app/` liefert dasselbe Bootstrap-Dokument wie `widgets/travelpayouts/index.html`. Referrer-Policy und Dokument-Meta sind `origin`.
- Der iframe setzt `referrerPolicy = 'origin'`. Der Widget-Host erhält damit die Herkunftsadresse, nicht den vollständigen Jetnity-Seitenpfad.

### Einwilligung und Widerruf

`lib/providers/travelpayouts/rahmen.ts`:

- Ohne erlaubte Datenschutzeinstellung entsteht kein iframe; die Phase ist `datenschutz`.
- Eine ausdrückliche CMP-Lesung erlaubt den Rahmen nur, wenn alle optionalen Kategorien erfüllt sind.
- Fehlt die CMP-API, war sie nie beobachtet und ist `CMP_RELEASE_AUTHORIZED` falsch, darf der Rahmen laden. `CMP_RELEASE_AUTHORIZED` ist in `lib/privacy/privacybee-cmp/vertrag.ts` `false`.
- `privacybee:consent-changed`, Fokus und `pageshow` prüfen erneut. Ablehnung oder Widerruf entfernen den Rahmen.
- Eine zuvor beobachtete CMP, die später fehlt, öffnet den Rahmen nicht wieder. Die Beobachtung liegt in `sessionStorage` unter `jetnity:flugsuche-cmp-observed`.
- Die Fusszeilen-Schaltfläche «Datenschutz-Einstellungen» bleibt unsichtbar, solange das gebackene CMP-Gate nicht erlaubt (`components/privacy/PrivacyBeeCmpPreferences.tsx`).

### Nicht Gegenstand der aktuellen App-Einbettung

`widgets/travelpayouts/entdecken.html` und `entdecken.js` liegen auf dem Widget-Host. Im App-Code setzt derzeit nur `rahmen.ts` den Pfad `/entdecken.html` als erlaubten iframe-Pfad. Eine aktuelle Organisieren-Suche lädt diesen Pfad nicht.

## PrivacyBee-Abgleich

Öffentlich gelesen am 29.12.2026:

- https://jetnity.com/privacy
- https://app.privacybee.io/v/cmuj24t7p05512zwul6dghfhu?lang=de&type=dsgvo

Die veröffentlichte PrivacyBee-Fassung vom 17. Dezember 2026 nennt Verantwortliche, allgemeine Grundsätze, Cookies, Supabase, Infomaniak, Vercel und PrivacyBee. Travelpayouts, Stay22, Booking.com, Omio, DiscoverCars, Viator, GetYourGuide und Unsplash kommen darin nicht vor. Die Jetnity-Seite ergänzt die eingebundenen Dienste unterhalb der PrivacyBee-Einbettung. Genau dort fehlte Travelpayouts.

Auf localhost und Preview bleibt die PrivacyBee-Einbettung wegen der Host-Sperre auf `jetnity.com` aus. Der neue Abschnitt ist trotzdem Teil der serverseitig gerenderten Jetnity-Seite.

## Offizielle Travelpayouts-Hinweise

Gelesen am 29.12.2026:

1. Travelpayouts Privacy Policy, Fassung 24.12.2026  
   https://support.travelpayouts.com/hc/en-us/articles/360004121052-Privacy-Policy  
   Gilt für travelpayouts.com, App, Partnerkonto und Support. Deckt ausdrücklich **nicht** die Verarbeitung von Besucherdaten auf Partnerwebsites durch Widgets, Affiliate-Links oder Drive.

2. Travelpayouts Tools Privacy Policy, Fassung 24.12.2026  
   https://support.travelpayouts.com/hc/en-us/articles/42058019787794-Travelpayouts-Tools-Privacy-Policy  
   Gilt für Widgets und Suchformulare. Beim Öffnen einer Seite mit Widget verarbeitet Travelpayouts IP-Adresse, Browser-User-Agent, Seitenadresse, Widget-Einstellungen und den Marker. Suchangaben wie Route, Daten und Passagierzahl dienen dem Öffnen der Ergebnisse. Cookies sind dort vor allem für Drive und Affiliate-Klicks beschrieben, nicht als eigene Widget-Cookie-Tabelle.

3. Cookie Policy der Travelpayouts-Website  
   https://support.travelpayouts.com/hc/en-us/articles/360004121072-Cookie-Policy  
   Beschreibt Cookies auf travelpayouts.com, nicht die Jetnity-Einbettung.

4. Partner-ID / Marker  
   https://support.travelpayouts.com/hc/en-us/articles/203955653-ID-and-SubID-Affiliate-marker-and-additional-marker  
   Die Partner-ID wird Affiliate-Werkzeugen einschliesslich White Labels zugeordnet. Nach einem Klick kann sie laut dieser Hilfeseite 30 Tage im Cookie liegen. Diese Frist steht nicht im kundensichtbaren Jetnity-Text, weil die Tools-Policy die Speicherdauer an das jeweilige Programm bindet.

5. White Label Widget  
   https://support.travelpayouts.com/hc/en-us/articles/26857907357458-Setting-up-a-White-Label-with-Widget-type  
   Bestätigt das Ladeskript `https://tpwgts.com/wl_web/main.js?wl_id=…`.

6. Aviasales Privacy Policy, als möglicher Zielanbieter nach Widget-Nutzung  
   https://www.aviasales.com/privacy  
   Die Tools-Policy sagt, dass geöffnete Markenwebsites eigene Verantwortliche sind. Ob ein konkreter Buchungsklick Aviasales oder einen anderen Anbieter öffnet, ist in diesem Slice nicht neu gemessen.

Die kundensichtbare Seite verlinkt die Tools Privacy Policy, weil nur sie die Widget-Besucher abdeckt.

## Kundensichtbare Ergänzung

In `app/(public)/privacy/page.tsx`:

- Inhaltsverzeichnis-Eintrag `Flugsuche mit Travelpayouts`
- Abschnitt `#travelpayouts` mit Suchdaten, Ladezeitpunkt, Verbindungsdaten, Partnerzuordnung, Cookies oder ähnlichen Technologien, Einwilligung und Widerruf
- Link auf die Tools Privacy Policy

Nicht behauptet: Aufbewahrungsfristen, Drittlandübermittlungen, konkrete Cookie-Namen, Trackingzwecke über die zitierten Anbieterhinweise hinaus.

## Offene Punkte

- Die PrivacyBee-Fassung selbst nennt Travelpayouts weiterhin nicht. Dieser Slice ändert nur den Jetnity-Abschnitt.
- Ob und welche Cookies das White-Label-Widget `wl_id=24468` im getrennten Rahmen tatsächlich setzt, wurde hier nicht im Browser gegen den Anbieter gemessen.
- Die numerische Partnerkennung `804084` steht in `widgets/travelpayouts/README.md` und in `entdecken.js`, nicht in der White-Label-iframe-URL. Der kundensichtbare Text nennt deshalb die Partnerkennung ohne Zahl.
- `CMP_RELEASE_AUTHORIZED` bleibt `false`. Die sichtbare Fusszeilensteuerung «Datenschutz-Einstellungen» ist auf dem aktuellen Stand nicht freigeschaltet. Die Flugsuche respektiert eine vorhandene CMP trotzdem.
- Die White-Label-Prüfung in `bootstrap.js` akzeptiert das Muster ohne `w`- und `f`-Präfix. Ob Premium Economy und First Class den Anbieterrahmen durchgängig erreichen, bleibt der offene Prüfpunkt aus dem Travelpayouts-Nachtrag, nicht Gegenstand dieses Datenschutzslices.
- Der README-Hinweis auf die anbieterseitige `citizenship: "RU"` ist unverändert offen und wird hier nicht als Jetnity-Übermittlung dargestellt.
- Speicherung, Drittlandtransfer und Tracking durch Travelpayouts oder Zielanbieter sind nur in deren eigenen Hinweisen beschrieben und hier nicht unabhängig geprüft.
- Physische Geräte, Production-Einbettung nach Merge und eine juristische Abschlussprüfung sind nicht Teil dieses Slices.

## Tests

Lokal ausgeführt:

- `lib/legal/travelpayouts-datenschutz-p1/seite.test.ts`
- `lib/legal/privacybee-integration.test.ts`
- `lib/activities/getyourguide/grenze.test.ts`

Ergebnis vor dem Commit: 19/19 PASS.

Keine Änderung an TypeScript-Verträgen der Flugsuche. Production-Build und Pflicht-CI folgen auf dem Draft-PR.

## Nächster Schritt

STOP zur unabhängigen Exact-Head-Abnahme durch den Technical Lead. Kein Ready, kein Merge, kein Deploy. Die Datenschutzkorrektur bleibt Production-Release-Blocker für #1422, nicht zusätzlicher Merge-Blocker nach erfolgreichem R2.
