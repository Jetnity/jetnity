# MFA-P0.1-NATIVE – Katalogdelta und Kanalqualifikation

Stand: 26. Dezember 2026  
Auftrag: «Jetnity Arbeitsplan Update 14», MFA-P0.1-NATIVE, Folgeauftrag **MFA-P0.1-NATIVE-R1** und **MFA-P0.1-NATIVE-R2**  
Branch: `diagnose/mfa-p01-katalog-kanal-20261226`  
Basis: `main` `c9016ecb13e7fce73e254a50da6b67cff2f63bb1`  
Vorgänger-Heads: `28b9eabcba0487feda6d38cd174b9c0ea970c86c` (`evidence/archiv-28b9eabc/`), R1 `1dd37953f409c034e49d252d6aac9a170466078c` (`evidence/archiv-1dd37953/`)  
Status: **STOP zur unabhängigen Exact-Head-TL-Abnahme.** Kein Ready, kein Merge, kein Deploy, keine Installation, keine MFA-Aktivierung. CHF 0.

Das SQL-Paket bleibt **UNAPPLIED**. `rollback.sql` und alle anderen Dateien unter `scripts/db/mfa-wiederherstellung-1/` sind unverändert. Es gab keine Production- und keine gehostete Datenbankabfrage. `docs/ACTIVE_WORK_STATUS.md` bleibt unverändert.

## Ergebnis R1

| Auftrag | Ergebnis |
| --- | --- |
| N01 Paketidentität | PASS. `install.sql` `71f1616d…a001`, Funktionsrumpf `a5ce7d2c…279c` |
| R1.1 Konstellation A | PG 16 und 17: K3 = K1. Funktioneller Rückbau entfernt die RI-Trigger. **K4 ≠ K0** wegen `auth.users.relhastriggers` |
| R1.1 Konstellation B | PG 16 und 17: bestehender Trigger und Funktion bleiben erhalten. **K4 = K0** |
| R1.2 Kanal | Vollkatalogvergleich. Unbestätigter Ausgang bleibt `UNBESTAETIGT` bis zum Readback |
| R2 Kontrollfluss | STOP sperrt den Vorgang und beendet ihn. Rückbau läuft in einem eigenen Cluster. Protokoll bis Vorgangsende ohne weiteren `install.sql`-Aufruf |
| R1.3 BG1 | Konstellation A: **14** betroffene Fixture-Schlüssel (13 neu, 1 geändert, 0 entfernt). Konstellation B: 13 neu, 0 geändert. V11 bleibt `CANDIDATE / UNAPPLIED` |
| N04 Regression #1388 | 30/30 PASS auf 16.16 und 17.12 |

## N01 – Paketidentität

- SHA-256 `scripts/db/mfa-wiederherstellung-1/install.sql`: `71f1616da1d8dc8ad55405557ce47bfe49ff19d09faad6300332a60f6062a001`
- SHA-256 Funktionsrumpf `mfa_wiederherstellung_ersetzen`: `a5ce7d2c47c1ffd6013bd29cee99f80d2b39a59034a46523a85b50f36ca7279c`

## R1.1 – Zwei Ausgangskonstellationen

Isolierte Wegwerf-Cluster, PostgreSQL 16.16 und 17.12.

**Konstellation A:** `auth.users` ohne Trigger, `relhastriggers=false`.

**Konstellation B:** zusätzlich `public.mfa_p01_auth_users_bestand()` und Trigger `mfa_p01_auth_users_bestand` auf `auth.users`, `relhastriggers=true`.

| Lauf | K3 = K1 | K4 = K0 | Ausgang `relhastriggers` | nach Rückbau | vorbestehende Objekte |
| --- | --- | --- | --- | --- | --- |
| PG16 A | ja | nein | false | true | keine vorbestehenden Trigger |
| PG16 B | ja | ja | true | true | Trigger und Funktion unverändert |
| PG17 A | ja | nein | false | true | keine vorbestehenden Trigger |
| PG17 B | ja | ja | true | true | Trigger und Funktion unverändert |

In A ist die einzige K4-Abweichung `auth.users.has_triggers`: `false` → `true`. `pg_trigger` auf `auth.users` ist danach leer. In B bleibt der vorbestehende Trigger erhalten, deshalb bleibt das Flag wahr und der Katalog kehrt zu K0 zurück.

Eine abgebrochene Installation ohne COMMIT setzt das Flag in A nicht.

## R1.2 – Kanal und Kontrollfluss

`klassifiziereKanal()` vergleicht den vollständigen normalisierten Katalog mit K0 bzw. K1, nicht Schema- oder Objektzahlen.

Unbestätigter Ausgang nach SIGKILL: vor dem Readback `UNBESTAETIGT`, keine Erfolgsmeldung, keine Rollback-Deutung. Erst der unabhängige Vollkatalog-Readback klassifiziert.

## R2 – Verbindlicher STOP und getrennte Prüfvorgänge

Jeder Kanalvorgang startet einen eigenen Wegwerf-Cluster:

1. abgebrochene Transaktion
2. ordnungsgemässe Installation
3. unbestätigter Ausgang nach SIGKILL
4. Timeout
5. abweichender Katalog
6. ordnungsgemässer Rückbau

Vorgang 5 setzt nach dem Vollkatalog-Readback `ABWEICHEND` die Entscheidung `STOP`. `setzeStop()` sperrt danach jeden weiteren `install.sql`-Aufruf. Eine anschliessende Probe wird vor dem Start von `psql` abgelehnt und als `sperre_probe` protokolliert, nicht als Installationsaufruf. Danach folgt `vorgang_ende`. In allen vier Läufen (PG16/PG17, A/B) stehen zwischen `STOP` und `vorgang_ende` nur `sperre_probe` und `vorgang_ende`. `install_aufrufe_nach_stop` ist 0. Nach dem Vorgangsende gibt es in demselben Vorgang keinen weiteren Protokolleintrag.

Der ordnungsgemässe Rückbau ist Vorgang 6 in einem neuen Cluster, nicht die Fortsetzung des gesperrten Vorgangs. Konstellation A bleibt `K4 ≠ K0`, Konstellation B bleibt `K4 = K0`.

`zusammenfassung.json` prüft zusätzlich `K3 = K1`, die Katalogidentitäten beider Konstellationen und die BG1-Ergebnisse auf PG 16 und PG 17: A 13 neu / 1 geändert / 0 entfernt = 14, B 13 neu und Rückbau identisch.

Nachweis: `kanal-qualifikation.json`, `aufruf-protokoll.json`, `zusammenfassung.json`.

## R1.3 – BG1-Vertragsparität

Referenz: unverändertes `catalog_status_v1()`, Pin `aaf93dcd12350720cac4ce76e557043908760034d353851e9de6c6094bea3086`. V11 bleibt `CANDIDATE / UNAPPLIED`. Production wurde nicht gelesen. Fixture-Zahlen gelten nicht für den Production-Katalog.

Konstellation A, Installation:

- 13 neue Schlüssel
- 1 geänderter bestehender Schlüssel (`relation` von `auth.users`)
- 0 entfernte Schlüssel
- **14 betroffene Schlüssel insgesamt**

Nach dem Rückbau in A bleibt genau dieser eine `relation`-Schlüssel wegen `relhastriggers=true` abweichend.

Konstellation B: 13 neue Schlüssel, 0 geänderte, 0 entfernte. Nach dem Rückbau ist der Fixture-BG1-Katalog wieder gleich dem Ausgang, weil `relhastriggers` schon vorher wahr war.

Drei Ebenen bleiben getrennt:

1. Funktioneller Rückbau: neu angelegte RI-Trigger und MFA-Objekte sind weg.
2. Vollständige Katalogidentität: in A nein, in B ja.
3. BG1-Integrität: in A bleibt die Fixture-BG1 abweichend, in B ist sie wiederhergestellt.

## N04 – Regression und Schutz

`lib/auth/wiederherstellung-native.test.ts` unverändert: 30/30 PASS auf PostgreSQL 16.16 und 17.12.

Geschützte Dateien bytegleich zu `main`.

## Empfehlung

Der Rest `auth.users.relhastriggers` tritt in der Fixture nur auf, wenn `auth.users` vorher keine Trigger hatte. Ob Production `auth.users` bereits Trigger trägt, ist hier nicht geprüft. Eine Paketänderung bleibt ein eigener Entscheid und ist in diesem Auftrag ausgeschlossen.

R1.1, R1.3 und die Regression bleiben erhalten. `katalog-normalisiert.sql` ist unverändert.

Nächster Schritt: STOP zur unabhängigen Exact-Head-TL-Abnahme von R2.
