# PLACES-P1 – Isolierte Diagnose der `places`-Statement-Timeouts

Stand Erstlauf: 26. Dezember 2026  
Stand R1: 28. Dezember 2026  
Stand R2: 28. Dezember 2026  
Stand R3: 28. Dezember 2026  
Stand R3-F1: 28. Dezember 2026  
Auftrag Erstlauf: «Jetnity Arbeitsplan Update 14», PLACES-P1  
Auftrag R1: «Jetnity Arbeitsplan Update 15», PLACES-P1-R1  
Auftrag R2: «Jetnity Arbeitsplan Update 15», PLACES-P1-R2  
Auftrag R3: «Jetnity Arbeitsplan Update 15», PLACES-P1-R3  
Auftrag R3-F1: «Jetnity Arbeitsplan Update 15», PLACES-P1-R3-F1  
Basis Erstlauf: `main` `c9016ecb13e7fce73e254a50da6b67cff2f63bb1`  
Historischer Diagnose-Head: `a9ac2177263dc8b920449de904af12809153f952`  
R1-Head: `f075a36cb6efca8be6b276daf3c69b1c59f0f23f`  
R2-Head: `0e79b3ea66504173b43c25374563fe56c4314ce2`  
R3-Head: `2698aa5696acac401e290a1d9b491e725d9df04d`  
Art: rein isolierte lokale Diagnose. Keine Produkt-, Index-, Migrations- oder Production-Änderung.  
CHF 0. Keine hosted Dev-/Prod-Datenbank. Keine Production-Daten.

Dieser Bericht stoppt vor jeder Produkt- oder Indexkorrektur. PLACES-P2 bleibt HOLD.

Die Abschnitte 3–9 beschreiben den historischen Lauf `a9ac2177`. Die R1-Nacharbeit steht in den Abschnitten 13–17. Die R2-Nacharbeit steht in den Abschnitten 18–21. Die R3-Safety-Nacharbeit steht in den Abschnitten 22–24. Die R3-F1-Allowlist steht in den Abschnitten 25–26. Die Läufe haben unterschiedliche Reihenfolge- und Sicherheitsbedingungen und dürfen nicht zu einer Zahl vermischt werden. R3 und R3-F1 enthalten keine neue Messkampagne.

## 1. Kernergebnis

Die lokale Ursachenanalyse bleibt: Der Planner kann bei kurzen und umlautgefalteten Suchen `places_population_id_idx` wählen und bei weniger als 40 Treffern fast den ganzen Katalog prüfen.

R1 bestätigt dasselbe Planmuster unter kontrolliertem A/B:

- Default-`ANALYZE`, Namenssuche `zü`: Baseline Parallel-Index-Scan auf `places_population_id_idx`, 378.937 ms, 130671 Buffer-Hits. `MATERIALIZED`: Parallel Seq Scan, 194.057 ms, 6422 Buffer-Hits.
- Default-`ANALYZE`, Namenssuche `Zürich`: Baseline 842.556 ms Populationsscan, `MATERIALIZED` 298.914 ms Seq-Scan. Beide 9 Treffer.
- Ergebnisäquivalenz R1: 56/56 je Statistikphase, dreimal, 0 Abweichungen.

`MATERIALIZED` ist **kein** pauschaler Ersatz. Unter Default-`ANALYZE` waren von 56 seriellen P95-Vergleichen 30 schneller und 26 langsamer. Unter Statistikziel 1000: 28 schneller, 28 langsamer. Nach Rücksetzen auf Default: 34 schneller, 22 langsamer. Gezählt sind Messwertänderungen, keine Signifikanztests.

Nicht bewiesen ist, dass derselbe Plan die Production-Timeouts verursacht. Dafür fehlt der gesondert freizugebende Production-Nachweis. PLACES-P2 bleibt HOLD.

## 2. Grenzen

- Schreibkorridor: `docs/PLACES_SUCHE_P1_2026-12-26.md` und `scripts/places-suche-p1/**`.
- `docs/ACTIVE_WORK_STATUS.md` bleibt unverändert.
- Synthetischer Katalog, Seed `20261226`, 300000 Zeilen. Keine Production-Kopie.
- Historische Evidence von `a9ac2177` bleibt unverändert. R1 schreibt nur neue Verzeichnisse.
- Gemessen wurde die rekonstruierte SQL-Form, nicht PostgREST und nicht die Next.js-Route.
- Client-Latenzen enthalten den `psql`-Prozessstart.
- Kein Zugriff auf Hosted Dev oder Production.
- Keine Synchronisierung auf aktuelles `main`.

## 3. Nachbau aus dem Repository

Gelesen auf `main` `c9016ecb13e7fce73e254a50da6b67cff2f63bb1`:

| Quelle | Inhalt |
| --- | --- |
| `supabase/migrations/20260815060111_baseline.sql` | `pg_trgm` im Schema `extensions` |
| `supabase/migrations/20260820120000_places_referenz.sql` | Tabelle `places`, GIN `places_name_trgm` / `places_keywords_trgm`, `places_typ_idx` |
| `supabase/migrations/20261101202029_places_search_quality_metadata.sql` | `population`, `feature_code`, `places_country_typ_idx`, `places_population_id_idx` |
| `app/api/search/places/route.ts` | `.or(filter).order('population', desc, nulls last).order('id').limit(...)` |
| `lib/places/suche.ts` | Namens-, Exact-, Keyword- und Länderfilter, Umlautvarianten |
| `lib/places/suche-lauf.ts` | parallele Arten `name` + `exakt`, danach `land` / `schluessel` |
| `lib/airports/normalisieren.ts` | `sucheVarianten` |

Sieben Indexe: PK, Unique `(source, source_id)`, zwei Trigram-GIN, `typ`, `(country_code, typ)`, `(population DESC NULLS LAST, id)`.

`zü` erzeugt die Varianten `zü`, `zu`, `zue`. `Zürich` erzeugt `Zürich`, `zürich`, `zurich`, `zuerich`. `ORT_ABFRAGE = 40`. Rolle `ziel`: `typ <> 'airport'`.

## 4. Historische Methodik `a9ac2177`

1. PostgreSQL 16.16, Port 55432, Arbeitsverzeichnis `/tmp/places-suche-p1`.
2. 300000 synthetische Zeilen, `autovacuum = off`.
3. 3 Warmups, 15 serielle Läufe, parallel 4 und 8 für kurze Klassen.
4. Phasen nacheinander: ohne `ANALYZE`; nach `ANALYZE`; `SET STATISTICS 1000`; danach `MATERIALIZED` ohne Rücksetzen der Statistik.
5. Genau diese letzte Reihenfolge vermischt Query-Form und Statistikziel. R1 korrigiert das.

Historische Rohaggregate: `/opt/cursor/artifacts/places-suche-p1/`. Dieser Bestand wurde in R1 nicht überschrieben.

## 5. Katalog und Indexe lokal

Beide Läufe: 300000 Zeilen, Heap 52559872 Bytes, Gesamt 134782976 Bytes, `pg_trgm` 1.6. R1-Katalog-SHA-256: `464f762fb495d6444a3d7b21d2dc40f1140a8c40addd21c2ecf2e9206f7eb5ea`.

## 6. Historische Ausführungspläne `a9ac2177`

`nach_analyze`, Namenssuche `zü`: Parallel Index Scan `places_population_id_idx`, 334.621 ms, 130735 Buffer-Hits, 29 Treffer.

`nach_analyze`, Namenssuche `Zürich`: Index Scan `places_population_id_idx`, 904.664 ms, 299991 Zeilen verworfen, 9 Treffer.

`materialized` nach vorherigem Statistikziel 1000, Namenssuche `zü`: Parallel Seq Scan, 197.098 ms, 6422 Buffer-Hits. Diese `MATERIALIZED`-Zahlen des Erstlaufs sind **nicht** der kontrollierte A/B-Vergleich.

## 7. Historische Messwerte `a9ac2177`

Die folgenden Zahlen gehören nur zum Erstlauf. Der Vergleich 1169 ms gegen 332 ms für `Zürich` vermischt Default-Statistik der Baseline mit Statistikziel 1000 der `MATERIALIZED`-Phase.

### 7.1 Historische serielle Namenssuche

| Klasse / Begriff | ohne ANALYZE P50/P95/Max | nach ANALYZE | Stats 1000 | MATERIALIZED nach Stats 1000 |
| --- | --- | --- | --- | --- |
| `zü` | 646 / 760 / 865 | 345 / 366 / 379 | 374 / 417 / 431 | 208 / 245 / 260 |
| `ja` | 280 / 334 / 347 | 11 / 12 / 12 | 14 / 17 / 17 | 13 / 15 / 16 |
| `Zürich` | 284 / 312 / 315 | 904 / 1169 / 1312 | 481 / 531 / 535 | 307 / 332 / 336 |

### 7.2 Historische Länderabfragen, unabhängig nachgerechnet durch den TL

| Phase | P95-Spannweite |
| --- | --- |
| ohne ANALYZE | 8.8–19.6 ms |
| nach ANALYZE | 10.9–29.6 ms |
| Statistikziel 1000 | 24.9–123.9 ms |
| MATERIALIZED nach Stats 1000 | 26.0–84.2 ms |

Die frühere Aussage, Länderabfragen seien in allen Phasen bei etwa 9–30 ms geblieben, ist falsch und gilt nicht mehr.

Historische 56 P95-Vergleiche des TL: `MATERIALIZED` gegen ANALYZE-Baseline 17 schneller / 39 langsamer; gegen dieselbe Statistikstufe 1000 37 schneller / 19 langsamer.

## 8. Historische Ursachentrennung `a9ac2177`

Hauptbild unverändert: Populationsindex plus geringe Selektivität kurzer Muster. Statistik und Parallelität verstärken. Fehlender Trigram-Index ist nicht die Ursache.

## 9. Historische Äquivalenz `a9ac2177`

56 Paare, 0 Abweichungen, berichtet als Bericht. Die vollständigen Ergebnislisten fehlten. R1 speichert sie.

## 10. Minimaler Folgeauftrag

Kein Produktfix. PLACES-P2 bleibt HOLD, bis ein gesondert freigegebener Production-Nachweis vorliegt.

## 11. Historische Artefakte `a9ac2177`

`/opt/cursor/artifacts/places-suche-p1/` – unverändert erhalten.

## 12. Offene Punkte

- Production-`EXPLAIN` fehlt, absichtlich.
- Production-Verursachung bleibt unbewiesen.
- Nächster Schritt nach R1: unabhängige TL-Nachabnahme. Kein Ready, kein Merge.

## 13. P1-R1.3 Runner-Sicherheit

Vor dem R1-Benchmark:

- Neue, zuvor nicht vorhandene Arbeits- und Artefaktverzeichnisse. Existiert ein Ziel, bricht der Runner ab.
- Kein `shutil.rmtree`, kein Überschreiben vorhandener Artefakte.
- Eigener Unix-Socket, eigener Port, `listen_addresses = ''`.
- Geerbte `PG*`- und `DATABASE_URL`-Variablen werden entfernt.
- Owner-Marker mit `run_id`, PID und Port. Gestoppt wird nur dieser Cluster.
- Negativtests: `scripts/places-suche-p1/test_runner_safety.py`.

Safety-Lauf vor dem Benchmark: 5/5 PASS. Protokoll: `logs/test-runner-safety.log` im R1-Archiv.

R1-Lauf `p1r1-ae6d3264aa764245b22174c4ee089276`, Socket `/tmp/places-suche-p1-r1-20261228/sock`, Port `51289`, PID `34708`. Nach Stop keine `postmaster.pid`.

## 14. P1-R1.1 Kontrollierter A/B-Vergleich

Phasenreihenfolge:

1. Load ohne `ANALYZE` nur für den Katalog-Readback.
2. `ANALYZE` mit Default-Statistik (`attstattarget = -1`, `default_statistics_target = 100`).
3. A/B beider SQL-Formen unter genau dieser Statistik.
4. `SET STATISTICS 1000` auf `name`, `keywords`, `population` plus `ANALYZE`.
5. A/B beider Formen unter Statistikziel 1000.
6. `SET STATISTICS -1` und erneut `ANALYZE`.
7. A/B beider Formen nach dem Rücksetzen.

Innerhalb jeder A/B-Phase, je Abfrage:

- Warmup beider Formen.
- 15 serielle Paare in ABBA-Reihenfolge: gerade Messung zuerst Baseline, ungerade zuerst `MATERIALIZED`.
- Danach `EXPLAIN (ANALYZE, BUFFERS)` beider Formen.
- Danach Speichern beider Ergebnislisten.
- Parallel 4 und 8 nur für kurze, seltene und nicht treffende Klassen, weiterhin unter derselben Statistikstufe.

Planner im R1-Lauf: PostgreSQL 16.16, `shared_buffers=256MB`, `work_mem=16MB`, `random_page_cost=4`, `enable_seqscan/indexscan/bitmapscan=on`, `max_parallel_workers_per_gather=2`.

### 14.1 Default-ANALYZE, serielle Namenssuche P50/P95/Max

| Begriff | Baseline | MATERIALIZED | Baseline-Plan | MATERIALIZED-Plan |
| --- | --- | --- | --- | --- |
| `ja` | 15.019 / 22.173 / 24.123 | 16.434 / 21.024 / 21.147 | kein Populationsindex | kein Populationsindex |
| `zü` | 345.008 / 397.230 / 469.375 | 205.097 / 237.654 / 238.118 | Populationsindex | Seq Scan |
| `zür` | 348.269 / 406.619 / 407.618 | 208.631 / 239.202 / 244.192 | Populationsindex | Seq Scan |
| `Zürich` | 855.647 / 876.183 / 910.764 | 300.201 / 320.321 / 325.203 | Populationsindex | Seq Scan |

Unter derselben Default-Statistik bleibt `Zürich` in der Baseline teuer (P95 876.183 ms). `MATERIALIZED` liegt bei P95 320.321 ms. Das ist der kontrollierte Vergleich, nicht 1169 gegen 332.

### 14.2 Statistikziel 1000, gleiche A/B-Ordnung

| Begriff | Baseline | MATERIALIZED |
| --- | --- | --- |
| `zü` | 344.663 / 409.545 / 411.219 | 210.889 / 240.004 / 240.349 |
| `Zürich` | 448.319 / 492.783 / 498.977 | 289.044 / 343.803 / 347.254 |

Statistikziel 1000 senkt die Baseline-`Zürich`-P95 gegenüber Default-`ANALYZE`, beseitigt den Populationsscan aber nicht. Beide Formen wurden unter 1000 gemessen.

### 14.3 Nach Rücksetzen auf Default-Statistik

| Begriff | Baseline | MATERIALIZED |
| --- | --- | --- |
| `zü` | 357.534 / 465.654 / 518.213 | 234.366 / 339.230 / 369.996 |
| `Zürich` | 856.704 / 898.083 / 967.349 | 282.023 / 353.740 / 362.836 |

Das Rücksetzen stellt `attstattarget = -1` wieder her. Die teure Baseline für `Zürich` kehrt zurück.

### 14.4 Parallel 8 Clients, Namenssuche, Default-ANALYZE – historisch R1

Diese R1-Parallelwerte bleiben unverändert erhalten. Sie sind **nicht** vollständig reihenfolgekontrolliert: R1 mass zuerst alle Baseline-Runden und danach alle `MATERIALIZED`-Runden. Die kontrollierten R2-Werte stehen in Abschnitt 19.

| Begriff | Baseline P50/P95/Max | MATERIALIZED P50/P95/Max |
| --- | --- | --- |
| `zü` | 1246.460 / 1391.036 / 1401.761 | 1080.953 / 1215.877 / 1240.396 |
| `züri` | 1305.735 / 1476.362 / 1768.011 | 1127.746 / 1266.174 / 1269.917 |
| `ja` | 30.790 / 38.400 / 38.981 | 23.612 / 32.672 / 34.093 |

## 15. P1-R1.2 Korrigierte Länder- und P95-Aussagen

R1, serielle P95-Spannweite der 14 Länderabfragen:

| Phase | Baseline | MATERIALIZED |
| --- | --- | --- |
| Default-ANALYZE | 16.940–33.691 ms | 16.936–33.625 ms |
| Statistikziel 1000 | 27.429–132.573 ms | 27.116–136.628 ms |
| nach Rücksetzen | 15.432–34.467 ms | 14.597–32.803 ms |

Länderabfragen bleiben nicht in jeder Phase bei 9–30 ms. Unter Statistikziel 1000 liegen einzelne P95 über 100 ms.

Serielle P95-Vergleiche, 56 Paare, Messwertänderung:

| Phase | MATERIALIZED schneller | MATERIALIZED langsamer | gleich |
| --- | --- | --- | --- |
| Default-ANALYZE | 30 | 26 | 0 |
| Statistikziel 1000 | 28 | 28 | 0 |
| nach Rücksetzen | 34 | 22 | 0 |

`MATERIALIZED` hilft vor allem den teuren Populationsscans kurzer Namenssuchen. Viele bereits schnelle Abfragen werden nicht besser und einzelne werden langsamer. Die Variante ist kein pauschaler Ersatz.

## 16. P1-R1.4 Evidence-Bindung

R1-Lauf `p1r1-ae6d3264aa764245b22174c4ee089276`:

- `raw-measurements.jsonl`: 13824 Zeilen, davon 12816 aufgezeichnete Messungen mit `run_id`, Phase, Form, Modus, Client, Latenz und Zeilenzahl.
- Unabhängige Neuberechnung aller 336 seriellen P95 aus den Rohwerten: 0 Abweichungen.
- Ergebnislisten unter `results/<phase>/` für beide Formen, 56 Paare je Phase, Reihenfolge `population DESC NULLS LAST, id`.
- EXPLAIN beider Formen unter derselben Statistikstufe.
- Skript-SHA-256 in `run-meta.json`.
- Katalog-SHA-256 `464f762fb495d6444a3d7b21d2dc40f1140a8c40addd21c2ecf2e9206f7eb5ea`.
- Planner-`SHOW` in `planner-*.json`.
- `SHA256SUMS` erst nach Cluster-Stopp und nach Schliessen der Logs geschrieben. `sha256sum -c SHA256SUMS`: 695/695.
- Rundung: gespeicherte Aggregate sind auf 0.001 ms gerundet. Eine unabhängige Nachrechnung aus Rohwerten darf deshalb um höchstens 0.001 ms abweichen.

Paket: `/opt/cursor/artifacts/pr1394_places_p1_r1_evidence.zip`.

## 17. R1-Artefakte

Arbeitslauf: `/opt/cursor/artifacts/places-suche-p1-r1-20261228/`

- `raw-measurements.jsonl`
- `latency-analyze_default_ab.csv`, `latency-statistics_1000_ab.csv`, `latency-analyze_reset_ab.csv`
- `explain/<phase>/`
- `results/<phase>/`
- `equivalence-*.json`
- `planner-*.json`
- `run-meta.json`, `safety-env.json`, `cluster-stop.json`
- `catalog.sha256`, `places_synth.csv`
- `logs/test-runner-safety.log`, `logs/run-diagnosis.txt`
- `SHA256SUMS`

## 18. P1-R2.2 Unix-Socket und absolute Pfade

R2 erzwingt:

- absolute, kanonische Arbeits-, Artefakt- und Socketpfade; relative Pfade werden vor Clusterstart und vor jeder Verbindung abgelehnt;
- ausschliesslich den eigenen privaten Unix-Socket des Wegwerf-Clusters;
- Bereinigung von `PGHOST`, `PGHOSTADDR`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `PGDATABASE`, `PGPASSFILE`, `PGSERVICE`, `PGSERVICEFILE` und `DATABASE_URL`;
- isolierte `PGPASSFILE`/`PGSERVICEFILE` im eigenen Arbeitsverzeichnis, nicht `~/.pgpass`.

Safety-Lauf vor dem R2-Benchmark: 7/7 PASS, inklusive lokalem PostgreSQL-16-Cluster und Negativtests für relative bzw. unzulässige Pfade. Protokoll: `logs/test-runner-safety.log` im R2-Archiv.

R2-Lauf `p1r2-ff44c74a025242728fbdbfce3e7c1bd8`, Socket `/tmp/places-suche-p1-r2-20261228/sock`, Port `38505`, PID `80604`. `PGPASSFILE` zeigte auf `/tmp/places-suche-p1-r2-20261228/no-pgpass`. Nach Stop keine `postmaster.pid`.

## 19. P1-R2.1 Alternierender Parallelbenchmark

Die serielle R1-Messmatrix wurde nicht wiederholt. R2 misst nur die Problemklassen `sehr_kurz` und `kurz`, Arten `name`/`exakt`/`schluessel`, 4 und 8 Clients, 4 Runden, Default-`ANALYZE`.

Je Runde wechselt die Reihenfolge: gerade Runde A/B (`baseline` dann `materialized`), ungerade Runde B/A. Rohdaten enthalten `order`, `order_forms`, `seq` und `round_id`. 1728 Messungen, davon 864 A/B und 864 B/A.

### 19.1 Namenssuche, 8 Clients, P50/P95/Max

| Begriff | Baseline | MATERIALIZED |
| --- | --- | --- |
| `ja` | 30.818 / 38.018 / 39.472 | 31.268 / 47.550 / 220.508 |
| `zü` | 1265.089 / 1420.158 / 1441.835 | 1084.576 / 1210.211 / 1221.124 |
| `zür` | 1280.877 / 1502.324 / 1770.344 | 1099.171 / 1278.697 / 1365.540 |
| `züri` | 1313.077 / 1544.159 / 1661.588 | 1125.173 / 1236.224 / 1262.828 |
| `japa` | 33.007 / 42.235 / 43.499 | 28.837 / 37.967 / 38.840 |
| `züt` | 1315.980 / 1465.552 / 1501.047 | 1132.964 / 1315.094 / 1346.529 |

### 19.2 Namenssuche, 4 Clients

| Begriff | Baseline | MATERIALIZED |
| --- | --- | --- |
| `zü` | 802.945 / 960.242 / 967.737 | 727.491 / 759.684 / 759.849 |
| `zür` | 774.651 / 1026.630 / 1049.365 | 787.821 / 954.235 / 954.411 |

Unter alternierender Parallelordnung bleiben die kurzen umlautgefalteten Namenssuchen bei 8 Clients über 1.2 s. `MATERIALIZED` ist dort schneller als die Baseline, aber kein pauschaler Ersatz: `ja` Name c8 P95 ist bei `MATERIALIZED` höher, mit einem Max von 220.508 ms.

Unabhängige P95-Nachrechnung der 72 Aggregate: 5 Abweichungen von genau 0.001 ms durch Rundung, keine grössere Abweichung.

## 20. R2-Evidence

- `raw-measurements.jsonl` mit Lauf-, Phasen-, Parallel-, Runden- und Reihenfolgeidentität
- Skript-SHA-256 in `run-meta.json`
- Katalog-SHA-256 `464f762fb495d6444a3d7b21d2dc40f1140a8c40addd21c2ecf2e9206f7eb5ea`
- PostgreSQL 16.16, Planner nach Default-`ANALYZE`
- vollständiges Safety-Protokoll
- `SHA256SUMS` nach Cluster-Stopp, 14/14 Dateien, keine Datei ausserhalb des Manifests

Paket: `/opt/cursor/artifacts/pr1394_places_p1_r2_evidence.zip`.

Historische P1- und R1-Evidence bleibt unverändert.

## 21. R2-Artefakte

Arbeitslauf: `/opt/cursor/artifacts/places-suche-p1-r2-20261228/`

- `raw-measurements.jsonl`
- `latency-r2-parallel.csv`
- `summary.json`, `run-meta.json`, `safety-env.json`, `cluster-stop.json`
- `planner-analyze-default.json`
- `catalog.sha256`, `places_synth.csv`
- `logs/test-runner-safety.log`, `logs/run-diagnosis.txt`, `logs/postgres.log`
- `SHA256SUMS`

## 22. P1-R3 Safety-only

R3 ändert nur die Runner-Sicherheit. Die serielle Messmatrix und die 1'728 Parallelmessungen wurden nicht wiederholt. Historische P1-, R1- und R2-Evidence bleibt unverändert.

### 22.1 P1-R3.1A Private Berechtigungen und Zugangsdatenpfade

Arbeits-, Socket-, Artefakt- und PGDATA-Verzeichnisse werden mit `0700` angelegt, per `chmod 0700` nachgezogen und per `stat`/`os.stat` geprüft. Die Prüfung ist umask-unabhängig.

Der lokale PostgreSQL-16-Cluster setzt `unix_socket_permissions = 0700`. Im laufenden Cluster wurde die Socket-Datei `.s.PGSQL.<port>` nur gelesen, nicht nachträglich umchmodet: `700 srwx------`.

`PGPASSFILE`, `PGSERVICEFILE`, `PGSYSCONFDIR`, `PGSSLROOTCERT`, `PGSSLCERT`, `PGSSLKEY`, `PGSSLCRL` und `PGSSLCRLDIR` zeigen verbindlich in das eigene Arbeitsverzeichnis.

### 22.2 P1-R3.1B Eindeutiger Socketpfad

Vor jeder Verzeichnisanlage und vor jedem Prozessstart werden alle Pfadparameter auf absolute Form geprüft. Kommas, Semikolons, Doppelpunkte, Whitespace, Zeilenumbrüche, Steuerzeichen und Nullbytes werden abgelehnt. `PGHOST` ist genau ein lokaler Unix-Socketpfad.

## 23. R3-Safety-Nachweis

Safety-Suite: 10/10 PASS, inklusive laufendem PostgreSQL 16.16.

Verifizierte Modi im R3-Lauf:

- Arbeitsverzeichnis `0700`
- Socketverzeichnis `0700`
- PGDATA `0700`
- Artefaktverzeichnis `0700`
- Socket-Datei `.s.PGSQL.56183` `0700` / `srwx------`
- `SHOW unix_socket_permissions` = `0700`

Nach Stop keine `postmaster.pid`. `PGPASSFILE` zeigte auf `/tmp/places-suche-p1-r3-work-20261228/no-pgpass`.

Der Cloud-Artefakt-Mount unter `/opt/cursor/artifacts` erlaubt kein `chmod 0700`. Der Nachweis lief deshalb in privaten `/tmp`-Verzeichnissen; das Paket liegt unter `/opt/cursor/artifacts/pr1394_places_p1_r3_safety_evidence.zip`.

## 24. R3-Artefakte

- `test-runner-safety.log`
- `safety-proof.json`, `permissions-stat.txt`, `cluster-stop.json`
- `script-sha256.json`, `logs/postgres.log`
- `SHA256SUMS`

Keine neue Benchmark-Datei. PLACES-P2 bleibt HOLD.

`docs/ACTIVE_WORK_STATUS.md` bleibt auf diesem isolierten Branch unverändert, weil Official-Truth-Schutzpins den Blob `90bb112f8006faf5285d51b9fcfeb2183556beb8` verlangen. Der R3-Stand steht in diesem Bericht.

## 25. P1-R3-F1 Pfad-Allowlist

`P1-R3.1B` blieb offen, weil `'` , `"` und `\\` noch akzeptiert wurden. `run_diagnosis.py` schreibt den Socketpfad als `unix_socket_directories = '<sock>'` in `postgresql.conf`. Anführungszeichen und Backslash können dort als Syntax statt als Dateiname wirken.

R3-F1 ersetzt die Denylist durch eine Allowlist: nur ASCII-Alphanumerik sowie `/`, `_`, `-` und `.`. Die Prüfung läuft vor und nach der kanonischen Auflösung, also auch wenn ein erlaubter Symlink auf einen unerlaubten Zielpfad zeigt. Ungültige Pfade werden abgelehnt, bevor ein Verzeichnis entsteht oder ein Cluster startet.

Keine neue Messkampagne. `docs/ACTIVE_WORK_STATUS.md` bleibt unverändert.

## 26. R3-F1-Safety-Nachweis

Safety-Suite: 11/11 PASS, inklusive laufendem PostgreSQL 16.16.

Verifizierte Modi im R3-F1-Lauf:

- Arbeitsverzeichnis `0700`
- Socketverzeichnis `0700`
- PGDATA `0700`
- Artefaktverzeichnis `0700`
- Socket-Datei `.s.PGSQL.50431` `0700` / `srwx------`
- `SHOW unix_socket_permissions` = `0700`

Nach Stop keine `postmaster.pid`. Anführungszeichen, Backslash und weitere Syntaxzeichen wurden abgelehnt, ohne Verzeichnisanlage und ohne Clusterstart.

Paket: `/opt/cursor/artifacts/pr1394_places_p1_r3_f1_safety_evidence.zip`. `safety-proof.json` und `script-sha256.json` tragen dieselben finalen Skript- und README-Hashes.
