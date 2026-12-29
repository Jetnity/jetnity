# AIRALO-P1 – Native eSIM-Anzeige, PREPARED_DISABLED

Stand: 29. Dezember 2026  
Auftrag: «Jetnity Arbeitsplan Update 15», AIRALO-P1 und AIRALO-P1-R1  
Zustand: `PREPARED_DISABLED`  
Branch: `feat/airalo-p1-prepared-disabled-20261229`  
Basis: `b57665063c86276e96be688cab128971c78c5417` (Merge von PR #1419)  
Basis-Tree: `e7730aca3c7abffc80921aa0a1df09cf7a6a3c89`  
Kosten: CHF 0  
Ready/Merge/Deploy: nein

`docs/ACTIVE_WORK_STATUS.md`, `ROADMAP.md` und `DECISIONS.md` bleiben unverändert, weil der Schreibkorridor diese Dateien nicht erlaubt. Dieser Bericht ist der persistierte Arbeitsstand dieses Slices.

## Ziel

Native Jetnity-Darstellung «Internet unterwegs» für Airalo über Travelpayouts vorbereiten. Sichtbar nur im isolierten Test-Harness. Im normalen Workspace bleibt der Bereich vollständig unsichtbar.

Öffentliche Travelpayouts-Seiten beschreiben Feed-Felder und die spätere Linkumwandlung. Das tatsächliche Feed-Format und die Länderzuordnung sind nicht vollständig belegt. Deshalb gibt es keinen Airalo-Feed-Parser und kein angenommenes API-Schema. P1 liefert nur den internen normalisierten Vertrag mit synthetischen Fixtures.

## Schreibkorridor

Gegenüber der Basis dürfen nur diese Pfade geändert oder angelegt werden:

- `components/trips/organisieren/Organisieren.tsx` – ausschliesslich der deaktivierte Einbindungspunkt
- `components/trips/organisieren/esim/**`
- `lib/providers/airalo/**`
- `lib/trips/airalo-p1/**`
- `scripts/airalo-p1/**`
- `docs/WORKSPACE_AIRALO_P1_2026-12-29.md`

## PREPARED_DISABLED

- `AIRALO_P1_ZUSTAND` ist `PREPARED_DISABLED`.
- Ein Flag, Query-Parameter, localStorage, fehlender Feed oder fehlender Aktivierungsentscheid öffnen keinen Produktpfad.
- Kein sichtbarer Platzhalter, kein Kaufknopf und keine Fixture im normalen Workspace.
- Testdarstellung nur über `lib/trips/airalo-p1/harness.tsx`.
- Keine Fetch-Implementierung, keine Feed-Abfrage, keine Affiliate-Navigation, keine öffentliche Route.

## Vertrag

Kanonische Aufenthaltscodes aus `trip.stages.countryCode`. Ungültige, mehrdeutige oder fehlende Codes werden nicht geraten. Wiederholte Länder erscheinen einmal. Mehrländerreisen brauchen eine lokale Länderwahl.

Der interne Tarifvertrag prüft Identität, Anbieter, belegte Abdeckung, Datenmenge oder belegtes Unlimited, Gültigkeit, Betrag, ISO-4217-Währung, Verfügbarkeit, optional Netzbetreiber, Preisstand und spätere Zielreferenz. `ZZZ` und unmögliche Daten wie `2026-02-31` werden abgelehnt. Widersprüchliche Duplikate derselben Angebots-ID werden beide verworfen. Ungültige Sätze fallen fail-closed aus. Preise bleiben in der Originalwährung. Es gibt keine CHF-Umrechnung.

Die spätere Travelpayouts-Umwandlung ist als serverseitiger Vertrag vorbereitet, ohne Marker, Project-ID, Token oder echten Link. Zielprüfung erlaubt später nur HTTPS auf `airalo.com`, `www.airalo.com` und `tp.media`. Der Harness nutzt ausschliesslich `https://airalo-p1.invalid/synthetisch/…`.

Hinweistext: «Kauf und Aktivierung bei Airalo. Jetnity kann eine Provision erhalten.»

Keine Änderung an Datenschutzseite, Consent-Policy, CI, ENV, Datenbank, Auth oder RLS.

## Abnahme

Android/TalkBack und echte Providerintegration: `NOT_RUN`.  
A01–A18 stehen im Draft-PR und in den Evidence-Dateien unter `/opt/cursor/artifacts/`.

Die lokale Exact-Head-Browsermatrix läuft in Chromium und Playwright-WebKit, 16/16 ohne SKIP. Fehlt Chromium oder WebKit lokal, schlägt der Vollabnahmelauf fehl. Nur im ausdrücklich erkannten CI-Kontext und nur bei tatsächlich fehlendem WebKit-Binary dürfen die WebKit-Fälle übersprungen werden. Timeouts und andere Browserfehler bleiben Fehler. Der Produkteinbindungspunkt liest keine Query-Parameter und kein `localStorage`. Die eingebundene Organisieren-Komponente bleibt ohne eSIM-Fläche. Ein gesperrter Kaufversuch zeigt den Sperrzustand nur im isolierten Harness.
