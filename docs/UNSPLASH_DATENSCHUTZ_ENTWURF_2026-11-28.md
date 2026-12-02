# Unsplash: Datenfluss und Entwurf eines Datenschutzhinweises (Stand 28. November 2026)

**Status: ENTWURF, nicht live, nicht rechtlich geprüft.** Dieses Dokument ändert weder die Datenschutzerklärung (`/privacy`) noch Einstellungen oder Verträge bei PrivacyBee, noch eine Einwilligung. Es ist weder eine rechtliche Freigabe noch ein Hinweis, dass der Entwurf genügt. Gehört zum Draft-PR #1326 (TL-Korrekturauftrag Punkt 4). Stand 01.12.2026: der Production-Schalter `UNSPLASH_PRODUCTION_ENABLED` ist aus (ADR-0263). Solange er aus ist, fliesst in Production nichts an Unsplash. PrivacyBee bleibt unberührt.

## 1. Datenfluss (aus Code und Abnahme belegt, wo nicht anders vermerkt)

| # | Von → nach | Was fliesst | Besucherdaten dabei | Beleg |
|---|---|---|---|---|
| 1 | Browser → `jetnity.com/api/travel-images` | Ortskennung (GeoNames) und Land. Nie ein Name, den der Browser sendet. | Verbindungsdaten wie bei jeder Seite von Jetnity | `route.ts`, `query.ts` |
| 2 | Server von Jetnity → `api.unsplash.com/search/photos` | Suchbegriff (öffentlicher Ortsname und Land, aus der Datenbank), Zugangsschlüssel im Kopf `Authorization` | **keine** (nicht die IP, der User-Agent oder Cookies der Besucherin oder des Besuchers) | `unsplash.ts`, Abnahme «Schlüssel im Kopf Authorization» |
| 3 | **Browser → `images.unsplash.com`** (direkt, Pflicht laut Richtlinie «Hotlinking») | Anfrage der Bilddatei | **Ja:** IP-Adresse, Angaben des Browsers (User-Agent), Zeitpunkt, Adresse der Bilddatei mit Foto-Kennung und Breite. **Kein Referer:** die Bilder tragen `referrerPolicy="no-referrer"`, die Adresse der Jetnity-Seite wird nicht mitgesendet. Ob Unsplash oder sein Bild-Auslieferer dabei Cookies setzt oder Protokolle führt: **nicht belegt** (siehe Abschnitt 4). | `flaechen.test.ts` (jede Bildfläche trägt `no-referrer`), Abnahme |
| 4 | Browser → `jetnity.com/api/travel-images/verwendet` (POST) | Eine signierte Meldekennung des Fotos, sonst nichts. Ohne Cookies (`credentials: 'omit'`). Erst, wenn das Foto im Browser geladen ist. | Verbindungsdaten wie bei jeder Seite von Jetnity; kein Besucherbezug im Inhalt | `verwendung-client.ts`, `verwendet/route.ts`, Abnahme Phase 0 |
| 5 | Server von Jetnity → `api.unsplash.com/photos/<id>/download` | Foto-Kennung samt Parameter `ixid`, Zugangsschlüssel | **keine** | `unsplash.ts`, Abnahme Abschnitt 5 |
| 6 | Browser → `unsplash.com` (nur nach Klick auf einen Link im ⓘ) | Aufruf der Fotografen- oder Unsplash-Seite mit `utm_source=jetnity&utm_medium=referral`, in neuem Tab mit `rel="noopener noreferrer"` | Browser baut die Verbindung selbst auf; dann gelten die Hinweise von Unsplash | `bildnachweis.tsx` |
| 7 | Im Browser: Sitzungsspeicher `jetnity.unsplash.verwendet` | Höchstens 60 Foto-Kennungen, damit ein Foto je Sitzung nur einmal gemeldet wird. Kein Cookie, nie auf dem Server gespeichert, ohne Personenbezug, endet mit der Sitzung. | – | `verwendung-client.ts` |

Weitere Fakten: Der Schlüssel liegt nur auf dem Server und erscheint nie in Antworten, Protokollen oder im Browser-Bundle (Wächter und Abnahme). Die Content-Security-Policy erlaubt Bilder von `https:`; `images.unsplash.com` ist damit erlaubt, ohne dass `next.config.js` geändert wurde. Es gibt keinen Zähler, kein Pixel und keine Analyse für Unsplash. Datenbank, Auth und Einwilligungen sind nicht berührt.

## 2. Was die vorhandenen Texte heute sagen

- **`/privacy`** (`app/(public)/privacy/page.tsx`): Der Haupttext ist das eingebettete PrivacyBee-Widget (nur auf Host `jetnity.com`; in Preview und lokal wird kein Vendor-Script geladen, siehe `docs/PRIVACYBEE_INTEGRATION_CONTRACT_2026-08-29.md`, ADR-0213). Dazu stehen lokale Abschnitte zu Stay22, Booking.com, Omio, DiscoverCars, Viator und GetYourGuide. **Es gibt keinen Abschnitt zu Unsplash.** Der Inhalt von PrivacyBee ist in dieser Umgebung **nicht lesbar** (kein Zugang zu Production oder zum Cockpit, und der Auftrag schliesst beides aus): ob dort Unsplash steht, ist **OFFEN**.
- **`/datenquellen#unsplash`** (`app/(public)/datenquellen/page.tsx`): ist eine Quellenseite, keine Datenschutzerklärung. Sie nannte bisher «Dass ein Foto gezeigt wurde, meldet der Server von Jetnity an Unsplash». Seit diesem PR stimmt das präziser so: der Browser meldet die Darstellung an den Server von Jetnity, und der Server meldet sie an Unsplash (Zeile 4 und 5 oben). Dieser Satz wurde im Draft angepasst (Quellenseite, nicht die Datenschutzerklärung); die Anpassung ist eine Tatsachenkorrektur und keine Rechtsaussage.

## 3. Entwurf des Hinweises (Schweizer Rechtschreibung, ss; zur Prüfung, nicht zur Veröffentlichung)

Vorschlag für einen eigenen Abschnitt neben den bestehenden Anbieterabschnitten auf `/privacy` oder, wenn PrivacyBee den Haupttext hält, als dort zu pflegender Abschnitt. Platz und Weg entscheidet der Product Owner mit der Rechtsberatung.

> **Fotos von Unsplash**
>
> Die Ortsbilder auf der Startseite, bei den Reiseideen, im Kopf einer Reise und bei den Etappen stammen von Unsplash. Dein Browser lädt jedes Foto direkt von den Servern von Unsplash. Dabei erhält Unsplash technisch bedingt Verbindungsdaten, insbesondere deine IP-Adresse, Angaben zu deinem Browser und die Adresse des Fotos. Die Adresse der Jetnity-Seite, die du gerade ansiehst, gibt dein Browser nicht weiter. Jetnity übergibt Unsplash keine Angaben zu dir oder zu deiner Reise.
>
> Die Suche nach einem passenden Foto und die Meldung, dass ein Foto angezeigt wurde, laufen über den Server von Jetnity. Sie enthalten nur den öffentlichen Ortsnamen beziehungsweise die Kennung des Fotos, nie Angaben zu Besucherinnen und Besuchern. Damit Jetnity ein Foto nicht mehrfach meldet, merkt sich dein Browser für die Dauer der Sitzung die Kennungen bereits gemeldeter Fotos (Sitzungsspeicher, kein Cookie).
>
> Tippst du auf das Symbol ⓘ und öffnest einen Link, verlässt du Jetnity; dann gelten die Datenschutzhinweise von Unsplash: <https://unsplash.com/privacy>. [OFFEN, zu klären: verantwortliche Gesellschaft, Sitz und Länder der Bearbeitung von Unsplash, Rechtsgrundlage, Cookies beim Bild-Auslieferer. Erst nach Prüfung von Unsplash’ eigener Erklärung ergänzen; nichts davon wird hier behauptet.]

## 4. Offen, bevor der Hinweis verwendet oder die Anbindung öffentlich aktiv wird

1. **Unsplash’ Datenschutzerklärung** (<https://unsplash.com/privacy>) war nicht lesbar (Browser-Prüfung mit JavaScript, nicht umgangen). Zu klären: verantwortliche Gesellschaft, Sitz, Länder der Bearbeitung (Ausland, Hinweispflicht nach Schweizer Datenschutzgesetz), Cookies beim Bild-Auslieferer, Aufbewahrung von Protokollen, ob Unsplash als eigene Verantwortliche auftritt (dann kein Auftragsbearbeitungsvertrag, aber Offenlegung).
2. **Rechtsgrundlage und Einwilligung.** Das direkte Laden von Bildern bei einem Dritten übermittelt die IP-Adresse. Für Besucherinnen und Besucher aus der EU gibt es dazu Rechtsprechung zu dynamisch eingebundenen Drittinhalten (zum Beispiel LG München I, Urteil vom 20. Januar 2022, 3 O 17493/20, zu Google Fonts); das ist ein Hinweis auf eine Prüfpflicht, keine Bewertung durch diesen Entwurf. Optionen: (a) Offenlegung genügt; (b) Fotos erst nach Einwilligung über das Einwilligungswerkzeug (bis dahin das neutrale Motiv); (c) Bilder über einen eigenen Auslieferungsweg: **nicht möglich**, weil Unsplash Hotlinking verlangt. Das ist eine Entscheidung des Product Owners mit der Rechtsberatung; hier nichts davon umgesetzt.
3. **PrivacyBee.** Offen: (a) ob die Datenschutzerklärung bei PrivacyBee Unsplash enthält oder ergänzt werden muss, (b) ob die Einwilligungs- und Banner-Entscheidung aus dem Vertrag (kein Banner, solange es keine Tracker gibt; Entscheid beim Product Owner) mit Dritt-Bildern neu zu bewerten ist, (c) Vertrag und Auftragsbearbeitung mit PrivacyBee sind unverändert. Der Inhalt bei PrivacyBee wurde **nicht gelesen** und nichts dort geändert.
4. **Sitzungsspeicher.** Der Eintrag `jetnity.unsplash.verwendet` ist technisch notwendig für die Vermeidung von Doppelmeldungen und enthält keine Personendaten; ob er in die Hinweise zu «Cookies und ähnliche Technologien» gehört, ist mit dem übrigen Text abzustimmen.
5. **Verzeichnis der Bearbeitungen.** Eintrag für Unsplash (Bildauslieferung, Meldung «Download») ist von Jetnity noch nicht geführt; dieser PR legt keinen an.

## 5. Nächster Schritt

Product Owner und Rechtsberatung prüfen Abschnitt 3 und 4. Erst danach wird der Abschnitt in die Datenschutzerklärung (PrivacyBee oder lokal) übernommen. Der Schalter `UNSPLASH_PRODUCTION_ENABLED` bleibt bis zu dieser Prüfung und der Anbieterzulassung aus. Solange er aus ist, fliessen in Production keine Daten an Unsplash.
