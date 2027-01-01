# Jetnity Pro · Stripe Slice 4

30.12.2026 · LOCAL_ONLY · PREPARED_DISABLED · SQL UNAPPLIED · CHF 0

## Stand für die TL-Abnahme vor dem R2-Push

Branch `feat/stripe-slice-4-complete-20261230`. Verifizierte Basis vor Arbeitsbeginn war Main `81f80c9de5efaace17088344490628f30c9067b9`, Tree `69aea37fb2ab54d7f2da82f58a986d1a55be5623` nach #1432. [Main-CI #5547](https://github.com/Jetnity/jetnity/actions/runs/52778982119) war erfolgreich. Der freigegebene R1-Head `f644db8f8043bddefad38a9612e2963e7ec9fb0c` liegt im [Draft #1437](https://github.com/Jetnity/jetnity/pull/1437). R2 bleibt bis zur erneuten Abnahme lokal.

| Vertrag | Merge auf Main | Verwendung |
| --- | --- | --- |
| [Abo und Kontingent](ABOSYSTEM_SLICE_1_2026-12-24.md) #1381 | `cb24085712d470f7c3e2d1e00cd46c7d2af931d9` | Abo-Stand, Testkontingent und endgültige Entscheidung |
| [Slice 1](STRIPE_VORBEREITUNG_SLICE_1_2026-12-25.md) #1385 | `1eddf4f3e44349ae4c8aeb20d58f8d3c605f619c` | Checkout- und Portalabsicht, Signatur, Statusübersetzung |
| [Slice 2](STRIPE_VORBEREITUNG_SLICE_2_2026-12-25.md) #1389 | `f7a7fdff8898c8856a791647a940e0ff7efb09ab` | Bestätigte Bindung, Ereignisbuch und atomare Übernahme |
| [Slice 3](STRIPE_VORBEREITUNG_SLICE_3_2026-12-25.md) #1390 | `02f5b569d7862dc5b6cdfce925b30e2be36a220e` | Ereignisidentität, aktueller Anbieterstand, Wiederaufnahme und Schreibadapter |

## Auslieferung

* `/preise` ist im öffentlichen Fuss verlinkt. Beide Intervalle sind wählbar. Ohne freigegebene Preisliste fehlen Zahlen und Kaufaktion. «Reise planen» nutzt den bestehenden Gasteinstieg. Weder Abo noch optionale Cookies sind dafür erforderlich.
* `/account/abo` ist im Konto verlinkt und prüft `auth.getUser()` und danach `zweiterFaktorFehlt` am selben Client. Rückkehrparameter werden nicht ausgewertet. Fehlende Freigabe, fehlendes Abo, Lesefehler und ein tatsächlich aufgebrauchtes Kontingent sind verschiedene Zustände.
* `/admin/payments` verwendet den bestehenden Seiten-Guard mit `betrieb-lesen`, AAL2 und der Kontostatusprüfung. Der Notzugang erhält keine Abo-Daten. Die Ansicht filtert nach Konto-ID, Status, Intervall und Zahlung. Sie enthält keine Aktion zum Ändern von Rechten.
* Die Seiten übergeben weder eine Datenquelle noch eine Aktion. Keine öffentliche Checkout-, Portal- oder Webhook-Route, kein Anbieter-SDK und kein aktivierender ENV-Wert. Die bestehenden Stripe-Sperren, Hash-Pins, Auth-Regeln, Modellwege und SQL-Pakete bleiben unverändert.

## Lokaler Ablauf

Die ausführbare Verbindung liegt ausschliesslich in `scripts/stripe-vorbereitung-4/`. Keine Anwendungskomponente importiert diese Dateien. `demo.tsx` wird im Test für ein von Playwright abgefangenes Dokument gebündelt. Der Browser sieht ausschliesslich die Anzeige und die Schaltflächen der echten Komponenten. Node hält die synthetische Sitzung und den Adapter.

1. `dienst.ts` akzeptiert für den Kauf nur Tarif und Intervall, für das Portal nur den Zweck. Die Vorprüfung von Slice 1 erhält die Identität aus der serverseitigen Sitzung. Die Zuordnung stammt aus der Datenbank. Die Preisliste auf dem Server enthält pro Intervall Preiskennung, Betrag in kleinster Währungseinheit, Währung, optionalen Vergleichsbetrag, Steuerbehandlung und Konditionen. Ein Rabatt ist im zugeordneten Preis enthalten. Die synthetischen Preise stehen nur in `fixture.ts`.
2. Die festen Rückkehrpfade sind `/account` und bei Abbruch `/planen`. Die isolierte Ausführung verwendet ausschliesslich reservierte `.invalid`-Ziele. Nur eine serverseitige Bestätigung des passenden Vorgangs, Kontos, Kunden, Preises und Intervalls kann die Bindung über `stripe_identitaet_binden` herstellen. Diese setzt keinen Abo-Stand. Auch `checkout.session.completed` schaltet nichts frei.
3. `integrationLokalVerarbeiten` prüft die Rohsignatur, die dauerhafte Ereignisidentität und die Bindung. Bei einem neuen relevanten Ereignis liest der Adapter den aktuellen, versionierten Anbieterstand. Die Übersetzung von Slice 1 bleibt verbindlich. Das SQL-Paket entscheidet über spätere, identische und widersprüchliche Meldungen.
4. `postgres.ts` verwendet nur einen eigenen Cluster und Unix-Sockets. Der lokale Prüfprozess liest die privaten Tabellen als Fixture-Eigentümer. Der Schreibadapter nutzt eine neue Verbindung pro Versuch, parametrisierte SQL-Aufrufe und die Dienstrolle innerhalb der Transaktion. Nur ein bestätigtes ROLLBACK vor dem Senden von COMMIT ergibt einen einmaligen Nachweis für diesen Aufruf. Nach ungewissem Ausgang wird die Verbindung geschlossen. Dieselbe signierte Meldung kann mit frischer Zustellung erneut geprüft werden.
5. `projektion.ts` liest den kanonischen Stand und zieht für das Testkontingent nur Verbrauch mit Basis `gratis` ab. Abrechnung und Zahlungsstatus stammen ergänzend vom zugehörigen Snapshot. Bei abweichender Version bleiben diese Angaben unbekannt. Widersprüche bei derselben Ereignis-ID, Herkunfts-, Zuordnungs- und Speicherfehler gehen als kategorisierte Zähler in die Admin-Ansicht. Die Zähler gelten für den lokalen Lauf und enthalten keine Rohereignisse, Kontokennungen oder Fehlermeldungen.
6. Das synthetische Portal zeigt den Rechnungszugang und simuliert Kündigung zum Periodenende und erneute Verlängerung. Die Anzeige folgt erst nach Verarbeitung dem neuen Stand. Ausschliesslich `ki_anfrage_beanspruchen` entscheidet im lokalen Kontingenttest über die Nutzung. Es gibt keinen Modellaufruf.

## Nachprüfung

Aus der Repository-Wurzel mit Node 22, dem vorhandenen lokalen PostgreSQL-Werkzeug und einem für Playwright verfügbaren Chromium oder Google Chrome. Die Tests erwarten eine Umgebung ohne externe Datenbank- oder Providerkonfiguration. Die SQL-Kandidaten einschliesslich der Kontingent-Fixture laufen nur im Wegwerfcluster. Die vorhandene synthetische Admin-Auth-Fixture liefert zusätzlich das explizite Merkmal eines nicht anonymen Kontos.

```bash
npm run typecheck
node_modules/.bin/tsc -p scripts/stripe-vorbereitung-4 --noEmit
npm run lint
bash scripts/stripe-vorbereitung-4/pruefen.sh
```

Für die Browserprüfung die beiden Loopback-Ports 3144 und 54321 freihalten. Der Test startet den lokalen Auth-Ersatz auf 54321 selbst. Build und Server verwenden dieselben synthetischen Einstellungen.

```bash
export NEXT_TELEMETRY_DISABLED=1
export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
export NEXT_PUBLIC_SUPABASE_ANON_KEY=synthetisch-lokal
export NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=synthetisch-lokal
npm run build
node_modules/.bin/next start --hostname 127.0.0.1 --port 3144
```

In einem zweiten Terminal ohne Verbindungsvariablen ausführen. Optional schreibt `S4_BILDER` die Screenshots in ein eigenes Verzeichnis.

```bash
node --import ./scripts/server-only-test-register.mjs --import tsx \
  --test scripts/stripe-vorbereitung-4/e2e.ts
```

## R1 · Browserstart und Pflicht-CI

Die [Browser-Werkbank](../lib/trips/organisieren/browser-werkbank.ts) startet mit `motorStarten('chromium')` zuerst Playwright-Chromium. Nur bei `Executable doesn't exist` versucht sie den Kanal `chrome`. Andere Startfehler und ein fehlender Ersatzbrowser lassen den Test fehlschlagen.

Die [Pflicht-CI](../.github/workflows/ci.yml) verlangt über `required_verify` den Job `verify` mit `npm run test:core`. Der [Selektor](../scripts/official-truth-v3-test-selection.mjs) erfasst `lib/abo/vorbereitung-4.test.ts` über `lib/**/*.test.ts`. Das separate `scripts/stripe-vorbereitung-4/e2e.ts` fehlt in der Auswahl und wird auch von keinem anderen CI-Schritt aufgerufen. Es bleibt eine eigene lokale Prüfung mit dem oben angegebenen Befehl. Die Workflows bleiben unverändert.

Alle drei Szenarien liefen ohne Skips mit dem vorhandenen System-Chromium über den lokalen Playwright-Pfad. Ein separater Startversuch mit leerem `PLAYWRIGHT_BROWSERS_PATH` erreichte nachweislich den Kanal `chrome`. Da Google Chrome lokal fehlt, gab die Werkbank dessen Startfehler weiter. Die vollständige Core-Suite wurde für R1 nicht wiederholt.

## Frühere lokale Ergebnisse vor R2 am 30.12.2026

* 454 gezielte Tests in 85 Gruppen erfolgreich, ohne übersprungene Tests. Ein früher Gesamtlauf von `test:core` wurde nach einem Fund am Importschutz aus #1381 abgebrochen. Nach Trennung der Anzeige von der kanonischen Projektion lief dieser Schutztest im gezielten Lauf erfolgreich. Für die gesamte Core-Suite liegt kein Endergebnis vor.
* 20 ergänzende Tests zu Admin-Sitzungen, AAL und Datenbank-Lesefehlern erfolgreich. Die drei Chromium-Szenarien bestanden einschliesslich der Prüfung im lokalen Production-Build. Der Preisvergleich wurde bei 320, 390 und 1440 Pixeln in beiden Farbschemata geprüft.
* Beide TypeScript-Prüfungen, Production-Build und die Prüfungen für Setup, Betriebsmodus, API-Schutz, Schemabezug, Erreichbarkeit, Exporte und Abhängigkeiten waren erfolgreich. ESLint meldete keine Fehler, 227 Warnungen im übrigen Repository und keine Warnung in den geänderten Dateien. Der Build meldete die fehlende lokale Umgebungsdatei, veraltete Browserdaten und einen Hinweis zu Tailwind-Bildschirmgrössen.

## R2 · Befunde aus [CI #5553](https://github.com/Jetnity/jetnity/actions/runs/52806002008)

Der Core-Lauf am R1-Draft meldete drei Fehler. Damit scheiterte auch der Sammeljob. Der GitHub-Build wurde übersprungen. Das alte CI-Ergebnis gilt für den R1-Stand.

* Vor der Abo-Lesung greift die zweite Schranke des bestehenden MFA-Rollouts. Bei ausstehender Bestätigung führt sie über `zweiFaktorSeite` zurück zu genau `/account/abo`. Der [Seitentest](../lib/abo/konto-abo-aal.test.ts) prüft fehlende, anonyme und fehlerhafte Sitzungen, AAL1 mit verifiziertem Faktor, AAL-Fehler und erfolgreiches AAL2 am selben Konto.
* Die [Seiteninventur](UI_UX_FEINSCHLIFF_SEITENLISTE_2026-11-20.md) führt beide Routen mit Zugang und Sperrzustand. Die vollständige geräteübergreifende Designabnahme bleibt offen.
* Der [lokale Adapter](../scripts/stripe-vorbereitung-4/postgres.ts) nutzt die vorhandene [LocalPgConnection](../scripts/db/official-truth-integrated-pilot-1/pg-wire.ts) am eigenen Wegwerfcluster. Alle Werte werden gebunden. Für fehlende Werte steht SQL-NULL an der jeweiligen Argumentposition. Die Abschlussprüfung verlangt den bestätigten COMMIT. Nur ein erfolgreich abgeschlossener ROLLBACK auf derselben Verbindung vor COMMIT liefert den einmaligen Nachweis. Bei unklarem Ergebnis bleibt die Wiederaufnahme erforderlich. Importgrenzen und SQL-Pakete bleiben unverändert.

Gezielte Regression und vollständiger Core-Lauf mit derselben lokalen Testumgebung wie oben.

```bash
node --experimental-test-module-mocks --import ./scripts/server-only-test-register.mjs --import tsx \
  --test lib/auth/aal2-abdeckung.test.ts lib/ui/seitenliste.test.ts \
  scripts/db/official-truth-v3-node-postgres-transport-1/boundary.test.ts \
  lib/abo/konto-abo-aal.test.ts lib/auth/sitzung-aal.test.ts lib/abo/vorbereitung-4.test.ts
npm run test:core
```

## Grenzen und Freigabe

Die lokalen Tests belegen keine realen Rechnungen, Anbieterantworten, gehosteten DB-Rechte oder Geräte. Für eine spätere Aktivierung sind gesonderte Freigaben für Preise, Steuerbehandlung, Bedingungen, Portal, Zieladressen, echte Snapshot-Versionen, die geschützte Datenanbindung und den Betrieb erforderlich. `trialing` bleibt unklar. Es gibt keine parallele Abo-Tabelle und keine neue Migration. Stripe bleibt auf HOLD. Der nächste Schritt ist die gebündelte unabhängige TL-Abnahme des lokalen Heads vor TB02.
