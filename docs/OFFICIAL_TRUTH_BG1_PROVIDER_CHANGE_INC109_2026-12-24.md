# BG1 – Provider-Änderungsvertrag für Incident 109 (24.12.2026)

**DRAFT / RESEARCH_ONLY / SQL `CANDIDATE / UNAPPLIED`.** Auftrag: «VERBINDLICHER TL-UMSETZUNGSAUFTRAG – BG1 PROVIDER-INTEGRITÄT / INCIDENT 109». TL-Restauftrag vom selben Tag nach Prüfung des Heads `2071492f9`: Grundarchitektur akzeptiert, Punkte F1 bis F4 hier umgesetzt. Unabhängige Abnahme: «Jetnity Hauptplan 112». Draft [#1377](https://github.com/Jetnity/jetnity/pull/1377), Branch `cursor/bg1-provider-integritaet-05bd`, `main` `7a74b4da429738c6e72f5bd156e714ecbd7d5ae3` per Merge enthalten.

Keine Production-Abfrage, keine Installation, kein Resume, kein Deploy, CHF 0. Incident 109 bleibt HOLD. `extensions.grant_pg_net_access()` bleibt unverändert.

**TL-Entscheide:** Freigaben gelten höchstens 24 Stunden. Der Vertrag heisst `BG1 Provider Change Contract V1` (`BG1-PROVIDER-INC109`). Der Production-Nachfolger ist **BG1 V11**, Tabelle `official_v3_guard_private.bg1_prod_provider_change_inc109_v11`.

Paket: `scripts/db/official-truth-bg1-provider-contract-1/`, gebaut von `assemble.mjs`, Hashes in `PACKAGE-MANIFEST.json`.

## Ausgangslage

Supabase hat `extensions.grant_pg_net_access()` laut übermittelter Supportantwort (SU-597069, 24.12.2026, 09:24 CET) per `CREATE OR REPLACE FUNCTION` gehärtet. Eigentümer und Rechte seien unverändert, `search_path = pg_catalog, pg_temp` soll bleiben. Die Originalantwort liegt nicht im Repository.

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

**Der Vertrag ist absichtlich unvollständig.** Vierzehn Werte sind offen: elf aus einem Production-Readback und drei aus fachlicher Prüfung. Solange einer offen ist, bricht der Installer mit `BG1_PROVIDER_CONTRACT_INCOMPLETE` ab, auch mit Freigaben.

Freigaben sind zwei Angaben, `TECHNICAL_LEAD / CONTRACT_REVIEW` und `PRODUCT_OWNER / PRODUCTION_INSTALL`. Beide nennen Vertragsdigest, Paket-Head, Verweis und Zeitpunkt und gelten höchstens 24 Stunden. Die Supportantwort steht als Evidenz mit leerem `authorizes`.

### Provider-Evidenz (F2)

- **Original der Supportantwort:** Bisher liegt nur die übermittelte Zusammenfassung vor. Das Original muss vor einer Installation geprüft werden. Der Vertrag verlangt dafür SHA-256 und Prüfverweis (`REQUIRES_ORIGINAL_REVIEW`). Das Original selbst kommt nicht ins Repository, weil es Personennamen enthält.
- **Neue Definition:** Der Preflight liefert den vollständigen Text. Ein Digest lässt sich erst eintragen, wenn der Verweis auf die fachliche Prüfung steht (`REQUIRES_DEFINITION_REVIEW`). Sonst bricht der Paketbau ab.
- **Alte Definition:** V8 kennt nur ihren Digest. Der alte Text wird nicht rekonstruiert. Ob sich nur `search_path` oder auch der Funktionskörper geändert hat, ist offen, denn der Digest umfasst beides.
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
| 1 | `production-read-only-preflight.sql` lesen | Release-Preflight bestanden, Freigabe für eine Production-Abfrage |
| 2 | Original der Supportantwort und neue Definition prüfen, Werte als Folge-PR in den Vertrag eintragen, Paket neu bauen | genau 1 Abweichung, Klasse `PROVIDER_MANAGED`, nur `definition` und `proconfig` geändert, `live_definition` fachlich geprüft |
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
| Preflight schreibt nichts | keine Transaktions-ID vergeben, Historie gleich; falsche Rolle, Transaktion oder Katalogfunktion stoppt |
| Kein automatischer Resume | nach Installation und nach neuem Vollnachweis geschlossen |
| Resume-Autorität | anon, service_role, ohne Anspruch, AAL1, Nicht-Owner und falsche Auswahl abgelehnt |
| Schutzverträge | RLS, Auth, MA1 und Official Truth: bestehende Pflicht-CI |

**Synthetisch:** Katalog, Provider-Funktion, Incident, Freigaben und der volle Prüflauf. Die Original-Funktionskörper von Latch, Owner-Prüfung und Resume sowie der V6/V8-Guard sind echt; acht historische Digests und der Pin der Assert-Funktion sind an den Testkatalog angepasst.

**Braucht einen späteren, separat freigegebenen Production-Readback:**

- ob die eine Abweichung wirklich an der abgeleiteten Stelle liegt
- alte und neue Definition, alter `search_path`, Eigentümer, Rechte, SECURITY DEFINER und Sprache
- V8-Katalogdigest, Guard-Funktionskörper und Incident-Generation
- Laufzeit des Installers
- ein natürlicher vollständiger Lauf von `audit_v1` nach der Installation

V8 speichert von der alten Funktion nur den Digest. Ihr Quelltext lässt sich daraus nicht zurückgewinnen.

`ROADMAP.md` nennt am 21.11.2026 Incident/Resume 108/108. «Incident 109» ist deshalb vermutlich die Guard-Generation 109. Der Vertrag nimmt das nicht an.

## Offener Entscheid

- Freigabe des reinen Lesens auf Production (Schritt 1).
