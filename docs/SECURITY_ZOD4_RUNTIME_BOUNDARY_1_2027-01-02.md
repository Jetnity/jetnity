# SECURITY-ZOD4-RUNTIME-BOUNDARY-1 – Laufzeitnachweis vom 02.01.2027

**Lokaler Stand, nicht gepusht.** Geprüft wurde der eingefrorene Head `51c1cfb7dbea0cb3aa161bbecf39f393309c1104` in einer separaten Kopie. Eine Korrektur war nötig: Die Antwort von Duffel hatte keine Grössengrenze. Lockfile und Schutzinventare sind unverändert.

## Ergebnis

| Frage | Befund | Korrektur |
|---|---|---|
| Ladereihenfolge und mehrfache Initialisierung | Textgrenzen bleiben in jeder geprüften Reihenfolge gleich | keine |
| Codegenerierung im Browser | keine | keine |
| Dateien ohne `zod-grundlage.ts` | zwei mit Textgrenzen, beide ohne Folge | keine |
| `Map`, `Set`, `Date` | über Server Actions erreichbar, wirken wie `{}` | keine |
| Listen externer Anbieter | Duffel ohne Grössengrenze | **ja** |
| Neue Mengengrenzen und Bestandsdaten | gleich wie die Schema-Grenzen | keine |
| Adressen, Kennungen, Zeitangaben, Fehler | kein Sicherheitsbefund, eine Abweichung war nicht dokumentiert | keine |

## Korrektur: Antwort von Duffel

Die Antwort wurde ganz gelesen und jedes Angebot geprüft, bevor nach 20 Angeboten Schluss war. 5,7 MiB mit 2 Millionen leeren Angeboten hielten den Server 5,2 Sekunden auf. Das Zeitlimit von 12 Sekunden endete schon mit den Kopfzeilen. Beides bestand vor der Zod-Migration. Duffel ist in Production gesperrt und nimmt nur Testschlüssel an.

- Beim Lesen ist nach 16 MiB Schluss.
- Mehr als 5000 Angebote werden abgelehnt, bevor eines gelesen wird. Das dauert bei 2 Millionen Angeboten 7 ms.
- Das Zeitlimit gilt, bis die Antwort ganz gelesen ist.

Beide Werte sind mit Abstand gewählt und nicht an echten Antworten gemessen. Vor einer Freigabe von Duffel sind sie an echten Suchen zu prüfen. Eine gültige Antwort liefert dieselben Angebote wie bisher. Von den fünf neuen Tests in `antwort-grenzen.test.ts` scheitern drei am alten Code.

## Nachweise

**Ladereihenfolge.** 94 Dateien mit Zod wurden je in einem eigenen Prozess geladen, dazu 40 Folgen mit verschiedener Reihenfolge. Nur `lib/abo/abo-stand.ts` und `lib/trips/abschnittsunterlagen.ts` legen Textgrenzen mit der Zählweise von Zod 4 an, wenn sie zuerst laden:

- `abo-stand.ts` nimmt dann bis 200 Zeichen statt 200 UTF-16-Einheiten an. Die Datenbank zählt ebenfalls Zeichen (`char_length`), und Stripe-Kennungen sind reines ASCII. Die Datei ist in Nachweisen des Stripe-Pakets gebunden und bleibt unverändert.
- `abschnittsunterlagen.ts` ist in keine Seite eingebunden. Vor einer Aktivierung muss die Datei das Modul laden.

**Bundles.** Der Browser erhält genau eine Zod-Kopie. Der Server hat drei, je eine pro Ebene von Next.js. Jede Ebene enthält das Modul, und jede übrige Datei mit Textgrenze lädt es selbst. An zwei frisch gestarteten Servern nahmen `/api/safety/evaluate` und `/api/seasonal/evaluate` 64 Einheiten an und lehnten 66 ab.

**Codegenerierung.** In der gebauten App wurden zehn Adressen mit einer Gastreise geöffnet, darunter alle fünf Reiseansichten: kein Aufruf von `new Function`, kein CSP-Verstoss, kein Seitenfehler. Auf dem Server laden einzelne Wege Zod ohne `jitless`, zum Beispiel KAYAK-Vorschau, Airalo-Vorschau und Abo-Seite. Dort gilt keine CSP. Der erzeugte Code entsteht aus den festen Feldnamen der Schemata, nicht aus Eingaben.

**`Map`, `Set` und `Date`.** Der Migrationsbericht sagt richtig, dass JSON solche Werte nicht enthält. Server Actions übertragen sie aber. Das ist mit der Kodierung und Dekodierung von React nachgestellt: Beim Entwurf einer Reiseänderung kommen `Map`, `Set` und `Date` als `{}` an, als ganze Reise werden sie abgelehnt. 785 Objektschemata wurden mit vier solchen Werten geprüft (3140 Prüfungen): Kein angenommenes Ergebnis weicht von dem für `{}` ab, und das ursprüngliche Objekt wird nie weitergereicht. Ein `{}` konnte man immer schon senden. Gespeicherte Daten sind JSON und enthalten diese Werte nicht.

**Externe Antworten.**

| Anbieter | Grenze vor dem Lesen von JSON |
|---|---|
| DiscoverCars | 2 MiB, 2000 Angebote; schlimmster Fall bei den Öffnungszeiten 188 ms |
| KAYAK | 8 MiB |
| 12Go, OpenWeather | 256 KiB |
| Unsplash | 512 kB |
| Airalo | 2 MB |
| Duffel | neu 16 MiB |
| Google-Routen | keine, aber durch den Kostenvertrag gesperrt; Zeitlimit 9 s |
| Modellaufruf | keine, Zeitlimit gilt bis zum Ende der Antwort |

Die Omio-Daten liegen als eigene Datei im Projekt. Vor einer Freigabe der Google-Routen braucht dieser Weg eine Grössengrenze.

**Mengengrenzen.** Ziele, Tage, Planpunkte, Interessen und Flugsegmente: Am Grenzwert lassen Vorprüfung und Schema beide zu, eins darüber lehnen beide ab. Die Vorprüfung lehnt also nichts ab, was das Schema annimmt. Eine Million Planpunkte sind in 3 ms abgewiesen.

**Formate.** Verglichen mit der alten Logik aus `zod/v3`:

- **Adressen:** `.url()` schneidet Leerraum und Umbrüche weg. Aus `java\nscript:` wird `javascript:`. Die drei verbleibenden Stellen liegen in Official Truth. Nutzereingaben laufen über `istAdresse`, das nichts umschreibt. `details.ts` verlangt danach `https:` ohne Zugangsdaten. Die zwei Stellen in `client-result.ts` und `custody-server.ts` prüfen Daten des eigenen Servers.
- **Kennungen:** `.guid()` verhält sich wie das frühere `.uuid()`. Wo `.uuid()` blieb, ist die Prüfung strenger.
- **Zeitangaben, bisher nicht dokumentiert:** `.datetime()` lehnt Werte ohne Sekunden, Zeitzonen ohne Doppelpunkt (`+0100`) und unmögliche Zeitzonen ab. Die aktiven Felder erhalten ihre Werte aus der Datenbank oder aus `toISOString()`; beide Formate bleiben gültig. Die vorbereitete Travelpayouts-Datenschnittstelle ist vor einer Anbindung an echten Antworten zu prüfen.
- **E-Mail und Prototyp-Schlüssel (`__proto__`):** kein Unterschied.

## Nicht geprüft

Echte Anbieterantworten, die gehostete Umgebung, WebKit, Android, TalkBack und die GitHub-CI. Die Testsuiten der Migration wurden nicht wiederholt; gelaufen sind die Tests zu Flug, Anbietertransport, Mengengrenzen und Validierung.

Die Abnahmefälle für den Release stehen in [REISEPLAN_RELEASE_ABNAHMEFAELLE_2027-01-02.md](REISEPLAN_RELEASE_ABNAHMEFAELLE_2027-01-02.md).
