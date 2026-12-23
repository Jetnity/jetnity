# Official Truth Österreich V2 – Handoff

Stand: 23.12.2026  
Status: **RESEARCH_ONLY / Draft / keine Produktaktivierung**  
Basis: Ausgang `main` `6ad673ce9df08c262633e7117b5a3de60f749e7b`. Nach Merge von #1365 ist `main` `d8440b6868089dd09facb7899cdc7ff50251f63d`.

## Was V2 leistet

Die drei Dezember-Quellen sind erneut abgerufen und fachlich requalifiziert. Ein versionierter Methoden-Nachfolger Rev. 3 und ein vorbereitetes Besucherpaket liegen bereit. Historische November-Pins, V1-Belege und der bestehende Owner+AAL2-Pfad bleiben unverändert.

## Quellenabruf

Tatsächlicher Abruf: `2026-12-23T16:09:06.051Z`. Zweiter Abruf `2026-12-23T16:09:16.958Z` bestätigte identische SHA-256. Die Hashes sind dieselben wie beim V1-Abruf `2026-12-23T14:50:54.759Z`. BMI `Last-Modified` wechselte von `13:30:22 GMT` auf `15:26:13 GMT`, ohne Hashänderung.

| Quelle | Bytes | SHA-256 | Gegen November-Pin |
| --- | ---: | --- | --- |
| BMI Grenzkontrolle | 91655 | `6d47d0c66def2a636b6fb6d3f07011476364a667068770b047426134386a4eb8` | changed, gleiche Bytezahl |
| BMI Visamatrix, Stand 2. Dezember 2026 | 499104 | `987dcc9513a7cac0d59a6f1a6f8738fafd81e334cc152b2a2b5b782f17084fbb` | changed, zuvor 498415 / Stand 6.11.2026 |
| BMEIA Bern | 172428 | `3393b2e24e41e1090324982ec42db99bc137c03f7f6fabd918abb9a72fda77b3` | changed, gleiche Bytezahl |

Originalbytes: `docs/evidence/official-truth-at-ch-product-v2/originals/december-2026/`.

## November gegen Dezember

Die November-BMI-Originale wurden aus dem Internet Archive wiederhergestellt. Ihre SHA-256 stimmen mit den November-Pins überein.

- BMI Grenzkontrolle: 22 HTML-Zeilen geändert. Mailto-Schreibweise und SIAK-Slider. Der Schweizer Visumsabsatz ist wortgleich.
- BMI Visamatrix: redaktioneller Stand wechselt auf 2. Dezember 2026. Die Zeile Schweiz bleibt EU-Freizügigkeit. Ausserhalb dieses Slice ändert sich die usbekische Diplomatenpass-Regel. Die neue Edition verlangt trotzdem eine neue Quellenbindung.
- BMEIA Bern: Dezember-Original liegt vor. November-Originalbytes wurden nicht wiederhergestellt. Der Hash weicht von beiden November-Pins ab. Die aktuellen Schweizer Passagen sind vorhanden.

Keine stillschweigende Pin-Ersetzung. Rev. 2 und V1 bleiben unverändert.

## Besucherpaket

Vorbereitet, nicht freigegeben:

- Aussage: Schweizer Staatsangehörige mit gültigem Schweizer Reisepass benötigen für die direkte touristische Einreise nach Österreich und einen Aufenthalt bis drei Monate kein Visum.
- Quellen: die drei amtlichen URLs.
- Prüfdatum: `2026-12-23T16:09:06.051Z`.
- Geltungshinweis: `AT_CH_PRODUCT_V2_VALIDITY_NOTICE`.

Positive Ausspielung nur im Test `positive visitor package is shown only in the isolated synthetic harness`. Der produktionsnahe Vertrag exportiert keine synthetische Positivfunktion. Production hat keinen Verbraucher dafür.

## Guard

`evaluateAtChProductV2()` veröffentlicht nie. `APPROVED_COPY` bleibt `null`. `getAtHumanRelease()` bleibt bei Rev. 2. Die V1-Nicht-Dev-Sperre bleibt. Methodenfreigabe ist keine Produktfreigabe.

## Nicht ausgeführt

Production-Read, DB, Migration, Visitor-Flag, Owner-Klick, Deploy, Ready, Merge, ETIAS, andere Pässe, Transit, längere Aufenthalte.

## CI

Main-CI auf `6ad673ce9`: Run `51377270330`, CI #5225, SUCCESS. Core 11622 Tests, 11620 PASS, 0 FAIL, 2 SKIP.

CI auf `c1a838921fac9059017dfc66a3432844976fa44d`: Run `51379045996`, CI #5227, 14/14 SUCCESS. Core 11632 Tests, 11630 PASS, 0 FAIL, 2 SKIP. V2-Tests `ok 1171`–`ok 1177` und Rev.-3-Tests `ok 1209`–`ok 1211` PASS. Vercel Ready. Diese CI gilt nur für `c1a838921`.

CI auf `5e6c9e82fbe4da093dd00d5e9fa6632be26e947e`: Run `51386798439`, CI #5229, 14/14 SUCCESS. Core 11632 Tests, 11630 PASS, 0 FAIL, 2 SKIP. Diese CI gilt nur für `5e6c9e82f`.

Nach Merge von #1365 ist `main` `d8440b686`. Main-CI auf `d8440b686`: Run `51391522243`, CI #5230, SUCCESS. Core 11696 Tests, 11694 PASS, 0 FAIL, 2 SKIP.

CI auf Merge-Head `a1bdb17681cc86aba26214d0ef528d9132670be8`: Run `51392509747`, CI #5232, 14/14 SUCCESS. Core 11706 Tests, 11704 PASS, 0 FAIL, 2 SKIP. V2-Tests `ok 1171`–`ok 1177` und Rev.-3-Tests `ok 1209`–`ok 1211` PASS. Vercel `HcfpcR65c6FDmbcJdbyE3AyLWtbt` Ready. Diese CI gilt nur für `a1bdb1768`. Der Dokumentations-Head braucht eine eigene Pflicht-CI.

## ATV2-F1

`presentAtChProductV2IsolatedSynthetic()` ist aus dem produktionsnahen Vertrag entfernt. Die positive synthetische Ausspielung bleibt nur im Test. Kein Production-Import und kein Runtime-Verbraucher greift darauf zu.

## Nächster Schritt

Pflicht-CI auf dem ATV2-F1-Korrektur-Head, danach unabhängige Exact-Head-TL-Nachabnahme durch «Jetnity Hauptplan 112». [Aktivierungspfad](OFFICIAL_TRUTH_AT_CH_PRODUCT_V2_ACTIVATION_PATH_2026-12-23.md). [Owner-Anleitung](OFFICIAL_TRUTH_AT_CH_PRODUCT_V2_OWNER_AAL2_RELEASE_2026-12-23.md). Kein Ready, kein Merge. Keine nachträglichen CI-Dokumentationscommits.
