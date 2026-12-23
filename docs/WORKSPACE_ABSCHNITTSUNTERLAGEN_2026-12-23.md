# Abschnittsunterlagen als deaktiviertes Vorbereitungspaket

Stand: 23.12.2026  
Auftrag: verbindlicher TL-Auftrag, PO-Bau-Go 23.12.2026  
Implementierer: Grok Build  
Reviewer: «Jetnity Arbeitsplan Update 13»  
Basis: `main` `d8440b6868089dd09facb7899cdc7ff50251f63d`  
Tree: `760852ae176ca493113d804bd9c2facf8566d059`  
Main-CI: [#5230](https://github.com/Jetnity/jetnity/actions/runs/51391522243), 12/12 PASS  

Draft only. Kein Ready, kein Merge, kein Production-Deploy, keine Speicherinstallation, keine Aktivierung.

## Ausgangsbasis

Live geprüft vor der Umsetzung:

| Prüfung | Ergebnis |
| --- | --- |
| `main` | `d8440b6868089dd09facb7899cdc7ff50251f63d` |
| Tree | `760852ae176ca493113d804bd9c2facf8566d059` |
| Main-CI | #5230, Run `51391522243`, Attempt 1, completed/success, 12/12 |
| #1365 | gemergt, Merge `d8440b6868089dd09facb7899cdc7ff50251f63d` |
| #1366 | gemergt, Merge `6ad673ce9df08c262633e7117b5a3de60f749e7b`, Vorfahre von `main` |
| Offene PRs | Draft #1367 Official Truth AT V2, #1368 Konto/Admin-Login, #1369 KAYAK/Google-Route, #1353 Unsplash. Unberührt. |

## Kanonischer Vertrag

`TripItem` hat keinen Dateivertrag. `types/trips.ts` bleibt der installierte Pin. Der Workspace-Vertrag liegt in `lib/trips/abschnittsunterlagen.ts`.

Eine Unterlage ist ein vom Nutzer bereitgestelltes Dokument. Sie ist keine Buchungsbestätigung, keine Preiswahrheit und keine Official-Truth-Aussage. Es gibt keine OCR, keine KI-Auswertung und keine Extraktion personenbezogener Informationen.

Kanonische Identität:

- `documentId`: stabile isolierte Dokument-ID, nicht aus Dateiname oder URL
- `tripId`: bestehende Reise-ID
- `originalItemId`: bestehende `TripItem.id`
- `ownerId`: Eigentümerbindung
- `displayName`: bereinigter Anzeigename ohne Pfadbestandteile
- `mimeType`: `application/pdf`, `image/jpeg` oder `image/png`
- `byteSize`: tatsächliche Bytezahl
- `category`: optional

Keine Zuordnung über Titel, Position oder Datum. Keine öffentliche URL als Identität. Keine zweite Reise- oder Planpunktidentität.

## Consumer-, Authority- und Konfliktmatrix

| Verbraucher | Rolle | Änderung in diesem Slice |
| --- | --- | --- |
| `types/trips.ts` | installierter Pin | unverändert |
| `TripItem` / `trip_items` | Originalplanpunkt | unverändert; keine Dokumentfelder |
| `trip_items.metadata` | Flugroute und strukturierte Evidenz, max. 8192 Zeichen | unverändert; keine Dateiablage |
| `lib/trips/abschnittsunterlagen.ts` | Workspace-Vertrag | neu |
| `AbschnittsunterlagenBereich` | isolierte UI | neu, nur Harness |
| `gastspeicher` / Reise-JSON / `localStorage` | Gastpersistenz | unverändert; keine Dokumentinhalte |
| `alsNutzlast` / `reise_anlegen()` | Gast→Konto | unverändert; Übernahme fail-closed |
| `account-write` / RLS | Konto-Authority | unverändert |
| What-if / `geschuetzt.ts` | Originalschutz | Dokumente sind geschützte Originalwerte im isolierten Vertrag |
| Export / Kontolöschung | bestehende Verträge | unverändert; spätere Erweiterung ist Installationsgate |
| Storage | `docs/DATENBANK.md`: `storage.buckets` leer, keine Policy | unverändert; keine Bucket-Anlage |
| Commercial-Writer / Preise / Buchung | unverändert | Dokumente ändern diese Felder nicht |
| #1348 / #1360–#1365 | eigene Pakete | unverändert deaktiviert |
| #1367 / #1368 / #1369 / #1353 | offene Drafts | unberührt |

## Fachliche Zuordnung

- Tages- oder Etappenverschiebung desselben Originalplanpunkts erhält `documentId` und `originalItemId`.
- Eine Reisedatumsänderung schreibt Dokumente nicht um und behauptet keine Gültigkeit.
- Ein neu erzeugter Planpunkt übernimmt keine Dokumente.
- Löschung eines Planpunkts setzt den isolierten Zustand `planpunkt_geloescht_entscheid_offen`. Die Unterlage bleibt gebunden, bis ein ausdrücklicher Nutzerentscheid folgt. Es gibt keine stille irreversible Löschung.
- What-if darf keine Dokumente erzeugen, löschen, kopieren oder umbinden.

## Dateitypen und Validierung

Vorgeschlagen für das erste Paket: PDF, JPEG, PNG. Endung allein genügt nicht. MIME-Typ und Dateisignatur müssen übereinstimmen. HTML, SVG, Archive, ausführbare Dateien und Office-Makros werden abgewiesen.

Vorgeschlagene, nicht produktive Grenzen im isolierten Vertrag:

- höchstens 10 MiB je Datei
- höchstens 20 Unterlagen je Originalplanpunkt
- Anzeigename höchstens 180 Zeichen nach Pfadbereinigung

Diese Werte sind ein nachvollziehbarer Vorschlag, keine produktive Quota.

## Datenschutz und Sicherheit

- Privat als Standard.
- Kein öffentlicher Bucket, keine öffentlichen Links, keine automatische Freigabe.
- Keine Dokumenteninhalte in Logs, Analytics oder Fehlermeldungen.
- Keine Übertragung an KI- oder Providerdienste.
- Keine externe Vorschau oder Konvertierung.
- Spätere autorisierte Zugriffe müssen serverseitig an Eigentümer, Reise und Dokument gebunden sein.

## Gast- und Kontogrenze

Der Gast-One-Trip-Vertrag bleibt. Es gibt keine Dokumentinhalte in `localStorage`, `sessionStorage`, Reise-JSON oder Base64-Freitext. Der isolierte Vertrag verwendet nur synthetische Metadaten und kurzlebige Testzustände.

Die Gastübernahme vergibt für Planpunkte neue Datenbank-UUIDs. Ohne zusätzliche Storage-Architektur ist eine verlustfreie Übernahme nicht sicher. Deshalb bleibt die Übernahme fail-closed. Der Entwurf geht nicht unbemerkt verloren. Es entsteht kein Kontozwang für die bestehende kostenlose Reiseplanung.

## Dokumentenlebenszyklus

Isoliert vorbereitet: auswählen, validieren, abbrechen, speichern ausstehend, speichern fehlgeschlagen, bestätigt gespeichert, öffnen, entfernen, entfernen fehlgeschlagen, Retry nach verlorener Antwort.

Kein Erfolg ohne bestätigten kanonischen Zustand. Retry mit derselben `clientRef` erzeugt keine zweite Dokument-ID. Keine Referenz ohne Speicherobjekt. Keine Löschbestätigung ohne bestätigten Löschzustand.

## Speicherarchitekturvorschlag – nicht installiert

Bestehende Storage-Verträge sind nicht wiederverwendbar: es gibt keinen Produkt-Bucket und keine Storage-Policy. `trip_items.metadata` ist kein Dateispeicher.

Notwendig vor jeder Installation, eigener TL-/PO-Entscheid:

1. Private Metadatentabelle, gebunden an `trips.id`, `trip_items.id` und `user_id`.
2. Privater Bucket ohne öffentliche URLs; Objektpfad nur aus technischen IDs, ohne Dateiname und ohne personenbezogene Angaben.
3. RLS und Storage-Policies nur für den Eigentümer.
4. Upload erst nach bestätigtem Objekt; sonst keine Referenz.
5. Löschen erst nach bestätigtem Objektentfernen; sonst kein Löscherfolg.
6. Planpunktlöschung ohne stilles Verwaisen; Nutzerentscheid vor irreversibler Dateilöschung.
7. Kontolöschung muss `owner_id` der Objekte erreichen; Export braucht einen eigenen Vertragsentscheid.
8. Gastübernahme braucht eine stabile Planpunktzuordnung über die heutigen neu vergebenen UUIDs hinaus oder bleibt gesperrt.

Dieser Slice legt keine Tabelle, Spalte, Funktion, RLS-Policy, Storage-Policy oder Bucket an. STOP zur unabhängigen TL-Architekturentscheidung vor jeder Installation.

## Speicherbedarf und Kosten

CHF 0 in diesem Slice. Keine Speicherressource, kein Provider, keine Dateiübertragung.

Getrennte Szenarien, keine Kontingentbehauptung:

| Szenario | Dateien je Reise | mittlere Dateigrösse | Reisen | Speicherbedarf |
| --- | ---: | ---: | ---: | ---: |
| klein | 4 | 0,4 MiB | 100 | 160 MiB |
| mittel | 12 | 1,0 MiB | 1 000 | 12 000 MiB |
| hoch | 20 | 4,0 MiB | 1 000 | 80 000 MiB |

Verfügbare kostenlose Speicherkontingente und Abrechnungspreise sind in diesem Auftrag nicht belegt: BLOCKED.

## Aktivierungsgrenze

- Kein ENV-Schalter.
- Keine automatische Aktivierung durch Merge oder Build.
- Produkteditoren und Workspace-Shells übergeben `vorbereiteterAbschnittsunterlagenVertrag` nicht.
- Ohne Vertrag bleibt jeder Schreibversuch gesperrt.
- #1348 und #1360–#1365 bleiben deaktiviert.

## Lokale Pflichtfälle

Isolierte Vertragsnachweise sind keine produktiven Storage- oder RLS-Nachweise. Produktive Storage-, RLS-, Bucket- und gehostete Konto-Readbacks: NOT_RUN. Native Safari: NOT_RUN. Playwright-WebKit ist keine native Safari-Abnahme. Speicherkontingente und Abrechnung: BLOCKED.

| Fall | Test | Ergebnis |
| --- | --- | --- |
| D01 | `D01 Dokument einem eindeutigen Originalplanpunkt zuordnen` | PASS |
| D02 | `D02 Flugunterlage` | PASS |
| D03 | `D03 Unterkunftsunterlage` | PASS |
| D04 | `D04 Mobilitätsunterlage` | PASS |
| D05 | `D05 Aktivitätsunterlage` | PASS |
| D06 | `D06 Mehrere Dokumente am selben Planpunkt` | PASS |
| D07 | `D07 Unbekannte Original-ID abweisen` | PASS |
| D08 | `D08 Falsche Reise-ID abweisen` | PASS |
| D09 | `D09 Fremde Eigentümeridentität abweisen` | PASS |
| D10 | `D10 Dokumentenidentität bleibt bei Tagesverschiebung erhalten` | PASS |
| D11 | `D11 Dokumentenidentität bleibt bei Etappenverschiebung erhalten` | PASS |
| D12 | `D12 Neuer Planpunkt übernimmt keine fremden Dokumente` | PASS |
| D13 | `D13 PDF-Vertrag` | PASS |
| D14 | `D14 JPEG-/PNG-Vertrag` | PASS |
| D15 | `D15 Unzulässige Dateitypen abweisen` | PASS |
| D16 | `D16 Widersprüchliche Dateitypmetadaten abweisen` | PASS |
| D17 | `D17 Sichere Behandlung langer und ungewöhnlicher Dateinamen` | PASS |
| D18 | `D18 Ungültige Dateigrössen abweisen` | PASS |
| D19 | `D19 Auswahl abbrechen ohne Speicherwirkung` | PASS |
| D20 | `D20 Fehlgeschlagener Upload ohne falsche Erfolgsmeldung` | PASS |
| D21 | `D21 Retry ohne doppelte Dokumentenidentität` | PASS |
| D22 | `D22 Fehlgeschlagener Download ohne Datenfreigabe` | PASS |
| D23 | `D23 Löschfehler ohne falsche Löschbestätigung` | PASS |
| D24 | `D24 Dokumentenlebenszyklus bei Planpunktlöschung` | PASS |
| D25 | `D25 Keine verwaisten Referenzen im isolierten Vertrag` | PASS |
| D26 | `D26 What-if schützt Originaldokumente` | PASS |
| D27 | `D27 Reiseänderung schleust keine Dokumente ein` | PASS |
| D28 | `D28 Revisionskonflikt` | PASS |
| D29 | `D29 Keine Dokumentinhalte in Gastpersistenz` | PASS |
| D30 | `D30 Keine unsichere Gastübernahme` | PASS |
| D31 | `D31 Keine öffentlichen Dokumentenlinks` | PASS |
| D32 | `D32 Keine automatische Freigabe an andere Nutzer` | PASS |
| D33 | `D33 Keine Dokumentinhalte in Logs oder Analytics` | PASS |
| D34 | `D34 Keine Buchungsstatusänderung` | PASS |
| D35 | `D35 Keine Preis- oder Commercial-Provenance-Änderung` | PASS |
| D36 | `D36 Keine automatische Aktivierung durch Build` | PASS |
| D37 | `D37 Keine echten Uploads oder Providerrequests` | PASS |
| D38 | `D38 Keine Speicherinstallation oder zusätzlichen Kosten` | PASS |
| D39 | `D39 Kompatibilität mit allen bisherigen Workspace-Verträgen` | PASS |
| D40 | `D40 Deaktivierter normaler Produktpfad` | PASS |

Browser: Chromium und Playwright-WebKit, 320/390/768/1280×960/1280×680, Hell/Dunkel, isolierter Harness und Produktpfad, 200 % Schrift: 22/22 PASS.

## TL-Korrektur B01–B05

Ausgangs-Head `6e852f7a5cd893171d612a24e066427ff0f60b12`.

| Fall | Nachweis | Ergebnis |
| --- | --- | --- |
| B01 | Entfernen und Lesen prüfen Eigentümer, Reise, Planpunkt und Dokument; Ablehnung ohne Bestands- oder Revisionsänderung | PASS |
| B02 | What-if und Reiseänderung vergleichen den vollständigen kanonischen Bestand | PASS |
| B03 | Schema, Auswahl, Retry-Konflikt und unveränderliche Rückgaben | PASS |
| B04 | Grösse vor dem Einlesen, bestätigte UI-Ergebnisse, Retry nach Speicherfehler | PASS |
| B05 | Isolierter Datenvertrag; Signaturprüfung ist Typprüfung, keine Schadsoftwareprüfung | PASS |

Produktive Dateisicherheitsprüfung, serverseitige Authority, Storage-Zugriffsschutz und Export-/Löschvertrag bleiben spätere Installations- und Aktivierungsgates.

## Spätere Gates

Unabhängige Exact-Head-TL-Abnahme. Danach eigener Architekturentscheid für Tabelle, Bucket, RLS und Storage-Policy. Separates PO-Go für Installation. Verlustfreie Gastübernahme. Export- und Löschvertrag. Erst danach gemeinsame Aktivierung. TW9-Gesamtprüfung und Workspace-Intelligence-Audit bleiben der nächste Schritt nach unabhängiger Abnahme.
