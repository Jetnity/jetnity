# Unsplash-Ortsbilder: Browser-Abnahme (lokal, ohne echten Schlüssel)

Dieser Ordner prüft die Unsplash-Anbindung (ADR-0254 bis ADR-0257) gegen einen echten lokalen Production-Build:
Reisekopf und Etappen-Miniaturen im Arbeitsbereich, Hero der Startseite, Inspirationen auf der Startseite und auf «Entdecken».
Unsplash ist die einzige Bildquelle; wo kein Foto gezeigt wird, steht das neutrale Jetnity-Motiv (`.jet-motiv`). Es gibt keinen
echten Schlüssel und keine externe Anfrage. Gemessen wird deshalb der Teil, der in Jetnity liegt; der Teil bei Unsplash
ist Testdatum und so gekennzeichnet.

| Echt (Jetnity-Code, unverändert) | Testdaten |
|---|---|
| Route `/api/travel-images`, Route `/api/travel-images/verwendet`, Seitenfotos (`lib/travel-images/seiten.ts`), Ortsabfrage, Suche mit Kopf `Authorization`, Plausibilitätsprüfung, Zwischenspeicher, Reservierung beim gemeinsamen Budget, Meldung «Download» | Antworten der Unsplash-API (`vorsatz.mjs`, erfundener Fotograf «Erika Testbild»; `UNSPLASH_VORSATZ_MODUS=ausfall` lässt jede Antwort mit 503 scheitern) und der gemeinsame Speicher für das Budget (`vorsatz.mjs` schliesst einen Zähler im Prozess an: ein **Testdoppelgänger**, kein Nachweis für Preview oder Production) |
| Reisekopf, Etappen-Miniaturen, Hero, Karten, ⓘ, neutrales Motiv, CSS, Verlauf, Hell/Dunkel, Auswahl «Darstellung» | Bilddatei hinter `images.unsplash.com` (`testbild.mjs`: künstliche Bilder mit «TESTBILD», darunter `himmel`, `schnee`, `weiss`, `struktur`, `dunkel`, `sonnenuntergang`, `gruen` als schwierige Fälle für Text auf Bild; es gibt keine mitgelieferten Reisefotos mehr, nur die Zuordnung zum Ort ist willkürlich) |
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

# 4. Server (frisch, der Zwischenspeicher und die Meldung je Foto werden mitgezählt). Der Testschlüssel steht zweimal:
#    unter dem Namen der Anwendung (UNSPLASH_ACCESS_KEY) und, damit der Vorsatz den Kopf der Anfrage prüfen kann, unter
#    UNSPLASH_VORSATZ_SCHLUESSEL. Es ist ein erfundener Wert.
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54399 NEXT_PUBLIC_SUPABASE_ANON_KEY=lokal-test-anon-key \
UNSPLASH_ACCESS_KEY=$K UNSPLASH_VORSATZ_SCHLUESSEL=$K VERCEL_ENV=preview \
UNSPLASH_VORSATZ_LOG=/tmp/unsplash-ortsbilder/aufrufe.jsonl \
NODE_OPTIONS="--import $PWD/scripts/unsplash-ortsbilder/vorsatz.mjs" \
npx next start -p 3470 > /tmp/unsplash-ortsbilder/server.log 2>&1

# 5. Abnahme und Videos
node scripts/unsplash-ortsbilder/abnahme.mjs --modus normal --out /tmp/unsplash-ortsbilder/shots
node scripts/unsplash-ortsbilder/video.mjs --out /tmp/unsplash-ortsbilder/video
```

Jeder Modus braucht einen **frischen** Server (und leere Protokolle): Die Meldung «Download» wird je Foto und Instanz nur einmal
gesendet, die Abnahme zählt Suchen, Reservierungen und Ortsabfragen. Ein eigener Aufruf von Hand (zum Beispiel ein `curl` auf
die Ortstabelle) verfälscht diese Zählung und lässt die Prüfung «nur die belegten Orte» scheitern.

### Weitere Modi

```bash
# Ausfall des Anbieters: Server mit UNSPLASH_VORSATZ_MODUS=ausfall neu starten, dann
node scripts/unsplash-ortsbilder/abnahme.mjs --modus ausfall --out /tmp/unsplash-ortsbilder/shots-ausfall

# Kein gemeinsamer Speicher (so ist es heute in Preview und Production): Server mit UNSPLASH_VORSATZ_OHNE_BUDGET=1 starten.
# Der echte Build muss fail-closed sein: kein Aufruf an api.unsplash.com, überall das neutrale Motiv.
node scripts/unsplash-ortsbilder/abnahme.mjs --modus ohne-budget --out /tmp/unsplash-ortsbilder/shots-ohne-budget

# WebKit (Safari-Engine, Simulation). Der Build sendet `upgrade-insecure-requests`, und WebKit nimmt Loopback davon nicht aus:
# ein TLS-Vorsatz mit selbst erzeugtem Zertifikat stellt https davor (siehe scripts/premium-redesign-a/tls-proxy.mjs).
node scripts/premium-redesign-a/tls-proxy.mjs 3480 3470 /tmp/pra/cert &
node scripts/unsplash-ortsbilder/abnahme.mjs --browser webkit --base https://127.0.0.1:3480 --out /tmp/unsplash-ortsbilder/shots-webkit
```

Der Name der Anwendungsvariablen steht absichtlich nur in `lib/travel-images/unsplash.ts` (Wächter in
`lib/travel-images/eine-bildquelle.test.ts` und `nennung.test.ts`). Dieses Verzeichnis benutzt `UNSPLASH_VORSATZ_SCHLUESSEL`
für den Vergleich.

Zum Einstellen von Verläufen ohne neuen Build: `--css <datei>` schiebt Stilregeln in jede Seite, `--nur <Teil der Marke>`
beschränkt auf einzelne Szenarien (`reisekopf-foto-390-light`, `startseite-1440`, `etappen-foto`) und `--nur bilder` führt nur den
Kontrast auf den Testbildern und dem Motiv aus. Ein Lauf mit `--nur` ist ausdrücklich kein vollständiger Lauf.

## Was `abnahme.mjs` misst (jede Zeile PASS oder FAIL, ein nicht gemessener Wert ist nie PASS)

Normaler Modus:

- **Meldung nur bei Darstellung (Phase 0):** Auf frischem Server zeigt «Entdecken» die Karten für Bali und Amsterdam. Gemeldet
  werden genau diese beiden Fotos, nicht das Hero-Foto der Startseite, das auf dieser Seite nirgends steht.
- **Reisekopf:** Graz (Unsplash-Foto), Lissabon (nur ein Foto ohne Ortsbezug: wird nicht gezeigt) und Zermatt (keine Treffer)
  zeigen das neutrale Motiv. Startseite (Hero und vier Karten) und «Entdecken» (vier Karten): Bali und Amsterdam mit Foto,
  Lissabon und Zermatt mit Motiv. Je 390 und 1440 px, hell und dunkel.
- **Etappen im Reiseplan (Phasen 2b und 2c):** Reise Wien → Graz. Wien hat in den Testdaten kein Foto (Motiv ohne ⓘ), Graz
  ein Foto: Die Miniatur ist das Foto (720 px, `alt=""`, ohne Referrer, vom Bildnetzwerk), genau ein ⓘ als Geschwister der
  Kachel (nie im Knopf), Trefferfläche mindestens 44 px, sichtbare Scheibe höchstens 24 px, überdeckt keinen Text; bei 320, 390
  und 1280 px, hell und dunkel, bei Schrift 200 %. Variante «klein-kaputt»: scheitert jede 720-px-Datei mit 404, wird die
  Miniatur zum Motiv ohne ⓘ, der Reisekopf (1600 px, Reise Graz) behält sein Foto und sein ⓘ: der Fehlerzustand gilt je
  Bilddatei, nicht je Ort. Kontrast des Kachel-Textes (berechnet).
- **Foto:** genau ein ⓘ je Bild, mindestens 44 px Zielfläche, sichtbare Scheibe höchstens 24 px, im Bild und im Fenster,
  überlappt keinen Text, kein Motiv daneben. Öffnen und Schliessen: Hover (Maus), Tippen und Klicken (hält offen), Escape,
  Tipp daneben; Inhalt des Feldes (Fotograf und Unsplash mit Links, neuer Tab, `noopener noreferrer`, UTM); Zeichen des ⓘ
  weiss auf Scheibe mindestens 4,5 : 1. Das Feld bleibt im Fenster (es klappt bei 320 px nach oben oder unten um).
- **Motiv:** kein Bild, kein ⓘ, genau ein Motiv, füllt die Fläche, `aria-hidden`, kein Alt-Text, Hintergrund aus Verläufen ohne
  `url()`, kein Unsplash-Bild angefragt.
- **Nirgends eine sichtbare Nennung:** kein Text «Unsplash», «Foto:», «Illustration», «Bildnachweis», kein Fotografenname.
  Keine Bilddatei ausser vom Bildnetzwerk von Unsplash (kein Katalog-, Commons- oder Illustrationsbild, nichts über den
  Bildserver von Jetnity).
- Kein horizontales Scrollen, Foto geladen, Foto vom Unsplash-CDN (nicht über den Bildserver von Jetnity), Breite 1600 px
  (Kopf, Hero) bzw. 720 px (Karten, Miniaturen), Alt-Text von Jetnity in Schweizer Schreibweise.
- **Verlauf statt Fläche** (nur mit Foto): effektive Deckung bei 10, 50 und 90 % der Breite (Desktop: links mindestens 0,60,
  rechts höchstens 0,20; Telefon, wo der Text die Breite füllt: überall höchstens 0,90).
- **Kontrast** jeder Textzeile am schlechtesten Pixel (Text ausgeblendet, Textschatten aus: bewusst die strengere Messung):
  Text mindestens 4,5 : 1, Titel mindestens 3 : 1; im Reisekopf auch mit geöffneten Reiseoptionen; zusätzlich auf allen
  sieben Testbildern bei 320, 390 und 1440 px (Reisekopf hell und dunkel, Hero hell) und auf dem Motiv (Reisekopf, 320,
  390 und 1440 px, hell und dunkel).
- **Ein Foto, das nicht lädt** (404 für Amsterdam), fällt still auf das Motiv zurück: kein kaputtes Bild, kein ⓘ für ein Foto,
  das nicht zu sehen ist; die übrigen Fotos behalten ihr ⓘ.
- **Schlüssel** in keiner Anfrage, keiner Antwort, keinem Protokoll; nie eine Anfrage des Browsers an `api.unsplash.com`;
  Adresse der Meldung «Download» in keiner Antwort.
- **Zwischenspeicher und gemeinsames Budget:** je Ort genau eine Suche trotz vieler Seitenaufrufe frischer Browser. Jeder Aufruf
  an Unsplash (Suche und Meldung zusammen) hatte genau eine Reservierung, zusammen höchstens 40. Eingaben des Clients
  (unbekannter Ort, Land-Widerspruch, fremder Name, ungültige Kennung) lösen nie eine Suche aus.
- **Meldung «Download»:** genau einmal je tatsächlich dargestelltem Foto (Graz, Bali ×2, Amsterdam), nie für ein verworfenes
  (Salzburg: Treffer ohne Ortsbezug) oder nicht geladenes Foto. Der Browser sendet nur die signierte Kennung (ein Feld, JSON,
  ohne Cookies); der Server meldet mit dem Parameter der API (`ixid`) und dem Kopf `Authorization`.

Modus `ausfall`: Antworten von Unsplash scheitern. Reisekopf, Etappen, Hero und Karten zeigen still das neutrale Motiv, kein
Foto, kein ⓘ, keine Meldung «Download», nichts leer oder kaputt, keine andere Bilddatei; die übrigen Prüfungen gelten wie im
normalen Modus.

Modus `ohne-budget`: Es ist kein gemeinsamer Speicher angeschlossen. Kein einziger Aufruf an `api.unsplash.com`, keine
Reservierung, keine Meldung, keine Bilddatei von Unsplash; überall das neutrale Motiv.

## Was bewusst NICHT gemessen wird (Status NOT_RUN)

- Echtes Safari auf Mac oder iPhone, VoiceOver, Android mit TalkBack: Das Playwright-WebKit-Lauf ist eine Simulation der
  Engine und ersetzt keinen Gerätetest.
- Die echte Unsplash-API (Schlüssel, Rate-Limit-Köpfe, Verhalten der Meldung «Download» bei Unsplash) und ein Lauf gegen
  eine echte Preview-Umgebung: Beides setzt einen vom Product Owner bestätigten Preview-Zugang voraus.
- Das gemeinsame Stundenbudget über mehrere Instanzen hinweg: Der Zähler im Vorsatz gilt nur für einen Prozess. Er prüft, dass
  die Anwendung ohne Speicher dicht hält und mit Speicher jede Anfrage reserviert; ein globales Limit beweist er nicht.
