# Testkomposition für den BG1-Übergang

Stand: 2. Dezember 2026. Das ist **kein** Production-Paket und **kein** Installer für eine gehostete Datenbank.

`scripts/db/unsplash-budget-production-1/` behält die historischen Production-Pins. Auf der synthetischen V8-Komposition aus `scripts/db/official-truth-at-stage3/` schlägt `assert_catalog_v1()` mit `P7905` fehl, weil die Fixture die historischen Digest-Literale nicht trägt. Diese Dateien ändern die Fixture so, dass derselbe Assert die **Werte dieser Installation** prüft. Die Production-Datei bleibt bytegleich und wird hier nicht erfolgreich angewendet.

## Was `gesund.sql` tut

Nur mit `set_config('jetnity.unsplash_test_komposition', 'nur-test', true)`. Fehlt die Marke, bricht das Skript ab. Besteht der Assert schon, bricht es ebenfalls ab: eine gesunde Production-Datenbank wird nicht umgeschrieben.

1. Die Kette der synthetischen Baseline-Zeilen bekommt Generationen, Zeitpunkte und Digests, die aus den bereits vorhandenen Katalogbytes dieser Installation berechnet werden. Es wird kein Production-Digest eingesetzt.
2. Die acht historischen Literale im **bereits installierten** `assert_catalog_v1()` werden durch diese berechneten Werte ersetzt. Die Literale in `guard-objekte.sql` und `guard-anfang.sql` bleiben die Production-Pins.
3. Die unveränderliche V8-Zeile wird nur in dieser Komposition gelöscht und mit der Formel des Stage-3-Inserts neu geschrieben, damit der Katalog den ersetzten Assert enthält. Der Trigger wird danach wieder eingeschaltet; ein weiteres `UPDATE` muss mit `P7999` fehlschlagen.
4. `assert_catalog_v1()` muss danach bestehen.

## Was der Audit-Nachweis tut

Nur mit `UNSPLASH_BG1_AUDIT_BEWEIS=1`, und nur in der lokalen PostgreSQL-17-Datenbank von `scripts/db/unsplash-budget-1/native.test.ts`. Die gehostete Pflicht-CI setzt die Variable nicht: der Main-Lauf hat ein Limit von 30 Minuten und der echte 5-Minuten-Slot von `audit_v1` passt dort nicht dreimal hinein. Ohne die Variable prüft B26 Installation, Formel, geschlossenen Guard und Rückbau. Es schreibt keinen Nachweis.

Vor `gesund.sql` installiert der Test die echten Funktionskörper von `audit_v1`, `check_control_v1`, `alarm_status_v1` und den Checkern aus `scripts/db/official-truth-v3-background-guard-1/`. Kein Checker wird durch eine leere Erfolgsfunktion ersetzt. Die dafür nötigen Tabellen stehen vor dem Katalogschnappschuss, sonst würde `assert_catalog_v1()` den Katalog als verändert sehen.

`audit-kette.sql` legt die Kontrollgenerationen 1 bis 6 an, weil `check_control_v1` eine lückenlose Kette verlangt und `gesund.sql` die V8-Generation aus dem Zustand berechnet. Das ist nicht der V9-Nachweis. `audit-frisch.sql` rückt nur Generation 6 in den aktuellen Slot, damit der nächste Audit keine Lücke schreibt. Die Generation bleibt 6.

`audit-lauf.sql` ruft danach ausschliesslich `official_v3_guard_private.audit_v1()` auf. Drei aufeinanderfolgende echte Slots ergeben Generation 7, 8 und 9. Bei 7 bleibt der Guard geschlossen. Bei 8 bestehen Assert, `require_open_v1()` und der Alarm `current`. Bei 9 bleiben sie bestanden. Ein veralteter und ein ungültiger Zustand bleiben gesperrt. Der Rückbau stellt den V8-Assert vor `COMMIT` wieder her.

## Grenze

Der positive Nachweis im Test baut den Production-Installer im Speicher nach und ersetzt dort nur zwei Dinge: den erwarteten Assert-Pin durch den Pin dieses ersetzten Körpers, und dieselben acht Literale im Nachfolger-Körper durch die Werte dieser Installation. Das ist der Nachweis für Transaktion, Assert vor dem ersten fachlichen Eingriff, Assert vor `COMMIT`, Generation und Rückbau. Es ist kein Nachweis, dass die Production-Digests zu einem echten Production-Katalog passen.

`anwenden.sql` unverändert gegen diese Komposition muss abbrechen (`UNSPLASH_BG1_GUARD_ABWEICHUNG`), weil der Assert-Pin nicht mehr der Production-Pin ist. Release 2 verwendet nur das unveränderte Production-Paket, und nur dort, wo der V8-Assert schon vor dem ersten Eingriff besteht.
