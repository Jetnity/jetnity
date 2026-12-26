# MFA-P0.1-NATIVE – Katalogdelta und Kanalqualifikation

Stand: 26. Dezember 2026  
Auftrag: «Jetnity Arbeitsplan Update 14», MFA-P0.1-NATIVE  
Branch: `diagnose/mfa-p01-katalog-kanal-20261226`  
Basis: `main` `c9016ecb13e7fce73e254a50da6b67cff2f63bb1`  
Status: **STOP zur unabhängigen Exact-Head-TL-Abnahme.** Kein Ready, kein Merge, kein Deploy, keine Installation, keine MFA-Aktivierung. CHF 0.

Das SQL-Paket bleibt **UNAPPLIED**. Es gab keine Production- und keine gehostete Datenbankabfrage. `docs/ACTIVE_WORK_STATUS.md` bleibt unverändert, weil der Auftrag diese Datei ausdrücklich ausnimmt.

## Ergebnis

| Auftrag | Ergebnis |
| --- | --- |
| N01 Paketidentität | PASS. `install.sql` `71f1616d…a001`, Funktionsrumpf `a5ce7d2c…279c` |
| N02 K0–K4 | K3 = K1 auf PostgreSQL 16.16 und 17.12. **K4 ≠ K0** |
| N03 Kanal | Installation, Abbruch, unbestätigter Ausgang, Timeout, STOP ohne Auto-Retry: PASS. Rückbau: FAIL wegen Restflag |
| N04 Regression #1388 | 30/30 PASS auf 16.16 und 17.12 |
| BG1 | echte `catalog_status_v1()`-Semantik, Pin `aaf93dcd…3086`. V11 bleibt `CANDIDATE / UNAPPLIED` |

## N01 – Paketidentität

Unabhängig nachgerechnet, SQL unverändert:

- SHA-256 `scripts/db/mfa-wiederherstellung-1/install.sql`: `71f1616da1d8dc8ad55405557ce47bfe49ff19d09faad6300332a60f6062a001`
- SHA-256 Funktionsrumpf `mfa_wiederherstellung_ersetzen`: `a5ce7d2c47c1ffd6013bd29cee99f80d2b39a59034a46523a85b50f36ca7279c`

Nachweis: `scripts/mfa-p01-katalog-kanal/evidence/paket-identitaet.json`.

## N02 – Katalogdelta K0–K4

Isolierte Wegwerf-Cluster über den unveränderten Helfer `scripts/db/official-truth-integrated-pilot-1/local-cluster.ts`. Fixture wie im nativen #1388-Test: Rollen `anon`, `authenticated`, `service_role`, Schema `auth`, synthetische Konten.

| Stand | PostgreSQL 16.16 | PostgreSQL 17.12 |
| --- | --- | --- |
| K0 | `7293efcc1ef73726f2e1ee9e72ea2de77f5075dc8999844c7e892bbe097f7db9` | `7c8c8898de52157af7251845c9d3829e0706e9899586a4b8e639ca32e735e612` |
| K1 | `2cf3bee117f35c21984e89034343f0b129ad3009507d36cabc80b346758495e0` | `609d116ac2e59f35f3551dd3c3fc7aaf42c0c87dfd3bbe7c063756922738eda8` |
| K3 | gleich K1 | gleich K1 |
| K4 | `0e1dddad84fc9688268bdd0ba6cc767cbbd0ae4aac444e0b0c6dce3320db55dc` | `90f81b3d689bb83da4e0ebd157637a4ccd67ef573feae05cba2037ed18a8edb4` |

K1 enthält das erwartete Paket: Schema `mfa_wiederherstellung_private`, Tabellen `saetze`, `codes`, `freigabe`, Index `freigabe_hoechstens_eine_gilt`, zehn Paketfunktionen, RLS ohne Policy, keine Rechte für `anon`/`authenticated`/`service_role` auf den privaten Tabellen. `mfa_aal2_durchsetzung()` bleibt `nie`. `freigabe.sql` wurde nicht ausgeführt.

Neue Abhängigkeit zu `auth.users`: Fremdschlüssel `saetze_user_id_fkey` plus die systemseitigen RI-Trigger `RI_ConstraintTrigger_*` auf `auth.users` und `mfa_wiederherstellung_private.saetze`.

Wiederholte Installation ändert den Katalog nicht (K3 = K1).

### Rückbau-Rest

`rollback.sql` entfernt Schema, Tabellen, Funktionen, Indizes, Constraints und die RI-Trigger. Der normalisierte Katalog ist danach **nicht** identisch mit K0.

Einzige Abweichung auf 16.16 und 17.12:

- `auth.users.relhastriggers`: K0 `false`, K4 `true`
- `pg_trigger` auf `auth.users` nach dem Rückbau: leer

Eine abgebrochene Installation ohne COMMIT lässt `relhastriggers` auf `false`. Der Rest entsteht erst nach einem bestätigten Installations-COMMIT und bleibt nach `rollback.sql` stehen.

## BG1 V8 und vorbereitetes V11

Referenz ist der unveränderte Production-Körper von `official_v3_guard_private.catalog_status_v1()` aus `scripts/db/official-truth-at-source-v3/production-bg1-v6.suffix.sql`. SHA-256 des `prosrc`: `aaf93dcd12350720cac4ce76e557043908760034d353851e9de6c6094bea3086`.

Die isolierte Fixture ist nicht der Production-Katalog. Production wurde nicht gelesen. V8 bleibt die dokumentierte Production-Baseline. V11 (`official_v3_guard_private.bg1_prod_provider_change_inc109_v11`) ist vorbereitet und **nicht** auf Production installiert. V11 lässt `catalog_status_v1()` unverändert und würde denselben Live-Katalog sehen.

Auf der Fixture ändert die MFA-Installation 13 BG1-Schlüssel: neue Abhängigkeiten und die zwei RI-Trigger auf `auth.users`, dazu `relation` von `auth.users`. Nach dem Rückbau bleibt `relation` von `auth.users` wegen `relhastriggers=true` abweichend. Das würde V8 und ein später installiertes V11 sperren. Es wurde keine Baseline geändert und keine Katalogtransition erzeugt.

## N03 – Kanalqualifikation

Auf beiden Versionen:

1. Ordnungsgemässe Installation der unveränderten Originaldatei als eine Transaktion: PASS
2. Abgebrochene Transaktion ohne COMMIT: Katalog wieder K0, PASS
3. Unbestätigter Ausgang nach SIGKILL: keine Erfolgsmeldung, fehlende COMMIT-Bestätigung nicht als Rollback gewertet, unabhängiger Readback K0, PASS
4. `statement_timeout=1ms`: Timeout, Readback K0, PASS
5. Abweichender Katalog (`GRANT SELECT` auf `codes`): `nachpruefung.sql` meldet Abweichung, STOP, kein Auto-Retry, PASS
6. Rückbau: benannte Objekte weg, **K4 ≠ K0** wegen `auth.users.relhastriggers`

## N04 – Regression und Schutz

`lib/auth/wiederherstellung-native.test.ts` unverändert: 30/30 PASS auf PostgreSQL 16.16 und 17.12.

Geschützte Dateien bytegleich zu `main`: MFA-Paket, nativer Test, `local-cluster.ts`, BG1-Pakete, CI, `package.json`, `docs/ACTIVE_WORK_STATUS.md`.

## Empfehlung

Vor einer späteren Installationsfreigabe muss der Rückbau `auth.users.relhastriggers` wieder auf den Ausgangswert bringen, sonst bleibt BG1 nach `rollback.sql` gesperrt. Das ist eine eigene SQL-Änderung am Paket und liegt ausserhalb dieses Diagnoseauftrags.

Nächster Schritt: STOP zur unabhängigen Exact-Head-TL-Abnahme.
