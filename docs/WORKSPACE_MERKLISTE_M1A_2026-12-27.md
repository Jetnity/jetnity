# MERKLISTE-M1A – Isolierter Such- und Verbindungshinweis-Vertrag

Stand: 28. Dezember 2026  
Auftrag: «Jetnity Arbeitsplan Update 14», MERKLISTE-M1A, R1, R2, R3 und SYNC-1  
Zustand: `PREPARED_DISABLED`  
Branch: `cursor/workspace-merkliste-m1a-4507`  
PR: #1416  
Basis: `5fcda9250def68e5a564f7a0d7e50504d60576ec` (Merge von PR #1415)  
Vorherige Basis: `960802ba005a1e7b957bbd01e6f50e7bd6970540`  
Vorheriger Head: `12118ced286fdeaa3b72344d34d710460321f5ba`  
Post-Merge Main-CI laut Auftrag: #5460 / Run `52216859974`, 12/12 SUCCESS  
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

- Unterkunftssuche: Stay22-Adresse, optionale Koordinaten, Suchumgebung, Anreise, Abreise, Gäste, Zimmer, Währung, Filter. Der Ortsname allein reicht nicht. Karten-POIs bleiben später ableitbarer Darstellungskontext und werden nicht gespeichert.
- Flugsuche: Suchweg Booking.com oder Travelpayouts. Booking.com behält Gästezahl, alle vier Kabinen, Direktflugfilter und Währung. Travelpayouts behält Erwachsene, Kinder, Babys und Economy/Business. Die Suchwege werden nicht vermischt.
- Omio: Katalog-ID und Ortsname müssen zu genau einem vorhandenen Katalogort gehören. Fehlende oder widersprüchliche Zuordnungen werden abgelehnt.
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

## R2

- R2.1: Historische Blob- und SHA-256-Pins laufen nur mit `--historisch`. Reguläre Tests verlangen keine Pin-Identität gegen den echten Checkout.
- R2.2: Booking.com- und Travelpayouts-Parameter sowie die Stay22-Suchumgebung bleiben vollständig. Abgelaufene Suchdaten werden nicht automatisch verändert.
- R2.3: Omio-Orte werden lesend an den Katalog gebunden. DiscoverCars gilt nur für Mietwagen. Omio- und 12Go-Streckenseiten sind keine Einzelangebote.

## R3

- R3: Omio-Merkeintrag und Katalog-Referenzkontext sind getrennte Parameter. `merkEintragPruefen`, `merkenVorbereiten` und `listeAufnehmen` nehmen optional `MerkKontext` mit `omioRegister.places`. Der normalisierte `OmioHinweis` enthält den Katalog nicht und kann mit demselben Kontext erneut geprüft werden.

## SYNC-1

- Regulärer Main-Sync per Merge-Commit von `5fcda9250def68e5a564f7a0d7e50504d60576ec` auf den R3-Head `12118ced286fdeaa3b72344d34d710460321f5ba`. Kein Rebase, kein Force-Push.
- Die vier TypeScript-Dateien `vertrag.ts`, `vertrag.test.ts`, `fixture.ts` und `zustand.ts` bleiben byte-identisch zum abgenommenen R3-Head.
- Nachgeführt werden nur die historische Basisbindung in `pruefen.mjs` und `geschuetzte-hashes.json`, dieses Sync-Protokoll und der Sync-Nachweis. Die 25 geschützten Hash-Pins bleiben unverändert.
- R3 bleibt fachlich unverändert: getrennter Omio-Katalogkontext, `PREPARED_DISABLED`, keine Kontopersistenz.

## Offene Punkte

- Kontopersistenz der vier Merkarten bleibt ein späterer Slice und kann ein Schema-/RLS-Gate berühren.
- `docs/ACTIVE_WORK_STATUS.md` konnte wegen des Schreibkorridors nicht nachgeführt werden.
- Der bevorzugte Branchname `feat/workspace-merkliste-m1a-20261228` wurde nicht verwendet; der Cloud-Agent-Korridor verlangt `cursor/…-4507`.

## Nächster Schritt

STOP zur SHA-gebundenen TL-Nachabnahme nach MERKLISTE-M1A-SYNC-1 durch «Jetnity Arbeitsplan Update 14».
