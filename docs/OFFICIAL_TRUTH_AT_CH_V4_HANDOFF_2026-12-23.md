# Official Truth Österreich V4 – Owner-Auswahl Rev. 3 und Quellen-Nachfolger V10 (23.12.2026)

**DRAFT / RESEARCH_ONLY / SQL `CANDIDATE / UNAPPLIED`.** Auftrag: «VERBINDLICHER TL-UMSETZUNGSAUFTRAG – OFFICIAL TRUTH ÖSTERREICH V4». Unabhängige Abnahme: «Jetnity Hauptplan 112». Basis `main` `4e453465a2de4fe8b6f0cdf5a18e776a8ed663b2`, Branch `cursor/official-truth-at-ch-v4-526b`.

Kein Ready, kein Merge, kein Deploy, keine Production-Abfrage, keine DB-, Auth-, RLS- oder ENV-Änderung, CHF 0. `APPROVED_COPY` bleibt `null`, die V1-Publikationssperre und das Besucherflag bleiben unverändert, Incident 109 bleibt HOLD.

## V4-A: Owner-Auswahl für Rev. 3

`at-human-release.ts` enthält eine eigene Auswahl `hmr1_4776cb96908ee132d88bfb45ae703293` für `AT_CH_METHOD_V3_CANDIDATE`. Der bestehende Owner+AAL2- und MA1-Pfad bleibt.

- Die Auswahl hängt am serverseitigen Flag `JETNITY_OFFICIAL_AT_PRODUCTION_METHOD_OWNER_V3`. Das Flag ist nirgends gesetzt. Fehlt es, gilt der bisherige Pfad. Jeder andere Wert als exakt `enabled` mit allen Production-Bindungen wird abgelehnt, ohne Rückfall auf Rev. 2.
- `observedProductionV3Predecessor` ist `null`. Solange dort kein geprüfter Production-Head mit Epoch steht, bleibt die Auswahl auch mit gesetztem Flag geschlossen.
- Der Vorgänger muss Revision 2 mit exakten Rev.-2-Digests sein.
- Anzeigezeitraum 2026-12-23 bis 2027-12-23 (Ende exklusiv) ist ein **Vorschlag**, kein Entscheid. Dasselbe Enddatum begrenzt `renew_ch_v4`.

## V4-B: Abgleich mit dem Production-Kataloginventar

Das Inventar belegt Relationen, Spalten und Signaturen. Es belegt keine Zeilen, keine Funktionskörper und keinen Stand von Unsplash V9.

| Bedarf | Vorhanden | Ergebnis |
| --- | --- | --- |
| Dezember-Originalbytes | `ch_source_http_bodies_v3` ist inhaltsadressiert | Wiederverwendet. Ob die drei Dezember-Fassungen archiviert sind, liest erst der Preflight. |
| Quellenqualifikation | `ch_source_qualifications_v3` ist per CHECK an November gebunden | Neu `ch_source_qualifications_v4` |
| Quellen-Owner-Entscheid | `ch_source_owner_decisions_v3` ist an November und Rev. 2 gebunden | Neu `ch_source_owner_decisions_v4` mit zwei Owner-Funktionen |
| Methode Rev. 3 | `heads_v1`, `revisions_v1`, Stage- und Approve-Funktion sind generisch | Kein SQL. Neu nur der Leser `source_method_ch_v4()`. |
| Fakten und Publikation | `ch_visa_facts_v3`, `ch_visa_publication_v3` sind an Rev. 2, Epoch 2 gebunden | Neu `ch_renewal_go_v4`, `ch_visa_facts_v4`, `ch_visa_publication_v4` |
| Rücknahme | `ch_stage3_renewal_hold_v1` | Wiederverwendet |
| BG1-Schutz | `bg1_prod_ch_at_stage3_v8` | Neu `bg1_prod_ch_at_source_v10` auf V8 |

Paket: `scripts/db/official-truth-at-source-v4/`, gebaut von `assemble.mjs`, Hashes in `PACKAGE-MANIFEST.json`.

- November-Pins, CHECK-Bindungen, Rev. 2, V1- bis V3-Fakten, Cron und die V3-Tabellen bleiben unverändert. Ein Vergleich vor und nach der Installation bricht bei jeder Abweichung ab.
- Eine vorhandene Funktion ausserhalb des Guards wird ersetzt: `public.jetnity_source_bound_at_visa_v1` liest danach das leere V4-Publikationsjournal. Signatur, Rechte und Antwort `unavailable` bleiben.
- Vier Guard-Funktionen werden um V10 erweitert. Alle historischen Prüfungen bleiben. Nach der Installation bleibt BG1 geschlossen, bis ein natürlicher Vollbeweis läuft.
- Die Epoch wird immer live gelesen und steht nirgends als Zahl.
- Der Installer bricht ab, wenn V8 fehlt, V7, V9, V10 oder ein unbekannter Nachfolger existiert, BG1 nicht aktuell ist, der V8-Katalogdigest nicht frisch gesetzt wurde, ein Funktionskörper abweicht, ein Hold oder eine V3-Freigabe besteht oder ein Dezember-Original im Archiv fehlt.

Dezember-Quellendigest `12dd861251695a5f69cf49cd388b8e10a1ba0fda8c45e581e45d775f89bc9a41`. Methode `714040d9d3d212af5be98b0a291a685bba9c9d6a402a66d02961dd56e720c6b0`, Paket `608a63e7f6969d943aa7f76ef5ed1c23364f95e991d5dbe57c559720be9043da`.

## Quellenfrische (ATV4-F1)

Rev. 3 bindet `primaryMaxAgeSeconds` an 3600. Diese Grenze gilt im ganzen Paket: Quellen-Owner-Entscheid, Erneuerung, Fakt, privater und veröffentlichter Lesepfad.

- Das Alter zählt ab `requested_at`, nicht ab `observed_at`. `observed_at` ist der Sammelzeitpunkt und liegt bis zu 6 Minuten 10 Sekunden später. `sourceCheckedAt` ist deshalb der früheste Abrufauftrag der Charge.
- Gültig ist ein Alter unter 3600 Sekunden. Exakt 3600 Sekunden ist abgelaufen.
- Die 6 Minuten 10 Sekunden bleiben nur eine technische Toleranz für die Sammlung. Sie verlängern die Gültigkeit nicht.
- Eine Quelle gilt höchstens bis 3600 Sekunden nach dem Abruf und zusätzlich nur, solange ihre Charge die jüngste ist. Kurze Lücken ohne Auskunft sind deshalb möglich. Ob der bestehende Takt reicht, ist vor der Aktivierung zu prüfen.
- Die ältere, an Rev. 2 gebundene V3-Kette und `at-visitor-display.ts` rechnen weiter mit 70 Minuten. Sie sind historisch und hier unverändert.

## Scope-Bindung (ATV4-F2)

Scope: Schweizer Staatsangehörigkeit, gültiger Schweizer Reisepass, direkte Einreise, touristischer Kurzaufenthalt bis drei Monate, nur Visum.

| Ebene | Stand |
| --- | --- |
| Methodenpaket Rev. 3 | Gebunden. `stay` und `purpose` stehen im Paket, dessen Digest SQL und Owner-Auswahl exakt verlangen. |
| Quellenqualifikation, Owner-Entscheid, Fakt | Gebunden. `semantic_scope` ist per CHECK `CH_AT_VALID_SWISS_PASSPORT_DIRECT_ENTRY_TOURIST_UP_TO_THREE_MONTHS_VISA_ONLY`. |
| SQL-Antwort | Benannt. `semanticScope` steht in der Antwort. Die Funktion kennt nur die Staatsangehörigkeit und kann Zweck und Dauer nicht prüfen. |
| Web-Anfrage und Anzeige | **Fehlt.** Die Anfrage hat kein Feld für Zweck oder Dauer. Der bestehende positive Text nennt beides nicht. |

Die Runtime-Durchsetzung ist damit eine **zwingende Aktivierungsvoraussetzung**, siehe Punkt 8. Bis dahin lehnt der Web-Decoder jede V4-Antwort ab. Der öffentliche Scope ist nicht erweitert.

## V4-C: V7-Marker

`official_v3_guard_private.bg1_prod_ch_at_source_rollback_v7` ist **erwartungsgemäss abwesend**. Keine Installation und keine Wiederherstellung.

- Nur `scripts/db/official-truth-at-source-v3/production-v3-v7.APPEND-ONLY-EMERGENCY-ROLLBACK.sql` legt ihn an. Das ist der Notfall-Rückzug der Quellenfassung V3, kein Glied der Installationskette.
- Seine Existenz sperrt jede V3-Quellenfreigabe und Chargenprüfung. Das Stage-3-Paket verlangt seine Abwesenheit und führt ihn als `RESERVED_ABSENT`. Die V8-Prüfungen schlagen fehl, sobald er existiert.
- V8 vorhanden und V7 abwesend passt deshalb zusammen. Der Befund MISSING ist kein Defekt.
- Das alte V7-Paket darf nach V8 nicht mehr laufen. Es würde Guard-Körper einsetzen, die V8 nicht kennen. Der Rückzug nach V8 ist `production-stage3.WITHDRAWAL.sql`, nach V10 `production-source-v4.WITHDRAWAL.sql`.

## V4-D: Nachweise

- Offline: `at-ch-v3-human-release.test.ts` und `at-source-v4-package.test.ts`.
- Nativ: neuer Test in `at-stage3-native.test.ts`, Helfer `at-source-v4-native-proof.ts`. Er läuft in der bestehenden PostgreSQL-17-CI-Gruppe `hosted-pg17-main`. Auf der Agent-VM fehlt PostgreSQL. Es wurde nichts installiert, der native Test lief dort nicht.
- Der native Beweis ist synthetisch. Ersetzt werden im Speicher nur installationsgebundene Werte: acht historische Digests, der Assert-Pin und die Dezember-Bytes samt Digest. Er ersetzt keinen Production-Preflight.

## Aktivierungsvoraussetzungen, jede mit eigenem Go

1. Read-only-Preflight auf Production: BG1, V7, V9, V10, V8-Digest, Funktionskörper, Methoden-Head und Epoch, Archiv der Dezember-Originale, letzte Charge, Holds.
2. Falls V9 (Unsplash) installiert ist, muss V10 darauf umgebaut werden. V9 und V10 setzen beide auf V8 auf. Wer zweitens kommt, wird angepasst.
3. Geprüften Head mit Epoch in `observedProductionV3Predecessor` eintragen, Anzeigezeitraum bestätigen, neuer PR.
4. Rollback-Probe und Installation nach separatem PO-Go, danach Readback und natürlicher BG1-Vollbeweis.
5. Rev. 3 durch den Owner mit AAL2 vorlegen und freigeben: V2-Flag aus, V3-Flag an, neue Browsersitzung. Ein liegengebliebenes Rev.-2-Journal in `sessionStorage` blockiert sonst die Auswahl. Die Freigabe schliesst den V3-Erneuerungs- und Lesepfad dauerhaft, weil er an Rev. 2 gebunden ist.
6. Quellen-Owner-Entscheid V4. Der App-Transport für `official_v3_at_ch_source_approve_v4` ist nicht gebaut.
7. Einzelne Erneuerungsfreigabe, Fakt, danach getrennter Publikationsentscheid.
8. Web: `at-visitor-display.ts` akzeptiert `sourceAuthorityVersion` 4 nicht. Der spätere Decoder muss den exakten `semanticScope` verlangen, die 3600-Sekunden-Grenze anwenden und ohne bestätigten touristischen Kurzaufenthalt bis drei Monate geschlossen bleiben. Wie Zweck und Dauer bestätigt werden, ist ein eigener Entscheid. Der Kundentext muss beide Bedingungen nennen. Dazu kommen `APPROVED_COPY`, V1-Publikationssperre und Besucherflag.

## Risiken

- Kein SQL dieses Pakets lief gegen Production oder deren Katalog.
- Ändern sich die amtlichen Seiten nach dem 23.12.2026 inhaltlich, bleibt der Pfad geschlossen und braucht eine neue Fassung.
- Der Rückzug ist append-only. Eine Wiederaufnahme braucht einen weiteren Nachfolger. Nach einem Commit gibt es keinen zerstörenden Rückbau von V10.
