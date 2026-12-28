# MERKLISTE-M1A – Isolierter Such- und Verbindungshinweis-Vertrag

Stand: 28. Dezember 2026  
Auftrag: «Jetnity Arbeitsplan Update 14», MERKLISTE-M1A  
Zustand: `PREPARED_DISABLED`  
Branch: `cursor/workspace-merkliste-m1a-4507`  
Basis: `960802ba005a1e7b957bbd01e6f50e7bd6970540` (Merge von PR #1414)  
Post-Merge Main-CI laut Auftrag: #5449 / Run `52190255420`, 12/12 SUCCESS  
Kosten: CHF 0  
Ready/Merge/Deploy: nein

`docs/ACTIVE_WORK_STATUS.md`, `ROADMAP.md` und `DECISIONS.md` bleiben unverändert, weil der Schreibkorridor nur neue Dateien erlaubt. Dieser Bericht ist der persistierte Arbeitsstand dieses Slices.

Grundlage: [MERKLISTE-M0](WORKSPACE_MERKLISTE_M0_2026-12-27.md). Die Tabelle `saved_offers` speichert konkrete Angebotsreferenzen. Suchen und Verbindungshinweise brauchen deshalb einen eigenen Vertrag. Die tatsächliche Kontopersistenz ist nicht Teil dieses Auftrags.

## Ziel

Ein isoliertes, getestetes TypeScript-Modell für die vom Product Owner freigegebenen vier zusätzlichen Merkarten:

- Unterkunftssuche
- Flugsuche
- Omio-Verbindungshinweis
- 12Go-Fahrplanhinweis

Kein produktiver Verbraucher. Keine Datenbankmigration. Keine Schreibfunktion für das Konto. Keine Änderung bestehender `saved_offers`-Verträge. Mietwagen- und Aktivitätsherzen bleiben unverändert. Drittanbieter-Widgets bleiben unverändert.

## Vertrag

`lib/saved-offers/merkliste-m1-1/vertrag.ts` trennt drei Familien:

| Familie | Arten | Bedeutung |
| --- | --- | --- |
| `konkretes_angebot` | bestehende Angebotskategorien | Einzelangebot mit konkreter HTTPS-Adresse, keine Suchseite |
| `suche` | `unterkunftssuche`, `flugsuche` | ausdrücklich gespeicherte Suche, kein einzelnes Hotel und keine einzelne Verbindung |
| `verbindungshinweis` | `omio`, `twelve_go` | Richtwert oder Fahrplanhinweis, keine Abfahrt und keine Reservierung |

Nur `merkenVorbereiten()` mit `ausdruecklich: true` nimmt eine Suche oder einen Hinweis an. Das blosse Anzeigen eines Stay22- oder Flugrahmens merkt nichts.

Beschriftungen machen die Trennung sichtbar:

- `Unterkunftssuche in …`
- `Flugsuche ZRH–BKK`
- `Omio-Verbindungshinweis …`
- `12Go-Fahrplanhinweis …`

## Identität und Duplikate

Die Identität ist ein SHA-256 über kanonische Felder. Familie und Art stehen immer am Anfang, damit eine Unterkunftssuche nie mit einem Hotelangebot und ein Omio-Hinweis nie mit einem 12Go-Hinweis zusammenfällt.

- Unterkunftssuche: Ort, Anreise, Abreise, Gäste, Zimmer, Währung, Filter, optionale Koordinaten
- Flugsuche: Flugart, Flughäfen, Daten, Reisende, Kabine
- Omio: Orte, Datum, Modus. Zug und Bus derselben Strecke bleiben zwei Hinweise
- 12Go: Land, Orte, Modus, optionale GeoNames-IDs. Kein Reisetag

`listeAufnehmen()` legt denselben Eintrag kein zweites Mal an und gibt den bestehenden zurück. Das ist ein In-Memory-Vertrag, keine Kontoschreibfunktion.

## Wahrheit und Datenschutz

Jeder geprüfte Eintrag trägt:

- `preisGeprueft: false`
- `verfuegbarkeitGeprueft: false`
- `buchungBestaetigt: false`
- `abfahrtBestaetigt: false`
- `reservierung: false`

Abgelehnt werden unter anderem Tokens, E-Mail, Passnummer, erfundene Abfahrt, Verfügbarkeit, Preis als aktueller Nachweis und Buchungsbestätigung. Ein 12Go-Hinweis mit Reisedatum wird abgelehnt, weil der Fahrplan nicht für einen bestimmten Reisetag gilt. Such- und Embed-Adressen gelten nicht als konkretes Angebot.

Gespeichert werden nur die Such- und Hinweisfelder, die Jetnity schon kennt. Keine Widget-URL, kein Affiliate-Token, kein Reisendenname.

## Isolation

`zustand.ts` setzt `PREPARED_DISABLED`. `kontoPersistenz()` schreibt nichts.

Kein Pfad unter `app/`, `components/`, `hooks/`, `lib/` ausserhalb dieses Moduls, `types/`, `config/`, `utils/`, `styles/`, `apps/`, `widgets/` oder `supabase/` importiert `merkliste-m1-1`.

Bestehende Dateien, darunter `lib/saved-offers/contract.ts`, `actions.ts`, die Herz-Komponenten, Stay22, Travelpayouts, Omio, 12Go und die Migration `saved_offers`, bleiben Hash-Pins.

## Tests

Dauerhafte Regression, automatisch in `npm run test:core` und damit in der bestehenden CI, weil `lib/**/*.test.ts` zur Originalfamilie gehört:

```
node --import tsx --test lib/saved-offers/merkliste-m1-1/vertrag.test.ts
node scripts/workspace-merkliste-m1a/pruefen.mjs
```

Die Dauerprüfung verlangt keine unveränderte Exact-Head-Basis. Spätere unabhängige Dateien blockieren sie nicht.

Historische Exact-Head-Korridorprüfung, nur für diese PR-Abnahme:

```
node scripts/workspace-merkliste-m1a/pruefen.mjs --historisch
node scripts/workspace-merkliste-m1a/pruefen.mjs --historisch --root <isolierter-checkout>
```

Gegenproben mit zusätzlichen Dateien oder geänderten Bestandsdateien laufen nur in isolierten temporären Klonen. Der echte Arbeitsbaum wird dafür nicht beschrieben.

`scripts/workspace-merkliste-m1a/pruefen.mjs` selbst ist kein eigener CI-Job. Die Dauerprüfung wird von `vertrag.test.ts` aufgerufen und läuft dadurch in `test:core` mit.

## Nicht-Ziele

- keine UI, kein Herz, keine Merkliste-Seite
- keine Kontopersistenz, keine Migration, kein RLS
- keine Änderung von `saved_offers`
- keine Provider-Aufrufe
- kein Eingriff in Stay22, Travelpayouts, Viator, GetYourGuide, Omio-`localStorage` oder 12Go-Karten
- kein Ready, kein Merge, kein Deploy

## Offene Punkte

- Kontopersistenz der vier Merkarten bleibt ein späterer Slice und kann ein Schema-/RLS-Gate berühren.
- `docs/ACTIVE_WORK_STATUS.md` konnte wegen des Schreibkorridors nicht nachgeführt werden.
- Der bevorzugte Branchname `feat/workspace-merkliste-m1a-20261228` wurde nicht verwendet; der Cloud-Agent-Korridor verlangt `cursor/…-4507`.

## Nächster Schritt

STOP zur unabhängigen Exact-Head-Abnahme durch «Jetnity Arbeitsplan Update 14».
