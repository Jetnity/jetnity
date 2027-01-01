# TW9-FLAKE-D0 – Rückkehrkorrektur Browser-Test

Stand: 26.12.2026  
Auftrag: verbindlicher TL-Diagnoseauftrag aus «Jetnity Arbeitsplan Update 14»  
Art: unabhängige Diagnose. Keine Produkt- oder Testkorrektur.  
Branch: `diagnose/tw9-route-hinweise-flake-d0-20261226`  
Kein Ready, kein Merge, kein Deploy. CHF 0. Keine Provideraufrufe.

`lib/trips/trip-audit-v1/route-hinweise-browser.test.ts`, `components/trips/TripWorkspace.tsx`, `components/layout/BackToTop.tsx`, `app/`, `components/`, `lib/`, `docs/ACTIVE_WORK_STATUS.md` und CI-Workflows bleiben unverändert.

## 1. Exact-Head und Basis

| Referenz | Wert |
| --- | --- |
| Diagnosebasis `main` | `c9016ecb13e7fce73e254a50da6b67cff2f63bb1` |
| Tree `main` | `7c7019d9f466992f87208a01b3ea61a409d28784` |
| Merge | PR [#1387](https://github.com/Jetnity/jetnity/pull/1387), 26.12.2026 |
| Pre-Overhaul | `f7a7fdff8898c8856a791647a940e0ff7efb09ab` |
| Main-CI nach #1387 | [#5354](https://github.com/Jetnity/jetnity/actions/runs/51868781813), SUCCESS |
| Beobachteter Fehlschlag | CI [#5356](https://github.com/Jetnity/jetnity/actions/runs/51882562109), PR [#1391](https://github.com/Jetnity/jetnity/pull/1391), Job `160405139848` |
| Testblob `main` | `8809b73a11d9b74d8112c93a00faf1c677215324` |
| Testblob Pre-Overhaul | `34043fe2eb2759cf77c2a8d257165dfbc9f3d7c0` |

CI #5356, Test «Rückkehrkorrektur endet bei zu kleinem Sichtband ohne 1-px-Oszillation»:

```
duration_ms: 2877.003248
Expected values to be strictly equal:
1 !== 0
rueckkehrAbschlussNachweisen (.../route-hinweise-browser.test.ts:1090:10)
```

Zeile 1090 ist `assert.equal(lage.holdRaf, 0)`. Der Folgetest «390 × 140 und 200 %» und die Positivkontrolle waren in demselben Lauf PASS. Auszug: `scripts/tw9-route-hinweise-flake-d0/evidence/ci-5356-job-160405139848-auszug.txt`.

Lokale Umgebung: Node `v22.24.0`, Playwright Chromium `140.0.7339.16`, siehe `evidence/umgebung.txt`.

## 2. Was PR #1387 an diesem Pfad geändert hat

Read-only `git diff` / `git show` gegen `f7a7fdff8898c8856a791647a940e0ff7efb09ab`.

### Produkt-Rückkehrkorrektur unverändert

Die Hold-Schleife in `components/trips/TripWorkspace.tsx` ist byte-identisch:

| Block | SHA-256 Pre-Overhaul = `main` |
| --- | --- |
| `RUECKKEHR_*` und `rueckkehrKnopf*` | `e31780ccd6b3261cf95ba78d08c287872520907511ad825e06ee2113887c4317` |
| `rueckkehrSichtHalten` | `8cec02f0b2c46629c662d58d3a50d24de467339d33881c16723c481c1756aaa5` |

`components/layout/BackToTop.tsx` ist gegenüber Pre-Overhaul unverändert.

### Testdatei angepasst, Hold-Zähler unverändert

PR #1387 hat die Browserprüfung an die neue Übersicht («Als Nächstes», andere Beschriftungen, Fixtures 2027) gezogen. Für den fehlgeschlagenen Fall ist die wirksame Änderung der Viewport:

```
- oeffnenRueckkehr(reise, 1280, 120, 100, zurueckhalten)
+ oeffnenRueckkehr(reise, 1280, 112, 100, zurueckhalten)
```

Commit `26614bdb23f00251a0d1e25097afb4b482b7d514`. Der Zähler `holdRaf` und die Assertion `holdRaf === 0` in Zeile 1090 blieben. Patch: `evidence/test-diff-pre-vs-main.patch`.

Warum 112: Headerhöhe bleibt 73 CSS-px. Der Rückkehrknopf ist nach dem Overhaul 44 CSS-px hoch, vorher 62 CSS-px. Bei 1280×120 ist das Band `120 − 73 = 47` und der 44-px-Knopf vollständig sichtbar. Die Geometrieprüfung verlangt `hoehe > band` und `voll === false`. Bei 1280×112 ist das Band 39, der Knopf 44, `sichtbar` 39.30, `top` 72.70, `|top − oben| = 0.30`.

## 3. Reproduktionsprotokoll

Befehl Originaltest, unverändert:

```
node --import ./scripts/server-only-test-register.mjs --import tsx --test \
  --test-name-pattern='Rückkehrkorrektur endet bei zu kleinem Sichtband ohne 1-px-Oszillation' \
  lib/trips/trip-audit-v1/route-hinweise-browser.test.ts
```

Wiederholung: `scripts/tw9-route-hinweise-flake-d0/wiederholen.mjs`.

| Serie | Stand | Läufe | PASS | FAIL | Signatur |
| --- | --- | --- | --- | --- | --- |
| Isoliert, aktuell | `main` `c9016ecb1` | 20 | 9 | 11 | immer `1 !== 0` in Zeile 1090 |
| Parallel 4 | `main` `c9016ecb1` | 8 | 6 | 2 | dieselbe Assertion |
| Isoliert, Pre-Overhaul | `f7a7fdff8`, Viewport 120 | 10 | 10 | 0 | — |
| Sonde Geometrie/Scroll | `main`, 112 und 120 | 48 | 48 Hold-Ende | 0 | `wechsel=0`, `maxDelta=0` |
| Originalnah mit Frame-Quelle | `main` | 12 | 11 | 1 | `holdRaf=1`, Quelle BackToTop |

Isolierte FAIL-Läufe dauerten 11.2–12.6 s, PASS-Läufe 29.1–30.3 s. Der Test enthält zwei Fälle (`scrollend` zugestellt / zurückgehalten) und nach Erfolg je 8 s Ruhebeobachtung. Die lokale FAIL-Dauer entspricht: erster Fall PASS inklusive 8 s, zweiter Fall Abbruch an `holdRaf`. CI #5356 brach nach 2877 ms ab, also schon im ersten Fall. Beide Iterationen können denselben Sofortwert `holdRaf=1` liefern.

Rohdaten: `evidence/original-isoliert-*`, `evidence/original-parallel4-*`, `evidence/pre-overhaul-isoliert-*`.

## 4. Gemessene Werte auf unverändertem `main`

Nach Ende von `data-rueckkehr-sicht-halten` bei 1280×112, 24 Sondenläufe je Scrollend-Variante in der ersten Sonde plus Folgemessungen:

| Grösse | Wert |
| --- | --- |
| Header | sticky, `bottom=73` |
| Sichtband | `oben=73`, `unten=112`, `band=39` |
| Knopf | `hoehe=44`, `top=72.703125`, `sichtbar=39.296875`, `voll=false` |
| Bestlage | `|72.703125 − 73| = 0.296875 ≤ 1` |
| `scrollY` nach Halt | `2433` |
| Scrollfolge während Rückkehr | `…, 194, 2433, 2435, 2433` |
| 1-px-Oszillation nach Halt | nicht beobachtet, `wechsel=0` über 1600 ms |
| Hold-Dauer ohne zurückgehaltenes `scrollend` | typisch 21–37 ms |
| Hold-Dauer mit zurückgehaltenem `scrollend` | typisch 188–201 ms |
| Originalnah-FAIL | Hold-Dauer 3 ms, `holdRaf=1`, ein Frame später `holdRaf=0`, `y` weiter `2433` |

Bei 1280×120 auf `main`: Band 47, Knopf 44, `voll=true`. Der Testfall «zu kleines Sichtband» wäre dort geometrisch nicht mehr erfüllt.

Pre-Overhaul bei 1280×120: Knopfhöhe 62, Band 47, `voll=false`, `top=73.0625`. Der alte Viewport erfüllte die Überhöhenbedingung.

BackToTop bei 1280×112 nach derselben Rückkehr: fixer Knopf «Nach oben» `top=52`, `right=1256`, Rückkehrknopf `right=1215`. Die Rechtecke schneiden sich. Am fokussierten Rückkehrknopf lief eine `CSSTransition`. Bei 1280×960 lief zum Messzeitpunkt keine solche Transition; «Nach oben» war sichtbar und lag bei `top=900`. Rohdaten: `evidence/backtotop-lage.json`.

## 5. Ursachenbewertung

### Keine nachgewiesene 1-px-Oszillation der Rückkehrkorrektur

Die Produktkorrektur setzt bei Überhöhe ein ganzzahliges Scrollziel und wiederholt dasselbe Ziel nicht (`TripWorkspace.tsx` Zeilen 228–237). Nach Hold-Ende blieb `scrollY` in allen Sondenläufen stabil. Die kurze Folge `2433 → 2435 → 2433` liegt in der Rückkehrphase vor dem Hold-Ende und endet auf demselben Wert. Ein weiterlaufendes 1-px-Kippen nach Abschluss ist nicht gemessen.

Die Hold-Implementierung selbst ist gegenüber Pre-Overhaul unverändert. `beenden()` bricht den Korrekturframe ab und entfernt den Haltemarker (`TripWorkspace.tsx` Zeilen 803–816).

### Der Fehlschlag ist ein stehengebliebener Fremdframe im Testzähler

`holdRaf` zählt **jeden** `requestAnimationFrame`, der angefordert wird, solange `[data-rueckkehr-sicht-halten]` gesetzt ist (`route-hinweise-browser.test.ts` Zeilen 975–984). Die Assertion verlangt unmittelbar nach Verschwinden des Markers `holdRaf === 0` (Zeile 1090).

Im originalnahen FAIL #1 war der offene Frame:

```
() => {
  folgen2 = 0;
  lesen3();
  const aktiv = document.activeElement;
  if (aktiv instanceof HTMLElement && fokusIstFremd(aktiv) && animationLaeuft(aktiv)) {
    folgen2 = window.requestAnimation
```

Das ist `konturFolgen` in `components/layout/BackToTop.tsx` Zeilen 203–213, nicht `tick` / `planen` der Rückkehrkorrektur. Ein Frame später war `holdRaf=0`, `scrollY` unverändert `2433`. Der Rückkehrknopf blieb fokussiert, die Bestlage blieb erhalten.

Ablauf:

1. Browser-Zurück fokussiert den Auditknopf. Dessen Fokuskontur startet eine CSS-Transition.
2. `BackToTop` folgt der laufenden Kontur per `requestAnimationFrame`, solange `animationLaeuft(aktiv)` gilt.
3. Gleichzeitig setzt die Rückkehrkorrektur den Haltemarker. Der Test zählt den BackToTop-Frame als `holdRaf`.
4. Die Korrektur endet, oft nach wenigen Millisekunden. Der BackToTop-Frame kann dann noch ausstehen.
5. Die Sofortassertion sieht `1 !== 0`, obwohl kein Korrekturframe und keine Scrollschleife mehr aktiv ist.

Das ist ein Test-Synchronisations- und Zurechnungsfehler unter dem nach dem Overhaul engeren 112-px-Sichtband. Eine UI-Regression der Rückkehrkorrektur, insbesondere eine 1-px-Oszillationsschleife, ist durch diese Messungen nicht belegt.

Warum Pre-Overhaul 10/10 PASS blieb: anderer Knopf, Viewport 120, andere Überdeckung. Warum `main` flake: Viewport 112, 44-px-Knopf, laufende Fokustransition, Überdeckung mit «Nach oben». Der Zähler unterscheidet Korrekturframes nicht von fremden Frames.

Last/Parallelität ist nicht die alleinige Ursache: isoliert 11/20 FAIL, parallel 2/8 FAIL, CI einmal FAIL und der Main-Lauf SUCCESS. Der Fehler hängt am Sofortzeitpunkt nach Hold-Ende.

## 6. Minimaler Korrekturvorschlag

Nur Vorschlag für einen späteren eigenen Schreibkorridor. Hier nicht angewendet.

**Empfohlen, Testseite, kleinste saubere Änderung:** `holdRaf` nur für Frames der Rückkehrkorrektur zählen, nicht für jeden Frame während des Markers. Praktisch: in `oeffnenRueckkehr` den Zähler an Frames binden, die `rueckkehrSichtHalten` selbst anfordert, oder nach Hold-Ende höchstens die bereits laufende Korrektur abrechnen und fremde Frames wie `BackToTop.konturFolgen` nicht als Korrekturrest werten.

Die fachlichen Prüfungen bleiben: Haltemarker weg, Fokusidentität, Bestlage, Listenerzahl, `scrollY`-Ruhe über 8 s, keine gelockerte Geometrie, kein Skip, kein höheres Timeout.

**Nicht empfohlen als erste Korrektur:** Produktänderung an `rueckkehrSichtHalten`. Die Schleife ist unverändert und in den Messungen nach Hold-Ende ruhig.

**Optional später, eigener Produktkorridor:** `BackToTop.konturFolgen` nur solange messen, wie die Überdeckung fachlich nötig ist. Das wäre eine eigene Fokus-/Kollisionsarbeit und nicht der minimale Fix dieses Flakes.

## 7. Evidence

Verzeichnis: `scripts/tw9-route-hinweise-flake-d0/evidence/`  
Integrität: `SHA256SUMS`, Prüfung mit `sha256sum -c SHA256SUMS`.

Wiederholung:

```
TW9_FLAKE_LAEUFE=20 node scripts/tw9-route-hinweise-flake-d0/wiederholen.mjs
node --import ./scripts/server-only-test-register.mjs --import tsx scripts/tw9-route-hinweise-flake-d0/original-nah.ts
```

## 8. STOP

Diagnose abgeschlossen. Unabhängige TL-Abnahme durch «Jetnity Arbeitsplan Update 14».  
Kein Ready. Kein Merge. Kein Deploy. Keine Produkt- oder Testkorrektur in diesem Auftrag.
