# Testkomposition für den BG1-Übergang

Stand: 1. Dezember 2026. Das ist **kein** Production-Paket und **kein** Installer für eine gehostete Datenbank.

`scripts/db/unsplash-budget-production-1/` behält die historischen Production-Pins. Auf der synthetischen V8-Komposition aus `scripts/db/official-truth-at-stage3/` schlägt `assert_catalog_v1()` mit `P7905` fehl, weil die Fixture die historischen Digest-Literale nicht trägt. Diese Dateien ändern die Fixture so, dass derselbe Assert die **Werte dieser Installation** prüft. Die Production-Datei bleibt bytegleich und wird hier nicht erfolgreich angewendet.

## Was `gesund.sql` tut

Nur mit `set_config('jetnity.unsplash_test_komposition', 'nur-test', true)`. Fehlt die Marke, bricht das Skript ab. Besteht der Assert schon, bricht es ebenfalls ab: eine gesunde Production-Datenbank wird nicht umgeschrieben.

1. Die Kette der synthetischen Baseline-Zeilen bekommt Generationen, Zeitpunkte und Digests, die aus den bereits vorhandenen Katalogbytes dieser Installation berechnet werden. Es wird kein Production-Digest eingesetzt.
2. Die acht historischen Literale im **bereits installierten** `assert_catalog_v1()` werden durch diese berechneten Werte ersetzt. Die Literale in `guard-objekte.sql` und `guard-anfang.sql` bleiben die Production-Pins.
3. Die unveränderliche V8-Zeile wird nur in dieser Komposition gelöscht und mit der Formel des Stage-3-Inserts neu geschrieben, damit der Katalog den ersetzten Assert enthält. Der Trigger wird danach wieder eingeschaltet; ein weiteres `UPDATE` muss mit `P7999` fehlschlagen.
4. `assert_catalog_v1()` muss danach bestehen.

## Was `vollnachweis.sql` tut

Nur nach der erfolgreichen Installation, und nur mit derselben Marke `nur-test`. Die Fixture installiert `audit_v1` nicht. Dessen Checker und die Spalte `incident_at` fehlen. Eine neue Spalte oder Tabelle würde `catalog_status_v1()` ändern und den gerade bestandenen Assert ungültig machen. Das Skript ruft deshalb zuerst `assert_catalog_v1()` auf und schreibt dann genau eine abgeschlossene Generation in die bestehenden Spalten von `state_v1` und `runs_v1`. Die erste Generation erreicht `required_generation`. Eine weitere gültige Generation bleibt darüber. `require_open_v1()` und der Alarm prüfen dieselben Bedingungen wie in Production: Generation, `proof_not_before` und die passende abgeschlossene Laufzeile. Eine tiefere Generation oder ein Nachweis vor `proof_not_before` bleibt gesperrt. Der Katalog-Assert bleibt in beiden Fällen bestehen, weil er die laufende Generation nicht mehr mit `required_generation` vergleicht. Die Formel `GREATEST(V8, state_v1.generation) + 1` prüft nur `guard-ende.sql` während der Installation.

## Grenze

Der positive Nachweis im Test baut den Production-Installer im Speicher nach und ersetzt dort nur zwei Dinge: den erwarteten Assert-Pin durch den Pin dieses ersetzten Körpers, und dieselben acht Literale im Nachfolger-Körper durch die Werte dieser Installation. Das ist der Nachweis für Transaktion, Assert vor dem ersten fachlichen Eingriff, Assert vor `COMMIT`, Generation und Rückbau. Es ist kein Nachweis, dass die Production-Digests zu einem echten Production-Katalog passen.

`anwenden.sql` unverändert gegen diese Komposition muss abbrechen (`UNSPLASH_BG1_GUARD_ABWEICHUNG`), weil der Assert-Pin nicht mehr der Production-Pin ist. Release 2 verwendet nur das unveränderte Production-Paket, und nur dort, wo der V8-Assert schon vor dem ersten Eingriff besteht.
