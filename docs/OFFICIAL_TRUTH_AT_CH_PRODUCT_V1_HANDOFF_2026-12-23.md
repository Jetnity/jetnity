# Official Truth Österreich V1 – Handoff

Stand: 23.12.2026  
Status: **RESEARCH_ONLY / Draft / keine Produktaktivierung**  
Basis: `main` `8ff95ca891469f666b595944a6407e22a2d6bad2`

## Bestand auf main

- Öffentliche `/einreise` zeigt Österreich ohne Besucherfreigabe nur die geschlossene 6+4-Übersicht.
- `APPROVED_COPY` bleibt `null`. Production-Besuchertext ist unfreigegeben.
- Owner+AAL2 bleibt der bestehende Methodenpfad `MethodAuthorityPanel` mit `JETNITY_OFFICIAL_AT_PRODUCTION_METHOD_OWNER_V2`.
- Importseite `/admin/official-truth/import` bleibt der bestehende CH→DE-Quellenlauf.
- Der CH→AT-Methodenkandidat Rev. 2 bleibt `NOT_APPROVED` und behält die November-Pins.

## Fachliche Prüfung 23.12.2026

Tatsächlicher Abruf: `2026-12-23T14:50:54.759Z`. Zweiter Abruf derselben drei Kernquellen bestätigte identische SHA-256.

| Quelle | Bytes | SHA-256 | Gegen November-Pin |
| --- | ---: | --- | --- |
| BMI Grenzkontrolle | 91655 | `6d47d0c66def2a636b6fb6d3f07011476364a667068770b047426134386a4eb8` | changed, gleiche Bytezahl |
| BMI Visamatrix, Stand 2. Dezember 2026 | 499104 | `987dcc9513a7cac0d59a6f1a6f8738fafd81e334cc152b2a2b5b782f17084fbb` | changed, zuvor 498415 / Stand 6.11.2026 |
| BMEIA Bern | 172428 | `3393b2e24e41e1090324982ec42db99bc137c03f7f6fabd918abb9a72fda77b3` | changed, gleiche Bytezahl |

Aktuelle Primäraussagen, nur als Forschungszitat:

- Schweizer Staatsangehörige sind freizügigkeitsberechtigt und brauchen für die Einreise nach Österreich kein Visum.
- BMI-Matrixzeile Schweiz: EU-Freizügigkeit.
- BMEIA Bern: Schweizer brauchen kein Visum; Reisepass oder Personalausweis, am Ausreisetag noch gültig.
- Aufenthalt bis drei Monate ohne weitere Voraussetzungen; Drittstaatsregeln zu Reisezweck, Mitteln und 90/180 gelten nicht.
- Dieser Slice bleibt auf den Schweizer Reisepass begrenzt. Personalausweis ist amtlich genannt, aber nicht Teil dieses PO-Scopes.

Keine dieser Aussagen ist eine Kundenauskunft oder eine rechtliche Freigabe.

## Guard

Die November-Pins der bestehenden Methode stimmen nicht mehr mit den aktuellen Originalen. Deshalb bleibt jede positive Produktantwort geschlossen. Zusätzlich bleiben `APPROVED_COPY = null`, fehlende Owner+AAL2-Produktfreigabe und `RESEARCH_ONLY` wirksam.

`evaluateAtChProductV1()` veröffentlicht nie. Fehlende, abgelaufene, widersprüchliche, umfangsfremde, typfehlerhafte oder nicht freigegebene Evidenz bleibt `unavailable`.

`atChProductV1CustomerPublicationAllowed()` bleibt in diesem Paket `false`. Der Guard setzt keine künstliche Owner+AAL2- oder Approved-Copy-Freigabe und verwendet das historische Quellenprüfdatum nicht als aktuelle Prüfzeit.

Die zusätzliche Sperre in `/api/readiness/at-visa` gilt für den gesamten Nicht-Dev-Österreich-Pfad. Sie ist nicht auf Schweizer Reisepässe begrenzt und öffnet keine bestehende Sperre.

## Nicht ausgeführt

Production, DB, Migration, Visitor-Flag, Owner-Klick, Deploy, Ready, Merge, Workspace, Q1.1, F6-C.

EU-ETIAS-Originalbytes: `NOT_RUN` nach HTTP 426. BMI-ETIAS und die EU-Lesefassung widersprechen sich beim genannten Entgelt (7 Euro gegenüber 20 Euro). ETIAS bleibt ausserhalb dieses Schweizer Pass-Slice und unveröffentlicht.

## Nächster Schritt

Unabhängige Exact-Head-TL-Abnahme durch «Jetnity Hauptplan 112». Danach nur mit gesonderter Quellenrequalifikation und Owner+AAL2-Produktfreigabe. Kein Ready, kein Merge.
