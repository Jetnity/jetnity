# Jetnity – Handoff und nächste Schritte

## 05.12.2026 – Reise-Workspace vor Launch, Draft #1340

Arbeitsbranch `feat/workspace-aufenthalt-reiseabschnitte`, exakte Basis `34d8796e9b91dd5c92f4259d2b867835ec228bf5`; Main-CI #5106 zuvor 12/12 grün. PR D ist abgeschlossen. Aktueller Draft: [#1340](https://github.com/Jetnity/jetnity/pull/1340); vollständiger Head und Pflicht-CI werden im PR gebunden. [Implementierung, lokale Nachweise, verbleibende Speichergrenzen](docs/WORKSPACE_AUFENTHALT_REISEABSCHNITTE_2026-12-05.md). Keine gehosteten Daten-/Auth-/RLS-Änderungen und keine Migration. Nächster Schritt: unabhängiges TL-Exact-Head-Review, danach separate Work-Sichtabnahme auf grünem Head; notwendige Speichererweiterungen nur mit eigenem PO-Go. Kein Voll-PASS für die offenen Anforderungen. Alles manuell und für Besucher kostenlos, keine KI/Abo/Zahlung, keine neuen Anbieter/Kosten/Überwachung. Release 2 HOLD; kein Ready/Merge/Deploy.

## 04.12.2026 — PR D #1337 nach dem Work-Nachtest auf b6a52a11

Work-FAIL auf `b6a52a11` wegen der um 1,59 px abgeschnittenen Unterkante von «Pass 3: Land suchen» in der eingebetteten Einreise. Der Draft korrigiert die Sichtbarkeit dieses Felds und einen lokal reproduzierten ResizeObserver-Fehler der mobilen Workspace-Navigation. Die neun beiläufigen Zugriffsmeldungen sind OPEN. Der einfache Tabpfad im getesteten Mac-WebKit bleibt BLOCKED. Der nächste Work-Auftrag ist auf diese Befunde begrenzt. [Befunde, Nachweisgrenzen und Nachtest](docs/WORKSPACE_PREMIUM_REDESIGN_D_RETEST_2026-12-04.md#dritter-work-nachtest). Release 2 HOLD.

## 04.12.2026 — Zweiter Work-Nachtest #1337 und Korrektur

Work auf `a9373b28` ist FAIL. Die nachfolgenden Änderungen im selben Draft betreffen den Fokus nach Statusfilter und die Lesbarkeit gewählter Länder-/Dokumentwerte. Die vier neuen Zugriffsmeldungen und die offene native Randbedienung sind mit den Grenzen des Mac-Berichts dokumentiert. Dev-Speicherung und Cleanup im abgeschlossenen Lauf sind PASS. [Befunde und begrenzter Nachtest](docs/WORKSPACE_PREMIUM_REDESIGN_D_RETEST_2026-12-04.md#zweiter-work-nachtest-und-anschliessende-korrektur). Die PR-Beschreibung bindet den neuen Head an CI/TL/READY. Release 2 HOLD.

## 04.12.2026 — PR D #1337; Korrektur nach Work-FAIL, weiterhin Draft

Work auf `61461c658aba38575893d4b0da3b14dbdffd43ba` ist **FAIL**. Die drei belegten UI-Mängel werden im selben PR korrigiert: pauschalen falschen Speicherhinweis entfernen, native Länderfelder nur im D-Workspace auf tatsächlich nutzbare Mindesthöhe bringen und sinnvollen Fokus nach Abbrechen/Entfernen eigener Punkte erhalten. API-, Auth-, Speicher- und Einreiseverträge bleiben unverändert. Die fünf Zugriffskontrollmeldungen sind als RSC-Ziele eingegrenzt, aber mangels eindeutiger Request-/Fehlerzuordnung weiterhin **OPEN**; keine Behauptung «nur Prefetch» und kein vorsorglicher Transport- oder Sicherheitspatch.

[Korrekturen, Befundgrenzen und begrenzter Work-Nachtest](docs/WORKSPACE_PREMIUM_REDESIGN_D_RETEST_2026-12-04.md). Neuer Exact-Head, grüne Pflicht-CI, unabhängiger TL-PASS und identische READY-Preview sind vor dem Nachtest in #1337 live zurückzulesen. Historische PASS/FAIL/BLOCKED/OPEN/NOT_RUN bleiben an ihren geprüften Stand gebunden. Kein Ready, Merge, manueller Deploy, Cursor, #1332-Eingriff, Kosten oder Überwachung. **Release 2 HOLD; keine Übertragung der C-Ausnahme.** Die folgenden datierten D-/C-/B-Blöcke bleiben Historie.

## 03.12.2026 — Workspace Premium Redesign D; Bau-Go, Draft und Release 2 HOLD

Aktueller Slice: Vorbereitung/Einreise auf `feat/workspace-premium-redesign-d`, Basis `9b1d9d36d4c6db698900b1822b971d75bb880df7`; Main-CI #5084 vor Beginn und vor Push 12/12 grün bestätigt. [Auftrag](docs/WORKSPACE_PREMIUM_REDESIGN_D_TASK_2026-12-03.md) und [Umsetzung, Prüfgrenzen, Preview-/Work-Auftrag](docs/WORKSPACE_PREMIUM_REDESIGN_D_HANDOFF_2026-12-03.md). Nur Reise-Workspace-Darstellung, Hell/Dunkel; öffentliche `/einreise` unveränderte Kontrolle. Ein Draft, Korrekturen darin, unabhängiger TL-PASS und Pflicht-CI am gleichen Head vor 20 Work-Vergleichspaaren. Begrenzte eigene synthetische Dev-Identität/Testreise mit Server-Readback und vollständigem Cleanup erlaubt; keine Kontoübernahme. Kein Cursor, keine Vercel-Konfiguration durch den Writer, kein Merge ohne separates PO-Go, kein Deploy.

**CI-Korrektur im selben Draft #1337:** Pflicht-CI #5086 auf `7a79b91f` ist mit 12 neuen Testfehlern fehlgeschlagen. D-Styles werden wie B/C im Reise-Layout geladen, die zentrale Auswahlfeldklasse steht wieder zuerst, und die D-Suite verwendet den bestehenden C-Chrome-Fallback. Keine Testausnahme oder geänderte Fachlogik. Korrigierter Exact-Head, eigene CI, unabhängiger TL-Review und passende READY-Preview müssen frisch bestätigt werden; bis dahin keine Work-Sichtabnahme. Details und unveränderte Abnahmegrenzen im D-Handoff.

PR C #1336 ist mit Main `9b1d9d36` gemergt. Sein tatsächliches Work-FAIL wurde durch eine ausdrückliche, auf `10d223d8` und die dokumentierten Punkte begrenzte PO-Ausnahme akzeptiert; keine Umwertung zu PASS. Diese Ausnahme gilt **nicht für D**. Die folgenden C-/B-Blöcke bleiben historische Arbeitsstände. Release 2 HOLD, keine Kosten, keine Überwachung.

## 03.12.2026 — Workspace Premium Redesign C; Draft und Release 2 HOLD

**Korrekturrunde im selben Draft [#1336](https://github.com/Jetnity/jetnity/pull/1336):** Work-FAIL auf `528b740b` trotz CI #5078 mit 12/12 success. PO beauftragt Summary-Pointer/Tab, nativen Hotel-Select-Überlauf bei 320 px / 200 % und die beiden zu kleinen Trefferflächen. Der zusätzliche Mac-WebKit-Befund zu übersprungenen Buttons bleibt als eigener Nachtest offen. Zulässiger B1-Weg jetzt: genau eine neue eigene synthetische Dev-Testidentität, neue Kontoreise, UI-Titeländerung, unabhängiger Server-Readback und vollständiges Cleanup; keine bestehende Kontoübernahme. [Befunde, Korrekturen und vollständiger Work-Nachtest](docs/WORKSPACE_PREMIUM_REDESIGN_C_HANDOFF_2026-12-03.md). Neue CI/TL/Work-Gates am korrigierten Exact-Head erforderlich; kein Merge oder Production-Deploy, Release 2 HOLD.

PR B #1333 ist auf `main` mit `f7f3aadb5efdcc7ad6105642deeea9df209c0823` gemergt. Main-CI #5076 auf diesem SHA vor Produktumsetzung und Branch-Push mit 12/12 erfolgreichen Jobs bestätigt. PO-Bau-Go für C (Organisieren), Branch `feat/workspace-premium-redesign-c`, Root alleiniger Writer, kein Cursor. [Auftrag](docs/WORKSPACE_PREMIUM_REDESIGN_C_TASK_2026-12-03.md) und [Umsetzung, lokale Prüfgrenzen, Preview-/Work-Handoff](docs/WORKSPACE_PREMIUM_REDESIGN_C_HANDOFF_2026-12-03.md). Nur Darstellung; keine neue Suche, keine Anbieter oder Unsplash. Tatsächlichen PR-Head und spätere CI-/TL-/Work-Gates in der PR-Beschreibung zurücklesen. Ein Draft-PR, Korrekturen dort; 20 Vergleichspaare Live/Preview und separate PO-Merge-Freigabe erforderlich. Keine Vercel-Konfigurationsänderung durch den Writer; branchgebundene Dev-Variablen nur über Work. Kein Production-Deploy. Release 2 HOLD, keine Kosten, keine Überwachung. Die folgenden datierten B-Angaben sind Historie.

## 02.12.2026 — Workspace Premium Redesign B; Release 2 HOLD

PO-Go für Übersicht und Reiseplan auf `feat/workspace-premium-redesign-b`, Basis `0d0bf409`. Main-CI vor der Branchanlage live grün bestätigt. ChatGPT ist alleiniger Writer, kein Cursor; #1332 bleibt unberührt. [Auftrag](docs/WORKSPACE_PREMIUM_REDESIGN_B_TASK_2026-12-02.md) und [Umsetzung, Prüfgrenzen und Preview-Handoff](docs/WORKSPACE_PREMIUM_REDESIGN_B_HANDOFF_2026-12-02.md). Nur die bestehende kostenlose Preview; deren branchgebundene Dev-Variablen werden ausschliesslich über Work vorbereitet. Dieser datierte Vorveröffentlichungsstand ist kein CI-, TL- oder Work-PASS: tatsächlichen PR-Head und spätere Gates auf GitHub lesen. Kein Merge ohne alle drei Gates; Production bleibt Release 2 HOLD. Keine Kosten, keine Überwachung.

## 22.11.2026 — Main-CI zuerst; danach Merge-Reihenfolge #1240 und #1272

Der rote Main-Lauf nach #1274 wird ausschliesslich im isolierten Atomic-Claim-Test repariert: echte BG1-Taktpflege zwischen vollständigen Rollback-Fällen. [Ursache, realer Slotwechsel und offene PR-/Main-Gates](docs/JETNITY_MAIN_CI_ATOMIC_CADENCE_RECOVERY_2026-11-22.md). Nach dem notwendigen CI-Fix hier kein weiterer Merge, bis sowohl #1240 als auch #1272 gemergt sind. Profile-Cron pausiert vor Hosted-SQL/PR; AT/Official Truth bleibt bei Hauptplan 97. Keine Production-, Login-, 2FA- oder Passkey-Änderung.

## 21.11.2026 — CMS, Small und BG1 in Production nachgewiesen

Der [CMS-/Small-Abschluss](docs/JETNITY_CMS_PUBLIC_READER_RELEASE_2026-11-21.md) belegt die vier öffentlichen Reiseideen, den einmaligen freigegebenen Compute-Wechsel und die früheren Prüfungen der bestehenden Anmeldung und „Meine Reisen“. Nach vollständig grüner CI wurde #1273 separat gemergt und sein BG1-SQL-Paket installiert. Der reguläre Lauf um **21:55 UTC** bestand intern mit `complete`, öffentlichem Status `current` und unverändertem Incident/Resume **108/108**; die öffentliche CMS-API, Startseite und Entdecken bestanden den erneuten anonymen Nachtest. [SQL-Abnahme, genaue Zeiten und Grenzen](docs/JETNITY_BG1_QUERY_COST_2026-11-21.md).

Login/2FA und das öffentliche App-Deployment blieben beim SQL-Schritt unverändert; kein neuer Credential-Test, kein Rollback und keine weiteren Kosten. Belegt ist weniger temporäre Sortier-I/O, keine Beschleunigung oder RAM-/OOM-Ursache. Die bisherigen Profile-/AT-Enqueue-Fehler und das gesonderte AT-HTTP-ID-Gate bleiben offen. Dieser Nachtrag dokumentiert ausschliesslich den abgeschlossenen Runtime-Release; sein eigener PR-/CI-/Review-Status ist auf GitHub nachzulesen. Er erteilt keine weitere Runtime- oder Konfigurationsfreigabe. #1240/#1272 bleiben eigenständig. [Gesamtstand](docs/JETNITY_GESAMTSTAND_RECONCILIATION_2026-11-18.md) zuerst lesen; ältere datierte Übergaben darunter bleiben historische Evidence ihrer jeweiligen Aufträge.

<!-- OFFICIAL_TRUTH_V3_M04_POINTER_BEGIN -->

**12. November 2026 — M04 R41: tatsächlicher Main-Lauf fehlgeschlagen; unmittelbarer Review-Fix in derselben Generation4-Sitzung.** Main ist `4313049c2a8c276f2a63101dda8df996327230e0`, Tree `5a331f1a8846e8dc07a3e0a6de033fcf8da7400f`. #1190 ist gemergt, sein eigener [Push-Lauf 43150141948 / #4117 / Versuch 1](https://github.com/Jetnity/jetnity/actions/runs/43150141948) ist **FAILURE**. M04 erreicht 24 vollständige Prüfgruppen; Gruppe 25 überschreitet das feste 240-Sekunden-Budget beim 64. Start, sechs weitere Gruppen werden nicht ausgeführt. Die übrigen sechs CI-Jobs sind erfolgreich; Core und Aggregate schlagen fehl. Sauberes Cleanup ersetzt die fehlenden Prüfungen nicht. [Vollständige Root-Fehlerevidence](https://github.com/Jetnity/jetnity/pull/1190#issuecomment-6814174877).

**Erster offener Schritt:** [R41 / V31 v3](https://github.com/Jetnity/jetnity/issues/751#issuecomment-6814186404) mit [Phase B1](https://github.com/Jetnity/jetnity/issues/751#issuecomment-6814328565). Tatsächlicher Implementierer bleibt **Jetnity Official Truth V3 Durable Jobs1 — Codex Generation4**, erreichbare ursprüngliche Sitzung `/root/m04_durable_jobs_writer_g4`. Der eng begrenzte Native-Test-Fix lässt genau die beiden unabhängigen Quotenprüfungen auf demselben bestehenden Cluster überlappen. Alle 520 Fixed-Aufrufe, 256 Ledger-Commits, 64 Starts mit echter 65.-Claim-Verweigerung, sämtliche 31 Prüfgruppen, beide R9-Nachweise und die Zeit-/Ressourcengrenzen bleiben verbindlich. Produkt-SQL und alle 17 übrigen M04-Quellen bleiben exakt. Keine gemessene Beschleunigung oder Production-SLO wird vorweggenommen.

[Versionierter Auftrag](docs/official-truth-product-v3/M04_RECOVERY_R41_TASK_V1.md), [Root-Quellreview und Abnahmegrenzen](docs/official-truth-product-v3/M04_RECOVERY_R41_ROOT_REVIEW_V1.md), [vollständige originale PR-/fehlgeschlagene Main-Evidence](docs/official-truth-product-v3/M04_RECOVERY_R41_EVIDENCE_V1.json), [aktueller Handoff](docs/official-truth-product-v3/M04_HANDOFF_V1.md). Dies ist der datierte Vorpublikationsstand des R41-Pakets: unabhängiges Paketreview, eigene frische CI/Preview, Root-Ready/Expected-Head-Merge und eigene tatsächliche Main-/Production-Abnahme bleiben erforderlich. Spätere Ergebnisse stehen im zugeordneten PR und [#751](https://github.com/Jetnity/jetnity/issues/751); kein Selbstattestations-Commit-Zyklus.

**#917 ist sauber administrativ abgelöst und CLOSED / not_planned.** [Abschlussdisposition](https://github.com/Jetnity/jetnity/issues/917#issuecomment-6814301389): OPEN #1162 übernimmt die echte öffentliche CH→DE-Antwort; OPEN #1139 behält die tatsächlichen Ziel-/Autoritäts-/Installationsbedingungen. Der menschliche Run2 ist für die beobachteten Stage1-Funktions-/Konfigurations-/ACL-/Fingerprint-Felder anerkannt. Tatsächliche Ledger-ID und Historienabgleich bleiben unbekannt, Stage2 historisch NOT_ATTEMPTED; der Plattform-STOP bleibt unverändert. Ticketabschluss ist kein Installations- oder Release-PASS. #1142 ist nicht als installiert abgenommen; MA1 verlangt dessen echten Guard. #1131 ist unabhängig **NOT_REQUIRED** und bleibt unberührt.

Alle fünf Schritte einschließlich D1 und erweitertem Pilotfenster sind bereits vom Product Owner genehmigt; keine erneute Freigabe-Rückfrage. Ausschließlich CH→DE hat Priorität, Zieltermin **15. November 2026**. Die AA-Probe ist separat SOURCE_ONLY geprüft, jedoch unveröffentlicht, unarmed / Run0 und nach repariertem Main neu zu binden. Aktuelle Quellenqualifikation, Fenster über den 13. November, tatsächliche D1-/Import-/Cache-/Job-/Update-Verbindungen und gehostete Installation bleiben offen. **Die erste echte öffentliche CH→DE-Antwort ist nicht live.** Production `dpl_FLBpBApGDVwQen2K6YcAJjUqZWJk` ist READY/exakt Main4313049 und beide öffentlichen Aliase sind zugeordnet; das ersetzt keinen fehlenden fachlichen oder CI-Nachweis. Historische R40-PASS-Receipts bleiben datierte Evidence, keine Gates für R41.

<!-- OFFICIAL_TRUTH_V3_M04_POINTER_END -->

> **04.11.2026 – KAYAK-Testvorschau zur Veröffentlichung übernommen:** Der Owner autorisiert die Veröffentlichung der Hotel-/Flug-Testsuche auf jetnity.com. Branch `feat/kayak-sandbox-20261103`, Root alleiniger Writer; [Umfang, Prüfung und Betriebsgrenzen](docs/KAYAK_SEARCH_PREVIEW_PLAN_2026-11-04.md). Lokale technische und fünfbreitige UI-Prüfung bestanden; Hosted Preview/CI/Release beim ersten Commit noch offen. Sandboxdaten ausdrücklich nicht buchbar, kein KAYAK-Produktionszugang. Maps #1112 bleibt separat.

> **03.11.2026 – KAYAK-Testzugang eingerichtet:** Lokaler Branch `feat/kayak-sandbox-20261103`, Root alleiniger Writer. Der per E-Mail erteilte Schlüssel funktioniert für Hotels und Flüge: vollständig abgeschlossene Testantworten mit Bildern/Tarifen/Links für drei Hotels sowie Preisen/Links für 50 Flüge. Ausschliesslich synthetische Testdaten; kein Produktionszugang und keine öffentliche Integration. Einrichtung, sichere Prüfbefehle und Grenzen: [KAYAK-Testzugang](docs/KAYAK_SANDBOX_SETUP_2026-11-03.md). Keine Nachricht an KAYAK gesendet.

> **02.11.2026 – aktueller Mietwagen-Layout-Auftrag:** Root alleiniger Writer auf `feat/rental-search-layout-1`, Ausgangspunkt tatsächlicher Main `9c0e619bbf20309f44785c1c2f4020d7ac2ac082` (PR #1109, native Suche live). Suchvorbereitung und Fahrzeugvergleich werden visuell verdichtet; API, Auth und Datenmodell unverändert. [Auftrag](docs/RENTAL_SEARCH_LAYOUT_1_TASK_2026-11-02.md) · [Prüfstand](docs/RENTAL_SEARCH_LAYOUT_1_EVIDENCE_2026-11-02.md). Spätere CI-/Preview-/Release-Belege stehen im Live-Index #751.

> **02.11.2026 – aktueller DiscoverCars-Auftrag:** Owner genehmigt native Suche nach API-Freischaltung. Root ist alleiniger Writer im Branch `feat/discovercars-native-search-1`; [Auftrag](docs/DISCOVERCARS_NATIVE_SEARCH_1_TASK_2026-11-02.md), [Prüfstand](docs/DISCOVERCARS_NATIVE_SEARCH_1_EVIDENCE_2026-11-02.md). Reale API-Angebote funktionieren, Release noch offen. Keine E-Mail-Antwort, keine Buchung, kein Apple-Events-JavaScript; Homepage und Indexsperre unverändert. Historische Aussagen ohne API-Zugang gelten nicht für diesen ausdrücklich autorisierten Slice.

> **02.11.2026 — Homepage Reiseintelligenz 2:** Der Owner genehmigt den kompakten
> finalen Auftritt: Jetnity ist der intelligente Reisebegleiter, keine manuelle
> Sammlung von Reisebausteinen. H1/Bali bleiben, Flugänderung und Plananpassung
> werden im Beispiel sichtbar. Persönliche Einreisevorbereitung, Machbarkeit und
> Gesamtkosten sind die Kernunterschiede. Kein „KI“ und keine Finanzierungs-FAQ.
> [Auftrag](docs/HOMEPAGE_REISEINTELLIGENZ_2_TASK_2026-11-02.md) ·
> [Prüfstand](docs/HOMEPAGE_REISEINTELLIGENZ_2_EVIDENCE_2026-11-02.md).
> Dies ist ein Homepage-Slice, keine Aktivierung der dargestellten Zielsysteme.
> Indexierung bleibt gesperrt. Tatsächlichen Release im PR/Deployment nachlesen.

> **01.11.2026 – Orts-/Länderqualität, PR #1103:** Implementierung und Development-Prüfung laufen; Production-Migration/Referenzdatenrefresh noch nicht freigegeben. [Aktueller Prüfstand und nächster Schritt](docs/PLACES_PLANNING_QUALITY_EVIDENCE_2026-11-01.md). Root alleiniger Writer, separate unabhängige Reviews. Dieser Hinweis ist der aktuelle Stand dieses Slices; ältere Einträge bleiben historische Snapshots.

<!-- R109_ROOT_CONTINUITY_POINTER_BEGIN -->
## Aktueller R109-Checkpoint — fünf Produkt-Lanes akzeptiert

**2026-10-26 16:26:25 UTC; Modus NORMAL.** S/T/A/U/K sind jeweils unabhängig auf tatsächlichem main abgenommen. Akzeptierter Produkt-main: `e070a39dccaa51c4d768a7f9d744821ee50fb0a3`. Der eigene endliche Docs-Abschluss ist bei Erstellung dieses Commits noch offen; seine spätere Abnahme steht in den Live-Receipts.

Aktueller kombinierter [Technical-Lead-Handoff und Continuity-Checkpoint](docs/JETNITY_R109_FINITE_BATCH_CLOSURE_HANDOFF_2026-10-26.md). Zuerst weiterhin den verbindlichen Technical-Lead-/Cursor-Betriebsstandard lesen; danach diesen neuen Handoff, ACTIVE_WORK_STATUS und die Live-Indizes [#751](https://github.com/Jetnity/jetnity/issues/751) / [R109#1026](https://github.com/Jetnity/jetnity/issues/1026) samt neuesten Root-Review-/Merge-/Post-Merge-Receipts.

[Letzte tatsächliche Produkt-Abnahme K](https://github.com/Jetnity/jetnity/pull/1036#issuecomment-6421260513). Die fünf einzelnen FINAL-/POST-PASS-Belege, Originalsessions, verbleibende Phase1-Abhängigkeiten und besonderen PO-Gates sind im neuen Checkpoint zusammengeführt. Geerbte A-P2-KPI-Frische, U-P3-Layout, breiter Dependency-Audit, Viator-Anbieterbedingungen und übrige V1-Gates bleiben sichtbar. Kein Gesamtprodukt-/Launch-PASS.

**Erster offener Schritt dieses Snapshots:** endlicher Root-Docs-PR mit eigenen Exact-Head- und tatsächlichen Main-Gates. Spätere aktuelle Wahrheit gewinnt; #751/#1026 zeigen, wenn dieser Schritt abgeschlossen ist. Alle fünf Produkt-Autoren STOP. Kein sechster Produktauftrag und kein automatischer Folgeslice. Die historischen Inhalte unter diesem Block bleiben unverändert.
<!-- R109_ROOT_CONTINUITY_POINTER_END -->

> **R107 — fünf begrenzte Lanes T → S → D → W → M actual-main abgeschlossen; Stand 25. Oktober 2026, 22:15:20 UTC.** Nach dem [Technical-Lead-/Cursor-Betriebsstandard](docs/JETNITY_TECHNICAL_LEAD_CURSOR_AGENT_OPERATING_STANDARD.md) den [R107-Handoff](docs/JETNITY_R107_FINITE_BATCH_CLOSURE_HANDOFF_2026-10-25.md), den [Continuity-Checkpoint](docs/JETNITY_R107_POST_MERGE_CONTINUITY_CHECKPOINT_2026-10-25.md), [V24 / Live-Index #751](https://github.com/Jetnity/jetnity/issues/751#issuecomment-6404106059) und [Auftrag #1011](https://github.com/Jetnity/jetnity/issues/1011) lesen. Alle fünf Produkt-PRs und Trackings sind abgeschlossen. Root verifizierte Main `b932d15ac99fe4bbb1f3ecc22579e5c2e9c15006`, Tree `503752c1bee097f5bba47487061415730429cc57`, native CI sowie Production und direkte Domain; [M-POST-MERGE-PASS 6404092020](https://github.com/Jetnity/jetnity/pull/1019#issuecomment-6404092020). **Erster noch offener Schritt ist der endliche Dokumentationsabschluss durch Root mit eigenen Docs-Gates; kein automatischer sechster Task.** S bleibt Triage mit 40 vorläufigen P1 und zwei P2 ohne Remediation. Sämtliche besonderen Holds bleiben erhalten. Neuere Live-Receipts bestimmen den tatsächlichen Fortsetzungsstand.

> **R106 — maßgeblicher Handoff für O → A → T (25. Oktober 2026).** Nach dem [Technical-Lead-/Cursor-Betriebsstandard](docs/JETNITY_TECHNICAL_LEAD_CURSOR_AGENT_OPERATING_STANDARD.md) den [R106-Handoff](docs/JETNITY_R106_FINITE_BATCH_CLOSURE_HANDOFF_2026-10-25.md), [Live-Index #751](https://github.com/Jetnity/jetnity/issues/751) und [Auftrag #1003](https://github.com/Jetnity/jetnity/issues/1003) lesen. Dort stehen die getrennten Abnahmestände von O (PR #1007, Tracking #1004), A (PR #1008, Tracking #1005) und T (PR #1009, Tracking #1006) sowie der erste noch offene Schritt. Den späteren Docs-PR und seine eigenen Gates stets live rekonstruieren.
>
> **Kein automatischer vierter Produktauftrag.** Der begrenzte Abschluss erklärt weder diese Produktbereiche insgesamt noch V1 oder Launch für fertig. Bestehende Holds und Sondergates bleiben verbindlich. Ältere datierte Arbeitsstände darunter bleiben unveränderte historische Evidence; dauerhaft gültige Verträge bleiben bestehen. Live-Evidence gewinnt.

> **Durable startup pointer — Guardian Intelligence Current State 1, 2 October 2026.** Do not infer the current writer, an open pull request, or live `main` from this paragraph. [Issue #751](https://github.com/Jetnity/jetnity/issues/751) is the canonical live Current State and current-writer index. A new chat live-reads `origin/main` and `.jetnity/operating-mode.json`, then #751. `AI_OS_BUILD_HOLD` remains historical evidence unless that fresh mode read shows it. [PR #754](https://github.com/Jetnity/jetnity/pull/754) is the delivery slice for this contract. This paragraph does not assert that #754 stays open or remains the current writer after merge. [Issue #748](https://github.com/Jetnity/jetnity/issues/748) remains the append-only raw MATERIAL inbox. At the delivery read, Chief of Staff direct MATERIAL posting was proven for `COS-20261002-2010-001`, comment `5958412971`, and Technical-Lead receipt `5958628250` classified it `PARTIAL`. Jetnity Guardian direct posting was not yet proven at that read. #751 carries any later proof state. During an active Technical-Lead workflow, re-read live main and live mode, then #751, then only reports #751 still lists as open and newer unread MATERIAL #748 reports after the last processed marker. Do not rescan all of #748. Re-read at a new, resumed, or materially paused chat; immediately after a Cursor agent declares a material slice finished or STOP for Technical-Lead review; immediately after a new material pull-request head that invalidates older Guardian evidence; before Technical-Lead FINAL PASS on a Truth, Security, Auth, database, or release-relevant slice; immediately after merge and post-merge verification, before selecting the next slice; and before a reserved Product-Owner gate when Guardian or Chief of Staff evidence may be relevant. The hourly ChatGPT watch is a backstop, not the canonical handoff. Guardian and Chief of Staff post on a material event, a material new head, or a material risk. A commit with no material change may produce no #748 report. Resolved, STALE and SUPERSEDED reports stay outside that default read. Merged #755 resolved #749 F1 for the binding server-held live/autonomous entry. #741 remains blocked by the remaining #749 P1 findings F2, F3, F5, F7, F8 and F9. The Technical Lead has already updated the #751 body, and that body remains the live index. This slice does not implement #741 and does not remediate the remaining findings. Public repository intelligence contains no personal data. The delivery record is `docs/JETNITY_GUARDIAN_INTELLIGENCE_CURRENT_STATE_1_HANDOFF_2026-10-02.md` and the contract. They are not the live writer index. Later blocks in this file that still say "current" are earlier snapshots. Live evidence wins. Cursor does not Ready or merge and does not start a follow-up slice.

> **Binding Entry Requirements / Official Truth autonomy directive — 2 October 2026.** Read `docs/JETNITY_ENTRY_REQUIREMENTS_OFFICIAL_TRUTH_AUTONOMY_DIRECTIVE_2026-10-02.md`. Jetnity is building its own first-party Entry Requirements / Official Truth system. Missing/stale queries should trigger immediate bounded research from approved official primary sources; visitors must not wait for routine owner storage approval when a freshly verified answer can safely be shown. Owner-only `official-truth-freigeben` is a protected bootstrap, not the permanent operating model. **High-priority target:** owner supervises while Jetnity Copilot Pro autonomously runs and decides the routine Official-Truth pipeline wherever deterministic Jetnity verification proves promotion safe. Model output alone is never the trust proof. Ambiguous/conflicting/stale/gap cases remain blocked/review-needed. Human override and an autonomous-promotion kill switch remain required. Live evidence wins.

> **Historical Product-Owner gate — Official Truth reviewer authority, 2 October 2026; superseded by APPROVE A.** `docs/OFFICIAL_TRUTH_REVIEWER_AUTHORITY_PO_DECISION_PACKET_1_2026-10-02.md` records the decision packet. Issue #739 is now CLOSED / APPROVE A: dedicated `official-truth-freigeben`, V1 minimum role `owner`, current AAL2 and role-grant only; break-glass is not Official Truth authority. Issue #742 / PR #743 are the bounded owner-capability foundation and remain subject to exact-head Technical-Lead merge evidence. This historical paragraph is not a current unresolved gate. The binding autonomy directive above defines the long-term operating model.

> **Current Technical-Lead continuity — post #734, 2 October 2026.** Read `docs/JETNITY_POST_RULE_REVIEW_DECISION_INTENT_CONTINUITY_1_2026-10-02.md` first. At creation current `main` is `1bdc0db95b4ba2a3fb3e473a90ab60a154a8a87b` (Merge #734), post-merge CI `37019452146` is SUCCESS, and exact Production `dpl_5tCXEHdejQw45juz6mK5mofyNH2c` is READY with `aliasError=null`. #733 is CLOSED. No current writer is intentionally started. The next known ungated candidate is a fresh-prechecked reconciliation of the pre-existing #717/#723 vs #731 same-source-composition inconsistency. Reserved Auth/AAL/role/RLS/capability, DB/Production, provider/secret/cost, payment and launch gates remain binding. Live evidence wins.

> **Current chat-transition checkpoint — 2 October 2026, 14:00 Europe/Zurich.** The canonical resume aid is `docs/JETNITY_CHAT_TRANSITION_CHECKPOINT_2026-10-02_1400.md`. At checkpoint creation current `main` is `b6574611ac1bf1935b90d4acf07076dfee93b000` (Merge #731) and exact Vercel Production `dpl_BS4WWKT2hAXBFzMdmbmrwribmRdx` is READY with `aliasError=null`. #730 and #731 are merged. No current writer is intentionally started by this checkpoint. Reconstruct live before acting; live evidence wins. The next known ungated candidate is a fresh-prechecked pure Rule Review Decision Intent contract. Reserved Auth/AAL/role/RLS, DB/Production, provider/secret/cost, payment and launch gates remain binding.

## Aktueller Stand: Post Official-Truth Chain Continuity, 2. Oktober 2026

Dieser Block ist der aktuelle Einstieg. Live-Evidence gewinnt. Die Abschnitte darunter sind historisch, auch wo sie sich selbst als aktuellen Einstieg bezeichnen.

Machine mode is `NORMAL`. Re-fetch live `main` before treating the SHA below as current. At the R1 correction `git fetch origin main`, current `main` is `8aeed0e576a98de9b1a00644acc11a36e70e1851` (`Merge #726: fingerprint Official Truth Rule review packets`). That pin and `origin/main` are identical: 0 behind. #726 is **MERGED**. Accepted head `b9c5fa632f8a7626b44c8f6cc179a7734f3e84e6`. Technical-Lead FINAL PASS review `5390504658` is `COMMENTED` in the GitHub review API; the review body names FINAL PASS on that head. Merge is current `main`. Issue #724 is **CLOSED / COMPLETED**. `officialTruthRegelReviewPacketFingerprint` identifies review material only. It does not mint Rule truth and it does not accept a Rule Claim. The merge did not activate a model, a network call, a database write, or a provider. Post-merge CI `36992642993` is **SUCCESS** on that SHA. Auth job `110792162779` **SUCCESS**. Typecheck, Lint & Build job `110792162380` **SUCCESS**. Those jobs gate `main`, not Draft #727. Vercel commit status is **success**, target `https://vercel.com/jetnity-e1b93c82/jetnity-app/7ZJFBq5sfUUXcLHSRCgJuc6PhVpw`. GitHub deployment `6805899006` has environment `Production` and status **success**. Its `production_environment` boolean is false. Public `https://jetnity.com/` returned `data-dpl-id="dpl_7ZJFBq5sfUUXcLHSRCgJuc6PhVpw"`, H1 **Deine ganze Reise. Intelligent an einem Ort.**, meta robots `noindex, nofollow`. Public `robots.txt` remains `Disallow: /`. `aliasError` was not re-read from the Vercel API. This public read is not a launch PASS.

The official OpenAI Developers plugin is installed and enabled in the Product Owner's ChatGPT environment. That installation does not authorize API keys, secrets, paid or live calls, provider selection, or material recurring cost. Jetnity Official Truth contracts remain canonical. Plugin or model output cannot mint Official Truth. `requirementsProviderAus()` returns `null`. No provider is selected or activated. Latest #294 comment `5937384129`: IATA Timatic is **NOT SELECTED NOW**; Sherpa is **NOT SELECTED NOW**, with outgoing follow-up paused. #395 remains **WAITING FOR KAYAK RESPONSE** (`5908413693`). #626 remains **OPEN / BLOCKED** (`5908548520`). Temporary operator permission is **NOT established**. Three genuine producer-owned events are **NOT STARTED**. Authenticated populated erasure is **NOT RUN**. #585 stays deferred at `5874769319`. #440 remains **OPEN**. Comment `5913367968` is not a current writer. #719 is **CLOSED / SUPERSEDED / UNMERGED**. Published head `41f24c265d04cd8d56e5a5ff7f1955f4b2969242` must never be merged. Prelaunch and `noindex` remain. Special Product-Owner gates are unchanged.

While Draft [PR #727](https://github.com/Jetnity/jetnity/pull/727) is open, the bounded writer is **Jetnity post Official Truth chain continuity reconciliation 1**, Generation 1, on `docs/post-official-truth-chain-continuity-1`. Session https://cursor.com/agents/bc-8c2330bb-3ff0-4ed1-afc4-7596d9814927. `originalModelName=grok-4.7-high-fast`. Technical-Lead R1 `5390511598` on `8b39e6638d7146d279bc776f96955b79e2527fe0` is `COMMENTED` and its body names CHANGES REQUIRED. That head is not the review head. This branch is not current `main`. Do not invent a merge SHA for #727. Read `JETNITY_START_HERE.md` and `docs/ACTIVE_WORK_STATUS.md`, then `docs/POST_OFFICIAL_TRUTH_CHAIN_CONTINUITY_1_HANDOFF_2026-10-02.md`. Cursor does not Ready or merge. No follow-up slice from this writer.

The Post-Premium block below was the current entry on 1 October 2026. #671 later merged at `4379eeede564fcf387dee9d8178bcafcf6692586`. Its Draft #671 sentence was true when written. It is not the current writer.

## Historischer Stand: Post-Premium Parallel Continuity, 1. Oktober 2026

Dieser Block war der aktuelle Einstieg, als er geschrieben wurde. #671 ist später bei `4379eeede564fcf387dee9d8178bcafcf6692586` gemergt. Der Satz über den offenen Draft #671 war zu dem Zeitpunkt wahr. Der Block oben ist der aktuelle Einstieg. Live-Evidence gewinnt über diesen historischen Block. Die Absätze darunter bleiben historische Lieferzeitpunkte.

Machine mode is `NORMAL`. Re-fetch live `main` before treating the SHA below as current. At this session's pre-edit `git fetch origin main`, current `main` is `63af11cda231b26ada4717d29b78fc7f9ab4d828` (`Merge #665`). That pin and `origin/main` are identical: 0 ahead / 0 behind. Post-merge push CI `36797445609` is **SUCCESS** on that SHA, including Auth job `110164026136` and Typecheck, Lint & Build job `110164025983`. Vercel commit status is **success**, target `https://vercel.com/jetnity-e1b93c82/jetnity-app/5qgrb4KHYxcXypWMb1YA224tuk3z`. GitHub deployment `6773360434` has environment `Production` and status **success**. Its `production_environment` boolean is false and its payload is empty; this session does not treat that boolean as an alias inventory. Public `https://jetnity.com/` returned `data-dpl-id="dpl_5qgrb4KHYxcXypWMb1YA224tuk3z"`, H1 **Deine ganze Reise. Intelligent an einem Ort.**, meta robots `noindex, nofollow`, four `/brand/jetnity-logo.png` references, `/icon.png` and `/apple-icon.png`. Public `robots.txt` remains `Disallow: /`. Public logo, `/icon.png` and `/apple-icon.png` returned HTTP 200 `image/png`. `aliasError` was not re-read from the Vercel API. The Vercel dashboard was not opened. This public read is not a runtime re-test of the premium workspaces and not a launch PASS.

`package.json` pins `next` **16.3.8**. The premium homepage and official Jetnity brand assets are integrated. Trip Workspace keeps the accepted four-mode IA and the later premium cross-device cockpit (#661, merge `2530020dbc6797b17d64c064ca5474cf90804272`). `/planen` is the premium unified creation entry (#669, merge `1930e61a0a409b83bd18b99e21939a89f73bbbd6`). Reiseplan is refined for long trips and mobile (#663, merge `85d730993148b058a2dd3acd19947c025bdcf7f7`). Organisieren is a connected domain workspace (#667, merge `133c47da00930c0ae0d18bac7c494aca3adbe36e`). Vorbereitung is a structured readiness workspace (#665). Accepted head `58ffb5a983cfc0045577c719c46d0d435d3ef476`. FINAL PASS review `5373607058` (`COMMENTED` in the GitHub review API; the review body names FINAL PASS). Phone-first quality remains binding, and tablet, laptop and desktop remain first-class. These merges do not authorize fake prices, availability, provider truth or official entry truth. Indexing and launch stay fail-closed. Also closed in that sequence: #657 merge `a2685812022258610e0cf34d926695b7067e55df`, #655 merge `1ea6ddd03a290683d3d787823621c535a611a90f`, #659 merge `c9bc71f450f445d0e6991d5d32bc01ffe9060f86`. The most recent closed runtime writer was **Jetnity Preparation premium experience 5**, Generation 1, session `bc-37a6cdc4-88dd-4132-8c15-08cda875f94a`. Do not restart it.

No active product or runtime writer exists after the #665 closure. While Draft [PR #671](https://github.com/Jetnity/jetnity/pull/671) is open, the only new bounded writer is **Jetnity post-premium parallel continuity reconciliation 1**, Generation 1, on `docs/post-premium-parallel-continuity-reconciliation-1`. Session https://cursor.com/agents/bc-bd487a26-e9ad-4d28-9f9f-c03a9e1ca052. `originalModelName=grok-4.7-high-fast`. This branch is not current `main`. Do not invent its merge SHA.

#626 stays **OPEN / BLOCKED**. Latest re-read comment `5908548520`. No newer material comment. Temporary operator permission is **NOT established**. Three genuine producer-owned events are **NOT STARTED**. Authenticated populated erasure is **NOT RUN**. No workaround. KAYAK remains **WAITING FOR KAYAK RESPONSE** (`5908413693`). IATA remains **WAITING FOR RESPONSE** (`5908419844`). Sherpa remains response received / Product-Owner consideration / outgoing follow-up paused. #585 stays deferred at `5874769319`. Do not hand-edit PrivacyBee. [PR #653](https://github.com/Jetnity/jetnity/pull/653) later merged at `8571db776bb58042a8107e341052a36cbbe9a50c` and is not an open writer. Preflight 3 remains the last accepted A–O map. Its `16.3.3` sentence is historical after #655.

Read `docs/POST_PREMIUM_PARALLEL_CONTINUITY_RECONCILIATION_1_HANDOFF_2026-10-01.md`, then the report. After this Draft closes, run a fresh Binding Slice Precheck before any later slice. Only then may the Technical Lead choose a genuinely justified ungated bounded slice. Cursor does not Ready or merge. No follow-up slice from this writer.

Later sections that name an older `main`, including the Post-Homepage/Logo block, are dated pins.

## Historischer Stand: Post-Homepage/Logo Continuity, 30. September 2026

Dieser Block war der aktuelle Einstieg, als er geschrieben wurde. #653 ist später bei `8571db776bb58042a8107e341052a36cbbe9a50c` gemergt. Der Satz über den offenen Draft #653 war zu dem Zeitpunkt wahr. Der Block oben ist der aktuelle Einstieg. Die Absätze darunter bleiben historische Lieferzeitpunkte.

Machine mode is `NORMAL`. Current `main` is `b5534340b0535402ffbe223f3687744e465c11b9` (Merge #651). Post-merge push CI `36758986306` is **SUCCESS**. Vercel Production `dpl_5yh4KNcckHse86VmHQtSx3ggLDwf` is **READY** on that SHA. Public `https://jetnity.com/` returned that deployment id on 30 September 2026, with H1 **Deine ganze Reise. Intelligent an einem Ort.**, canonical `https://jetnity.com/`, one JSON-LD script containing Organization, WebSite and SoftwareApplication, the four modes **Übersicht / Reiseplan / Organisieren / Vorbereitung**, `Produktvorschau`, four references to `/brand/jetnity-logo.png`, and `noindex, nofollow`. Public `https://jetnity.com/brand/jetnity-logo.png` returned HTTP 200 `image/png`. Public `robots.txt` remains `Disallow: /`. The premium homepage and the official logo are live together. Indexing and launch stay fail-closed.

#649 / #648 is closed. Accepted head `e076f20839c8e793a748299729a930f547dba33d`. FINAL PASS review `5369643181` (`COMMENTED` in the GitHub review API). Merge `7f2dcdbc211d32a0affa323fba822521535e7bb9`. Post-merge CI `36750865483` **SUCCESS**. Then-current Production inspector `dpl_71bRNF7Rm2MkvyJaU3JQiBQyzfuY` is not live Production after #651. Issue #648 has no later closure comment. Search/AI/entity/truth architecture from that accepted homepage remains on the live page.

#651 / #650 is closed and post-merge verified. Accepted head `bdbbd0286296a0d87c3718d5d06865051626df0c`. FINAL PASS review `5370352311` (`COMMENTED` in the GitHub review API). Closure `5917424313`.

No active runtime or product writer exists after that closure. While Draft [PR #653](https://github.com/Jetnity/jetnity/pull/653) is open, the only new bounded writer is **Jetnity post-Homepage/Logo continuity reconciliation 1**, Generation 1, on `docs/post-homepage-logo-continuity-reconciliation-1`. Session https://cursor.com/agents/bc-e1991970-36f6-46c7-9e5d-6c385c8e70ef. `originalModelName=grok-4.7-high-fast`. This branch is not current `main`. Do not invent its merge SHA.

#626 stays **OPEN / BLOCKED**. Latest re-read comment `5908548520`. No workaround. KAYAK and IATA remain waiting (`5908413693`, `5908419844`). Sherpa remains response received / outgoing follow-up paused. #585 stays deferred. [PR #647](https://github.com/Jetnity/jetnity/pull/647) later merged at `5ed4a9e3abb5a2920cee21359f5efb703a090a72` and is not an open writer.

Read `docs/POST_HOMEPAGE_LOGO_CONTINUITY_RECONCILIATION_1_HANDOFF_2026-09-30.md`, then the report. After this Draft closes, run a fresh Binding Slice Precheck before any runtime slice. Cursor does not Ready or merge. No follow-up slice from this writer.

Later sections that name an older `main`, including the Post-Trip/Homepage block and the 22 September runtime pin, are dated pins. Preflight 3 remains the last accepted A–O release-readiness map and is not the current writer pointer.

## Historischer Stand: Post-Trip/Homepage Continuity, 30. September 2026

Dieser Block war der aktuelle Einstieg, als er geschrieben wurde. #647 ist später bei `5ed4a9e3abb5a2920cee21359f5efb703a090a72` gemergt. Der Satz über den offenen Draft #647 war zu dem Zeitpunkt wahr. Der Post-Premium-Block am Anfang dieses Dokuments ist der aktuelle Einstieg. Der Post-Homepage/Logo-Block darüber ist der vorherige Zeiger.

Machine mode is `NORMAL`. Current `main` is `e59d204ff40961aaa03fddbf06d63d0f1fc20cc8` (Merge #644). Post-merge push CI `36736124249` is **SUCCESS**. Vercel Production `dpl_7cgh1NSnBHGuRNJPXmY6CS87WDDz` is **READY** on that SHA. Public `https://jetnity.com/` returned that deployment id on 30 September 2026, with H1 **Deine ganze Reise. Intelligent an einem Ort.**, the four modes **Übersicht / Reiseplan / Organisieren / Vorbereitung**, `Produktvorschau`, JSON-LD, and `noindex, nofollow`. Public `robots.txt` remains `Disallow: /`. The final homepage is live. Indexing and launch stay fail-closed.

#642 / #641 is closed. Accepted head `fd2dab1ae962904ce7b4875a128417692f44bbfb`. FINAL PASS review `5367949643`. Merge `c1eae921a37db1d1f661af4b5d58139d3dc752ec`. Closure `5913833256`. Trip Workspace four-mode IA is integrated.

#644 / #643 is closed. Accepted head `4da31b9b52f9b71f52272179b4a07d60b6e25c59`. FINAL PASS review `5368332024`. Closure `5914399970`.

No active runtime or product writer exists after that closure. While Draft [PR #647](https://github.com/Jetnity/jetnity/pull/647) is open, the only new bounded writer is **Jetnity post-Trip/Homepage continuity reconciliation 1**, Generation 1, on `docs/post-trip-homepage-continuity-reconciliation-1`. Session https://cursor.com/agents/bc-5ac8a797-2e4f-4dab-9e94-283f79026824. `originalModelName=grok-4.7-high-fast`. This branch is not current `main`. Do not invent its merge SHA.

#626 stays **OPEN / BLOCKED**. Latest re-read comment `5908548520`. No workaround. KAYAK and IATA remain waiting (`5908413693`, `5908419844`). Sherpa remains response received / outgoing follow-up paused. #585 stays deferred. [Issue #645](https://github.com/Jetnity/jetnity/issues/645) is transition history, latest update `5914404408`, not an open product writer.

Read `docs/POST_TRIP_HOMEPAGE_CONTINUITY_RECONCILIATION_1_HANDOFF_2026-09-30.md`, then the report. After this Draft closes, run a fresh Binding Slice Precheck before any runtime slice. Cursor does not Ready or merge. No follow-up slice from this writer.

Later sections that name an older `main`, including the 22 September runtime pin, are dated pins. Preflight 3 remains the last accepted A–O release-readiness map and is not the current writer pointer.

## Lieferzeitpunkt-Snapshot: Admin F reconciliation, 28. September 2026

[PR #606](https://github.com/Jetnity/jetnity/pull/606) war beim Schreiben dieses Absatzes ein Draft im unabhängigen Technical-Lead-Review. Das ist kein dauerhafter Writer-Status und kein Vorgriff auf PASS, Merge oder ein Deployment nach dem Merge.

Live-Regel: Solange #606 offen ist, ist der nächste Schritt das unabhängige Technical-Lead-Review des exakten Heads. Sobald #606 gemergt ist, ist diese Reconciliation geschlossen: nicht erneut dispatchen, die Technical-Lead-Closure auf #606 lesen, und vor jeder nächsten begrenzten Arbeit einen frischen Precheck machen.

Die begrenzte Admin-Bereichspalette ist seit PR #545 auf `main` (akzeptierter Head `43720a65ca5296e2009158ccd0bce6b30796ca95`, Merge `8fcccd6475f41703bd2a31deecb3067391f330b4`). Nicht erneut bauen. R1 `5343870824` und die Auflösung stehen in `docs/ADMIN_F_RECONCILIATION_1_REPORT_2026-09-28.md` §10.

Solange KAYAK, Sherpa und IATA unbeantwortet sind, dürfen sichere provider-unabhängige nützliche Reste nur nach diesem frischen Precheck erwogen werden. Das erlaubt keine zweite Admin-F-Palette, keinen Phase-2-Sammelausbau, keinen neuen API-/Daten-/Rechtevertrag und kein besonderes Gate. Cursor setzt kein Ready und mergt nicht.

Der Domain-/PrivacyBee-Abschluss darunter bleibt ein früherer Abschluss. Der 28-September-Checkpoint bleibt die externe Warteliste.

## Früherer Abschluss: Domain / PrivacyBee, 27. September 2026

Domain Gate A und offizielle PrivacyBee-Einbindung sind technisch abgeschlossen. PR #579 ist gemergt, Runtime-Baseline `39eeaa1de87fc396b080b293c6c97b4a5e397640`, Production `dpl_G4ooyWRW1gnHqdDBnhjMpzXGMnaU` READY; `/privacy` und `/impressum` auf `jetnity.com` samt Navigation live geprüft. Kein Support-Warten, kein Public Indexing. Writer beendet.

Zuerst `docs/ACTIVE_WORK_STATUS.md` und `docs/PRIVACYBEE_INTEGRATION_1_STATUS_2026-09-27.md` lesen. Ältere Aussagen über fehlende Domain-Anbindung oder ungebautes `/privacy` sind durch diesen Abschluss überholt. Andere historische Gates bleiben bestehen; Live-Evidence gewinnt.

## Historische Continuity vom 22. September 2026

Stand: 22. September 2026
Status: **CURRENT-WORK POINTERS UPDATED 22 SEP 2026 / CONTINUITY REFRESH 3 C1–C3 / NORMAL ON LIVE MAIN / #545–#550 #552 CLOSED / #551 REMAINING / HISTORICAL CLOSURES BELOW REMAIN HISTORICAL / LIVE-EVIDENCE GEWINNT**

Canonical current-work checkpoint:

`docs/CHATGPT_NEW_CHAT_CHECKPOINT_2026-09-22.md`

That dated file already exists on `main` from #546. Branch fallback depends on **PR #551 merge / content-version state**, not mere file existence. While Draft #551 is open, read the corrected Refresh-3 content from branch `docs/v1-continuity-refresh-3`. If #551 is merged, read it from `main` and do not reactivate session `bc-e268a98c-10c1-428f-94ae-99f3246f460a`. The 21 September checkpoint remains historical Continuity Refresh 1 capture. The 18 September checkpoint remains historical OS-2 / HOLD-exit evidence:

`docs/CHATGPT_NEW_CHAT_CHECKPOINT_2026-09-21.md`
`docs/CHATGPT_NEW_CHAT_CHECKPOINT_2026-09-18.md`

### 22 September 2026 Continuity Refresh 3 C1–C3 observation (dated pin; reconstruct live)

- #550 / `feat/admin-account-counts-local-proof-1` — **CLOSED / MERGED / POST-MERGE VERIFIED.** Accepted product head `b5bbe211bc82c16da34bc8f48b58f39920af5f5a`. TL PASS [5282850421](https://github.com/Jetnity/jetnity/pull/550#pullrequestreview-5282850421). Merge `34686af3a12317d5eb40ab12056a1188298e04c6`. Closure [5782888984](https://github.com/Jetnity/jetnity/pull/550#issuecomment-5782888984). **LOCAL / UNAPPLIED** only. Session `bc-49dd67e9-5979-44af-9476-1df8bcdfff93` **COMPLETED / NOT ACTIVE**. Do not restart. Earlier R1–R4 and intake `5782510116` are historical.
- #552 / `audit/admin-account-counts-independent-verification-1` — **CLOSED / MERGED / POST-MERGE VERIFIED.** Accepted evidence `3bb98706cb70383f8e9dd41b7250009e1d99ebd1`. TL PASS [5283137155](https://github.com/Jetnity/jetnity/pull/552#pullrequestreview-5283137155). Merge / current main `0d4c871867e7c4daac45af4a737cc032723863ae`. Closure [5783340076](https://github.com/Jetnity/jetnity/pull/552#issuecomment-5783340076). Cursor specialist, **not Guardian**. Session `bc-4a3288b3-eb42-480b-9c37-f74b584e2419` **COMPLETED / NOT ACTIVE**. Do not restart. Intermediate head `cbba1264` is historical.
- #551 / `docs/v1-continuity-refresh-3` — **Jetnity V1 continuity refresh 3**, Generation 1, session `bc-e268a98c-10c1-428f-94ae-99f3246f460a`; footer verified in comment `5782480321` HTML; display name `Jetnity V1 continuity refresh`; UI rename not performed. Remaining assigned current work. If #551 is still open, continue review/fixes. If merged, do not reactivate this session. Do not invent a future merge SHA.

Closed #512/#506/#509/#510/#543/#544/#545/#546/#547/#548/#549/#550/#552 are not current writers. Full Admin D–K remains later-phase and is not a new V1 launch prerequisite. Finding 5.2 / release-gate G remain OPEN after merged local-proof #494. Scheduled Technical-Lead automation remains disabled. Product-Owner primary domain is `jetnity.com` with no implied cutover. After #551, account-count Production/exposure remains separately gated and is not auto-dispatched. Historical OS residuals remain unchanged: `native_scheduled_pass=false`; `native_material_archive_proof=false`; Path-C off-session gap OPEN; credential/role isolation SATISFIED BY EXPLICIT ACCEPTED LIMITATION `5757763756`. Uncommitted work is not claimed backed up. Sections below are historical closures and remain valid as such.

Binding operating standards:

- `docs/JETNITY_TECHNICAL_LEAD_CURSOR_AGENT_OPERATING_STANDARD.md`
- `docs/JETNITY_MULTI_AGENT_OPERATING_SYSTEM.md`
- `docs/JETNITY_GROK_BOT_OPERATING_STANDARD.md`

## 1. Verifizierter aktueller Runtime-Stand

Current repository `main` (re-read 22 September 2026, Continuity Refresh 3 C1–C3): **#552** merge `0d4c871867e7c4daac45af4a737cc032723863ae` — independently reviewed account-count verification evidence (**evidence-only**; not application runtime). Post-merge CI `35777992016` SUCCESS — independently re-read now. Production `dpl_8tg95sUyqkVE6Hw96ra1smAvdbvZ` READY is a dated TL / connected-Vercel receipt in closure `5783340076`; this persist did not re-query the Vercel private API.

Latest application-runtime-changing merge (merged-diff evidence): **#548** `e71218b47c1299397deb2ae3f6a4c264dc695b2b`, accepted `125f2936ef8628c88ac1667d9676317e1feb0885`. Offline HBX hotel adapter foundation only. No live provider activation. Later #549 is docs-only inventory (`e28ab43b`). Later #550 merge `34686af3` is **LOCAL / UNAPPLIED** proof, not a rendered-product runtime baseline. Later #552 is evidence-only. Earlier later-than-#543 runtime: #547 read-only Admin indexing display, then #545 Admin navigation search. #543 / #480 / #435 remain valid dated closures, not the current baseline.

Full #110 NLP remains open. Physical-device/browser-matrix and authenticated create E2E were not claimed.

The Assistant Runtime 1 and #480 pins below are **historical dated closures**, not the current baseline.

Assistant Runtime 1 is **CLOSED / MERGED / POST-MERGE VERIFIED**.

Accepted product head:

`8915ef45849b6544fe6fea201fb1450392c15f83`

Merge commit / verified post-merge `main` at closure:

`fdbd3735c0bfd4993bd78d41a3ab70edd895988c`

Integration evidence:
- PR #435 merged;
- exact-head Guardian PASS;
- exact-head CI #1794 / `35277776782`: SUCCESS;
- exact-head Vercel Preview: READY;
- post-merge CI #1795 / `35286865941`: SUCCESS;
- Vercel Production deployment `dpl_Dni4i6FZDYKvabhEshEra4VDQUa7`: READY;
- no automatic Production Supabase migration occurred.

Always re-fetch live `main` in the next chat. The exact SHA above is a verified Assistant Runtime transition baseline, not an instruction to assume no later commits exist.

Dated historical #480 evidence (original wording; not the current runtime baseline — later #548 offline HBX is the latest application-runtime-changing merge; current `main` is later #552 evidence `0d4c8718`):

Latest verified product/runtime closure baseline: `main@581e8ad1f0d3f80e2631b967568fec51e67555af` after PR #480. Accepted exact head `b7a9764331ec813361f850c52129f624c42c45ca` had CI `35348781454` SUCCESS, Auth job `105611618459` SUCCESS (Development-only), Vercel Preview `dpl_EHxhGsfhLBpbJVimzmryaw2RL9hb` READY and external Jetnity Guardian exact-head PASS. Accepted head -> merge has 0 changed files. Exact-merge Vercel Production `dpl_C58unv1yazveBQ1v7MjdUAiQEaSE` is READY on the merge SHA. The current GitHub connector does not expose push-triggered main-run evidence, so no invisible post-merge Actions run is claimed. A later docs-only continuity merge may advance `main`.

## 2. Paid Assistant smoke evidence

Exactly one bounded paid Preview/Development call passed:
- function `reisebegleiter`;
- model `gpt-5.6-terra`;
- 2196 input / 0 cached / 102 output tokens;
- 3387 ms runtime;
- USD 0.005616;
- persisted Development usage ID `70608b03-dbcd-4d16-8ad3-95a350ed48ba`;
- result `erfolg`;
- reservation-before-call and completion persistence verified;
- no retry/fallback paid call.

After evidence capture:
- branch-specific model kill switch returned to inactive;
- final diagnostic HTTP 425 / model inactive;
- temporary smoke routes/workflows removed;
- no persistent smoke code remained versus the accepted product head.

## 3. Production boundary

Production:

`qscbgcdmivbbnzrcyegn`

Development:

`yfvbxvijcorffwxbxahl`

Post-merge verified Production state:
- 0 total `model_usage` rows;
- 0 `reisebegleiter` rows;
- `20260917090000_modell_reisebegleiter`: not applied;
- `20260917120000_account_visits`: applied;
- Production Assistant model activation remains off/closed;
- no Production paid Assistant call.

The migration chronology is unusual because Production has a later migration but not the Assistant migration. A future Production apply requires a new explicit Product-Owner gate and a forward-only/history-safe plan.

## 4. Agentenstatus

Assistant Runtime 1 Cursor agent:

**`Jetnity assistant runtime 1`**
Generation: **1**
Session: `bc-c94275d6-9625-464f-9cbb-ea932c703043`

Status: **COMPLETED / NOT ACTIVE**.

Dated historical #480-era agent wording (reconstruct current writers live from the header observation; later completed slices include #542 and #543):

No active Cursor coding agent is known at this handoff.

Last completed Cursor slice: **`Jetnity V1 production auth verification 1`**, Generation **1**, session `bc-1d490756-eed2-4390-a8bf-04645bf58082`, model **Cursor Grok 4.6 High Fast**. Final persisted agent state was STOP FOR TECHNICAL-LEAD REVIEW; PR #480 is now merged and that agent/session must not be reconstructed as active work.

Current Product-Owner Cursor parent-model preference: **Cursor Grok 4.6 High Fast**. Do not use Auto; if unavailable, stop/report rather than silently substituting. This replaces prior Opus requirements until changed by the Product Owner.

Do not reactivate the Assistant Runtime 1 session as unfinished work.

Grok Guardian remains an independent observer/challenger/evidence layer. It is not a second Technical Lead and cannot Ready/merge.

## 5. Accepted Assistant Runtime 1 contract

- in-trip Assistant, account-trip only;
- no guest Assistant;
- existing Assistant truth projection reused;
- strict privacy allowlist preserved;
- no passport/MRZ/scan/biometric/health/auth/account/provider-secret expansion;
- no provider/live Official/Safety/Seasonal fetch;
- generated/advisory output only;
- no trip auto-apply;
- no hidden retry/fallback;
- model selects from closed Jetnity-owned typed catalogues;
- Jetnity server renders user-visible strings;
- truth classes remain separate;
- Multi-Traveller/Multi-Citizenship/Multi-Document remain peer options without default/primary/preferred inference;
- cost reservation precedes model call.

Any future Assistant expansion is a new bounded slice. Production migration/model activation is separately gated.

## 6. Multi-Agent Operating System — CLOSED / POST-MERGE VERIFIED

PR **#453 — Define Jetnity Multi-Agent Operating System** is **CLOSED / MERGED / POST-MERGE VERIFIED**.

Accepted exact head:

`afc09b378676d7350101f2ee7b5b2dfd2f93d934`

Merge commit / verified main baseline:

`30855fbb91e11e19f74afbaf1578dc67828714f2`

Evidence:
- branch reconciled non-destructively with then-current `main` before review;
- effective accepted diff: `JETNITY_START_HERE.md` plus `docs/JETNITY_MULTI_AGENT_OPERATING_SYSTEM.md` only;
- exact-head CI #1800 / run `35288958659`: **SUCCESS**;
- exact-head Vercel Preview `dpl_EHufveKDn9J5Jc1VNw3A14899QNA`: **READY**;
- Technical-Lead FINAL PASS on the exact accepted head;
- SHA-locked merge;
- post-merge CI #1801 / run `35289213441`: **SUCCESS**;
- Vercel Production `dpl_G2DWAPB8c2NaThE7FmnQy1Ydfyhd`: **READY** on exact merge SHA;
- no unresolved Vercel toolbar feedback at post-merge verification;
- no runtime, Supabase, Auth/RLS, provider, Production secret/model, paid-call or cost mutation.

The operating system document is now canonical and part of the mandatory startup path in `JETNITY_START_HERE.md`.

**FIRST NEXT ACTION:** reconstruct live state again before selecting any product slice. This closure does not itself authorize or choose a follow-up implementation.

## 6a. V1 Legal Claim Hygiene 1 — CLOSED

PR #457 / issue #456 are closed:
- accepted head `f132ac092ff1bd78e22dde0055a45fe74dab7d24`;
- merge `e534e0f55cb4da5ebdc5222351e4e29e608b1007`;
- exact-head CI run `35292084238`: SUCCESS;
- exact-head Preview `dpl_GnzRuwcv5oMktSbSajh6W8kycaL3`: READY;
- exact-merge Production `dpl_6hpZrab1QPVk1o7m4nNPw4PhZUiX`: READY;
- Login/Register no longer make the unsupported standalone DSGVO/CH-DSG conformity assertion;
- registration consent mechanics were intentionally not changed;
- no Supabase, Production data, provider, secret or cost mutation.

Git comparison shows 0 file differences from accepted head to merge commit. Push-triggered Actions evidence is not exposed by the currently available connector and must not be invented.

## 6b. V1 Admin MFA Loss Recovery Runbook 1 — CLOSED

PR #460 / issue #459 are closed:
- accepted exact head `f0f6c892dc22cfc1cf2cf00093f8740b36155c03`;
- merge `6f79b45a70374518aef0b6f1a9ab4479f0798827`;
- exact-head CI `35294323671`: SUCCESS;
- exact-head Preview `dpl_FY7MzpD7mEAuMQeyncdnbCPW9PJJ`: READY;
- exact-merge Production `dpl_doA4VePRj6BAuAvQXWqQerHUdHqc`: READY;
- accepted head -> merge: 0 changed files;
- separate read-only Guardian review: PASS with no P0/P1/P2;
- later live Production factor deletion remains Product-Owner-gated;
- no live Auth/Supabase mutation or factor deletion happened in this slice.

Guardian evidence issue #461 is closed completed. Do not reconstruct #459/#460 as active implementation.

## 6c. V1 Incident Process 1 — CLOSED

PR #464 / issue #463 are closed:
- accepted exact head `eeff277e319b6ea5d4fb4a202b900652030c7506`;
- merge `3fcebbb128a1fd3c157073ed903518b6ad3f6566`;
- exact-head CI `35325063544`: SUCCESS;
- exact-head Preview `dpl_GFuvVfHmVBqFdeSE4MUW7BbxKec8`: READY;
- external Jetnity Guardian targeted recheck: PASS, P3 resolved, no new P0/P1/P2/P3;
- exact-merge Production `dpl_EK8FfncRZA2nknr7zM7sMRZrdQ48`: READY;
- accepted head -> merge: 0 changed files;
- audit 5.5 process half closed; tooling half remains OPEN / Product-Owner-gated;
- no live runtime/Auth/RLS/Supabase/provider/secret/env/cost mutation.

Guardian workflow correction: **Jetnity Guardian is the Product Owner's separate Guardian app, never a Cursor agent/session.** The Technical Lead supplies the ready-to-paste Guardian prompt; the Product Owner runs it. Cursor Grok 4.6 High Fast remains only the current Cursor implementation model.

## 6d. Parallel V1 remediation group — CLOSED

Three disjoint slices were implemented in parallel and integrated serially:

### PR #472 / issue #469 — Admin Revenue Truth 1
- accepted head `cb5ec6601e10ad9ec421a6a960dcead957b4afef`;
- merge `b051b2c2c08572b8948d24deb013d930d77ec503`;
- CI `35328619930`: SUCCESS;
- Preview `dpl_vQraWALQNEYvR7pWU3fqci97FFoS`: READY;
- Production `dpl_2mo4Zm77Z8PiBr863ck16miEhc5E`: READY;
- unsupported revenue/conversion truth removed from admin overview.

### PR #471 / issue #468 — Account Error Boundary 1
- accepted head `93ae93d727560c0154fb0dba6d3c8a032a73b71b`;
- merge `d0a940c28b46f6435f9215a4fe428fa09fd4cf2d`;
- CI `35333116999`: SUCCESS;
- Preview `dpl_9uDsTGWVotFGDE7uHfk3i1ATV4L9`: READY;
- Production `dpl_HWeaF4BdegEB9koDEoPfEecFJtpx`: READY;
- TL P2 raw-Production-error logging issue fixed before merge.

### PR #470 / issue #467 — Support Process 1
- accepted head `992148303700c2abcb181875edb994eb865e8554`;
- merge/current baseline `9a3fe265dc47864897ab9f7da1c0ae7e9765a778`;
- CI `35334515586`: SUCCESS including Auth configuration;
- Preview `dpl_5mGwk2ptmy1rsCPgyU59zayLkhB9`: READY;
- external Jetnity Guardian: **PASS — prior P1 resolved**;
- Production `dpl_A9QFhq6hrj5pXohE1tMX2nd2UDhV`: READY;
- TL P1 account-existence/status disclosure path fixed before merge.

Audit findings 4.1 process half, 4.2 and 6.3 are closed. Do not reconstruct #467/#468/#469 or #470/#471/#472 as active work.

No product follow-up is selected by this handoff. Reconstruct live state before choosing the next slice.

## 6e. V1 Data Portability / Cookie Hygiene group — CLOSED

### PR #477 / issue #475 — Cookie Consent Hygiene 1
- accepted head `f4bdd74626a0c079f8395bcdabe06c1765ea5565`;
- merge `ac3539d9ceff4e96308a48c51d2d317927245b54`;
- CI `35337224693`: SUCCESS;
- Preview `dpl_BGBN6ChgFpURWBZK5xihJ8nVezPy`: READY;
- Production `dpl_DGH3PW31YhX6Ge4nX7JTBAXVBw7E`: READY;
- orphaned false-processing CookieConsent artefact removed; no replacement tracker/banner/legal text.

### PR #476 / issue #474 — Account Data Export 1
- accepted head `f58a3902382c2bbf458bf0be0d977eaa2aadaef0`;
- merge/runtime baseline `57efdb2b796e5d99e0bf0010c5d1ef5af3842af7`;
- CI `35342076752`: SUCCESS including Auth configuration;
- Preview `dpl_AVzFSpwuCc2gJRLDk8qwvAn3R3nH`: READY;
- external Jetnity Guardian: **PASS — prior P2 resolved**;
- Production `dpl_7DRw8h3PQ3zU2FyzaNiGECJ5Wx1q`: READY;
- session-bound RLS JSON export added without service role/migration/database mutation;
- exact 13-table scope with explicit column allowlists;
- TL P2 wildcard-column auto-expansion issue fixed before merge;
- no legal-completeness/deletion claim; throttle/snapshot residuals remain documented.

Audit finding 2.1 is closed for this scoped V1 product export, and 1.2(a) is closed. Account deletion/retention, legal content and automated observability remain separate unresolved/gated work. Credentialed Production Auth verification is CLOSED via #479/#480; its verified residuals are the separate P0 SMTP provider/secret gate and P2 Production redirect-write gate.

No product follow-up is selected by this handoff. Reconstruct live state before choosing the next slice.

## 6f. V1 Production Auth Verification 1 — CLOSED

PR #480 / issue #479 are **CLOSED / MERGED / POST-MERGE VERIFIED**:
- accepted exact head `b7a9764331ec813361f850c52129f624c42c45ca`;
- merge/runtime closure baseline `581e8ad1f0d3f80e2631b967568fec51e67555af`;
- accepted head -> merge: **0 changed files**;
- exact-head CI `35348781454`: **SUCCESS**;
- Auth job `105611618459`: **SUCCESS**, normal Development `auth:pruefen` only;
- exact-head Preview `dpl_EHxhGsfhLBpbJVimzmryaw2RL9hb`: **READY**;
- external Jetnity Guardian comment `5730907932`: **PASS** on the accepted exact head;
- exact-merge Production `dpl_C58unv1yazveBQ1v7MjdUAiQEaSE`: **READY**;
- prior TL P3 on the `AUTH.md` Production-remotes rationale was corrected by the same Generation-1 agent/session before final review.

Verified Production truth:
- project `qscbgcdmivbbnzrcyegn`: **ACTIVE_HEALTHY**;
- migration `20260827170000_admin_aal2_data_plane_alignment` is already applied — **no second apply**;
- `public.aktuelles_admin_aal2()` is live and checks JWT `aal='aal2'`;
- all five current `darf_*` admin capabilities require current AAL2;
- Audit 3.3 is resolved and Audit 3.7 is Production-verified;
- Production Auth snapshot: `site_url=http://localhost:3000`, empty `uri_allow_list`, HIBP enabled, Auth rate limits verified, TOTP enroll/verify enabled, low-AAL disallowed, unverified-email sign-in disallowed.

Residual launch risks stay explicitly open:
- **P0 3.8:** no production-capable SMTP; `rate_limit_email_sent=2`. Provider + secret choice is Product-Owner-gated.
- **P2 3.6:** Production redirect configuration is localhost + empty allowlist. Remediation is a separate Production Auth write gate.

The slice performed **no Production Auth write, DB mutation/migration/RLS change, test-user action, provider/SMTP activation, secret mutation or new cost**. No follow-up remediation is automatically selected.

## 7. Open PRs / historical clutter

PR #453 is merged and must not be treated as active work.

Known historical/stale Draft PRs from the last reconstruction:
- #52, #50, #40, #39, #28.

They are not current runtime work merely because they remain open. Re-fetch live before closing, reactivating or integrating any of them.

## 8. Product state / future work

Closed:
- Flight Multi-Leg;
- Flight 0..N Multi-Provider orchestration;
- Destination Essentials 1;
- World Map planned-account truth foundation;
- Realistic World Cartography 1;
- Assistant Truth Context 1;
- Assistant Runtime 1;
- Mobile Accessibility 1.

Still distinct/future:
- real Flight/Hotel/Activities Commercial Truth where provider/external access is required;
- real Official Entry Requirements evidence;
- Temporal Readiness on real evidence;
- broader real-device/mobile/PWA quality;
- account/privacy/legal/ops/monetization minimum;
- final V1 Definition of Done and Release Readiness.

Explicit Visit History 1 / Product directive #441 is **already CLOSED / COMPLETED** and must not be reconstructed as future work. Planned ≠ visited remains an invariant.

No future slice is automatically selected by this handoff.

## 9. Provider decision / Product-Owner direction

Provider inquiries remain deferred. Jetnity continues provider-neutrally.

Therefore no provider is Primary/Default and the following remain closed unless explicitly approved:
- provider application/signup/contact;
- Terms/DPA/contract acceptance;
- real provider secret/live API use;
- paid/live provider calls;
- Production S6 activation;
- Commercial Provenance runtime writer;
- Production provider activation.

## 10. Hard Traveller / Truth invariants

> **1 Traveller → mehrere Staatsbürgerschaften → mehrere Reisedokumente/Credentials → kontextabhängig bewertete Optionen.**

Never infer default/primary/preferred citizenship or passport, array order as truth, Residence → Citizenship or Issuer Country → Citizenship.

> **OFFICIAL TRUTH ≠ PROVIDER TRUTH ≠ JETNITY RECOMMENDATION ≠ COMMUNITY OPINION ≠ GENERATED SUGGESTION.**

`unknown ≠ not_required`. `unavailable ≠ not_required`. `stale ≠ current`. LLM ≠ Official Truth. Planned ≠ visited.

## 11. Mandatory new-chat procedure

The next Technical Lead must:
1. read `JETNITY_START_HERE.md`;
2. read `docs/JETNITY_TECHNICAL_LEAD_CURSOR_AGENT_OPERATING_STANDARD.md`;
3. read `docs/JETNITY_MULTI_AGENT_OPERATING_SYSTEM.md`;
4. read `docs/JETNITY_GROK_BOT_OPERATING_STANDARD.md`;
5. read `docs/CHATGPT_NEW_CHAT_CHECKPOINT_2026-09-22.md` (file already exists on `main` from #546; while #551 is open, read the corrected Refresh-3 content from `docs/v1-continuity-refresh-3`);
6. read `docs/ACTIVE_WORK_STATUS.md` and this handoff;
7. fetch live `main`, all open PRs/issues and relevant branches;
8. verify GitHub Actions, Vercel, review threads and current agent/Guardian evidence;
9. inspect Supabase only when the selected scope requires backend/data/security/Production truth;
10. preserve all Product-Owner special gates and the no-automatic-follow-up rule;
11. only after live reconstruction select the smallest responsible next bounded slice, if one is authorized and no higher-priority review/blocker exists.

Verified transition baseline after PR #453 integration: `30855fbb91e11e19f74afbaf1578dc67828714f2`. A later continuity-only merge may advance repository `main`; always re-fetch live.

**LIVE-EVIDENCE GEWINNT IMMER. MACHINE MODE NORMAL. CURRENT-WORK CHECKPOINT 22 SEP 2026. RE-FETCH LIVE #551. MAIN 0d4c8718 = #552 EVIDENCE-ONLY. LATEST RUNTIME-CHANGING MERGE #548 OFFLINE HBX, NOT LIVE PROVIDER. #545–#550 #552 CLOSED. #550 LOCAL/UNAPPLIED CLOSED. #551 REMAINING ASSIGNED CURRENT WORK. #512/#506/#509/#510 CLOSED. JETNITY.COM IS PO PRIMARY DOMAIN, NO CUTOVER. ASSISTANT RUNTIME 1 IST CLOSED. MULTI-AGENT OPERATING SYSTEM IST KANONISCH. EXPLICIT VISIT HISTORY / #441 IST CLOSED. V1 LEGAL CLAIM HYGIENE 1 / #457 IST CLOSED. V1 ADMIN MFA LOSS RECOVERY RUNBOOK 1 / #460 IST CLOSED. V1 INCIDENT PROCESS 1 / #464 IST CLOSED. V1 SUPPORT PROCESS 1 / #470 IST CLOSED. V1 ACCOUNT ERROR BOUNDARY 1 / #471 IST CLOSED. V1 ADMIN REVENUE TRUTH 1 / #472 IST CLOSED. V1 COOKIE CONSENT HYGIENE 1 / #477 IST CLOSED. V1 ACCOUNT DATA EXPORT 1 / #476 IST CLOSED. V1 PRODUCTION AUTH VERIFICATION 1 / #480 IST CLOSED. JETNITY GUARDIAN = SEPARATE PRODUCT-OWNER GUARDIAN APP, NIE CURSOR. CURRENT CURSOR MODEL: GROK 4.6 HIGH FAST, KEIN AUTO. TL AUTOMATION DISABLED. PRODUCTION ASSISTANT MIGRATION/MODELLAKTIVIERUNG BLEIBT GESCHLOSSEN. KEIN AUTOMATISCHER FOLGESLICE.**
