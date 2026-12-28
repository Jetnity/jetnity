# MERKLISTE-M1A – Isolierter Such- und Verbindungshinweis-Vertrag

Stand: 28. Dezember 2026  
Auftrag: «Jetnity Arbeitsplan Update 14», MERKLISTE-M1A und Nacharbeit MERKLISTE-M1A-R1  
Zustand: `PREPARED_DISABLED`  
Branch: `cursor/workspace-merkliste-m1a-4507`  
PR: #1416  
Basis: `960802ba005a1e7b957bbd01e6f50e7bd6970540` (Merge von PR #1414)  
Vorheriger Head: `53080bfe733dbbf24c9423ff091b99644bb16a83`  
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

`merkEintragPruefen()` validiert nur. `merkenVorbereiten()` und `listeAufnehmen()` verlangen `ausdruecklich: true`. Das blosse Anzeigen eines Stay22- oder Flugrahmens merkt nichts. Die In-Memory-Aufnahme ist an den erfolgreich geprüften Merkentscheid gebunden.

Beschriftungen machen die Trennung sichtbar:

- `Unterkunftssuche in …`
- `Flugsuche ZRH–BKK`
- `Omio-Verbindungshinweis …`
- `12Go-Fahrplanhinweis …`

## Identität und Duplikate

Konkrete Angebote verwenden unverändert `offerReference()` aus `lib/saved-offers/reference.ts`. M1A führt keine zweite Angebotsidentität ein. Such- und Hinweisidentitäten bleiben SHA-256 über eigene kanonische Felder und fallen nie mit einer Angebotsreferenz zusammen.

- Unterkunftssuche: Stay22-Adresse, optionale Koordinaten, Anreise, Abreise, Gäste, Zimmer, Währung, Filter. Der Ortsname allein reicht nicht.
- Flugsuche: Flugart, Flughäfen, Daten, Reisende, Kabine
- Omio: bestehende Katalog-Orts-IDs, Datum, Modus. Gleichnamige Orte mit verschiedener Katalog-ID bleiben getrennt
- 12Go: geprüfte Zuordnung aus `timetableAnfrageSchema` (Land, Name, GeoNames-ID). Kein Reisetag. Das verifizierte Gebiet wird nicht erweitert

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

## R1

- R1.1: `listeAufnehmen()` nimmt nur nach erfolgreichem `merkenVorbereiten()` auf.
- R1.2: Stay22-Adresse, Omio-Katalog-IDs und 12Go-Zuordnungen bleiben erhalten. Keine zweite Ortsauflösung, keine Provider-Aufrufe.
- R1.3: Konkrete Angebote behalten `offerReference()`. `zustand.ts` und `geschuetzte-hashes.json` bleiben byte-identisch zur Basis.

## Offene Punkte

- Kontopersistenz der vier Merkarten bleibt ein späterer Slice und kann ein Schema-/RLS-Gate berühren.
- `docs/ACTIVE_WORK_STATUS.md` konnte wegen des Schreibkorridors nicht nachgeführt werden.
- Der bevorzugte Branchname `feat/workspace-merkliste-m1a-20261228` wurde nicht verwendet; der Cloud-Agent-Korridor verlangt `cursor/…-4507`.

## Nächster Schritt

STOP zur erneuten unabhängigen Exact-Head-Abnahme durch «Jetnity Arbeitsplan Update 14».
