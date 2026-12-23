# Eigene Autofahrt als manueller Reiseabschnitt

Stand: 22.12.2026  
Auftrag: verbindlicher TL-Auftrag, PO-Bau-Go 22.12.2026, 21:37 CET  
Implementierer: Grok Build  
Reviewer: «Jetnity Arbeitsplan Update 13»  
Basis: `main` `fc16bc63453a8fb5c0eaf7bb869ae6192f879944`  
Tree: `5975783618436b61d9013859b22824e0d62a7da2`  
Main-CI: [#5190](https://github.com/Jetnity/jetnity/actions/runs/51114168755), 12/12 PASS  

Draft only. Kein Ready, kein Merge, kein Production-Deploy, keine Speicherinstallation, keine Aktivierung.

## Ausgangsbasis

Live geprüft vor der Umsetzung:

| Prüfung | Ergebnis |
| --- | --- |
| `main` | `fc16bc63453a8fb5c0eaf7bb869ae6192f879944` |
| Tree | `5975783618436b61d9013859b22824e0d62a7da2` |
| Main-CI | #5190, completed/success, 12/12 |
| Offene PRs | Draft [#1359](https://github.com/Jetnity/jetnity/pull/1359) Revalidierung, Head `456893d23b0c649dc95f98538c6ba2675b4cef17`; Draft [#1353](https://github.com/Jetnity/jetnity/pull/1353) Unsplash. Beide unberührt. |
| #1359 gemergt | nein |

## Kanonischer Wert

Neuer manueller Wert: `car`  
Sichtbare Bezeichnung: «Eigenes Auto»  
`kind` bleibt `transfer`. Keine neue TripItem-Art.

`car` war bisher kein `mobility_mode`. DiscoverCars verwendet `car` nur als verschachteltes Angebotsobjekt (`offer.car`), nicht als Mobilitätsmodus. Keine Vertragskollision.

Bestehende Werte `rail`, `bus`, `ferry`, `transfer` bleiben unverändert. Unbekannte, leere oder ungültige Werte bleiben über `mobilityModeLesen()` offen (`null`). Kein Fallback auf Bahn, Auto oder Transfer.

## Consumer- und Konfliktmatrix

| Verbraucher | Rolle | Änderung in diesem Slice |
| --- | --- | --- |
| `types/trips.ts` `MOBILITY_MODES` | installierter Vier-Werte-Pin | unverändert; Official Truth V3 pinnt 17666 Bytes |
| `lib/trips/eigene-autofahrt.ts` | Workspace-Vertrag | `WORKSPACE_MOBILITY_MODES` inkl. `car` |
| `lib/trips/mobilitaet-felder.ts` | Lesen/Normalisieren | liest `car` über den Workspace-Vertrag |
| `lib/trips/schema.ts` | Gast-/Graphlesen | unverändert, nutzt `mobilityModeLesen` |
| `lib/trips/abbildung.ts` | Konto-Readback und Übernahme-Nutzlast | liest `car`; Übernahme mit `car` bleibt gesperrt |
| `lib/trips/manuelle-reisedaten.ts` | manuelle Validierung | akzeptiert `car` als Workspace-Wert |
| `lib/mobility/schema.ts` manuell | manuelle Erfassung | `WORKSPACE_MOBILITY_MODES` inkl. `car` |
| `lib/mobility/schema.ts` Suche/Option | Anbietersuche | eigener `MOBILITY_SUCHE_MODI` ohne `car` |
| `lib/mobility/domain.ts` | Bezeichnung und Suchtypen | «Eigenes Auto»; Suchmodus ohne `car` |
| `lib/mobility/manuell.ts` | manuelles Lesen | `car` ohne isolierten Vertrag abgewiesen |
| `lib/mobility/aktionen.ts` | Konto-Server-Action | übergibt keinen Vertrag, `car` bleibt gesperrt |
| `lib/mobility/suche.ts` | Suchorchestrierung | Schema weist `car` ab |
| `components/trips/ReisedatenFelder.tsx` | Editorfelder | «Eigenes Auto» nur mit isoliertem Vertrag |
| `components/trips/PlanpunktEditor.tsx` | Planpunkteditor | Vertrag optional, Produkt übergibt ihn nicht |
| `components/trips/MobilitaetBereich.tsx` | Mobilitätsübersicht und manuelle Verbindung | Anzeige von gespeichertem `car`; Auswahl nur isoliert |
| `components/trips/reiseplan/Etappenplan.tsx` | Tages-/Etappenplan | Auto-Icon nur für gespeichertes `car` |
| `components/trips/reiseplan/AufenthaltTeile.tsx` | Aufenthalt/Weiterreise | zeigt gespeicherte Verkehrsart |
| `lib/trips/trip-audit-v1/f05-ground-flight.ts` | Bodenverbindung im Audit | `car` zählt als gespeicherte Bodenart, ohne Machbarkeitszusage |
| `lib/mobility/kanten.ts` | Abdeckung | unverändert; Dauer bleibt ohne Zeitzonen offen |
| `lib/trips/aufenthalt.ts` | Abschnittsableitung | unverändert; Transfer mit Nutzer-Evidenz |
| Gastspeicher, Kontoschreiber, Reiseänderung | Persistenz | Schreiben von neuem `car` ohne Vertrag gesperrt |
| SQL CHECK `trip_items_mobility_mode_werte` | Kontospeicher | akzeptiert `car` heute nicht |
| `reise_anlegen()` | Gast→Konto | mappt unbekannten Modus derzeit auf `null`; deshalb Übernahme gesperrt |
| Mietwagen `rental_car` | eigener `kind` | unverändert getrennt |
| DiscoverCars / Suche | Anbieter | unverändert, kein `car`-Suchmodus |

Keine unbekannten Verbraucher wurden übergangen: alle Treffer von `MOBILITY_MODES`, `mobility_mode`, `mobilityMode` und den Suchschemas wurden geprüft. Historische Evidence-Dateien und Fixtures bleiben unverändert.

## Trennung von Suche und manueller Planung

Die Suche und Provideroptionen bleiben bei `MOBILITY_SUCHE_MODI = rail, bus, ferry, transfer`, identisch mit dem unveränderten `types/trips.ts`. `car` lebt nur im Workspace-Modul `lib/trips/eigene-autofahrt.ts`. `car` erzeugt keinen Suchmodus, keinen Providerrequest, keine Buchungs-URL und keine kommerzielle Provenance. Die geprüfte Funktion `ManuelleVerbindung` bleibt bytegleich zum Kalender-Hash.

## Aktivierungsgrenze

Die bestehende Datenbank akzeptiert `car` nicht. Deshalb bleibt die Funktion im normalen Produkt deaktiviert.

- Kein neuer ENV-Schalter.
- Keine automatische Aktivierung durch Merge oder Build.
- Produkteditoren übergeben `vorbereiteterAutofahrtvertrag` nicht.
- Neue Schreibversuche mit `car` scheitern fail-closed mit erhaltendem Entwurf.
- Gast und Konto bleiben gemeinsam gesperrt.
- Kein stiller Fallback von `car` auf `transfer`.
- Vollständiger Funktionsnachweis nur im isolierten Testpfad mit dem vorbereiteten Vertrag.

Wiederverwendet ist dasselbe Symbol-Muster wie beim vorbereiteten Unterkunftspreisvertrag.

## SQL-Kandidat

Datei: `scripts/db/eigene-autofahrt-1/mobility-mode-car.CANDIDATE.sql`

Nicht in `supabase/migrations/`. Nicht installiert. Keine Ausführung gegen Supabase Dev, Production oder eine bestehende persistente Datenbank.

Inhalt: CHECK additiv um `car` erweitern; aktuelle `reise_anlegen()`-Allowlist um `car` ergänzen. Keine Datenumschreibung, keine RLS-, Rollen- oder Auth-Änderung.

Achtung für eine spätere Installation: die aktuelle `reise_anlegen()`-Allowlist würde `car` sonst still auf `null` setzen. Deshalb bleibt die Übernahme in diesem Slice gesperrt.

BG1 und der Integritätskatalog bleiben unverändert. Eine spätere Installation muss Constraint- und Funktionskörper neu pinnen.

Rollback-Grenze: alten CHECK und alten Funktionskörper wiederherstellen. Bereits gespeicherte `car`-Zeilen wären danach mit dem alten CHECK unverträglich und brauchen einen eigenen Rollback-Entscheid.

## Kompatibilität

- Bestehende Reisen ohne `car` bleiben lesbar.
- Dieser Slice liest `car` in den Workspace-Lesewegen und zeigt «Eigenes Auto».
- Ohne Vertrag darf ein vorhandenes `car` weder neu entstehen noch still durch `null` oder einen anderen Modus ersetzt werden.
- Ein älterer Client vor diesem Slice kann unbekannte Modi weiterhin als offen/`null` lesen. Das bleibt eine spätere Installationsgrenze und ändert `types/trips.ts` nicht.
- Nach einer späteren Installation zeigt dieser Slice `car` als «Eigenes Auto».

## TL-Nachbesserung 22.12.2026

Ausgangs-Head `76cc4b19976910f3f124026499eeb645c535a2fa`.

B01: `.workspace-route-hinweise-weitere { min-height: 45px }` gehörte nicht zu diesem Slice. Die identische Aufklappprüfung `Aufklappknopf der Routenhinweise bleibt nach Öffnen und Schliessen sichtbar` war auf `main` `fc16bc634` und auf diesem Branch ohne die CSS-Änderung grün. Die CSS-Änderung ist zurückgenommen. Der frühere CI-Fehler auf `7fba6a88e` mass 43.99997 px und reproduzierte sich auf Base und aktuellem Head nicht. Kein vorbestehender Fehler wurde hier repariert.

B02: Der Kandidat wird gegen `20260829140000_trip_item_commercial_provenance.sql` verglichen. Der Funktionskörper unterscheidet sich nur in den vier `car`-Allowlists. Native Nachweise laufen auf einer temporären lokalen PostgreSQL-16-Instanz.

B03: `types/trips.ts` bleibt unverändert. Die Workspace-Leser behalten `car`. Der Produktpfad sperrt Übernahme, Neuanlage und stilles Überschreiben.

## CI

Head `76cc4b19976910f3f124026499eeb645c535a2fa`: Run [`51181561458`](https://github.com/Jetnity/jetnity/actions/runs/51181561458), 14/14 SUCCESS. Official-Truth-Pins bleiben unverändert.

## Grenzen

Keine Fahrdauer, Route, Kraftstoff-, Maut-, Park-, CO₂- oder Zeitzonenberechnung. Keine neuen Pflichtfelder. Keine Fahrzeug-, Kennzeichen- oder Standortdaten. Production HOLD. Unsplash Production AUS. #1348 bleibt deaktiviert.
