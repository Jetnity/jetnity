# Jetnity – Architektur

## 01.01.2027 – Reiseplan: Rahmen, Ablauf und Ideen

Übersicht und Reiseplan teilen sich einen Rahmen. «Organisieren», Vorbereitung und Einreise liegen ausserhalb und sind davon unabhängig.

| Baustein | Aufgabe |
|---|---|
| `components/trips/TripWorkspace.tsx`, `ReiseRahmenKontext` | Hält Ansicht, Karte und Tagesleiste. Die Markierung `data-reise-stil` begrenzt alle Stile auf diese zwei Ansichten (`components/workspace/reise-*.css`). |
| `components/trips/reiseplan/Reiseablauf.tsx` | Zeigt Ziele, Tage und offene Strecken. Liest `routeModell`, `planStrecken` und `offenInReise`, leitet nichts selbst ab. |
| `components/trips/reiseplan/useOrtHinzufuegen.ts` | Ein Speichervorgang zur Zeit, Entwurf je Tag, gleiche `clientRef` beim Wiederholen. Schreibt über den bestehenden Weg `onPunktAnlegen` für Gast und Konto. |
| `lib/trips/reiseideen.ts` | Ideen je Ziel über die Ortskennung. Statisch, ohne Abruf. Thailand kommt aus `lib/trips/organisieren/katalog.ts`. |
| `docs/REISEIDEEN_QUELLEN.md` | Quelle und Prüfdatum je Idee. `lib/trips/reiseideen.test.ts` verlangt Wortgleichheit. |

Keine neue API, Tabelle oder Anbieteranbindung (ADR-0285, ADR-0286, ADR-0288, ADR-0289).

## 31.12.2026 – Widerruf bei mehreren geöffneten Reisen

Vor dem Banner richtet der [CMP-Start](lib/privacy/privacybee-cmp/bootstrap.ts) auf dem lizenzierten Ursprung eine gemeinsame Änderungsnummer ein. Sie sperrt veraltete Dokumente. Ausschliesslich die geprüfte PrivacyBee-API kann die zweckgebundene Freigabe bestätigen. Suchauftrag und Ausführung müssen dieselbe gültige Nummer sehen. Für Karte und Wetter gilt weiterhin die eigenständige, flüchtige Zustimmung. Die [Abnahme](docs/CMP_FLUG_LIVE_FIX_1_2026-12-31.md) trennt die lokalen Prüfungen von der offenen Kontofrage.

> 30.12.2026 · Beide Dokumente des [Flug-Widgets](widgets/travelpayouts/README.md) prüfen vor dem Laden eines Anbieters den unmittelbaren Einbettungskontext zusätzlich zur CSP. Der aktuelle Einwilligungsentscheid und das Entfernen des Rahmens bleiben Aufgabe der App.

## 30.12.2026 – PrivacyBee und die optionalen Reiseanbieter

Jetnity prüft die aktuelle PrivacyBee-Entscheidung für bannergebundene Dienste im geöffneten Bereich. Der [Dienstvertrag](lib/privacy/privacybee-cmp/dienste.ts) trennt fachliche Zwecke von technischen Voraussetzungen. Anbieterfreigaben bleiben eigenständig. Gemäss PO-Ausnahme vom 30.12.2026 um 19:36 CET verwenden nur Google-Reisekarte und Reisewetter je eine eigene widerrufbare Zustimmung in der geöffneten Ansicht. Das Banner entscheidet über keine dieser zwei Funktionen. Kartenpilot und Wetterquote bleiben eigenständige Schranken. Die [Anbieter-Matrix](docs/WORKSPACE_CMP_FLUG_COORDINATED_LIVE_RELEASE_1_R1_FINAL_2026-12-30.md) beschreibt die Datenflüsse und die Stilllegung der bisherigen Vermittlung.

## 30.12.2026 – Jetnity Pro und die isolierte Abrechnung

Die Preis-, Konto- und Admin-Ansichten nutzen reine Anzeigedaten aus `lib/jetnity-pro/`. In der Auslieferung fehlen Datenquelle und Kaufaktionen. Nur die [lokale Prüfung von Slice 4](docs/STRIPE_SLICE_4_2026-12-30.md) verbindet die Komponenten mit einem synthetischen Anbieter und den bestehenden SQL-Verträgen. Sie liest den kanonischen Abo-Stand, trennt Rückkehr und Bindung von der Übernahme und verwendet für Webhooks die Integration aus #1390. Keine neue Datenbankstruktur, Route zum Schreiben oder Aktivierung.

## 24.12.2026 – BG1 V11 für eine geprüfte Provider-Änderung, nicht installiert

Vorbereitet ist eine append-only Nachfolgerzeile `official_v3_guard_private.bg1_prod_provider_change_inc109_v11` auf der Production-Baseline V8. `assert_catalog_v1()` würde den V8-Katalog mit genau einem ersetzten Element gegen den Live-Katalog vergleichen; alles andere sperrt weiter. `catalog_status_v1()`, Incident-Latch, Prüflauf und Owner-Resume bleiben unverändert. ADR-0279, [Handoff](docs/OFFICIAL_TRUTH_BG1_PROVIDER_CHANGE_INC109_2026-12-24.md).

## 23.12.2026 – Abschnittsunterlagen bleiben ein vorbereiteter Workspace-Vertrag

Unterlagen sind nutzerbereitgestellte Dokumente am Originalplanpunkt. `types/trips.ts` bleibt unverändert; der isolierte Vertrag liegt in `lib/trips/abschnittsunterlagen.ts`. Es gibt keinen Produkt-Bucket und keine Dokumentfelder am Reisegraphen. Solange keine Storage-Architektur installiert ist, bleibt der normale Produktpfad fail-closed. [Vertrag](docs/WORKSPACE_ABSCHNITTSUNTERLAGEN_2026-12-23.md).

## 23.12.2026 – Flugnummer je Segment bleibt ein vorbereiteter Workspace-Vertrag

Manuelle Flugsegmente können später eine optionale Nutzer-Flugnummer tragen. `lib/route/domain.ts` und `types/trips.ts` bleiben unverändert. Die Angabe liegt im bestehenden `routeItinerary`. Solange der SQL-Kandidat nicht installiert ist, bleibt der normale Schreibpfad fail-closed. [Vertrag](docs/WORKSPACE_FLUGNUMMER_JE_SEGMENT_2026-12-23.md).

## 23.12.2026 – Endpunktzeitzonen bleiben ein vorbereiteter Workspace-Vertrag

Manuelle Verbindungen und Flüge können später zwei optionale IANA-Zeitzonen tragen: Abfahrt und Ankunft. `types/trips.ts` bleibt unverändert; der Workspace-Vertrag liegt in `lib/trips/endpunkt-zeitzonen.ts`. Das alte Einzelfeld `time_zone` wird nicht doppelt belegt. `ManuelleVerbindung` bleibt unverändert. Solange der additive SQL-Kandidat nicht installiert ist, bleibt der normale Schreibpfad fail-closed. [Vertrag](docs/WORKSPACE_ENDPUNKTZEITZONEN_2026-12-23.md).

## 22.12.2026 – Eigene Autofahrt bleibt ein manueller Transfermodus

`trip_items.kind = transfer` trägt zusätzlich den manuellen Wert `mobility_mode = car` («Eigenes Auto»). `types/trips.ts` bleibt der installierte Vier-Werte-Pin; der Workspace-Vertrag liegt in `lib/trips/eigene-autofahrt.ts`. Suche und Provideroptionen verwenden weiter nur `rail`, `bus`, `ferry` und `transfer`. Solange der additive SQL-Kandidat nicht installiert ist, bleibt der normale Schreibpfad fail-closed. [Vertrag](docs/WORKSPACE_EIGENE_AUTOFAHRT_2026-12-22.md).

## 10.12.2026 – Änderungen ausprobieren

Die manuelle Änderung erzeugt die hypothetische Variante im Workspace. Beide Seiten verwenden Trip Audit V2, Aufenthalte und Kostenbild. Der bestehende Speicherpfad prüft bei Übernahme zusätzlich den Fingerprint der Ausgangsfassung. Die Node-Foundation prüft gespeicherte Bestände weiterhin an ihrer eigenen Eingabegrenze. [Fachlicher Vertrag](docs/WORKSPACE_CHANGE_IMPACT_V2.md).

## 08.12.2026 – Reiseprüfung und nächste Schritte

Die Übersicht berechnet einen begrenzten Bericht aus dem gespeicherten Reisegraphen. Die Reiseprüfung und «Als Nächstes» verwenden dieselben Befunde und Original-IDs. Zeitprüfung, Aufenthalte, Nachtabdeckung, Mobilität, Kostenbild und vorhandene Einreisehinweise behalten ihre fachlichen Verträge. [Vertrag und Prüffälle](docs/WORKSPACE_TRIP_AUDIT_V2.md).

## 05.12.2026 – Aufenthalte als Ansichten des kanonischen Reisegraphen

TL-Nachkorrektur: Die Anzeige referenziert das unveränderte Originalobjekt mit einem rein abgeleiteten Anzeigezeitpunkt und gegebenenfalls Flugteilindex. Jeder vorhandene Flight-Leg bindet seinen ersten Start und seine letzte Ankunft getrennt; Umsteigeorte innerhalb eines Legs werden dadurch nicht zu Aufenthalten. Sortierung und Anzeige verwenden dieselbe lokale Zeit. Ein zulässig auf einen anderen Etappenort verschobener Eintrag bleibt als offene Zuordnung am gespeicherten Ort und am eingeplanten Tag sichtbar. Die reine Tagesverschiebung schreibt weder Ortsbindung noch Flugdaten um; Kosten lesen weiterhin ausschliesslich den kanonischen Graphen.

Draft #1340 projiziert vorhandene Einträge in Ankommen / Hier bleiben / Hier unternehmen / Weiterreisen. Strukturierte Endpunkte und lokale Datumsbereiche binden einen Reiseabschnitt eindeutig an Aufenthalte; beide Seiten verwenden dieselbe ID. Wiederholte Orte und widersprüchliche Kopien werden nicht geraten. Die manuelle Gast-/Kontobearbeitung schreibt ausschliesslich bestehende Felder, mit frischem Original und Versionsbedingung. Buchungs- und Herkunftsschutz bleiben erhalten. Nutzerpreise sind nur für transfer/rental_car freigegeben. Ohne Endpunktzeitzonen wird aus Ortszeiten keine Reisedauer errechnet. Keine Migration, neue API oder Anbieteraktivierung. [Vertrag, Speicherlücken und Tests](docs/WORKSPACE_AUFENTHALT_REISEABSCHNITTE_2026-12-05.md).

> 18.11.2026: Flight discovery preview reuses the native airport catalog and existing consent/sandbox boundary; an isolated official Popular Routes widget supplies indicative prices. [Scope and validation](docs/FLIGHT_DISCOVERY_2026-11-18.md).

## CH→DE in Dev: reguläre Claim-Fortsetzung und regelmäßiger Import — 14.11.2026

Der aktuelle Dev-Auftrag läuft in [#1197](https://github.com/Jetnity/jetnity/pull/1197); die folgenden datierten R41-Einträge bleiben Historie. BG1, sein öffentlicher Status sowie Recovery2 und Recovery3 sind in `yfvbxvijcorffwxbxahl` installiert und durch echte Folge-Crons geprüft. Die erste Dev-Veröffentlichung folgte auf den vollständig grünen CI4245 am Head `b7426918`. Der neue normale Quellenlauf auf `d6a264aa` veröffentlichte am 14.11.2026 um **21:20:24 UTC Regelversion 2**; Quellenprüfung 21:18:53 UTC, Versionsgeburt 21:18:56 UTC, Ablauf **22:18:56 UTC**. Nach dem unterbrochenen ersten Tick bestätigte die UI-Fortsetzung derselben gespeicherten Auftrags-/Lease-Kennungen die Veröffentlichung. Der Source-START-Zähler blieb dabei 5; kein Ersatzlauf und keine neue Owner-Freigabe. [Verlauf der vorhandenen Recovery](docs/OFFICIAL_TRUTH_DEV_GUARD_RECOVERY_1_HANDOFF_2026-11-14.md).

Der folgende Korrekturstand übergibt echte S1-Lese-, Attest-ACK-, Quellen- und Proof-Nachweise innerhalb derselben privaten Laufzeit einmalig weiter. Separate Abschluss- und Veröffentlichungsschritte erwerben jeweils eine neue tatsächliche MA1-Beobachtung derselben Epoche. Ein abgelaufener Fünf-Sekunden-Beleg wird dadurch weder verlängert noch wieder gültig. Die bestehende Dreißig-Sekunden-Gesamtgrenze und die Datenbankprüfungen bleiben erhalten.

Die Dev-Owner-Seite bewahrt gewöhnliche Auftrags-/Lease-Kennungen vor dem ersten Versand im Sitzungsspeicher auf. Eine ausdrücklich ausgelöste Fortsetzung verwendet genau diese Root-Kennungen unter erneuter Owner-/AAL2-/Dev-Prüfung und liest den tatsächlichen Datenbankzustand. Der Browser erhält keinen Ausführungstoken und entscheidet nicht über einen Abschluss. Recovery3 ergänzt separat ausschließlich den realen Verlauf mit Claim3 ohne START und dem unklaren START4. Ihre echte Installation, der Folge-Cron und die separat bestätigte Owner-Stilllegung sind abgeschlossen; alte Quellen und Retirements bleiben erhalten. Production bleibt ausgeschlossen.

Der reguläre Folgeauftrag am 14.11.2026 um 22:03 UTC belegte einen zusätzlichen Fortsetzungsfehler: Enqueue und Claim wurden gespeichert, ein START entstand nicht; nach Ablauf der ursprünglichen Claim-Lease bestätigte ein Resume nur noch diesen abgelaufenen Claim. Regelversion 2 lief deshalb um 22:18:56 UTC regulär ab; die Besucheransicht blendete sie aus. Der enge Nachfolger leitet innerhalb derselben Root-Anfrage begrenzte Folgeclaim-IDs deterministisch ab und bindet sie an denselben ursprünglichen Enqueue-Job. Ein Folgeclaim verlangt einen tatsächlich abgelaufenen, exakt bestätigten Vorgänger und `execution_read=absent`; UNKNOWN ist kein Abwesenheitsbeleg. PREPARED und COMPLETED werden über ihren tatsächlichen Originalclaim fortgesetzt. Die gesamte Vorgängerzeile bleibt bis zum normalen atomaren CAS gebunden, damit ein späterer Quellenjob nicht übernommen wird. Bestehende Attempt-, MA1-, START-, Quoten- und Zeitgrenzen gelten weiter. Diese Korrektur benötigt weder ein neues Quellen-Enqueue noch eine erneute Owner-Freigabe oder eine Änderung der M04-SQL-Schnittstelle; der aktuelle Test-/Live-Abnahmestand steht in #1197.

Bei einer Fortsetzung kann `openVerification` echte HTTP-Originale erneut erwerben. E1 und Publication prüfen diese Receipts deshalb mit einer tatsächlichen Uhr nach dem abgeschlossenen Open. Die normalisierte Uhr darf weder rückwärts laufen noch den Rechtstag wechseln oder die ursprüngliche exklusive Gültigkeitsgrenze erreichen. Quelle, Decision, Vorgänger, Archiv, Signal und private Receipt-Identität bleiben vollständig geprüft. Weder MA1-Cap, Invocation-Budget, Quellenfrische noch Projektionsgeburts-/Ablaufzeit werden durch diese spätere Beobachtung erneuert.

**Kandidat, noch nicht aktiviert:** Der private [Dev-Importsender](scripts/db/official-truth-v3-dev-import-schedule-1/README.md) nutzt das vorhandene `pg_cron`/`pg_net`. Ein minütlicher Tick führt den gespeicherten Zyklus weiter; nach bestätigter Veröffentlichung wird der nächste normale Quellenlauf 40 Minuten nach dem ursprünglichen Zyklusbeginn fällig. `start` und `resume` behalten dieselben IDs. Nur eine HMAC-bestätigte Veröffentlichung schließt den Zyklus ab; unklare Antworten, acht erfolglose Versuche je Phase oder 25 Minuten führen zur Prüfung desselben Auftrags. Die 24-stündige Quellenqualifikation allein erneuert die einstündige Projektion nicht. Der Sender durchläuft deshalb die normale Quellen-, Methoden-, Versions- und Veröffentlichungskette und verändert keine alten Fristen.

Anfragen und Antworten verwenden getrennte HMAC-SHA256-Domänen. Der Signierschlüssel bleibt in Dev Vault und der branchgebundenen Sensitive-ENV; er gelangt nicht in die beim Provider für `PUBLIC` zugänglichen Netztabellen. Die separate Vercel-Zulassung gilt nur für den festen Preview-Alias. Ihre Erneuerung liest einen Cookie über genau diesen Host; ohne JWT-`exp` endet die lokale Verwendung spätestens sieben Tage nach `iat`, mit `exp` früher. Die Erneuerung wird 24 Stunden vor dieser Grenze fällig. Ausgelesene Metadaten sind kein Signaturbeweis: Vercel prüft den Zugang, und erst die separat signierte Importantwort belegt eine Veröffentlichung. Ein Netztabellen-Schreiber kann den Transport stören, aber keinen gültigen Importabschluss erzeugen.

Die Aktivierung verlangt außerdem den separat geprüften Nachfolger `rolling_24h_v2` für M04: 64 STARTs und 256 Queue-Operationen im rollierenden 24-Stunden-Fenster, gemeinsam mit manuellen Läufen und mit Reserve vor einem neuen Zyklus. Lebenszeitzähler und vollständige Nachweise bleiben erhalten; weder Counterreset noch neue Subjektidentität umgehen die bisherige Begrenzung. Vollständige CI des gemeinsamen Kandidaten, tatsächlicher Cron-Versand, signierte Veröffentlichung, gespeicherter Folgetermin vor Ablauf und anschließender vollständiger BG1-Beleg stehen als Live-Abnahme noch aus. Production, Merge, #1198 und neue Kosten bleiben beim Product Owner; die 206-Ziele-Recherche bleibt `RESEARCH_ONLY` und wird nicht importiert. [Production-Ausführungsplan und offene Zielartefakte](docs/OFFICIAL_TRUTH_CH_DE_PRODUCTION_READINESS_2026-11-14.md).

<!-- OFFICIAL_TRUTH_V3_M04_POINTER_BEGIN -->

**12. November 2026 — M04 R41: tatsächlicher Main-Lauf fehlgeschlagen; unmittelbarer Review-Fix in derselben Generation4-Sitzung.** Main ist `4313049c2a8c276f2a63101dda8df996327230e0`, Tree `5a331f1a8846e8dc07a3e0a6de033fcf8da7400f`. #1190 ist gemergt, sein eigener [Push-Lauf 43150141948 / #4117 / Versuch 1](https://github.com/Jetnity/jetnity/actions/runs/43150141948) ist **FAILURE**. M04 erreicht 24 vollständige Prüfgruppen; Gruppe 25 überschreitet das feste 240-Sekunden-Budget beim 64. Start, sechs weitere Gruppen werden nicht ausgeführt. Die übrigen sechs CI-Jobs sind erfolgreich; Core und Aggregate schlagen fehl. Sauberes Cleanup ersetzt die fehlenden Prüfungen nicht. [Vollständige Root-Fehlerevidence](https://github.com/Jetnity/jetnity/pull/1190#issuecomment-6814174877).

**Erster offener Schritt:** [R41 / V31 v3](https://github.com/Jetnity/jetnity/issues/751#issuecomment-6814186404) mit [Phase B1](https://github.com/Jetnity/jetnity/issues/751#issuecomment-6814328565). Tatsächlicher Implementierer bleibt **Jetnity Official Truth V3 Durable Jobs1 — Codex Generation4**, erreichbare ursprüngliche Sitzung `/root/m04_durable_jobs_writer_g4`. Der eng begrenzte Native-Test-Fix lässt genau die beiden unabhängigen Quotenprüfungen auf demselben bestehenden Cluster überlappen. Alle 520 Fixed-Aufrufe, 256 Ledger-Commits, 64 Starts mit echter 65.-Claim-Verweigerung, sämtliche 31 Prüfgruppen, beide R9-Nachweise und die Zeit-/Ressourcengrenzen bleiben verbindlich. Produkt-SQL und alle 17 übrigen M04-Quellen bleiben exakt. Keine gemessene Beschleunigung oder Production-SLO wird vorweggenommen.

[Versionierter Auftrag](docs/official-truth-product-v3/M04_RECOVERY_R41_TASK_V1.md), [Root-Quellreview und Abnahmegrenzen](docs/official-truth-product-v3/M04_RECOVERY_R41_ROOT_REVIEW_V1.md), [vollständige originale PR-/fehlgeschlagene Main-Evidence](docs/official-truth-product-v3/M04_RECOVERY_R41_EVIDENCE_V1.json), [aktueller Handoff](docs/official-truth-product-v3/M04_HANDOFF_V1.md). Dies ist der datierte Vorpublikationsstand des R41-Pakets: unabhängiges Paketreview, eigene frische CI/Preview, Root-Ready/Expected-Head-Merge und eigene tatsächliche Main-/Production-Abnahme bleiben erforderlich. Spätere Ergebnisse stehen im zugeordneten PR und [#751](https://github.com/Jetnity/jetnity/issues/751); kein Selbstattestations-Commit-Zyklus.

**#917 ist sauber administrativ abgelöst und CLOSED / not_planned.** [Abschlussdisposition](https://github.com/Jetnity/jetnity/issues/917#issuecomment-6814301389): OPEN #1162 übernimmt die echte öffentliche CH→DE-Antwort; OPEN #1139 behält die tatsächlichen Ziel-/Autoritäts-/Installationsbedingungen. Der menschliche Run2 ist für die beobachteten Stage1-Funktions-/Konfigurations-/ACL-/Fingerprint-Felder anerkannt. Tatsächliche Ledger-ID und Historienabgleich bleiben unbekannt, Stage2 historisch NOT_ATTEMPTED; der Plattform-STOP bleibt unverändert. Ticketabschluss ist kein Installations- oder Release-PASS. #1142 ist nicht als installiert abgenommen; MA1 verlangt dessen echten Guard. #1131 ist unabhängig **NOT_REQUIRED** und bleibt unberührt.

Alle fünf Schritte einschließlich D1 und erweitertem Pilotfenster sind bereits vom Product Owner genehmigt; keine erneute Freigabe-Rückfrage. Ausschließlich CH→DE hat Priorität, Zieltermin **15. November 2026**. Die AA-Probe ist separat SOURCE_ONLY geprüft, jedoch unveröffentlicht, unarmed / Run0 und nach repariertem Main neu zu binden. Aktuelle Quellenqualifikation, Fenster über den 13. November, tatsächliche D1-/Import-/Cache-/Job-/Update-Verbindungen und gehostete Installation bleiben offen. **Die erste echte öffentliche CH→DE-Antwort ist nicht live.** Production `dpl_FLBpBApGDVwQen2K6YcAJjUqZWJk` ist READY/exakt Main4313049 und beide öffentlichen Aliase sind zugeordnet; das ersetzt keinen fehlenden fachlichen oder CI-Nachweis. Historische R40-PASS-Receipts bleiben datierte Evidence, keine Gates für R41.

<!-- OFFICIAL_TRUTH_V3_M04_POINTER_END -->

> **09.11.2026 – Official Truth Produktziel V3, Implementierung beauftragt:** [Programm #1162](https://github.com/Jetnity/jetnity/issues/1162) beginnt mit dem gemeinsamen S0-Vertrag in [Draft #1163](https://github.com/Jetnity/jetnity/pull/1163). Erst dessen unabhängig geprüfter, exakt gepinnter Stand trägt die parallelen Teile Import/Schnittstelle (I1), Besucher/Cache (U1) und Überwachung/Versionierung (M1). [PROGRAM V1](docs/official-truth-product-v3/PROGRAM_V1.md) hebt den früheren Plan-only-Auftrag für diese Implementierungen auf. Die konkrete Methodenfreigabe sowie Datenbank-/Production-Aktivierung bleiben getrennte Owner-Gates.

### Architekturgrenzen des V3-Auftrags

Kanonische Länder, `RegelScope`/Evidence, `RegelFakt`, strukturierte regulatorische Bedingungen, Quellen-/Content-Identitäten und Research-Identitäten werden wiederverwendet. Neue Transporthüllen sind keine zweite Truth-Registry und verleihen keine Herkunfts- oder Schreibautorität. Ein zulässiger Vorschlag ist untrusted; ein richtiger Hash, ein Registry-Host oder ein selbst geliefertes Freigabefeld ersetzt weder Quellenzuständigkeit noch Originalmaterial, Extraktion, genehmigte Methode und Commit-/Readback-Beleg.

Die V3-Entscheidung bindet genau eine klare qualifizierte Pflichtquelle des Ziellandes und eine getrennte optionale Gegenprüfung. Vergleichbarkeit umfasst Voraussetzungen und rechtliche Gültigkeit zusätzlich zum vorhandenen Regel-Scope. Ein bekannter relevanter Konflikt bleibt bis zu einer belegten Auflösung wirksam. „Stand vom“ stammt von der Quellenprüfung; neue Cachebauzeit verjüngt die Aussage nicht. Mehrere Staatsangehörigkeiten behalten eigene Versionen und Zustände.

Die bisherige Accepted-Store-/Proof-Kette bleibt maßgeblich. Ihr Legacy-Writer kann nicht alle bedingten beziehungsweise Schema-2-Fakten verlustfrei speichern; dies ist eine offen zu implementierende Integrationsgrenze, kein Anlass zum Cast oder zum Umgehen des Writers. Produktionsregister, Datenbankbindungen und Provider bleiben geschlossen. S0 erzeugt keine Migration, neue Datenhaltung, Route oder Aktivierung. Weitere konkrete Implementierung und Abnahme werden in den jeweiligen Lane-Handoffs nachgeführt.

> **04.11.2026 – Trip Maps JS V1 (Draft):** Reine Projektion gespeicherter Etappenkoordinaten in eine entfernbare, isolierte Google-Maps-JS-Ansicht im Trip Workspace. Auswahl nutzt die vorhandene Tageszuordnung. Keine Persistenz, Geocodierung, Routes API oder My-World-Änderung. Source-Gate geschlossen; Produktion ausgeschlossen. [Vertrag und Releasegrenzen](docs/TRIP_MAPS_JS_V1_HANDOFF_2026-11-04.md).

> **02.11.2026 – DiscoverCars Native Search 1:** Autorisierter Search-API-Zugang ersetzt die reine Widget-Suche im Mietwagenbereich. Ein eigener begrenzter POST-Endpunkt `/api/rental-cars/discovercars` bedient Ortsvorschläge, Angebote und Details über den gemeinsamen serverseitigen Provider-Transport. Nur Suchangaben werden übertragen. Angebote sind kurzlebige Ansichtsdaten; signierte Detailtokens und die ursprüngliche 30-Minuten-Frist begrenzen Nachladen/Weiterleitung. Keine Reise-, Auth- oder Schemaänderung. Die historische generische Rental-Factory bleibt geschlossen. [Vertrag, Prüfungen und Grenzen](docs/DISCOVERCARS_NATIVE_SEARCH_1_EVIDENCE_2026-11-02.md).

> **02.11.2026 – Homepage Final 1:** Der öffentliche Einstieg verwendet statische Server-Komponenten und zentrale sichtbare Produkt-/FAQ-Texte in `lib/seo/final-homepage.ts`. Organization, WebSite und SoftwareApplication teilen die sichtbare Definition; Logo und Share-Bild haben validierte kanonische Asset-URLs. Das lokale 1200×630-Share-Bild verwendet vorhandene Markenassets. Native FAQ ersetzt das frühere Status-Disclosure samt Inline-Script. Orts-/Gast-/Session-Handler, Provider und globale Indexing-Gates bleiben unverändert. Sitemap-`lastModified` entfällt ohne belegte Inhaltsänderungszeit. [Auftrag](docs/HOMEPAGE_FINAL_1_TASK_2026-11-02.md) · [Nachweis](docs/HOMEPAGE_FINAL_1_EVIDENCE_2026-11-02.md).

> **02.11.2026 – DiscoverCars-Suchformular:** Bewusste Anzeige im bestehenden Mietwagenbereich, direkt isoliert auf der Anbieter-Origin; feste Generatorparameter, geprüfte Höhenmeldungen, keine Reisedaten, kein Script auf Jetnity. Fahrzeuge/Preise bleiben extern. Kein neues API-/DB-Modul; native Rental-Factory und alte CMP-/Widget-Host-Gates bleiben geschlossen. [Implementierung, Prüfungen und Releasegrenzen](docs/DISCOVERCARS_ONSITE_EVIDENCE_2026-11-02.md), ADR-0226. Ältere datierte Releasehinweise bleiben historische Snapshots.

> **01.11.2026 – Orts-/Länderqualität, PR #1103:** Implementierung und Development-Prüfung laufen; Production-Migration/Referenzdatenrefresh noch nicht freigegeben. [Aktueller Prüfstand und nächster Schritt](docs/PLACES_PLANNING_QUALITY_EVIDENCE_2026-11-01.md). Root alleiniger Writer, separate unabhängige Reviews. Dieser Hinweis ist der aktuelle Stand dieses Slices; ältere Einträge bleiben historische Snapshots.

Stand: 28. August 2026
Gültig für: Foundation D/E, Travel Safety, Travel Timing & Seasonal Intelligence, Account AP-1–AP-3, Admin Slice A–C, Provider S1–S3 und S5-A, Trip Workspace TW-1/2/4/3/5 und TW6-A, D0-1/D0-2, die fail-closed Public-Metadata-Grenze (PR #86 / ADR-0170) sowie den zentralen Admin-AAL2-Application-Guard auf `main`. Account-Slices ändern kein Schema. S2-B1/B2-Migrationen liegen nur auf Development. Admin-AAL2-Data-Plane: Development-History `20260826052735_admin_aal2_data_plane`; historische Repo-Datei `20260826090000_admin_aal2_data_plane.sql`. Die forward-only Alignment-Datei `20260827170000_admin_aal2_data_plane_alignment.sql` liegt über PR #98 auf `main` und ist nicht Production-applied (ADR-0175). Operativer Stand: `docs/CHATGPT_FINAL_CONTINUITY_HANDOFF_CHECKPOINT_2026-08-26.md`.

Diese Datei beschreibt den **tatsächlichen** technischen Aufbau, nicht den Zielzustand. Abweichungen zwischen Ist und Ziel sind als solche gekennzeichnet. Zielzustand und Reihenfolge stehen in [ROADMAP.md](ROADMAP.md).

### Ergänzung 01.11.2026: Trip.com-Sucheinstieg

`TripComSuche` ergänzt die ausdrücklich geöffnete Flug-/Hotelsuche im Trip Workspace.
Die Komponente liest Reisedaten als lokale Eingabehilfe und öffnet feste, offiziell
generierte Affiliate-Links in einem neuen Tab. Keine Frames, Scripts, Vorabkontakte,
Anbieter-API oder Suchergebnisse werden in Jetnity geladen. Die bestehende Hotelzeitraum-
Ableitung bleibt massgeblich; Aufenthalte werden nicht nach Ortsnamen zusammengeführt.
Der Klick verändert weder Reise noch Buchungsstatus. Technische Herkunft und Grenzen:
[Trip.com Suchlinks 1](docs/TRIPCOM_SUCHLINKS_1_PLAN_2026-11-01.md).

### Ergänzung 30.10.2026: gemeinsamer Workspace-Rahmen

`components/workspace/WorkspaceShell` umschliesst seit PR #1092 auf main
`6b929baec81e6c561142db4e6a9636e1bb30c873` `/planen`, `/reisen`, einzelne Reisen und
`/account/**`. `PublicChrome` lässt die öffentliche Homepage und sonstige öffentliche
Seiten im bisherigen Rahmen. Account-Seiten behalten ihre Zugangsprüfungen.
Der Kontext enthält ausschliesslich DOM-Ziele und Navigationsdarstellung.
`TripWorkspace` projiziert vorhandene Aktionen, Titel und Bereichswechsel über
Portale in diesen Rahmen und bleibt alleiniger Eigentümer der Reise-, Detail-,
Fokus- und Verlaufzustände. Ohne Rahmenkontext bleibt die bisherige Navigation
für vorhandene Prüfoberflächen bestehen. Keine zusätzliche Reiseablage oder API.
Der Stand ist gemergt und in Production nachgeprüft; der Beleg steht auf PR #1092.
Der freigegebene Folgeauftrag `WORKSPACE_THEME_1` ergänzt ausschliesslich lokale
Darstellung: `useWorkspaceTheme` liefert standardmässig `light` und wechselt per
Header-Aktion zu `green`. `useSyncExternalStore` liest nach der Hydrierung die
optionale Browserpräferenz `jetnity:workspace-theme:v1`. Weder Kontodaten noch
Reisen werden dafür gespeichert oder neu geladen; die Theme-Regeln gelten nur
innerhalb des Workspace und setzen keinen globalen System-/HTML-Modus.

Owner-Nachtrag 02.11.2026: Der Header liegt als vollbreiter Geschwisterknoten vor
Sidebar und Inhaltsbereich. Die Sidebar öffnet auf Desktop als Überlagerung;
der Inhalt behält die Breite der schmalen Leiste als linken Abstand. Native
DOM-Ereignisse behandeln Hover, Fokus und Tastatur auch für die über Portale
eingebundenen Bereichsbuttons. Kopf-/Navigationsflächen bleiben in beiden Themes
weiß. Öffentliche Quellenangaben stehen auf `/datenquellen`, verlinkt im Kontomenü.
Keine neue Datenablage, Berechtigung oder API; [Auftrag](docs/WORKSPACE_NAVIGATION_1_TASK_2026-11-02.md).

---

## 1. Technischer Stack

| Bereich | Technologie |
| --- | --- |
| Framework | Next.js 16.3.3, App Router, React 19.2.8 (**Ist auf Draft-PR #151 / ADR-0191**; Production/`main` bleibt bis Merge auf Next 14.2.32 + S1 / ADR-0190). Gate 0 / ADR-0189 bleibt die Zielentscheidung 16.x Active LTS. Cache Components, PPR und React Compiler sind nicht aktiviert. |
| Sprache | TypeScript (strict) |
| Styling | Tailwind CSS, CSS Custom Properties |
| UI-Bausteine | Radix UI / shadcn-Muster |
| Hosting | Vercel |
| Datenbank | Supabase PostgreSQL |
| Auth | Supabase Auth (Cookie-basiert, SSR) |
| Storage | Supabase Storage |
| Modell | OpenAI Responses API, serverseitig; Preview aktivierbar, Production aus (Abschnitt 5a) |
| Node | 22.x (siehe `package.json` → `engines`; ADR-0188) |

Ein Framework-Wechsel ist nicht vorgesehen und benötigt Freigabe.

---

## 2. Schichten und Verantwortlichkeiten

```
app/                Routing, Server Components, Route Handler, Server Actions
components/         Präsentation und Interaktion
lib/                Business-Logik, Datenzugriff, Integrationen
lib/provider-ops/   gemeinsamer technischer Operationsvertrag (Request-Härtung, Kill-Switch-Form, In-Memory-Cost-Guard, Outcome-Taxonomie); keine Fachwahrheit, kein UniversalProvider
lib/server/providers/core/ provider-neutraler Outbound-HTTP-Transport (Timeout/Retry/Rate-Limit, secret-sichere Header, redacted Observability). Kein UniversalProvider, kein Commercial-Provenance-Mint, keine Provideraktivierung (ADR-0199 / Draft-PR #187).
lib/providers/      provider-nahe Domain-/Fixture-Verträge. Skyscanner Flights Foundation bleibt fixture-only und nicht promotable.
lib/commercial-provenance/ S5-A Domainvertrag für Commercial Provenance (ADR-0168). S5-B Zielarchitektur Option C (ADR-0197); Persistenz ADR-0198 / `trip_item_commercial_provenance`. Production-Migration `20260829140000_trip_item_commercial_provenance` ist angewendet und verifiziert. SQL-Write nur über validierte `jetnity.commercial_persistence.v1`-Nutzlast; NULL-Principal fail-closed; Production-Write-Pfad / Runtime-Principal nicht allokiert. Kein realer Provider-Snapshot. Keine Provideraktivierung. TW-8 bleibt geschlossen.
lib/seo/            D0-Indexgrenze und öffentliche Metadata (ADR-0170). HTML-robots folgt `darfIndexieren`; Canonical ist nie ein Vercel-Alias. Kein D1/G1.
lib/auth/           Rollenmodell und Zugangsentscheidung (siehe Abschnitt 4)
types/              Datenbank- und Domänentypen; types/supabase.ts wird erzeugt
supabase/migrations Datenbankschema, vollständig und reproduzierbar (Abschnitt 6)
proxy.ts            Next-16-Proxy (Node.js); ehemals middleware.ts / Edge. Anmeldung und, nach der Freigabe in der Datenbank, AAL2 für Konten mit 2FA. Kein Matcher, keine Rolle.
scripts/            Prüfungen, die in der CI laufen
scripts/db/         Inventur, Migrationslauf und Nachweise gegen Development
scripts/airports/   OurAirports-Import nach Development, nie in der CI
styles/globals.css  Design-Tokens
tailwind.config.js  Token-Mapping
```

Tests liegen als `*.test.ts` neben dem Code, den sie prüfen, und laufen über `npm test` ([DECISIONS.md](DECISIONS.md) ADR-0029).

**Regel:** Business-Logik gehört nach `lib/`, nicht in UI-Komponenten. Sensible Logik läuft ausschließlich serverseitig.

`lib/server/providers/core` ist der provider-neutrale Outbound-HTTP-Kern (ADR-0199). Er akzeptiert nur einen injizierten HTTP-Client, bricht per AbortSignal ab, begrenzt Retries und redaktiert Secrets. Response-Bodies werden bounded gestreamt; `retry_exhausted` entsteht nur nach einem wirklich benutzten Retry. Observer- und Preflight-Fehler verlassen die Grenze nicht als Raw-Throw. Jedes Runtime-Modul trägt `import 'server-only'`; node:test lädt nur über einen lokalen Stub. `retry_exhausted` gilt nur für den aktuellen retrybaren Fehler nach einem wirklich benutzten Retry. Er erzeugt keine Commercial Provenance und kein Live-Trust. `lib/provider-ops` bleibt die Inbound-Hülle. Der bestehende Duffel-Pfad und die Skyscanner-Fixture-Foundation sind unverändert; ein späterer Skyscanner-Server-Adapter soll diesen Kern nutzen, ist aber nicht Teil dieses Slice.

---

## 3. Supabase-Clients

Es existieren getrennte Clients je Ausführungskontext. Die Auswahl ist nicht optional:

| Funktion in `lib/supabase/` | Kontext | Rechte |
| --- | --- | --- |
| `server.ts` → `createServerComponentClient()` **async** | Server Components / RSC | Nutzerrechte, RLS aktiv, Cookies nur lesend (`await cookies()`) |
| `server.ts` → `createRouteHandlerClient()` **async** | Route Handler | Nutzerrechte, RLS aktiv, darf Cookies schreiben (`await cookies()`) |
| `server.ts` → `createServerActionClient()` **async** | Server Actions | Nutzerrechte, RLS aktiv, darf Cookies schreiben (`await cookies()`) |
| `client.ts` → `createBrowserClient()` | Client Components | Anon Key, RLS aktiv |

**Einen allgemeinen Admin-Client gibt es weiterhin nicht.** `lib/supabase/admin.ts` und der frühere `createAdminClient` sind in Phase 1.2b entfernt worden: Letzterer hängte einem Client mit vollen Rechten den mutierbaren Cookie-Adapter der Besucherin an.

Der eine verbliebene Service-Role-Zugang sitzt in `lib/modell/kontingent.ts`: cookie-los, nicht exportiert, ausschliesslich die zwei Kontingent-RPCs. Ohne ihn könnte ein Gast die Schranke nicht erreichen, ohne `anon` wieder `EXECUTE` zu geben – und genau das öffnete den direkten PostgREST-Weg (ADR-0052, Nachtrag). Alle übrigen erhöhten Rechte liegen in `SECURITY DEFINER`-Funktionen, die die Rolle selbst prüfen: `admin_payments_summary_30d()`, `admin_security_overview()`, `admin_reisen_kennzahlen()` und `admin_reisen_zeitreihe(integer)` ([AGENTS.md](AGENTS.md) Regel 14).

`public.reise_anlegen(jsonb)` ist ausdrücklich **nicht** so gebaut: Sie ist `SECURITY INVOKER` und schreibt ausschliesslich in die Reisen des aufrufenden Kontos, was die Policies ohnehin erlauben. Erhöhte Rechte bekommt eine Funktion nur, wenn sie sie braucht.

Sie ist deshalb aber auch nicht der einzige Weg, auf dem eine Reise entstehen kann: `authenticated` hat `INSERT` auf `public.trips`, und PostgREST macht dieses Recht erreichbar. Die Regeln des Anlegens – Kennung, Anfangsstatus, Zeitstempel und die Schranke von 60 neuen Reisen je Stunde – liegen darum nicht in der Funktion, sondern in einer Bedingung und im Auslöser `trips_erzeugung_pruefen` der Tabelle. Er ist `SECURITY DEFINER`, damit seine Zählung nicht von einer Lesepolicy abhängt, und für niemanden aufrufbar ([DECISIONS.md](DECISIONS.md) ADR-0045).

Die Schranke zählt Neuanlagen und keine Schreibversuche: Ist `(user_id, client_ref)` schon belegt, entsteht keine Reise, die Schranke gilt nicht, und der Schreibvorgang endet am eindeutigen Index – in `reise_anlegen()` im `on conflict do nothing`, auf dem direkten Weg in `23505`. Ohne diese Frage wäre ein Retry an der Grenze abgelehnt worden, obwohl die Reise bereits im Konto liegt; ein `BEFORE INSERT`-Auslöser läuft vor dem eindeutigen Index (ADR-0048).

Zählung und Einfügung sind ein Lesen mit anschliessendem Schreiben und laufen deshalb je Konto der Reihe nach, serialisiert über `pg_advisory_xact_lock` auf Transaktionsdauer. Ohne diese Sperre sahen gleichzeitige Anfragen bei 59 vorhandenen Reisen alle denselben Stand und kamen alle durch – über PostgREST war die Schranke damit parallel überschreitbar. `npm run db:parallelitaet` weist das mit echten gleichzeitigen Verbindungen nach; `npm run db:sicherheit` kann es nicht, weil sein Lauf vollständig in einer Transaktion liegt (ADR-0049).

Die Migrationen brauchen keinen Service-Key: `npm run db:anwenden` geht über die Management API.

---

## 3a. Cursor MCP – nur Development

Für Phase 1.4 (Datenbank-Baseline) ist der offizielle Supabase Remote MCP Server projektspezifisch unter `.cursor/mcp.json` konfiguriert. Begründung in [DECISIONS.md](DECISIONS.md), ADR-0030.

| Vorgabe | Umsetzung |
| --- | --- |
| Server | `https://mcp.supabase.com/mcp` (offiziell, remote) |
| Authentifizierung | `Authorization: Bearer` über Environment-Secret `SUPABASE_ACCESS_TOKEN` |
| Scope | ausschließlich `SUPABASE_PROJECT_REF` (Development-Branch) |
| Feature-Gruppen | `database`, `debugging`, `development` |
| Production | keine zweite Verbindung, kein Production-`project_ref` |

Cursor interpoliert die Werte zur Laufzeit über `${env:SUPABASE_PROJECT_REF}` und `${env:SUPABASE_ACCESS_TOKEN}`. Im Repository stehen nur die Platzhalter, niemals Token oder Projekt-Refs.

Diese Verbindung ist ein Entwicklerwerkzeug. Sie ersetzt weder die App-Clients aus Abschnitt 3 noch Service-Role-Zugriff in der Anwendung.

Verifikation am 17. August 2026 gegen den offiziellen Remote-Server, vor Phase 1.4: Authentifizierung erfolgreich, genau die zehn Werkzeuge der drei Feature-Gruppen, Account-/Branching-/Functions-/Storage-Werkzeuge abwesend, Projekt-URL identisch mit `SUPABASE_PROJECT_REF`. `list_tables` lieferte damals 39 Tabellen in `public`; nach Phase 1.4b sind es 8 und nach Phase 1.5 elf.

Dieselben Zugangsdaten – Personal Access Token und Projekt-Referenz – nutzen die Skripte in `scripts/db/` über die Management API. Sie sind der Weg, auf dem Phase 1.4 und 1.4b inventarisiert, Migrationen angewendet und Nachweise geführt haben; ein Datenbankpasswort oder ein Service-Key war dafür nicht nötig. Beschreibung in [docs/DATENBANK.md](docs/DATENBANK.md), Abschnitt 2. Ein späterer Production-Import geht nicht über MCP, sondern nur über den manuellen Mehrfachschutz in [docs/PRODUCTION_ROLLOUT.md](docs/PRODUCTION_ROLLOUT.md).

---

## 4. Auth und Zugriffsschutz

Sessions laufen über Supabase-Auth-Cookies. Serverseitig wird die Identität immer mit `auth.getUser()` ermittelt, nie mit `auth.getSession()`: Letzteres liest nur die mitgeschickten Cookies und prüft die Signatur nicht nach.

**Drei Schichten, jede mit einer Aufgabe.** Die Trennung ist bewusst; Begründung in [DECISIONS.md](DECISIONS.md) ADR-0028.

| Schicht | Datei | Aufgabe | Antwort bei Ablehnung |
| --- | --- | --- | --- |
| Anmeldung | `proxy.ts` | ist ein verifiziertes Konto vorhanden? Gilt für `/admin`, `/api/admin`, `/account` | Seiten: Weiterleitung zur passenden Anmeldung mit Rücksprungziel. API: 401 als JSON |
| Zweiter Faktor | `proxy.ts`, `lib/auth/sitzung-aal.ts`, `lib/auth/zweiter-faktor-pflicht.ts` | hat ein Konto mit bestätigter 2FA in dieser Sitzung AAL2? Gilt für `/account`, `/reisen`, `/planen`, Konto-Aktionen, serverseitige Lesewege und Datenexport, nur nach der Freigabe in der Datenbank. Danach endet sie nur mit einem eingetragenen Widerruf, nie durch Störung oder verlorene Variable (`docs/MFA_WIEDERHERSTELLUNG_UND_AAL2_ROLLOUT_2026-12-23.md`) | Seiten: Weiterleitung auf `/auth/zwei-faktor`. API und POST: 403 `aal2-required`. Nicht lesbar: 503. Direkte Supabase-Zugriffe mit AAL1 hält diese Schicht nicht auf |
| Berechtigung Seiten | `app/(admin)/layout.tsx` | Rollen-/Capability-Prüfung **und** `currentLevel === 'aal2'` für die gesamte Routengruppe | Weiterleitung auf `/admin/login`, `/admin/mfa` oder `/unauthorized?grund=…` |
| Berechtigung API | `requireAdminApi()` je Route | dieselbe Entscheidung, in der CI durch `check:api-schutz` erzwungen | 401 / 403 / 503 als JSON, **nie** eine Weiterleitung |
| Datenzugriff | `lese()` in `lib/api/datenbank-lesen.ts` | trennt eine erfolgreiche leere Abfrage von einem Fehler der Datenbank | 500 bei Ablehnung, 503 bei Ausfall, jeweils als JSON |

`/admin/login` und `/admin/mfa` liegen in der Gruppe `(public)` und sind von `requireAdminPage` ausgenommen – andernfalls entstünde eine Endlosschleife. `/admin/mfa` bleibt über den Proxy an eine verifizierte Sitzung gebunden.

**Das Rollenmodell steht an einer Stelle.** `lib/auth/roles.ts` enthält die sechs Rollen, ihre Rangfolge, den Bereichszugang und die Regeln der Rollenvergabe – ohne Next- und Supabase-Importe, damit die Regeln ohne Laufzeit prüfbar sind. `lib/auth/admin-access.ts` trifft die Zugangsentscheidung als reine Funktion, `lib/auth/admin-guard.ts` führt sie aus und protokolliert sie.

Seit Phase 1.4 gilt dasselbe Modell auch in der Datenbank: `public.rollenrang()`, `public.aktuelle_rolle()` und `public.hat_rolle_mindestens()` sind die Grundlage jeder Policy. Bis dahin entschieden vier Stellen unabhängig voneinander über Administrationsrechte – ein Konto konnte in der Anwendung `user` sein und in den Policies trotzdem Administrator. `lib/auth/roles-datenbank.test.ts` vergleicht bei jedem `npm test` die Rangfolge in TypeScript mit der im Migrations-SQL, ohne Datenbank. Einzelheiten in [docs/DATENBANK.md](docs/DATENBANK.md), Abschnitt 6.

**Zwischen Rolle und Zugriff steht eine Fähigkeit.** Eine Route verlangt nicht „mindestens `operator`", sondern die Fähigkeit `betrieb-eingreifen`; eine Policy ruft nicht `hat_rolle_mindestens('operator')` auf, sondern `public.darf_betrieb_eingreifen()`. Die Mindestrolle steht damit an genau einer Stelle: in `CAPABILITY_MINIMUM` in `lib/auth/roles.ts`. Der Umweg ist die Antwort auf einen realen Bruch – der erste Durchgang von Phase 1.4 stellte alle Policies pauschal auf `admin`, während die Anwendung ab `moderator` hereinliess, sodass eine Moderation durch den Gate kam und danach von RLS leer ausging. `lib/auth/faehigkeiten-datenbank.test.ts` vergleicht beide Seiten ohne Datenbank, `npm run db:rechte` lehnt jede Policy ab, die eine Rolle direkt nennt ([DECISIONS.md](DECISIONS.md) ADR-0035).

Die Entscheidung unterscheidet drei Zustände der Rollenabfrage: Rolle vorhanden, keine Rolle hinterlegt, Abfrage fehlgeschlagen. Ein Ausfall führt nie zu einer Freigabe. Reguläre Quelle ist die Datenbankrolle; `ADMIN_ALLOWED_EMAILS` ist ein Notzugang aus exakten Adressen, dessen Nutzung protokolliert wird. Eine Domain erteilt keine Berechtigung ([DECISIONS.md](DECISIONS.md) ADR-0027).

Zusätzlich gilt seit P1-QS2-01: Admin-Zugang verlangt `currentLevel === 'aal2'`. `nextLevel`, ein vorhandener TOTP-Faktor oder Break-Glass ersetzen das nicht. Die Regel sitzt in `lib/auth/admin-aal.ts` und wird zentral in `evaluateAdminAccess()` angewandt – für Passwortlogin, Magic Link, OAuth, bestehende Sitzungen, Seiten, Server-Actions und APIs. Ein AAL-Ausfall ist fail closed. Der Step-up auf `/admin/mfa` belegt AAL2 nach der Challenge erneut serverseitig; Return-Ziele sind auf interne Admin-Pfade begrenzt ([DECISIONS.md](DECISIONS.md) ADR-0169).

Dieselbe Assurance gilt für die administrativen DB-Fähigkeiten: `public.darf_*()` bleibt unveränderte Mindestrolle **und** `public.aktuelles_admin_aal2()`, gelesen ausschließlich aus `auth.jwt() ->> 'aal'`. Development besitzt diese Semantik bereits über die historische Version `20260826052735` / Repo-Datei `20260826090000`. Production besitzt sie live nicht. Die forward-only Datei `20260827170000_admin_aal2_data_plane_alignment.sql` setzt denselben Vertrag idempotent, ohne Policies, Tabellen oder Ownership zu ändern. Sie ist vorbereitet, nicht angewendet ([DECISIONS.md](DECISIONS.md) ADR-0175; Playbook `docs/QS2_ADMIN_AAL2_PRODUCTION_ALIGNMENT_PLAYBOOK_2026-08-27.md`).

Der Notzugang öffnet die Oberfläche, nicht die Datenbank. Die Policies kennen die Liste nicht und sollen sie nicht kennen – sonst stünde neben `creator_profiles.role` wieder eine zweite Autorität. Eine solche Sitzung sieht deshalb einen Hinweis über der gesamten Administrations-Shell, statt leere Übersichten, die sich als Entwarnung lesen liessen. `reachesDatabase()` in `lib/auth/admin-access.ts` hält den Satz als prüfbare Funktion fest ([DECISIONS.md](DECISIONS.md) ADR-0036). Persistente Admin-Writes prüfen denselben Vertrag zusätzlich in `lib/auth/admin-write-gate.ts` und antworten bei Break-Glass mit 403, bevor die Datenbank erreicht wird (ADR-0158).

Die Admin-Sidebar filtert Einträge nach Rolle nur als UX (`lib/admin/navigation.ts`). Ausblenden ist keine Autorisierung. Stub-Flächen (Analytics, Content, Marketing, Einstellungen, Lokalisierung) sind als `folgt` gekennzeichnet und enthalten keine operative Steuerung.

**Die Einstellungen des Auth-Servers stehen im Repository.** Die Anmeldung ist der Weg *in* die Anwendung, ihre Konfiguration liegt aber nicht in der Datenbank, sondern beim Auth-Server – ein Klick im Dashboard ändert sie ohne Migration und ohne Commit. Seit Phase 1.4c beschreibt der Abschnitt `[auth]` in `supabase/config.toml` deshalb den Development-Branch, nicht die CLI-Vorlage. Was die Datei nicht ausdrücken kann – voran der Schutz vor kompromittierten Passwörtern –, steht mit Begründung in `lib/supabase/auth-erwartung.ts`.

`npm run auth:pruefen` vergleicht beides mit dem laufenden Branch und verlangt für **jeden** der 242 Schlüssel der Management API eine Aussage des Repositories; zwei Musterregeln fangen jeden neuen Anmeldedienst und jeden Auth-Hook. Die Rechnung selbst liegt in `lib/supabase/auth-bericht.ts` und ist ohne Supabase-Zugang prüfbar; sie nennt bei einem unbekannten Schlüssel nur den Namen, weil dessen Inhalt niemand begutachtet hat. `npm run auth:fluesse` prüft die Wirkung statt der Werte, an den echten Endpunkten. Beides zielt ausschliesslich auf den Branch aus `SUPABASE_PROJECT_REF`: `scripts/auth/ziel.ts` fragt bei Supabase, ob der Ref ein Branch ist, und bricht bei einem eigenständigen Projekt ab. Einzelheiten in [docs/AUTH.md](docs/AUTH.md), Entscheidung in [DECISIONS.md](DECISIONS.md) ADR-0039.

Die Passwortregel, die beide Formulare zeigen und prüfen, steht in `lib/auth/passwort-richtlinie.ts` und wird bei jedem `npm test` mit `config.toml` verglichen – ohne Datenbank und ohne Netz.

Weitere Punkte:

- Nach Anmeldung, Registrierung, OAuth-Callback und Passwortwechsel führt der Weg auf `/reisen` ([DECISIONS.md](DECISIONS.md), ADR-0019).
- `/auth/callback` tauscht einen PKCE-Code genau einmal. Der Browser-Client erkennt die URL weiter selbst; ein zweiter `exchangeCodeForSession` würde den schon verbrauchten Verifier leer nachschicken. Eine Wiederherstellung hängt an der Sitzung dieses Versuchs, auch wenn der Client den Tausch erst selbst ausführt, und endet mit Abmelden oder einer anderen Sitzung. Ein expliziter Fehler in der Adresse übernimmt keinen laufenden Erfolg. Zwei verschiedene Links teilen sich keinen laufenden Versuch. Abgeschlossene Ergebnisse bleiben nicht im Speicher. Die Entscheidung sitzt in `lib/auth/callback-abschluss.ts` ([DECISIONS.md](DECISIONS.md), ADR-0214).
- Fehlen die Supabase-Umgebungsvariablen, sperrt die Middleware die geschützten Bereiche und protokolliert das. Bis Phase 1.3 liess sie in diesem Fall durch – ein Bereich, der bei fehlender Konfiguration aufgeht, ist das Gegenteil von Schutz.
- Server-Actions sind eigene Eintrittspunkte und werden von keinem Layout geschützt; sie prüfen selbst.
- Abmelden ist eine Server-Action, kein Pfad ([DECISIONS.md](DECISIONS.md), ADR-0023) – und seit dem Nachtrag der Phase 1.5 auch im öffentlichen Bereich erreichbar. `components/layout/PublicNavbar.tsx` liest die Sitzung clientseitig aus den Cookies, die der Server gesetzt hat; die Entscheidung, was die Leiste zeigt, liegt in `lib/auth/oeffentliche-navigation.ts` und ist ohne Browser prüfbar. Das öffentliche Layout bleibt dadurch statisch (ADR-0047). Gelesen wird nach dem ersten Aufbau, nach jedem Wechsel des Pfads und nach jedem abgeschlossenen Abmeldevorgang: Die Leiste liegt im Layout und wird von der Weiterleitung der Server Action nicht neu aufgebaut, `onAuthStateChange` schweigt bei einem Abmelden über den Server.

**Die Rolle liegt seit Phase 1.5 in `public.profiles`.** Die Tabelle hiess bis dahin `creator_profiles` – ein Name aus der alten Produktidee. Weil er nur in `ROLE_TABLE` in `lib/auth/admin-guard.ts` stand, war die Umstellung eine einzelne Änderung im Anwendungscode. Mit der Umbenennung sind die neun Spalten der öffentlichen Creator-Identität entfallen; was bleibt, ist das, was ein Reisekonto braucht: Kennung, E-Mail, Anzeigename, Avatar, Rolle, Status, Zeitstempel. Persönliche Reisepräferenzen bekommen eigene Spalten oder eine eigene Tabelle, wenn sie fällig sind – nicht die freigewordenen ([DECISIONS.md](DECISIONS.md) ADR-0044).

**Nach Anmeldung und Registrierung führt der Weg über eine Übernahme.** Liegt im Browser eine Gastreise, überträgt `lib/trips/uebernahme.ts` sie in das Konto, bevor „Meine Reisen" etwas anzeigt; der lokale Entwurf verschwindet erst, wenn der Server die Kennung der gespeicherten Reise gemeldet hat. Einzelheiten in Abschnitt 5 und in [docs/REISEN.md](docs/REISEN.md).

---

## 4a. Account-Shell (AP-1, auf `main`)

AP-1 legt das persönliche Account-Zuhause an, ohne eine zweite Source of Truth zu schaffen. Begründung: [DECISIONS.md](DECISIONS.md) ADR-0152, ADR-0153.

| Fläche | Datei | Aufgabe |
| --- | --- | --- |
| Shell | `app/account/layout.tsx` | PublicNavbar, kompakte Konto-Nav, Skip-Link, Footer |
| Übersicht | `app/account/page.tsx` + `AccountUebersichtLive` | Begrüssung und nächste Reise nur aus `reisenLaden()`; aktiv/kommend am Geräte-Kalendertag |
| Weltkarte | `lib/account/world-map.ts` + `AccountWeltKarte` | Geplante Account-Orte aus gespeicherten `trip_stages`-Feldern; keine Besuchshistorie |
| Einstellungen | `app/account/settings/page.tsx` | macht vorhandenes `/account/security` auffindbar |
| Navigation | `lib/account/navigation.ts` | Übersicht, Reisen, Einstellungen; Security zählt zu Einstellungen |
| Nächste Reise | `lib/account/naechste-reise.ts` | mit Geräte-Kalendertag: aktiv → kommend → Fortsetzen; ohne Kalendertag nur Fortsetzen |
| Navbar-Ziel | `sitzungseintraege('konto')` | Link **Konto** nur bei bestehender Sitzung |

Die Übersicht ist Orientierung, kein Trip-Workspace. Flug-, Hotel-, Readiness-, Safety- und Seasonal-Karten gehören nicht hierher. Auth-/MFA-/AAL-, RLS- und Traveller-Verträge bleiben unverändert.

World Map 1 (Draft, ADR-0210) erweitert `TripSummaryStage` um bereits persistierte `country_code`, `place_id`, `latitude` und `longitude`. Die Ableitung bleibt presentation-only: gültige gespeicherte Koordinaten werden geplottet, fehlende bleiben in der Liste, `visited` wird nicht abgeleitet. Die lokale Landsilhouette wird gebündelt und holt zur Laufzeit keine Karten, Tiles oder Geocoder.

## 4b. Account Archive Lifecycle (AP-4)

AP-4 ergänzt den gespeicherten Lifecycle `trips.status = archived` um einen einzigen Server-Action-Schreibweg. Begründung: [DECISIONS.md](DECISIONS.md) ADR-0177.

| Fläche | Datei | Aufgabe |
| --- | --- | --- |
| Domain | `lib/account/reise-archiv.ts` | Archivfilter getrennt von AP-3-Datumsgruppen; Restore-Provenienz fail-closed |
| Schreibweg | `lib/trips/archiv-aktionen.ts` | `reiseArchivLebenszyklus`; `konto()` / `auth.getUser()`; Anon-Key; Owner-RLS; Optimistic Guard gegen Status plus gelesenes `updated_at` |
| `/reisen` | `KontoReisenAnsicht` + `MyTripsCollection` | laufende, kommende und undatierte Reisen als Karten, vergangene als Zeilen, archivierte im zugeklappten Abschnitt **Archiv**; Rückmeldung zur Archivaktion über der Liste |
| Übersicht | `lib/account/naechste-reise.ts` | archivierte Reise bleibt kein Fortsetzen |
| Provenienz | `trips.metadata.account_archive.previous_status` | namespaced Begleitinformation; keine Migration |

Kein Service Role. Kein Guest-Archiv. TW7-A-Kartenidentität bleibt unverändert.

## 4c. Account Platform Folgeplan (AP-5–AP-12)

Kanonischer Steuerungsvertrag: [`docs/ACCOUNT_PLATFORM_IMPLEMENTATION_PLAN.md`](docs/ACCOUNT_PLATFORM_IMPLEMENTATION_PLAN.md) (P2-TA-03 / ADR-0179).

AP-1–AP-4 sind integriert und werden nicht neu geplant. AP-5 Gate 0 rekonstruiert den bestehenden Auth-/Session-/MFA-Vertrag (ADR-0182) und ist integriert. AP-5-S1 macht `/account/security` ehrlich (`empty` ≠ `unsupported` ≠ `unavailable` ≠ `error`; Passkeys folgen Server-Config; keine Roh-GoTrue-Copy; ADR-0183). AP-5-S2 ist integriert (PR #137). AP-5-S3 macht vorhandene Logout-Scopes `local`/`others`/`global` in `/account/security` nutzbar (PR #157 / ADR-0192); das allgemeine `signOutAction` bleibt unscoped/`global`. AP-5-S4 ist integriert (PR #160 / ADR-0193). AP-5-S5 zeigt die aktuelle Sitzung ehrlich und lässt andere Sitzungen `unsupported` (PR #164 / ADR-0194 integriert); keine Fake-Geräteliste. AP-6a Gate 0 (PR #166 / ADR-0195) ist integrierte historische Architecture-Evidence ohne Runtime-Seiten. AP-6a-Runtime, AP-6b und AP-8–AP-12 bleiben ungebaut/gated wie im kanonischen Plan. Current Traveller Truth einer konkreten Reise bleibt trip-scoped Foundation E. Dual-Authority ist product-owner-freigegeben: Account Registry = wiederverwendbare Identität/Fakten, Trip Snapshot = einzige Trip-Current-Truth. AP-7 Gate 0 ist integrierte Architecture-Evidence (PR #144 / ADR-0186). AP-7-S1 (Draft-PR #145 / ADR-0187, self-expiring) ist der shared Domain-Contract ohne Schema/Persistenz/UI: solange #145 offen → Transport/Review; nach Merge → integrierter Contract. Production-Migration, RLS/Identity und AP-7-S2 bleiben separat gegated und starten nicht automatisch. Die historische Datei auf Draft-PR #39 ist keine Current Truth.

Die Kopfzeile dieser Architekturdatei kann hinter neueren Production-AAL2-/Continuity-Ständen liegen. Live-Evidence und `JETNITY_HANDOFF.md` gewinnen.

---

## 5. Datenfluss der V2-Reiseschicht

Die V2-Produktschicht liegt in der Route-Gruppe `app/(public)`:

| Pfad | Aufgabe |
| --- | --- |
| `/` | Startseite mit Positionierung und Einstieg in die Reiseplanung |
| `/planen` | Reisebeschreibung in eigenen Worten (`components/trips/Reiseidee.tsx`) und darunter das Formular (`components/trips/TripPlanner.tsx`). Feldfehler sitzen am Feld, nicht nur unter der Absenden-Taste (ADR-0068). |
| `/reisen` | Übersicht der Reisen – im Konto aus Supabase, als Gast die eine Gastreise |
| `/reisen/[tripId]` | Trip Workspace: dieselbe Produktlogik auf allen Geräten (ADR-0163 / TW-1). Übersicht verdichtet vorhandene Reise-Wahrheit (ADR-0164 / TW-2). `Jetzt wichtig` priorisiert vorhandene Coverage-/Readiness-/Safety-/Seasonal-Signale (ADR-0165 / TW-4) ohne persistierten Status. Navigation erreicht Flüge, Unterkunft, Aktivitäten und Mobilität. Nur der aktive Bereich ist sichtbar. Domain-Suchen werden erst beim ersten Besuch eingehängt. Production-Suchen bleiben aus. |

**Seit Phase 1.5 gibt es zwei Wege, und sie unterscheiden sich nur im Speicher.** Fachliche Beschreibung: [docs/REISEN.md](docs/REISEN.md), Entscheidungen in [DECISIONS.md](DECISIONS.md) ADR-0041 bis ADR-0043.

| Schicht | Datei | Aufgabe |
| --- | --- | --- |
| Domänenmodell | `types/trips.ts` | eine Reise, wie die Anwendung sie kennt – gleich für Gast und Konto |
| Validierung | `lib/trips/schema.ts` | Zod-Schemas für jede Eingabe und für die Nutzlast an die Datenbank |
| Zod-Vertrag | `lib/validierung/` | hält Textlängen (UTF-16) und Standardmeldungen über Zod-Versionen gleich und verhindert Code aus Zeichenketten (ADR-0290) |
| Abbildung | `lib/trips/abbildung.ts` | zwischen Datenbankzeile (`snake_case`) und Domänenmodell (`camelCase`) |
| Gastspeicher | `lib/trips/gastspeicher.ts` | die eine Gastreise im `localStorage`, Schlüssel `jetnity:reise:v3`; jeder Schreibvorgang wird zurückgelesen, ein Fehlschlag wirft (ADR-0046) |
| Lesen im Konto | `lib/trips/daten.ts` | `server-only`, Anon-Key, kein `eq('user_id', …)` – RLS filtert |
| Schreiben im Konto | `lib/trips/aktionen.ts` | Server Actions, Identität über `auth.getUser()`, Rückgabe als Ergebnis statt als Ausnahme |
| Übernahme | `lib/trips/uebernahme.ts` | Gastreise ins Konto, idempotent, ohne React und damit prüfbar |
| Workspace-IA | `lib/trips/arbeitsbereich.ts` | sichtbare Hauptbereiche, Planstatus der Übersicht, gemeinsame Tagesauswahl, geräteunabhängige Mount-/Sichtbarkeitsregeln; kein zweiter Reise-State |
| Reiseübersicht | `lib/trips/uebersicht.ts` | Presentation-Derivation aus Coverage, Planstatus, `party[]` und AP-3-`reiseGruppe`; kein persistierter Gesamtstatus |
| Routenhinweise | `lib/trips/trip-audit-v1/route-hinweise.ts` | Reine Anzeigeprojektion des bereits erzeugten Trip-Audit-V2-Berichts für «Deine Route»; Ausschnitt Aufenthalte, Verbindungen, Flüge und Zeiten; keine zweite Auswertung und keine Persistenz |
| Aufmerksamkeit | `lib/trips/attention.ts` | TW-4 `Jetzt wichtig`: deterministische Priorisierung vorhandener Gaps/Readiness/Safety/Seasonal; lokale provider-neutrale Evaluation, keine Persistenz |
| Destination Essentials | `lib/trips/destination-essentials.ts` | Presentation-only Zielzusammenfassung in der Trip-Workspace-Übersicht: Etappen aus `Trip.stages[]`, Official nur über `destinationCountryCode` ohne Transit, Safety/Seasonal nur über explizite Stage-Refs. Keine zweite Engine, kein visited-Schluss, keine Commercial-Suche (ADR-0209) |
| Assistant Truth Context | `lib/reisebegleiter/kontext.ts` | Deterministische, privacy-minimierte Projektion vorhandener Trip-/Traveller-/Official-/Safety-/Seasonal-Wahrheit für den In-Trip-Assistant. Kein Modellcall, keine UI, keine Persistenz, keine Commercial-/Secret-Felder (ADR-0211) |
| Assistant-Nutzlast | `lib/reisebegleiter/nutzlast.ts` | Was das Modell tatsächlich sieht: ausschliesslich aus der Projektion, und nur **enger** – ohne `placeId`, Koordinaten und linkverdächtigen Freitext. Legt genau `ref` dazu. Leitet den angezeigten Jetnity-Zustand je Bezug ab; eine Reissleine über Feldnamen und Wertmuster schliesst den Weg, wenn die Projektion später erweitert wird (ADR-0212) |
| Assistant-Ausgabevertrag | `lib/reisebegleiter/schema.ts`, `lib/reisebegleiter/befunde.ts`, `lib/reisebegleiter/aussagen.ts`, `lib/reisebegleiter/pruefung.ts` | **Kein Freitextfeld.** Drei Felder – `befunde`, `bezuege`, `amtlicheHinweise` –, alle nur Schlüssel und Bezugskennungen. Das Modell wählt aus zwei geschlossenen Jetnity-Katalogen; jeden angezeigten Satz schreibt Jetnity. Anforderung, Preis, Anbieter, Buchung, Quelle und behauptete Änderung sind damit **nicht darstellbar** statt abgelehnt. Zweite Schranke: Bezug muss existieren, jedes gewählte Paar aus Schlüssel und Bezug muss im serverseitig berechneten Angebot stehen, jede amtliche Aussage muss zum geprüften Zustand ihres Official-Bezugs passen (ADR-0212) |
| Assistant-Laufzeit | `lib/reisebegleiter/erzeugen.ts`, `lib/reisebegleiter/regeln.ts` | Ein Versuch, kein Fallback, kein eigener Router. Kostenreservierung vor dem Aufruf über die dritte Modellfunktion `reisebegleiter`; Ausgabebudget unter dem reservierten Fall; Eingabegrenze statt gekürzter Wahrheit (ADR-0212) |
| Assistant-Naht | `lib/reisebegleiter/aktionen.ts`, `components/trips/Reisebegleiter.tsx` | Eine Server Action, nur Konto-Reisen, Reise aus der Datenbank statt vom Client, provider-freie lokale Auswertungen, keine Persistenz. Eine eingeklappte Fläche in der Reiseübersicht, kein schwebender Chat, kein Aufruf beim Mounten. Die Fläche zeigt ausschliesslich Jetnity-eigene Sätze und benennt das auch (ADR-0212) |
| Buchungsstatus | `lib/trips/buchung.ts` | `unconfirmed` vs. `booked`; Quelle nur `user`; keine Provider-Behauptung aus dem Browser |
| Flugabdeckung | `lib/trips/flug-abdeckung.ts` | benötigte Abschnitte aus Origin und Etappen; Match nur bei eindeutigem Datum; sonst unbestimmt |
| Nachtabdeckung | `lib/trips/naechte-abdeckung.ts` | halboffenes `[checkIn, checkOut)`; Überlappungen als Vereinigung; unbekannte Daten nicht als `0/14` |

Die serverseitigen Module benutzen ausschliesslich die Clients aus Abschnitt 3 und damit die Rechte des angemeldeten Kontos. Ein Filter auf `user_id` steht bewusst nirgends: Wer die Zugehörigkeit im Code filtert, hat sie in dem Moment nicht mehr durchgesetzt, in dem er den Filter vergisst.

**Der Gast bleibt ohne serverseitige Identität.** Er hat genau eine aktive Gastreise im Browser; `anon` hat auf keiner Reisetabelle ein Recht und auf `public.reise_anlegen()` kein EXECUTE. Bei Anmeldung oder Registrierung wandert die Gastreise genau einmal ins Konto – die Idempotenz trägt `unique (user_id, client_ref)` in der Datenbank, nicht ein Vermerk im Browser ([DECISIONS.md](DECISIONS.md) ADR-0042).

Damit ist die frühere Ist-Ziel-Abweichung aufgelöst: Reisen eines Kontos liegen in der Datenbank, `localStorage` trägt nur noch den Gastentwurf – und für den ist er nach [AGENTS.md](AGENTS.md) Regel 13 zulässig, weil der Weg ins Konto existiert und geprüft ist. Was bleibt, ist die Eigenschaft einer Gastreise: Sie ist an einen Browser gebunden und mit dessen Speicher weg.

Bewusste Datenschutzregel, unverändert: Weder im Browserspeicher noch in den Reisetabellen werden Passnummern, Ausweiskopien, Visa-Dokumente, Zahlungs- oder Gesundheitsdaten verarbeitet. Für sie wäre ein getrennter Sicherheitsbereich nötig; er ist in [ROADMAP.md](ROADMAP.md) bewusst verschoben.

---

## 5a. Der Reisevorschlag aus natürlicher Sprache

Vollständige Beschreibung: [docs/MODELL.md](docs/MODELL.md). Hier steht, wie die Schicht in die Architektur greift.

Seit Phase 2.1 gibt es unter `/planen` neben dem Formular einen zweiten Einstieg: eine freie Reisebeschreibung. Aus ihr entsteht ein strukturierter Entwurf mit Etappen, Tagen und Planpunkten.

```
Freitext → Eingabeprüfung → Modellzustand → Routing (Terra/Sol)
  → Kontingent buchen → Modellaufruf → Nutzung abschliessen → Antwortprüfung
  → Vorgaben (eine Korrektur) → Vorschau → Freigabe → Persistenz
```

| Schicht | Datei | Aufgabe |
| --- | --- | --- |
| Konfiguration | `lib/modell/konfiguration.ts` | Kill Switch, Modellwahl, alle Grenzen, neun Ergebnisklassen |
| Preise | `lib/modell/preise.ts` | Preise in Mikrodollar, Kostenrechnung, Reservierung |
| Anfrage und Antwort | `lib/modell/anfrage.ts`, `antwort.ts` | Anfragekörper; HTTP-Status und Antwortobjekt → Ergebnisklasse |
| Aufruf | `lib/modell/aufruf.ts` | der eine `fetch`, `server-only`, Terra/Luna 90 s, Sol 120 s |
| Kontingent | `lib/modell/kontingent.ts` | Gastkennung als Cookie, Dienstclient nur für die zwei Kontingent-RPCs |
| Vorschlagsschema | `lib/reisevorschlag/schema.ts` | Zod- und JSON-Schema, fachliche Stimmigkeit, Fassung |
| Systemregeln | `lib/reisevorschlag/regeln.ts` | der einzige Prompt, den Jetnity schreibt |
| Routing | `lib/reisevorschlag/routing.ts` | Terra Standard, Sol bei Komplexität, Luna nie automatisch |
| Vorgaben | `lib/reisevorschlag/vorgaben.ts` | harte Constraints, höchstens eine Korrektur |
| Warten | `components/trips/Planungsfortschritt.tsx` | sagt nur, dass es läuft und wie lange es meist dauert; keine Schritte, keine Prozente |
| Normalisierung | `lib/reisevorschlag/normalisierung.ts` | Steuerzeichen und Preisangaben aus Modelltext |
| Ablauf | `lib/reisevorschlag/erzeugen.ts` | die Kette oben, mit Ports statt Verbindungen |
| Abbildung | `lib/reisevorschlag/abbildung.ts` | Vorschlag → `Trip` (Gast) bzw. `ReiseNutzlast` (Konto) |
| Server Actions | `lib/reisevorschlag/aktionen.ts` | `vorschlagErzeugen()`, `vorschlagUebernehmen()` |

Seit Phase 2.2 hängt am bestehenden Unterbau ein zweiter Weg, **ohne** zweiten Stack:

```
Bestehende Reise → Änderungswunsch → Kontingent (gemeinsam mit reisevorschlag)
  → Operationen → deterministisch anwenden → Vorschau → Bestätigung
  → public.reise_aendern()  bzw.  gastreiseAendern()
```

| Schicht | Datei | Aufgabe |
| --- | --- | --- |
| Operationsschema | `lib/reiseaenderung/schema.ts` | Zod- und JSON-Schema, ohne Handelsfelder |
| Anwenden | `lib/reiseaenderung/anwenden.ts` | Operationen auf den vertrauenswürdigen Graphen |
| Diff | `lib/reiseaenderung/diff.ts` | Vorher/Nachher in Sätzen |
| Ablauf | `lib/reiseaenderung/erzeugen.ts` | wie 2.1, mit Ports |
| Server Actions | `lib/reiseaenderung/aktionen.ts` | Erzeugen speichert nichts; Übernehmen wendet erneut an |

Das Modell ändert die Datenbank nicht (ADR-0059). Account-Schreiben ist `SECURITY INVOKER` und atomisch (ADR-0060). `trip_days.stage_id` bindet Tage an Etappen, auch ohne Kalenderdaten (ADR-0057). `trips.day_stage_assignment_mode` ist Assignment Mode, nicht Provenance (ADR-0172 Nachtrag): `legacy_fallback` nur für bereits persistierten historischen DB-Bestand; neue Requests werden `unassigned`, `single_destination` oder `explicit`. TypeScript und `public.reise_anlegen()` teilen dieselbe Ableitung; ein Client kann `legacy_fallback` nicht mehr minten. Accepted Reisevorschlag und Guest-JSON mit konkreten Positionen sind `explicit`. Production hat die Spalte noch nicht; fehlendes Feld wird beim Lesen als `legacy_fallback` behandelt. `trips.revision` steigt bei jeder fachlichen Graphänderung und bei direkten Stammdaten-Updates, nicht nur in `reise_aendern()` (ADR-0058). Gast und Konto speichern ungeplante Planpunkte gleich (ADR-0061). Kommerzielle Planpunkte – einschliesslich übernommener Flüge – sind bei Modelloperationen vollständig gesperrt (ADR-0059 Nachtrag, ADR-0060). Die Operation `tage_zuordnen` (vorhandene Tage auf Ziele verteilen, ADR-0239) entsteht nur in der direkten Bearbeitung (`lib/reiseaenderung/direct/verteilung.ts`); das Modellschema schliesst sie aus wie `punkt_entfernen`. `reise_aendern()` schiebt die Eindeutigkeit von Tagesnummer und -datum bis zum fertigen Graphen auf (ADR-0060 Nachtrag).

**Es entsteht keine zweite Persistenz.** Ein Vorschlag aus 2.1 lebt bis zur Freigabe im React-Zustand; danach schreiben Gastweg (`gastreiseAblegen()`) und Kontoweg (`public.reise_anlegen()`) wie das Formular. Eine Änderung aus 2.2 lebt ebenso nur in der Vorschau; danach schreiben `gastreiseAendern()` bzw. `public.reise_aendern()`.

**Modelloutput ist untrusted input.** Die Antwort wird zweimal geprüft: von der Plattform gegen ein JSON-Schema mit `strict: true`, danach von Jetnity gegen ein Zod-Schema mit den fachlichen Grenzen des Reiseschemas. Beim Übernehmen läuft dieselbe Prüfung noch einmal, weil der Vorschlag durch den Browser gelaufen ist (ADR-0053).

**Der Vorschlag kann keine Preise, Anbieter oder Verfügbarkeiten enthalten.** Das Schema hat diese Felder nicht, `additionalProperties: false` macht sie unaussprechbar, und die Normalisierung entfernt Beträge aus Freitexten. Nach der Abbildung sind `price_amount`, `price_currency`, `provider`, `external_ref` und `booking_url` `null`; ein genanntes Budget ist ein Ziel in `trips.budget_amount` (ADR-0054).

**Production bleibt aus.** Preview hat Kill Switch und Schlüssel. `modellZustand()` verlangt `JETNITY_MODELL_AKTIV`, einen `OPENAI_API_KEY` und ein Modell mit bekanntem Preis. Fehlt eines, entsteht kein Aufruf, und die Oberfläche sagt es – das Formular unter `/planen` bleibt vollständig benutzbar. Was zur Aktivierung nötig ist, steht in [docs/MODELL.md](docs/MODELL.md), Abschnitt 8.

---

## 5b. Ortsbilder im Arbeitsbereich und auf den öffentlichen Seiten (Unsplash als einzige Bildquelle, 28.11.2026, ADR-0254, ADR-0255, ADR-0256)

**Eine Bildquelle (ADR-0256).** Jedes Ortsbild ist ein Unsplash-Foto oder das neutrale Jetnity-Motiv; es gibt keine Katalogbilder, kein Wikimedia Commons und keine KI-Illustration als Ortsbild mehr (die Module `city-photo.ts`, `reisebilder.ts`, `bildnachweise.ts`, `ortsillustration.ts` und `lib/inspiration/bildfreigabe.ts` sind entfernt). `lib/travel-images/eine-bildquelle.test.ts` hält das im Quelltext und in `public/images` fest.

**Datenfluss.** `useStadtbild` (`components/trips/organisieren/Stadtbild.tsx`) ruft je Etappe (belegte Kennung und Land, `lib/travel-images/ziel.ts`) `GET /api/travel-images?place=geonames:<id>&country=<ISO>` auf. Die Route (`app/api/travel-images/route.ts`) liest Namen und Land zur Kennung aus `public.places` (`lib/travel-images/ort-lesen.ts`, nur lesend, bestehender Lesepfad), sucht bei Unsplash (`lib/travel-images/unsplash.ts`, nur Preview/Development) und prüft den Treffer (`plausibel.ts`). Das Ergebnis ist `{ photo: UnsplashFoto | null, grund? }`; es gibt keinen zweiten Weg. Ohne Foto (`kein-foto`, `nicht-verfuegbar`, ungültige oder fehlende Kennung, Production, Foto lädt nicht) zeigen `Reisekopf`, `Reisefoto`, `StadtbildMiniatur` und `Ortsbild` das neutrale Motiv (`components/ui/Ortsmotiv.tsx`, `.jet-motiv` in `styles/globals.css`: reines CSS, dekorativ, ohne ⓘ, ohne Nennung, ohne Datei). Die Gestaltung ist seit ADR-0278 eine Landschaft; `data-motiv` an einem Vorfahren wählt die Spielart (`lib/ui/motiv-variante.ts`).

**Öffentliche Seiten (ADR-0255).** Startseite (Hero, Reiseideen) und «Entdecken» holen ihre Unsplash-Fotos auf dem Server beim Seitenaufbau: `lib/travel-images/seiten.ts` (`seitenfotos`) ruft denselben `unsplashOrtsfoto` auf wie die Route, nur für feste Orte (`SEITENORTE`, deckungsgleich mit `INSPIRATION_ZIELE`, nie eine Eingabe), wartet höchstens zwei Sekunden und wirft nie. In Production liest die Seite die Umgebung dieser Auslieferung und wird dynamisch, auch solange der Schalter aus ist. Ein Wechsel der Vercel-Umgebung gilt erst mit einer neuen Auslieferung. Preview ohne Schlüssel bleibt statisch. Der Client erhält nur das serialisierbare Foto (`UnsplashFoto`: Bildadressen, Alt-Text, Fotograf, Profil-, Foto-, Plattform- und Lizenzadresse), nie den Schlüssel und nie die Meldeadresse. Das Bild ist ein schlichtes `<img>` vom Unsplash-CDN; fällt es aus, setzt `Ortsbildgruppe`/`Ortsbild` (`components/inspiration/Ortsbild.tsx`) still das neutrale Motiv ein, und `OrtsbildNachweis` blendet das ⓘ aus: genannt wird nie ein Foto, das nicht zu sehen ist.

**Nennung.** Überall dasselbe Bauteil, auch auf den Etappen-Miniaturen: ein kleines ⓘ in einer Bildecke (`components/ui/bildnachweis.tsx`, `styles/bildnachweis.css`); Hover, Tippen, Klick oder Tastatur öffnen Fotograf und Unsplash mit Links. Auf der Miniatur liegt das ⓘ als Geschwister über der Ecke, die Kachel bleibt der Knopf der Etappe. Fehlt das Foto oder lädt es nicht, bleibt das Motiv und das ⓘ verschwindet. Das Feld klappt um, wenn es sonst aus dem Fenster liefe. Zentrale Erklärung: `/datenquellen`, Abschnitt «Fotos von Unsplash».

**Meldung «Download».** Sie wird nicht beim Ausliefern ausgelöst. Der Server gibt mit dem Foto eine signierte Meldekennung mit (`meldung`, HMAC aus dem Schlüssel, 72 Stunden). Der Browser ruft `POST /api/travel-images/verwendet` erst auf, wenn das Foto tatsächlich geladen ist (`onLoad`), einmal je Foto und Sitzung (Sitzungsspeicher, höchstens 60 Kennungen), ohne Cookies. Der Server wartet auf die Antwort des Anbieters (kein Hintergrundauftrag, der in Serverless verloren geht), prüft die Adresse streng, versucht höchstens dreimal und pausiert 10 Minuten; dieselbe Kennung wird je Instanz nur einmal gemeldet. Die Adresse der API steht in keiner Antwort. Ein verworfenes, nie geladenes oder fehlerhaft geladenes Foto wird nicht gemeldet.

**Grenzen.** Der Client sendet nie einen Suchbegriff. Der Schlüssel (`UNSPLASH_ACCESS_KEY`) wird nur in `unsplash.ts` gelesen und nur im Kopf `Authorization` gesendet. Production bleibt zu, bis `UNSPLASH_PRODUCTION_ENABLED` eindeutig ein ist und `VERCEL_ENV=production`, das Projekt `qscbgcdmivbbnzrcyegn`, ein Dienst-JWT für genau dieses Projekt und das gemeinsame Budget zusammenpassen (ADR-0263). Die übrigen Anbieter bleiben über `providerOpsZustand` hart aus. Jeder Aufruf an `api.unsplash.com` — Suche, Meldung und Wiederholung — reserviert vorher einen von höchstens 40 je Stunde bei einem gemeinsamen Speicher (`lib/travel-images/budget.ts`, `GemeinsamesBudget`). Das Demo-Limit des Anbieters ist 50 JSON-Aufrufe je Stunde je Schlüssel, nicht je Art und nicht je Instanz. Ohne registrierten gemeinsamen Speicher findet kein Aufruf statt (fail-closed, Grund `ohne-gemeinsames-budget`), auch nicht lokal und nicht in Preview. Einen Zähler im Prozess gibt es nicht. Der Adapter `lib/travel-images/budget-datenbank.ts` schliesst den Port nur an, wenn `VERCEL_ENV` genau `development` ist und der vollständige Origin genau das bekannte DEVELOPMENT-Projekt über HTTPS ohne abweichenden Port ist (`ENTWICKLUNGS_PROJEKT_REF`). Eine schon angeschlossene Datenbankverbindung wird bei einer ungültigen Umgebung getrennt. Er ruft `unsplash_budget_freigeben`, `unsplash_budget_sendung_schliessen` und `unsplash_budget_sperren` (Paket `scripts/db/unsplash-budget-1/`, ADR-0258, ADR-0259, ADR-0260 und ADR-0261, PO-Entscheid Option A vom 29.11.2026). `unsplash_budget_freigeben` zählt den Aufruf und lässt vor dem Absenden eine offene Sendung mit einer eigenen Kennung stehen. Solange sie steht, ist jede weitere Freigabe ein Nein, auch in einem anderen Prozess. Geschlossen wird sie erst, wenn der Antwortkörper vollständig gelesen und verarbeitet ist, und nur mit derselben Kennung. Eine Limitsperre nimmt nur diese Kennung mit, und nur wenn das Schreiben in derselben Transaktion gelingt. Eine verlorene, abgebrochene oder unvollständige Antwort lässt sie stehen; sie läuft nicht von selbst ab. Der Nachweis B24 in `scripts/db/unsplash-budget-1/native.test.ts` führt dafür zwei getrennte Node-Prozesse gegen isoliertes PostgreSQL 17: der erste lädt den echten Adapter `unsplashOrtsfoto` und bekommt einen abgebrochenen Antwortkörper, der zweite löst danach keinen API-Aufruf aus. Eine verspätete Abschlussmeldung einer früheren Kennung lässt eine spätere Sendung stehen. Die Nachprüfung läuft in derselben Transaktion wie die Installation und schreibt erst fest, wenn sie durchläuft. Ihre textuellen Katalogvergleiche sortieren mit `COLLATE "C"`, damit dieselbe Installation unter Locale C und unter `en_US.UTF-8` denselben Bestand erkennt. Das Paket ist auf keiner gehosteten Datenbank angewendet und liegt nicht unter `supabase/migrations`. Bis zur Installation schlägt der Aufruf fehl: es geht keine Anfrage an `api.unsplash.com` hinaus, und es erscheint das neutrale Motiv. Preview schliesst den Adapter nicht an. Production schliesst ihn nur unter den Toren von ADR-0263 an; der Nachfolger `scripts/db/unsplash-budget-production-1/` ist vorbereitet und nicht angewendet. `anwenden.sql` ist eine Transaktion: der V8-Assert läuft vor dem ersten fachlichen Eingriff, `COMMIT` steht in der Datei. `required_generation` ist der grössere Wert aus der V8-Zeile und `state_v1.generation`, plus eins; das prüft nur die Installation. Die dauerhafte Katalogprüfung bleibt nach einem erreichten Vollnachweis gültig. `require_open_v1()` und der Alarm verlangen den frischen Vollnachweis. Der lokale Nachweis ruft dafür `audit_v1()` auf. Der Rückbau ist eine eigene Transaktion, nur aus dem aktiven V9-Zustand, und der wiederhergestellte V8-Assert läuft vor `COMMIT`. Der positive PostgreSQL-17-Nachweis steht in der getrennten Testkomposition `scripts/db/unsplash-budget-test-komposition/` und ist kein Production-Katalog. Die historischen Pins bleiben. Gemessen am 1. Dezember 2026, 23:24 Uhr Zürich: `https://jetnity-app.vercel.app/` antwortet HTTP 200, die Deployment-URL der früheren Production-Auslieferung HTTP 302 auf die Vercel-Anmeldung. Ein eingeschalteter Testkandidat bekommt keine öffentliche Domain; fehlt diese Umleitung auf seiner eigenen Deployment-URL, bleibt er blockiert. Keine neue Schutzfunktion und kein Deploy in diesem Entwurf. Eine Production-Antwort wird nicht im gemeinsamen Cache gehalten, damit das Ausschalten ohne neuen Build zum Motiv zurückkehrt. Startseite und «Entdecken» werden in Production pro Anfrage gebaut, auch solange der Schalter aus ist. Eine schon abgesendete Anfrage kann nicht zurückgeholt werden. Der Zwischenspeicher (24 h je Ort und Land, Fehler 5 min) bleibt im Arbeitsspeicher der Instanz an `globalThis`, damit Seiten und Route denselben Zustand sehen (ADR-0255). Die Pause bei 401, 403 und 429 oder knappem Anbieterlimit wird zuerst in der Instanz gesetzt und dann in denselben Zähler geschrieben; eine kürzere Sperre hebt eine längere nicht auf. Es gibt keine angewendete Migration, keinen Fotospeicher und kein Nutzungsprotokoll. Bilder werden nie kopiert: der Browser lädt sie vom Unsplash-CDN. Antwortform: `FotoAntwort` in `lib/travel-images/foto.ts` mit `grund` `kein-foto`, `nicht-verfuegbar` oder `ungueltig`.

**Bleibt bewusst (ADR-0256, Linkvorschau fortgeschrieben in ADR-0257).** `public/images/reiseatlas/*` (Kartenbild der Länderbesuche in `Etappenkarte`, kein Ortsfoto), `public/images/jetnity-og.jpg` (Linkvorschau: vorhandene Wortmarke auf dem Markengrund des neutralen Motivs, kein Ortsfoto, Herkunft in `lib/seo/vorschaubild-herkunft.ts`) und `INSPIRATION_ZIELE[].image` als persistierte CMS-Referenz (wird nirgends angezeigt). `hero-bali.png`, `hero-bali-og.jpg` und `jetnity-reiseplaner-share.png` sind aus dem Baum; die Git-Historie behält sie.

**Nicht Teil davon.** Reisende und Staatsangehörigkeit (Ortsbilder sind reisendenneutral), ein zweiter Bildanbieter, eine Lizenzverwaltung, ein dauerhafter Speicher.

---

## 6. Datenbank

Vollständige Beschreibung: [docs/DATENBANK.md](docs/DATENBANK.md). Hier steht nur, wie sie in die Architektur eingebunden ist.

**Das Schema ist seit Phase 1.4 aus dem Repository reproduzierbar.** Die Migrationen in `supabase/migrations/` beschreiben – nach der Entfernung der Legacy-Struktur in Phase 1.4b, dem Reiseschema aus Phase 1.5, dem Kostenprotokoll aus Phase 2.1 und der Sprachänderung aus Phase 2.2 – die Production-Reisetabellen plus `public.model_usage`. Foundation C hat `trip_readiness_items` und `trip_travellers` nach ausdrücklicher Freigabe auf Production gebracht (Acceptance `docs/PR32_PRODUCTION_MIGRATION_ACCEPTANCE.md`). Foundation D liegt auf `main` und Production (Acceptance `docs/FOUNDATION_D_PRODUCTION_ACCEPTANCE.md`). Foundation E ergänzt auf Development `trip_traveller_citizenships`, `trip_traveller_documents`, optionales `trip_readiness_items.traveller_id` und `public.party_schreiben()` (ADR-0117, ADR-0118). Production bleibt ohne Foundation-E-Schema, bis eine separate Freigabe folgt.

Vier der Production-Reisetabellen sind `trips`, `trip_stages`, `trip_days`, `trip_items`. Sie sind privat und tragen ihre Eigentümerkennung selbst; ein zusammengesetzter Fremdschlüssel `(trip_id, user_id) → trips (id, user_id)` verhindert, dass ein Kind an einer fremden Reise hängt. `trip_days.stage_id` bindet einen Tag an eine Etappe derselben Reise, auch ohne Kalenderdatum (ADR-0057). `trips.revision` und `trips.last_mutation_id` tragen Fassung und Idempotenz einer Sprachänderung (ADR-0058). `trip_items` trägt seit PR #29 die provider-neutralen Spalten `booking_status`, `booking_source` und `booking_confirmed_at` (ADR-0089). Foundation A ergänzt optionale Mobilitätsspalten auf derselben Tabelle, ohne neue `kind`-Werte (ADR-0090). Foundation B ergänzt `kind = rental_car` (ADR-0092). Foundation C legt Readiness **nicht** als neuen `kind` an, sondern als eigene Tabelle `trip_readiness_items` plus trip-spezifischen Reisendenkontext `trip_travellers` (ADR-0096, ADR-0102). Die Requirements-Engine ist provider-neutral und ohne Adapter (ADR-0103). Official Evidence wird vor regulatorischen Resultaten streng validiert (ADR-0107). Origin- und Transit-Ländercodes kommen nur über `routeFactsAusReise()` aus validierten Flight-Itineraries in `trip_items.metadata` (ADR-0108, ADR-0112). Enum-Typen führt das Schema keine mehr – jeder Wertebereich steht in einer Prüfbedingung ([DECISIONS.md](DECISIONS.md) ADR-0043).

Die zwölfte Tabelle ist `public.model_usage` aus Phase 2.1 – ein Kostenprotokoll, keine Nutzdaten. Sie ist die Stelle, an der die Kostenkontrolle für Modellaufrufe wirklich stattfindet: Ein Zähler in einem Serverprozess kennt nur seine eigene Instanz, und Vercel startet beliebig viele. Zwei `SECURITY DEFINER`-Funktionen buchen ein Kontingent, bevor ein Aufruf geschieht, und schliessen es danach ab; `pg_advisory_xact_lock` serialisiert Prüfung und Einfügung – dieselbe Bauweise wie die Missbrauchsschranke aus ADR-0049. Einzelheiten in [docs/MODELL.md](docs/MODELL.md), Begründung in ADR-0052.

Auf dieser Tabelle hat `anon` **kein** Recht, und auf den beiden Funktionen hat weder `anon` noch `authenticated` ein `EXECUTE`. Die Server Action ruft sie über den cookie-losen Dienstclient auf (ADR-0052, Nachtrag). Lesen darf die Tabelle nur, wer `betrieb-lesen` hat; ändern und löschen darf sie niemand – ein Kostenprotokoll, das sein Eigentümer aufräumen kann, ist keins.

Drei Regeln halten das zusammen:

| Regel | Durchsetzung |
| --- | --- |
| Schemaänderungen entstehen als Migration, nicht in der Supabase-Oberfläche | `npm run db:reproduzierbarkeit` baut das Schema aus den Migrationen neu auf und vergleicht Abschnitt für Abschnitt mit dem laufenden |
| `types/supabase.ts` wird erzeugt, nicht gepflegt | `npm run db:typen -- --pruefen` |
| Der Code spricht nur an, was es gibt | `npm run check:schema-bezug`, in der CI |

Die ersten beiden brauchen den Development-Zugang und laufen vor einer Zusammenführung von Hand. Die dritte liest nur die erzeugte Typdatei und läuft in der CI mit.

**Zugriffsschutz.** RLS ist auf allen 12 Tabellen eingeschaltet. `anon` und `authenticated` haben kein Tabellenrecht, das nicht eine Policy braucht – geprüft in beide Richtungen durch `npm run db:rechte`. Bis Phase 1.4 hatten beide Rollen auf jeder Tabelle alle Rechte einschließlich `TRUNCATE`, das RLS vollständig umgeht. Ohne Anmeldung lesbar ist seit Phase 1.4b nur noch `airports`.

Auf den vier Reisetabellen prüft **keine** Policy eine Fähigkeit: Adminrechte öffnen private Reiseinhalte nicht, und das gilt bis zur Rolle `owner`. Die Kennzahlen des Administrationsbereichs kommen deshalb aus zwei `SECURITY DEFINER`-Funktionen, die ausschliesslich Anzahlen liefern und die Fähigkeit `betrieb-lesen` selbst prüfen ([DECISIONS.md](DECISIONS.md) ADR-0041).

Seit Phase 1.4b prüft `npm run db:rechte` eine vierte Regel: Keine Funktion nennt eine Struktur, die es nicht gibt. Tabellenbezüge im Rumpf einer Funktion stehen nicht in `pg_depend`, PostgreSQL verfolgt sie also nicht – 18 Funktionen hätten die Entfernung ihrer Tabellen unbemerkt überlebt und erst beim Aufruf gescheitert. Das ist dieselbe Fehlerklasse, die `npm run check:schema-bezug` für den Anwendungscode abdeckt, nun auch für die Datenbank selbst.

`npm run db:sicherheit` führt benannte Nachweise, positiv und negativ, gegen den Development-Branch. Sie belegen unter anderem, dass sich kein Konto selbst befördert, keine Rolle eine fremde Reise liest, dieselbe Gastreise zweimal übernommen genau eine Reise ergibt – und dass `public.reise_aendern()` eine veraltete Fassung ablehnt, denselben Retry nicht zweimal anwendet, kommerzielle Felder nicht überschreibt, bei Fehler die Revision zurückrollt, Tagesumnummerierungen ohne UNIQUE-Konflikt durchführt und dass ein direkter Planpunkt die Fassung erhöht.

**Die Reisedaten liegen seit Phase 1.5 in der Datenbank.** Phase 1.4b hatte die 29 Tabellen der alten Produktidee entfernt und damit ein Schema hinterlassen, das nur noch beschrieb, was verwendet wird – aber keine Reise speichern konnte. Die vier Reisetabellen füllen diese Lücke; `creator_sessions`, die letzte Alt-Tabelle, ist mit derselben Phase entfallen. Der Übergang ist in [docs/LEGACY_ENTFERNUNG.md](docs/LEGACY_ENTFERNUNG.md) belegt, das Ergebnis in [docs/DATENBANK.md](docs/DATENBANK.md) beschrieben, das Modell fachlich in [docs/REISEN.md](docs/REISEN.md).

---

## 7. API-Schicht

Nach Phase 1.1, 1.1b, 1.3, 1.4, 3.1, 3.2, 3.3, Foundation A, Foundation B, Draft-Foundation C, Admin Slice B und Admin Slice C existieren **20** Route Handler. Zuvor waren es 77.

| Endpunkt | Zweck | Status |
| --- | --- | --- |
| `api/search/airports` | Flughafendaten | `public.airports`, für `?naechster=` zusätzlich Koordinaten aus `public.places`; Import ist ein Skript, kein Request-Pfad |
| `api/search/places` | Reiseziel- und Abreiseorte | nur `public.places`; Import ist ein Skript, kein Geocoding-Proxy |
| `api/flights/search` | geschlossene Flugsuche | Phase 3.1, Production aus, nur Duffel-Test |
| `api/hotels/search` | geschlossene Hotelsuche | Phase 3.2c, Production aus, noch kein Hotelprovider |
| `api/activities/search` | geschlossene Aktivitätensuche | Phase 3.3, Production aus, noch kein Activity-Provider |
| `api/mobility/search` | geschlossene Mobilitätssuche | Foundation A, Production aus, noch kein Mobility-Provider |
| `api/rental-cars/search` | geschlossene Mietwagensuche | Foundation B, Production aus, noch kein Mietwagenprovider |
| `api/readiness/requirements` | geschlossene Requirement-Naht | Foundation C Draft-PR #32, kein Provider, Production-Schema unverändert |
| `api/admin/payments/*` (5) | Zahlungen, Refunds, Webhooks | behalten ohne Priorität (ADR-0010) |
| `api/admin/security/*` (5) | Sicherheitsereignisse, IP-Sperren | für den späteren Admin-Umfang vorgesehen |
| `api/admin/system-health` | read-only System Health | Slice B, ADR-0159; nur vorhandene Evidence, kein Fake-Green |
| `api/admin/provider-ops` | read-only Provider- und Kostenboard | Slice C, ADR-0162; S1-Vertrag plus belegte model_usage, kein Fake-Cost |

Alle zwölf Endpunkte unter `api/admin` prüfen die Berechtigung über `requireAdminApi()`; `npm run check:api-schutz` erzwingt das in der CI. Lesende Endpunkte verlangen die Fähigkeit `betrieb-lesen` (ab `moderator`), eingreifende – lokale Refund-Notiz, Sperren, Entsperren – `betrieb-eingreifen` (ab `operator`). Dieselben Fähigkeiten gelten in den Policies, sodass ein Endpunkt, der jemanden durchlässt, ihm auch die Daten zeigen kann. Die drei Schreibrouten lehnen Break-Glass zusätzlich mit 403 ab (`adminWriteErlaubt`), statt einen RLS-Fehler als 500 auszuliefern. Die Oberflächen kennzeichnen Refunds als lokale Notiz und die IP-Blockliste als nicht enforced (ADR-0158). System Health ist GET-only und schreibt nicht (ADR-0159). Provider & Kosten ist GET-only und schreibt nicht (ADR-0162).

Was die Datenbank nicht liefert, meldet der Endpunkt, statt es zu verschweigen: Eine Ablehnung wird 500, ein Ausfall 503, jeweils mit `{ message }`; eine erfolgreiche Abfrage ohne Zeilen bleibt eine leere Liste mit 200. Die Unterscheidung steht einmal in `lese()` in `lib/api/datenbank-lesen.ts` und nicht in den Routen ([DECISIONS.md](DECISIONS.md) ADR-0037). Von RLS weggefilterte Zeilen sind bewusst kein Fehler – das ist der Fall einer Notzugangs-Sitzung, den der Hinweisbalken erklärt.

Die Oberfläche gibt das seit Phase 1.4d weiter, statt es in eine leere Tabelle zu verwandeln. Die Deutung einer Antwort steht einmal in `lib/admin/ladezustand.ts` – bewusst frei von React, Next und `fetch`, damit beide Fälle ohne Laufzeit prüfbar sind –, die Darstellung einmal in `components/admin/Ladezustand.tsx`. Ansichten, die serverseitig lesen (Startseite der Administration, Benutzerverwaltung), holen die Einordnung 500/503 über `problemAus()` aus derselben Stelle wie die Routen und zeigen dieselbe Fläche, nur ohne Wiederholen-Schaltfläche. Einzelheiten in [DECISIONS.md](DECISIONS.md) ADR-0040.

Phase 1.4 hat drei weitere entfernt: `security/block-ip` und `security/unblock-ip` waren Doppelungen von `security/block` und `security/unblock` ohne Aufrufer, `security/overview` rief eine Funktion auf, die es nicht gab, und hatte ebenfalls keinen Aufrufer.

`app/auth/refresh` ist mit Phase 1.3 entfallen. Der Endpunkt sollte Sessions erneuern, konnte es aber nie: Sein Cookie-Adapter gab für jeden Namen `undefined` zurück und verwarf jedes Schreiben.

Entfernt wurden 63 Endpunkte: alle KI- und Modell-Endpunkte, die Media- und Video-Render-Pipeline, Creator-, Feed-, Session- und Publishing-Endpunkte, die Content-Endpunkte, die Infomaniak-DNS- und Mail-Automatisierung sowie mit Phase 1.1b die Alt-Suche `api/search`. Begründung und Umfang in [DECISIONS.md](DECISIONS.md), ADR-0014 und ADR-0018.

**Grundsatz für neue Endpunkte:** Kein Endpunkt ist standardmäßig offen. Die Prüfliste steht in [AGENTS.md](AGENTS.md) Regel 15.

### Flugsuche (Phase 3.1)

`POST /api/flights/search` ist geschlossen: nur `application/json`, höchstens 16 KB UTF-8. `Content-Length` über dem Limit wird vor dem Lesen abgewiesen; der Body wird zusätzlich streamend mit hartem Cap gelesen. Nur die Jetnity-Suchanfrage, nur die normalisierte Antwort. Kein Provider-Proxy. 429 setzt `Retry-After`. UI, Ranking und Reisegraph sprechen `FlugOption`, nicht Duffel. Die HTTP-Hülle teilt `lib/provider-ops` mit den übrigen Provider-Nähten (ADR-0154, Draft-PR #47).

Duffel ist der erste konstruierbare Datenadapter, nicht die Produktarchitektur. Search und Booking/Affiliate sind getrennt; `booking_url` bleibt `null`. Die Runtime-Suche orchestriert 0..N unabhängige `FlugProvider` und kombiniert nur normalisierte `FlugOption[]` für ein globales Ranking (ADR-0208). Es gibt keinen Composite-Treffer und keinen erfundenen gemeinsamen `retrievedAt`. Ein späterer Adapter implementiert dasselbe Runtime-`FlugProvider`-Interface (`suchen(FlugSuchanfrage)`). Die Route verdrahtet `aktuelleFlugProviderSammlung()`, nicht genau einen Pflicht-Provider. Heute ist nur der Duffel-Testadapter konstruierbar; das ist keine Providerwahl. Die spätere Offline-Adapter-Foundation in `lib/providers/flights/domain.ts` ist keine dritte Suche, sondern eine provider-neutrale Projektion derselben geordneten 1–6-Bein-Wahrheit; `returnDate` ist dort keine zweite Route-Wahrheit (ADR-0207). Amadeus Self-Service ist eingestellt und nicht angebunden.

Production bleibt hart aus. Der globale Flight-Zustand braucht nur `JETNITY_FLIGHT_AKTIV`; Duffel-Test-Tokens bleiben in der Duffel-Fabrik. Ohne konstruierbaren Provider ist die Suche unavailable, kein Buildfehler.

Die Konto-Übernahme speichert keine Browseroption. Sie prüft den Reisegraphen und verlangt einen serverseitigen `FlugNachweis` gegen Legs, Passagiere, Kabine und Währung. Heute sind Nachweis und Suchkontext-Speicher `null` – fail closed. Guest-LocalStorage und Guest → Account stufen unbewiesene Flugoptionen nicht zu belegter kommerzieller Wahrheit hoch. Dieselbe Anwendungsschicht gilt für Stay und Activity (ADR-0166). Route Truth bleibt Foundation D. Fachlich: [docs/FLUEGE.md](docs/FLUEGE.md), ADR-0062 bis ADR-0065 und ADR-0155.

### Flughafenbasis (Phase 3.1)

`GET /api/search/airports` liest `public.airports`; nur der Zweig `?naechster=<ortId>` liest zusätzlich Lage und Länge des Katalogorts aus `public.places` (nächster grosser Flughafen im festen Radius, ADR-0239). Der Bestand kommt aus OurAirports Open Data (Public Domain), gefiltert und idempotent über `npm run airports:importieren` geschrieben. Weder Build noch CI noch eine Nutzersuche laden den Upstream. Production-Schreiben nur über [docs/PRODUCTION_ROLLOUT.md](docs/PRODUCTION_ROLLOUT.md). Die Workspace-Felder Von/Nach nutzen dieselbe Route als Combobox: natürliche Namen und IATA sind Eingabe, auswählbar ist nur ein verifizierter IATA-Code. Fachlich: [docs/FLUGHAFEN.md](docs/FLUGHAFEN.md), ADR-0066, ADR-0174.

### Hotelsuche (Phase 3.2 / 3.2c)

`POST /api/hotels/search` ist geschlossen: nur `application/json`, höchstens 16 KB UTF-8. `Content-Length` über dem Limit wird vor dem Lesen abgewiesen; der Body wird zusätzlich streamend mit hartem Cap gelesen. Quartierkontext, Quartierbewertung, optional Provider, Ranking, Client-Sicht. Kein Provider-Proxy. 429 setzt `Retry-After`. Die UI spricht `HotelOption` und ein sichtbares Quartier, nicht einen Anbieter.

Phase 3.2c hat bewusst keinen Hoteladapter. `hotelProviderAus()` gibt `null` zurück. Production bleibt hart aus. Development/Preview brauchen `JETNITY_HOTEL_AKTIV` **und** einen späteren Provider; fehlender Zugang ist Feature-unavailable, kein Buildfehler. Quartiergründe entstehen nur aus vorhandenen Reisedaten. Wegezeiten, ÖV-Zeiten und POIs werden nicht erfunden. Ein Etappenort wird nicht als Viertel verkauft.

Die Konto-Übernahme speichert keine Browseroption. Sie prüft den Reisegraphen und verlangt einen serverseitigen `HotelNachweis` gegen Ziel, Zeitraum, Belegung und Währung. Heute ist der Nachweis `null` – fail closed. Gast-LocalStorage gilt nicht als serverseitig verifiziert. Guest → Account nullt unbewiesene Stay-Handelsfelder (`price_amount`, `price_currency`, `provider`, `external_ref`, `booking_url`) analog zum Flug-Strip (ADR-0166). Fachlich: [docs/HOTELS.md](docs/HOTELS.md), ADR-0070 bis ADR-0077.

### Aktivitätensuche (Phase 3.3)

`POST /api/activities/search` ist geschlossen: nur `application/json`, höchstens 16 KB UTF-8. `Content-Length` über dem Limit wird vor dem Lesen abgewiesen; der Body wird zusätzlich streamend mit hartem Cap gelesen. Tageskontext, optional Provider, Konfliktprüfung, Ranking, Client-Sicht. Kein Provider-Proxy. 429 setzt `Retry-After`. Die UI spricht `ActivityOption`, nicht einen Anbieter.

Phase 3.3 hat bewusst keinen Activity-Adapter. `activityProviderAus()` gibt `null` zurück. Production bleibt hart aus. Development/Preview brauchen `JETNITY_ACTIVITY_AKTIV` **und** einen späteren Provider; fehlender Zugang ist Feature-unavailable, kein Buildfehler. Der Tageskontext entsteht nur aus vorhandenen Reisedaten. Öffnungszeiten, Wegezeiten und minutengenaue Lücken werden nicht erfunden. Fehlende Uhrzeiten gelten nicht als konfliktfrei. Die interne Audit-Seite `/ui-audit/activities` ist in Production unabhängig von `JETNITY_UI_AUDIT` fail closed (ADR-0086).

Die Konto-Übernahme speichert keine Browseroption. Sie prüft den Reisegraphen und verlangt einen serverseitigen `ActivityNachweis` gegen Ziel, Datum, Teilnehmer, Währung und den Timeslot der Option. Heute ist der Nachweis `null` – fail closed. Gast-LocalStorage gilt nicht als serverseitig verifiziert. Guest → Account nullt unbewiesene Activity-Handelsfelder (`price_amount`, `price_currency`, `provider`, `external_ref`, `booking_url`) analog zum Flug-Strip (ADR-0166). Fachlich: [docs/ACTIVITIES.md](docs/ACTIVITIES.md), ADR-0078 bis ADR-0085.

**26. Oktober 2026, nur Code, inaktiv.** Die Aktivitätsfläche kann zusätzlich einen geschlossenen GetYourGuide-Block zeigen. Die Anwendungsabbildung, der Renderer und der Ortsresolver bleiben leer. Eine geschlossene Fläche lädt nichts, auch nicht bei einer ausdrücklichen Aktion. Der Block prüft die ursprünglich angeforderte Tag-ID selbst und übernimmt nicht den Ersatz durch den ersten Tag der nativen Suche. Ein Land ohne Reisetage bleibt ein Land; eine unsichere weitere Etappe entscheidet dieses Land nicht automatisch. Am ausgewählten Tag bleibt ein Ort ohne bereits grossgeschriebenen kanonischen Landescode unbestätigt; die Etappe ersetzt diesen Code nicht. Jede Ladung besitzt einen eigenen Knoten. Eine erfüllte Ablehnung trennt genau diesen Knoten sofort ab; sichtbar bleibt der feste deutsche Satz. Überschrift und eigene Aktion bleiben bei grosser Schrift im eigenen Feld. Das ist keine Aktivitätssuche, keine `ActivityOption` und kein Live-Angebot (ADR-0221).

**26. Oktober 2026, manueller Suchweg.** Nach der ausdrücklichen Aktion lädt dieselbe Fläche das offizielle Aktivitäten-Widget in `/embed/getyourguide`. Die Abfrage ist der bestätigte öffentliche Ortsname plus Ländername, bei einem Land nur der Ländername. Der Rahmen teilt sich den Ursprung der Reise nicht: Sandbox ohne `allow-same-origin`, `Referrer-Policy: no-referrer`, kein Analyzer in Root, Konto oder Admin. Eine begrenzte Höhennachricht aus dem undurchsichtigen Dokument setzt die Höhe des eigenen Rahmens auf die aktuelle explizite Pixelhöhe des Anbieter-Loaders, einschliesslich eines späteren Schrumpfens, und übernimmt keine Angebotsdaten. Ein direkter Dokumentaufruf bleibt inaktiv. Die native `POST /api/activities/search` und `ActivityOption` bleiben der getrennte Suchweg (ADR-0222).

**1. November 2026, zielgeführte offizielle Widgets.** Organisieren → Aktivitäten zeigt bei einem bestätigten Ziel sofort den bestehenden GetYourGuide-Rahmen und einen eigenen Viator-Rahmen unter `/embed/viator`. Die Viator-Abfrage ist der kanonische öffentliche Name, Partner `P00328015`, Widget `W-a3c98184-2fae-4bf6-919e-1c32bc42d788`, Sprache `de` und Währung `CHF`. Der Sandbox bleibt ohne `allow-same-origin`. Das offizielle `widget-main.js` ignoriert `vi-wm`, wenn die Herkunft `null` ist; eine Jetnity-eigene Brücke im Einbettungsdokument setzt nur Höhe und Anzeige des erzeugten Viator-Umschlags. Die Brücke akzeptiert validierte Höhen ab 0, damit der offizielle Rahmen seine Breite messen und anschließend eine positive Höhe melden kann. Die native Aktivitätssuche startet nicht von selbst. Die nur für Aktivitäten freigegebene automatische Anzeige bei noch nicht freigegebener/fehlender CMP bleibt getrennt von der gemeinsamen CMP: eine erkannte CMP, Ablehnung oder ein fehlerhafter Zustand verlangt eine konsistente affirmative Antwort. CMP-Präsenz und Ausblenden werden als negative Sitzungspräferenz gehalten. Keine Consent-Erteilung wird aus Navigation abgeleitet; umfassende Datenschutzabnahme ist offen (ADR-0224).

### Mobilitätssuche (Foundation A)

`POST /api/mobility/search` ist geschlossen: nur `application/json`, höchstens 16 KB UTF-8. `Content-Length` über dem Limit wird vor dem Lesen abgewiesen; der Body wird zusätzlich streamend mit hartem Cap gelesen. Optional Provider, Ranking, Client-Sicht. Kein Provider-Proxy. 429 setzt `Retry-After`. Die UI spricht `MobilityOption`, nicht einen Anbieter.

Foundation A hat bewusst keinen Mobility-Adapter. `mobilityProviderAus()` gibt `null` zurück. Production bleibt hart aus. Development/Preview brauchen `JETNITY_MOBILITY_AKTIV` **und** einen späteren Provider; fehlender Zugang ist Feature-unavailable, kein Buildfehler. Es gibt keinen Providernamen und kein Provider-Secret. Abdeckung entsteht nur aus vorhandenen Reisedaten. Fahrpläne, Wegezeiten und Anschlussgarantien werden nicht erfunden. Fehlende Graphdaten bleiben unbestimmt.

Die Konto-Übernahme aus einem späteren Providerergebnis speichert keine Browseroption. Sie verlangt einen serverseitigen `MobilityNachweis` gegen Orte, Datum, Modus, Reisende und Währung (`nachweisen({ optionId, kontext })`). Heute ist der Nachweis `null` – fail closed. Der Browser darf nur identifiers senden. Die Workspace-Suche startet nicht automatisch; nur eine ausdrückliche Nutzeraktion darf die geschlossene Suche anfassen. Manuelle Verbindungen sind Nutzerangaben, keine Providerfakten. Fachlich: [docs/MOBILITY.md](docs/MOBILITY.md), ADR-0090, ADR-0091 und ADR-0161.

### Mietwagensuche (Foundation B)

`POST /api/rental-cars/search` ist geschlossen: nur `application/json`, höchstens 16 KB UTF-8. `Content-Length` über dem Limit wird vor dem Lesen abgewiesen; der Body wird zusätzlich streamend mit hartem Cap gelesen. Optional Provider, Ranking, Client-Sicht. Kein Provider-Proxy. 429 setzt `Retry-After`. Die UI spricht eine clientseitige Mietwagenoption, nicht einen Anbieter. Das Öffnen von Mobilität → Mietwagen löst keine Suche aus; ohne ausdrückliche Nutzeraktion bleibt der Bereich `unavailable`/`vorbereitet`.

Foundation B hat bewusst keinen Mietwagen-Adapter. `rentalCarProviderAus()` gibt `null` zurück. Production bleibt hart aus, auch wenn `JETNITY_RENTAL_CAR_AKTIV` gesetzt wäre. Development/Preview brauchen den Kill Switch **und** einen späteren Provider; fehlender Zugang ist Feature-unavailable, kein Buildfehler. Es gibt keinen Providernamen und kein Provider-Secret. Ein Mietwagen im Zeitraum ist kein Nachweis, dass eine konkrete Strecke damit gefahren wird. Unbekannte Klasse, Getriebe, Kaution oder Kilometerregel bleiben unbekannt.

Die Konto-Übernahme aus einem späteren Providerergebnis speichert keine Browseroption. Sie verlangt einen serverseitigen `RentalCarNachweis` gegen Stationen, Zeitraum, Klasse, Getriebe und Währung (`nachweisen({ optionId, kontext })`). Heute ist der Nachweis `null` – fail closed. Der Browser darf nur identifiers senden. Das Öffnen von Mobilität → Mietwagen löst keine Suche aus; eine Rental-Such-UI gibt es bewusst nicht. Manuelle Mietwagen sind Nutzerangaben, keine Providerfakten. Das manuelle Formular startet leer; Reiseorte sind höchstens unverbindliche Platzhalter. `one_way` braucht zwei verschiedene Place-IDs. Ranking vergleicht Gesamtpreise nur in derselben Währung. `Best Value` braucht mindestens zwei vergleichbare Gesamtpreise; `Jetnity empfiehlt` nur einen eindeutigen Top-Score. Fachlich: [docs/RENTAL_CARS.md](docs/RENTAL_CARS.md), ADR-0092, ADR-0093, ADR-0094, ADR-0095 und ADR-0161.

### Travel Readiness (Foundation C)

`POST /api/readiness/requirements` ist geschlossen: nur `application/json`, höchstens 8 KB UTF-8, Rate-Limit, `Cache-Control: private, no-store`. Browser- oder LLM-Felder werden ignoriert. Die kanonische Antwort ist `evaluations[]` (Traveller × Credential-Option × Destination × Transit × Requirement Type). Seit E1 gehören `blank_passport_pages` und `financial_means` zur First-Class-Taxonomie; Visa-Ausprägungen (`visa_exempt`, `visa_on_arrival`, `electronic_visa`, `visa_before_travel`, `unknown`) sind strukturierter `visaMode` nur am Typ `visa`. eTA bleibt `electronic_travel_authorization` und wird nicht als Visa-Modus umetikettiert. `required + visa_exempt` sowie `not_required` plus Pflichtmodus sind widersprüchlich und werden fail-closed auf `unknown`/`unknown` degradiert, nicht `current` (ADR-0201). Official Action ist seit E2 `open_official_action` mit strukturiertem `purpose` (`application` | `form` | `appointment` | `information`). `sourceUrl` bleibt Evidence-Quelle und darf höchstens `information` werden; application/form/appointment brauchen explizite Action-Metadaten plus validierte HTTPS-URL. Ungültige Action-Metadaten ändern keine Requirements-Hard-Truth. Fail-closed Evaluations tragen keine riskante Action (ADR-0202). Das Feld `official` ist eine ausdrücklich reduzierte Legacy-Zusammenfassung: fail-closed und permutationsstabil, niemals `evaluations[0]` (ADR-0167). Item-Presentation (`officialFuerItem`) verwendet nur den exakt passenden Scope; ohne Treffer kein Fallback auf fremde Evaluations. Die Besucher-Checkliste in der Reisevorbereitung (E3 / ADR-0203) zeigt konkrete `OfficialEvaluation`-Zeilen lossless als `Traveller × Credential-Option × Destination/Transit × Requirement Type`. Seit Workspace-Integration R1 (ADR-0205) dürfen nur echte leere fail-closed Placeholder derselben Scope-Basis `Traveller × Credential-Option × Destination/Transit` kompakt als `Einreiseanforderungen noch nicht prüfbar` zusammengefasst werden. Current, stale, recheck und evidence-bearing Rows bleiben einzeln. Gruppierung, Visa-/eTA-Labels und Action-Texte sind reine Presentation; sie ändern `result`, `status`, `freshness`, `visaMode` oder Eligibility nicht. Harte Ergebnis-Copy (`Erforderlich` / `Nicht erforderlich` / `Bedingt`) nur bei `status === 'current'` und `freshness === 'current'`. Credential-Labels kommen nur aus exakt aufgelösten Trip-/Traveller-Dokumentdaten, nie aus `documents[0]`, Residence oder einer internen ID. Grobe User-Readiness-Karten `entry_check` / `visa_check` / `travel_document_check` / `insurance_check` werden in der primären Workspace-UI nicht zusätzlich zu Official Requirements gerendert; Domain- und Persistenzobjekte bleiben unverändert. Seit E4 (ADR-0204) darf eine Evaluation eine normalisierte `temporalRule` (`relative_duration`, geschlossene Anchors, `before|at|after`, `availableFrom`/`dueBy` mit `mandatory|recommended`) tragen. Default ist `null`. Timing entsteht nur aus expliziten strukturierten Provider-Metadaten und nur auf trusted/current `required|conditional`. Duplicate-Timing-Konflikte setzen Timing fail-closed auf `null`, ohne die Requirement-Hard-Truth zu zerstören. Die Checkliste zeigt nur relative Copy, keine konkreten Kalender-Timestamps. Seit E5-A (ADR-0206) kann dieselbe E4-Regel auf explizit gebundene absolute Event-Instants (`Z` oder numerischer Offset) projiziert werden. Der Core sucht keine Trip-/Route-Occurrence, mappt kein Land und rät keine Zeitzone; zonenlose lokale Wanduhr- oder Date-only-Werte bleiben fail-closed. Ein unmögliches projiziertes Fenster (`availableFrom > dueBy`) ist kein gültiges Action Window.

`requirementsProviderAus()` gibt `null` zurück. Tests dürfen einen Port injizieren. `evaluate` ist async; Throw/Timeout bleibt fail closed (ADR-0109). Official Evidence braucht Provider-Identität, plausibles `checkedAt`, Authority und/oder Rule Reference; eine Source URL ist für das Resultat optional und für eine reine Informations-Action ausreichend (ADR-0107, ADR-0110, ADR-0202). Explizite Antrag-/Formular-/Termin-Actions brauchen zusätzlich validierte `actionUrl` + strukturierten `actionPurpose`. Untrusted Evidence darf Freshness nicht `current` lassen (ADR-0111). `evaluations[]` ist die einzige kanonische neue Official-Truth; Legacy-`official` bleibt immer `unknown`.

`routeFactsAusReise()` ist die einzige Origin-/Transit-Naht. Foundation D füllt sie aus `trip_items.metadata.routeItinerary`; ohne Itinerary bleibt `quelle: 'none'`. Ortsnamen, Place-IDs und Browser-Country-Felder werden nicht in Ländercodes geraten (ADR-0108, ADR-0112, ADR-0114). Fachlich: [docs/TRAVEL_READINESS.md](docs/TRAVEL_READINESS.md), [docs/ROUTE_TRANSIT_INTELLIGENCE.md](docs/ROUTE_TRANSIT_INTELLIGENCE.md), [docs/TRAVELLER_CONTEXT.md](docs/TRAVELLER_CONTEXT.md), ADR-0096 bis ADR-0120.

### Official Truth Source/Evidence Foundation

**06.11.2026 – AA-Anwendungsanbindung, Draft #1145:** Der bestehende CH→DE-Evaluator bestimmt V1/V2 aus dem vollständigen UTF-8-Material, prüft den passenden Hash und erhält den V2-Marker bis zum kanonischen Extraktor. Die ergänzte exakte AA-Budgetbindung verlangt weiterhin das identische aktuelle Profilobjekt aus dem kompilierten Register; das AA-Profil fehlt dort und bleibt als Kandidat `current=false`. Der allgemeine Transport bleibt bei 64 KiB. Eine isolierte synthetische Prüfung führt 93.365 beziehungsweise 131.072 Bytes durch Evidence, Review, Rule und Requirements. Quellenzulassung, echte Antwortvollständigkeit, wirksame Datenbankautorität und Live-Aktivierung sind dadurch nicht nachgewiesen. [Begrenzter Prüfstand](docs/OFFICIAL_TRUTH_AA_APPLICATION_PROTOCOL2_1_HANDOFF_2026-11-06.md).

Hinter derselben Provider-Grenze liegt seit ADR-0216 ein erster Source-Registry-, Source-Router- und Evidence-Vertrag (`lib/readiness/source-registry.ts`, `source-router.ts`, `evidence.ts`). Das ist keine zweite Official-Truth-Engine und kein Sherpa-Ersatz. `requirementsProviderAus()` bleibt `null`. Die historische Laufzeitaussage bleibt für die Auswertung wahr: eine traveller-spezifische `OfficialEvaluation` ist compute-on-read. Es gibt keine Official-Evaluation-Tabelle und keinen Laufzeit-Store. Der Product Owner hat am 1. Oktober 2026 freigegeben, dass globale, nicht personenbezogene Quell- und Evidence-Versionen persistiert werden dürfen. Der Vertrag selbst speichert nichts, ruft kein Modell und kein Netz auf und enthält keinen echten Behördenkatalog. Eine Zelle entspricht einer expliziten Credential-Option und trägt die volle Staatsbürgerschaftsmenge; eine Document↔Citizenship-Beziehung entsteht nur, wenn sie geliefert wurde. Das Ausstellerland ist keine Staatsbürgerschaft. Abdeckung für Staatsbürgerschaft, Wohnsitz und Dokument ist `independent`, `exact` oder `not_applicable`; eine leere Liste ist kein Wildcard. `sourceContentHash` ist der Fingerabdruck des normalisierten Quellentexts aus der getrennten Retrieval-Hülle. Dieselbe Hülle trägt die abgerufene URL und die Abrufzeit. Das Modellobjekt kann diese Retrieval-Fakten nicht liefern. Ein Quellenwechsel ist kein automatischer Regelwechsel. Fehlende Quellenabdeckung bleibt unbekannt und wird nie `not_required`. Fachlich: [docs/OFFICIAL_TRUTH_SOURCE_EVIDENCE_ARCHITECTURE_2026-10-01.md](docs/OFFICIAL_TRUTH_SOURCE_EVIDENCE_ARCHITECTURE_2026-10-01.md).

### Official Truth Private Evidence Store

ADR-0217 legt die erste typisierte Persistenz für diese globale Evidence als Repository-Migration an: `private.official_sources`, `private.official_source_domains` und `private.official_evidence_versions`. Das Schema `private` ist nicht in den Data-API-Schemas. `anon`, `authenticated` und `service_role` haben keine Tabellenrechte. RLS ist erzwungen und hat keine Policy, weil die Zeilen niemandem im Browser gehören. `service_role` umgeht RLS, deshalb entzieht die Migration auch dieses Recht. Diese Schema-Migration hat keine Public-RPC und keine `SECURITY DEFINER`-Funktion. Die eine spätere Gateway-Funktion steht im Abschnitt Official Truth Trusted Accepted-Store Writer. Eine Credential-Option verlangt Dokumenttyp und Ausstellerland, ein erforderlicher Wohnsitz das Land und `travel_date` das Datum; jedes dieser Kinder wird mit `IS NOT NULL` geprüft, weil ein `CHECK` bei `NULL` sonst durchlässt. `related_citizenship_country_code` null bleibt unverbunden. `valid_from` und `valid_until` bleiben Text, damit ein reines Datum nicht als Zeitstempel gespeichert wird. Die Repository-Datei heißt `supabase/migrations/20261001121258_official_truth_private_evidence_store_schema_1.sql`. Diese Version stammt aus der Development-History des Technical-Lead-Apply und ist nicht von Hand erfunden. Die SQL-Bytes sind gegenüber `20261001111642` unverändert. #675 ist als `main@140fdfb9fb066ca9d23c295719cb2e770ae63fd7` gemergt. Development hat diese History-Version und drei leere private Tabellen. Production hat die Migration nicht. Diese Schema-Migration selbst hat keinen Store-Adapter. Der spätere Schreiber steht im Abschnitt Official Truth Trusted Accepted-Store Writer. `requirementsProviderAus()` bleibt `null`.

### Official Truth Rule Claims

ADR-0218 legt den quellenneutralen Vertrag zwischen akzeptierter `EvidenceVersion` und der bestehenden Engine an: `lib/readiness/rule-claims.ts`. Der Schlüssel ist `rule-scope:v1:` plus SHA-256 desselben regulatorischen Raums ohne `sourceId`. `evidence-key:v2:` bleibt der quellenspezifische Schlüssel. Eine Zelle trägt weiter die volle Staatsbürgerschaftsmenge und genau eine Credential-Option. Das Ausstellerland wird nicht zur Staatsbürgerschaft. Es gibt keinen bevorzugten Pass.

Ein Forschungsvorschlag ist keine akzeptierte Regel. `regelKandidatAkzeptieren` liest den Vorschlag nicht. Der akzeptierte Fakt kommt nur aus einem getrennten `trustedRuleFact` und aus EvidenceVersions, die `akzeptierteEvidenceLesen` bestehen. `explicit_primary_statement` und `composed_from_multiple_primary_sources` verlangen zusätzlich, dass jede Stütze `official_authority` ist. Ein lizenzierter Anbieter oder eine Mischung ist keine primäre Official Truth und wird in diesem Slice nicht zu einer eigenen Qualität. `stale_primary_evidence`, `unresolved_conflict` und `research_gap` werden nicht angenommen. Eine Forschungslücke hat keinen Vorschlag und wird nie `not_required`. `OFFICIAL_REQUIREMENT_TYPES` bleibt unverändert. Visa-Ausprägungen, Aufenthalt, Passgültigkeit, leere Seiten, Transitbedingungen, Amtshandlungen und Zeitregeln sind strukturierte Faktarten. Zeitregeln gehen durch `temporalRuleLesen`. Eine Amtshandlung löst nur auf eine registrierte `official_authority` auf. Dieser Slice speichert nichts, ruft kein Modell und kein Netz auf und ändert die Engine nicht. Eine spätere Persistenz wäre ein eigener Development-Slice. Diese Persistenz ist ADR-0219.

### Official Truth Accepted Rule Claim Persistence

ADR-0219 legt die Repository-Migration für bereits akzeptierte Rule Claims an: `supabase/migrations/20261001151048_official_truth_accepted_rule_claim_persistence_schema_1.sql`. Diese Version ist die Development-History des einmaligen Technical-Lead-Apply. Sie ist nicht von Hand erfunden. Die ursprüngliche lokale CLI-Datei hieß `20261001140356_official_truth_accepted_rule_claim_persistence_schema_1.sql`. `git mv` hat nur diesen Dateinamen geändert. Die SQL-Bytes sind unverändert, SHA-256 `d5a5d759c98c6b2875baedbd6c90e4752b9bca1e5d852d1d1dd734d413b807bf`. Cursor hat die Migration in der Identitäts-Reconciliation nicht erneut angewendet und Production nicht angefasst. Eine zweite Remote-Anwendung ist nicht erlaubt. `private.official_evidence_versions` erhält `rule_scope_key`. SQL berechnet den Schlüssel nicht und prüft nicht, ob er zu den typisierten Scope-Spalten passt. `lookup_key` mit `evidence-key:v2:` bleibt unverändert. `private.official_rule_claims` speichert nur einen akzeptierten Claim. `claim_id` ist eine von der Datenbank erzeugte Identität, nicht Product Truth und nicht der Regel-Schlüssel. Pro `rule_scope_key` und Faktart gibt es eine Zeile. Kandidat, Modellvorschlag und die drei nicht annehmbaren Qualitäten werden nicht gespeichert. Acht typisierte Fakt-Tabellen ersetzen ein freies JSONB. `private.official_rule_claim_support` beweist über zusammengesetzte Fremdschlüssel dieselbe `rule_scope_key`, den Evidence-Lebenszyklus `accepted`, den Validierungszustand `valid`, dieselbe `source_id` und die Quellenklasse `official_authority`. Ein lizenzierter Anbieter kann weder Stütze noch Amtshandlung sein. Wie viele Stützen nötig sind und ob eine zusammengesetzte Qualität verschiedene Quellen hat, bleibt beim späteren vertrauenswürdigen Schreiber. Dafür gibt es keinen Trigger. Beim Commit muss jeder Claim mindestens eine Zeile in der Fakt-Tabelle seiner `fact_kind` haben. Das prüft ein aufgeschobener Constraint-Trigger. Er zählt keine Stützen. Eine vorhandene Flughafenliste hat keine endliche Obergrenze. Sie muss nicht leer, IATA-förmig, sortiert und eindeutig sein. `regelKandidatAkzeptieren` bleibt die einzige Annahme. `requirementsProviderAus()` bleibt `null`. Der Schema-Slice selbst hat keinen Store-Adapter, keine Engine-Änderung, keinen Import und keinen Seed. Der Schreiber ist der folgende Abschnitt. RLS ist auf allen neuen Tabellen erzwungen und hat keine Policy. `PUBLIC`, `anon`, `authenticated` und `service_role` sind entzogen. Production bleibt ein Product-Owner-Gate.

### Official Truth Trusted Accepted-Store Writer

ADR-0220 legt den ruhenden serverseitigen Schreiber an. `lib/readiness/official-truth-store-server.ts` ist `server-only`. Akzeptierte Evidence erreicht den Store nur aus registryfreiem Abruf, der durch `officialTruthServerHeldEvidenceAnnehmen` neu bewiesen wird. Die Speicher-Payload kommt nur aus der zurückgegebenen akzeptierten Evidence. `regelScopeAusEvidenceScope` liest diesen bewiesenen Scope. Ein Rule Claim geht nur durch `regelKandidatAkzeptieren`. `requirementsProviderAus()` bleibt `null`. Die Evidence-`versionId` bindet `sourceId`, kanonische URL, `sourceContentHash`, `retrievedAt` und den bestehenden `lookupKey` aus `evidenceSuchschluessel`. Das Format bleibt `ev1_` plus 32 Hex-Zeichen. Es gibt keine zweite Scope-Serialisierung und keine Schemaänderung.

Der einzige Datenbankweg ist `public.official_truth_store_accepted_v1(jsonb)`. Eine Funktion, `security definer`, leerer `search_path`. Sie akzeptiert nur `accepted_evidence` und `accepted_rule_claim`. `accepted_evidence` schreibt nur bei `lifecycle` `accepted` und `validation_state` `valid` und lehnt jede andere Kombination mit `22023` ab, bevor ein Duplikat geprüft oder eine Zeile eingefügt wird. Der Server ruft den Namen als String-Literal. `check:schema-bezug` klassifiziert die noch nicht in `types/supabase.ts` erzeugte Funktion als LOCAL/UNAPPLIED. Das ist die Repository-Klassifikation. Am Technical-Lead-Lesen vom 2. Oktober 2026 hat Development die Migration `20261001180549` und `public.official_truth_store_accepted_v1` bereits, und `private.official_evidence_versions` hatte 0 Zeilen. Production hat weder diesen Store-RPC noch die Evidence-Tabelle noch den Quellenkatalog-RPC. Diese Beschreibung wendet nichts an und wendet Development nicht erneut an. Ein späterer Production-Apply oder eine Aktivierung bleibt ein Product-Owner-Gate. Ein exaktes Duplikat schreibt nicht noch einmal. Ein Konflikt schreibt nicht um. `accepted_at` bleibt der erste Audit-Zeitpunkt. Stütze und Amtshandlung lesen die Quellenklasse aus der schon gespeicherten Zeile. Die neun vorhandenen Fakt-Trigger werden innerhalb der Funktion auf `immediate` gesetzt. Der alte Trigger bleibt `security invoker`. Es gibt kein zweites `security definer`. Die kanonische Repository-Datei ist `supabase/migrations/20261001180549_official_truth_trusted_store_writer_1.sql`. Das ist die Development-History des einmaligen Technical-Lead-Apply. Die ursprüngliche lokale CLI-Datei hieß `20261001171111_official_truth_trusted_store_writer_1.sql`. `git mv` hat nur den Dateinamen geändert. SHA-256 vorher und nachher: `8b9a47f42ac9d2fcef62775a8a824c2e79abc86f583ebeea5a5ece56f7a93df4`. Sie fügt keine Zeile ein und vergibt keine Tabellenrechte. `EXECUTE` hat unter den Data-API-Rollen nur `service_role`.

Der Schreiber ist nicht an Auswertung, Router, Copilot oder einen Laufzeitplan angeschlossen. Es gibt keinen Import, keinen echten Quellenkatalog und keinen OpenAI-, Web- oder Provider-Aufruf. Der Technical Lead hat diese SQL einmal auf Development angewendet. Diese Identitätskorrektur wendet sie nicht erneut an. Production bleibt unberührt und ein Product-Owner-Gate. Der aktuelle Schreiber ist Draft PR #683, Issue #682. Cursor setzt kein Ready und mergt nicht.

### Route & Transit Intelligence (Foundation D)

PR #34 ist gemergt und auf Production. `lib/route/` leitet `RouteFacts` nur aus validierten Flight-Itineraries ab. `airportContacts`, `connections`, `transitCountryCodes` und `destinationCountryCodes` entstehen nur innerhalb eines belegten Legs; getrennte Flight-Items oder Legs werden nicht über den Zielaufenthalt verbunden. Ein Hinflugziel wird nicht durch ein späteres Rück-Leg zum Transit. Ein späterer Leg-Origin, der nicht das bewiesene Reise-Origin ist, bleibt ein belegter Besuch. Fingerprint und Anzeige behalten jede Leg-Grenze. Persistenz nutzt vorhandenes `trip_items.metadata` als `{ routeItinerary }` (max. 8192 Zeichen). `reiseAusNutzlastAnlegen()` kanonisiert jede clientseitige Itinerary vor RPC und Recovery (ADR-0114). `flug_route_itinerary_metadata()` baut Punkte aus `public.airports` neu (ADR-0115) und verwirft Client-`surfaceFromAirportCode` (ADR-0151, Development). `itineraryAusFlugOption()` erfindet diese Evidence nicht aus untrusted Segmentnachbarschaft (ADR-0150). `flugRouteItineraryLesen()` und Guest-`reiseLesen()` akzeptieren das Feld nicht. Ein BEFORE-Trigger auf `trip_items` wendet dieselbe Kanonisierung auf jeden INSERT/UPDATE von `metadata` oder `kind` an (ADR-0116). `reise_anlegen()` schreibt die validierte Itinerary atomar in derselben Transaktion (ADR-0113); der TypeScript-Nachlauf ist fail-closed Recovery. Für `kind='flight'` übernimmt derselbe RPC keine kommerziellen Felder aus Browser-JSON (ADR-0156, Development). Direkte `authenticated`-Writes auf `trip_items` können dieselben Flug-Handelsfelder ebenfalls nicht setzen oder ändern (ADR-0157, Development). Die Flugsuche löst IATA-Länder in einem Batch gegen `public.airports` auf; die direkte Account-Flugübernahme bleibt referenzbasiert. Guest und Account teilen dasselbe `TripItem.routeItinerary`. Production-Suche und Timatic bleiben aus.

### Traveller Context (Foundation E)

PR #35 ist gemergt und auf Production. `trip_travellers` bleibt der stabile Parent. Kanonische Wahrheit für Credentials liegt in `trip_traveller_citizenships` und `trip_traveller_documents`. Account-Writes gehen über `party_schreiben()` in einer Transaktion. Account-Deletes gehen über `party_loeschen()` (P2-TA-04 C1 / ADR-0181; Production live als `20260828015304`; Draft-PR bis unabhängiger Re-Review/Merge). Die Datenbank begrenzt 20 Reisende je `(user_id, trip_id)` und die Child-Limits 8/12 auch bei UPDATE/Reparenting. Guest Local Storage trägt dieselbe `TripTraveller`-Form. Die Engine bewertet vorhandene Credential-Optionen getrennt; `requirementsProviderAus()` bleibt `null`. Ausstellerland ist kein Citizenship-Ersatz. Fachlich: [docs/TRAVELLER_CONTEXT.md](docs/TRAVELLER_CONTEXT.md).

### Travel Safety & Disruption (provider-neutrale Foundation)

PR #37 ist auf `main` gemergt. `lib/safety/` ist eine eigene Truth-Domäne. `safetyProviderAus()` gibt `null` zurück. Tests dürfen einen Port injizieren. External Fact, Freshness, räumliche/zeitliche Relevanz, Trip-Impact und Präsentationsklasse bleiben getrennt (ADR-0127, ADR-0128, ADR-0129, ADR-0130, ADR-0131, ADR-0132).

`POST /api/safety/evaluate` ist geschlossen: nur `application/json`, höchstens 24 KB UTF-8, Rate-Limit, `Cache-Control: private, no-store`. Browser- oder LLM-Felder setzen keine Evidence. Route Truth kommt nur aus `routeFactsAusGraph`. Ein Transit-Ereignis markiert nicht pauschal das Reiseziel. `seasonal_pattern` erzeugt keine Safety-Warnung. Evidence-Freshness ist vom Event-Zeitfenster getrennt. Zeitliche Relevanz gilt für konkrete Kontaktfenster, nicht für ein Min/Max über wiederholte Airports. Date-only-Kalendertage und Foundation-D-Ortszeiten bleiben zonenlos; gegen UTC-Instanten gilt eine weltweite Offset-Hülle statt erfundener UTC-Tagesgrenzen. Country-Scope behält Stage und alle Land-Routekontakte. Feinere Geo-Scopes ohne belegbare Membership bleiben `insufficient_context`, auch wenn eine Stage im selben Land liegt oder später zeitlich herausfällt. Teilweise malformed Providerantworten setzen `summary.complete=false` und dürfen nicht `checked_clean` oder generisches API-`ok` erzeugen. Ein erfolgreicher Provider mit 0 akuten Facts ist geprüft, nicht unavailable. Timeout, Unknown und Konflikt erzeugen keine Entwarnungs-Copy. Travellerabhängige Facts bewerten alle anwendbaren Slots fail-closed. Der Provider-Aufruf hat ein Timeout. Keine Safety-Tabelle. Die Übersicht zeigt den Block nur bei übergebenen Evaluations, nicht als permanente leere Karte. Keine automatische Reiseänderung.

Fachlich: [docs/TRAVEL_SAFETY_DISRUPTION.md](docs/TRAVEL_SAFETY_DISRUPTION.md).

### Travel Timing & Seasonal Intelligence (provider-neutrale Foundation)

Draft-PR #38 auf `feat/travel-timing-seasonal-intelligence`. `lib/seasonal/` ist eine eigene Truth-Domäne neben Safety. `seasonalProviderAus()` gibt `null` zurück. Tests dürfen einen Port injizieren. Kategorie, Evidence-Klasse, Outcome, Freshness, Reference Period, Travel Window, räumliche Relevanz, Impact und Präsentationsklasse bleiben getrennt (ADR-0133, ADR-0134, ADR-0135, ADR-0136, ADR-0137, ADR-0138, ADR-0139, ADR-0140).

`POST /api/seasonal/evaluate` ist geschlossen: nur `application/json`, höchstens 24 KB UTF-8, Rate-Limit, `Cache-Control: private, no-store`. Browser- oder LLM-Felder setzen keine Evidence. Route Truth kommt nur aus `routeFactsAusGraph`. Seasonal bleibt traveller-neutral. Der provider-neutrale Request trägt neben der groben Top-Level-Hülle kanonische Stage-Targets und getrennte Route-/Airport-Zeitkontakte aus derselben Foundation-D-Projektion; flache Country-/Airport-/Place-Mengen bleiben nur Hülle. Getrennte Airport-Besuche bleiben getrennte Kontakte. Recurring Windows sind inklusiv und jahressensitiv, inklusive Jahreswechsel und Leap-Day. Ohne explizites `freshUntil` gibt es kein `current`. `active_warning` / `acute` / `acute_event` erscheinen nicht als Seasonal-Hinweis und werden als `rejected_acute` materialisiert, niemals als `seasonal_pattern`, auch nicht kombiniert mit `temporarily_unavailable`. `seasonal_pattern` erzeugt weiterhin keine Safety-Warnung. Rückwärts laufende Trip- oder Stage-Datumsbereiche sind an der untrusted Seasonal-API ungültig; ein unerwartet umgekehrtes Intervall wird zeitlich `insufficient`, nicht `not_applies`. Eine widersprüchliche Top-Level-Hülle überstimmt konkrete Stage-/Route-Kontakte nicht. Items ohne eigene `stageId` erben eine belegte `day.stageId`. Date-only und Foundation-D-Ortszeiten bleiben zonenlos. Feinere Geo-Scopes ohne Membership bleiben `insufficient_context`. Teilweise malformed Antworten setzen `summary.complete=false`. Ein erfolgreicher Provider mit `[]` ist geprüftes Leergebnis, nicht unavailable, und keine optimale Reisezeit. Keine Seasonal-Tabelle. Die Übersicht zeigt den Block nur bei übergebenen Evaluations, nicht als permanente leere Karte. Keine automatische Reiseänderung.

Fachlich: [docs/TRAVEL_TIMING_SEASONAL.md](docs/TRAVEL_TIMING_SEASONAL.md).

### Ortsbasis (Phase 3.1)

`GET /api/search/places` liest ausschliesslich `public.places`. Der Bestand kommt aus dem GeoNames-Dump (CC BY 4.0) plus Flughafen-Zeilen aus `public.airports`. Development enthält nach dem ersten Import 124 811 Orte. Kein Live-Geocoding, keine Google-/Nominatim-Abfrage. Startseite und `/planen` teilen dieselbe Auswahlkomponente und dieselbe Serverprüfung. Rang und Combobox-UX stehen in `lib/places/suche.ts` bzw. `OrtSuche`; persistiert wird nur die kanonische Place-ID. Für Rolle `ziel` ist ein exaktes Länder-Alias/Keyword ordinale Namenswahrheit vor gleichnamigen Städten, auch wenn deren Import-Keywords denselben Token tragen, und wird gezielt nachgezogen, wenn die Namensmenge noch kein solches Land enthält; Abreise bleibt stadt-/IATA-geführt (ADR-0196). Der Modellweg löst eindeutige Orte gegen dieselbe Tabelle auf und rät nicht. Schema und Inhalt für Production nur über den kontrollierten Rollout in [docs/PRODUCTION_ROLLOUT.md](docs/PRODUCTION_ROLLOUT.md) (ADR-0069). Fachlich: [docs/ORTE.md](docs/ORTE.md), ADR-0067, ADR-0174, ADR-0196.

### Kostenkontrolle bei Modellaufrufen

Es existiert **kein** Codepfad, der ohne Nutzerinteraktion einen kostenpflichtigen Modellaufruf auslöst. Beseitigt wurden in Phase 1.1:

1. der Cron `/api/copilot/auto`, der täglich bis zu 24 DALL·E-3-Bilder erzeugte und dessen Secret-Prüfung fail-open war,
2. ein Generator-Aufruf im Server-Rendering von `app/search/page.tsx`, der bei jedem öffentlichen Aufruf mit `region`- oder `city`-Parameter eine DALL·E-3-Generierung auslöste – ohne Authentifizierung, Secret oder Rate Limit,
3. die gesamte Generierungskette (`copilot-upload-checker`, `copilot-upload-generator`, `copilot-image`) sowie der Block `maybeGenerateCopilotUpload`.

Mit Phase 1.1b wurde zusätzlich `lib/openai/*` entfernt und das Paket `openai` deinstalliert.

**Seit Phase 2.1 gibt es wieder einen Weg zu einem kostenpflichtigen Modell – abgeschaltet, und nur über eine Nutzerhandlung.** Er unterscheidet sich in jedem Punkt von den entfernten:

| Eigenschaft | Alt-Endpunkte (entfernt) | `vorschlagErzeugen()` |
| --- | --- | --- |
| Auslöser | Cron und Server-Rendering | ein Klick auf „Entwurf erstellen" |
| Standardzustand | eingeschaltet | aus; drei Variablen müssen zusammenkommen |
| Grenze je Aufrufer | keine | 4 je Stunde, 8 je Tag |
| Globale Grenze | keine | 38 Aufrufe und $3.00 je Tag |
| Durchsetzung | – | Datenbank, serialisiert, vor dem Aufruf gebucht |
| Ausgabegrenze | keine | `max_output_tokens: 6000` |
| Zeitgrenze | keine | Terra/Luna 90 s, Sol 120 s, eigener `AbortController` |
| Protokoll | keins | `public.model_usage`, eine Zeile je Aufruf |

Der Setup-Check verlangt `OPENAI_API_KEY` weiterhin **nicht** – eine fehlende Variable ist der Normalzustand einer Umgebung, in der die Funktion nicht laufen soll. Vollständige Beschreibung in [docs/MODELL.md](docs/MODELL.md), Entscheidung in [DECISIONS.md](DECISIONS.md) ADR-0052.

---

## 8. Design-Architektur

Die V2-Markenfarben sind zentralisiert:

- `styles/globals.css` definiert die Markenpalette in sieben Familien (`brand`, `citrus`, `surface`, `line`, `ink`, `night`, `danger`) als RGB-Kanäle.
- Die semantischen shadcn-Namen (`--primary`, `--muted`, `--border` usw.) definieren keine eigenen Farben, sondern **verweisen** auf diese Palette. Damit gibt es je Farbe genau eine Quelle.
- `tailwind.config.js` mappt beide Gruppen über `rgb(var(--token) / <alpha-value>)`, damit Opacity-Modifier wie `bg-brand-600/10` und `bg-primary/10` funktionieren.
- Die UI-Dateien verwenden ausschließlich Tokens, keine Hex-Literale und keine Farben aus der Tailwind-Standardpalette.

Zuordnung und Begründung der semantischen Tokens: [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md), Abschnitt 3.

---

## 9. Build, CI und Deployment

- `npm run typecheck` – `tsc --noEmit`
- `npm run lint` – ESLint
- `npm run build` – Setup-Check und danach `next build`
- `npm run check:setup:ci` – Setup-Check mit Fail-Closed-Verhalten für CI
- `npm run check:schema-bezug` – jedes `.from()` und `.rpc()` gegen `types/supabase.ts`
- `.github/workflows/ci.yml` führt bei jedem Push auf `main` und bei jedem Pull Request aus: `npm ci`, Setup-Check, Typecheck, Lint, Tests, Schutz der Admin-API, Bezug auf das Schema, die drei Hygiene-Prüfungen und den Production-Build
- ein zweiter Job gleicht die Auth-Konfiguration des Branches gegen `supabase/config.toml` ab (`npm run auth:pruefen`). Er ist fail-closed: Ohne die Secrets `SUPABASE_ACCESS_TOKEN` und `SUPABASE_PROJECT_REF` schlägt er fehl, statt sich stillschweigend zu überspringen. Nur ein Pull Request aus einem Fork überspringt sich, weil GitHub ihm keine Secrets gibt

Die datenbanknahen Prüfungen aus `scripts/db/` laufen nicht in der CI. Sie brauchen den Development-Zugang, und mehrere Läufe gegen denselben Branch würden dieselben Testkonten anlegen. Sie werden vor einer Zusammenführung von Hand ausgeführt; die Liste steht in [docs/DATENBANK.md](docs/DATENBANK.md), Abschnitt 9. Seit Phase 2.1 gehört `npm run db:kontingent` dazu.

`npm run modell:probe` löst einen echten, bezahlten Modellaufruf aus und läuft deshalb **nie** in der CI, sondern nur ausdrücklich von Hand ([docs/MODELL.md](docs/MODELL.md), Abschnitt 8).

Deployment über Vercel (Projekt `jetnity-app`). `main` ist der stabile Integrationsbranch; größere Umbauten laufen über Feature-Branch und Preview. Ein Push auf `main` löst automatisch einen Production-Deploy aus.

**Erreichbarkeit (jetnity.com aktualisiert und verifiziert am 27. September 2026):**

| Adresse | Zustand |
| --- | --- |
| `jetnity-app.vercel.app` | öffentlich erreichbar, aktueller Production-Alias. Nach PR #86: HTML `noindex, nofollow`; Canonical/OG auf `https://jetnity.com`. Niemals kanonische Produktdomain. |
| Deployment-URLs (`jetnity-<hash>-…vercel.app`) | durch Vercel Deployment Protection geschützt, liefern die Vercel-Login-Seite |
| `jetnity.com` | **Kanonische Produktdomain, Infomaniak-DNS mit Vercel verbunden. HTTPS 200, HTTP→HTTPS; Domain Gate A bestanden. Kein Public Indexing.** |
| `jetnity.ch` | Entry-/Redirect-Zieldomain, nicht zweite indexierte Plattform. Aktueller Anschluss in diesem Abschluss nicht neu geprüft oder verändert. |

`jetnity.com` ist mit dem Vercel-Projekt verbunden und kann für Production-Prüfungen verwendet werden. Domain Gate A und technische PrivacyBee-Publikation sind kein Public-Indexing-/Launch-Gate. `NEXT_PUBLIC_ALLOW_INDEXING` bleibt deny/default false. `/robots.txt` bleibt deny-all, solange Indexing nicht ausdrücklich aktiviert ist. `/terms` bleibt ohne Page (D0-P1-03).

**PrivacyBee integration 1 (PR #579 gemergt, Production live geprüft):** `/privacy` und `/impressum` binden die offiziellen Widgets von `app.privacybee.io` nur, wenn der Request-Host exakt `jetnity.com` ist und die geprüfte Aktivierung gilt. Ein Server-Kill-Switch `PRIVACYBEE_KILL_SWITCH=aus` entfernt die Scripts. Localhost und Preview bekommen keinen Vendor-Script. Der Inhalt bleibt bei PrivacyBee. Kein Cookie-Banner, keine Indexierung, keine behauptete Rechtskonformität. Siehe ADR-0213. Production-Beweis für beide Widgets und Rücknavigation auf Runtime-Baseline `39eeaa1de87fc396b080b293c6c97b4a5e397640` siehe `docs/PRIVACYBEE_INTEGRATION_1_STATUS_2026-09-27.md`.

`vercel.json` enthält seit Phase 1.1 **keine** Cron-Jobs mehr. Die vier vorherigen Jobs zeigten ausschließlich auf Alt-Endpunkte und sind entfernt.

---

## 10. Observability

Aktuell nur Konsolen-Logging, kein zentrales Error-Tracking und keine strukturierte Log-Konvention. Ein Anbieter würde laufende Kosten verursachen und ist deshalb nicht ohne Freigabe eingeführt. Für die Launch-Reife ist eine kostengünstige Lösung vorgesehen (Backlog in [ROADMAP.md](ROADMAP.md)).

---

## 11. Bekannte technische Schulden

| Thema | Ausmaß | Einordnung |
| --- | --- | --- |
| ~~Fehlende Baseline-Migration~~ | ~~37 Tabellen ohne Versionierung~~ | in Phase 1.4 hergestellt, Wiederaufbau gemessen |
| ~~Zwei Supabase-Typdateien~~ | ~~37 vs. 3 Tabellen~~ | in Phase 1.2b zusammengeführt, seit 1.4 erzeugt statt gepflegt |
| ~~RLS-Zustand unbekannt~~ | ~~nicht aus dem Repo ableitbar~~ | in Phase 1.4 erhoben, neu aufgebaut und mit inzwischen 135 Nachweisen belegt |
| ~~Alt-Tabellen in der Datenbank~~ | ~~29 von 37 ohne Verwendung im Code~~ | in Phase 1.4b entfernt, mit Archiv-Tag und Nachweis in `docs/LEGACY_ENTFERNUNG.md`; `creator_sessions` als letzte in Phase 1.5 |
| ~~Rolle liegt in `creator_profiles`~~ | ~~Tabelle der alten Produktidee~~ | in Phase 1.5 auf `public.profiles` umgestellt, samt Entfernung der neun Creator-Spalten (ADR-0044) |
| ~~Fünf Funktionen ohne Aufrufer~~ | ~~auf `creator_profiles` und `creator_sessions`~~ | in Phase 1.5 entfernt, dazu ein doppelter Auslöser auf dem Profil |
| Datenbanknahe Prüfungen laufen nicht in der CI | 5 Prüfungen von Hand | braucht einen kurzlebigen Branch je Lauf, sonst kollidieren die Testkonten |
| ~~Tests ohne Reisedaten~~ | ~~41 Tests, davon keiner zur Persistenz~~ | in Phase 1.5: 129 Tests in `lib/trips/` ohne Datenbank, dazu 47 Nachweise gegen den Branch |
| Reise bearbeiten ist noch schmal | Anlegen, Planpunkt hinzufügen und entfernen, Reise löschen | Umbenennen, Umsortieren und Verschieben von Tagen entstehen mit dem Trip Builder in Phase 2 |
| Modellweg ohne echten Aufruf belegt | Fixture-Tests, 0 Aufrufe gegen OpenAI | Routing Terra/Sol, Sol 120 s, eine Korrektur (ADR-0056). Frühe Luna-Vorgabe durch die Fünf-Fälle-Messung ersetzt. |
| `model_usage` ohne Aufbewahrungsfrist | höchstens 38 Zeilen am Tag, keine Reiseinhalte | eine Frist gehört zu der Entscheidung, die Funktion einzuschalten. Backlog in [ROADMAP.md](ROADMAP.md), Begründung ADR-0052 |
| Ein Vorschlag überlebt kein Reload | Zustand einer React-Komponente | bewusst: der Vorschlag ist kein Systemzustand, und ein Verlust kostet einen Aufruf, nicht eine Reise (ADR-0050) |
| ~~`PublicNavbar` kennt die Sitzung nicht~~ | ~~zeigt immer „Anmelden", kein Abmelden im öffentlichen Bereich~~ | im Nachtrag der Phase 1.5 behoben: Die Leiste liest die Sitzung clientseitig, das öffentliche Layout bleibt statisch (ADR-0047) |
| Zahl der Kindzeilen je Reise ungebremst | Etappen, Tage und Planpunkte nur über `reise_anlegen()` begrenzt | ein direkter `INSERT` kann die eigene Reise beliebig weit füllen. Ein Auslöser je Zeile wäre quadratisch; der Weg ist ein Auslöser je Anweisung. Backlog in [ROADMAP.md](ROADMAP.md), Begründung ADR-0045 |
| Einsicht in eine fremde Reise für den Support | bewusst nicht vorhanden | braucht eine eigene Entscheidung samt Protokollierung, nicht eine Policy (ADR-0041) |
| `any`-Verwendung | ca. 309 Vorkommen in `app/`, `lib/`, `components/`, `types/` | überwiegend in Alt-Code; nur V2-relevante Stellen werden bereinigt |
| ~~Middleware schützt nur einen Pfad~~ | ~~1 von vielen geschützten Bereichen~~ | in Phase 1.3 auf `/admin`, `/api/admin` und `/account` erweitert |
| ~~`admin_domains` im Schema~~ | ~~unbenutzt, widerspricht ADR-0027~~ | in Phase 1.4 entfernt, zusammen mit `app_admins` und `is_admin` |
| ~~Alt-Endpunkte ohne Kostenkontrolle~~ | ~~mehrere OpenAI-Endpunkte~~ | in Phase 1.1 durch Abschaltung gelöst |
| ~~Alt-Oberflächen ohne funktionierende Endpunkte~~ | ~~Media Studio, Creator Hub, Admin Copilot, Feed, Blog~~ | in Phase 1.1b entfernt (209 Dateien) |

Bewusste Entscheidung: `any`-Vorkommen und Sicherheitslücken in Alt-Code werden **nicht** aufwendig refactored, wenn der betroffene Code kurzfristig entfernt wird ([DECISIONS.md](DECISIONS.md), ADR-0006).


## 12Go Timetable 1 — begrenzte native Erweiterung (1. November 2026)

Nachtrag Ortsidentität: Bangkok-Stadt (`1609350`) und die belegte ADM1-Region Bangkok (`1609348`) führen im Timetable-Adapter zur allgemeinen Provider-Region Bangkok. Keine Mutation/Kanonisierung des Reisegraphen; Kanten innerhalb derselben Provider-Region werden abgewiesen. Namen allein bleiben unzureichend. Quelle und Prüfgrenze in der Evidence.

Draft PR #1101 ergänzt die bestehende Mobilitätsfläche durch native Streckenkarten. `POST /api/mobility/twelve-go-timetable` liest den offiziellen öffentlichen Timetable-Dienst serverseitig. Feste GeoNames-ID/Land/Name-Zuordnung, parse5-basierte Textauslese, identitätsgebundene Affiliate-URLs, 256-KB-Antwortgrenze, acht Sekunden Zeitlimit und begrenzter Prozesscache verhindern ungeprüfte HTML-/Script-Einbindung und beliebige Zielabfragen. Keine Trip-Persistenz, neue Datenbank oder Anbieter-Schlüssel. Der Endpunkt enthält nur öffentliche allgemeine Routendaten; kein Zugriff auf Konten oder Reisen. Die bestehende Fehler-/Leer-Unterscheidung verwendet `Ladung`/`lade`; kein Datenbank-Leseadapter, da kein Datenbankzugriff erfolgt.

Die Fläche wird nur im sichtbaren Verbindungsbereich gemountet. Kontextwechsel verwirft laufende Antworten. Bekannte Orte sind zunächst Bangkok, Koh Chang/Trat und Phuket; alle übrigen Kombinationen erhalten den vorhandenen externen Suchweg. Keine datumsbezogene Verfügbarkeit und keine Übernahme von Teilnehmern. Standardmäßig AUS in jeder Umgebung: `TWELVE_GO_TIMETABLE_ENABLED=true` aktiviert den Server, `NEXT_PUBLIC_TWELVE_GO_TIMETABLE_ENABLED=true` die Oberfläche. Feature-AUS setzt beide auf false und baut neu; kein Instant-Rollback. Production wird nach eigener Abnahme gezielt aktiviert; die dafür bestehende Freigabe erweitert nur diesen Dienst. Prozessquoten sind keine verteilten Produktionsquoten. Siehe ADR-0225 und [Evidence](docs/TWELVE_GO_TIMETABLE_1_EVIDENCE_2026-11-01.md).


## Official Truth — AA CH→DE Visa Mapping Candidate 1 (06.11.2026)

Nach der angenommenen #1145-Baseline ergänzt #1146 / Draft #1147 zwei ruhende `server-only`-Module unter `lib/readiness/official-truth-ch-de-aa-visa-mapping-candidate-1/`: ein eingefrorenes geprüftes Manifest und einen konkreten ApplicationContract/Extraktor. Keine Registrierung; `current=false`, echte Contract-Auswahl und Pilot-Gate bleiben geschlossen.

Der private Guard prüft genau die CH-Pass-/DE-Visum-Zelle, eine primäre Stütze, vollständige Identitätsbindung, V2-Protokoll und den unveränderten vollständigen V2-Fingerabdruck, danach den bestehenden S1-Decoder für die unqualifizierte Zeile `Schweiz | Nein`. Nur diese Kombination kann bedingt `not_required / visa_exempt` liefern. Das feste Anwendungsfenster 07.–13.11.2026 begrenzt einen späteren Pilot; gesetzliche Gültigkeitsgrenzen bleiben `null`. Der Contract-Digest bindet Manifest, Fenster und versionierte Bedeutung.

Der Volltext-Pin erkennt auch globale Qualifikationen, geänderte fremde Fußnoten und neu verborgene Tabellenvorfahren; S1 wird dafür keine zusätzliche Rechtsinterpretation zugeschrieben. Hash und Callback ersetzen weder Herkunft/Transportvollständigkeit noch die bestehende Evidence→Review→Rule→Requirements-Kette. Nur synthetische Tests ersetzen das feste Datenmodul; keine öffentliche Injektionsschnittstelle. Reale Quellenzulassung, gehostete Autorität, Readback und Production-Aktivierung bleiben eigene gehaltene Gates. [Handoff](docs/OFFICIAL_TRUTH_AA_CH_DE_VISA_MAPPING_CANDIDATE_1_HANDOFF_2026-11-06.md).


## Official Truth — Pilot Target Guard 1 (07.11.2026)

#1148 / Draft #1149 ergänzt einen parameterlosen `server-only`-Zielguard im bestehenden CH→DE-Piloten. Er verlangt den exakten Development-HTTPS-Host sowohl in `getServerSupabaseUrl()` der gemeinsamen SSR-Factory als auch im aktuellen Laufzeitobjekt `process.env`, dazu Vercel Preview einschließlich `VERCEL_TARGET_ENV=preview` und der festen Jetnity-Projekt-ID. Der dynamische Environment-Zugriff verhindert eine alleinige Prüfung des beim Next-Build eingefrorenen Public-Werts. Der Guard erzeugt keinen Client und prüft keine Schlüssel.

Request, beide direkten Datenbankhelfer und Evaluator prüfen vor ihren Pilot-Aufrufen und nach erwarteten Antworten erneut. Beim abschließenden parallelen Recheck wird jeder Aufruf einzeln gegated; vor einer bestätigten Auswertung gilt die Prüfung erneut. Bereits gestartete Arbeit wird dadurch nicht rückgängig gemacht; nach einem möglicherweise abgeschlossenen Speichern bleibt die bestehende unbestätigte Antwort maßgeblich. Verfügbarkeit, Enablement und Contract-/Quellenregistrierung bleiben geschlossen. Gemeinsame Client-Factory, gewöhnliche Account-Seiten und ihre Auth-Aufrufe bleiben unverändert. Tatsächliche Browser-/Key-/Deployment-Bindung und gehostete DB-Autorität benötigen weiterhin eigene Nachweise. [Auftrag](docs/OFFICIAL_TRUTH_PILOT_TARGET_GUARD_1_TASK_2026-11-07.md) · [Autorenübergabe und Prüfgrenzen](docs/OFFICIAL_TRUTH_PILOT_TARGET_GUARD_1_HANDOFF_2026-11-07.md).

## Official Truth — Persisted Canonical Read 1 (07.11.2026)

#1150 / Draft #1151 ergänzt einen ruhenden lokalen Leser für die vorhandene fiktive CH-Pass-/GB-Konformitätszelle. Er wählt ausschließlich `primary` oder `composed`; Definition, Scope, Visa-Typ und Definition-Pin entstehen aus festem Code. Das bestehende vollständige Current-Set-Lookup wählt genau eine aktive Version. Die bisherige Metadatenantwort von Lookup und Custody bleibt erhalten.

Die neue Operation hält einen eigenen READ-COMMITTED-Lifecycle-Guard während der separaten REPEATABLE-READ-/READ-ONLY-Archivlesung, vollständiger Provenienzprüfung und kanonischer Projektion. Aus den tatsächlich entschlüsselten gespeicherten Bytes entstehen erneut Evidence, historischer Review, der unversiegelte Fakt aus dem unveränderten festen Extraktor, Rule und Requirements. Der zusammengesetzte Fall prüft Phase A und die tatsächlichen Zitate; er erfindet keinen aktuellen HTTP-Abruf oder Composition-Seal. Vollständige historische Implementierungskapseln werden geprüft, aber nicht vom Leser ausgeführt.

Nach dem asynchronen Requirements-Schritt folgen erneute vollständige Auswahl und tatsächliche Original-/Lifecycle-Lesung. Originale Quellenzeit und bestehende Ein-Stunden-Frische bleiben maßgeblich. Ein eigener monotoner 60-Sekunden-Zeitrahmen gilt zusätzlich zum Timer. Nach letzter Prüfung endet die reine Guard-Lesetransaktion synchron über die bestehende Verbindungsterminierung; der schreibende Producer benötigt weiterhin bestätigten COMMIT und nachweislich geschlossene Verbindung vor dem frischen Leser. Die Antwort ist tief eingefroren und nennt den geprüften Zeitpunkt, Quellen, vollständigen historischen Review-Key und synthetische Visa-Zelle; `positiveRealVisaCells=0`, Production-Lesen bleibt `NOT_AUTHORIZED`.

TL-Amendment R2 ergänzt genau einen ausschließlich lokal installierten Kandidaten-Wrapper samt Rücknahme unter `scripts/db/official-truth-persisted-canonical-read-1/`, außerhalb aller kanonischen Migrations-/Apply-Pfade. Er delegiert den bestehenden Original-Leser und ergänzt tatsächliche Original-/Frische-/Lifecycle-Deadlines plus Server-Beobachtungszeit. Nach jedem begrenzten Abruf wird die verbleibende Frist konservativ an den monotonen Abfragestart gebunden; der früheste bestätigte Zeitpunkt wird nie verlängert und auch nach dem letzten Await/Freeze geprüft. Fehlender Wrapper oder fehlende Metadaten ermöglichen keinen positiven Fallback. Der bisherige Definer bleibt derselbe, PUBLIC wird ausgeschlossen, ausschließlich die bestehende Original-Reader-Rolle erhält EXECUTE auf die neue Funktion.

Bestehende SQL-/Rollen-/Rechteverträge bleiben unverändert; keine App-Kante, kein Netzabruf, keine neue Datenhaltung oder Hosted-Installation. Die neue native Shared-Suite ist zur unabhängigen CI-Prüfung geliefert; lokal fehlen PostgreSQL und vollständige Framework-Abhängigkeiten. [Auftrag](docs/OFFICIAL_TRUTH_PERSISTED_CANONICAL_READ_1_TASK_2026-11-07.md) · [TL-Präzisierung R1](docs/OFFICIAL_TRUTH_PERSISTED_CANONICAL_READ_1_TL_AMENDMENT_R1_2026-11-07.md) · [strikte Deadline-Korrektur R2](docs/OFFICIAL_TRUTH_PERSISTED_CANONICAL_READ_1_TL_AMENDMENT_R2_2026-11-07.md) · [Autorenübergabe](docs/OFFICIAL_TRUTH_PERSISTED_CANONICAL_READ_1_HANDOFF_2026-11-07.md).

## Official Truth — Atomic Version Refresh 1 (07.11.2026)

#1152 / Draft #1153 ergänzt unter `scripts/db/official-truth-atomic-version-refresh-1/` eine ruhende lokale Versionsfortschreibung des vorhandenen fiktiven CH-Pass-/GB-Corpus. Grundlage sind zwei tatsächliche, zeitlich getrennte vollständige Ausführungen bei unverändertem qualifiziertem Quelleninhalt und unverändertem Fakt. Neue Beobachtung, Evidence-Version, Review und Receipt bleiben eigenständige Identitäten. Die Operation behauptet keine Rechtsänderung.

Ein enges neues EXECUTE-Recht delegiert die vorhandene integrierte Publikation, anschließend unter Lifecycle-Head-Sperre den externen Compare-and-Swap-Zeugen, vollständige Vorgängerauswahl, Originalbindung und exakte Supersession. Die Provenienz-Publikationssperren bleiben vor der Head-Sperre. Das kurzzeitige Vorhandensein zweier akzeptierter Versionen während Bind und Supersede bleibt innerhalb derselben unbestätigten Transaktion. Nur ihre eigenen einzeln geprüften Events dürfen den internen Zeugen fortschreiben. Ein aus der Datenbank gelesener aktueller Cursor darf keinen fremden Konflikt oder veralteten externen Zeugen heilen.

Eine kleine unveränderliche Transitionstabelle verbindet Old, New, den getrennten Review sowie Vorher-/Nachher-Eventzeugen; sie enthält keine zusätzliche Regel und erteilt keine Autorität. Der neue lokale SQL-Kandidat samt Rücknahme liegt außerhalb kanonischer Migrations-/Apply-Pfade. Die neue Rolle erhält keine eigenständige Producer-, Reviewer- oder Lifecycle-Mitgliedschaft; der Reviewer bleibt getrennt. Unabhängige Prüfung muss den wirksamen Direct-SQL-Scope und die tatsächlichen Fristen bis zur Commit-Grenze belegen.

Der Coordinator besitzt Verbindungen und vollständige Kopien aller Eingabebytes. Ein positiver Abschluss verlangt bestätigten COMMIT, tatsächliches Ende des Producers und den unveränderten #1151-Leser auf neuen Backends. Ein verlorener COMMIT-Beleg bleibt `commit_outcome_unknown`; ein bestätigter Commit ohne bestätigten Readback bleibt `committed_readback_unavailable`. Beides liefert keine positive Requirements-Antwort und startet keinen automatischen Wiederholungsversuch. Reale Visa-Zellen bleiben null, Production-Lesen bleibt `NOT_AUTHORIZED`. Der vorhandene alte Leser, alle ursprünglichen Migrationsdateien und die App-Provider-Gates bleiben unverändert. [Auftrag](docs/OFFICIAL_TRUTH_ATOMIC_VERSION_REFRESH_1_TASK_2026-11-07.md) · [Phasenvertrag R1](docs/OFFICIAL_TRUTH_ATOMIC_VERSION_REFRESH_1_TL_AMENDMENT_R1_2026-11-07.md).

[TL-Korrektur R2](docs/OFFICIAL_TRUTH_ATOMIC_VERSION_REFRESH_1_TL_AMENDMENT_R2_2026-11-07.md) verlangt zusätzlich den unveränderten vollständigen kanonischen Old-Leser vor dem Schreiben. Der direkte SQL-Pfad bindet beide tatsächlichen Validity-Origin-Artefakte einschließlich qualifizierter Locator-Basis an den festen Corpus und erlaubt genau das bestehende Composed-Policy-Register. Neue Versionshashes dürfen die physische kanonische Reihenfolge ändern: Der Vergleich bildet eine eindeutige vollständige Zuordnung über dieselben semantischen Quellen-/Content-/Representation-/Profile-Slots, während jedes Receipt, seine Originale und sein Review ihre eigene unveränderte Ordnung behalten.

Nur der ausdrücklich in R2 freigegebene Transport-Seam ergänzt `commitBefore`: Der bestehende unabhängige PostgreSQL-Guard behält Ziel-PID, Backend-Beginn, Transaktionsbeginn und vorbereitete Recovery-Verbindung. Eine echte Serverzeit-Beobachtung übersetzt die kürzere monotone Frist konservativ in einen absoluten DB-Cutoff, bevor weitere Arming-Awaits oder Serverwartezeit entstehen. Die letzte synchrone Prüfung vor dem festen COMMIT-Frame verhindert Dispatch nach Ablauf oder Schließen. Der gewöhnliche `query`-Pfad und sämtliche bestehenden Limits bleiben erhalten. Der früheste vom Wrapper übertragene Bound gilt auch über ACK, Producer-Ende, frischen Readback und den letzten äußeren Return. Die Operation verspricht keine universelle physische Commit-Frist für beliebige direkte SQL-Aufrufer; ein nach Dispatch unklarer Ausgang bleibt unklar. Ein verzögert bestätigter Commit kann nur unbestätigt gelesen, niemals rückwirkend als zurückgerollt dargestellt werden.

[TL-Korrektur R3](docs/OFFICIAL_TRUTH_ATOMIC_VERSION_REFRESH_1_TL_AMENDMENT_R3_2026-11-07.md) behebt die im tatsächlichen ersten Native-Lauf festgestellte Kollision im Fresh-Produzenten: Beobachtungsabhängige Artefakte dürfen bei neuen Bytes keine alten unveränderlichen Speicheridentitäten wiederverwenden. Ausschließlich die vier Manifest-Arten `original_observation`, `validity_origin`, `accepted_origin`, `eligible_version_snapshot` und die drei Custody-Arten `AcceptedEvidenceCustodyV1`, `SelectedSupportManifestV1`, `AutonomousReviewConstructionV1` erhalten deshalb unmittelbar bei ihrer ursprünglichen Erzeugung im Fresh-Modus eine deterministische ID. Ihr vollständiger kanonischer, mit festem Domain-Tag versehener Preimage umfasst logische Basis-ID, Byte-Familie, Typ und tatsächlichen producer-eigenen Inhalt; Custody verwendet den vollständig streng geparsten historischen Wert. Der vollständige 64-stellige Digest bleibt in der neuen ID erhalten, Artifact-Version bleibt 1. Historischer Modus und sämtliche statischen Definitions-/Katalog-/Code-/Qualification-/Admission-/Selection-Pins behalten ihren bisherigen Identitätsvertrag. Der unveränderte Publisher verweigert weiter abweichende Bytes unter derselben ID/Version; eine nachträgliche Umschreibung positiver Graphen findet nicht statt. Die native Regression prüft vollständige Old/New-Key-Kompatibilität und zwei rollback-only Coexistenz-Publikationen vor den nachgelagerten Fehlerfällen.

[TL-Korrektur R5](docs/OFFICIAL_TRUTH_ATOMIC_VERSION_REFRESH_1_TL_AMENDMENT_R5_2026-11-07.md) reagiert auf den tatsächlichen Statement-Abbruch trotz R4: Das feste JIT-Vergleichspaar belegte keinen materiellen Vorteil. Alle neun vollständigen äußeren Provenienzprüfungen, Locks, Original-/Review-/Validity-/Currentness-Stellen und Fristen bleiben erhalten. Ausschließlich vier private Funktionen in `semantic-v2.sql` teilen innerhalb ihres jeweiligen Aufrufs reine Arbeit: Der unveränderte vollständige `artifact_v2`-Codec leitet pro tatsächlich besuchtem Artefakt einmal sämtliche typisierten Kanten ab; derselbe lokale Befund speist den gemeinsamen unveränderten Graphalgorithmus und den vollständigen Stored-Link-Vergleich mit Counts und `EXCEPT ALL` in beiden Richtungen. Ein ausschließlich aus den tatsächlichen Rohbytes erzeugter lokaler Inhaltsindex vermeidet wiederholte semantische Dekodierung. Vollpin-/Expected-Type-Prüfungen gelten auch bei erneut erreichten Knoten; rohe doppelte Identitäten werden vor jeder Indexbildung verweigert. Sechs neue INVOKER-Helfer gehören nur den bestehenden privaten NOLOGIN-Ausführungsrollen. Es gibt keinen Session-, Tabellen-, Prozess- oder aufrufübergreifenden Cache und keine neue öffentliche Prüfausnahme. Ein nativer, bytegeprüfter Owner-only-Referenzstand der fünf alten Algorithmen dient ausschließlich dem Alt-/Neu-Vergleich. Dessen vollständige Ausführung und ausreichende Laufzeit unter 25 Sekunden bleiben bis zur neuen Exact-Head-CI offen; keine Migration einer bestehenden gehosteten Installation.


## Stay22 Hotelsuche — lokale Vorschau (11.11.2026)

Im bestehenden Unterkunftsreiter erzeugt `lib/providers/stay22/suche.ts` aus öffentlichen Ortsdaten, Aufenthaltsdaten und Belegung eine begrenzte Stay22-Maps-URL. Die Suche beginnt ausdrücklich per Submit. `Hotelsuche` übernimmt Etappen-/Datums-Kontext und bestätigt freie Ortsauswahlen über die vorhandene Ortsauflösung; der Reisegraph bleibt unverändert. `Stay22Ergebnisse` zeigt das offizielle, fremde iframe. Anbieterbilder, Preise und Karten bleiben im Anbieterrahmen; es entsteht weder ein Jetnity-Hotelkatalog noch eine API-Anbindung. Eingabe-, Kategorie- und relevante Reiseänderungen entfernen alte Ergebnisse.

Der Rahmen erlaubt ausschließlich den festen Stay22-Origin/-Pfad und die Jetnity-AID. Sandbox und Permissions Policy begrenzen Fähigkeiten; keine privaten Reise-IDs, Budgets oder Notizen werden übermittelt. Bestehende CMP-Ablehnungen/Widerrufe entfernen den Rahmen, ein zuvor beobachteter dann fehlender CMP bleibt blockierend. Das iframe-Ladeereignis bestätigt nur den Rahmen, keine verfügbaren Angebote. Keine Migration, neue Bibliothek oder zusätzliche bezahlte Infrastruktur. Lokale Vorschau; kein Production-Rollout. [Nachweise und offene Grenzen](docs/STAY22_HOTELSUCHE_2026-11-11.md).

### Stay22 mit Etappen und Reiseorten — 11.11.2026

`hotel-suchkontext.ts` liest bekannte nahe Etappenkoordinaten (bis 50 km) und deduplizierte strukturierte Transport-Ortsreferenzen der ausgewählten Etappe. Freie Aktivitätstitel und Notizen werden nicht geokodiert. `hotelort` ist eine begrenzte, am aktuellen Reisegraphen revalidierte Navigationsreferenz, nur zusammen mit einer Unterkunftsetappe; die Referenz verlässt Jetnity nicht. Bekannte Koordinaten oder die bestehende kanonische Ortsauflösung liefern den Suchmittelpunkt. Explizite Adress-/Sehenswürdigkeitsanfragen gehen als Suchtext an Stay22 und werden nicht als bestätigte Reiseorte gespeichert.

Suchentwürfe bleiben je Etappe innerhalb der geöffneten Unterkunftsansicht erhalten; relevante Graphänderungen verwerfen sie. Unbestätigte Ortsauswahlen bleiben transient, verspätete Antworten nach Wechsel werden verworfen. Die Karte erhält höchstens acht validierte POIs ohne interne IDs, Notizen oder Buchungsdaten; manuelle Stopps erhalten generische Anbieterlabels. Sterne, Mindestbewertung und Preisperiode verwenden dokumentierte Parameter. Die Budgetumrechnung bleibt beim Anbieter. Karten-/Listenwechsel laden den Rahmen ausdrücklich neu, Vergrössern/Verkleinern hält dasselbe iframe im zugänglichen Dialog. [Umsetzung und Nachweise](docs/STAY22_REISEKONTEXT_2026-11-11.md).


### Travelpayouts-Flugvergleich — 11.11.2026

Der vorhandene Flugreiter erhält bei konfiguriertem `NEXT_PUBLIC_TRAVELPAYOUTS_FRAME_ORIGIN` eine native, reisebezogene Suchmaske. Validierte Flughäfen, Daten, Kabine und Belegung werden nach ausdrücklicher Suche an das offizielle Widget auf einem unabhängigen Ursprung übergeben. Der Anbieterrahmen besitzt keinen Zugriff auf den Jetnity-Kontoursprung. Ergebnisse, Filter und Buchungslinks verbleiben beim Anbieter; Reise- und Buchungszustand werden nicht verändert. Ohne Konfiguration bleibt der vorhandene Booking-Handoff erhalten. Keine Datenbankmigration oder neue Bibliothek. [Umsetzung und Nachweise](docs/TRAVELPAYOUTS_FLUGSUCHE_2026-11-11.md).


## Official Truth V3 — geprüfter Speicherstand und öffentliche Lesefrist (13.11.2026)

HRS prüft die vollständige Historie und ihre kanonischen Prüfsummen beim Abschluss jedes zugelassenen Schreibens. Der bestehende private Binding-Trigger stellt danach ein geschütztes `state_certificate` aus: Es bindet sämtliche aktuellen Tupel der zwölf Result-Tabellen einschließlich der ursprünglichen Binding-Felder über einen deterministischen nativen Fingerprint. Nur das Zertifikat selbst ist ausgeschlossen. Derselbe Trigger verbietet Änderungen der alten Binding-Felder, prüft die vollständige Historie unverändert und vergleicht den angebotenen Wert selbst; ein direkt geschriebenes Vertrauensflag genügt nicht.

Nach der bestehenden Advisory-Sperre hält jeder Dispatcher-Aufruf feste SHARE-Sperren auf allen zwölf Tabellen bis Transaktionsende. Vor jeder Operation muss das gespeicherte Zertifikat zum tatsächlichen Inhalt passen. Lese- und Bestätigungsaufrufe erzeugen kein Zertifikat; sie prüfen die Unverändertheit vor der Antwort. Katalog, Rechte, Methodenfreigabe, Quellenfrische, LegalDay, Suppression und die ursprünglichen Fristen bleiben eigenständige aktuelle Prüfungen. Fehlende oder veränderte Belege liefern keinen positiven Ersatz. Die Erstzertifizierung erfolgt im selben bestätigten Installations-COMMIT; die Funktion bleibt privat und schafft keine Readback-API. Gegen Runtime-Aufrufer gilt die geschlossene private Schreibgrenze. Ein DDL-berechtigter Administrator kann jedoch Trigger gezielt umgehen und Historie samt Zertifikat gemeinsam manipulieren; dieser DB-interne Nachweis beglaubigt das nicht unabhängig. Das ist eine andere Vertrauensannahme als die bisherige vollständige Read-Prüfung.

Öffentliche Abfragen behalten 750 ms für `official_projection` und jede gewöhnliche Umgebung. Ausschließlich `synthetic_test` zusammen mit exakt `GITHUB_ACTIONS=true` erhält im gemeinsamen serverseitigen Budgetselektor feste 2.000 ms; beide bestehenden Timer verwenden dieselbe Auswahl. Ein vollständig grüner Gesamtlauf des finalen UI-Integrationscommits, der den Backend-Commit enthält, genügt als CI-Gate. Vor einer Dev-Installation muss zusätzlich die offene Administrator-Vertrauensannahme geklärt sein. Danach bleiben echte Quellanbindung, gemeinsame Owner-/AAL2-Freigabe und Production getrennte Schritte. [Auswahl des Product Owners](https://github.com/Jetnity/jetnity/pull/1196#issuecomment-6851586927).

## Öffentliche Reiseideen: Katalogergänzung in Dev — 21.11.2026

Der Dev-Kandidat trennt den unverändert strengen CMS-Veröffentlichungsdecoder von der öffentlichen Auswahl. `publicInspiration` ergänzt unter acht eindeutigen veröffentlichten `placeId`s die fehlenden Ziele des bestehenden statischen Katalogs; veröffentlichte Inhalte einschließlich Planungsidee bleiben maßgeblich. Fehler liefern ausschließlich die bekannte statische Auswahl und einen sichtbaren Verfügbarkeitshinweis. Entwürfe werden weder gelesen noch veröffentlicht.

Eine eng gebundene Zulassung öffnet nur den öffentlichen Leser auf `fix/inspiration-catalog-under-eight-dev-20261121` im vorhandenen Dev-Projekt. Admin-Schreibwege, Login/AAL2/2FA und die bestehende Production-RPC-Auswahl bleiben unverändert. Keine Datenbankmigration oder zusätzliche Infrastruktur. Der Owner hat nur Dev freigegeben; die Preview-Abnahme ist noch offen. [Umfang und Nachweise](docs/JETNITY_REISEIDEEN_KATALOG_DEV_2026-11-21.md).

### Öffentlicher CMS-Leser: eigener Release — 21.11.2026

Nach dem getrennten Katalog-Release #1267 sind die vier Inhalte freigegeben und veröffentlicht. Der bisherige öffentliche v1-Leser erreicht beim wiederholten vollständigen Admin-Katalogguard das anonyme SQL-Zeitlimit. Der separate Leser `cms_inspiration_published_v2` projiziert ausschließlich die jeweils veröffentlichte Revision nicht archivierter Einträge. Seine feste JSON-Struktur enthält keine Entwürfe, Historien oder Akteure; der strenge Anwendungsdecoder bleibt erhalten. V1, Admin-Schreibwege, Login/2FA und der überwachte Guard werden nicht geändert.

Das eigene SQL-Paket enthält Installation, Rechteprüfung und begrenzte Rücknahme; es enthält keine KI-Korrektur aus dem früheren gemischten Dev-Paket. Der bestehende Production-Schalter wird erst nach Dev-Prüfung und grüner CI aktiviert. Der neue Branch `fix/cms-public-reader-release-20261121` erhält dieselbe an das Dev-Projekt gebundene öffentliche Lesezulassung auch für die öffentliche API. Die Ergänzung unter acht Ideen und der statische Fehler-Fallback bleiben bestehen. [Plan, Grenzen und tatsächlicher Release-Stand](docs/JETNITY_CMS_PUBLIC_READER_RELEASE_2026-11-21.md).

### BG1-Katalogabfrage: begrenzter Nachfolger — 21.11.2026

Der getrennte SQL-Kandidat entfernt die abschliessende Sortierung breiter JSONB-Katalogwerte. Identische Abhängigkeitszeilen werden zunächst anhand sämtlicher sieben skalaren Katalogspalten dedupliziert; `jsonb_object_agg_unique` verweigert widersprüchliche Schlüssel. Alle bisherigen Objekt-, Rechte- und Abhängigkeitsprüfungen bleiben erhalten. Der vollständige, unveränderliche Nachfolger bindet den bisherigen Katalog und die gesamte bisherige BG1-v3-Baseline; alte Zeilen werden nicht geändert. Installation und Rücknahme prüfen den vollständigen Katalog und erlauben nur die zwei exakt gebundenen Funktionsdefinitionen sowie Objekte der neuen privaten Baseline.

Audit, beide vollständigen Katalogprüfungen pro Lauf, Fünfminutentakt, Fristen, Incident-Sperren, Cron-Aufträge und Login/2FA bleiben unverändert. Die Dev-Abfrage spart gemessene temporäre Sortier-I/O; die Gesamtkosten des vollständigen Prüfers werden separat nativ bewertet. Der Kandidat ist durch diesen Dokumentationsstand noch nicht in Production installiert. [Auftrag, Grenzen und aktueller Nachweis](docs/JETNITY_BG1_QUERY_COST_2026-11-21.md).
