# RP-07 · Kartenmarkierungen vorbereiten

30.12.2026 · LOCAL_ONLY · PREPARED_DISABLED · CHF 0 · Datenmodell HOLD

Basis `81f80c9de5efaace17088344490628f30c9067b9`. Der [RP-07-HOLD](WORKSPACE_RP_DOC_SYNC_1_2026-12-29.md) gilt weiter. Diese Prüfung zeigt, welche Reiseorte eine Markierung erhalten können. Die Zuordnung zu einzelnen Planpunkten lebt nur im Arbeitsspeicher der Prüfung. Es gibt keinen Einstieg im Produkt, keine API, keine zusätzliche Gast- oder Kontoablage und keine Migration. Reisekarte, Einwilligungsverwaltung und Reiseeditor bleiben unverändert.

## Welche Position zählt

Die [Projektion](../lib/trips/rp07-kartenpins-prep-1/modell.ts) liest pro Aufruf einen mit [reiseSchema](../lib/trips/schema.ts) geprüften Reisegraphen. Aus der Liste aller betrachteten Ziele entsteht die Teilmenge mit bestätigter Position. Ein unlesbarer Graph, doppelte Kennungen innerhalb eines Objekttyps oder ein ungültiger Belegsatz liefern einen Fehler und keine Markierungen.

| Ziel | Grundlage | Tagesbezug |
| --- | --- | --- |
| Etappe | [tripMapStops](../lib/maps/trip-map.ts) mit vorhandenem gültigem Koordinatenpaar. Ein gespeichertes manuelles Paar ist auch ohne Place-ID möglich. | Tatsächliche Tage der Etappe gemäss bestehender Chronologie, auch bei wiederholten Besuchen |
| Unterkunft | Eigene Bestätigung für genau diesen Planpunkt | Der gespeicherte Tag und Tage derselben ausdrücklich gebundenen Etappe im Aufenthaltszeitraum verweisen auf denselben Eintrag. |
| Aktivität und manuelle Notiz | Je eine eigene Bestätigung | Gespeicherter Tag oder ohne Tag |
| Manuelle Verbindung oder Mietwagen | Start und Ziel separat. Je Ende die vorhandene `originPlaceId` bzw. `destinationPlaceId` und ein bereits aufgelöster [Ort](../lib/places/domain.ts). Nur ohne Orts-ID ist eine eigene Einzelbestätigung möglich. | Zugeordneter Tag oder ohne Tag |

[manuellBearbeitbar](../lib/trips/manuelle-reisedaten.ts) begrenzt die manuellen Notizen, Verbindungen und Mietwagen. Flüge bleiben ausserhalb der Projektion. Eine Stadtposition liefert keinen Hotelstandort. Titel, Notiz, Buchungsdaten, Nähe, Listenindex und Beispiel-Reise-ID liefern keine Koordinaten. Die Auflösung vergleicht Hinweise ausschliesslich mit dem bereits per ID bestimmten Ortsdatensatz. Flughäfen sind für Verbindungsenden zulässig. Ein Katalogeintrag füllt keine fehlende Etappenposition auf.

[istPosition](../lib/maps/reisekarte.ts) verlangt zwei endliche Zahlen in den geschlossenen Grenzen ±90 und ±180. Null als Zahl ist gültig. Fehlende Werte, Text und unvollständige Paare werden nicht umgedeutet. Der Katalog verwendet `lon`, die Markierung `lng`.

## Zustand und Lebenszyklus

| Zustand | Beispiel | Wirkung |
| --- | --- | --- |
| `bestaetigt` | Originalpaar oder passende Bestätigung | Position und Herkunft liegen vor. Eine Markierung verweist auf das Original. |
| `fehlt` | Kein Paar, keine Bestätigung oder ausdrücklich entfernt | Der Eintrag bleibt in der Liste. |
| `veraltet` | Andere Version, anderer Kontext oder abweichende aktuelle Koordinaten | Erneute Bestätigung erforderlich. |
| `widerspruch` | Widersprüchliche Ortsidentität, Tageszuordnung, gleiche Folge mit verschiedenen Inhalten oder zukünftige Revision | Zuordnung klären. |

Nur der erste Zustand liefert Koordinaten. Die drei anderen liefern jeweils `position: null` und `herkunft: null`. Exakt gleiche Positionen teilen sich eine Schaltfläche. Alle zugehörigen Einträge bleiben einzeln wählbar.

Der [Prüfvertrag](../lib/trips/rp07-kartenpins-prep-1/vertrag.ts) hat Format 1. Der Schlüssel enthält Gast/Konto, Reise-ID, Etappe oder Planpunkt, Objekt-ID und Rolle (Ort, Start oder Ziel). Zusätzlich bindet der Beleg die konkrete Art, den Tag, die Etappe, deren Orts-ID, die eigene Orts-ID, Reiseversion, Änderungszeit und gegebenenfalls Zeilenversion. Kopien, gelöschte Objekte und fremde Reisen übernehmen keine Bestätigungen. Eine Gast- oder Kontokennung ersetzt keine Zugriffsprüfung.

- Eine Änderung von `revision` oder `updatedAt` entwertet vorsorglich alle bisherigen Einzelbestätigungen dieser Reise, auch bei sachfremden Änderungen. Der aktuelle Reisegraph liefert weiterhin seine eigenen Etappenpaare. Für feinere Entscheidungen fehlt eine verlässliche Version jeder Ortsbindung.
- Der vollständige synthetische Satz enthält Bestätigungen mit Position und Löschvermerke ohne Position. Die höchste positive Folge je Schlüssel gilt. Identische Wiederholungen sind folgenlos. Widersprüche derselben Folge bleiben bis zu einer höheren eindeutigen Festlegung gesperrt. Ein älterer Beleg kann eine enthaltene spätere Löschung nicht aufheben.
- Die Projektion hat kein Gedächtnis zwischen Aufrufen. Der vollständige Satz und seine Folgen stammen aus der Testanordnung. Das Verfahren belegt keine dauerhafte Zustellung von Löschungen. Notizen, Preis- und Buchungsdaten werden nicht weitergereicht.

## Isolierter Nachweis

Die [synthetische Paris-Reise](../scripts/rp07-kartenpins-prep-1/fixture.ts) nutzt das Paar aus [create-stages.test.ts](../lib/trips/create-stages.test.ts) und drei vorhandene Beispielpaare aus `PARIS_ORTE`. Diese Ortsbeispiele werden ausschliesslich in der Fixture ausdrücklich zugeordnet. Der [Modelltest](../lib/trips/rp07-kartenpins-prep-1/modell.test.ts) für Zürich verwendet den vorhandenen [Flughafen-Datensatz](../lib/places/fixtures/airports.ts).

| Aktion in der [Prüfansicht](../scripts/rp07-kartenpins-prep-1/ansicht.tsx), jeweils ab Ausgangslage | Erwartung |
| --- | --- |
| Alle Tage | 4 von 5 bestätigt. Für den Spaziergang fehlt die Position. |
| Tag 1, Tag 2, ohne Tag | Je 3 von 3, dann 0 von 1. Dieselbe Unterkunft erscheint an beiden Tagen. |
| Zum Louvre verlegen | 4 Einträge an 3 Positionen. Erneutes Auswählen wechselt zwischen Besuch und Treffpunkt. |
| Position entfernen oder Widerspruch simulieren | 3 von 5 bestätigt. Keine alten Koordinaten im Detail. |
| Reise ändern, danach zum Louvre verlegen | Zunächst nur die Etappe, danach 2 von 5 bestätigt. |
| Nur Liste, Zurücksetzen oder Neuladen | Die Liste funktioniert ohne Gradnetz. Zurücksetzen und Neuladen stellen das Beispiel wieder her. |

Die [Browserprüfung](../lib/trips/rp07-kartenpins-prep-1/browser.test.ts) verwendet `motorStarten('chromium')`. Playwright beantwortet ausschliesslich die lokalen Prüfdokumente im Speicher. Unerwartete Netzversuche und Konsolenfehler lassen den Test scheitern. Der erste mobile Entwurf hatte eine inkonsistente Längengradskalierung. Bei doppelter Schriftgrösse wuchsen zudem Schaltflächen über den Rand. Der Test prüft jetzt Anordnung, Mindestgrösse, Ränder und Überschneidungen der vier Ziele bei 320, 390 und 1440 Pixeln in beiden Schriftgrössen. Auch Touch, Tastatur und Hell/Dunkel sind abgedeckt.

Ein [separates Dokument](../scripts/rp07-kartenpins-prep-1/planung.tsx) führt den vorhandenen PlanpunktEditor mit einer zweiten synthetischen Reise aus. Es legt einen Eintrag an, lädt neu, entfernt den Eintrag und lädt erneut. Nur der bestehende Gastspeicher wird dabei verwendet. Kein Kartenmodul, keine RP-07-Daten und keine Cookies sind dafür erforderlich. Mobilgeräte werden in Chromium emuliert. Reale Geräte, Kartenanbieter und dauerhafte Speicherung von Markierungen bleiben offen.

### Lokal wiederholen

Im Repository mit Node 22, vorhandenen Abhängigkeiten und lokalem Playwright-Chromium oder Chrome. Die optionale Variable `RP07_NACHWEIS` schreibt das interaktive HTML sowie Screenshots ausserhalb des Repositorys. Die [bestehende Core-Auswahl](../scripts/official-truth-v3-test-selection.mjs) erfasst beide neuen Testdateien unter `lib/**/*.test.ts`. Es gibt keine Workflowänderung.

```bash
set -euo pipefail
export PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
export RP07_NACHWEIS="$(mktemp -d)/rp07"
node --experimental-test-module-mocks --import ./scripts/server-only-test-register.mjs --import tsx --test --test-concurrency=2 lib/trips/rp07-kartenpins-prep-1/*.test.ts
node --experimental-test-module-mocks --import ./scripts/server-only-test-register.mjs --import tsx --test --test-concurrency=2 \
 lib/maps/*.test.ts lib/places/{kanon,auswahl,reiseziele}.test.ts \
 lib/trips/{abbildung,create-day-assignment,create-stages,day-stage-assignment,day-stage-truth-contract,etappen-tagesagenda,gastspeicher,manual-journey-editor-completion-1,manual-planning-entry-1,reise-orte,reisekarte,reiseplan,schema,aufenthalt,trip-plan-integrated,trip-plan-map-canvas-v1,unterkunft-manuell}.test.ts \
 lib/trips/n12-chronology-1/laeufe.test.ts lib/trips/{rp02-tagesnavigation-1,rp-weg-1}/modell.test.ts \
 lib/reiseaenderung/direct-trip-editing-1.test.ts lib/privacy/privacybee-cmp/*.test.ts
npm run typecheck
node_modules/.bin/tsc -p scripts/rp07-kartenpins-prep-1 --noEmit
node_modules/.bin/eslint --max-warnings=0 lib/trips/rp07-kartenpins-prep-1 scripts/rp07-kartenpins-prep-1
```

## Vor dauerhafter Speicherung offen

1. PO und TL müssen das Datenmodell freigeben. Zu klären sind die fachliche Quelle je Punktart, das Bestätigungsrecht und der Umgang mit abweichenden Katalogdaten. Heute wird exakt verglichen. Die [Etappenspalten](../supabase/migrations/20260817120000_reiseschema.sql) verwenden `numeric(9, 6)`. Rundung, Präzision und Versionswechsel brauchen einen gemeinsamen Vertrag.
2. Eine reisegebundene Zuordnung je Objekt und Rolle sowie eine serverseitige Version müssen auch bei paralleler Bearbeitung, Offline-Rückkehr und später Zustellung funktionieren. Löschung, Wiederverwendung einer ID, Kopie und Gastübernahme brauchen explizite Regeln. [alsNutzlast](../lib/trips/abbildung.ts) überträgt lokale Objekt-IDs nicht als dauerhafte Schlüssel. Ohne bestätigte Zuordnung auf neue IDs bleibt der Punkt offen.
3. Vor einer Installation sind ein separat geprüftes Migrations- und Rückrollkonzept, Integritätsregeln innerhalb derselben Reise, Autorisierung aus der Sitzung, RLS sowie atomare Lese-, Änderungs- und Löschwege erforderlich. Typen, Validierung, Gastformat und Kontolesung müssen zusammen weiterentwickelt werden. Altdaten ohne Bestätigung bleiben ohne Position.
4. Aufbewahrung, Export, Löschung und Protokollierung präziser Standortdaten klären. Danach Isolations-, Konkurrenz-, Wiederanlauf- und Migrationstests mit getrennten Konten sowie die unabhängige Geräte- und Einwilligungsprüfung durchführen. Produktintegration und etwaige externe Dienste oder Kosten brauchen eigene Freigaben. Die native Planung bleibt auch ohne Karte und optionale Cookies nutzbar.

Nächster Schritt ist die TL-Abnahme des lokalen Heads vor TB02. Die Vorbereitung hebt den Datenmodell-HOLD nicht auf.
