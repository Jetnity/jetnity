# PLACES-P1 – Isolierte Diagnose der `places`-Statement-Timeouts

Stand: 26. Dezember 2026  
Auftrag: «Jetnity Arbeitsplan Update 14», PLACES-P1  
Basis: `main` `c9016ecb13e7fce73e254a50da6b67cff2f63bb1`  
Art: rein isolierte lokale Diagnose. Keine Produkt-, Index-, Migrations- oder Production-Änderung.  
CHF 0. Keine hosted Dev-/Prod-Datenbank. Keine Production-Daten.

Dieser Bericht stoppt vor jeder Produkt- oder Indexkorrektur.

## 1. Kernergebnis

Die wiederkehrenden Timeouts passen zu einem reproduzierbaren Planner-Muster der bestehenden Ortssuche:

1. Die App fragt `public.places` mit `ILIKE` auf `name` bzw. `keywords`, filtert die Rolle und sortiert `ORDER BY population DESC NULLS LAST, id ASC LIMIT 40`.
2. Bei kurzen und umlautgefalteten Begriffen (`zü`, `zür`, `züri`, `züt`, `Zürich`) wählt der Planner oft `places_population_id_idx` und prüft die `ILIKE`-Filter erst auf dem Heap.
3. Wenn weniger als 40 Zeilen passen, läuft dieser Scan über praktisch die ganze Tabelle. Lokal: **299981 von 300000** Zeilen verworfen, **~129700** Shared-Buffer-Hits, `Rows Removed by Filter: 299981`.
4. Nach dem Messlauf las `places_population_id_idx` **588000000** Indextupel bei **2833** Scans, also **~207554 Tupel/Scan**. PLACES-P0 hatte **~201758 Tupel/Aufruf**. Das ist dasselbe Lastbild.
5. `ANALYZE` allein behebt das Muster nicht. Ein höheres Statistikziel (`1000`) behebt es ebenfalls nicht und verschlechterte einzelne Parallelmessungen.
6. Eine semantisch gleiche Query-Form (`WITH hits AS MATERIALIZED (…)`) verhinderte den Populationsscan und senkte die schlechteste serielle Namenssuche `Zürich` von **P50 904 ms / P95 1169 ms / Max 1312 ms** auf **307 / 332 / 336 ms**. Die 56 geprüften Ergebnislisten blieben id-gleich.
7. Parallelität verstärkt denselben Scan: 8 Clients, Baseline nach `ANALYZE`, Namenssuche `züri` **P50 1272 ms / P95 1450 ms / Max 1519 ms**. Der lokale 3-s-`statement_timeout` wurde in dieser VM nicht erreicht. Die Production-Timeouts von ~3006–3109 ms bleiben damit als gleiche Planform unter härterer Host-/Cache-/Parallel-Last plausibel, sind hier aber nicht als `57014` nachgestellt.

**Hauptursache:** Index-/Planner-Wahl des Populations-Sortierindexes plus Selektivität kurzer und gefalteter `ILIKE`-Muster, nicht ein fehlender Trigram-Index und nicht fehlende `ANALYZE`-Statistik allein.

## 2. Grenzen

- Nur neue Dateien unter `scripts/places-suche-p1/**` und dieses Dokument.
- `docs/ACTIVE_WORK_STATUS.md` und andere Statusdateien bleiben unverändert, weil der Auftrag den Dateikorridor darauf beschränkt.
- Synthetischer Katalog, Seed `20261226`, 300000 Zeilen. Keine GeoNames-/Production-Kopie.
- Lokaler Heap **50 MB**, Gesamtrelation **129 MB**. PLACES-P0 nannte Production **~226.5 MiB**. Die Planform ist vergleichbar, die absoluten Millisekunden sind es nicht 1:1.
- Gemessen wurde die rekonstruierte SQL-Form, nicht PostgREST selbst und nicht die Next.js-Route.
- Client-Latenzen enthalten den `psql`-Prozessstart. `EXPLAIN (ANALYZE, BUFFERS)` liegt nur für die lokale Diagnose-DB vor.
- STOP: keine Empfehlung wird in diesem Slice umgesetzt.

## 3. Nachbau aus dem Repository

Gelesen auf `main` `c9016ecb13e7fce73e254a50da6b67cff2f63bb1`:

| Quelle | Inhalt |
| --- | --- |
| `supabase/migrations/20260815060111_baseline.sql` | `pg_trgm` im Schema `extensions` |
| `supabase/migrations/20260820120000_places_referenz.sql` | Tabelle `places`, GIN `places_name_trgm` / `places_keywords_trgm`, `places_typ_idx` |
| `supabase/migrations/20261101202029_places_search_quality_metadata.sql` | `population`, `feature_code`, `places_country_typ_idx`, `places_population_id_idx` |
| `app/api/search/places/route.ts` | `.or(filter).order('population', desc, nulls last).order('id').limit(...)` |
| `lib/places/suche.ts` | `ortNamensfilter`, `ortExaktfilter`, `ortSchluesselfilter`, `ortLandAliasExaktfilter`, Umlautvarianten |
| `lib/places/suche-lauf.ts` | parallele Arten `name` + `exakt`, danach `land` / `schluessel` |
| `lib/airports/normalisieren.ts` | `sucheVarianten`: Rohform, klein, diakritikfrei, Umlautexpansion |

Sieben gültige Indexe, analog P0: PK, Unique `(source, source_id)`, zwei Trigram-GIN, `typ`, `(country_code, typ)`, `(population DESC NULLS LAST, id)`.

Echte Namenssuche für `zü` nach Umlautfaltung:

```sql
SELECT id, source, source_id, name, typ, country, country_code, region,
       lat, lon, iata, keywords, population, feature_code
FROM public.places
WHERE typ <> 'airport'
  AND (
    name ILIKE 'zü%' OR name ILIKE '% zü%'
    OR name ILIKE 'zu%' OR name ILIKE '% zu%'
    OR name ILIKE 'zue%' OR name ILIKE '% zue%'
    OR iata = 'ZUE'
  )
ORDER BY population DESC NULLS LAST, id ASC
LIMIT 40;
```

`zü` erzeugt die Varianten `zü`, `zu`, `zue`. `Zürich` erzeugt `Zürich`, `zürich`, `zurich`, `zuerich`. Genau diese kurzen ASCII-Präfixe machen den Populationsscan attraktiv und gleichzeitig unfähig, nach 40 Treffern früh zu stoppen, wenn insgesamt weniger als 40 Zeilen passen.

Keyword-Nachzug für `zü`:

```sql
keywords ILIKE '%zü%' OR keywords ILIKE '%zu%' OR keywords ILIKE '%zue%'
```

`ORT_ABFRAGE = 40`. Rolle `ziel`: `typ <> 'airport'`.

## 4. Methodik

1. Eigener PostgreSQL-16.16-Cluster auf `127.0.0.1:55432`, Datenverzeichnis unter `/tmp/places-suche-p1`, `pg_trgm` 1.6.
2. Schema aus den Migrationen, ohne übrige App-Tabellen.
3. Deterministischer Katalog: 250 Länder, 13344 Regionen, 100822 Städte, 175037 Inseln, 10547 Flughäfen. Gepflanzt u. a. `Zürich`, `Japan`, `Yokohama`, `Jakarta`, Umlaute, Keyword-Aliase.
4. `autovacuum = off`, damit die Phase ohne `ANALYZE` messbar bleibt.
5. Je Suchklasse und Abfrageart: 3 Warmups, 15 serielle Läufe, daraus P50/P95/Max. Für kurze, seltene und nicht treffende Begriffe zusätzlich 4 und 8 parallele Clients, 4 Runden.
6. `EXPLAIN (ANALYZE, BUFFERS)` nur lokal.
7. Phasen: ohne `ANALYZE`; nach `ANALYZE`; nach `SET STATISTICS 1000` auf `name`/`keywords`/`population` plus `ANALYZE`; Query-Form `MATERIALIZED`.
8. Äquivalenz: dieselben 56 Filter, Vergleich der zurückgegebenen `id`-Listen inklusive Reihenfolge.
9. 3-s-`statement_timeout`-Probe seriell und mit 8 Clients.

Reproduktion:

```bash
python3 scripts/places-suche-p1/run_diagnosis.py \
  --workdir /tmp/places-suche-p1 \
  --artifacts /opt/cursor/artifacts/places-suche-p1
```

Rohdaten: `/opt/cursor/artifacts/places-suche-p1/` inklusive `SHA256SUMS`.

Suchklassen:

| Klasse | Begriffe |
| --- | --- |
| sehr kurz | `ja`, `zü` |
| kurz | `zür`, `züri`, `japa`, `züt` |
| mittel/selektiv | `japan`, `zurich` |
| lang/selektiv | `yokohama` |
| Umlaute | `zürich`, `Zürich` |
| selten | `qxv` |
| nicht treffend | `abcxyz`, `zzzxq` |

Abfragearten: `name`, `exakt`, `schluessel`, `land`.

## 5. Katalog und Indexe lokal

| Merkmal | Wert |
| --- | --- |
| Zeilen | 300000 |
| Heap | 52559872 Bytes (~50 MB) |
| Gesamt | 134782976 Bytes (~129 MB) |
| `places_name_trgm` | 16146432 Bytes |
| `places_keywords_trgm` | 19931136 Bytes |
| `places_population_id_idx` | 17227776 Bytes |
| `pg_trgm` | 1.6 |

Zusammensetzung entspricht dem dokumentierten Katalogschnitt vom 1. November 2026 plus Flughäfen, nicht dem Production-Bytevolumen.

## 6. Ausführungspläne

### 6.1 Teurer Populationsscan

`nach_analyze`, Namenssuche `zü`:

- `Parallel Index Scan using places_population_id_idx`
- `Rows Removed by Filter: 99990` je Worker, 3 Loops
- `Buffers: shared hit=130735`
- `Execution Time: 334.621 ms`
- nur 29 Treffer, Limit 40 nicht füllbar

`nach_analyze`, Namenssuche `Zürich`:

- `Index Scan using places_population_id_idx`
- `Rows Removed by Filter: 299991`
- `Buffers: shared hit=129692`
- `Execution Time: 904.664 ms`
- 9 Treffer

`ohne_analyze`, Namenssuche `zür`: derselbe Scan, 622 ms, 299981 Zeilen verworfen.

Das ist die lokale Entsprechung der P0-Beobachtung: viele Indextupel je Aufruf des Populationsindexes.

### 6.2 Günstiger Trigram-Plan

`nach_analyze`, Namenssuche `ja`:

- `Bitmap Index Scan on places_name_trgm`
- 19 Treffer
- `Execution Time: 3.476 ms`

`nach_analyze`, Keyword `japa` und `zürich`: Trigram-Bitmap, wenige Millisekunden.

Lange, selektive oder klar nicht treffende Begriffe (`japan`, `yokohama`, `abcxyz`) bleiben im Trigram-Plan und unter ~20 ms seriell.

### 6.3 MATERIALIZED-Variante

`materialized`, Namenssuche `zü`:

- `Parallel Seq Scan`, kein Populationsindex
- `Buffers: shared hit=6422` statt ~130000
- `Execution Time: 197.098 ms`
- dieselben 29 Treffer

Der Seq-Scan ist billiger als der Populations-Heap-Walk, bleibt aber teurer als ein brauchbarer Trigram-Plan. Für 2-Zeichen-`ILIKE` kann `pg_trgm` oft keine stabilen Trigramme bilden; `zu%`/`zur%` sind zusätzlich wenig selektiv.

## 7. Messwerte

Alle Werte in Millisekunden, Client-Seite. Phase **nach `ANALYZE`** ist die realistische Baseline, weil Production-Statistiken vorhanden sein sollten. «Ohne ANALYZE» zeigt den Statistik-Effekt nach einem frischen Load.

### 7.1 Schlechteste serielle Namenssuche je Klasse, Baseline nach ANALYZE vs. Varianten

| Klasse / Begriff | ohne ANALYZE P50/P95/Max | nach ANALYZE P50/P95/Max | Stats 1000 P50/P95/Max | MATERIALIZED P50/P95/Max |
| --- | --- | --- | --- | --- |
| sehr kurz `zü` | 646 / 760 / 865 | 345 / 366 / 379 | 374 / 417 / 431 | 208 / 245 / 260 |
| sehr kurz `ja` | 280 / 334 / 347 | 11 / 12 / 12 | 14 / 17 / 17 | 13 / 15 / 16 |
| kurz `zür` | 656 / 764 / 813 | 347 / 366 / 369 | 370 / 419 / 447 | 211 / 235 / 240 |
| kurz `züri` | 650 / 737 / 766 | 342 / 363 / 364 | 351 / 361 / 365 | 218 / 233 / 240 |
| kurz `züt` | 645 / 679 / 686 | 343 / 388 / 416 | 333 / 356 / 372 | 218 / 243 / 248 |
| kurz `japa` | 274 / 308 / 330 | 12 / 14 / 14 | 14 / 16 / 17 | 14 / 15 / 15 |
| mittel `japan` | 13 / 16 / 17 | 14 / 16 / 18 | 14 / 15 / 16 | 15 / 20 / 20 |
| lang `yokohama` | 15 / 18 / 21 | 17 / 22 / 22 | 17 / 18 / 18 | 16 / 18 / 22 |
| Umlaut `zürich` | 210 / 238 / 286 | 353 / 381 / 392 | 345 / 381 / 383 | 220 / 227 / 229 |
| Umlaut `Zürich` | 284 / 312 / 315 | 904 / 1169 / 1312 | 481 / 531 / 535 | 307 / 332 / 336 |
| selten `qxv` | 289 / 351 / 377 | 98 / 117 / 120 | 94 / 110 / 119 | 87 / 96 / 97 |
| nicht treffend `abcxyz` | 12 / 13 / 13 | 14 / 18 / 19 | 17 / 19 / 19 | 15 / 15 / 16 |

`ANALYZE` macht `ja` und `japa` schnell, weil der Planner dann den Trigram-Index nimmt. `zü`/`zür`/`Zürich` bleiben teuer. `Zürich` wurde nach `ANALYZE` sogar langsamer als ohne Statistik, weil der Plan auf den Populationsscan kippte (EXPLAIN 905 ms).

### 7.2 Klassenüberblick seriell, alle vier Abfragearten, nach ANALYZE

| Klasse | Median der P50 | schlechteste P95 | schlechtestes Max | schlechtester Fall |
| --- | --- | --- | --- | --- |
| sehr kurz | 74 | 366 | 379 | `name`/`zü` |
| kurz | 16 | 388 | 416 | `name`/`züt` |
| mittel/selektiv | 13 | 18 | 21 | `name`/`zurich` |
| lang/selektiv | 14 | 23 | 23 | `exakt`/`yokohama` |
| Umlaute | 24 | 1169 | 1312 | `name`/`Zürich` |
| selten | 54 | 119 | 123 | `exakt`/`qxv` |
| nicht treffend | 12 | 18 | 19 | `name`/`abcxyz` |

Die Länder-Nachzüge blieben in allen Phasen bei etwa 9–30 ms. Der Timeout-Pfad ist die Namens-/Exact-Suche mit Populationssortierung, nicht der Länderfilter.

### 7.3 Parallel, 8 Clients, Namenssuche nach ANALYZE

| Begriff | P50 | P95 | Max |
| --- | --- | --- | --- |
| `ja` | 21 | 27 | 29 |
| `zü` | 1203 | 1368 | 1432 |
| `zür` | 1178 | 1386 | 1408 |
| `züri` | 1272 | 1450 | 1519 |
| `züt` | 1252 | 1404 | 1413 |
| `japa` | 26 | 30 | 32 |
| `qxv` | 399 | 484 | 503 |
| `abcxyz` | 27 | 37 | 41 |

4 Clients, `zü` Name: P50 598 / P95 844 / Max 910.

`MATERIALIZED`, 8 Clients, `zü` Name: P50 1007 / P95 1196 / Max 1212. Besser als Baseline, unter Last aber weiter klar über 1 s, weil der Seq-Scan bleibt.

Stats 1000, 8 Clients, `zü` Name: P50 1485 / P95 1839 / Max 1972. Schlechter als die Default-Statistik.

Eine App-Suche startet `name` und `exakt` parallel. Schon ein Tastendruck kann zwei teure Populationsscans erzeugen. Tippen von `zü` → `zür` → `züri` erzeugt überlappende Bursts.

### 7.4 Timeout-Probe 3 s

Seriell, nach dem Messlauf: keine `57014`. 8 parallele Baseline-Namenssuchen `zü`: 0 Timeouts, P50 1281 / P95 1494 / Max 1536 ms.

Lokal also **kein** nachgestellter 3-s-Abbruch. Die Planform und die ~207k Tupel/Scan stimmen mit P0 überein. Die Production-Dauer von ~3.0–3.1 s ist mit grösserer Relation, kälterem Cache, RLS/PostgREST und überlappenden Tipp-Bursts vereinbar, hier aber nicht als Timeout-Ereignis bewiesen.

## 8. Ursachen trennen

| Faktor | Befund | Gewicht |
| --- | --- | --- |
| Index / Planner | `ORDER BY population … LIMIT 40` lässt den Planner `places_population_id_idx` wählen. Bei &lt;40 Treffern voller Heap-Walk, ~130k Buffer-Hits statt ~6k beim Seq-Scan. | Hauptursache |
| Selektivität | 2 Zeichen und gefaltete Präfixe `zu%`/`zur%` sind wenig selektiv; Exact/Keyword mit `%zu%` ebenso. Trigram-GIN greift dann oft nicht. | Hauptverstärker |
| Query-Form der App | Umlautfaltung ist fachlich gewollt, erzeugt aber genau die kurzen ASCII-Muster. `LIMIT 40` plus Populationssortierung ist die bestehende Sortierlogik der Kandidatenmenge. | Auslöser der Planwahl |
| Statistik | Ohne `ANALYZE` sind fast alle kurzen Scans teuer, auch `ja`. Nach `ANALYZE` wird `ja` billig, `zü`/`Zürich` nicht. Stats 1000 hilft nicht zuverlässig. | Teilursache nach Load/Import, nicht die Restursache |
| Parallelität | 8 Clients vervielfachen die Latenz der teuren Scans auf ~1.2–1.5 s lokal, Stats 1000 bis ~2.0 s. Erklärt Timeout-Nähe unter Tipp-Last, erzeugt den Scan aber nicht allein. | Verstärker |
| Fehlender Trigram-Index | Die GIN-Indexe sind vorhanden und werden bei `ja`, `japa`, `japan`, `zürich`-Keywords genutzt. | nicht die Ursache |

## 9. Ergebnis-Äquivalenz

56 Paare Baseline vs. `MATERIALIZED`: **0 Abweichungen**. Gleiche `id`-Menge und gleiche Reihenfolge `population DESC NULLS LAST, id ASC`.

Die Variante ändert die Kandidatenmenge und die Sortierung nicht. Sie ändert nur, dass zuerst gefiltert und danach sortiert wird.

Nicht geprüft als Produktänderung: andere Ranking-Logik in `orteOrdnen`, andere Limits, andere Rollenfilter.

## 10. Minimaler Folgeauftrag

Kein Produktfix in diesem Slice.

Empfohlener nächster Auftrag, erst nach TL-Entscheid:

**PLACES-P2 – Read-only Planbestätigung und ein begrenzter Query-Form-Kandidat**

1. Nur mit eigener Freigabe: read-only `EXPLAIN` der rekonstruierten `zü`/`Zürich`-SQL auf der betroffenen Umgebung. Kein Write, kein `ANALYZE` dort ohne Gate.
2. Falls derselbe Populationsscan sichtbar ist: ein eigener Produkt-Slice nur für die Query-Form, z. B. Filter materialisieren oder den Planner daran hindern, den Populationsindex als Suchzugriff zu nehmen. Ergebnis-Äquivalenz und unveränderte Sortierung `population DESC NULLS LAST, id` sind Pflicht.
3. Separat prüfen, nicht stillschweigend mischen: ob die Umlautfaltung für 2-Zeichen-Eingaben die kurzen ASCII-Präfixe `zu`/`zur` schon in der Datenbank braucht, oder ob die Datenbank nur die Originalform suchen und die Faltung im Ranking bleiben kann. Das wäre eine Suchsemantik-Frage und braucht einen eigenen Entscheid.
4. `statement_timeout` nicht als erste Massnahme erhöhen.
5. Kein neuer Index und keine Production-Migration in P2, solange die Query-Form den Scan erklärt.
6. Nach Katalogimport `ANALYZE public.places` als Betriebscheck vormerken; das allein schliesst P1 nicht.

P1 selbst bleibt: Diagnose abgeschlossen, Korrektur nicht begonnen.

## 11. Artefakte

Pfad: `/opt/cursor/artifacts/places-suche-p1/`

- `summary.json`, `summary-serial.csv`
- `latency-ohne_analyze.csv`, `latency-nach_analyze.csv`, `latency-stats_1000.csv`, `latency-materialized.csv`
- `explain/*.txt`
- `equivalence.json`
- `timeout-probe-3s.json`, `timeout-parallel-3s.json`
- `catalog-before-analyze.json`, `catalog-after-analyze.json`
- `index-usage-after-workload.json`
- `logs/run-diagnosis.txt`, `logs/postgres.log`
- `SHA256SUMS`

## 12. Offene Punkte

- Production-`EXPLAIN` fehlt, absichtlich.
- Lokale 3-s-Timeouts traten nicht auf.
- PostgREST-/RLS-Overhead ist nicht gemessen.
- Synthetische Byte-Grösse liegt unter dem P0-Productionwert.
- Nächster Schritt: TL-Review dieses Drafts. Kein Ready, kein Merge, keine Produktkorrektur.
