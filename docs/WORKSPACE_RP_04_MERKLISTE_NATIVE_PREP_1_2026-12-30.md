# RP-04-MERKLISTE-NATIVE-PREP-1

30.12.2026 · PREPARED_DISABLED · Lokale TL-Abnahme vor TB02

Ausgangspunkt ist Main `81f80c9de5efaace17088344490628f30c9067b9`. Die neuen Dateien liegen im Unterverzeichnis `lib/saved-offers/merkliste-m1-1/rp04/`. Der gemeinsame M1A-Vertrag und seine Schutzprüfungen bleiben unverändert. Die Vorbereitung hat keine Produktseite, Navigation oder Kontoanbindung.

## Nutzung

Die eigenständige Datei `Merkliste.html` im Prüfpaket lässt sich lokal im Browser öffnen. Sie zeigt neun synthetische Einträge. Art, Kategorie und Volltext lassen sich kombinieren. Der Vergleich stellt zwei oder drei Einträge nebeneinander oder auf schmalen Geräten untereinander dar. Das Limit von drei ist eine Darstellungsentscheidung dieser Vorschau.

Die Auswahl bleibt bei einem Filterwechsel erhalten. Ein Hinweis nennt verdeckte Einträge. Entfernen bereinigt auch die Auswahl. «Rückgängig» stellt den letzten entfernten Eintrag am bisherigen Platz wieder her, ohne ihn automatisch erneut auszuwählen. Nach dem Entfernen aller Einträge lassen sich die Beispiele zurückholen. Neuladen stellt den Ausgangszustand her. Es gibt keinen Schreibzugriff auf Geräte- oder Kontospeicher.

## Daten und Grenzen

- Der lokale Generator übernimmt die Beispiele aus der synthetischen M1A-Fixture. Er prüft den Status PREPARED_DISABLED und verwendet `listeAufnehmen` mit den ausdrücklichen Merkentscheidungen der Fixture. Die reguläre Aufnahme entscheidet über Zulässigkeit, Normalisierung und Dubletten. Die Oberfläche verwendet direkt den erfolgreichen Zweig von `MerkPruefung` mit der bestehenden Identität. Die ursprüngliche Reihenfolge bleibt erhalten. Keine zweite Referenz oder Hashfunktion.
- Die Kategorisierung ist aus der Eintragsfamilie und den bestehenden Feldern abgeleitet. Suchen, Angebote und Verbindungshinweise haben eigene Beschriftungen. Der Vergleich nennt die unveränderten M1A-Hinweise. Ein 12Go-Hinweis hat keinen Reisetag. Ein Omio-Datum bestätigt keine Abfahrt.
- M1A liefert keine geprüften Beträge. CHF und EUR bezeichnen hier Suchwährungen. Gesamtpreis und Preis pro Nacht sind Darstellungswünsche der Unterkunftssuche. Es gibt keine Rangfolge nach Preis, Umrechnung, Verfügbarkeitszusage, Buchungsaktion oder Reservierung.
- Die Prüfung der Identität mit Node bleibt ausserhalb des Browserbundles. Die Oberfläche hat ausschliesslich flüchtigen React-Zustand. Die eigenständige HTML-Datei enthält den geprüften synthetischen Ausgangsbestand und die Oberfläche. Ihre Content Security Policy blockiert ausgehende Verbindungen, weitere Ressourcen und Formulare. Die enthaltenen Referenzen erzeugen keine Links.
- Keine Übernahme aus Intui, RP-03 oder dem CMP-Flug-Kandidaten. Bestehende Herzen, Reiseplaner, Anbieter, `saved_offers`, Datenbank, Auth, RLS, CMP, Schutzpin, Freigaben und CI bleiben unverändert. Die No-Gap-Regel und alle HOLDs bleiben bestehen. Kontopersistenz und Produktintegration benötigen einen eigenen Auftrag.

## Lokale Reproduktion

Mit bereits installierten Repository-Abhängigkeiten im Repository-Stamm ausführen.

```sh
node --import ./scripts/server-only-test-register.mjs --import tsx -e "process.stdout.write(require('./lib/saved-offers/merkliste-m1-1/rp04/vorschau.ts').vorschau())" > /tmp/Merkliste.html
node scripts/workspace-merkliste-m1a/pruefen.mjs
node --experimental-test-module-mocks --import ./scripts/server-only-test-register.mjs --import tsx --test --test-concurrency=1 lib/saved-offers/merkliste-m1-1/rp04/*.test.ts
```

Der Chromium-Test fängt die einzige lokale Dokumentanfrage ab, sperrt externes Netz und simuliert abgelehnte optionale Kategorien. Cookie- und Speicherzugriffe werfen Fehler. Er prüft Filter, Auswahlgrenzen, Fokus, Escape, Entfernen, Rückgängig, leere Liste, Neuladen, gemischte Suchwährungen, beide Farbschemata, sechs Breiten und 200 % Schrift. Die separate bestehende Herz-Suite verwendet ihre bisherigen Testattrappen. Sie gehört nicht zur neuen Oberfläche.

Die vollständigen Befehle und Protokolle liegen im SHA-gebundenen Prüfpaket. WebKit bleibt nach dem bekannten HTTP 403 NOT_RUN. Android und TalkBack sind NOT_RUN. Keine externe Anbieterprüfung, kein Live-Betrieb und keine zusätzliche Preview.
