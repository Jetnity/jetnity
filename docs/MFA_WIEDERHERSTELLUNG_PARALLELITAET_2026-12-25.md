# MFA-Wiederherstellung – Parallelitätsbefund

Stand: 25. Dezember 2026  
Auftrag: TL-Entwicklungsauftrag, Jetnity Arbeitsplan Update 13, P1 SECURITY  
Branch: `fix/mfa-wiederherstellung-parallelitaet-20261225`  
Ausgangsbasis: `1eddf4f3e44349ae4c8aeb20d58f8d3c605f619c` (`main` nach Merge von #1385)  
Ergebnis: **STOP**. Die Ursache liegt im SQL-Vertrag, nicht im Test. Kein Fix in diesem Korridor. Kein Ready, kein Merge, kein Deploy, keine Installation, keine Aktivierung. CHF 0.

Option A für den 2FA-Rollout bleibt verbindlich. Das SQL-Paket bleibt unangewendet. Es gab keine Production- und keine gehostete Dev-Abfrage.

## 1. Verifizierter Ausgangsbefund

CI #5322, Run [51724830191](https://github.com/Jetnity/jetnity/actions/runs/51724830191), Head `ea3954649c6c41115c7c723fab2b809cb2b3c84c` (PR vor dem Merge von #1385).

- Versuch 1, Job Repository verification [159899878461](https://github.com/Jetnity/jetnity/actions/runs/51724830191/job/159899878461): FAIL.
- Datei: `lib/auth/wiederherstellung-native.test.ts`
- Test: «gleichzeitige Sätze: genau einer bekommt Codes, und genau die gelten»
- Assertion Zeile 264: `assert.equal(treffer.length, 1)`
- Erwartet: 1. Tatsächlich: 2.
- Versuch 2 auf identischem Head, Job [159912442867](https://github.com/Jetnity/jetnity/actions/runs/51724830191/job/159912442867): derselbe Test PASS.

Die Testdatei und `scripts/db/mfa-wiederherstellung-1/install.sql` sind auf dem Fehler-Head und auf der Ausgangsbasis bytegleich:

| Datei | Git-Blob | SHA-256 |
|---|---|---|
| `lib/auth/wiederherstellung-native.test.ts` | `dccf390d7e38b946449fc8c935d50500794b28e7` | `6fff0f8fabbd67f26cc02734d6f53a7b70a602e472d6c2aadfc6f1b594d8f4d6` |
| `scripts/db/mfa-wiederherstellung-1/install.sql` | `a2e5ef3409c8e01da9d5217a02e400747df211fe` | `5f88569831a22c4ead0256f5ac9132a7ba50a1f09d01935f7b09541d70deb63c` |

Post-Merge-Main-CI #5328, Run [51739856188](https://github.com/Jetnity/jetnity/actions/runs/51739856188), auf `1eddf4f3e44349ae4c8aeb20d58f8d3c605f619c`: SUCCESS, 12/12. Das widerlegt den Befund nicht. Versuch 2 von #5322 war auf demselben Vertrag ebenfalls grün.

Kein bestätigter Production-Vorfall. Das Paket ist nicht installiert. Der Befund ist trotzdem kein harmloser Flake: Der Test hat zwei echte RPC-Erfolge gezählt.

Originalauszug Versuch 1:

```
not ok 19 - gleichzeitige Sätze: genau einer bekommt Codes, und genau die gelten
  Expected values to be strictly equal:
  2 !== 1
  expected: 1
  actual: 2
  operator: 'strictEqual'
  TestContext.<anonymous> (.../lib/auth/wiederherstellung-native.test.ts:264:14)
```

## 2. Vertrag

Quellen: `docs/MFA_WIEDERHERSTELLUNG_UND_AAL2_ROLLOUT_2026-12-23.md` (PR #1376), `docs/MFA_SICHERHEITS_EVIDENCE_MATRIX_2026-12-24.md` Abschnitt 7, `lib/auth/wiederherstellung-ablauf.ts`.

Verbindlich bleibt:

- Genau ein gültiger Wiederherstellungssatz bei konkurrierenden Ersetzungen.
- Von mehreren gleichzeitigen Aufrufen bekommt nur einer Codes; die anderen melden den Konflikt (`ersetzt: false`, App: 409 `gleichzeitig_erstellt`).
- Keine widersprüchlichen Erfolgsmeldungen.
- Einmal-Verbrauch, Kontobindung, Sperre, AAL2 und Wiederherstellungsberechtigungen unverändert.

`mfa_wiederherstellung_ersetzen` soll nur den Satz ersetzen, den der Aufrufer gelesen hat. `NULL` heisst: noch keiner.

## 3. Unterscheidung der drei Hypothesen

### 3.1 Fehler im Testaufbau – ausgeschlossen

Der Test ruft vier Ersetzungen mit demselben `erwartet` parallel auf und zählt `antwort.ersetzt`. Jeder Aufruf ist ein eigener `psql`-Prozess gegen den Wegwerf-Cluster. `rpc()` parst die JSON-Antwort der Funktion. Zwei Treffer bedeuten zwei Rückgaben `{ersetzt: true, satz_id: …}` der echten Funktion.

Gegenprobe mit derselben RPC, ohne den Originaltest: In 200 vorab festgelegten Zwei-Aufruf-Runden ohne bestehenden Satz lieferten drei Runden zwei Erfolge mit verschiedenen `satz_id`. Danach galt jeweils nur der zweite Satz. Der erste Aufrufer hatte trotzdem `ersetzt: true` erhalten.

Der Originaltest prüft die richtige Garantie. Ein Testfix, der die Assertion lockert, Sleeps, Retries oder SKIPs einführt, wäre eine Abschwächung und ist unzulässig.

### 3.2 Fehler in der lokalen Testumgebung – ausgeschlossen

- CI Versuch 1 lief auf GitHub-hosted Ubuntu 24.04 mit dem CI-PostgreSQL-17-Pfad.
- Die lokale Nachstellung lief isoliert: Wegwerf-Cluster, Unix-Socket, synthetische Konten `00000000-0000-4000-8000-00000000000a`, PostgreSQL 16.16. Keine `DATABASE_URL`, keine gehostete Verbindung.
- Dieselbe Doppel-Erfolgsantwort entstand lokal gegen die unveränderte Funktion.
- Eine deterministische Zwei-Transaktionen-Verschränkung derselben Anweisungsfolge endete mit zwei erfolgreichen Commits; danach existierten nur die Codes des zweiten Satzes.

PostgreSQL 16 lokal und 17 in der CI ändern die hier massgebende Semantik nicht: `SELECT … FOR UPDATE` sperrt keine fehlende Zeile.

### 3.3 Tatsächliches Konsistenzproblem – bestätigt

Betroffene Datei: `scripts/db/mfa-wiederherstellung-1/install.sql`  
Betroffene Funktion: `public.mfa_wiederherstellung_ersetzen(uuid, uuid, text, text, text[])`  
Betroffene Stellen: Kommentar und Rumpf Zeilen 69–114, besonders 96–109.

Ablauf, wenn noch kein Satz existiert und `_erwartet` `NULL` ist:

1. Aufruf A: `SELECT … FOR UPDATE` findet keine Zeile. Eine fehlende Zeile nimmt keine Sperre. `alter_satz` ist `NULL`. `NULL IS DISTINCT FROM NULL` ist falsch. A fährt fort.
2. Aufruf B: dieselbe Lesung, ebenfalls ohne Sperre, ebenfalls `NULL`. B fährt fort.
3. A: `DELETE` trifft nichts, `INSERT` gelingt, Codes von A werden geschrieben, A gibt `ersetzt: true` zurück.
4. B: `DELETE FROM … WHERE user_id = _user_id` sieht den inzwischen committed Satz von A und löscht ihn. Die Codes von A fallen per `ON DELETE CASCADE`.
5. B: `INSERT` gelingt, B gibt ebenfalls `ersetzt: true` zurück.

`ON CONFLICT (user_id) DO NOTHING` greift nur, wenn B einfügt, bevor A committed hat. Liegt das `DELETE` von B nach dem Commit von A, ist die Zeile wieder frei. Der Kommentar «Gibt es noch keine, entscheidet der Primärschlüssel beim Einfügen» deckt dieses Fenster nicht.

Folge für die App, sobald das Paket aktiv wäre:

- Zwei gleichzeitige Erstanlagen können beide HTTP 200 mit verschiedenen Codesätzen erhalten.
- Nur der zuletzt geschriebene Satz gilt.
- Der zuerst erfolgreiche Tab zeigt Codes, die die Datenbank nicht mehr kennt.
- Das verletzt «genau ein gültiger Satz» und «keine widersprüchlichen Erfolgsmeldungen».

Wenn bereits ein Satz existiert, serialisiert `FOR UPDATE` die Zeile. In 30 lokalen Achtfach-Runden mit bestehendem Satz gab es genau einen Treffer. Der unsichere Pfad ist die Erstanlage mit `_erwartet = NULL`, also der zweite Durchlauf des Originaltests nach `DELETE`.

`lib/auth/wiederherstellung-ablauf.ts` reicht `bisher.vorhanden ? bisher.satzId : null` an die RPC weiter. Der App-Pfad erbt den SQL-Fehler. Die App-Datei ist nicht die Ursache.

## 4. Reproduktion auf unveränderter Ausgangsbasis

Umgebung: isolierter lokaler Cluster über `startLocalProofCluster()`, nur synthetische Konten. `SUPABASE_PROJECT_REF` und vergleichbare Verbindungsvariablen waren für die Läufe entfernt.

### 4.1 Originaltest, 30 vorab festgelegte unabhängige Läufe

Plan: 30 Läufe von unverändertem `lib/auth/wiederherstellung-native.test.ts`. Kein Abbruch beim ersten Grün, keine Wiederholung bis zum ersten Rot.

Ergebnis: 30/30 PASS. Vollständige Zeilen in `SHA256SUMS` unten, Datei `baseline-native-30/SUMMARY.txt`.

Das ändert die CI-Beobachtung nicht. Der Originaltest trifft das Fenster selten. 30 grüne Läufe ohne Gegenprobe wären kein Freispruch.

### 4.2 Originalpfad in der Ursachenprobe, 30 Runden

Je Runde derselbe Ablauf wie der Test: vier parallele Ersetzungen zuerst mit bestehendem Satz, dann nach `DELETE` mit `NULL`. 30/30 ohne Verletzung.

### 4.3 Gezielte Last

- 30 Runden, acht parallele Ersetzungen ohne Satz: 30/30 genau ein Treffer.
- 30 Runden, acht parallele Ersetzungen mit bestehendem Satz: 30/30 genau ein Treffer.
- 30 vorab festgelegte Zwei-Aufruf-Runden ohne Satz: 30/30 genau ein Treffer.

### 4.4 Vorab festgelegte 200 Zwei-Aufruf-Runden ohne Satz

Ergebnis: 197 genau ein Treffer, **3 doppelte Erfolge**, 0 Null-Erfolge.

| Runde | `satz_id` Aufruf 1 | `satz_id` Aufruf 2 | danach gültig | erster Satz noch aktuell |
|---|---|---|---|---|
| 74 | `19af9952-948e-4183-bddb-278bd7a47501` | `bb12c6e3-838a-4cb2-8556-97478418572b` | `bb12c6e3-838a-4cb2-8556-97478418572b` | nein |
| 101 | `3c1eacc2-28dd-4bca-ac8a-e9cb8b929d7d` | `b73333ec-a8cb-4d72-826c-e610c820d840` | `b73333ec-a8cb-4d72-826c-e610c820d840` | nein |
| 114 | `02cc1a25-9980-428c-9413-9114184a2c23` | `9c66d8df-67cc-457f-83ff-ece21b9f0b14` | `9c66d8df-67cc-457f-83ff-ece21b9f0b14` | nein |

### 4.5 Deterministische Verschränkung

Zwei überlappende Transaktionen mit derselben Folge `SELECT … FOR UPDATE` → `DELETE` → `INSERT … ON CONFLICT DO NOTHING` → Codes einfügen, gesteuert mit `pg_sleep`, ohne bestehenden Satz:

- Transaktion A: Commit, `A_DONE`
- Transaktion B: Commit, `B_DONE`
- Danach Satz `bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb`
- Codes von A: 0
- Codes von B: 10

Beide Aufrufer hätten in der echten Funktion `ersetzt: true` erhalten.

## 5. STOP und Dateikorridor

Schreibfreigabe dieses Auftrags: nur `lib/auth/wiederherstellung-native.test.ts` und diese Datei.

Die Ursache liegt in `scripts/db/mfa-wiederherstellung-1/install.sql`. Diese Datei, der übrige Auth-Code, `nachpruefung.sql` und die zentralen Projektdokumente bleiben unverändert.

`lib/auth/wiederherstellung-native.test.ts` bleibt unverändert. Der Test hat den Vertragsbruch richtig gemeldet.

`docs/ACTIVE_WORK_STATUS.md` wurde wegen des Dateikorridors nicht nachgeführt.

PR #1387 und Branch `cursor/jetnity-airbnb-overhaul-20261225-7fdb` wurden nicht berührt.

## 6. Minimaler Korrekturvorschlag, nicht ausgeführt

Eigener Folgeauftrag, eigener Dateikorridor, eigene Exact-Head-Abnahme. Nicht in diesem Branch.

Empfohlene minimale Änderung nur in `public.mfa_wiederherstellung_ersetzen`:

1. Nach der Eingabeprüfung und vor dem `SELECT` eine transaktionsgebundene Kontosperre nehmen, zum Beispiel `PERFORM pg_advisory_xact_lock(…konto…)`.
2. Die bestehende Prüfung `_erwartet`, das Ersetzen und das Schreiben der Codes unverändert lassen.
3. Einmal-Verbrauch, `versuch`, `einloesen`, `loeschen`, Freigabe, AAL2 und Rechte unverändert lassen.

Alternative nur für `_erwartet IS NULL`: kein vorheriges `DELETE`; `INSERT … ON CONFLICT DO NOTHING`; bei Konflikt `ersetzt: false`. Der Pfad mit bestehendem Satz bleibt bei `FOR UPDATE`. Die Advisory-Sperre ist die kleinere Änderung, weil sie beide Pfade serialisiert.

Danach, in einem Auftrag mit Testfreigabe:

- den bestehenden Paralleltest unverändert scharf lassen;
- eine Gegenprobe ergänzen, die nach zwei `ersetzt: true` den ersten `satz_id` gegen `stand` und gegen die Code-Tabelle hält;
- `nachpruefung.sql` prüft heute Form und Rechte, nicht den Funktionsrumpf. Eine spätere Installation muss den korrigierten Rumpf trotzdem tragen.

Keine Sleeps, Retries, SKIPs oder schwächeren Assertions.

## 7. Was dieser STOP nicht ist

- Keine Production-Installation, kein Rollback, keine Freigabe, kein Widerruf.
- Keine Änderung an Option A.
- Keine Einstufung als harmloser CI-Flake.
- Kein Merge- oder Ready-Antrag.

Nächster Schritt: unabhängige TL-Prüfung dieses Befunds. Ein SQL-Fix braucht einen neuen Auftrag mit erweitertem Dateikorridor.

## 8. SHA256SUMS der Originalprotokolle und lokalen Nachweise

Die vollständigen Job-Logs und lokalen Rohdateien liegen ausserhalb des Git-Baums. Die Hashes binden den hier ausgewerteten Stand.

```
e083fcc3a5017b55b1bacc901087a94ed5360d60038ecb11490abed39253b5b8  ci-5322-attempt1-job-159899878461-full.log
08dba766bf6fc8feb3313444c0c1a5893b32493219b0eb344b37deb460a7d0a6  ci-5322-attempt1-job-159899878461-failure-excerpt.log
16b6b9d372a60f2c09cb35f65ec1fb0dec1348d9d90c8753954f8a8d5cadf6ea  ci-5322-attempt2-job-159912442867-full.log
6deafcea575b10cc8f7b3c332b9e745271ee4ed12faf0396ae817ce29c0be998  ci-5322-attempt2-job-159912442867-pass-excerpt.log
d9ab00c9409f1fa6848b89c824d8f964963f4300771e6e0b2b36d4a7090230e4  baseline-native-run-01.log
0eb79b16b75e82765ad4b2c05d11da42b4ed23737cf1b2407740345638321e09  baseline-native-30/SUMMARY.txt
c6f4a65784b256f0dfd85fcaa9596ed0ce2d45301f1ee655bb912b489b07cbc0  baseline-native-30/run-01.log
2465d76e2442cede27aecc6db094a20955e555c029cc5ed9ba9cc426041e39c8  baseline-native-30/run-02.log
048db19050190afc298bd20309aa6f57e5cf3ba208524ca9d195f35dd77ddf0e  baseline-native-30/run-03.log
753eeba2ffb404339ae858b38ede447c5c080ae6a057ed2fd80b20e2541c4d84  baseline-native-30/run-04.log
dc3a05c4f7148a4afd9e0be27cee7d0e79af6d5e340d7c179ccc80907657ffff  baseline-native-30/run-05.log
7311a593d8bcf2166dba89b17c15f98a2f31df41601bbbf96acb9f66df4f7acf  baseline-native-30/run-06.log
a7ba48fb8cbf14a8f578aac2e78544431ec0dc1cca5c976c22777ac81c4d80a5  baseline-native-30/run-07.log
b7e465a93e91797381d98b09c0e0c84970ff5a6b0547a4b600bbeae1cff06bf7  baseline-native-30/run-08.log
98273692790bbc5e9093bdc810f2cd28a6c9985c88e29bb38683dbd221080c29  baseline-native-30/run-09.log
26a85d1e33987e10c30adf5dc7a8b0aa785694b6da7dcf584c466e072cb8ee70  baseline-native-30/run-10.log
a63b38cb5ccc5b3890cf40186f8951a1bfb648b85fdb56bb3662922156e31e86  baseline-native-30/run-11.log
bc06d6bd9ae0ca5ed4607e348e62408c2e71edc53a7eb99407ef2c0772c2e20e  baseline-native-30/run-12.log
35fc14bf7548dbb76ff0717d5f03384ab365be59842aeb77c8f9b3aaa31de907  baseline-native-30/run-13.log
34087d4dda27783fa9657e25dc04e91c7e0d200a94419afc9e11e9fe17b3b4e6  baseline-native-30/run-14.log
fdf4cf9e6c69f37ce51a8d6252f0c56ff5d5760a3b9fe15f9190a9b8700c1e51  baseline-native-30/run-15.log
8a9d9360d908a9cf8ce48aa33fa8489893f16abc466bce55346dddd4096e3e9f  baseline-native-30/run-16.log
81df9270863b3eebdc1f2038c1010dba104be33bc6a1ef4571a15e69bcac920d  baseline-native-30/run-17.log
22e4a5ffed7d0700d6037b551e373621d0d407097b924364e748b5e4c649aa06  baseline-native-30/run-18.log
24be6d26eeb1c35818a89ed5e5270cf4b8fe442e3921ab990a425632078f9b54  baseline-native-30/run-19.log
973a681c83ceb55c63e66a3397335e6a7f45e3f735c88fd345d67dec4c0069eb  baseline-native-30/run-20.log
c45d33e053280cc46ba335b0966f06ed52b6cfeb02873adee532c605bd3b9e07  baseline-native-30/run-21.log
ac252cdca26d54b998d10887c8d36f5eb204a2a0b0f821dff903b21441051e52  baseline-native-30/run-22.log
446e9f47ebfc3276bc9637e715709444183a9f2d06a812a26e1a162a1b4a718f  baseline-native-30/run-23.log
1e73d3ee2148b740a5d89b021fd49e2a713dc4e2ae18bdd03de975cef2eb9a1b  baseline-native-30/run-24.log
ead01bd7e5b1dfb8afc6a9c01d376640017bae3c89ae4e443a2c1cfbf298bb19  baseline-native-30/run-25.log
831d9f4dfd0c1c4268a7e7543fc4b4b6462a31e08358bdc925db4f4c018367cc  baseline-native-30/run-26.log
3af4e5fdae89fa4efb90857888c35b3e4a762f6227c22e52512220b8ddc5a225  baseline-native-30/run-27.log
073a3f10b44a5ec90175c1a2cc55791dbf7c068707d04b1f6824c640b6e399d6  baseline-native-30/run-28.log
b2ace1f4cb5db317fbbebba22b6eee0c272e311bedb9d317465744b97431b5fc  baseline-native-30/run-29.log
a77ea00d628fd541357672c76f60b3e458c13a43856c866e135150233344d5dd  baseline-native-30/run-30.log
14e98bb804da028103325b0e63e77111d69b625031f0e2de97bfa91a6a5ecefe  ursachenprobe.ts
b495fdc1194559819c0661a9937920747db64a37f94c4a3a4287a600bb52514f  ursachenprobe.json
64b95d41add73c744f3044da4b94f4b8b6921f953f5886eb400970bb659f1df8  ursachenprobe.stdout.log
8ed4ca27108086fa3a328197c87139db3833a194192eae5c06327fd527f673bc  nullpfad-30.ts
7fcca0636d119b95256e53cd5bcf3605d1083bc466f38d85cf37453ba3f783d1  nullpfad-30.json
30031249a88d1dc0e3fa41d373679429b9be5624d6d6f726c485f6a428312fa2  nullpfad-30.stdout.log
```
