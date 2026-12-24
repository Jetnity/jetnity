# BG1 – Provider-Änderungsvertrag für Incident 109 (24.12.2026)

**DRAFT / RESEARCH_ONLY / SQL `CANDIDATE / UNAPPLIED`.** Auftrag: «VERBINDLICHER TL-UMSETZUNGSAUFTRAG – BG1 PROVIDER-INTEGRITÄT / INCIDENT 109». TL-Restauftrag vom selben Tag nach Prüfung des Heads `2071492f9`: Grundarchitektur akzeptiert, Punkte F1 bis F4 hier umgesetzt. Unabhängige Abnahme: «Jetnity Hauptplan 112». Draft [#1377](https://github.com/Jetnity/jetnity/pull/1377), Branch `cursor/bg1-provider-integritaet-05bd`, `main` `7a74b4da429738c6e72f5bd156e714ecbd7d5ae3` per Merge enthalten.

Keine Production-Abfrage, keine Installation, kein Resume, kein Deploy, CHF 0. Incident 109 bleibt HOLD. `extensions.grant_pg_net_access()` bleibt unverändert.

**TL-Entscheide:** Freigaben gelten höchstens 24 Stunden. Der Vertrag heisst `BG1 Provider Change Contract V1` (`BG1-PROVIDER-INC109`). Der Production-Nachfolger ist **BG1 V11**, Tabelle `official_v3_guard_private.bg1_prod_provider_change_inc109_v11`.

**Stand nach K3-A (24.12.2026):** #1377 ist gemergt. Der Vertrag enthält jetzt alle vierzehn Werte. Grundlage ist der [TL-Evidenzentscheid](https://github.com/Jetnity/jetnity/issues/1319#issuecomment-8036410897). Vertragsdigest `f315fce8a58ae6f0da68d67b1d880b244095313d1f19b0558188fa564895d40e`. Das ist keine Installationsfreigabe, siehe [Operativ offen](#operativ-offen).

Paket: `scripts/db/official-truth-bg1-provider-contract-1/`, gebaut von `assemble.mjs`, Hashes in `PACKAGE-MANIFEST.json`.

## Ausgangslage

Supabase hat `extensions.grant_pg_net_access()` laut übermittelter Supportantwort (SU-597069, 24.12.2026, 09:24 CET) per `CREATE OR REPLACE FUNCTION` gehärtet. Eigentümer und Rechte seien unverändert, `search_path = pg_catalog, pg_temp` soll bleiben. Die Originalantwort liegt nicht im Repository. Sie bestätigt, dass die Änderung zur Plattformmigration passt. Einen Beleg für die Ausführung auf diesem Projekt enthält sie nicht.

BG1 vergleicht den Live-Katalog vollständig mit der letzten Baseline V8 und sperrt seither: 8'472 erwartete, 8'472 tatsächliche Schlüssel, 1 Abweichung.

**Aus dem Code abgeleitet, nicht auf Production geprüft:** Die Funktion hat keinen eigenen Schlüssel. Sie ist ein Element der Liste `native.stored_transport_consumers` im Schlüssel `transport:production_http_id_allocator_v4`. Das passt zu gleicher Schlüsselzahl und genau einer Abweichung.

## BG1-P1: Klassifizierung

`object-classification.v1.json` kennt `JETNITY_MANAGED`, `PROVIDER_MANAGED` und `UNCLASSIFIED`.

- Die Klasse ist nur eine Beschriftung für den Lesebericht. Guard und Installer werten sie nicht aus; sie steht dort nur im Vertragstext. Der Paketbau nimmt zusätzlich nur ein als `PROVIDER_MANAGED` eingetragenes Objekt an.
- `PROVIDER_MANAGED` gilt nur für sechs exakt genannte Objekte, nie für ein Schema, eine Extension oder einen Eigentümer.
- Alles Übrige ist `UNCLASSIFIED`, auch ein neues Objekt in einem Jetnity-Schema.
- `catalog_status_v1()` bleibt unverändert. Kein Objekt fällt aus der Prüfung.

## BG1-P2: Änderungsvertrag

`provider-change-contract.v1.json` (`BG1 Provider Change Contract V1`) verbindet Objekt, Vorgänger, Nachfolger, Evidenz und Freigaben über einen Digest.

| Geprüft wird | Wie |
| --- | --- |
| Identität | genau `extensions.grant_pg_net_access()`, gleiche interne Kennung |
| Vorgänger | V8-Katalog, V8-Element und alte Definition je per SHA-256 |
| Nachfolger | neues Element und neue Definition je per SHA-256, `search_path=pg_catalog, pg_temp` |
| Unverändert | Eigentümer, Rechte, SECURITY DEFINER, Sprache und jedes weitere Feld |
| Alles andere | muss Byte für Byte V8 entsprechen |

Die Prüfung nimmt den V8-Wert, ersetzt genau dieses eine Element und verlangt Gleichheit mit dem Live-Wert. Es gibt keine Toleranzliste und keine Wildcard. Der Nachfolger prüft das bei jedem BG1-Lauf erneut. Ein weiteres Provider-Update sperrt wieder und braucht einen neuen Vertrag. Auch die Rückkehr zur alten Funktion sperrt.

**Der Vertrag ist vollständig.** Elf Werte stammen aus dem Production-Readback K3-A (einmal ausgeführt, verbraucht), drei aus der TL-Prüfung. Wäre einer davon offen, bräche der Installer weiterhin mit `BG1_PROVIDER_CONTRACT_INCOMPLETE` ab, auch mit Freigaben.

Der K3-A-Payload hat den SHA-256 `28287ef449bcf54496e6404413b3b64ad917577987c84c2b0fc4ba3679c29360` und den Status `VALUES_PARTIAL`. Dieser Status bleibt. Der einzige fehlgeschlagene Check `provider.canonical_rendering` ist vom TL nur für genau diesen Payload akzeptiert (`ACCEPTED_FOR_EXACT_PAYLOAD_ONLY`). Eine allgemeine Ausnahme gibt es nicht.

Freigaben sind zwei Angaben, `TECHNICAL_LEAD / CONTRACT_REVIEW` und `PRODUCT_OWNER / PRODUCTION_INSTALL`. Beide nennen Vertragsdigest, Paket-Head, Verweis und Zeitpunkt und gelten höchstens 24 Stunden. Die Supportantwort steht als Evidenz mit leerem `authorizes`.

### Provider-Evidenz (F2)

- **Original der Supportantwort:** Vom TL geprüft. Der Vertrag nennt den SHA-256 des Archivs `su-597069-originals.zip` (1'813'632 Bytes) und den Prüfverweis. Das Original selbst kommt nicht ins Repository, weil es Personennamen enthält.
- **Neue Definition:** Vom TL geprüft, Verweis im Vertrag. Ohne diesen Verweis bricht der Paketbau bei einem neuen Digest weiterhin ab.
- **Alte Definition:** V8 kennt nur ihren Digest, `definitionTextAvailable` bleibt `false`. Setzt man im neuen Text nur die Zeile `search_path` auf `''` zurück, ergibt sich genau dieser Digest. Der Funktionskörper ist damit unverändert.
- Die Verweise belegen, wo geprüft wurde. Sie beweisen keine Prüfung und ersetzen keine Freigabe.

### Paketidentität (F1)

| Prüfung | Wo | Was sie zeigt |
| --- | --- | --- |
| Freigabe-Angaben vollständig, gleicher Vertragsdigest, gleicher angegebener Head, höchstens 24 Stunden alt | im SQL | Die Angaben passen zusammen |
| Tatsächlicher Exact-Head und SHA-256 der auszuführenden Datei | ausserhalb, unmittelbar vor der Ausführung | Es läuft wirklich das geprüfte Paket |

Das SQL authentifiziert keine Person. Es kennt weder den Commit noch den Hash seiner eigenen Datei, und `packageHead` ist dort nur eine Angabe. Die äussere Prüfung ist deshalb Pflicht: [Release-Preflight](../scripts/db/official-truth-bg1-provider-contract-1/README.md#release-preflight-pflicht). Es gibt keine Signaturen und keine neue Infrastruktur.

## BG1-P3: Wiederherstellungspfad

Jeder Schritt braucht eine eigene Freigabe. Nichts davon ist ausgeführt.

| Nr. | Schritt | Voraussetzung |
| --- | --- | --- |
| 1 | `production-read-only-preflight.sql` lesen. **Offen:** K3-A las nur die elf Werte und die Funktion, nicht den Katalogvergleich | Release-Preflight bestanden, Freigabe für eine Production-Abfrage |
| 2 | Original der Supportantwort und neue Definition prüfen, Werte als Folge-PR in den Vertrag eintragen, Paket neu bauen. **Vorbereitet**, die genau 1 Abweichung ist aber noch nicht bestätigt | genau 1 Abweichung, Klasse `PROVIDER_MANAGED`, nur `definition` und `proconfig` geändert, `live_definition` fachlich geprüft |
| 3 | Rollback-Probe auf Production | TL-PASS auf Exact-Head, Release-Preflight bestanden, separates PO-Go |
| 4 | `COMMIT-CANDIDATE` installieren und zurücklesen | saubere Probe, Release-Preflight erneut bestanden, frische Freigaben |
| 5 | Natürlichen vollständigen BG1-Lauf abwarten und zurücklesen | Installation bestätigt |
| 6 | Resume durch den Owner | Owner-Sitzung mit AAL2, `official_v3_guard_review_v1`, dann `official_v3_guard_resume_v1` |

- Der Installer schreibt nur eine neue Zeile in eine neue Tabelle. Status, Läufe, Incidents, Owner-Vorgänge und V8 werden davor und danach verglichen. Ältere Baselines bindet die bestehende Digest-Kette.
- Er läuft nur, wenn der im Vertrag genannte Incident noch offen ist. Ein neuer Incident verlangt eine neue Lesung.
- Nach der Installation bleibt BG1 geschlossen. Alte Vollnachweise zählen nicht.
- Resume bleibt allein bei der bestehenden Owner-Funktion. Das Paket ruft sie nicht auf.
- Eine Rücknahme gibt es nicht. V7 bleibt der reservierte Notfall-Stopp. Ohne Nachfolgerzeile bleibt BG1 geschlossen.

## BG1-P4: Nachfolger

| Paket | Stand im Repository | Während Incident 109 | Nach diesem Schritt |
| --- | --- | --- | --- |
| V8 | Production-Baseline | gesperrt | unveränderter Vorgänger |
| Unsplash V9 | vorbereitet, verlangt V8 als Live-Stand | nicht installierbar | muss auf den neuen Vorgänger umgestellt werden |
| Österreich V10 | vorbereitet, verlangt aktuelles BG1 und V8 | nicht installierbar | muss auf den neuen Vorgänger umgestellt werden |

**Reihenfolge:** zuerst dieser Schritt, dann neuer Vollnachweis und Resume, dann V9 oder V10 einzeln.

- V9 und V10 brauchen je neue Funktions-Pins, die neue Vorgängerzeile und den neuen Katalogvergleich. V10 braucht zusätzlich den Eintrag in seiner Liste bekannter Baselines. Bei V9 gehen auch die Delta-Prüfung und die Guard-Dateien von V8 aus.
- V9 und V10 schliessen sich heute gegenseitig aus. Das zweite Paket muss auf das erste aufsetzen.
- Dieses Paket stoppt, wenn V7, V9, V10 oder ein unbekannter Nachfolger existiert. V10 stoppt umgekehrt bei diesem Nachfolger. Parallele Baselines entstehen so nicht.
- V11 ist ein Name, keine Reihenfolge. V11 folgt direkt auf V8 und kommt vor V9 und V10. Beide bleiben `UNAPPLIED` und werden später auf die tatsächlich installierte Kette angepasst.
- An Unsplash- und Österreich-Funktionen wurde nichts geändert.

Ein exakt begrenztes Vorgehen bei Plattformänderungen gab es bereits im November 2026 (`production-exact-drift-readonly.sql`, [Nachweis](OFFICIAL_TRUTH_BG1_AUTONOMOUS_TRANSIENT_RECOVERY_2026-11-20.md)).

## Read-only-Preflight auf Production (F4)

Statisch geprüft und in der PostgreSQL-17-CI synthetisch ausgeführt. **Auf Production nicht ausgeführt.**

**Voraussetzungen:** unveränderte Datei, als `postgres`, PostgreSQL 17, eine einzige Sitzung ohne bereits offene Transaktion. Das Werkzeug muss das Ergebnis der vorletzten Anweisung anzeigen, denn die letzte ist `ROLLBACK`. Zeigt es nichts oder kommt ein Fehler, gilt STOP. Die Datei wird dafür nicht umgeschrieben.

**Ablauf:** `REPEATABLE READ READ ONLY`, Laufzeit höchstens 20 s je Anweisung, Sperrfrist 3 s, am Ende `ROLLBACK`. Ein Gate prüft vor dem ersten Aufruf von Projektcode Transaktion, Rolle, Version sowie Körper, `search_path` und `STABLE` der Katalogfunktion.

| Aufruf | Eignung zum reinen Lesen |
| --- | --- |
| `official_v3_guard_private.catalog_status_v1()` | einzige Projektfunktion. `LANGUAGE sql`, `STABLE`, SHA-256 gepinnt, ruft nur eingebaute Funktionen auf und enthält nur ein `SELECT` |
| 25 eingebaute Funktionen (Liste im Manifest) | alle `STABLE` oder `IMMUTABLE`, in der CI gegen `pg_proc` geprüft. Keine sperrt, sendet, wartet oder ändert Einstellungen |

Die frühere Abfrage des Alarmstatus ist entfernt. Sie rief `VOLATILE`-Funktionen auf, eine davon ohne Pin, und war für den Vertrag unnötig. Der offene Incident zeigt sich an den Zählern.

**Gelesen werden** Systemkataloge, `cron.job`, die V8-Baseline und drei Zähler aus `state_v1`. Keine Zeilen aus `auth.users`, `auth.sessions`, `profiles`, Reisen oder Owner-Vorgängen. Von `cron.job` und den Rollen fliesst nur der Vergleich ein. **Ausgegeben werden** Digests, Zähler, Objektnamen, die Metadaten der einen Funktion und ihre aktuelle Definition.

SHA-256 und Bytezahlen stehen je Datei im Manifest: `sha256`/`bytes` für die Datei, `sqlSha256`/`sqlBytes` für denselben Text ohne den letzten Zeilenumbruch, falls ein SQL-Werkzeug ihn abschneidet.

## Sicherheitsanalyse

| Risiko | Schutz | Rest |
| --- | --- | --- |
| Fremde Änderung wird mit anerkannt | Gleichheit des ganzen Katalogs ausser einem Element | keiner bekannt |
| Aktueller Stand wird ungeprüft zum Sollzustand | Werte stehen im Vertrag, der Digest im Guard | Prüfung in Schritt 2 muss die Definition wirklich lesen |
| Gefälschte Freigabe | Angaben müssen zu Vertrag und Frist passen | **Wer die `postgres`-Sitzung hat, kann sie selbst setzen.** Sie belegen keine Person. Die Autorität bleibt PO-Go und Owner mit AAL2. |
| Anderes Paket als das geprüfte | Release-Preflight mit Exact-Head und SHA-256 | Das SQL erkennt ein ausgelassenes Release-Preflight nicht |
| Installation öffnet BG1 | neue Mindestgeneration und Beweiszeit, eigener Stopp im Installer | keiner bekannt |
| Provider ändert erneut | sperrt wieder | neuer Vertrag und erneuter Ausfall bis dahin |
| Lange Sperre | 25 s Laufzeit, 3 s Sperrfrist, eine Transaktion | Dauer auf Production unbekannt |

Unverändert: RLS, Auth, MA1, Official-Truth-Regeln, Cron, Prüftakt. Die neue Tabelle hat erzwungene RLS, keine Rechte für `anon`, `authenticated` und `service_role` und ist unveränderlich.

## Nachweise

Alle nativen Nachweise laufen synthetisch in der bestehenden PostgreSQL-17-CI (`at-stage3-native.test.ts`, Gruppe `hosted-pg17-main`). Offline prüft `bg1-provider-contract-package.test.ts`.

| Regression aus dem Auftrag | Nachweis |
| --- | --- |
| Unveränderter Katalog gültig | V8 besteht, Alarm `current` |
| Unbekannte Jetnity- und Provider-Abweichung gesperrt | je `P7905` |
| Klassifizierung öffnet nichts | Beschriftung vorhanden, BG1 bleibt gesperrt; Guard und Installer werten sie nicht aus |
| Nur die exakt geprüfte Änderung | Installation nur mit vollständigem Vertrag und Freigaben |
| Zusätzliche Abweichungen gesperrt | 13 Fälle, dazu fremde Objekte im Installer |
| Historie unverändert | Vergleich vor und nach Probe und Commit |
| Alte Vollnachweise zählen nicht | auch mit gefälschtem Resume und höherer Generation |
| Fehlende oder ungültige Freigaben | 16 Fälle |
| Fachliche Prüfung fehlt | Installer stoppt trotz vollständiger Production-Werte |
| Eingecheckter Vertrag | ohne Freigaben gesperrt; mit synthetischen Freigaben auf jedem anderen Katalog gesperrt |
| Preflight schreibt nichts | keine Transaktions-ID vergeben, Historie gleich; falsche Rolle, Transaktion oder Katalogfunktion stoppt |
| Kein automatischer Resume | nach Installation und nach neuem Vollnachweis geschlossen |
| Resume-Autorität | anon, service_role, ohne Anspruch, AAL1, Nicht-Owner und falsche Auswahl abgelehnt |
| Schutzverträge | RLS, Auth, MA1 und Official Truth: bestehende Pflicht-CI |

**Synthetisch:** Katalog, Provider-Funktion, Incident, Freigaben und der volle Prüflauf. Die Original-Funktionskörper von Latch, Owner-Prüfung und Resume sowie der V6/V8-Guard sind echt; acht historische Digests und der Pin der Assert-Funktion sind an den Testkatalog angepasst.

### Operativ offen

Nichts davon ist geprüft oder als bestanden markiert. Jeder Punkt braucht eine eigene Freigabe.

- vollständiger Katalogvergleich, damit auch 8'472/8'472 Schlüssel und genau 1 Abweichung (bisher nur aus der Störungsmeldung)
- weitere Abweichungen (`UNKNOWN`)
- ob die Funktion im Live-Katalog an der abgeleiteten Stelle steht
- Identität der acht Vorgängerfunktionen
- V7 abwesend, keine unbekannten Nachfolger
- Incident noch gehalten. K3-A las nur die Generation 109, nicht `resumed_generation`
- sicherer Ausführungsrahmen. K3-A lief laut Payload mit `readOnly: off`, `read committed` und ohne Sperrfrist
- Laufzeit des Installers und ein natürlicher vollständiger Lauf von `audit_v1` nach der Installation

## Offener Entscheid

- Freigabe des vollständigen reinen Lesens auf Production (Schritt 1).
