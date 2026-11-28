# Unsplash-Ortsbilder: Browser-Abnahme (lokal, ohne echten Schlüssel)

Dieser Ordner prüft die Unsplash-Anbindung (ADR-0254, ADR-0255) gegen einen echten lokalen Production-Build:
Reisekopf im Arbeitsbereich, Hero der Startseite, Inspirationen auf der Startseite und auf «Entdecken». Es gibt keinen
echten Schlüssel und keine externe Anfrage. Gemessen wird deshalb der Teil, der in Jetnity liegt; der Teil bei Unsplash
ist Testdatum und so gekennzeichnet.

| Echt (Jetnity-Code, unverändert) | Testdaten |
|---|---|
| Route `/api/travel-images`, Seitenfotos (`lib/travel-images/seiten.ts`), Ortsabfrage, Suche mit Kopf `Authorization`, Plausibilitätsprüfung, Zwischenspeicher, Budget, Meldung «Download» | Antworten der Unsplash-API (`vorsatz.mjs`, erfundener Fotograf «Erika Testbild»; `UNSPLASH_VORSATZ_MODUS=ausfall` lässt jede Antwort mit 503 scheitern) |
| Reisekopf, Hero, Karten, ⓘ, CSS, Verlauf, Hell/Dunkel, Auswahl «Darstellung» | Bilddatei hinter `images.unsplash.com` (`testbild.mjs`, ein künstliches Bild mit «TESTBILD», hellen Himmel als schwierigsten Fall; im Video sind es mitgelieferte Fotos aus dem Bestand, nur die Zuordnung zum Ort ist willkürlich) |
| Gastreisen aus `scripts/premium-redesign-a/fixtures.ts` | Tabelle `places` (`orte-server.mjs`, Loopback, nur lesend) |

## Starten

```bash
# 1. Gastreisen als JSON (einmal): synthetische Reisen aus PR A
node --import tsx scripts/premium-redesign-a/fixtures.ts /tmp/pra/fixtures

# 2. Loopback-Ersatz für die Ortstabelle
node scripts/unsplash-ortsbilder/orte-server.mjs 54399 /tmp/unsplash-ortsbilder/orte.jsonl

# 3. Production-Build. Der Schlüssel muss schon beim Bauen gesetzt sein, sonst legt Next.js die Startseite und «Entdecken»
#    als statische Seiten ab und es erscheinen nie Fotos (auf Vercel gelten Preview-Variablen für Build und Laufzeit).
K=lokal-testschluessel-4711-nur-fixture
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54399 NEXT_PUBLIC_SUPABASE_ANON_KEY=lokal-test-anon-key \
UNSPLASH_ACCESS_KEY=$K VERCEL_ENV=preview npm run build

# 4. Server (frisch, der Zwischenspeicher wird mitgezählt). Der Testschlüssel steht zweimal: unter dem Namen der Anwendung
#    (UNSPLASH_ACCESS_KEY) und, damit der Vorsatz den Kopf der Anfrage prüfen kann, unter UNSPLASH_VORSATZ_SCHLUESSEL.
#    Es ist ein erfundener Wert.
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54399 NEXT_PUBLIC_SUPABASE_ANON_KEY=lokal-test-anon-key \
UNSPLASH_ACCESS_KEY=$K UNSPLASH_VORSATZ_SCHLUESSEL=$K VERCEL_ENV=preview \
UNSPLASH_VORSATZ_LOG=/tmp/unsplash-ortsbilder/aufrufe.jsonl \
NODE_OPTIONS="--import $PWD/scripts/unsplash-ortsbilder/vorsatz.mjs" \
npx next start -p 3470 > /tmp/unsplash-ortsbilder/server.log 2>&1

# 5. Abnahme und Videos
node scripts/unsplash-ortsbilder/abnahme.mjs --modus normal --out /tmp/unsplash-ortsbilder/shots
node scripts/unsplash-ortsbilder/video.mjs --out /tmp/unsplash-ortsbilder/video

# 6. Ausfall des Anbieters: Server mit UNSPLASH_VORSATZ_MODUS=ausfall neu starten (Zwischenspeicher leeren), dann
node scripts/unsplash-ortsbilder/abnahme.mjs --modus ausfall --out /tmp/unsplash-ortsbilder/shots-ausfall
```

Der Name der Anwendungsvariablen steht absichtlich nur in `lib/travel-images/unsplash.ts` (Wächter in
`lib/travel-images/nennung.test.ts`). Dieses Verzeichnis benutzt `UNSPLASH_VORSATZ_SCHLUESSEL` für den Vergleich.

Zum Einstellen von Verläufen ohne neuen Build: `--css <datei>` schiebt Stilregeln in jede Seite, `--nur <Teil der Marke>`
beschränkt auf einzelne Szenarien (`reisekopf-foto-390-light`, `startseite-1440`) und `--nur bilder` führt nur den
Kontrast auf den 22 mitgelieferten Reisebildern aus. Ein Lauf mit `--nur` ist ausdrücklich kein vollständiger Lauf.

## Was `abnahme.mjs` misst (jede Zeile PASS oder FAIL, ein nicht gemessener Wert ist nie PASS)

Normaler Modus:

- Reisekopf: Graz (Unsplash-Foto), Lissabon (Katalogbild, keine Suche), Zermatt (Zürich ohne Foto: neutrales Motiv).
  Startseite (Hero und vier Karten) und «Entdecken» (vier Karten): Bali und Amsterdam mit Foto, Lissabon mit stiller
  Illustration, Zermatt neutral. Je 390 und 1440 px, hell und dunkel.
- Nirgends eine sichtbare Nennung: kein Text «Unsplash», «Foto:», «KI-Illustration», «Bildnachweis», kein Fotografenname.
  Genau ein ⓘ je Bild, mindestens 44 px Zielfläche, sichtbare Scheibe höchstens 24 px, im Bild und im Fenster, überlappt
  keinen Text. Öffnen und Schliessen: Hover (Maus), Tippen und Klicken (hält offen), Escape, Tipp daneben; Inhalt
  des Feldes (Fotograf und Unsplash mit Links, neuer Tab, `noopener noreferrer`, UTM) bzw. «KI-Illustration, kein Foto»;
  Zeichen des ⓘ weiss auf Scheibe mindestens 4,5 : 1.
- Kein horizontales Scrollen, Foto geladen, Foto vom Unsplash-CDN (nicht über den Bildserver von Jetnity), Breite 1600 px
  (Kopf, Hero) bzw. 720 px (Karten), Alt-Text von Jetnity in Schweizer Schreibweise.
- Verlauf statt Fläche: effektive Deckung bei 10, 50 und 90 % der Breite (Desktop: links mindestens 0,60, rechts höchstens
  0,20; Telefon, wo der Text die Breite füllt: überall höchstens 0,90).
- Kontrast jeder Textzeile am schlechtesten Pixel (Text ausgeblendet, Textschatten aus: bewusst die strengere Messung):
  Text mindestens 4,5 : 1, Titel mindestens 3 : 1; im Reisekopf auch mit geöffneten Reiseoptionen; zusätzlich auf allen 22
  mitgelieferten Reisebildern bei 320, 390 und 1440 px (Reisekopf hell und dunkel, Hero hell).
- Ein Foto, das nicht lädt (404 für Amsterdam), fällt still auf die Illustration zurück; kein kaputtes Bild, das ⓘ nennt dann
  die Illustration.
- Schlüssel in keiner Anfrage, keiner Antwort, keinem Protokoll; nie eine Anfrage des Browsers an `api.unsplash.com`;
  Adresse der Meldung «Download» in keiner Antwort.
- Zwischenspeicher: je Ort genau eine Suche trotz vieler Seitenaufrufe frischer Browser. Meldung «Download» an Unsplash
  genau einmal je gezeigtem Foto, serverseitig, mit dem Parameter der API. Eingaben des Clients (unbekannter Ort,
  Land-Widerspruch, fremder Name, ungültige Kennung) lösen nie eine Suche aus.

Modus `ausfall`: Antworten von Unsplash scheitern. Reisekopf, Hero und Karten zeigen still das neutrale Motiv bzw. die
Illustration, kein Foto, keine Meldung «Download», nichts leer oder kaputt; die übrigen Prüfungen gelten wie im normalen
Modus.

Nicht gemessen: Safari und WebKit (in dieser Umgebung nicht vorhanden), echte Geräte, die echte Unsplash-API.
