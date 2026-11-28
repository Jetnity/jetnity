# Unsplash-Ortsbilder: Browser-Abnahme (lokal, ohne echten Schlüssel)

Dieser Ordner prüft die Unsplash-Anbindung (ADR-0254) gegen einen echten lokalen Production-Build. Es gibt keinen
echten Schlüssel und keine externe Anfrage. Gemessen wird deshalb der Teil, der in Jetnity liegt; der Teil bei Unsplash
ist Testdatum und so gekennzeichnet.

| Echt (Jetnity-Code, unverändert) | Testdaten |
|---|---|
| Route `/api/travel-images`, Ortsabfrage, Suche mit Kopf `Authorization`, Plausibilitätsprüfung, Zwischenspeicher, Budget | Antworten der Unsplash-API (`vorsatz.mjs`, erfundener Fotograf «Erika Testbild») |
| Reisekopf, Nennung, ⓘ, CSS, Hell/Dunkel, Auswahl «Darstellung» | Bilddatei hinter `images.unsplash.com` (`testbild.mjs`, ein künstliches Bild mit «TESTBILD») |
| Gastreisen aus `scripts/premium-redesign-a/fixtures.ts` | Tabelle `places` (`orte-server.mjs`, Loopback, nur lesend) |

## Starten

```bash
# 1. Gastreisen als JSON (einmal): synthetische Reisen aus PR A
node --import tsx scripts/premium-redesign-a/fixtures.ts /tmp/pra/fixtures

# 2. Loopback-Ersatz für die Ortstabelle
node scripts/unsplash-ortsbilder/orte-server.mjs 54399 /tmp/unsplash-ortsbilder/orte.jsonl

# 3. Production-Build mit derselben Adresse
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54399 NEXT_PUBLIC_SUPABASE_ANON_KEY=lokal-test-anon-key npm run build

# 4. Server. Der Testschlüssel steht zweimal: unter dem Namen der Anwendung (UNSPLASH_ACCESS_KEY) und, damit der
#    Vorsatz den Kopf der Anfrage prüfen kann, unter UNSPLASH_VORSATZ_SCHLUESSEL. Es ist ein erfundener Wert.
K=lokal-testschluessel-4711-nur-fixture
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54399 NEXT_PUBLIC_SUPABASE_ANON_KEY=lokal-test-anon-key \
UNSPLASH_ACCESS_KEY=$K UNSPLASH_VORSATZ_SCHLUESSEL=$K VERCEL_ENV=preview \
UNSPLASH_VORSATZ_LOG=/tmp/unsplash-ortsbilder/aufrufe.jsonl \
NODE_OPTIONS="--import $PWD/scripts/unsplash-ortsbilder/vorsatz.mjs" \
npx next start -p 3470 > /tmp/unsplash-ortsbilder/server.log 2>&1

# 5. Abnahme und Videos (der Server muss frisch gestartet sein: der Zwischenspeicher wird mitgezählt)
node scripts/unsplash-ortsbilder/abnahme.mjs --out /tmp/unsplash-ortsbilder/shots
node scripts/unsplash-ortsbilder/video.mjs --out /tmp/unsplash-ortsbilder/video
```

Der Name der Anwendungsvariablen steht absichtlich nur in `lib/travel-images/unsplash.ts` (Wächter in
`lib/travel-images/nennung.test.ts`). Dieses Verzeichnis benutzt `UNSPLASH_VORSATZ_SCHLUESSEL` für den Vergleich.

## Was `abnahme.mjs` misst (jede Zeile PASS oder FAIL, ein nicht gemessener Wert ist nie PASS)

- Vier Reisen: Graz (Unsplash-Foto), Bali (Illustration, gekennzeichnet), Lissabon (Katalogbild, keine Suche),
  Zermatt (erste Etappe Zürich ohne Foto: neutrales Motiv).
- 390 und 1440 px, hell und dunkel: kein horizontales Scrollen, Text der Nennung, 12 px oder grösser, nicht gekürzt,
  überlappt das ⓘ nicht, Alt-Text (Schweizer Schreibweise), Links (neuer Tab, `noopener noreferrer`, UTM), ⓘ im Fenster.
- Kontrast 4,5 : 1 aller Texte im Reisekopf am schlechtesten Pixel, auch auf allen 22 mitgelieferten Reisebildern
  bei 320, 390 und 1440 px.
- Schlüssel in keiner Anfrage, keiner Antwort, keinem Protokoll; nie eine Anfrage des Browsers an `api.unsplash.com`.
- Zwischenspeicher: je Ort genau eine Suche trotz vieler Seitenaufrufe frischer Browser; Eingaben des Clients
  (unbekannter Ort, Land-Widerspruch, fremder Name, ungültige Kennung) lösen nie eine Suche aus.

Nicht gemessen: Safari und WebKit (in dieser Umgebung nicht vorhanden), echte Geräte, die echte Unsplash-API.
