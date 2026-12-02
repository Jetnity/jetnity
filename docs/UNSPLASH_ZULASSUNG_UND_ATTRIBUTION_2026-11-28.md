# Unsplash: Richtlinien-Nachweis, Attribution im ⓘ und offene Anfrage (Stand 28. November 2026)

**Status:** Nachweisstand und Entwurf einer Anfrage. **Nichts davon ist von Unsplash bestätigt.** Es wurde keine Anfrage gesendet, keine Zustimmung angenommen und kein Konto bearbeitet. Gehört zum Draft-PR #1326 (TL-Korrekturauftrag Punkt 2 und 3).

**Entscheid bis zum Nachweis: HOLD.** Die öffentliche Aktivierung bleibt aus. Seit ADR-0263 (01.12.2026) gibt es den serverseitigen Schalter `UNSPLASH_PRODUCTION_ENABLED`. Er ist standardmässig aus. Fehlend, ungültig oder nicht eindeutig `true`/`1` bedeutet aus. Zusätzlich müssen `VERCEL_ENV=production`, das Projekt `qscbgcdmivbbnzrcyegn`, ein Dienst-JWT und das gemeinsame Budget passen. Preview schliesst keinen Dienst an. Die übrigen Anbieter bleiben über `providerOpsZustand` hart aus. Ohne eine ausdrückliche, hier abgelegte Bestätigung von Unsplash bleibt der Schalter aus. Kein Agent setzt ihn, beantragt etwas oder bestätigt etwas im Namen des Product Owners. Diese Vorbereitung hat keine neue Anfrage gesendet.

## 1. Offizielle Quellen (am 28. November 2026 abgerufen)

| Quelle | Stand der Seite | Abgerufen |
|---|---|---|
| <https://unsplash.com/documentation> (Abschnitte «Registering your application» und «Rate Limiting») | ohne Datum | ja, Volltext |
| <https://help.unsplash.com/en/articles/2511245-unsplash-api-guidelines> (Übersicht der Richtlinien) | 27. Juli 2026 | ja, Volltext |
| <https://help.unsplash.com/en/articles/2511315-guideline-attribution> | 27. Juli 2026 | ja, Volltext |
| <https://help.unsplash.com/en/articles/2511258-guideline-triggering-a-download> | 27. Juli 2026 | ja, Volltext |
| <https://unsplash.com/privacy> (Datenschutzerklärung von Unsplash) | – | **nicht lesbar**: die Seite verlangt eine Browser-Prüfung mit JavaScript («Anubis»); sie wurde nicht umgangen. Inhalt OFFEN. |
| Die weiterführenden Artikel zu «non-automated, high-quality, authentic» und «replicating the core user experience» | – | **nicht einzeln geöffnet**; es gilt nur der Satz der Übersicht. In der Anfrage unten als Frage enthalten. |

Wörtliche Kernsätze (Englisch, gekürzt):

- Übersicht: «All API uses must use the hotlinked image URLs returned by the API under the photo.urls properties.»
- Übersicht: «When displaying a photo from Unsplash, your application must attribute Unsplash, the Unsplash photographer, and contain a link back to their Unsplash profile. All links back to Unsplash should use utm parameters in the form of ?utm_source=your_app_name&utm_medium=referral.»
- Attribution: «When attributing the use of a photo, we recommend taking the form of: Photo by Annie Spratt on Unsplash». Das ist eine **Empfehlung**; die Pflicht ist: Unsplash, Fotografin oder Fotograf, Link zum Profil, UTM.
- Download: «When your application performs something similar to a download (like when a user chooses the image to include in a blog post, set as a header, etc.), you must send a request to the download endpoint returned under the photo.links.download_location property.» Und: «An action ‹similar to a download of an image› can be thought of as an action where a user does something with the photo, usually inserting or setting it somewhere.» Und: «We’ve found that it’s best to trigger the endpoint asynchronously to make sure that it doesn’t slow down your user’s interactions.» Und: «this is purely an event endpoint used to increment the number of downloads a photo has. You can think of it very similarly to the pageview event in Google Analytics».
- Übersicht: «The API is to be used for non-automated, high-quality, and authentic experiences.»
- Dokumentation: «Initially, your application will be in demo mode and will be rate-limited to 50 requests per hour.» Nach Freigabe 1000 pro Stunde. «Note that only the json requests (i.e., those to api.unsplash.com) are counted.»

## 2. Was Jetnity heute tut, Nachweis im Code und Status

| Richtlinie | Umsetzung in Jetnity | Nachweis | Status |
|---|---|---|---|
| Hotlinking, nur `photo.urls.*` | Der Browser lädt jedes Foto direkt von `images.unsplash.com`; kein Proxy, kein Download in den Speicher von Jetnity, keine eigene Kopie. Die Adresse stammt aus `urls.raw` mit festen Breiten (`w=…`). Host-Prüfung auf `images.unsplash.com` (`unsplash.ts`, `foto.ts`). | `foto.test.ts`, `flaechen.test.ts` («keine Datei unter /images», kein `next/image`), Browser-Abnahme «keine Bilddatei ausser vom Unsplash-Bildnetzwerk» | erfüllt nach Lesart, ungeprüft durch Unsplash |
| Download-Endpunkt | Auslöser ist die **tatsächliche Darstellung** eines Fotos im Browser (`onLoad`), einmal je Foto und Sitzung. Der Server meldet erst dann und wartet auf die Antwort (keine verlorene Hintergrundmeldung). | `verwendung.test.ts`, `verwendung-client.test.ts`, Abnahme Phase 0 und Abschnitt 5 | **Auslegung unbestätigt** (Frage B) |
| Attribution | Unsplash, Fotografin oder Fotograf und Profil-Link mit `utm_source=jetnity&utm_medium=referral` stehen im ⓘ an **jedem** echten Foto (Reisekopf, Karten, Hero, Reiseideen, Entdecken, Etappen inklusive Miniaturen). Es gibt keine sichtbare Namenszeile. Wo das Foto fehlt oder nicht lädt, steht das neutrale Motiv ohne ⓘ. | `bildnachweis` Tests, `flaechen.test.ts`, Abnahme Phase 2b | **Auslegung unbestätigt** (Frage A) |
| Schlüssel vertraulich | Der Zugang liegt nur auf dem Server (`server-only`), nie im Browser-Bundle, nie in Antworten oder Protokollen. | Wächter `eine-bildquelle.test.ts`, Abnahme «Schlüssel im Kopf Authorization, nie in der Adresse» | erfüllt |
| Kein Missbrauch, Limit | Gemeinsames Stundenbudget 40 für Suche, Meldung und Wiederholungen, fail-closed ohne gemeinsamen Speicher. | `budget.test.ts` | **Lücke** (siehe Abschnitt 5) |
| Name der Anwendung | «Jetnity», ohne «Unsplash» im Namen. | – | erfüllt nach Lesart |
| Kein Verkauf unveränderter Fotos, kein Nachbau von Unsplash | Fotos erscheinen nur als Kontextbild eines Ortes. | – | erfüllt nach Lesart |

## 3. Offene Fragen an Unsplash (müssen beantwortet sein, bevor Production aktiviert wird)

- **A. Attribution nur im ⓘ.** Die Pflicht lautet: Unsplash, Fotografin oder Fotograf und Profil-Link. Die Empfehlung «Photo by X on Unsplash» ist nicht verpflichtend formuliert. Offen ist, ob ein Symbol ⓘ, das per Tipp oder Hover (und per Tastatur) die Nennung mit Links zeigt, als «attribute» genügt. Auch an kleinen Etappen-Miniaturen.
- **B. Auslöser der Meldung «Download».** Der Wortlaut nennt Handlungen, bei denen eine Nutzerin oder ein Nutzer das Foto auswählt («chooses the image», «set as a header»). In Jetnity wählt nicht die Person, sondern die Anwendung das Foto zum Ort. Die nächste Entsprechung ist «die Anwendung setzt das Foto als Kopf einer Reise». Jetnity meldet deshalb bei tatsächlicher Darstellung, nicht bei der Suche. Offen ist, ob das für Unsplash als «download-like» gilt und ob ein Foto bei jeder neuen Sitzung erneut gemeldet werden soll oder nur einmal je Anzeige im Zwischenspeicher.
- **C. «Non-automated, high-quality, authentic».** Jetnity sucht serverseitig automatisch nach dem Ortsnamen und wählt das Foto nach festen Plausibilitätsregeln (Ort in den Fotodaten, Querformat, mindestens 1600 px Breite), nicht redaktionell. Offen ist, ob das als «non-automated» gilt.
- **D. Stufe und Limit.** Demo (50 Anfragen pro Stunde) reicht für Production nicht; Produktionsstufe (laut Dokumentation 1000 pro Stunde) setzt die Freigabe der Anwendung voraus. Ohne Freigabe ist ein gemeinsames Budget von 40 pro Stunde über alle Instanzen praktisch unbrauchbar (siehe Abschnitt 5).

## 4. Entwurf der Anfrage (nicht gesendet; Absenderin oder Absender ist der Inhaber des Unsplash-Kontos, also der Product Owner)

Der Kontaktweg (Support-Formular im Help Center oder die Kontaktmöglichkeit im Anwendungs-Dashboard) ist vom Product Owner zu bestätigen. Es wurde keine Adresse angenommen.

> **Subject:** Jetnity – question on attribution via an info icon and on the trigger of the download event (production application)
>
> Hello Unsplash team,
>
> we are preparing the production application for Jetnity (jetnity.com), a travel-planning web app. We use a single, server-side API integration. Photos are only shown as a place image (trip header, trip cards, a home-page hero and inspiration cards, and small thumbnails in the itinerary). Before we apply for production access we would like to confirm three points in writing.
>
> 1. **Attribution.** Every photo carries a small info icon (ⓘ). Activating it (tap, hover, keyboard) shows «Photo by <photographer> on Unsplash», with a link to the photographer’s Unsplash profile and a link to Unsplash, both with `?utm_source=jetnity&utm_medium=referral`. We do not show a permanent visible caption on the image. Does this satisfy the attribution guideline? If not, which visible form do you require?
> 2. **Download event.** Our server chooses one photo per place. We call the download endpoint (`links.download_location`) once per photo, from our server, as soon as the photo has actually been displayed in a visitor’s browser (not on search, not for photos that were discarded or failed to load). Is this the intended trigger for our case, where the application, not the user, sets the photo as the header of a trip? Or do you want one call per view, or a different trigger?
> 3. **Automated selection.** The photo is chosen by the server from the search results using fixed plausibility rules (the photo’s own location data must match the place, landscape orientation, at least 1600 px wide). There is no manual curation. Is this compatible with the guideline «non-automated, high-quality, and authentic experiences»?
>
> Technical facts: hotlinked `photo.urls` only; no copy or proxy of image files; access key only on our server; a combined hourly budget for search and download requests below the rate limit; no use of photos on products or prints; the application name does not contain «Unsplash».
>
> Thank you,
> <Name und Rolle des Product Owners, Konto-Kennung>

## 5. Gemeinsames Stundenbudget: konkrete Lücke und Optionen (TL-Auftrag Punkt 1)

Geprüft wurde, ob ein **bereits vorhandener, genehmigter** Mechanismus ein instanzübergreifendes, atomares Budget garantiert. Ergebnis: **nein.**

| Kandidat | Befund | Verwendbar |
|---|---|---|
| Persistente Kostenschranke aus S6-A | Nur Port und Typen; nicht angewandt; die Domänenprüfung der Tabelle schliesst Unsplash aus; das Gate ist hart aus. | nein |
| `modell_kontingent_beanspruchen` | Prüfung `funktion in ('reisevorschlag')`; hätte eine Schemaänderung gebraucht. | nein |
| `reisewetter_reservieren_v1` | Lokal und nicht angewandt. | nein |
| Zähler im Prozess | Je Instanz, nicht global. | **entfernt** (ADR-0259), nie als PASS |

Darum gilt: Ohne einen registrierten gemeinsamen Speicher (`GemeinsamesBudget`, Port in `lib/travel-images/budget.ts`) erlaubt Jetnity **keine einzige** Anfrage an Unsplash (fail-closed, Grund `ohne-gemeinsames-budget`), auch nicht lokal und nicht in Preview. Ein prozesslokaler Zähler ist nicht zulässig (ADR-0259).

**Entscheid 29.11.2026 (Product Owner, Draft #1326, ADR-0258): Option A ist freigegeben, Optionen B, C, D und E sind abgelehnt.** Freigegeben sind der Code, das SQL, der Rollback und die Prüfung in einer isolierten lokalen Datenbank. Die Anwendung auf eine gehostete Datenbank, auch DEVELOPMENT, ist nicht freigegeben.

Umgesetzt und nicht angewendet: `scripts/db/unsplash-budget-1/` (Installationsreihenfolge in einer Transaktion, Rechte, RLS nur für die neuen Objekte, Rollback ohne `CASCADE` und ebenfalls in einer Transaktion, Vor- und Nachprüfung, SHA-256 in `checksums.sha256`). Der Zähler ist ein rollendes 60-Minuten-Fenster, höchstens 40 Aufrufe, Datenbankuhr, keine Rückerstattung, eine gemeinsame Sperre, die eine kürzere Frist nicht verkürzt. Vor dem Absenden lässt `unsplash_budget_freigeben` eine offene Sendung mit einer eigenen Kennung stehen. Solange sie steht, ist jede weitere Freigabe ein Nein, auch in einem anderen Prozess. Sie verschwindet erst, wenn der Antwortkörper vollständig verarbeitet ist, und nur mit derselben Kennung, oder zusammen mit einer erfolgreich geschriebenen Limitsperre derselben Kennung. Eine verlorene oder unvollständige Antwort lässt sie stehen. Eine verspätete Abschlussmeldung einer früheren Kennung lässt eine spätere Sendung stehen. `lib/travel-images/budget-datenbank.ts` benutzt den bestehenden Dienst-Schlüssel und die bestehende Projekt-URL, schliesst nur bei `VERCEL_ENV=development` an und nur, wenn der vollständige Origin genau das bekannte DEVELOPMENT-Projekt über HTTPS ohne abweichenden Port ist. Eine schon angeschlossene Datenbankverbindung wird bei einer ungültigen Umgebung getrennt. Production, Preview, HTTP, fremde Hosts und `next dev` schliessen ihn nicht an. `install.sql` schreibt nicht selbst fest; die Nachprüfung in derselben Sitzung prüft Rechte einschliesslich `MAINTAIN` und Spalten, `BYPASSRLS`, Constraints, Identität und Trigger und enthält das `COMMIT`. Solange das Paket nicht installiert ist, schlägt der Aufruf fehl und es erscheint das neutrale Motiv. Keine neue Umgebungsvariable, keine neuen Kosten, kein Fotospeicher. Die Korrekturen vom 29.11.2026 (ADR-0259, ADR-0260, ADR-0261) sind im selben Draft. B24 prüft den abgebrochenen Antwortkörper über den echten Adapter in zwei getrennten Prozessen gegen isoliertes PostgreSQL 17. Die Nachprüfung sortiert ihre Katalogvergleiche mit `COLLATE "C"` (ADR-0262). Die Installation wartet auf ein neues ausdrückliches PO-Go. Das Go für `17c42138b` gilt dafür nicht. Ein Dev-Installations-Go gibt es nicht.

- **A.** Freigegeben und vorbereitet, nicht angewendet.
- **B.** Abgelehnt.
- **C.** Abgelehnt. Eine Production-Stufe ersetzt das gemeinsame Budget nicht.
- **D.** Abgelehnt.
- **E.** Abgelehnt.

## 6. Ausnahmen

**Fortschreibung 29.11.2026 (PO-Entscheid).** Die Linkvorschau ist `public/images/jetnity-og.jpg` (Wortmarke auf Markengrund, ADR-0257). `hero-bali-og.jpg`, `hero-bali.png` und `jetnity-reiseplaner-share.png` sind aus dem Baum; die Git-Historie behält sie. Die Atlas-Ausnahme (`public/images/reiseatlas/*`, Kartenbild, kein Ortsfoto) bleibt.

## 7. Nächster Schritt

1. Product Owner liest Abschnitt 3, entscheidet, ob und wie die Anfrage in Abschnitt 4 gesendet wird, und legt die Antwort **wörtlich** (mit Datum und Absender) in dieses Verzeichnis (`docs/`) ab.
2. Option A ist entschieden (Abschnitt 5, ADR-0258). Der nächste Schritt dafür ist ein ausdrückliches PO-Go, das Paket auf der gehosteten DEVELOPMENT-Datenbank anzuwenden. Vorher kein Preview-Test mit echtem Zugang.
3. Erst nach dieser Installation kann über Preview mit echtem Zugang und anschliessend über Production gesprochen werden.
