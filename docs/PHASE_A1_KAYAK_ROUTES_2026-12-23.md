# Phase A1 – KAYAK-Testvorschau entfernen und Google-Routen-API absichern

Stand: 23.12.2026  
Status: Draft, unabhängige Exact-Head-TL-Abnahme durch «Jetnity Arbeitsplan Update 13»  
Kein Ready, kein Merge, kein Deploy.

`docs/ACTIVE_WORK_STATUS.md` bleibt unverändert, weil Draft #1365 diese Datei schreibt. `DECISIONS.md` bleibt unverändert, weil Draft #1367 diese Datei schreibt.

## Ziel

Zwei PO-freigegebene Korrekturen aus dem Komplett-Audit vom 23.12.2026:

1. Die alte KAYAK-Testvorschau («nicht buchbar» / Beispieldaten) verschwindet aus dem sichtbaren Kundenweg für Flug und Hotel.
2. `POST /api/reisekarte/weg` darf den kostenpflichtigen Google-Routen-Dienst nicht mehr ungeschützt und unbegrenzt aufrufen.

## Umsetzung

- `components/trips/FlugSuche.tsx` und `components/trips/HotelBereich.tsx` zeigen wieder direkt die bestehende reguläre Suche (`/api/flights/search`, `/api/hotels/search`).
- Die Einstiege «Flug suchen» und «Unterkunft suchen» bleiben. Es gibt keinen toten Button und keine zweite Testwelt.
- Die unreferenzierten Dateien unter `components/trips/kayak/` sind entfernt.
- Die sandbox-API `/api/kayak/preview` bleibt hinter `KAYAK_SANDBOX_ENABLED`. Sie ist nicht mehr im Kundenweg verdrahtet.
- Gast- und Kontoreisen nutzen dieselbe Kartenweg-Aktion. Login ist deshalb keine Voraussetzung.
- Die Route prüft Pilot/Origin/`sec-fetch-site`, Sitzung, JSON-Hülle, Koordinaten und ein IP- bzw. Kontingent-Limit, bevor Google aufgerufen wird.
- Fehlende Sitzung bleibt Gast. Eine vorhandene, ungültige Sitzung antwortet mit 401. Überlimit antwortet mit 429 und `Retry-After`. Ungültige Nutzlast antwortet mit 400.

## Grenzen

Keine Startseiten-, DB-, Migrations-, Auth-Config-, RLS-, ENV- oder Production-Änderung. Keine Datei aus #1365, #1367 oder Phase A2.

## Nächster Schritt

Unabhängige Exact-Head-TL-Abnahme. STOP im Draft.
