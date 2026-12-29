# Jetnity – Active Work Status

## 29.12.2026 — FLUG-INLINE-P2, Draft

TL-Auftrag «Jetnity Arbeitsplan Update 15» plus FLUG-P2-QA-STABILITÄT-1. Branch `fix/flug-inline-p2-20261229`. Ausgangsbasis `b57665063`. `main` `ee7178548b9050a7a081b6b765362a6af8ee3309` (AIRALO-P1 #1420) per regulärem Merge enthalten. P1, CHF 0. Kein Ready, kein Merge, kein Deploy.

Nach ausdrücklicher Suche folgen die Flugangebote der gemeldeten Inhaltshöhe. Ein Seiten-Scroll, kein inneres Scrollfenster. Isolierter Widget-Host, Höhenvertrag, vier Kabinen, kompakter Partnerhinweis bei der Suchüberschrift. STOP-Bedingung innerer Anbieterscroll ist nicht eingetreten.

QA-Stabilität: CI-Lauf 52411203171 liess `#angebot-stand` nach «Angebot öffnen» 30 s hidden. Die Originalprüfung band Bereitschaft nicht an den aktuellen Suchlauf. Der Test wartet jetzt auf Ladefläche, aktuelle src/Kabine, Frame-Load, Höhe und Overlay-Ende. Assertions unverändert, Timeout 30000 ms, kein Skip, kein Retry.

Lokal nach dem Main-Sync PASS: Kabinenfall 5/5, unter Last 5/5 plus volle P1, Chromium P1+P2 9/9, Chromium+WebKit 18/18, Bedienung 8/8, AIRALO 26/26, typecheck, lint 0 Fehler, `check:*`, Production-Build. Exact-Head-CI steht im PR. [Bericht](WORKSPACE_FLUG_INLINE_P2_2026-12-29.md).

Nächster Schritt: STOP zur unabhängigen TL-Exact-Head-Abnahme.

## 25.12.2026 — Gesamt-Überarbeitung auf ruhige Hell/Dunkel-Oberfläche, Draft

PO-Direktauftrag vom 25.12.2026. Branch `cursor/jetnity-airbnb-overhaul-20261225-7fdb`, `main` `5d2f89c8` enthalten. ADR-0281. Startseite, öffentliche Seiten, Planen, Reisen, Konto, Übersicht, Reiseplan, Organisieren, Vorbereitung, Einreise und Reise ändern folgen zwei neutrale Darstellungen. Die vier Live-Mängel der Übersicht sind behoben: keine leeren Spalten, ein kurzer Pflichthinweis, offene Punkte nur unter «Als Nächstes», Länder einmal. Kunden-UI ohne «KI», Schweizer `ss`. Keine Änderung an CI-Workflow, Datenbank, RLS, Auth, 2FA oder Admin. CHF 0. Kein Ready, kein Merge, kein Deploy.

Head `83e9fdd03` hatte CI #5340 mit 12/12 Pflichtjobs, 13/13 Check-Runs, Vercel SUCCESS und BG1 Offline 7/7. Der TL-Entscheid R3 war CHANGES REQUIRED. Die Startseite nennt Jetnity wieder als intelligente Reiseplattform. Hero und JSON-LD tragen denselben Satz. Die H1 bleibt «Deine ganze Reise. Intelligent an einem Ort.» FAQ und Nutzen nennen Einreise, Pass, Zwischenstopp, Quelle und offene Angaben, ohne Behördenzusage. `/einreise` und `/datenquellen` bleiben verlinkt. Die angemeldete Kontoansicht ist weiter nicht nachgewiesen. Nächster Schritt: Pflicht-CI auf dem neuen Head, dann STOP zur unabhängigen TL-Nachabnahme. [Parität](JETNITY_AIRBNB_REGRESSIONSPARITAET_2026-12-25.md).

## 24.12.2026 — BG1 V11, finaler evidenzgebundener Vertrag

Draft, Branch `cursor/bg1-v11-final-contract-b15b`, `main` `03df816ee` per Merge enthalten (#1377 gemergt). Auftrag und unabhängige Abnahme: «Jetnity Hauptplan 112». Grundlage: [TL-Evidenzentscheid](https://github.com/Jetnity/jetnity/issues/1319#issuecomment-8036410897).

Eingetragen sind elf Werte aus K3-A (1/1 verbraucht, Status bleibt `VALUES_PARTIAL`) und drei Prüfangaben. Assembler, SQL-Bausteine und Prüfungen sind unverändert; die vier SQL-Dateien unterscheiden sich nur im Vertragstext und dessen Digest. Das Paket bleibt `CANDIDATE / UNAPPLIED`. `installable: true` heisst nur «kein Wert mehr offen» und ist keine Freigabe.

Offen: vollständiger Katalogvergleich, weitere Abweichungen, Live-Katalogmitgliedschaft, Vorgängerfunktionen, V7 und unbekannte Nachfolger, Incident-Hold, sicherer Ausführungsrahmen. Incident 109 HOLD, Official Truth RESEARCH_ONLY, Unsplash Production aus. Keine Production-Abfrage, keine Installation, kein Resume, CHF 0. Der massgebende CI-Stand steht im PR.

Nächster Schritt: STOP zur Exact-Head-Abnahme durch den TL. [Handoff](OFFICIAL_TRUTH_BG1_PROVIDER_CHANGE_INC109_2026-12-24.md#operativ-offen).

## 24.12.2026 — Professioneller Admin-Bereich, Slice 1

Eigener Draft, Branch `feat/admin-professional-slice-1-20261224`, `main` `dec261575` enthalten. TL-Auftrag Update 13, A01 bis A05 umgesetzt (ADR-0280). Keine Änderung an Datenbank, RLS, Rollen, Auth oder ENV, CHF 0. Kein Ready, kein Merge, kein Deploy.

Lokal PASS: Admin- und Auth-Tests, `typecheck`, `lint` (0 Fehler), `check:*`, `build`, Browserprüfung 148/148 in Chromium und Playwright-WebKit mit synthetischen Konten. Native PostgreSQL-Nachweise laufen nur in der CI. Der massgebende CI-Stand steht im PR.

Nächster Schritt: STOP zur unabhängigen TL-Exact-Head-Abnahme. [Bericht und Restpunkte](JETNITY_ADMIN_PROFESSIONAL_SLICE_1_2026-12-24.md).

## 24.12.2026 — BG1 V11, Provider-Änderungsvertrag für Incident 109

Draft [#1377](https://github.com/Jetnity/jetnity/pull/1377), Branch `cursor/bg1-provider-integritaet-05bd`, `main` `7a74b4da4` enthalten. Unabhängige Abnahme: «Jetnity Hauptplan 112». Kein Ready, kein Merge, keine Production-Abfrage, keine Installation, kein Resume, CHF 0. Incident 109 und G2–G5 bleiben HOLD, Dev-Installation bleibt NO-GO, Official Truth bleibt RESEARCH_ONLY.

Vorbereitet: Objektklassifizierung, versionierter Änderungsvertrag und ein `CANDIDATE / UNAPPLIED`-Paket auf V8 (ADR-0279). Grundarchitektur vom TL akzeptiert; Restauftrag F1 bis F4 umgesetzt (V11-Name, Release-Preflight, Evidenzprüfung, Read-only-Preflight). Elf Vertragswerte fehlen bis zu einem Production-Readback, drei bis zur fachlichen Prüfung; bis dahin bricht der Installer ab. Unsplash V9 und Österreich V10 bleiben unverändert und müssen später auf den Nachfolger umgestellt werden.

Lokal PASS: Pakettests, `typecheck`, `lint` (0 Fehler), `check:*`, `build`. Der native Nachweis läuft nur in der Pflicht-CI, lokal gibt es kein PostgreSQL. Der massgebende CI-Stand steht im PR.

Nächster Schritt: STOP zur TL-Nachabnahme. Danach braucht der reine Lese-Preflight auf Production eine eigene Freigabe. [Handoff](OFFICIAL_TRUTH_BG1_PROVIDER_CHANGE_INC109_2026-12-24.md).

## 24.12.2026 — Audit A3 B04-R1 Global-Error Production-Restnachweis

Gleicher Draft [#1375](https://github.com/Jetnity/jetnity/pull/1375), Branch `cursor/audit-a3-manual-planung-p1-591d`. TL Evidence-only auf Sync-Head `d2ccedc46201971c15e422e57d32f15275c737a6` (Tree `52605873d`, CI #5281 PASS; B01/B01-R1/B02/B03/B04 und isolierter Flugpreisvertrag bereits PASS). Einziger Rest: B04-R1 in echter lokaler Next.js-Production (`next build` + `next start`), nicht nur esbuild.

Reproduktion: synthetischer Root-Layout-Throw nur hinter Probe-Cookie/`JETNITY_A3_GLOBAL_ERROR_PROBE` (Layout nach Messung wiederhergestellt, kein Probe im Commit). Kriterien 1–4 PASS auf dem alten Head. Kriterium 5 FAIL: React-`reset()` allein stellt nach Root-Layout-SSR-Fehler die App nicht wieder her (Nutzer bleibt auf der Fehlerseite). Minimalfix in `app/global-error.tsx`: Retry ruft `reset()` und danach `window.location.reload()`. Vorhandener esbuild-Test unverändert. Kein Ready, kein Merge, kein Deploy, CHF 0. Production HOLD.

Lokal nach Fix gemessen (`:4311`): (1) H1 «Das hat gerade nicht funktioniert.», HTTP 500; (2) kein `#portal-root`/CMP/Toaster der Root-Chrome; (3) keine interne Meldung/`<pre>`/Stack; (4) `Fehler-ID: #a3-global-error-probe`; (5) nach Cookie-Clear + Retry Homepage mit `#portal-root`, Navigation «Meine Reisen» → `/reisen` ohne Global-Error. Artefakte unter `/opt/cursor/artifacts/audit-a3-b04-r1-global-error-prod/`. Nächster Schritt: Pflicht-CI auf dem Fix-Head, dann STOP zur TL-Freigabe.

## 24.12.2026 — Audit A3 manuelle Planung P1, Main-Sync nach #1374

Gleicher Draft [#1375](https://github.com/Jetnity/jetnity/pull/1375), Branch `cursor/audit-a3-manual-planung-p1-591d`. Nach CI #5278 (12/12 + Vercel) auf Exact-Head `b0c4d27b25f38f04bed32d255a2187e298f649c6` ist `main` auf `eff3ff6f52b0a70e126cbacb7f7a88ef85d5837e` (#1374 «Meine Reisen», ADR-0278) vorgerückt. Regulärer Merge von `origin/main`, kein Rebase, kein Force-Push. Einziger Konflikt: `docs/ACTIVE_WORK_STATUS.md`. Beide Stände bleiben erhalten: dieser A3-Slice und die #1374-Einträge aus `main`. B01-R1, B02, B03 und B04-R1 unverändert. Kein Ready, kein Merge, kein Deploy, CHF 0. Production HOLD.

Lokal nach dem Sync PASS: betroffene A3-Unit-/Vertrags-/Browsertests und `lib/trips/reisekarte.test.ts`, `check:dead`, `check:exports`, `typecheck`, `lint` (0 errors), `build`. Nächster Schritt: Pflicht-CI auf dem Sync-Head, danach STOP zur unabhängigen TL-Nachabnahme in Update 13.

## 24.12.2026 — Audit A3 manuelle Planung P1, TL-Restauflagen B01-R1 und B04-R1

Gleicher Draft [#1375](https://github.com/Jetnity/jetnity/pull/1375), Branch `cursor/audit-a3-manual-planung-p1-591d`. TL-Entscheid auf Exact-Head `3dc940a904dc0b8b4e8a2c093289289e56d1dabe` (CI #5275 12/12): B02 und B03 PASS, CHANGES REQUIRED nur B01-R1 und B04-R1. `main` bleibt `553dc260a837935aa5b75db6c5f05f3a27277e27` und ist Ancestor. Kein Rebase, kein Force-Push, kein Ready, kein Merge, kein Deploy, CHF 0. Production HOLD.

B01-R1: `gastreiseAendern` prüft die kanonische Währungs-Allowlist; Account-Schreibpayload/`aenderungAlsNutzlast` und kanonischer Readback belegen Währung und Budget; Einzelpreise unverändert; vor der Übernahme zeigt die Vorschau eine Einschränkung, wenn verlustfreie Rücknahme (leerer Abreiseort, Währung ausserhalb der Auswahl) nicht möglich ist; KI-Operationsvertrag unverändert.

B04-R1: Isolierter Flugpreisvertrag (`data-flug-nutzerpreis`) im PREPARED-Harness sichtbar, Produktpfad ohne Aktivierung; `app/global-error.tsx` in der Fehlergrenzen-Vertragsprüfung und isolierter Production-Build ohne interne Meldungen/Stacks; bestehende Browsernachweise erhalten.

Lokal PASS vor Push: fokussierte Unit-/Vertrags-/Browsertests, `check:dead`, `check:exports`, `typecheck`, `lint` (0 errors), `build`. Nächster Schritt: Pflicht-CI auf dem neuen Exact-Head, dann STOP zur unabhängigen TL-Nachabnahme.

## 24.12.2026 — UI/UX-Slice 2 «Meine Reisen», TL-Restauftrag B01–B03

Gleicher Draft [#1374](https://github.com/Jetnity/jetnity/pull/1374), Branch `cursor/meine-reisen-motiv-543b`. TL-Entscheid CHANGES REQUIRED auf Exact-Head `b50e584c07bd7c37a5f583746a760a20140a67b5`. Regulärer Merge von `main` `553dc260a837935aa5b75db6c5f05f3a27277e27` (#1372), Konflikte nur in `DECISIONS.md`, `ROADMAP.md` und diesem Dokument; alle #1372-Einträge bleiben. ADR-0277 gehört jetzt «Organisieren», dieser Entscheid heisst ADR-0278. Kein Rebase, kein Force-Push, kein Ready, kein Merge, kein Deploy, CHF 0. Unsplash Production aus. `lib/travel-images/` unverändert.

Auf `b50e584c0` reproduziert und minimal behoben:

- B01: Auf der Startseite reichte der Verlauf im Hero zwischen 1024 und etwa 1300 px nicht bis hinter den Text. Auf dem neuen, helleren Motiv fiel der Titel bis auf 1,9 : 1, über Weiss bis auf 1,6 : 1. Die Verlaufsstufen haben jetzt eine Untergrenze in rem (`styles/startseite.css`). Kein Text geändert.
- B01: Im Reiseeinstieg schnitt der runde Knopfrand bei 200 % Schrift in mehrzeiligen Text. Fester Radius.
- B02: Lange Titel und viele Orte waren auf der Karte abgeschnitten. Beides steht jetzt ganz da.
- B02: In WebKit wurde das Bildfeld breiter als die Karte (bei 390 px bis 204 px). Text war abgeschnitten und das ⓘ nicht erreichbar.
- B03: Im Einstieg folgte das ⓘ der kleinen statt der gezeigten grossen Fotodatei. Es stand deshalb auf dem neutralen Motiv oder fehlte auf einem sichtbaren Foto.

Lokal auf dem zusammengeführten Stand, Chromium und Playwright-WebKit: 0 FAIL.

- B01: App-weite Abnahme je 979 von 979. Kontrast auf Hero, Startseitenkarten, Entdecken, Reisekopf, «Organisieren»-Etappen und Miniaturen 5712 von 5712, auf Reisekarten, Einstieg und Kontostart 1904 von 1904, bei 14 Breiten von 320 bis 1920 px, Hell und Dunkel, über Weiss, Fotoersatz und allen vier Motiven. Kleinster Wert normaler Text 4,55, grosser Text 4,62.
- B02: 3168 von 3168, dazu `scripts/reisekarte-ecken/abnahme.mjs` 1431 von 1431.
- B03: 448 von 448.
- Production-Build, TypeScript, Lint (0 Fehler), sechs `check:*`-Skripte; Bild-, Karten-, Startseiten-, Merklisten- und Workspace-Tests 271 von 271.

Ein erster B01-Lauf unter Last meldete in WebKit 6 FAIL an den Einstiegsknöpfen bei 200 % Schrift. Ursache war die Messung vor dem fertigen Seitenaufbau (höchstens 0,4 s); mit Warten auf ein ruhiges Layout ist derselbe Block 784 von 784 grün. Kein Produktcode geändert.

NOT_RUN: natives Safari, echte Unsplash-Fotos (Ersatzbilder), echtes iPhone, `test:core` lokal (kein PostgreSQL; massgebend ist die Pflicht-CI).

Restpunkte ausserhalb: altes Linkvorschaubild (`ROADMAP.md`). Der Vorsatz `scripts/unsplash-ortsbilder/vorsatz.mjs` und `scripts/premium-redesign-a/fixtures.ts` (Fall `graz`) laufen auf dem aktuellen Code nicht mehr; geprüft wurde mit angepassten Kopien ausserhalb des Repositorys.

Nächster Schritt: Pflicht-CI auf dem Merge-Head, danach STOP zur unabhängigen TL-Nachabnahme. Keine nachträglichen CI-Dokumentationscommits.

## 23.12.2026 — UI/UX-Slice 2: «Meine Reisen» und neutrales Motiv

Neuer Draft auf Branch `cursor/meine-reisen-motiv-543b`. Basis `main` `3d156aaf0` (nach #1369 und #1370), danach reguläre Merges von `main` `0de557bbf` (#1371) und `4bf25ac8d` (#1373). Konflikte nur in `DECISIONS.md`, `ROADMAP.md` und dieser Datei; die Entscheidung heisst wegen #1371 und #1372 ADR-0278. Unabhängige Abnahme: «Jetnity Arbeitsplan Update 13». Kein Ready, kein Merge, keine DB-, Auth-, RLS- oder ENV-Änderung, CHF 0.

PO-Präzisierung während der Umsetzung: Die Unsplash-Anbindung wird nicht dupliziert, umgangen oder gebrochen; aufgewertet werden das neutrale Motiv und die Karten. Ein dafür gebautes Fotobündel ist verworfen und nicht im Branch. `lib/travel-images/` samt Tests ist byteidentisch mit `main`.

Umgesetzt: Landschaftsmotiv in vier Spielarten für Hell und Dunkel; Bildkarten, Einstieg, Leerzustand und Filter auf `/reisen` (ADR-0278). Startseitentexte, Suchboxen und Angebotskarten von «Organisieren» sind unverändert. Einzige Änderung im Ordner `components/trips/organisieren/`: `Reisefoto` nimmt optional die grosse Fotofassung.

Lokal geprüft: Production-Build, Typecheck, Lint und Hygiene-Checks grün; `lib/travel-images/*.test.ts` unverändert grün; Kartenabnahme in Chromium 131 von 131. `test:core`: 11522 von 11580 bestanden, 28 fehlgeschlagen, 20 abgebrochen, 10 übersprungen. Ursache der roten Tests: lokal fehlt PostgreSQL. Zwei weitere sind unabhängig davon und schlagen auf der unveränderten Basis `4b6de7fd8` ebenso fehl: `workspace-browser.test.ts` («Verbindungsdetail …») und zeitweise `ingress/file.test.ts` («N1 refuses in_place …»).

Offen: Sichtabnahme durch den Product Owner, natives Safari, echte Unsplash-Fotos (geprüft nur mit Ersatzbildern).

Befund ausserhalb des Slices: Die schmale Seitenleiste klappt beim Überfahren auf und verschiebt dabei ihre Einträge nach unten. Ein sofortiger Klick auf «Dunkel» trifft deshalb «Hell». Die Leiste ist hier nicht geändert.

Nächster Schritt: Pflicht-CI auf dem Draft-Head, danach unabhängige Exact-Head-Abnahme.

## 24.12.2026 — Organisieren (UI/UX-Slice 1), TL-Restkorrektur B01-R1

Gleicher Draft #1372, Branch `cursor/organisieren-suchleisten-6c50`. TL-Entscheid auf Exact-Head `e3ce49c213baf661177fdaecc55e0e8bd8a99c71`: B02, B03, B04, ADR-0277 und das Design sind TL-PASS, CHANGES REQUIRED nur für B01-R1. `main` steht unverändert auf `4bf25ac8dfac7a3072effe26b8fcf4235bca5718` und ist enthalten. Kein Rebase, kein Force-Push, kein Ready, kein Merge, kein Deploy, CHF 0. Production HOLD, Unsplash Production aus, Official Truth RESEARCH_ONLY.

B01-R1: `saveManualOffer` antwortet für einen neuen und einen schon vorhandenen Eintrag gleich und liefert keinen Erstellungsnachweis. Das Aktivitätsherz merkt deshalb nur noch; `istNeuDurchHerz()` und der ganze Löschweg am Herz sind entfernt. Der bestätigte Stand bleibt sichtbar, entfernt wird unter `/account/merkliste`. Server-Aktionen, Datenbank, Mietwagen- und Verbindungsherz sind unverändert. Folge: Auch ein versehentlicher Klick lässt sich nicht am Aktivitätsherz zurücknehmen. Diese Regel ersetzt den B01-Text im folgenden Abschnitt. [ADR-0277](../DECISIONS.md), `DESIGN_SYSTEM.md` 6.15.

Lokal PASS: `lib/saved-offers/*.test.ts` und `lib/trips/organisieren/bedienung.browser.test.ts` 61 von 61 (Chromium und Playwright-WebKit), TypeScript, Lint (0 Fehler), sechs `check:*`-Skripte, Production-Build. Neu ist ein Test mit zwei Fenstern im selben Konto: Das zweite legt zwischen Vorablesung und Speichern des ersten denselben Inhalt an; beide klicken danach weiter, der Eintrag bleibt, 0 Löschaufrufe. Gegen die Implementierung von `e3ce49c21` schlägt er fehl (Eintrag gelöscht).

NOT_RUN: `test:core` lokal (massgebend ist die Pflicht-CI), die 370er-Screenshot-Matrix als Nachweis (keine Layoutänderung), WebKit in der CI, native Safari, echtes iPhone, echtes Konto, echte Anbieterantworten.

Nächster Schritt: Pflicht-CI auf dem Korrektur-Head, danach STOP zur finalen TL-Abnahme. Keine nachträglichen CI-Dokumentationscommits.

## 23.12.2026 — Organisieren (UI/UX-Slice 1), TL-Korrektur B01–B04

Gleicher Draft #1372, Branch `cursor/organisieren-suchleisten-6c50`. TL-Entscheid CHANGES REQUIRED auf Exact-Head `6cfc12c88a86b108fb64d0ec0621e61311872d2a`. Regulärer Merge von `main` `0de557bbf120684ff42fad704267219bdb4743d8` (#1371), Konflikte nur in `DECISIONS.md` und diesem Dokument. Danach `main` `4bf25ac8dfac7a3072effe26b8fcf4235bca5718` (#1373, nur Dokumentation), Konflikte nur in `ROADMAP.md` und diesem Dokument; die lokalen Codeprüfungen gelten unverändert weiter. ADR-0276 gehört seit #1371 Official Truth Österreich V4; der Organisieren-Entscheid heisst jetzt ADR-0277. Kein Rebase, kein Force-Push, kein Ready, kein Merge, keine Aktivierung, CHF 0.

B01: Das Herz einer Aktivität löscht nur einen Eintrag, den es in derselben Ansicht nachweislich selbst angelegt hat. Jeder andere Eintrag mit gleicher Adresse bleibt, auch undatierte, solche in anderer Kategorie und mehrere gleichartige. Folge: Nach einem Neuladen zeigt das Herz «gemerkt», entfernt wird unter `/account/merkliste`. B02: Karten mit derselben Adresse teilen Stand und Sperre; überholte Lesungen werden wiederholt; ohne Bestätigung gibt es keinen Erfolg. Mietwagen- und Verbindungsherz sind geprüft und unverändert. B03: Minus auf einem offenen Zähler setzt eine ausdrückliche 0. Die erste Angabe zu Erwachsenen in der Hotelsuche setzte bisher still 0 Kinder und 1 Zimmer; das ist entfernt. B04: `lib/trips/organisieren/bedienung.browser.test.ts` und `lib/saved-offers/herzen.browser.test.ts` prüfen die verlangte Matrix. Dabei gefunden und behoben: Zählertasten brachen bei 200 % Schrift um, Reiterwörter brachen in der Mitte, das Herz überdeckte auf Viator-Karten ohne Bild den Hinweistext. [ADR-0277](../DECISIONS.md), `DESIGN_SYSTEM.md` 6.15.

Lokal PASS: TypeScript, Lint, `check:dead`, `check:exports`, `check:deps`, `check:api-schutz`, `check:schema-bezug`, `check:operating-mode`, Production-Build, Browser-Audit `scripts/organisieren-eigene-reise-browser-audit.mjs` (30 Ansichten, 0 Fehler), Bedien-, Herz- und `workspace-premium-c`-Browsertests in Chromium und Playwright-WebKit.

Lokal FAIL: Kernsuite `test:core` 11621 Tests, 11564 PASS, 27 FAIL, 20 abgebrochen, 10 SKIP. 26 FAIL und alle Abbrüche sind native PostgreSQL-Beweise, die auf dieser VM nicht laufen; massgebend ist die Pflicht-CI. Der letzte FAIL ist `lib/trips/ux-u1c-route-design-alignment-1/workspace-browser.test.ts` unter Last (Seitenleiste verdeckt «Alle Etappen»). Einzeln PASS; bei fünf parallelen Läufen fällt er auf unverändertem `main` und auf diesem Branch gleich oft aus, je 10 von 15. Nicht geändert, weil ausserhalb dieses Auftrags. `scripts/next-16-4-1-security-patch-p1/audit.test.mjs` läuft nicht in der CI-Suite und ist auf unverändertem `main` ebenfalls FAIL.

NOT_RUN: WebKit in der CI (dort nur Chrome), native Safari, echtes iPhone, angemeldetes Konto gegen die echte Merkliste, echte Anbieterantworten.

Nächster Schritt: Pflicht-CI auf dem Korrektur-Head, danach unabhängige Exact-Head-TL-Nachabnahme. Keine nachträglichen CI-Dokumentationscommits.

## 23.12.2026 — Organisieren: sofort sichtbare Suche und Herz auf der Karte (UI/UX-Slice 1)

Neuer Draft auf Branch `cursor/organisieren-suchleisten-6c50`. Ausgangsbasis `main` `4b6de7fd8b5a9d775c8749b67135083e262ab9be`, danach regulärer Merge von `main` `3d156aaf0` (#1370, keine Code-Überschneidung). Unabhängige Abnahme: «Jetnity Arbeitsplan Update 13». Kein Ready, kein Merge, keine Provider-Aktivierung, keine DB-, Auth-, RLS- oder ENV-Änderung, CHF 0.

Umgesetzt: Alle fünf Kategorien zeigen die Suche sofort als horizontale `Suchleiste`, ohne Schalter. Personen, Zimmer, Klasse und Fahrerangaben liegen je Suche in einem `Suchpopover` mit `+/-`. «Das hast du schon» folgt nach der Suche, ein Sprunglink steht darüber. Der Kasten «Angebot selbst merken» ist in Organisieren entfernt; gemerkt wird mit dem Herz auf der Karte: Aktivitäten und Mietwagen im Konto, Verbindungen wie bisher auf diesem Gerät. Bestehende Einträge bleiben, das Formular für eigene Links steht unter `/account/merkliste`. [ADR-0277](../DECISIONS.md), Regeln in `DESIGN_SYSTEM.md` 6.15.

Grenze: Einzelne Angebote in eingebetteten Anbieteransichten (Travelpayouts, Stay22, Viator, GetYourGuide) liegen in fremden Rahmen und können kein Jetnity-Herz tragen. Die Seite sagt das und verweist auf die Merkliste.

Lokal geprüft: TypeScript, Lint (0 Fehler), `check:dead`, `check:exports`, `check:deps`, `check:api-schutz`, `check:schema-bezug`, `check:operating-mode` PASS. Browsertests für Suchleiste, Popover, Herz, Hell/Dunkel, 320 bis 1280 px und 200 % Schrift PASS. Browser-Audit `scripts/organisieren-eigene-reise-browser-audit.mjs` 30 Ansichten, 0 Fehler. Production-Build PASS. Kernsuite `test:core` vor dem Main-Merge: 11517 Tests, 11450 PASS, 26 FAIL. Davon 24 native PostgreSQL-Beweise, weil die PostgreSQL-Programme lokal fehlen; massgebend ist die Pflicht-CI. Die zwei übrigen (Bündelung der Aktivitätstests zog Servercode des neuen Herzens mit) sind korrigiert und PASS. `scripts/next-16-4-1-security-patch-p1/audit.test.mjs` ist ausserhalb der CI-Suite und schon auf unverändertem `main` rot. NOT_RUN: echtes iPhone, angemeldetes Konto gegen die echte Merkliste, echte Anbieterantworten.

Nächster Schritt: Pflicht-CI auf dem Exact-Head, danach unabhängige TL-Abnahme und PO-Sichtabnahme.

## 23.12.2026 — TW9 Workspace-Gesamtprüfung, Main-Sync nach #1371

Gleicher Draft [#1373](https://github.com/Jetnity/jetnity/pull/1373). Nach Merge von #1371 ist `origin/main` `0de557bbf120684ff42fad704267219bdb4743d8`. Regulärer Merge in diesen Draft, kein Rebase, kein Force-Push. Einziger Konflikt: `docs/ACTIVE_WORK_STATUS.md`. TW9-Evidence und Official-Truth-V4-Stände bleiben erhalten. Keine TW9-Produktcode-, Pin- oder Aktivierungsänderung in diesem Sync. #1371-Code und -SQL kommen unverändert über `main`. Kein Ready, kein Merge, keine Speicherinstallation, keine Aktivierung. Official Truth bleibt RESEARCH_ONLY; SQL `CANDIDATE / UNAPPLIED`.

Vorheriger TW9-Tip `4e722b0831dff725c11b5fa1ec735b7a49e7b19c` / CI #5258 12/12 gilt nur für den Pre-Sync-Head. Merge-Commit `ade763ec17458ebfff054baaf7dd7b8cb8e378ec` (Parents `4e722b083` · `0de557bbf`). Continuity-Nachtrag zur Evidence-Datei folgt im Tip. Der Sync-Tip braucht eine eigene Pflicht-CI.

Lokal nach Sync: geschützte Pins bytegleich zu `origin/main`; Official-Truth V4-Paket- und Rev.-3-Owner-Tests 17/17 PASS; BG1 Offline 7/7 PASS; `create-entry` 57/57 PASS. Native SQL weiterhin lokal NOT_RUN.

Nächster Schritt: Pflicht-CI auf dem Sync-Tip, danach unabhängige Exact-Head-TL-Abnahme. [Evidence](WORKSPACE_TW9_GESAMTPRUEFUNG_2026-12-23.md).

## 23.12.2026 — TW9 Workspace-Gesamtprüfung, Evidence-Draft

Neuer Draft [#1373](https://github.com/Jetnity/jetnity/pull/1373) auf Branch `feat/workspace-tw9-gesamtpruefung-20261223`. Content-Head `806fbc8e6516560c90304996f284c32b35954232`, Tree `3d1df1c777d526d60d18080a7b801cdc25151651`; Identity-Commit `69fd52e5ec90861cc8dd578b3633bed156e76e2d` trägt PR-Nummer nach. Pflicht-CI gilt für den Branch-Tip. Basis `main` `3d156aaf07d013b3caec6369059bf1e23e7cb5a1`, Tree `b7990cc5cc7431b8e9013c295496c2888f745928`, Main-CI #5252 Run `51433117590` 12/12 SUCCESS. Offene Drafts #1371 Official Truth AT V4 und #1353 Unsplash bleiben getrennt. Parallelflächen «Organisieren»-Suchboxen und «Meine Reisen» (`/reisen`) unverändert. Kein Ready, kein Merge, kein Deploy, keine Speicherinstallation, keine Aktivierung.

Art: Evidence- und Continuity-Slice. Kein Produktcodediff. Kein neu reproduzierter zulässiger Runtime-Defekt. Die zwölf Funktionsgruppen sind IMPLEMENTED auf dem Produktpfad. Die sechs Speicherverträge plus `#1348` bleiben PREPARED_DISABLED. TW8 bleibt BLOCKED. TW9-Gesamtfreigabe und finales Intelligence-Audit bleiben offen.

Lokal: Unit-Batches 893 PASS, Browser Chromium Workspace 55 PASS, WebKit-Aufenthalt 25 PASS, Audit Chromium+WebKit 13 PASS, Prepared-disabled Harness 69 PASS, Viewport/Niveau 13 PASS, BG1 Offline 7/7 PASS. Native SQL-Vertragsnachweise lokal NOT_RUN (kein PostgreSQL 16/17). Native Safari, physisches Gerät, gehostete Preview-Sicht und Konto-DB-Readback: NOT_RUN. Zwei bestehende Core-SKIPs unverändert.

Geschützte Pins bytegleich zu `origin/main`: `types/trips.ts`, `lib/route/domain.ts`, `.github/workflows/ci.yml`, `package.json`, `scripts/official-truth-v3-test-selection.mjs`, `components/trips/MobilitaetBereich.tsx`.

Nächster Schritt: Pflicht-CI auf dem Exact-Head, danach unabhängige Exact-Head-TL-Abnahme. Danach separat das abschliessende Workspace-Intelligence-Audit. [Evidence](WORKSPACE_TW9_GESAMTPRUEFUNG_2026-12-23.md).

## 23.12.2026 — Official Truth Österreich V4, TL-Restkorrektur ATV4-F1 und ATV4-F2

Gleicher Draft #1371. TL-Entscheid CHANGES REQUIRED auf Exact-Head `aceee46a7ea49fc204a2282cf5ca2048cc5f4cbc`. Kein Ready, kein Merge, keine Aktivierung. SQL bleibt `CANDIDATE / UNAPPLIED`, Official Truth bleibt RESEARCH_ONLY.

ATV4-F1: Das Quellenalter ist überall auf unter 3600 Sekunden ab Abrufauftrag begrenzt, statt 70 Minuten ab Sammlung. ATV4-F2: Der volle Scope ist in SQL gebunden. Die Web-Runtime kann Reisezweck und Dauer nicht prüfen. Das ist eine zwingende Aktivierungsvoraussetzung, der Pfad bleibt geschlossen.

Nächster Schritt: Pflicht-CI auf dem Korrektur-Head, danach unabhängige Exact-Head-TL-Nachabnahme. Keine nachträglichen CI-Dokumentationscommits. [Handoff](OFFICIAL_TRUTH_AT_CH_V4_HANDOFF_2026-12-23.md).

## 23.12.2026 — Official Truth Österreich V4, Owner-Auswahl Rev. 3 und Quellen-Nachfolger V10

Draft #1371 auf Branch `cursor/official-truth-at-ch-v4-526b`. Basis `main` `4e453465a2de4fe8b6f0cdf5a18e776a8ed663b2`, danach regulärer Merge von `main` `3d156aaf07d013b3caec6369059bf1e23e7cb5a1` (#1369, #1370), Konflikte nur in `DECISIONS.md` und dieser Datei. Unabhängige Abnahme: «Jetnity Hauptplan 112». Kein Ready, kein Merge, kein Deploy, keine Production-Abfrage, keine DB-, Auth-, RLS- oder ENV-Änderung. Official Truth bleibt RESEARCH_ONLY.

Vorbereitet: geschlossene Owner-Auswahl für Rev. 3 ohne eingetragenen Production-Head, SQL-Paket `scripts/db/official-truth-at-source-v4/` als `CANDIDATE / UNAPPLIED`, V7-Analyse (Abwesenheit erwartungsgemäss), Offline-Tests und ein nativer PostgreSQL-17-Test für die bestehende CI.

Lokal fehlt PostgreSQL. Native SQL-Beweise laufen nur in der CI.

Nächster Schritt: Pflicht-CI auf dem Draft-Head, danach unabhängige Exact-Head-TL-Abnahme. Keine nachträglichen CI-Dokumentationscommits. [Handoff](OFFICIAL_TRUTH_AT_CH_V4_HANDOFF_2026-12-23.md).

## 23.12.2026 — Abschnittsunterlagen, Main-Sync nach #1367

Gleicher Draft #1370. Nach Merge von #1367 ist `origin/main` `827ce0e95e6ecda238d24d9a5babb6c4680a7709`. Regulärer Merge in diesen Draft, kein Rebase, kein Force-Push. Konflikte: `DECISIONS.md` und `docs/ACTIVE_WORK_STATUS.md`. ADR-0274 von Official Truth Österreich V2 bleibt unverändert. Der Abschnittsunterlagen-Entscheid heisst nach dem Sync ADR-0275. Beide Statusstände bleiben erhalten. Keine Code-, Test-, SQL- oder Pin-Änderung in diesem Merge. Kein Ready, kein Merge, keine Speicherinstallation, keine Aktivierung.

CI auf `1a0680606f9ea4a2fc0d134415b4a5750e14ddd7`: Run [`51409133041`](https://github.com/Jetnity/jetnity/actions/runs/51409133041), CI #5242, FAILURE nur weil `Hosted V3 — native PostgreSQL 17 (main)` nach 286 `ok` / 0 `not ok` ins 30-Minuten-Runner-Timeout lief. Repository verification und Vercel waren SUCCESS. Diese CI gilt nur für `1a0680606`. Der Merge-Head braucht eine eigene Pflicht-CI.

Nächster Schritt: Pflicht-CI auf dem Merge-Head, danach unabhängige Exact-Head-Nachabnahme. [Vertrag](WORKSPACE_ABSCHNITTSUNTERLAGEN_2026-12-23.md).

## 23.12.2026 — Abschnittsunterlagen, TL-Korrektur B01–B05

Gleicher Draft #1370. Verbindlicher Ausgangs-Head `6e852f7a5cd893171d612a24e066427ff0f60b12`. TL-Entscheid CHANGES REQUIRED. Kein Ready, kein Merge, keine Speicherinstallation, keine Aktivierung.

B01: Entfernen prüft Eigentümer, Reise, Originalplanpunkt und Dokument wie Öffnen. Abgelehnte Operationen ändern weder Bestand noch Revision. B02: What-if und Reiseänderung vergleichen den vollständigen kanonischen Dokumentenbestand. B03: Metadatenschema und Auswahlprüfung an der Speichergrenze; Retry nur bei gleichem Auftrag; zurückgegebene Referenzen sind Kopien. B04: Dateigrösse vor dem Einlesen, bestätigte Erfolgsmeldungen, Parallelitätsschutz. B05: Dateisignatur bleibt vorbereitete Typprüfung, keine Schadsoftwareprüfung.

Lokal nach der Korrektur: D01–D40 PASS, B01–B05 PASS, Browser Chromium und Playwright-WebKit 22/22 PASS. Produktive Storage-/RLS-Nachweise, gehostete Preview-Sichtprüfung und native Safari: NOT_RUN.

Nächster Schritt: Pflicht-CI auf dem neuen Head, danach unabhängige Exact-Head-Nachabnahme. [Vertrag](WORKSPACE_ABSCHNITTSUNTERLAGEN_2026-12-23.md).

## 23.12.2026 — Abschnittsunterlagen, deaktiviertes Vorbereitungspaket

Neuer Draft auf Branch `feat/workspace-abschnittsunterlagen-20261223`. Basis `main` `d8440b6868089dd09facb7899cdc7ff50251f63d`, Tree `760852ae176ca493113d804bd9c2facf8566d059`, Main-CI #5230 12/12. #1353 Unsplash bleibt getrennt. Offene Drafts #1367, #1368 und #1369 bleiben unberührt. Kein Ready, kein Merge, kein Production-Deploy, keine Speicherinstallation, keine Aktivierung.

Unterlagen binden isoliert an Reise-ID und Originalplanpunkt-ID. Es gibt keine Dateiablage in Reise-JSON, `localStorage` oder `trip_items.metadata`. Der normale Produktpfad bleibt deaktiviert. Eine neue Tabelle, Bucket, RLS- oder Storage-Policy ist nicht angelegt; der Architekturvorschlag wartet auf den unabhängigen TL-Entscheid. Gastübernahme bleibt fail-closed.

Lokal: D01–D40 PASS, Browser Chromium und Playwright-WebKit 22/22 PASS. Typecheck PASS. `check:exports` und `check:dead` PASS. Produktive Storage-/RLS-Nachweise, gehostete Preview-Sichtprüfung und native Safari: NOT_RUN.

Nächster Schritt damals: Pflicht-CI auf dem Exact-Head, danach unabhängige Exact-Head-TL-Abnahme. [Vertrag](WORKSPACE_ABSCHNITTSUNTERLAGEN_2026-12-23.md).

## 23.12.2026 — Official Truth Österreich V2, TL-Restkorrektur ATV2-F1

Gleicher Draft #1367. TL-Entscheid CHANGES REQUIRED auf Exact-Head `a1bdb17681cc86aba26214d0ef528d9132670be8`. Kein Ready, kein Merge, keine Aktivierung. Official Truth bleibt RESEARCH_ONLY.

ATV2-F1: `presentAtChProductV2IsolatedSynthetic()` liegt nicht mehr im produktionsnahen `contract.ts`. Die positive synthetische Ausspielung bleibt nur im Test. Der Vertrag exportiert keine Funktion, die über aufruferseitige synthetische Freigabe-Booleans einen `accepted`-Status erzeugen kann. Dezember-Pins, November-Pins, V1-Belege, Rev. 2, Rev. 3 `NOT_APPROVED`, `APPROVED_COPY = null` sowie Owner+AAL2-, BG1- und Production-Sperren bleiben unverändert.

Nächster Schritt: Pflicht-CI auf dem Korrektur-Head, danach unabhängige Exact-Head-TL-Nachabnahme. Keine nachträglichen CI-Dokumentationscommits. [Handoff](OFFICIAL_TRUTH_AT_CH_PRODUCT_V2_HANDOFF_2026-12-23.md).

## 23.12.2026 — Official Truth Österreich V2, Exact-Head-CI auf `a1bdb1768`

Gleicher Draft #1367. Head `a1bdb17681cc86aba26214d0ef528d9132670be8`, Tree `b7908e840ea11d2119a7c0e0a71ee44ea7a42012`. Basis `main` `d8440b6868089dd09facb7899cdc7ff50251f63d`. Kein Ready, kein Merge, keine Aktivierung. Official Truth bleibt RESEARCH_ONLY.

Main-CI auf `d8440b686`: Run [`51391522243`](https://github.com/Jetnity/jetnity/actions/runs/51391522243), CI #5230, SUCCESS. Repository verification: 11696 Tests, 11694 PASS, 0 FAIL, 2 bestehende SKIP.

CI auf `a1bdb1768`: Run [`51392509747`](https://github.com/Jetnity/jetnity/actions/runs/51392509747), CI #5232, Attempt 1, Event `pull_request`, Conclusion SUCCESS, 14/14. Repository verification Job `158790537224`: Core 11706 Tests, 11704 PASS, 0 FAIL, 2 bestehende SKIP. Die V2-Vertragstests `ok 1171`–`ok 1177` und die Rev.-3-Tests `ok 1209`–`ok 1211` sind PASS. BG1-Offline 7/7 PASS. Hygiene-Checks PASS. Production-Build: compiled successfully. Vercel `HcfpcR65c6FDmbcJdbyE3AyLWtbt` Ready. Diese CI gilt nur für `a1bdb1768`. Der Dokumentations-Head braucht eine eigene Pflicht-CI.

Nächster Schritt: Pflicht-CI auf dem Dokumentations-Head, danach unabhängige Exact-Head-TL-Abnahme. [Handoff](OFFICIAL_TRUTH_AT_CH_PRODUCT_V2_HANDOFF_2026-12-23.md).

## 23.12.2026 — Official Truth Österreich V2, Main-Merge nach #1365

Gleicher Draft #1367. Nach Merge von #1365 ist `origin/main` `d8440b6868089dd09facb7899cdc7ff50251f63d`. Regulärer Merge in diesen Draft, kein Rebase, kein Force-Push. Einziger Konflikt: `docs/ACTIVE_WORK_STATUS.md`. Beide Stände bleiben erhalten. Keine Code-, Test-, SQL- oder Pin-Änderung in diesem Merge. Kein Ready, kein Merge, keine Aktivierung. Official Truth bleibt RESEARCH_ONLY.

CI auf `5e6c9e82fbe4da093dd00d5e9fa6632be26e947e`: Run [`51386798439`](https://github.com/Jetnity/jetnity/actions/runs/51386798439), CI #5229, Attempt 1, SUCCESS, 14/14. Repository verification: 11632 Tests, 11630 PASS, 0 FAIL, 2 bestehende SKIP. Vercel Ready. Diese CI gilt nur für `5e6c9e82f`. Der Merge-Head braucht eine eigene Pflicht-CI.

Nächster Schritt: Pflicht-CI auf dem Merge-Head, danach unabhängige Exact-Head-TL-Abnahme. [Handoff](OFFICIAL_TRUTH_AT_CH_PRODUCT_V2_HANDOFF_2026-12-23.md).

## 23.12.2026 — Official Truth Österreich V2, Exact-Head-CI auf `c1a838921`

Gleicher Draft #1367. Head `c1a838921fac9059017dfc66a3432844976fa44d`, Tree `0235b25f22f2139f540c28f0f0f69f218bddc0c5`. Kein Ready, kein Merge, keine Aktivierung. Official Truth bleibt RESEARCH_ONLY.

Main-CI auf `6ad673ce9df08c262633e7117b5a3de60f749e7b`: Run [`51377270330`](https://github.com/Jetnity/jetnity/actions/runs/51377270330), CI #5225, SUCCESS. Repository verification: 11622 Tests, 11620 PASS, 0 FAIL, 2 bestehende SKIP.

CI auf `c1a838921`: Run [`51379045996`](https://github.com/Jetnity/jetnity/actions/runs/51379045996), CI #5227, Attempt 1, Event `pull_request`, Conclusion SUCCESS, 14/14. Repository verification Job `158743653475`: Core 11632 Tests, 11630 PASS, 0 FAIL, 2 bestehende SKIP. Die V2-Vertragstests `ok 1171`–`ok 1177` und die Rev.-3-Tests `ok 1209`–`ok 1211` sind PASS. Production-Build: compiled successfully. Vercel `6eLvgYQsL8xyEtcrK9ocyfimtjNz` Ready. Diese CI gilt nur für `c1a838921`.

Nächster Schritt: Pflicht-CI auf dem Dokumentations-Head, danach unabhängige Exact-Head-TL-Abnahme. [Handoff](OFFICIAL_TRUTH_AT_CH_PRODUCT_V2_HANDOFF_2026-12-23.md).

## 23.12.2026 — Official Truth Österreich V2, Quellenrequalifikation und Besucherpaket

Neuer Draft #1367 auf Branch `cursor/official-truth-at-ch-product-v2-e54c`. Basis `main` `6ad673ce9df08c262633e7117b5a3de60f749e7b`, Tree `6ea73b107b90736ea0550386fac783f1c5044891`. PR #1366 ist gemergt. Unabhängige Abnahme: «Jetnity Hauptplan 112». Kein Ready, kein Merge, kein Deploy, keine Production-, DB-, Auth-, RLS- oder ENV-Änderung, keine Produktaktivierung. Official Truth bleibt RESEARCH_ONLY.

Tatsächlicher Quellenabruf `2026-12-23T16:09:06.051Z`. Die Dezember-Hashes entsprechen V1. November-BMI-Originale wurden pin-gleich wiederhergestellt. Der Schweizer Visumsabsatz bleibt wortgleich; die Visamatrix trägt den Stand 2. Dezember 2026. Rev. 3 und das Besucherpaket sind vorbereitet und unfreigegeben. `APPROVED_COPY` bleibt `null`. `getAtHumanRelease()` bleibt bei Rev. 2. Positive Ausspielung nur isoliert synthetisch.

Nächster Schritt damals: Pflicht-CI auf dem Draft-Head. [Handoff](OFFICIAL_TRUTH_AT_CH_PRODUCT_V2_HANDOFF_2026-12-23.md).

## 23.12.2026 — Weitere manuelle Nutzerpreise, deaktiviertes Vorbereitungspaket

Neuer Draft auf Branch `feat/workspace-weitere-manuelle-nutzerpreise-20261223`. Basis `main` `8ff95ca891469f666b595944a6407e22a2d6bad2`, Tree `9211af038eae33f432eea4a47c2d741713c08b21`, Main-CI #5218 12/12. #1353 Unsplash bleibt getrennt. Kein Ready, kein Merge, kein Production-Deploy, keine Speicherinstallation, keine Aktivierung.

Manuelle Flüge und Aktivitäten können im isolierten Vertrag einen eigenen Gesamtpreis auf den bestehenden Feldern `priceAmount`/`priceCurrency` tragen. Unterkunft bleibt `#1348`. Verbindung und Mietwagen bleiben unverändert. Notizen erhalten keinen Preisvertrag. Der normale Produktpfad bleibt deaktiviert, weil der installierte Handelsfelder-Trigger Client-Preise für Flug und Aktivität nicht persistiert. Der SQL-Kandidat liegt unter `scripts/db/weitere-nutzerpreise-1/flight-activity-user-price.CANDIDATE.sql` und ist nicht installiert.

Lokal: M01–M36 PASS, native PostgreSQL 17 PASS, Browser Chromium und Playwright-WebKit 22/22 PASS. Gehostete Preview und native Safari: NOT_RUN.

CI auf `099260328576907b50a6e3950f819108d27a8f49`: Run [`51349087341`](https://github.com/Jetnity/jetnity/actions/runs/51349087341), FAILURE. Repository verification: 11668 Tests, 11664 PASS, 2 FAIL, 2 bestehende SKIP. Fehlgeschlagen: bestehende kommerzielle Aktivitätsübernahme und Zeitraumkürzung, weil der Bestandsschutz auch Anbieterpreise auf Flug und Aktivität sperrte. Der Schutz gilt jetzt nur für manuelle Originalplanpunkte ohne Provider, External-Ref und Booking-URL. Diese CI gilt nur für `099260328`.

CI auf `a1e9e322ce5a7d8bd112354f8f467e58597e6695`: Run [`51355081798`](https://github.com/Jetnity/jetnity/actions/runs/51355081798), FAILURE, Laufzeit 28m16s. Repository verification: 11660 Tests, 11656 PASS, 2 FAIL, 2 bestehende SKIP. M01–M36 und die Gastspeicher-Regressionen waren PASS. Fehlgeschlagen ist der unveränderte Official-Truth-Beweis `M04 mandatory native` / N11 `actual unique-operation wait and deferred-trigger drift cannot move effects beyond authority` in `scripts/db/official-truth-v3-durable-jobs-1/native.ts`. Die Assertion vergleicht den vollständigen Katalog vor und nach einem temporären Deferred-Trigger. GitHub kürzt beide Katalog-JSON; der sichtbare Anfang ist gleich. Typecheck, Lint & Build scheiterte nur, weil Repository verification rot war. Die übrigen zehn Checks, einschliesslich Hosted V3 und Vercel, waren SUCCESS. Derselbe N11-Katalogvergleich war auf `099260328` und historisch bereits als Exact-Head-Fehler dokumentiert. Lokal nach diesem CI-Lauf: M04 native inklusive N11 PASS, M01–M36 PASS, native Nutzerpreis-SQL PASS, Gastspeicher PASS. Official-Truth-Tests, Pins und `#1363` bleiben unverändert. Kein manueller CI-Re-Run. Diese CI gilt nur für `a1e9e322c`.

CI auf `24f6794240ab064a1b71c085778b458b787bc48e`: Run [`51362278141`](https://github.com/Jetnity/jetnity/actions/runs/51362278141), CI #5222, Attempt 1, SUCCESS, 14/14. Repository verification: 11669 Tests, 11667 PASS, 0 FAIL, 2 bestehende SKIP. Diese CI gilt nur für `24f679424`.

TL-Entscheid CHANGES REQUIRED auf `24f679424`: B01 Gastbestandsschutz ohne Vorgänger, B02 Preisnachweisbindung und getrennte Verträge, B03 kanonischer Konto-Readback, B04 SQL-Schutzvertrag. Ohne Vertrag speichert auch eine neue Reise keine manuellen Flug- oder Aktivitätspreise. Bestehende unveränderte Preise und Anbieterbestand bleiben. Preisänderung mit vorhandenem Nachweis braucht `#1364`. Konto-Readback bestätigt ID, Eigentümer, Reise, Typ, Betrag, Währung, Revision und geschützte Buchungswerte. Der SQL-Kandidat bleibt nicht installiert und gleicht Buchungszustände mit TypeScript ab. Mock-Readback ist kein gehosteter Konto-Readback.

CI auf `66986179c99c8bbbe80e3fd4d6e2257f901b4884`: Run [`51371227383`](https://github.com/Jetnity/jetnity/actions/runs/51371227383), CI #5224, Attempt 1, SUCCESS, 14/14. Repository verification: 11685 Tests, 11683 PASS, 0 FAIL, 2 bestehende SKIP. Diese CI gilt nur für `66986179c`.

Nach Merge von #1366 ist `origin/main` `6ad673ce9df08c262633e7117b5a3de60f749e7b`. Regulärer Merge in diesen Draft, kein Rebase, kein Force-Push. Einziger Konflikt: `docs/ACTIVE_WORK_STATUS.md`. Beide Stände bleiben erhalten: dieser Workspace-Slice und Official Truth Österreich V1. Keine Code-, Test-, SQL- oder Pin-Änderung in diesem Merge.

CI auf `f3386c7b3714e334daf9f6f388e6ed3a7bd67891`: Run [`51377799744`](https://github.com/Jetnity/jetnity/actions/runs/51377799744), CI #5226, Attempt 1, SUCCESS, 14/14. Repository verification: 11691 Tests, 11689 PASS, 0 FAIL, 2 bestehende SKIP. Diese CI gilt nur für `f3386c7b3`.

TL-Entscheid CHANGES REQUIRED auf `f3386c7b3`: B01 PASS. Restkorrekturen B02-R1 Gast-Flugpreis und Preisnachweis, B03-R1 Readback bei Neuanlage und Retry, B04 Abschlussnachweis der Buchungszustände und `#1364`-Kompatibilität. Keine allgemeine Neuimplementierung. SQL-Kandidat bleibt unverändert und nicht installiert.

Nächster Schritt: Pflicht-CI auf dem Restkorrektur-Head, danach unabhängige TL-Nachabnahme. Kein Ready, kein Merge. [Vertrag](WORKSPACE_WEITERE_MANUELLE_NUTZERPREISE_2026-12-23.md).

## 23.12.2026 — Official Truth Österreich V1, TL-Restkorrektur ATV1-F1 bis F3

Gleicher Draft #1366. Verbindlicher Ausgangs-Head `8ba4d012d372fe085b2ed8f24df5a31af62a5c4f`. TL-Entscheid CHANGES REQUIRED. Kein Ready, kein Merge, keine Quellenrequalifikation, keine Aktivierung. Official Truth bleibt RESEARCH_ONLY.

ATV1-F1: der Publikationsguard setzt keine künstlichen Owner+AAL2- oder Approved-Copy-Werte und verwendet das historische Quellenprüfdatum nicht als aktuelle Prüfzeit. ATV1-F2: fehlerhafte Laufzeit-Evidenz wird strukturiert als `unavailable` abgelehnt. ATV1-F3: die zusätzliche Nicht-Dev-Österreich-Sperre gilt für den gesamten Pfad, nicht nur für Schweizer Pässe. November-Pins bleiben unverändert.

Nächster Schritt: Pflicht-CI auf dem neuen Head, danach unabhängige Exact-Head-Nachabnahme. [Handoff](OFFICIAL_TRUTH_AT_CH_PRODUCT_V1_HANDOFF_2026-12-23.md).

## 23.12.2026 — Official Truth Österreich V1, CH-Pass, RESEARCH_ONLY

Neuer Draft auf Branch `cursor/official-truth-at-ch-product-v1-5a5c`. Basis `main` `8ff95ca891469f666b595944a6407e22a2d6bad2`. Unabhängige Abnahme: «Jetnity Hauptplan 112». Kein Ready, kein Merge, kein Deploy, keine Production-, DB-, Auth-, RLS- oder ENV-Änderung, keine Produktaktivierung. Official Truth bleibt RESEARCH_ONLY. PR #1365 Workspace bleibt getrennt. F6-C/Q1.1 wird nicht fortgesetzt.

Scope: Schweizer Staatsangehörigkeit, Schweizer Reisepass, touristischer Kurzaufenthalt. Tatsächlicher Quellenabruf `2026-12-23T14:50:54.759Z`. Die drei Kernquellen weichen von den November-Pins ab; die Visamatrix trägt den Stand 2. Dezember 2026. Deshalb bleibt die Kundenauskunft geschlossen. `APPROVED_COPY` bleibt `null`. Bestehende Owner+AAL2-Freigabe unverändert.

CI auf `8ba4d012d372fe085b2ed8f24df5a31af62a5c4f`: Run [`51362009499`](https://github.com/Jetnity/jetnity/actions/runs/51362009499), CI #5221, 14/14 SUCCESS. Diese CI gilt nur für `8ba4d012d`.

Nächster Schritt damals: unabhängige Exact-Head-TL-Abnahme. [Handoff](OFFICIAL_TRUTH_AT_CH_PRODUCT_V1_HANDOFF_2026-12-23.md).

## 23.12.2026 — Preiszeitpunkt und Herkunft, TL-Restauftrag B03/B04, B01, B02

Gleicher Draft #1364. Verbindlicher Ausgangs-Head `bf462cceaed8f6220a930ce7f9cca4ebf661481c`. `docs/ACTIVE_WORK_STATUS.md` hält nur diesen Reststand fest. Kein Ready, kein Merge, keine Speicherinstallation, keine Aktivierung.

B03/B04: bei geändertem Betrag oder geänderter Währung gilt jedes Nachweisfeld einzeln. Fehlende Herkunft oder fehlender Preisstand werden unbekannt. B01: die normale Produktdarstellung kennzeichnet keinen Anbieterpreis, solange kein autorisierter Planpunkt-Readback existiert. B02: die Jahresabweichung unter 0100 ist dokumentiert; vollständige Parität bleibt Installationsgate.

Nächster Schritt: Pflicht-CI auf dem neuen Head, danach unabhängige Exact-Head-Nachabnahme. [Vertrag](WORKSPACE_PREISZEITPUNKT_HERKUNFT_2026-12-23.md).

## 23.12.2026 — Preiszeitpunkt und Herkunft, TL-Nachbesserung B01–B05

Gleicher Draft #1364. Verbindlicher Ausgangs-Head `2af75689e43f4cb777c7012eb9942a8bd4dd4f05`. `docs/ACTIVE_WORK_STATUS.md` hält nur diesen Korrekturstand fest. Kein Ready, kein Merge, keine Speicherinstallation, keine Aktivierung.

B01: Anbieterherkunft nur bei autorisiertem, an Planpunkt, Betrag, Währung und Nachweisidentität gebundenem Commercial-Provenance-Nachweis. B02: SQL-CHECK prüft Kalender, Uhrzeit und Offset ohne neue Funktion. B03/B04: Nachweis bleibt an Betrag und Währung gebunden; fehlend, `null` und leer bleiben unterscheidbar; keine automatische Aufwertung zu `user_intake`. B05: Reiseänderung übernimmt nur den Originalbestand.

Lokal nach der Korrektur: P01–P30 PASS, B01–B05 PASS, native PostgreSQL 17 PASS, Browser Chromium und Playwright-WebKit 22/22 PASS. Gehostete Preview und native Safari: NOT_RUN.

CI auf `0d00858d43c42acdaa7c9bb45e0ec56004e30a17`: Run [`51320631810`](https://github.com/Jetnity/jetnity/actions/runs/51320631810), CI #5215, FAILURE. Repository verification: 11609 Tests, 11606 PASS, 1 FAIL, 2 bestehende SKIP. Fehlgeschlagen: `T12 static transitive runtime import closure is pure and provider-neutral; no activation caller` wegen `Date.now` in der Commercial-Provenance-Prüfung. Typecheck, Lint & Build scheiterte nur, weil das Core-Ergebnis rot war. Die Anbieterbindung bleibt bei der bestehenden Hard-Truth- und Bindungsregel, ohne `persistenz.ts` in den reinen Lesepfad zu ziehen. Diese CI gilt nur für `0d00858d4`.

Nächster Schritt: Pflicht-CI auf dem neuen Head, danach unabhängige Exact-Head-Nachabnahme. [Vertrag](WORKSPACE_PREISZEITPUNKT_HERKUNFT_2026-12-23.md).

## 23.12.2026 — Preiszeitpunkt und Herkunft, deaktiviertes Vorbereitungspaket

Neuer Draft auf Branch `feat/workspace-preiszeitpunkt-herkunft-20261223`. Basis `main` `0aaf4ebbed43d589e3a07ac1b04c1899cbf765e7`, Tree `2fe711f450fb224c27fe2bc89bbc7357c3f3b1bf`, Main-CI #5213 12/12. #1353 Unsplash bleibt getrennt. Kein Ready, kein Merge, kein Production-Deploy, keine Speicherinstallation, keine Aktivierung.

Gespeicherte Reisepreise können optional Herkunft und Preisstand tragen. Nutzerangaben verwenden die bestehenden S5-A-Quellen `user_intake` und `manual`. Eine Anbieterherkunft entsteht nur aus belegter Commercial Provenance mit tatsächlichem `retrievedAt`. Altpreise bleiben lesbar und werden nicht automatisch als Nutzer- oder Anbieterpreis klassifiziert. `types/trips.ts`, `ci.yml` und `package.json` bleiben bytegleich zu `main`. Der SQL-Kandidat liegt unter `scripts/db/preiszeitpunkt-herkunft-1/price-origin-time.CANDIDATE.sql` und ist nicht installiert. Der normale Produktpfad bleibt deaktiviert.

Lokal: P01–P30 PASS, native PostgreSQL 17 PASS, Browser Chromium und Playwright-WebKit 22/22 PASS. Gehostete Preview und native Safari: NOT_RUN.

CI auf `2af75689e43f4cb777c7012eb9942a8bd4dd4f05`: Run [`51312759707`](https://github.com/Jetnity/jetnity/actions/runs/51312759707), CI #5214, 12/12 SUCCESS. Diese CI gilt nur für `2af75689e`.

Nächster Schritt damals: unabhängige Exact-Head-TL-Abnahme. [Vertrag](WORKSPACE_PREISZEITPUNKT_HERKUNFT_2026-12-23.md).

## 22.12.2026 — Eigene Autofahrt, TL-Nachbesserung B01–B03

Gleicher Draft #1360. Verbindlicher Ausgangs-Head `76cc4b19976910f3f124026499eeb645c535a2fa`. Kein Ready, kein Merge, keine Speicherinstallation, keine Aktivierung.

B01: Die CSS-Änderung `min-height: 45px` an `.workspace-route-hinweise-weitere` ist zurückgenommen. Die Aufklappprüfung war auf `main` und auf diesem Branch ohne diese Änderung grün. B02: SQL-Kandidat gegen den kanonischen Vorgänger `20260829140000` und native temporäre PostgreSQL-16-Vertragsnachweise. B03: `car` bleibt in den Workspace-Lesewegen erhalten; der Produktpfad sperrt stilles Überschreiben. `types/trips.ts` bleibt unverändert.

Nächster Schritt: unabhängige Exact-Head-Nachabnahme durch «Jetnity Arbeitsplan Update 13».

## 22.12.2026 — Eigene Autofahrt, mobility_mode `car`

Neuer Draft auf Branch `cursor/workspace-eigene-autofahrt-10ef`. Basis `main` `fc16bc63453a8fb5c0eaf7bb869ae6192f879944`, Tree `5975783618436b61d9013859b22824e0d62a7da2`, Main-CI #5190 12/12. #1359 bleibt Draft und unberührt. #1353 Unsplash bleibt getrennt. Kein Ready, kein Merge, kein Production-Deploy, keine Speicherinstallation, keine Aktivierung.

Die eigene Autofahrt ist als manueller Wert `car` vorbereitet. Die sichtbare Bezeichnung ist «Eigenes Auto». `types/trips.ts` bleibt der installierte Vier-Werte-Pin (17666 Bytes, SHA-256 `cdf7a10fa6060cc732e923c7e7239dafe58f26e1e79cd057e62ea14ebefcf3d4`). `car` liegt im Workspace-Modul `lib/trips/eigene-autofahrt.ts`. Der normale Produktpfad bleibt deaktiviert, weil der installierte SQL-CHECK `car` nicht zulässt und `reise_anlegen()` den Wert sonst still auf `null` setzen würde. Isolierte Tests verwenden den vorbereiteten Vertrag. Der SQL-Kandidat liegt unter `scripts/db/eigene-autofahrt-1/mobility-mode-car.CANDIDATE.sql` und ist nicht installiert.

CI auf `7fba6a88ebd13bdc2356847525d25c95bc1405ab`: Run `51167686047` FAILURE. Official Truth V3 pin, Kalender-Hash von `ManuelleVerbindung` und die Aufklappprüfung der Routenhinweise waren rot. Die Korrektur stellt `types/trips.ts` und `ManuelleVerbindung` wieder her und hält den Aufklappknopf mit `min-height: 45px` über der 44-px-Messgrenze.

CI auf `1fed010d8806f5bab0eb5e3562861143aad52bea`: Run [`51176274462`](https://github.com/Jetnity/jetnity/actions/runs/51176274462), CI #5193, Attempt 1, Event `pull_request`, Conclusion SUCCESS, 14/14. Tree `2929c35d43ee264c3a38e18f33a9de5f7697fba6`. Repository verification, Hosted V3 main/quota, Typecheck/Lint & Build und Vercel waren erfolgreich. Diese CI gilt nur für `1fed010d8`.

Nächster Schritt: unabhängige Exact-Head-TL-Abnahme von `1fed010d8`. Kein Ready, kein Merge. Speicherinstallation und Aktivierung bleiben separate Freigaben. [Vertrag](WORKSPACE_EIGENE_AUTOFAHRT_2026-12-22.md).

## 22.12.2026 — Route Feasibility, Teil 1, Rückkehrkorrektur bei fehlendem scrollend und zu kleinem Sichtband

Gleicher Draft #1356, gleicher Branch `cursor/workspace-route-feasibility-teil1-8f4f`. Verbindlicher Ausgangs-Head `6cd99a1200fe5bbd4f5ae28aeeadda3a7021eaac`. Verifizierte Integrationsbasis `de9ff1c731fd6372bb9f6374c5b3eb85ad1eae3a`. `main` war vor dieser Korrektur unverändert. Kein Rebase, kein Force-Push, kein Ready, kein Merge, kein Production-Deploy. Keine erneute Integration von `main`.

TL-Entscheid vom 22.12.2026, Jetnity Arbeitsplan Update 13: CHANGES REQUIRED / P2. Die Restprüfung auf `6cd99a12` hat den Laufzeitfehler reproduziert. Freigegeben ist nur die enge Korrektur von `rueckkehrSichtHalten()` plus die zugehörigen Regressionen.

Auf dem Ausgangs-Head blieben drei neue Pflichtfälle rot: nach Bewegung und zurückgehaltenem `scrollend` bei 1280×960, bei 1280×120 mit dem echten Rückkehrknopf, und bei 390×140 mit 200 %. Der Haltemarker blieb über 3000 ms. Die Positivkontrolle mit zugestelltem `scrollend` war auf dem Ausgangs-Head bereits grün.

Die Korrektur behält den regulären `scrollend`-Pfad und den Ruhepfad ohne Bewegung. Nach einer Bewegung und stabilem, fokussiertem Knopf endet sie auch dann, wenn `scrollend` unterstützt wird und ausbleibt. Dafür zählen 12 ruhige Rahmen; ein einzelner stabiler Rahmen reicht nicht. Ist der Knopf höher als das Sichtband, gilt die Oberkante am Bandanfang als bestmögliche Lage. Dasselbe ganzzahlige Scrollziel wird nicht erneut gesetzt. Der Sicherheitsabbruch nach 5000 ms ist nur die letzte Absicherung. Gemessen endete die reguläre Rückkehr auf dem Ausgangs-Head bei 1280×960 nach etwa 370 ms; die bestehende Beobachtung wartet 1600 ms. Nach der Korrektur endete der Fall mit zurückgehaltenem `scrollend` lokal nach 507 ms, mit weiter fokussiertem und vollständig sichtbarem Knopf.

Lokal nach der Korrektur: Route-Hinweis-Browser 12/12. Die drei bestehenden Rückkehrregressionen unverändert PASS. Die neuen Fälle A, B mit zugestelltem und zurückgehaltenem `scrollend`, C und die Positivkontrolle PASS. Typecheck PASS. Gezieltes Lint 0 Fehler, 3 bestehende Warnungen in `TripWorkspace.tsx`.

CI auf `766e75ce1469ef120c4a8b3ef74e91ba0d5ab625`: Run `51097012283`, CI #5188, Attempt 1, Event `pull_request`, Conclusion CANCELLED. https://github.com/Jetnity/jetnity/actions/runs/51097012283. Repository verification, Job `157781756522`, startete 15:32:47Z und wurde 16:03:02Z abgebrochen. Die Annotation lautet: «The job has exceeded the maximum execution time of 30m0s». Typecheck und Lint waren erfolgreich, Lint mit 0 Fehlern. Die Tests liefen ab 15:36:31Z und wurden 16:03:00Z abgebrochen. Im Protokoll steht kein `not ok`. Letzter abgeschlossener Top-Level-Test: `ok 4589` um 16:02:59Z. Die neuen Rückkehrprüfungen waren PASS: Bewegung ohne zugestelltes `scrollend` 11602 ms, zu kleines Sichtband 21949 ms, 390 × 140 bei 200 % 11312 ms, Positivkontrolle 11880 ms. B1/B2, Ruhepfad und Abbruchprüfung waren ebenfalls PASS. Der Production-Build dieses Heads ist in CI nicht gelaufen. Typecheck, Lint & Build scheiterte nur, weil das Core-Ergebnis `cancelled` war. Die übrigen sieben Verification-Familien waren erfolgreich. Der vorherige grüne Lauf auf `6cd99a12`, Job `157738796461`, brauchte für Core `# duration_ms 1019425.021739` und endete nach 20 Minuten 26 Sekunden. Zwischen `ok 2000` und `ok 3000` brauchte dieser Lauf 615 s gegenüber 333 s auf `6cd99a12`. Die vier neuen Rückkehrprüfungen dauerten zusammen etwa 57 s. Diese CI gilt nicht als Abnahme. Kein manueller CI-Re-Run.

Die Preview von `766e75ce1` ist GitHub-Deployment `8763002951`, Environment Preview, `production_environment=false`, URL https://jetnity-nw58m73qv-jetnity-e1b93c82.vercel.app. Die gehostete Sichtprüfung dieses Heads bleibt NOT_RUN. Base-A bleibt BLOCKED. Die gehostete Hafenbahn-Zusatzabweichung bleibt offen.

Dieser Stand hält das CI-Ergebnis von `766e75ce1` fest. Der Produktcode der Rückkehrkorrektur bleibt unverändert. Die Pflicht-CI des neuen Dokumentations-Heads folgt.

Nächster Schritt: Pflicht-CI auf dem neuen Dokumentations-Head, danach unabhängige Exact-Head-Abnahme durch «Jetnity Arbeitsplan Update 13». [Vertrag](WORKSPACE_ROUTE_FEASIBILITY_TEIL1.md).

## 22.12.2026 — Route Feasibility, Teil 1, CI-Timeout nach bestandener Aufklappprüfung

Gleicher Draft #1356, gleicher Branch `cursor/workspace-route-feasibility-teil1-8f4f`. Vorheriger Head `db4bf5f90b9001d244f091f6cba9461cb7d4078f`. Historische Prüfbase `ea944781fefcdb2a9492c8d33e11e74301198b5d`. Kein Rebase, kein Force-Push, kein Ready, kein Merge, kein Production-Deploy. Kein manueller CI-Re-Run.

CI auf `db4bf5f90b9001d244f091f6cba9461cb7d4078f`: Run `51065071629`, Attempt 1, Event `pull_request`, Conclusion CANCELLED. https://github.com/Jetnity/jetnity/actions/runs/51065071629. Repository verification, Job `157670935321`, startete 13:06:41Z und wurde 13:36:55Z abgebrochen. Die Annotation lautet: «The job has exceeded the maximum execution time of 30m0s». Typecheck, Lint & Build scheiterte nur, weil das Core-Ergebnis `cancelled` war. Die übrigen gelisteten Checks waren erfolgreich, darunter Vercel Preview Comments.

Im abgebrochenen Lauf: Typecheck und Lint waren erfolgreich. Core: 11383 Tests, 11381 PASS, 0 FAIL, 2 SKIP, `# duration_ms 1551814.049721`. «Aufklappknopf der Routenhinweise bleibt nach Öffnen und Schliessen sichtbar»: PASS, 13490 ms. `B1/B2: Audit-Rückkehr bleibt sichtbar, auch nach aufgeklappter Route`: PASS, 25194 ms. `Rückkehrkorrektur endet selbst und zieht nach Abbruch nicht zurück`: PASS, 16893 ms. Tagesbezug Split → Zagreb: PASS. SKIP: «T09: shared guest/account Workspace keyboard, pagination, 320px and 200% browser layout»; «shared responsive layout: real Guest Workspace, CSS zoom, text, targets and menu» (`SHARED_LAYOUT_AUDIT_BASE` nicht gesetzt). Die Hygiene-Schritte bis `check:exports` und ungenutzte Pakete waren erfolgreich. Der Production-Build kompilierte in 25,2 s und wurde während `Running TypeScript ...` abgebrochen. Es gibt in diesem Lauf keinen fehlgeschlagenen Test.

Der vorherige Lauf auf `aa686cb2c424b5ef2bec08d6cf73ce1b13c53df9`, Run `51057916651`, brauchte für Core `# duration_ms 1073539.585141`. Der erfolgreiche Lauf auf `0a615134d58fe3802b69f10e65cb84f60d17d2e1`, Run `50971329299`, brauchte `# duration_ms 1029085.443342`. Auf `db4bf5f90` waren auch unveränderte Suiten langsamer, darunter der SQL-Bündeltest 493663 ms gegenüber 329538 ms auf `aa686cb2c`, R3 282043 ms gegenüber 168747 ms und Workspace-Niveau 221435 ms gegenüber 169045 ms. Die Aufklappprüfung selbst dauerte 13490 ms und erklärt den Abbruch nicht. Der Production-Build dieses Heads ist in CI nicht abgeschlossen. Diese CI gilt nicht als Abnahme und nicht für einen späteren Head.

Die Preview von `db4bf5f90` ist GitHub-Deployment `8758925749`, Environment Preview, `production_environment=false`, URL https://jetnity-8hlgh6oiv-jetnity-e1b93c82.vercel.app. Die gehostete Sichtprüfung dieses Heads bleibt NOT_RUN. Base-A bleibt BLOCKED. Die gehostete Hafenbahn-Zusatzabweichung bleibt offen.

Dieser Stand hält das CI-Ergebnis von `db4bf5f90` fest. Der Produktcode und die Aufklappprüfung bleiben unverändert. Ein manueller Re-Run des abgebrochenen Laufs erfolgt nicht. Die Pflicht-CI des neuen Dokumentations-Heads folgt.

Nächster Schritt: Pflicht-CI auf dem neuen Head, danach unabhängige Prüfung. [Vertrag](WORKSPACE_ROUTE_FEASIBILITY_TEIL1.md).

## 22.12.2026 — Route Feasibility, Teil 1, Fokus-Scroll der Aufklappprüfung

Gleicher Draft #1356, gleicher Branch `cursor/workspace-route-feasibility-teil1-8f4f`. Vorheriger Head `aa686cb2c424b5ef2bec08d6cf73ce1b13c53df9`. Historische Prüfbase `ea944781fefcdb2a9492c8d33e11e74301198b5d`. Kein Rebase, kein Force-Push, kein Ready, kein Merge, kein Production-Deploy.

CI auf `aa686cb2c424b5ef2bec08d6cf73ce1b13c53df9`: Run `51057916651`, Attempt 1. Job «Repository verification» `157646445995` FAILURE. 11383 Tests, 11380 PASS, 1 FAIL, 2 SKIP. Fehlgeschlagen: «Aufklappknopf der Routenhinweise bleibt nach Öffnen und Schliessen sichtbar». Hell, Leertaste, vor dem Öffnen: Knopf fokussiert, scrollY 0, y 1659,36–1703,36, nicht vollständig sichtbar. Hell mit Enter war zuvor durchgelaufen. Der CI-Checkout war der Merge von `aa686cb2c` in `32e4fe555a6d081cfd99fa99816c586750d90cd9`. Diese CI gilt nur für `aa686cb2c`.

Ursache: Die Prüfung wartete nach Tab nur darauf, dass scrollY sich ändert oder zwei Rahmen unverändert bleiben. Blieb scrollY in diesen Rahmen noch 0, endete die Warte, bevor der natürliche Fokus-Scroll begonnen hatte. Auf Chrome 158 Hell trat das lokal in 2 von 5 Läufen ein: nach Rahmen 2 lag der fokussierte Knopf weiter bei y 1639,86–1683,86 und scrollY 0. Die erste Scrollbewegung folgte erst danach. Ohne Eingriff wurde der Knopf anschliessend vollständig sichtbar und ruhte bei scrollY 1145, y 494,86–538,86. Der Knopf bleibt nach Tab also nicht ausserhalb des Fensters.

Die Prüfung wartet jetzt, bis der fokussierte Aufklappknopf vollständig sichtbar ist und die Seite ruht. Unverändertes scrollY allein beendet die Warte nicht. Danach gelten dieselben strengen Sichtbarkeitsassertions. Es gibt keinen Fokus-, Scroll- oder Klick-Eingriff. Die Produktlage des Aufklappknopfs bleibt unverändert.

Lokal nach dieser Korrektur: die Aufklappprüfung 5/5 mit Playwright Chromium unter CPU-Last und 3/3 mit Chrome 158 unter CPU-Last, jeweils Hell/Dunkel und Enter/Leertaste. Dieselbe Prüfung bleibt auf dem Produktstand von `0a615134d` rot: nach Enter lag der Knopf bei y 2958,36–3002,36, scrollY 1145. Route-Hinweis-Browser 8/8. Gezieltes Lint 0 Fehler. CI auf dem neuen Head folgt.

Nächster Schritt: Pflicht-CI auf dem neuen Head, danach unabhängige Prüfung. [Vertrag](WORKSPACE_ROUTE_FEASIBILITY_TEIL1.md).

## 22.12.2026 — Route Feasibility, Teil 1, Aufklappknopf der Routenhinweise sichtbar halten

Gleicher Draft #1356, gleicher Branch `cursor/workspace-route-feasibility-teil1-8f4f`. Ausgangs-Head `0a615134d58fe3802b69f10e65cb84f60d17d2e1`. Historische Prüfbase `ea944781fefcdb2a9492c8d33e11e74301198b5d`. Aktuelles `main` nach #1357: `32e4fe555a6d081cfd99fa99816c586750d90cd9`. Der Branch liegt hinter `main`. Kein Rebase, kein Force-Push, keine stillschweigende Integration von `main`. Eine Branch-Aktualisierung bleibt separat. Kein Ready, kein Merge, kein Production-Deploy.

CI auf `0a615134d58fe3802b69f10e65cb84f60d17d2e1`: Run `50971329299`, Attempt 1, SUCCESS. Diese CI und die Preview `8747564421` gelten nur für diesen vorherigen Head. Die gehostete Nachabnahme auf `0a615134d` bleibt an diesen Head gebunden.

Belegter Fehler auf `0a615134d`: In Chrome Hell, 1280 × 960, verschob das Aufklappen der April-Route den fokussierten Knopf «Weniger Hinweise anzeigen» unter den Viewport, weil die zusätzlichen Hinweise vor dem Knopf eingefügt wurden. Lokal auf dem Ausgangs-Head, Playwright Chromium 140, 1280 × 960, Hell: nach Tab und dem natürlichen Fokus-Scroll war der Knopf vor Enter fokussiert und vollständig sichtbar. Nach Enter blieb scrollY 1145, der weiterhin fokussierte Knopf «Weniger Hinweise anzeigen» lag bei y 2958,36–3002,36 und war nicht vollständig sichtbar. Die Liste zeigte 20 Hinweise. Die neue Prüfung scheiterte daran.

Der Auf- und Zuklappknopf steht jetzt vor dem Bereich der weiteren Hinweise. Die ersten drei Hinweise bleiben davor. `aria-controls` zeigt auf die weitere Liste, `aria-expanded` bleibt korrekt. Anzahl, Reihenfolge, Inhalt, Tagesziele und der reisegebundene Aufklappzustand bleiben unverändert. Es gibt keine globale Scrollkorrektur und keine laufende Nachkorrektur. Die Rückkehrsicherung in `TripWorkspace.tsx` bleibt unverändert. Die Listenregel `display: grid` hätte `hidden` überschrieben; die ausgeblendete weitere Liste setzt deshalb `display: none`.

Die neue Prüfung erreicht den Knopf per Tab, bestätigt Identität, vollständige Sichtbarkeit und Kontur, öffnet und schliesst mit Enter und Leertaste und prüft danach nur passiv. Auf dem Ausgangs-Head rot, nach der Korrektur grün. Lokal nach der Korrektur: Route-Hinweis-Unit und -Browser 21/21 mit Playwright Chromium. Aufklappprüfung, B1/B2, Ruhepfad und Abbruchprüfung 4/4 mit Chrome 158. Typecheck PASS, gezieltes Lint 0 Fehler, `check:exports` PASS, Production-Build PASS. Native Safari und die gehostete Prüfung des neuen Heads: NOT_RUN. Base-A bleibt BLOCKED. Die gehostete Hafenbahn-Zusatzabweichung bleibt offen. CI auf dem neuen Head folgt.

Nächster Schritt: Pflicht-CI auf dem neuen Head, danach unabhängige Exact-Head-TL-Prüfung. [Vertrag](WORKSPACE_ROUTE_FEASIBILITY_TEIL1.md).

## 22.12.2026 — Route Feasibility, Teil 1, Ruhepfad der Rückkehrsicherung

Gleicher Draft #1356, gleicher Branch `cursor/workspace-route-feasibility-teil1-8f4f`, Basis `ea944781fefcdb2a9492c8d33e11e74301198b5d`. Vorheriger Head `25f0767c979992a4008849a32a4f1afebca18cb5`. Kein Ready, kein Merge, kein Production-Deploy.

CI auf `25f0767c979992a4008849a32a4f1afebca18cb5`: Run `50965327646`, Attempt 1, SUCCESS. Diese CI gilt nur für diesen vorherigen Head.

Auf `25f0767c9` endete die Rückkehrkorrektur bei `scroll-behavior: smooth` nur nach einer Scrollbewegung oder nach einem `scrollend`. Blieb der fokussierte Rückkehrknopf bereits vollständig sichtbar und die Seite stehen, trat kein `scrollend` ein. `bewegt` und der bisherige Scrollabschluss blieben aus, und die Korrektur plante weiter Frames. Gemessen bei 1280×4000: Playwright Chromium und Chrome 158, `scrollY` blieb 0, 0 Scroll-Ereignisse, 0 `scrollend`, der Haltezustand blieb nach 3000 ms aktiv, der Knopf blieb fokussiert.

Die Korrektur endet jetzt auch auf diesem Ruhepfad selbst. Bei gleitendem Scrollen und unveränderter Position zählt sie ruhige Frames und endet, sobald der fokussierte Knopf vollständig sichtbar bleibt. Die spätere History-Wiederherstellung beginnt gemessen innerhalb weniger Frames; die Schleife bleibt bis dahin aktiv. Derselbe Ruheabschluss gilt, wenn `scrollend` fehlt. Es gibt keine künstliche Scrollbewegung und kein synthetisches `scrollend`. `history.scrollRestoration` bleibt `auto`. Smooth-Scrolling bleibt unverändert. Tagesbezug, Audit-Ziele, Aufklappzustand und gespeicherte Gastdaten bleiben unverändert.

Die neue Prüfung öffnet den bereits vollständig sichtbaren Auditknopf, geht per Browser-Zurück zurück und repariert danach weder Fokus noch Scroll noch Klick. Sie verlangt glattes Scrollverhalten, unveränderte Position, kein `scrollend`, keine Nutzeraktion und das selbständige Ende bei erhaltenem Fokus und vollständiger Sichtbarkeit. Die bestehenden B1/B2-Prüfungen und Abbruchgegenproben bleiben unverändert.

Lokal nach dieser Korrektur: Route-Hinweis-Unit und -Browser 20/20 mit Playwright Chromium. B1/B2, der neue Ruhepfad und die Abbruchprüfung 3/3 mit Chrome 158. Typecheck PASS, gezieltes Lint 0 Fehler, `check:exports` PASS, Production-Build PASS. Native Safari, gehostete Preview des neuen Heads und die übrige Sichtmatrix: NOT_RUN. Base-A bleibt BLOCKED. Die gehostete Hafenbahn-Zusatzabweichung bleibt offen. Die historische Viator-Timeout-Ursache bleibt ungeklärt. CI auf dem neuen Head folgt.

Nächster Schritt: Pflicht-CI auf dem neuen Head, danach unabhängige Exact-Head-TL-Prüfung. [Vertrag](WORKSPACE_ROUTE_FEASIBILITY_TEIL1.md).

## 22.12.2026 — Route Feasibility, Teil 1, CI-Timeout auf der Rückkehrkorrektur

Gleicher Draft #1356, gleicher Branch `cursor/workspace-route-feasibility-teil1-8f4f`, Basis `ea944781fefcdb2a9492c8d33e11e74301198b5d`. Vorheriger Head `8e8b705d508517b9235299acb2d7f128ef409eba`. Kein Ready, kein Merge, kein Production-Deploy. Kein manueller CI-Re-Run.

CI auf `8e8b705d508517b9235299acb2d7f128ef409eba`: Run `50959952537`, Attempt 1, Event `pull_request`, Conclusion CANCELLED. https://github.com/Jetnity/jetnity/actions/runs/50959952537. Repository verification, Job `157319664586`, startete 03:05:56Z und wurde 03:36:11Z abgebrochen, nach dem Joblimit von 30 Minuten. Typecheck, Lint & Build scheiterte nur, weil das Core-Ergebnis `cancelled` war. Die übrigen gelisteten Checks waren erfolgreich, darunter Vercel Preview Comments.

Im abgebrochenen Lauf: Typecheck, Lint, Tests und die Hygiene-Schritte bis `check:exports` und ungenutzte Pakete waren erfolgreich. Core: 11358 Tests, 11356 PASS, 0 FAIL, 2 SKIP, `# duration_ms 1523490.79547`. `B1/B2: Audit-Rückkehr bleibt sichtbar, auch nach aufgeklappter Route`: PASS, 25403 ms. `Rückkehrkorrektur endet selbst und zieht nach Abbruch nicht zurück`: PASS, 15534 ms. Tagesbezug Split → Zagreb: PASS. SKIP: «T09: shared guest/account Workspace keyboard, pagination, 320px and 200% browser layout»; «shared responsive layout: real Guest Workspace, CSS zoom, text, targets and menu» (`SHARED_LAYOUT_AUDIT_BASE` nicht gesetzt). Der Production-Build kompilierte in 25,0 s und wurde während `Running TypeScript ...` abgebrochen. Es gibt in diesem Lauf keinen fehlgeschlagenen Test.

Der vorherige erfolgreiche Lauf auf `3384841a4741e9aae81880c1d0d63cf8586ecbb3`, Run `50950213719`, brauchte für Repository verification etwa 20 Minuten 36 Sekunden. Core dauerte dort `# duration_ms 1008262.440969`. Auf `8e8b705d5` waren auch unveränderte Suiten langsamer, darunter Workspace-Niveau 216727 ms gegenüber 165426 ms und die Weiss-Mint-Browsersuite 102679 ms gegenüber 72551 ms. Die zusätzlichen Rückkehrprüfungen erklären den Abbruch nicht. Der Production-Build dieses Heads ist in CI nicht abgeschlossen. Diese CI gilt nicht als Abnahme und nicht für einen späteren Head.

Die Preview von `8e8b705d5` ist GitHub-Deployment `8746202895`, Environment Preview, `production_environment=false`, URL https://jetnity-opkocgoao-jetnity-e1b93c82.vercel.app. Die gehostete Bestätigung von B1/B2 bleibt NOT_RUN. Base-A bleibt BLOCKED. Die gehostete Hafenbahn-Zusatzabweichung bleibt offen. Die historische Viator-Timeout-Ursache bleibt ungeklärt.

Dieser Stand hält das CI-Ergebnis von `8e8b705d5` fest. Der Produktcode der Rückkehrkorrektur bleibt unverändert. Ein manueller Re-Run des abgebrochenen Laufs erfolgt nicht. Die Pflicht-CI des neuen Dokumentations-Heads folgt.

Nächster Schritt: Pflicht-CI des neuen Heads, danach unabhängige Exact-Head-TL-Prüfung. Die native gehostete Bestätigung von B1/B2 folgt danach über Work 3. [Vertrag](WORKSPACE_ROUTE_FEASIBILITY_TEIL1.md).

## 22.12.2026 — Route Feasibility, Teil 1, Rückkehrkorrektur selbständig beenden

Gleicher Draft #1356, gleicher Branch `cursor/workspace-route-feasibility-teil1-8f4f`, Basis `ea944781fefcdb2a9492c8d33e11e74301198b5d`. Vorheriger Head `3384841a4741e9aae81880c1d0d63cf8586ecbb3`. Kein Ready, kein Merge, kein Production-Deploy.

Auf `3384841a4` blieb der fokussierte Rückkehrknopf nach Browser-Zurück vollständig sichtbar. Die Rückkehrkorrektur plante danach weiter den nächsten Frame, auch wenn die Rückkehr abgeschlossen war und der Nutzer nichts tat. Ein Ende trat erst durch eine weitere Aktion oder einen anderen Abbruch ein.

Die Korrektur bleibt auf den Rückkehrvorgang begrenzt. Bei gleitender Wiederherstellung hält sie den Knopf, bis die spätere History-Scrollwiederherstellung die Seite bewegt hat und dieser Scroll endet. Danach bestätigt ein Frame, dass der fokussierte Knopf vollständig sichtbar bleibt. Bewegt die Wiederherstellung die Seite nicht, endet die Korrektur, sobald der Scrollabschluss vorliegt, der Knopf sichtbar bleibt und die Seite stehen bleibt. Ohne gleitende Wiederherstellung endet sie, sobald der fokussierte Knopf vollständig sichtbar bleibt und die Seite ruht. Sie endet weiter bei Nutzeraktion, Fokusverlust, neuer Navigation, Reisewechsel und Unmount. `history.scrollRestoration` bleibt `auto`. Smooth-Scrolling bleibt unverändert. Es gibt keine festen Scrollkoordinaten und keine lange Reparaturwartezeit. Tagesbezug, Audit-Ziele, Befundbewertung und gespeicherte Gastdaten bleiben unverändert.

Die Rückkehrprüfung bleibt nach Browser-Zurück ohne Fokus, Nachscrollen oder Zusatzklick. Die Vorbedingung vor Enter bleibt. Zusätzlich gilt: nach der Beobachtung ist die Korrektur beendet, der Knopf bleibt fokussiert und vollständig sichtbar, und die Seite bleibt stehen. Nach Abbruch durch Rad, Taste, Fokusverlust oder Reiseplan zieht keine ausstehende Korrektur die Seite zurück.

Lokal nach dieser Korrektur: Route-Hinweis-Unit und -Browser 19/19 mit Playwright Chromium, darunter B1/B2, das selbständige Ende und die Abbruchfälle. Dieselbe Browsersuite 6/6 mit Chrome 158. Typecheck PASS, gezieltes Lint 0 Fehler, `check:exports` PASS, Production-Build PASS. Native Safari, gehostete Preview des neuen Heads und die übrige Sichtmatrix: NOT_RUN. Base-A bleibt BLOCKED. Die gehostete Hafenbahn-Zusatzabweichung bleibt offen. Die historische Viator-Timeout-Ursache bleibt ungeklärt. CI auf `3384841a4741e9aae81880c1d0d63cf8586ecbb3` gilt nur für diesen vorherigen Head. CI auf dem neuen Head folgt.

Nächster Schritt: Pflicht-CI auf dem neuen Head, danach unabhängige Exact-Head-TL-Prüfung. [Vertrag](WORKSPACE_ROUTE_FEASIBILITY_TEIL1.md).

## 22.12.2026 — Route Feasibility, Teil 1, Tastatur-Vorbedingung der Audit-Rückkehr

Gleicher Draft #1356, gleicher Branch `cursor/workspace-route-feasibility-teil1-8f4f`, Basis `ea944781fefcdb2a9492c8d33e11e74301198b5d`. Vorheriger Head `7893b9cd3c224c689590fe7b3a255aa3b4610628`. Kein Ready, kein Merge, kein Production-Deploy.

CI auf `7893b9cd3c224c689590fe7b3a255aa3b4610628`: Run `50939795362`, Attempt 1, FAILURE. Repository verification: 11357 Tests, 11354 PASS, 1 FAIL, 2 SKIP. Der fehlgeschlagene Test ist `B1/B2: Audit-Rückkehr bleibt sichtbar, auch nach aufgeklappter Route`. Die Prüfung endete vor Enter: `Auditknopf vor Enter teilweise unter der Fensterkante`, `false !== true`, Tastaturweg B2. Typecheck, Lint & Build scheiterte nur wegen dieses Core-Ergebnisses. Die übrigen 12 Checks waren erfolgreich. Die Rückkehrbeobachtung nach Browser-Zurück wurde in diesem Lauf nicht erreicht. Diese CI gilt nicht für den neuen Head.

Auf Chrome 158, derselben Version wie der CI-Runner, setzte der Tastaturweg den fokussierten Auditknopf zuerst teilweise unter die Fensterkante. Im nächsten Frame blendete Chrome den Knopf wieder ganz ein. Die Vorbedingung mass danach die volle Knopfhöhe und brach ab. Lokal mit Playwright Chromium 140 und Chrome 148 blieb dieselbe Vorbedingung grün. Die Rückkehrkorrektur im Produktcode bleibt unverändert. Tagesbezug, Audit-Ziele und Befundbewertung bleiben unverändert.

Der Tastaturweg setzt die teilweise verdeckte Lage jetzt erneut, wenn Chrome den Knopf nach dem ersten Setzen wieder ganz einblendet. Die Rückkehrprüfung nach Browser-Zurück bleibt unverändert streng und repariert nichts.

Lokal nach dieser Korrektur: Route-Hinweis-Unit und -Browser 18/18 mit Playwright Chromium. Dieselbe Browsersuite 5/5 mit Chrome 158. Die B1/B2-Prüfung 10/10 mit Chrome 158. Typecheck PASS, gezieltes Lint 0 Fehler. Native Safari, gehostete Preview des neuen Heads und die übrige Sichtmatrix: NOT_RUN. Base-A bleibt BLOCKED. Die gehostete Hafenbahn-Zusatzabweichung bleibt offen. Die historische Viator-Timeout-Ursache bleibt ungeklärt. CI auf dem neuen Head folgt.

Nächster Schritt: Pflicht-CI auf dem neuen Head, danach unabhängige Exact-Head-TL-Prüfung. [Vertrag](WORKSPACE_ROUTE_FEASIBILITY_TEIL1.md).

## 22.12.2026 — Route Feasibility, Teil 1, Auditknopf nach der Rückkehr vollständig sichtbar

Gleicher Draft #1356, gleicher Branch `cursor/workspace-route-feasibility-teil1-8f4f`, Basis `ea944781fefcdb2a9492c8d33e11e74301198b5d`. Vorheriger Head `1351bdfccfacf21f96d21f0aa01a2be21b1005be`. Kein Ready, kein Merge, kein Production-Deploy.

CI auf `1351bdfccfacf21f96d21f0aa01a2be21b1005be`: Run `50931423215`, Attempt 1, FAILURE. Repository verification: 11357 Tests, 11354 PASS, 1 FAIL, 2 SKIP. Der fehlgeschlagene Test ist `B1/B2: Audit-Rückkehr bleibt sichtbar, auch nach aufgeklappter Route`, Tastaturweg, `59.94 !== 62`. Typecheck, Lint & Build scheiterte nur wegen dieses Core-Ergebnisses. Die übrigen 12 Checks waren erfolgreich. Diese CI gilt nicht für den neuen Head.

Auf `1351bdfcc` blieb der Aufklappzustand erhalten. Der Tastaturweg konnte den Auditknopf vor Enter teilweise unter die Fensterkante legen. Nach Browser-Zurück war der Knopf zuerst vollständig sichtbar und fokussiert. Die spätere Scrollwiederherstellung legte ihn danach wieder teilweise unter die Kante. In der lokalen Gegenprobe lag die sichtbare Höhe vor Enter bei 59,94 von 62 und nach der Rückkehr bei 61,94 von 62. Das ist derselbe Sichtbarkeitsrest wie im CI-Lauf.

Die Rückkehr hält den fokussierten Rückkehrknopf jetzt vollständig im Fenster, auch wenn die spätere Scrollwiederherstellung ihn sonst wieder anschneiden würde. Die Korrektur endet bei einer neuen bewussten Navigation, einem Reisewechsel, Fokusverlust, Unmount oder einer Nutzeraktion. `history.scrollRestoration` bleibt `auto`. Smooth-Scrolling bleibt unverändert. Es gibt keine feste Wartezeit und keine festen Scrollkoordinaten. Tagesbezug, Audit-Ziele und Befundbewertung bleiben unverändert.

Lokal nach dieser Korrektur: Route-Hinweis-Unit und -Browser 18/18, darunter die Rückkehrprüfung mit teilweise verdecktem Tastaturknopf vor Enter und Beobachtung der späteren Scrollphase. Typecheck PASS, gezieltes Lint 0 Fehler, `check:exports` PASS, Production-Build PASS. Native Production, Chrome 148, 1280×960, April-Gastreise mit Originalkennung, 6’038 Bytes, Revision 1: B1 dunkel mit Maus, B1 hell mit Maus, B1 dunkel mit Tastatur und zuvor teilweise verdecktem Knopf sowie B2 dunkel mit Tastatur und zuvor teilweise verdecktem Knopf blieben über die gesamte Rückkehr vollständig sichtbar. Der richtige Tag blieb `day-5`. Gastbytes und Revision unverändert. Der Hafenbahn-Rückweg hielt den Planpunktknopf in diesem lokalen Lauf sichtbar. Die gehostete Zusatzabweichung aus B1.1 ist damit nicht nachgestellt und nicht als behoben gewertet. Native Safari, gehostete Preview des neuen Heads und die übrige Sichtmatrix: NOT_RUN. Base-A bleibt BLOCKED. Die historische Viator-Timeout-Ursache bleibt ungeklärt. CI auf dem neuen Head folgt.

Nächster Schritt: Pflicht-CI auf dem neuen Head, danach unabhängige Exact-Head-TL-Prüfung. [Vertrag](WORKSPACE_ROUTE_FEASIBILITY_TEIL1.md).

## 22.12.2026 — Route Feasibility, Teil 1, sichtbare Audit-Rückkehr

Gleicher Draft #1356, gleicher Branch `cursor/workspace-route-feasibility-teil1-8f4f`, Basis `ea944781fefcdb2a9492c8d33e11e74301198b5d`. Ausgangs-Head `7b0d9504ed1ba3ddf13a014b15b03dfefe11c1ca`. Kein Ready, kein Merge, kein Production-Deploy.

Auf dem Ausgangs-Head blieb der Auditknopf «Reisetag öffnen» nach Browser-Zurück zunächst fokussiert und sichtbar und scrollte danach vollständig aus dem Fenster. Die native Produktionsprüfung mit der April-Gastreise, 6’038 Bytes, Revision 1, zeigte denselben Ablauf: zuerst 20 Hinweise, danach 3 Hinweise, Dokumenthöhe 5’527, der Knopf zuletzt vollständig oberhalb des Fensters. Der direkte Weg mit eingeklappter Route blieb sichtbar. Alleiniges Aufklappen ohne Hafenbahn-Vorlauf reproduzierte denselben Fehler. Der Hafenbahn-Rückweg blieb in diesen lokalen Läufen sichtbar; die gehostete Zusatzabweichung aus B1.1 ist damit nicht nachgestellt und nicht als behoben gewertet.

Die Übersicht merkt sich den Aufklappzustand der Routenhinweise nur für die aktuelle Reise und stellt ihn beim erneuten Einblenden wieder her. Es gibt keine neue Persistenz und keine Änderung gespeicherter Reisen. Tagesbezug, Audit-Ziele und Befundbewertung bleiben unverändert.

Lokal nach der Korrektur: Route-Hinweis-Unit 13/13, Route-Hinweis-Browser 5/5, darunter die neue Rückkehrprüfung über die spätere Scrollphase, Typecheck, gezieltes Lint mit 0 Fehlern, `check:exports`, Production-Build. Native Chrome 148, 1280×960: B1 dunkel mit Maus, B1 hell mit Maus und B1 dunkel mit Tastatur blieben über die gesamte Rückkehr vollständig sichtbar; B2 blieb sichtbar; Gastbytes und Revision unverändert. Der Harness kann die Originalkennung `qa-1356-db467691` nicht mounten. Native Safari, gehostete Preview des neuen Heads und die übrige Sichtmatrix: NOT_RUN. Base-A bleibt BLOCKED. Die historische Viator-Timeout-Ursache bleibt ungeklärt. CI auf dem neuen Head folgt.

Nächster Schritt: Pflicht-CI auf dem neuen Head, danach unabhängige Exact-Head-TL-Prüfung. [Vertrag](WORKSPACE_ROUTE_FEASIBILITY_TEIL1.md).

## 21.12.2026 — Route Feasibility, Teil 1, Tagesbezug der Routenaktion

Gleicher Draft #1356, gleicher Branch `cursor/workspace-route-feasibility-teil1-8f4f`, Basis `ea944781fefcdb2a9492c8d33e11e74301198b5d`. Ausgangs-Head `db467691fe3f5e21ea0e4fb7df518ce67c4198d7`. Kein Ready, kein Merge, kein Production-Deploy.

Der Hinweis «Verbindung offen: Split → Zagreb» nannte im Befundtext den 14. Dezember. Die bestehende Aktion öffnet weiterhin den kanonischen Zieltag `day-5` / 13. Dezember / Split. Die Routekarte zeigt jetzt die aufgelösten gespeicherten Reisetage und benennt den Tag, den die Aktion öffnet. Die Audit-Engine, Ziel-ID, Referenzreihenfolge und gespeicherten Reisedaten bleiben unverändert. Das gespeicherte Ankunftsdatum des Zagreb-Aufenthalts bleibt 13. Dezember und wird nicht als Reisetag der Zagreb-Zuordnung ausgegeben.

Auf dem Ausgangs-Head `db467691fe3f5e21ea0e4fb7df518ce67c4198d7` schlug der neue Regressionstest fehl: sichtbar waren nur «14. Dez.» im Befundtext und die Aktion «Reisetag öffnen». Nach der Korrektur lokal: Route-Hinweis-Unit 13/13, Route-Hinweis-Browser 4/4, Weiss-Mint-Browsersuite 14/14, Typecheck, gezieltes Lint mit 0 Fehlern, `check:exports`. Sichtprüfung im Gast-Harness mit Google Chrome, Hell/Dunkel, 390 px und 320 px bei 200 % Schrift: beide Reisetage und die Aktion «Reisetag 13. Dez. in Split öffnen» bleiben lesbar, kein horizontaler Überlauf. Der geöffnete Plan zeigt Tag 5, 13. Dez. und die Überschrift Split. Native Safari, physische Geräte und die gehostete Preview dieses neuen Heads: NOT_RUN. CI auf dem neuen Head folgt.

Nächster Schritt: Pflicht-CI auf dem neuen Head, danach unabhängige Exact-Head-TL-Prüfung. [Vertrag](WORKSPACE_ROUTE_FEASIBILITY_TEIL1.md).

## 21.12.2026 — Route Feasibility, Teil 1

#1355 ist gemergt. Main-Basis dieses Slices ist `ea944781fefcdb2a9492c8d33e11e74301198b5d`. Draft auf `cursor/workspace-route-feasibility-teil1-8f4f`. Die Karte «Deine Route» zeigt vorhandene Audit-Hinweise zu Verbindungen und Zeitangaben. Keine neue Machbarkeits-Engine, kein Ready, kein Merge, kein Production-Deploy. Speicherinstallation NO-GO. Unterkunftspreise bleiben deaktiviert.

Lokal geprüft: Route-Hinweis-Unit 10/10, Route-Hinweis-Browser 3/3, Audit-Browser 1/1, Premium-B 5/5, Kostenregressionen, Typecheck, Lint (0 Fehler), Hygiene-Checks, Production-Build. Sichtprüfung im Gast-Harness mit Google Chrome 148, Hell/Dunkel, 320/390/1280, 100/200 % Schrift, eingeklappt, aufgeklappt und nach Navigation/Rückkehr. Native Safari und physische Geräte: NOT_RUN.

CI auf Head `d1a2db28c8cb6e46fb74df8b645d6346bf7719a4`: Run 50860515897, Attempt 1, FAIL. Repository verification und der Pflichtjob Typecheck, Lint & Build scheiterten an `light workspace uses white chrome and mint surfaces while green content stays unchanged`. Die neue Routenaktion «Reisetag öffnen» hatte eine andere Textfarbe als dieselbe sichtbare Beschriftung in «Als Nächstes». Die Prüfung vergleicht Farbpaare über diesen Text. Die Aktion nutzt jetzt dieselbe `text-ink-700`-Farbe und bleibt unterstrichen. Danach lokal: Weiss-Mint-Browsersuite 14/14, Route-Hinweis-Unit und -Browser 13/13. Gemessen: Hell 6,78:1, Dunkel 9,60:1, Zielhöhe 44 px. CI auf dem neuen Head folgt.

Nächster Schritt: unabhängige Exact-Head-TL-Prüfung. [Vertrag](WORKSPACE_ROUTE_FEASIBILITY_TEIL1.md).

## 20.12.2026 — True Trip Cost V2, Teil 1

Draft auf `feat/true-trip-cost-v2-teil1`, Basis `975e3ad2bf7c8ca8d683dbf1c58de13d6cc95bd8`. Die Kostenkarte zeigt erfasste Kosten, Preisabdeckung, den rechnerischen Budgetunterschied und eine Aufschlüsselung nach Art. `kostenbild()` und `preisLesen()` bleiben die gemeinsame Preislesung. Unterkunftspreise bleiben deaktiviert. Kein Ready, kein Merge, kein Production-Deploy. Speicherinstallation NO-GO.

Lokal geprüft: gezielte Kosten- und Unterkunftstests 54/54, Premium-B-Browsermatrix 5/5, Typecheck, Lint (0 Fehler), `check:dead`, `check:exports`, `check:deps`, `check:api-schutz`, `check:schema-bezug`, `check:setup:ci`, `check:operating-mode`, Production-Build. Sichtprüfung im Gast-Harness mit Google Chrome 148, 320/390/1280, Hell/Dunkel, 200 % Schrift und niedriger Desktop-Höhe. `next dev` hydriert die Gastseite wegen CSP ohne `unsafe-eval` nicht. Native Safari und Playwright WebKit: NOT_RUN. CI folgt auf dem Draft-Head.

Nächster Schritt: unabhängige Exact-Head-TL-Prüfung. [Vertrag](WORKSPACE_TRUE_TRIP_COST_V2_TEIL1.md).

## 06.12.2026 — Hauptplan 110, isolierter synthetischer Positivpfad

Gleicher Branch `official-truth-throughput-dev-install-protection-20261203`, gleicher Draft #1335. Kein neuer PR. Kein Ready, kein Merge, kein Deploy. Forschungszähler 1'358 unverändert. RESEARCH_ONLY. Release 2 HOLD. Schritt 3 gesperrt. Dev-Installation NO-GO.

Ausgang war Exact-Head `9ed697a0cbc2e8071a5ae68dadd7c44933b32531`, CI #5116, 12/12. A, C und D bleiben PASS. Der echte Sollpin `f7bbbb519140a02b070f0474efbd2e01a541c4ee241a510bf470f77e1a7fa5ad` bleibt in allen vier Prüfern. Die Prüferdateien, Dateipins und beide SQL-Installer sind bytegleich. Keine Session-Einstellung und kein Aufruferwert ersetzt den Sollpin.

Der negative Vergleich des synthetischen Gesamtpakets gegen diesen echten Sollpin bleibt `candidate_identity_mismatch`, Exit 2, `synthetic=true`, `workOriginalProof=false`. Der positive Work-förmige Pfad liegt nur in temporären Testkopien, deren Sollwert `c217f1b577d8055e1defd1ecc92173f7e63bc95d0056072fb2682f394e432319` ist. Dort ist das unveränderte synthetische Paket `technical_candidate_not_authorized`, `legal=NOT_RUN`, `approvalPin=null`, `authorizedPinCount=0`. Der synthetische Runner dieser Kopie endet mit Exit 0, `synthetic=true` und `workOriginalProof=false`. Die 112 Mutationen des kleinen Pakets bleiben gegen den echten Prüfer. Die 1'982 Mutationen des grossen Pakets laufen zusätzlich gegen diesen gültigen synthetischen Ausgangsvertrag, mit gleicher Diagnose in JavaScript, Python und SQL. Keine privaten Originale wurden erneut gelesen.

R13 bleibt `wien-local` / `PARTIAL_HOLD`. R14 bleibt Empfehlung im Bereich `header-einreise-sktv4d` / `PARTIAL_HOLD`. K4 HOLD. `legal=NOT_RUN`. `approvalPin=null`. Autorisierte Regelpins bleiben 0.

Isoliertes PostgreSQL 17.12, `lib/readiness/official-truth-v3-throughput-read-contract-a-1.test.ts`: 3/3.

**Nächster Schritt:** Pflicht-CI auf dem neuen Exact-Head. Danach das unabhängige Exact-Head-Review. Kein weiterer echter Work-Messlauf ohne separaten Auftrag.

## 06.12.2026 — Hauptplan 109, technischer Sollpin

Gleicher Branch `official-truth-throughput-dev-install-protection-20261203`, gleicher Draft #1335. Kein neuer PR. Kein Ready, kein Merge, kein Deploy. Forschungszähler 1'358 unverändert. RESEARCH_ONLY. Release 2 HOLD. Schritt 3 gesperrt. Dev-Installation NO-GO.

Ausgang war Exact-Head `976cf107a9043e532a726f278d2e70d0379913b6`, CI #5113, 12/12. A–D waren PASS. Der Product Owner hat die technische Sollpin-Einbindung freigegeben. `WORK_CANDIDATE_PACKAGE_SHA256` ist `f7bbbb519140a02b070f0474efbd2e01a541c4ee241a510bf470f77e1a7fa5ad` in JavaScript, Python und beiden SQL-Installern. Das ist die kanonische Identität des Kandidatenobjekts, nicht der SHA-256 der Work-Datei `48c1d0d55fa7e6e4cb3e81e8969ef921c9c60e44b39aa3adb09025132782be55`. Eine abweichende Identität ist `candidate_identity_mismatch`. Eine Übereinstimmung bleibt `technical_candidate_not_authorized`, `legal=NOT_RUN`, `approvalPin=null`, `authorizedPinCount=0`. Eine Session-Einstellung ersetzt den Sollpin nicht. Der synthetische Gesamtpaket-Hash bleibt ein eigener Wert und ist kein Treffer gegen den Sollpin. Keine privaten Originale wurden erneut gelesen.

R13 bleibt `wien-local` / `PARTIAL_HOLD`. R14 bleibt Empfehlung im Bereich `header-einreise-sktv4d` / `PARTIAL_HOLD`. K4 HOLD.

Isoliertes PostgreSQL 17.12, `lib/readiness/official-truth-v3-throughput-read-contract-a-1.test.ts`: 3/3. Die 2'094 Mutationsfälle je Prüfer bleiben.

`binding-check.mjs` 39'132 Bytes, SHA-256 `2fe6a5da117c164d8e50076a3eb12d0e45b8f55492d506918436397817ed8563`. `verify-binding-candidate.mjs` bleibt 10'372 Bytes, SHA-256 `b421913668948b4bed0f6a2deb0c970b28cdf2629157f1c5b865eefebc6dea19`. `verify-binding-candidate.py` 21'865 Bytes, SHA-256 `91c1bf739732e8fef1a692f7e03e97ad358cdea027e7f60f9541be492c1aaa17`. `install.sql` 192'139 Bytes, SHA-256 `f69a8c87db028f36fca2cc0f324140bd8311439747ff9f2ab704c5a0c9a4e021`, endet mit `ROLLBACK`. `install-commit.sql` 192'176 Bytes, SHA-256 `93039acc62ba53ca1740229fd05d77c3169daad6dbc5d2d55c230b692d44efd7`, endet mit `COMMIT` und ist nicht ausgeführt. `checker-file-pins.json` 320 Bytes, SHA-256 `4823f02698accfd9ffe3a3df7db14ad1ae213eddaec7434848dde5718db001a7`.

Der freigegebene Head dieses Commits steht nicht im Commit. Das TL-Manifest setzt der Technical Lead danach.

**Nächster Schritt:** Pflicht-CI auf dem neuen Exact-Head. Hauptplan 110 übernimmt das unabhängige Exact-Head-Review. Kein weiterer echter Work-Messlauf ohne separaten Auftrag.

## 05.12.2026 — Hauptplan 109, Prüferintegrität vor dem Import

Gleicher Branch `official-truth-throughput-dev-install-protection-20261203`, gleicher Draft #1335. Kein neuer PR. Kein Ready, kein Merge, kein Deploy. Forschungszähler 1'358 unverändert. RESEARCH_ONLY. Release 2 HOLD. Schritt 3 gesperrt. Dev-Installation NO-GO.

Ausgang war Exact-Head `31fd1426d44f6a6c13ea6261728d6a2b760e88fc`, CI #5111 Attempt 2, 12/12. A, B und D bleiben. `verify-binding-precheck.mjs` prüft die drei fest benannten Prüferdateien gegen den TL-Pin, bevor `verify-binding-candidate.mjs` startet. Der Runner importiert `binding-check.mjs` erst nach derselben Prüfung. Die Dateiliste steht im Runner und im Vorabcheck, nicht in der ungeprüften Datei. Der Head ist der Checkout, in dem die ausgeführten Prüfer liegen. Eine manipulierte Kopie, die beim Import eine Markierung schreiben würde, endet mit Exit 2, und die Markierung entsteht nicht.

`WORK_CANDIDATE_PACKAGE_SHA256` bleibt null. R13 bleibt `wien-local` / `PARTIAL_HOLD`. R14 bleibt Empfehlung im Bereich `header-einreise-sktv4d` / `PARTIAL_HOLD`. K4 HOLD. `legal=NOT_RUN`. `approvalPin=null`.

Isoliertes PostgreSQL 17.12, `lib/readiness/official-truth-v3-throughput-read-contract-a-1.test.ts`: 3/3.

`binding-check.mjs` bleibt 39'327 Bytes, SHA-256 `b0cc08c5ad27d4f1241f96d1067d2f3cd7e9d95842a72c49a26ca15fec6ff6f9`. `verify-binding-candidate.mjs` 10'372 Bytes, SHA-256 `b421913668948b4bed0f6a2deb0c970b28cdf2629157f1c5b865eefebc6dea19`. `verify-binding-candidate.py` bleibt 22'151 Bytes, SHA-256 `47ce5028b21e64e816bd3020aa31ce32e252f451cb7682d4535648d6dc879686`. `install.sql` bleibt 193'210 Bytes, SHA-256 `55247159190d2c4fd83bbaaa0a4fc1255edd995eeea850af3b49d8393ae095d0`. `install-commit.sql` bleibt 193'247 Bytes, SHA-256 `b372514ace0d454ef07baf92431863d78206385b6d03e15c311890d8e967abc9`.

**Nächster Schritt:** Pflicht-CI auf dem neuen Exact-Head. Danach unabhängiges Exact-Head-Review.

## 05.12.2026 — Hauptplan 109, Parität ohne Scan-Ausnahme

Gleicher Branch `official-truth-throughput-dev-install-protection-20261203`, gleicher Draft #1335. Kein neuer PR. Kein Ready, kein Merge, kein Deploy. Forschungszähler 1'358 unverändert. RESEARCH_ONLY. Release 2 HOLD. Schritt 3 gesperrt. Dev-Installation NO-GO.

Ausgang war Exact-Head `0c6626d6f55ebbcd31caa2b6e479d576f8603958`, CI #5107, 12/12. A und D bleiben. Die 4'000-Byte-Ausnahme für doppelte JSON-Schlüssel ist aus beiden SQL-Installern entfernt. PostgreSQL prüft doppelte Schlüssel über `json` und die dekodierte Schlüsselidentität, auch bei grossen Paketen und auch wenn die disposable Testeinstellung gesetzt ist. Die 2'094 Mutationsfälle je Prüfer bleiben.

Python bindet die Katalogmetadaten wie JavaScript: Quelle, SQL-Abrufzeit, Ausgabe, Bytezahl und SHA-256. Die Gegenproben verwenden die echten Katalogwerte von K5-01 und keine privaten Originaldateien. Fehlende, unlesbare und veränderte Prüferdateien enden auf einer temporären Kopie mit Exit 2. Der Nachweis ändert die Originaldateien und das TL-Manifest nicht.

`WORK_CANDIDATE_PACKAGE_SHA256` bleibt null. R13 bleibt `wien-local` / `PARTIAL_HOLD`. R14 bleibt Empfehlung im Bereich `header-einreise-sktv4d` / `PARTIAL_HOLD`. K4 HOLD. `legal=NOT_RUN`. `approvalPin=null`.

Isoliertes PostgreSQL 17.12, `lib/readiness/official-truth-v3-throughput-read-contract-a-1.test.ts`: 3/3.

`binding-check.mjs` 39'327 Bytes, SHA-256 `b0cc08c5ad27d4f1241f96d1067d2f3cd7e9d95842a72c49a26ca15fec6ff6f9`. `verify-binding-candidate.mjs` 9'837 Bytes, SHA-256 `75991b0624fdf866f898430e4dc8195e29afe807770b8ce7399800bd7d9eefb3`. `verify-binding-candidate.py` 22'151 Bytes, SHA-256 `47ce5028b21e64e816bd3020aa31ce32e252f451cb7682d4535648d6dc879686`. `install.sql` 193'210 Bytes, SHA-256 `55247159190d2c4fd83bbaaa0a4fc1255edd995eeea850af3b49d8393ae095d0`, endet mit `ROLLBACK`. `install-commit.sql` 193'247 Bytes, SHA-256 `b372514ace0d454ef07baf92431863d78206385b6d03e15c311890d8e967abc9`, endet mit `COMMIT` und ist nicht ausgeführt. `passage-contract.mjs` bleibt 50'904 Bytes, SHA-256 `13cd7516c5d1cbf31c30945b0917355d4d92a573b10a8b0b5c5de47b208ccc86`.

**Nächster Schritt:** Pflicht-CI auf dem neuen Exact-Head. Danach unabhängiges Exact-Head-Review.

## 05.12.2026 — Hauptplan 109, Messnachweis und Dreifach-Parität

Gleicher Branch `official-truth-throughput-dev-install-protection-20261203`, gleicher Draft #1335. Kein neuer PR. Kein Ready, kein Merge, kein Deploy. Forschungszähler 1'358 unverändert. RESEARCH_ONLY. Release 2 HOLD. Schritt 3 gesperrt. Dev-Installation NO-GO.

Ausgang war Exact-Head `e9ec0d3697752f22a07220b9fee90b2935a121bc`, CI #5101, 12/12. Der Technical Lead hat CHANGES REQUIRED gesetzt. Die bestandenen JavaScript-Bereiche bleiben die Referenz.

Ein technischer Messnachweis und die TL-Autorisierung sind getrennt. Exit 0 ist der vollständige Messnachweis. `workOriginalProof` wird nur ohne synthetischen Modus gesetzt, wenn die fünf Originale, 6'924'758 Bytes, 45 Teilbelege, 16 Regeln, 109 Zuordnungen, Integrität, Prüfer und Manifest stimmen. `candidate_identity_unbound` bleibt, solange `WORK_CANDIDATE_PACKAGE_SHA256` null ist. Der gemessene kanonische Hash steht in `measuredCandidateSha256`, der Sollpin in `expectedCandidatePin` und ist null. Ein synthetischer Lauf setzt `workOriginalProof` auf false. `legal=NOT_RUN`. `approvalPin=null`.

JavaScript, SQL und Python erhalten dieselben Diagnosen für 56 Wertmutationen und 56 Typmutationen des kleinen Pakets sowie 991 Wertmutationen und 991 Typmutationen des synthetischen Gesamtpakets. Ein `point` als JSON-Zahl ist `contract_field_mismatch`. SQL prüft die JSON-Typen vor der Textumwandlung, einschliesslich SHA-256-Form. Der lokale Pin-Gate unterscheidet leere, unvollständige, zusätzliche, veränderte, fehlende und ungültige Pin-Dateien sowie fehlendes Manifest, falschen Manifest-Digest und falschen Head. Für disposable Testläufe über 4'000 Byte entfällt nur der Zeichenscan auf doppelte Schlüssel; die kleinen Gegenproben mit Unicode-Doppelkeys bleiben im Scan.

`install.sql` vergleicht einen späteren Work-Pin über denselben Zweig. Der eingebettete Work-Pin bleibt null. Ein ausdrücklich synthetischer Testpin zeigt korrekten Pin, falschen Pin, fehlenden Pin und ein manipuliertes Paket. R13 bleibt `wien-local` / `PARTIAL_HOLD`. R14 bleibt Empfehlung im Bereich `header-einreise-sktv4d` / `PARTIAL_HOLD`. K4 HOLD.

Isoliertes PostgreSQL 17.12, `lib/readiness/official-truth-v3-throughput-read-contract-a-1.test.ts`: 3/3. Keine privaten Originale.

`binding-check.mjs` 39'327 Bytes, SHA-256 `b0cc08c5ad27d4f1241f96d1067d2f3cd7e9d95842a72c49a26ca15fec6ff6f9`. `verify-binding-candidate.mjs` 8'847 Bytes, SHA-256 `4b9dbf11f7fcb26eb6b735f62e023c4255fd035e8d2c12e9af012c1ad0f522c6`. `verify-binding-candidate.py` 20'200 Bytes, SHA-256 `9252ee8d106492c578b706b011cb30de6d90e25f68a4c56af6ad8c6d6de3dc1f`. `install.sql` 194'299 Bytes, SHA-256 `576a789b33b9828ddedc7f1cd44a34cf1859bd28dd13ed9f86f594c3f7cc8fea`, endet mit `ROLLBACK`. `install-commit.sql` 194'336 Bytes, SHA-256 `110a293f44d2b842776588bb4f37392ebf37d836be30e830aeb8d86114f7c822`, endet mit `COMMIT` und ist nicht ausgeführt. `passage-contract.mjs` bleibt 50'904 Bytes, SHA-256 `13cd7516c5d1cbf31c30945b0917355d4d92a573b10a8b0b5c5de47b208ccc86`.

BG1, Serveridentität, interne Speicherreserve, Backup und Zusatzkostenfreiheit bleiben eigenständige offene Gates.

**Nächster Schritt:** Pflicht-CI auf dem neuen Exact-Head. Danach unabhängiges Exact-Head-Review. Die echten Sollpins setzt der Technical Lead. Der freigegebene Head steht im lokalen TL-Manifest, nicht in diesem Commit.

## 04.12.2026 — Hauptplan 109, abschliessende TL-Pflichtkorrekturen

Gleicher Branch `official-truth-throughput-dev-install-protection-20261203`, gleicher Draft #1335. Kein neuer PR. Kein Ready, kein Merge, kein Deploy. Forschungszähler 1'358 unverändert. RESEARCH_ONLY. Release 2 HOLD. Schritt 3 gesperrt. Dev-Installation NO-GO.

Ausgang war Exact-Head `dacbdbe8a25cf9f926a64a1b7124058526c0dd79`, CI #5096, 12/12. Die bestandenen JavaScript-Bereiche bleiben: 15 bisherige Negativfälle, 10 Feldmanipulationen, 56 Mutationen des kleinen Pakets, 991 Mutationen des synthetischen Gesamtpakets, drei synthetische Positivfälle.

Python prüft jetzt die vollständige Originalbytezahl und den Original-SHA-256 gegen den Vertrag, nicht nur die Passagenmessung. Ein geändertes Originalbyte ausserhalb sämtlicher Passagen ist in JavaScript, SQL und Python `original_changed`. SQL prüft `jsonb_typeof` vor jedem Zahlen-Cast. Ein Zahlenstring ist `contract_field_mismatch`. Doppelte JSON-Schlüssel werden über die dekodierte Identität abgewiesen, auch wenn ein Schlüssel Unicode-escaped ist. Die Feldmutationen laufen in allen drei Prüfern.

Der lokale Nachweis verlangt vor dem Prüfer genau die drei ausgeführten Dateien `binding-check.mjs`, `verify-binding-candidate.mjs` und `verify-binding-candidate.py`. Eine leere, unvollständige, zusätzliche oder veränderte Pin-Liste ist kein Treffer. `OFFICIAL_TRUTH_CHECKER_DIR` wählt keine Ersatzdateien. Der freigegebene Head und die Prüfsumme von `checker-file-pins.json` stehen nur im lokalen TL-Manifest `OFFICIAL_TRUTH_TL_MANIFEST`. Der Commit bindet seine eigene SHA nicht. Ein synthetischer Lauf ist im Ergebnis `synthetic` und setzt `workOriginalProof` auf false. Exit 0 ist der synthetische Gesamtpfad mit passendem Manifest. Exit 2 ist eine Abweichung. Exit 3 ist `NOT_RUN`.

`compareCandidatePin` ist der gemeinsame Vergleich. `WORK_CANDIDATE_PACKAGE_SHA256` bleibt null. Die echten 45 Teilbelege, 16 Regelpositionen und 109 Zuordnungen bleiben Kandidaten. R13 bleibt `wien-local` / `PARTIAL_HOLD`. R14 bleibt Empfehlung im Bereich `header-einreise-sktv4d` / `PARTIAL_HOLD`. K4 HOLD. `legal=NOT_RUN`. `approvalPin=null`.

Isoliertes PostgreSQL 17.12, `lib/readiness/official-truth-v3-throughput-read-contract-a-1.test.ts`: 3/3. Die neuen Gegenproben sind enthalten. Keine privaten Originale. Der erste Push `5df1e2cbf` ist nicht der Abnahme-Head: CI #5098 ist an der Typprüfung der Feldmutation gescheitert, weil Paragraph als `null` und leere Listen als leere Tupel inferiert wurden. Die Fixture ist jetzt `BindingPackage`.

`binding-check.mjs` 38'054 Bytes, SHA-256 `d2a5f1f9e2134023d70a1856a9cce022cc57488d8d3619bccea4044cae3421a1`. `verify-binding-candidate.mjs` 7'677 Bytes, SHA-256 `8c8d2c57842f9fbbeaca8c183ed71c72edbbff461462e33d710e679ef50e3d9e`. `verify-binding-candidate.py` 13'560 Bytes, SHA-256 `11f98906c80572b55599f6bba1c7d598b3d01d6e81ed6a0bdab2ae18e72da713`. `install.sql` 188'099 Bytes, SHA-256 `81a8b6b88449d498dbfa09fa50143dea944c452b74c26caad51b608862a199ac`, endet mit `ROLLBACK`. `install-commit.sql` 188'136 Bytes, SHA-256 `6d4dbbde852de9e333f299072823abd193a66e5d805e4aa9d5e236ea6013d701`, endet mit `COMMIT` und ist nicht ausgeführt. `passage-contract.mjs` bleibt 50'904 Bytes, SHA-256 `13cd7516c5d1cbf31c30945b0917355d4d92a573b10a8b0b5c5de47b208ccc86`.

BG1, Serveridentität, interne Speicherreserve, Backup und Zusatzkostenfreiheit bleiben eigenständige offene Gates. Keine Kosten, keine Überwachung.

**Nächster Schritt:** Pflicht-CI auf dem neuen Exact-Head. Danach unabhängiges Exact-Head-Review. Die echten Sollpins und `WORK_CANDIDATE_PACKAGE_SHA256` setzt der Technical Lead. Der freigegebene Head steht im lokalen TL-Manifest, nicht in diesem Commit.

## 04.12.2026 — Hauptplan 109, vollständige Vertragsidentität

Gleicher Branch `official-truth-throughput-dev-install-protection-20261203`, gleicher Draft #1335. Kein neuer PR. Kein Ready, kein Merge, kein Deploy. Forschungszähler 1'358 unverändert. RESEARCH_ONLY. Release 2 HOLD. Schritt 3 gesperrt. Dev-Installation NO-GO.

Ausgang war Exact-Head `53e5a635898de105d884c88d36a847989c0d519a`, CI #5091, 12/12. Die Prüfsumme bindet jetzt den vollständigen kanonischen Vertrag, nicht mehr eine Auswahl von Feldern. Unbekannte Felder, fehlende Pflichtfelder, falsche Typen und doppelte JSON-Schlüssel werden abgewiesen. Evidence-ID, Abschnitt, Paragraph, Rechtsstand, Archivabrufzeit, Fristen, Bedingungen, Ausnahmen, Geltungsbereich, Modalität und Vollständigkeit liegen in der Bindung.

`WORK_CANDIDATE_PACKAGE_SHA256` bleibt null. Ein isoliertes synthetisches Gesamtpaket mit 5 Originalen, 16 Regeln, 45 Teilbelegen und 109 Zuordnungen weist denselben Prüfpfad nach. Seine Prüfsumme ist `c217f1b577d8055e1defd1ecc92173f7e63bc95d0056072fb2682f394e432319`. Das ist kein Original-Pin. R13 bleibt `wien-local` / `PARTIAL_HOLD`. R14 bleibt Empfehlung im Bereich `header-einreise-sktv4d` / `PARTIAL_HOLD`.

Der lokale Nachweis vergleicht den ausgecheckten Git-Head und die Prüferdateien mit `checker-file-pins.json`. `exactHead` darin ist null, bis der Technical Lead ihn festlegt. Exit 0 nur beim vollständigen Work-Nachweis. Exit 2 bei Abweichungen. Exit 3 bei `NOT_RUN`. Python prüft den vollständigen Vertrag unabhängig.

Isoliertes PostgreSQL 17.12, `lib/readiness/official-truth-v3-throughput-read-contract-a-1.test.ts`: 3/3. Die bisherigen Negativfälle, die zehn Feldmanipulationen, der synthetische Work-Positivfall und die Exit-Codes sind enthalten.

`binding-check.mjs` 36'420 Bytes, SHA-256 `01bb89a982ce90c55bb46920c036a54f4f6d316f2465cf41b1302b680156bc55`. `verify-binding-candidate.mjs` 6'902 Bytes, SHA-256 `83efe9aa80c87a4aa6d34f6d5fa76133ecfbd4e8dc6112d9a854b156420a3574`. `verify-binding-candidate.py` 12'770 Bytes, SHA-256 `7381a01218682e91d3ec7716e397ae639fc26432e3894ea6fb84bbb133fc8c8f`. `install.sql` 187'215 Bytes, SHA-256 `d92e3f28750a45261f915fc82cdf0b5d7ed0663b59b342bcb1789c676628b6dd`, endet mit `ROLLBACK`. `install-commit.sql` 187'252 Bytes, SHA-256 `caeef81758b2ccce6427bc72960062f0a5d7d2fdd099a045a81ccb76f201104c`, endet mit `COMMIT` und ist nicht ausgeführt.

K4 HOLD. `legal=NOT_RUN`. `approvalPin=null`. BG1, Serveridentität, Speicherreserve, Backup und Zusatzkosten bleiben offen.

**Nächster Schritt:** Pflicht-CI auf dem neuen Exact-Head. Danach unabhängiges Exact-Head-Review. Die echten 45 Teilbelege, 16 Regeln, 109 Zuordnungen und `WORK_CANDIDATE_PACKAGE_SHA256` setzt der Technical Lead anhand des Work-Berichts.

## 04.12.2026 — Hauptplan 109, TL-Pflichtkorrekturen Binding-Checker

Gleicher Branch `official-truth-throughput-dev-install-protection-20261203`, gleicher Draft #1335. Kein neuer PR. Kein Ready, kein Merge, kein Deploy. Forschungszähler 1'358 unverändert. RESEARCH_ONLY. Release 2 HOLD. Schritt 3 gesperrt. Dev-Installation NO-GO.

Ausgang war Exact-Head `cc1e70b7ed67c070146a2244f2df537bad42978c`, CI #5090, 12/12. Der Technical Lead hat CHANGES REQUIRED gesetzt. Der Work-Nachweis verlangt jetzt ein festes Kandidatenmanifest, nicht nur Mengenangaben. `proofMode` ist Pflicht. Das Weglassen von `inventory` ist keine Umgehung. Das Manifest bleibt `CANDIDATE_ONLY`. `WORK_CANDIDATE_PACKAGE_SHA256` ist null, bis der Technical Lead die Prüfsumme festlegt. Sie wird nicht aus dem vorgelegten Paket übernommen. Echte Sollpins bleiben 0.

Leeres Paket, negative Positionen, Null-Byte-Passagen, fehlende Teilbelege, doppelte erforderliche Teilbelege, veränderte Geltungsbereiche, eine auf alle Passherkünfte ausgeweitete R14 und eine kurze oder lange R13-/R14-ID erzeugen keinen technischen Treffer. Die kanonischen IDs sind `k5_03_ortstaxe_sentence` (Bereich `wien-local`) und `k6_01_minor_consent_passage` (Bereich `header-einreise-sktv4d`, Empfehlung). Beide bleiben `PARTIAL_HOLD`. Bytebereiche erfüllen `0 ≤ Start < Ende ≤ Originalbytezahl`. JavaScript und PostgreSQL liefern dieselben Gründe.

`verify-binding-candidate.mjs` beendet den echten Work-Lauf nur mit Exit 0, wenn `packageGap` exakt `technical_candidate_not_authorized` ist und die fünf Originale, 45 Digests, 109 Zuordnungen, 16 Regeln, die Engine-Parität, die Integrität, der Exact-Head, die Prüfer-Digests, die Paketidentität und `authorizedPinCount=0` gleichzeitig stimmen. Ein synthetischer Treffer und übereinstimmende negative Messungen enden mit Exit 2. Ohne Archiv ist das Ergebnis `NOT_RUN binding_candidate_not_mounted` mit Exit 3. Python prüft die Bindungen und Bereichsgrenzen unabhängig.

Isoliertes PostgreSQL 17.12, `lib/readiness/official-truth-v3-throughput-read-contract-a-1.test.ts`: 3/3. Die acht neuen Negativfälle und der lokale Fehlpaket-Lauf sind enthalten. Keine privaten Originale.

`binding-check.mjs` 29'587 Bytes, SHA-256 `8f1537ca387035914d204b4e0be8cc395528c10901930004ad5009f997fcda99`. `verify-binding-candidate.mjs` 5'746 Bytes, SHA-256 `3bf597a5811261b6cb81502c1cf6276f8a4a93b0f1755d9ecdd7f7deca9334a9`. `verify-binding-candidate.py` 9'344 Bytes, SHA-256 `41c8951168d22d276e5dd9d9913f3c9523c166ded544b6ac663bb3abd7ac89cd`. `install.sql` 179'348 Bytes, SHA-256 `9ca1ce28bc6ebb54ef35ac2663a13e407a52371065046b8d199987be09a91721`, endet mit `ROLLBACK`. `install-commit.sql` 179'385 Bytes, SHA-256 `c8fa5d0ea6abda92232468b04d5170b50df9465d07384778e5d86d73b9a1875f`, endet mit `COMMIT` und ist nicht ausgeführt.

K4 HOLD. `legal=NOT_RUN`. `approvalPin=null`. Kapazität, BG1, Serveridentität, Backup und Zusatzkosten bleiben offen.

**Nächster Schritt:** Pflicht-CI auf dem neuen Exact-Head. Danach unabhängiges Exact-Head-Review. Der Work-Originalnachweis erst nach TL-Freigabe und nach Festlegung der Kandidatenpaket-Prüfsumme.

## 03.12.2026 — Hauptplan 109, vollständiger Binding-Checker

Gleicher Branch `official-truth-throughput-dev-install-protection-20261203`, gleicher Draft #1335. Kein neuer PR. Kein Ready, kein Merge, kein Deploy, keine Migration, keine Dev- oder Production-Schreibvorgänge. Forschungszähler 1'358 unverändert. RESEARCH_ONLY. Release 2 HOLD. Schritt 3 bleibt gesperrt. Dev-Installation NO-GO.

Ausgang war Exact-Head `3125fbaaa175dc7da8d6dca8666ef7ea21296d1e`. Der Vertrag bleibt `passage-binding-v1`. Es sind keine echten Sollpins autorisiert. `authorizedPinCount` bleibt 0. K4 bleibt HOLD. `legal=NOT_RUN`, `approvalPin=null`.

Zwei Betriebsarten. Die Kandidatenprüfung rechnet Bytezahl und SHA-256 aus den rohen Originalbytes neu und antwortet bei einem technischen Treffer mit `technical_candidate_not_authorized`. Das ist keine Autorisierung. Die autorisierte Prüfung verwendet nur den eingebetteten Vertrag. Der einzige eingebettete Vertrag ist synthetisch. K5 und K6 bleiben `passage_binding_open`. JavaScript und PostgreSQL prüfen dieselben Felder. Vom Aufrufer gelieferte Hashes sind keine Sollwerte.

Die fünf Originalpins K5-01, K5-02, K5-03, K6-01 und K6-02 summieren sich auf 6'924'758 Bytes. Ein vollständiges Work-Paket hat 16 Regelpositionen, 45 Teilbelege und 109 Zuordnungen. R13 bleibt `PARTIAL_HOLD` und `wien-local`. R14 bleibt `PARTIAL_HOLD` und `recommendation`. Annex VII: P40 `[4335092, 4335398)`, P41 `[4335497, 4336119)`, P42 `[4336218, 4336564)`. Eine Verschiebung um 1'656 Bytes ist `crlf_normalization_refused`. Die Archivabrufzeit behält die Sekundenbruchteile. Der SQL-Pin bleibt sekundengenau. Die Abschneidung wird geprüft, die beiden Felder werden nicht zusammengelegt.

`verify-binding-candidate.mjs` und `verify-binding-candidate.py` lesen später ohne Datenbank und ohne Netzwerk. Ohne Archiv und ohne Kandidatenpaket ist das Ergebnis `NOT_RUN binding_candidate_not_mounted`. Diese Sitzung hat keine privaten Originale gelesen. Work startet den Nachweis erst nach unabhängiger TL-Abnahme dieses Heads.

Isoliertes PostgreSQL 17.12, `lib/readiness/official-truth-v3-throughput-read-contract-a-1.test.ts`: 3/3. Die neuen synthetischen Positiv- und Negativfälle sind in JavaScript und SQL gleich.

`binding-check.mjs` 22'143 Bytes, SHA-256 `a8c7280e3fce93d51f0186611fe9c701c7174ece5c6813fd73ddc83187c7d427`. `verify-binding-candidate.mjs` 4'752 Bytes, SHA-256 `f5bc36155bfb3d3bb30e89c997346d583565af038547863e989fa7000112a6de`. `verify-binding-candidate.py` 4'445 Bytes, SHA-256 `8bb15f81098731c84b8084f8245a76e7583d63e3f90a0fe9535574649b614a9f`. `passage-contract.mjs` 50'792 Bytes, SHA-256 `f8b944e6096f0e3c128d1c2be9015b05d834c130a87901324d9071b7e5630c92`. `install.sql` 170'199 Bytes, SHA-256 `9a50964615d311e6b95761f25a81c57946525ea10176cf41470907810e7a2d09`, endet mit `ROLLBACK`. `install-commit.sql` 170'236 Bytes, SHA-256 `38b7dd8e91b1603b67e336b0530f587afaaf17eed10c7ca5d5193987a2597758`, endet mit `COMMIT` und ist nicht ausgeführt.

Kapazität, BG1-Nachfolger, Sollpins, Serveridentität, Backup und Zusatzkostenfreiheit bleiben offen. `hostedTargetAllowed=false`. `DEV_SERVER_IDENTITY=STOP`. Die interne 256-MiB-Grenze bleibt.

**Nächster Schritt:** Pflicht-CI auf dem neuen Exact-Head. Danach unabhängiges Exact-Head-Review. Work führt den Originalnachweis erst danach aus.

## 03.12.2026 — Hauptplan 109, Methodenwechsel Passagenvertrag

Gleicher Branch `official-truth-throughput-dev-install-protection-20261203`, gleicher Draft #1335. Kein neuer PR. Kein Ready, kein Merge, kein Deploy, keine Migration, keine Dev- oder Production-Schreibvorgänge. Forschungszähler 1'358 unverändert. RESEARCH_ONLY. Release 2 HOLD. Schritt 3 bleibt gesperrt. Dev-Installation NO-GO.

Ausgang war Exact-Head `9224d89f2f0d97d66811b4349390ec0b7cf8e8b2`, Pflicht-CI #5083, 12/12. Die automatische Aussageerkennung erzeugt keinen positiven Entscheid mehr. K5-01, K5-02, K5-03, K6-01 und K6-02 bleiben `passage_binding_open`, Regeln HOLD, Spans leer. Der versionierte Vertrag `passage-binding-v1` kann später Evidence-ID, Regel-ID, Quelle, URL, Rechtsstand, Abrufdatum, Original-SHA-256 und Bytezahl, Abschnitt, geordnete UTF-8-Rohbytebereiche, Passage-SHA-256 und Bytezahl, Geltungsbereich, Pflicht oder Empfehlung, Fristen, Bedingungen, Ausnahmen, die erforderlichen Teilbelege, den fachlichen Prüfstatus und die TL-Entscheidreferenz aufnehmen. Es sind keine echten Passagen-Pins erfunden. Work und TL liefern sie später.

JavaScript und PostgreSQL prüfen denselben Vertrag: Original- und Quellenidentität, Bytezahlen, SHA-256, eindeutige Abschnittsbindung, vollständige geordnete nicht überlappende Passagen, Geltungsbereich und Teilbelege gegen den autorisierten Vertrag, Bindung an `passage-binding-v1`. Vom Aufrufer gelieferte Hashes und Metadaten sind keine Sollwerte. Abweichung, Mehrdeutigkeit, fehlende Passage, vertauschte oder doppelte Passagen, falscher Geltungsbereich, manipulierter Vertrag, Quellenänderung und veraltete Version bleiben HOLD. Keine automatische Neufreigabe. Der eine synthetische Positivfall `SYNTHETIC-BINDING-1` endet mit `technical_binding_not_legal_approval`, `legal=NOT_RUN`, `approvalPin=null`, `originalIdentity=SYNTHETIC_NOT_AN_ORIGINAL`. Das ist keine Rechtsfreigabe. K4 bleibt HOLD. Die bisherigen 28 Negativgegenproben bleiben negativ, jetzt als offene Bindung. Die fachlichen Grenzen K5-01 bis K6-02 bleiben offen, bis die Pins vorliegen.

Installationsschutz unverändert: `hostedTargetAllowed=false`, `DEV_SERVER_IDENTITY=STOP`. Interne 256-MiB-Grenze unverändert. Die Kapazitätsmessung bleibt eine Messung. `capacityReserveProven=false`. Keine Kapazitätsfreigabe, keine Zusatzkosten, keine Überwachung.

Isoliertes PostgreSQL 17.12, `lib/readiness/official-truth-v3-throughput-read-contract-a-1.test.ts`: 3/3. JavaScript und SQL sind auf den synthetischen Fixtures gleich. Keine privaten Originale, Originaltexte oder privaten Pfade.

`passage-contract.mjs` 50'474 Bytes, SHA-256 `d0379134b72c2b4825be8fe87d7d0187391c5a4070f03199cedfa0348a015f43`. `install.sql` 140'040 Bytes, SHA-256 `cfd3762b9d24f0012e54c5d73178352557e9c34560b899ddd6ff908bde23799f`, endet mit `ROLLBACK`. `install-commit.sql` 140'077 Bytes, SHA-256 `aead55e9fa3cc75bbb20b929efee2db3f0b4a0c099e38c5d4637c698e5bd606b`, endet mit `COMMIT` und ist nicht ausgeführt. `verify-passage-windows.mjs` 3'069 Bytes, SHA-256 `2a320b293c2cfc39457602abdade570059c87af081a9fd8f5cdfb948238f9d9e`. Eine offene Bindung ist kein Pass.

**Nächster Schritt:** Pflicht-CI auf dem neuen Exact-Head abwarten, ohne manuellen Rerun. Danach unabhängiges Exact-Head-Review. Keine fachliche Originalprüfung in dieser Sitzung. Der lesende Work-Nachtest nur mit separatem Go.

## 03.12.2026 — Hauptplan 109, zehn weitere TL-Gegenproben

Gleicher Branch `official-truth-throughput-dev-install-protection-20261203`, gleicher Draft #1335. Kein neuer PR. Kein Ready, kein Merge, kein Deploy, keine Hosted-Ausführung, kein Originalimport. Forschungszähler 1'358 unverändert. Release 2 HOLD. Schritt 3 bleibt gesperrt.

Der Review auf `10a2de2b33d292aed6a132e4e8f6370b783eb2dd` bleibt CHANGES REQUIRED. Jede Regel hält nur, wenn ihre eine geordnete Sollaussage im sichtbaren Text des gebundenen Abschnitts steht. Eine sachfremde Verneinung, eine freiwillige oder früheste Anmeldung, vertauschte Gruppengrenzen, eine falsche Zweimonatsfrist, eine siebenjährige Berufstätigkeit, eine entbehrliche Unterschrift, eine auf Salzburg und Tirol ausgeweitete Wiener Ortstaxe, eine Zustimmungspflicht, sachfremde Annex-Sätze und eine Annex-Struktur in einem Skriptstring halten nicht. Kommentare und Skripte sind kein sichtbarer Inhalt. `legal=NOT_RUN`, `approvalPin=null`. K4 bleibt HOLD. Die sichere Speicherreserve ist nicht nachgewiesen. Keine Kapazitätsfreigabe.

Isoliertes PostgreSQL 17.12, `lib/readiness/official-truth-v3-throughput-read-contract-a-1.test.ts`: 3/3. Die bisherigen Gegenproben und die zehn neuen sind in JavaScript und SQL gleich.

`passage-contract.mjs` 41'346 Bytes, SHA-256 `a6f1ef834d4ceb3adfd850c7f679411667451ae6ce5ccd7e9348ae6a7b364ca5`. `install.sql` 129'902 Bytes, SHA-256 `05e4c20dd0d698f1ad6de717abda4e0bb7f160ab0968fe889195bbcde7740caf`, endet mit `ROLLBACK`. `install-commit.sql` 129'939 Bytes, SHA-256 `f20770cc35ffbca3a6633318a0eb3bdfd47d870b5c0e73c226cf6b91aa773ea3`, endet mit `COMMIT` und ist nicht ausgeführt.

**Nächster Schritt:** Pflicht-CI auf dem neuen Exact-Head abwarten, ohne manuellen Rerun. Danach unabhängiges Exact-Head-Review. Der lesende Work-Nachtest nur mit separatem Go.

## 03.12.2026 — Hauptplan 109, CHANGES REQUIRED auf 7f619879

Gleicher Branch `official-truth-throughput-dev-install-protection-20261203`, gleicher Draft #1335. Kein neuer PR, kein Rebase, kein Force-Push. Kein Ready, kein Merge, kein Deploy, keine Hosted-Ausführung, kein Originalimport. Forschungszähler 1'358 unverändert. Release 2 HOLD. Schritt 3 bleibt gesperrt.

Der Technical-Lead-Review auf `7f6198791c46d74c8dd295e405cb2d32eb703ac2` bleibt CHANGES REQUIRED. Die Korrektur prüft vollständige Aussagen. Eine ausdrücklich verneinte Gruppenbedingung hält nicht. Die Anmeldefrist braucht Anmeldung, drei Tage und die Richtung nach der Unterkunftnahme. Eine Frist vor der Unterkunftnahme und eine freiwillige Unterschrift halten nicht. Eine verneinte elektronische Registerführung hält nicht. Österreichweite Formulierungen der Wiener Ortstaxe bleiben ein eigener Fail. Eine Empfehlung ohne Einverständniserklärung hält nicht. Ein zweiter, widersprüchlicher Minderjährigen-Abschnitt ist `k6_01_minor_section_conflict`. Unvollständige Annex-Punkte halten nicht. HTML-Kommentare, auch mit scheinbarer Annex-Struktur, werden ignoriert. Die gesetzliche Ausnahme `Meldepflicht gilt nicht` bleibt davon getrennt. `legal=NOT_RUN`, `approvalPin=null`. K4 bleibt HOLD. Kein Anspruch, die Originalbefunde seien behoben.

Die zehn gepinnten Längen werden in protokollierte Kopien von `whole_originals_v3` mit deren Indizes geschrieben, im Schema `capacity_probe`, und in derselben Sitzung gelöscht. Das ist kein Eintrag in `whole_originals_v3` und keine Kapazitätsfreigabe.

Isoliertes PostgreSQL 17.12, `lib/readiness/official-truth-v3-throughput-read-contract-a-1.test.ts`: 3/3. JavaScript und SQL sind auf den neuen Negativfixtures gleich.

`passage-contract.mjs` 41'115 Bytes, SHA-256 `9c0ce281192d54e92f4bf4c742af1e38a830ea088df4fe328f2c6aad9f36160a`. `install.sql` 130'719 Bytes, SHA-256 `af11f35b8bcbedfd0491c6368e1a5a0d0688978eb20303ea337d94d487d2ccb0`, endet mit `ROLLBACK`. `install-commit.sql` 130'756 Bytes, SHA-256 `1d6a8074eb0dca9111a5b2113ac5e157baa045d038514c34a4cb61466f39d56b`, endet mit `COMMIT` und ist nicht ausgeführt.

**Nächster Schritt:** Pflicht-CI auf dem neuen Exact-Head abwarten, ohne manuellen Rerun. Danach unabhängiges Exact-Head-Review. Der lesende Work-Nachtest nur mit separatem Go.

## 03.12.2026 — Hauptplan 109, Nachkorrektur nach Work-FAIL

Gleicher Branch `official-truth-throughput-dev-install-protection-20261203`, gleicher Draft #1335. Kein neuer Branch, kein Rebase, kein Force-Push. Kein Ready, kein Merge, kein Deploy, keine Hosted-Ausführung, kein Originalimport. Forschungszähler 1'358 unverändert. Release 2 HOLD. Schritt 3 bleibt gesperrt.

Ausgang bleibt Main `f7f3aadb5efdcc7ad6105642deeea9df209c0823`. Der Work-FAIL galt dem Head `a82c67da1753d4d012bff2e698e8dbff604a2cb2`, CI #5077, 12/12. Dieser Folge-Head ersetzt die flache Zitatheruristik durch `section-structure-v2`. Spans sind UTF-8-Bytes im Original-HTML (`raw-html-v1`), Basis 0, Ende exklusiv. JavaScript und SQL liefern dasselbe Diagnoseobjekt. `legal=NOT_RUN`, `approvalPin=null`. K4 bleibt ohne Passagevertrag.

K5-01 bindet nur `h2.onlyScreenreader` mit folgendem `h5` für §§2, 3, 4, 5 und 10, innerhalb desselben Absatzes oder derselben Liste. `Vgl. § 3` und `Hinweis zu § 3` halten nicht. Die nächste beliebige §-Nennung beendet den Abschnitt nicht. Jede Regel ist ein festes UND. Ein fehlendes oder widersprüchliches Teil sperrt die Regel. Die gesetzliche Ausnahme ist nicht die Negation der Ausnahme. Es gibt keine allgemeine Freigabe für `nicht`, `kein` oder `not`. Die Grenzen bleiben 8'388'608 Bytes, 96 Roh-Tokens, 30 echte Abschnitte und 500'000 Tags. 65 Querverweise verdrängen fünf echte Abschnitte nicht. 31 echte Abschnitte und 97 Roh-Tokens stoppen.

K5-02 bindet nur die drei Fenster `Fristen` → `ZuständigeStelle`, `Verfahrensablauf` → `ErforderlicheUnterlagen` und `Kosten` → `ZusätzlicheInformationen`. Inhaltsverzeichnis, Sprunglinks, Titel und Skripte sind keine Grenzen. K5-03 bindet nur ein `div#content` mit der Überschrift `Fremdenverkehrsabgabe und Meldepflicht`. Eine nationale Ortstaxe ist ein eigener Fail. K6-01 bindet nur das Fenster `header-einreise-sktv4d` → `header-aufenthalt-xquymn` als Empfehlung. Eine verneinte Empfehlung bleibt Fail. K6-02 bindet die ganzen `p.norm`-Elemente 6.1, 6.2 und 6.3 in einem `div#anx_VII`. Ein Querverweis in 6.1 schneidet den Span nicht. Annex VIII zählt nicht. `not` in der Schutzpflicht von 6.3 ist keine Negation der Prüfpflicht. `Article 32ä`, `Article 320`, `x16.4`, `16.1`, `6.1a`, `AnnexVII6.1` und die späte Verneinung bleiben Fail. Das ist an synthetischen Fixtures geprüft, nicht am privaten Original. Kein Anspruch, fünf von fünf Originalbefunde seien behoben. Work-Rohfenster sind keine Pins.

Der Dev-Nachfolger ist unausgeführt und stoppt vor jedem Schreibvorgang. Eine vom Aufrufer gesetzte GUC und ein vom Aufrufer gelieferter Reader-Hash sind keine Serveridentität und keine Sollpins. `deriveDevPins()` bleibt `NOT_RUN` / `PIN_DERIVATION_NOT_RUN`. Beobachtete Kataloghashes sind nicht übernommen. Es fehlen die autorisierte BG1-V16-Definition, die Dispatcher-Constraint-Definition, der kanonische Mitgliedschafts- und MA1-Text und eine an das Dev-Projekt gebundene Serveridentität. Zusätzlich stoppen Eigentümerdrift und eine indirekte Mitgliedschaft von anon, authenticated oder service_role. `hostedTargetAllowed` bleibt falsch. `DEV_SERVER_IDENTITY` bleibt STOP. BG1 V16 erfasst die neuen privaten Objekte nicht. Ein versionierter BG1-Nachfolger und die vollständige Reader-Komposition bleiben ein späterer separater Go.

Isoliertes PostgreSQL 17.12, `lib/readiness/official-truth-v3-throughput-read-contract-a-1.test.ts`: 3/3. Die Positivfixtures und die Gegenproben sind in JavaScript und SQL gleich. Gemessen wurden 262'144 Bytes und die zehn gepinnten Längen, Summe 7'756'026, in temporären Tabellen. Toast, Heap, Indexgrösse 0 und WAL-LSN sind getrennt. `whole_originals_v3` bleibt dabei leer. Das ist keine Kapazitäts-, Recovery- oder Kostenfreigabe. Die interne 256-MiB-Grenze ist unverändert. 62'862'189 Bytes Reserve sind kein Kapazitäts-PASS. Dispatcher-Limit 1'048'576 und K6-02-Pin 5'801'920 bleiben.

`passage-contract.mjs` 38'345 Bytes, SHA-256 `af3bbe78d59c2af8c044d55200645e4a4aa5eba9ddee7422a522555d8cd921cd`. `install.sql` 128'186 Bytes, SHA-256 `b48a1430bed3e33408572e19c6ac76a903b5dc9e40bb5417d700e34c841ce4f5`, endet mit `ROLLBACK`. `install-commit.sql` 128'223 Bytes, SHA-256 `bf67f7d07e193e9217118674316403b59107d7c1be47a88e0df9052e27bea152`, endet mit `COMMIT` und ist nicht ausgeführt.

**Nächster Schritt:** Unabhängiges Exact-Head-Review. Work-Nachtest nur nach separater Freigabe, nur lesend, ohne Originalbytes in Git, CI oder Logs. Kein Ready und kein Merge durch Cursor.

## 02.12.2026 — Hauptplan 109, Dunkel-Kontrast auf /planen

Gleicher Branch `cursor/einreise-public-dark-4029`, gleicher Draft #1332, Ergänzung zu #1331. Kein neuer PR. Kein Ready, kein Merge, kein Deploy, keine Production-Rechte.

Auf `/planen` («Schritt für Schritt») waren im Dunkelmodus drei Schriften unlesbar. Die markierte Ortsvorschlag-Zeile blieb `hover:bg-surface-25` (`#f4f7f3`) bei schon heller Schrift. «Weiteres Ziel hinzufügen» setzte beim Hover `text-brand-900` (`#0f302a`) auf die dunkle Fläche. Die Datumszeile unter «Zeitraum» steht ausserhalb von `.org-workspace` und behielt die helle Tinte. Die Korrektur steht nur in `workspace-surfaces.css`, nur bei `html[data-workspace-theme="dark"]`, nur an `#planen-gruppe-route` und `#planen-gruppe-zeitraum`, mit `--workspace-soft`, `--workspace-ink` und `--workspace-muted`. Hell bleibt die bisherige Kaskade. Die Einreise-Ansicht einer Reise trägt diese Kennungen nicht.

Lokal: `lib/ui/planen-dunkel-kontrast.test.ts` grün, dazu der bestehende Auswahlfeld-Kontrast. Gegen das kompilierte CSS der laufenden Dev-Seite: gehoverte und markierte Zeile `#2a3945` mit Schrift `#f4f7f9` / `#cad6de` (11,0 : 1 und 8,0 : 1), Zielknopf beim Hover `#f4f7f9` auf `#202c37` (13,2 : 1), Datumsbeschriftung `#cad6de` (9,6 : 1) und «Datum wählen» `#f4f7f9` (13,2 : 1). Hell bleibt Karte `#fdfefd`, Schrift `#1b2a26`, Vorschlag-Hover `#f4f7f3`. Kein horizontaler Überlauf bei 1280 und 375 px. Keine Ortssuche gegen die Datenbank: die Dev-Sitzung blockiert `eval`, der Planer hydratisiert dort nicht. Main-CI #5069 auf dem unveränderten Ausgang `0d0bf409f2fa97054ac0d91721f0e9cef144d3f2` ist `success`: https://github.com/Jetnity/jetnity/actions/runs/46965257945. Pflicht-CI des Heads `847756dbfa3f1a53c221928690c9aee181505bd9`, Lauf https://github.com/Jetnity/jetnity/actions/runs/46972001372, ist an `Repository verification` rot: `tsc` lehnt `createElement(EinreiseLaenderpruefer, { eingebettet })` ab, weil die Props-Vorgabe `= {}` die React-Überladung auf `Attributes` fallen lässt. Die Korrektur benutzt dasselbe `createElement<PrueferProps>` wie `lib/readiness/einreise-pruefer-vorbelegung.test.ts`. Der Vercel-Status des älteren Heads `5fa4b85` ist `failure` ohne lesbares Build-Log (API 404/403, CLI nicht angemeldet). Der neuere Head stand danach auf `pending`. Kein Deploy, `vercel.json` unverändert. Dieser Folge-Head ist noch nicht grün.

**Nächster Schritt:** Pflicht-CI und geschützter Preview auf dem Folge-Head. Danach unabhängiges Exact-Head-Review. Kein Ready und kein Merge durch Cursor.

## 02.12.2026 — Paket II übernimmt main e9af66fc1

Regulärer Merge von main `e9af66fc1ee17a16f525d19454dcc1865f231b1f` in Branch `cursor/official-truth-source-care-6-4-0cd9`, Ausgang `587751fe3ec25c4556e7d25539b3aed7df228181`. Beide Eltern bleiben. Kein Rebase, kein Force-Push, kein Ready, kein Merge durch Cursor, kein Deploy.

Die Dry-run-Dateien bleiben die Blobs `42851b57b70e7867fca42a4d4a7ddfc5dbf05bd2` und `9378a02a499098be5289d8f14c48662d501bf11a`. ADR-0248 auf main bleibt das Premium-Redesign. Die Paket-II-Entscheidung steht als ADR-0266. Die Main-Statusdatei darunter bleibt vollständig, einschliesslich der vorhandenen Scanner-Markierungen. Es kommt keine neue Ausnahme dazu. `vercel.json` bleibt bytegleich zu main. Forschungszähler 1'358 unverändert. Kein weiterer Archivlauf.

Manuelle Dry-run-Warnung, Thailand 60→30 synthetisch mit Bestandsschutz, kein Originalspeicher, keine Aktivierung. Nachweis: `docs/OFFICIAL_TRUTH_SOURCE_CARE_6_4_DRY_RUN_2026-11-27.md`.

## 02.12.2026 — Paket I übernimmt main und zieht die A/B-Preview-Ausnahmen zurück

Gleicher Branch `cursor/official-truth-importer-206-5c1d`, gleicher Draft #1323. Regulärer Merge von main `d69929d0fb6808a91700c8f88285456508e55383` in `beb3e4015bd59215e1ce9daf51408756cc7f4d78`. Beide Eltern bleiben erhalten. Kein Rebase, kein Force-Push, kein Ready, kein Merge durch Cursor, kein Deploy. #1324 bleibt unverändert.

Die #1323-Historie steht unmittelbar danach. Darunter folgt die vollständige Statusdatei von main `d69929d0fb6808a91700c8f88285456508e55383`, ohne gekürzte Zeile. Die zwei vorhandenen Scanner-Markierungen bleiben auf denselben zwei Zeilen. Es kommt keine neue Ausnahme dazu. ADR-0254 bis ADR-0265 bleiben der Main-Text.

Die vier Ausführungsskripte bleiben die abgenommenen Blobs `1fa72a05fdcea37e80354de9327770fe07cf1dc3`, `ecbb9bfa1f67d7eb61d4df6b0c65fce11cb14282`, `6e2667315f6a1f063c89f4d90653c948c760f974` und `7d054e82bcc6eaad90a9c0496426eccdf0bbe96b`. Ihre SHA-256 bleiben `a289a080bbd7e4b4f619850ef5e2ba3ecf0e50875e126886f31f555cde2c368d`, `3ac75c007eeba8339192c36fd13496b8627a746bc32fd1ce92fbda9fc9236cdc`, `9099cd90077029144bbea18e4b0570d3f76037a540b16931270fff575de49bea` und `494c7f0f875440eb4ea402defc12a4d290981712124a0fc7607a426f5cfb1dfa`. Keine neue Charge und kein neuer Archivlauf. Die historischen Chargen `ebe14868c` und `b86e73b42` bleiben. Backup-Ausnahme A bleibt verbraucht. Vollzähler 1'358. `legalEvidence` bleibt 0.

`vercel.json` verliert nur die beiden temporären Schlüssel `official-truth-throughput-a-20261128` und `official-truth-throughput-b-20261128`. `deploymentEnabled` ist danach genau `main: false` und `official-truth-throughput-*: false`. Der Rückbau gilt erst, wenn #1323 normal auf main liegt. Kein Push auf die bereits gemergten A/B-Branches und keine manuelle Vercel-Aktion. Der öffentliche Dunkelmodus von `/einreise` ist nicht Teil dieses Stands.

Die CI dieses Merge-Heads wird nach dem einen Push belegt, nicht vorweg.

## 27.11.2026 — Paket I, unbekannter Lesefehler bleibt die Ausnahme

Gleicher Branch, gleicher Draft #1323, nach Work-FAIL auf `40cbb0966`. Keine neue Archivlesung. Die Chargen von `ebe14868c` und `b86e73b42` bleiben historisch. Kein Ready, kein Merge.

- Die Diagnose trennt Lesen und JSON. Nur eine fehlende Datei und ein bekannter JSON-Fehler werden lokal klassifiziert. Ein unbekannter Lesefehler an Schema, Index oder Slice bleibt die ursprüngliche Ausnahme.
- Lokal: Forschungsadapter 45, Gap-Audit 6, Importer 36, alle OK. CI dieses Heads wird nach dem Push belegt.

## 27.11.2026 — Paket I, harte Lesefehler bleiben STOP

Gleicher Branch, gleicher Draft #1323, nach NO-GO auf `f6a201bae`. Keine neue Archivlesung. Die Chargen von `ebe14868c` und `b86e73b42` bleiben historisch. Kein Ready, kein Merge.

- Ein fehlender Index kann ein HOLD-Beleg sein. Symlink, Grössenlimit, Permission und I/O bleiben STOP, auch in der Diagnose. Ein Siegel ohne Paket kann keinen Priority-PASS behaupten.
- Ein gemischter 206er-Lauf mit 10'300 synthetischen Slices prüft Prepare, Resume, Verify und die redigierte Diagnose. Lokal: Forschungsadapter 44, Gap-Audit 6, Importer 36, alle OK. CI dieses Heads wird nach dem Push belegt.

## 27.11.2026 — Paket I, Legacy ohne Migration ist eine Zielsperre

Gleicher Branch, gleicher Draft #1323, nach dem lokalen BLOCKED auf `b86e73b42`. Keine neue Archivlesung. Die Charge von `ebe14868c` und die abgebrochene Charge bleiben historisch. Kein Ready, kein Merge.

- `ambiguous_split_and_legacy` und die übrigen zielgebundenen Adapterbefunde werden als HOLD protokolliert. Ein unbekannter Fehler bleibt STOP. Ein Lauf über alle 206 Ziele mit 10'300 synthetischen Paaren sperrt jedes Ziel, ohne einen Priority-PASS zu setzen.
- Lokal: Forschungsadapter 44, Gap-Audit 6, Importer 34, alle OK. `import` Exit 2. CI dieses Heads wird nach dem Push belegt.

## 27.11.2026 — Paket I, Diagnose bricht bei Feldtypen nicht ab

Gleicher Branch, gleicher Draft #1323, nach NO-GO auf `bb0ad342e`. Keine neue Archivlesung. Die Charge von `ebe14868c` bleibt historisch. Kein Ready, kein Merge.

- Ein Array oder Objekt als Slice-Status oder Quellen-URL bricht die Diagnose nicht mehr ab. Fehlende oder ungültige `conflicts` bleiben ungeklärt. Eine kaputte JSON-Datei zählt nicht als fehlende Datei. Der Hash eines Nichtobjekt-Slices wird trotzdem verglichen.
- Lokal: Forschungsadapter 43, Gap-Audit 6, Importer 31, alle OK. CI dieses Heads wird nach dem Push belegt.

## 27.11.2026 — Paket I, Diagnose hält Nicht-Objekte und ungebundene Profile

Gleicher Branch, gleicher Draft #1323, nach NO-GO auf `716ecce13`. Keine neue Archivlesung. Die Charge von `ebe14868c` bleibt historisch. Kein Ready, kein Merge.

- Ein Index aus `null`, `false`, `0`, String oder Array hält das Ziel. Vorhandene Hashes im research_v2_2-Altpfad werden geprüft. Fehlende Tracker-Pointer, ein falsches Record-Schema und leere oder unklare Quellen erzeugen keinen sauberen Kandidaten. 206/10'300 bleibt eine Inventarzählung.
- Der lokale Ablauf diagnostiziert den temporären Forschungsbaum vor dem Aufräumen und gibt nur Summen nach aussen. Exact-Head- und Skript-Digest-Gate bleiben davor.
- Lokal: Forschungsadapter 42, Gap-Audit 6, Importer 31, alle OK. CI dieses Heads wird nach dem Push belegt.

## 27.11.2026 — Paket I, Diagnose sammelt jeden Befund

Gleicher Branch, gleicher Draft #1323, nach NO-GO auf `842c03d2b`. Keine neue Archivlesung. Die Charge von `ebe14868c` bleibt historisch.

- Die Diagnose prüft die gepinnte Zielreihe vollständig und entscheidet Kandidaten erst danach. Vorhandene Zusatzmaps und `sha256: null` bleiben ein Hold.
- Lokal: Forschungsadapter 38, Gap-Audit 6, Importer 30, alle OK. CI dieses Heads wird nach dem Push belegt.

## 27.11.2026 — Paket I, Sperrlogik nach der lokalen Analyse

Gleicher Branch, gleicher Draft #1323, ausgehend von `ebe14868c`. Dessen Charge bleibt historisch. Keine neue Archivlesung, kein M04/N11-Eingriff.

- `nein` und leer sind kein Tracker-Konflikt. `ja`, unbekannter Text und historische Vermerke bleiben Hold. Indexformen ohne belegte Felder bleiben Hold. Die Diagnose sammelt Befunde und gibt nichts frei.
- Lokal: Forschungsadapter 34, Gap-Audit 6, Importer 30, alle OK. Drei Node-Integrationsprüfungen bestanden. CI dieses Heads wird nach dem Push belegt, nicht vorweg.

## 27.11.2026 — Paket I, vierte Korrektur nach NO-GO auf 7dfac457f

Gleicher Branch, gleicher Draft #1323. Kein Archivlauf, kein M04/N11-Eingriff, keine Freigabe im Repo.

- Der lokale Ablauf prüft Ausgabe und Staging gegen den Originalordner und gegen Git-Worktrees, bevor er liest oder schreibt. Eine Schema-2-Charge fällt nicht auf den historischen Siegelpfad zurück.
- Lokal: Forschungsadapter 25, Gap-Audit 6, Importer 30, alle OK. Drei Node-Integrationsprüfungen bestanden. CI dieses Heads wird nach dem Push belegt, nicht vorweg.

## 27.11.2026 — Paket I, dritte Korrektur nach NO-GO auf f08728c2a

Gleicher Branch, gleicher Draft #1323. Kein Archivlauf, kein M04/N11-Eingriff, keine Freigabe im Repo.

- Der lokale Ablauf öffnet das Archiv erst, wenn ein externer Abnahme-Datensatz Commit und Skript-Digests trifft. Eine boolesche Markierung bleibt geschlossen. Verify prüft die ganze Charge unter der Sperre. Ein ungebundenes Paket wird nicht übernommen.
- Lokal: Forschungsadapter 25, Gap-Audit 6, Importer 27, alle OK. Die Node-Integrationsprüfung folgt im selben Stand. CI dieses Heads wird nach dem Push belegt, nicht vorweg.

## 27.11.2026 — Paket I, zweite Korrektur nach NO-GO auf 2c60c7eff

Gleicher Branch, gleicher Draft #1323. Kein Archivlauf, kein M04/N11-Eingriff.

- Charge vor dem Schreiben an Archiv-SHA, CSV-/Tracker-Pins, Git-Commit und die vier Skript-Digests gebunden. Lock vor dem Journal. Resume übernimmt ein bereits geschriebenes Paket oder einen HOLD, ohne zu überschreiben. Tracker-Konflikte sind Holds und stoppen nicht die übrigen Ziele.
- CI dieses Heads wird nach dem Push belegt, nicht vorweg.

## 27.11.2026 — Paket I Korrekturrunde nach TL-Review

Gleicher Branch `cursor/official-truth-importer-206-5c1d`, gleicher Draft [#1323](https://github.com/Jetnity/jetnity/pull/1323). Review: #1319 Kommentar 7207442476. Kein neuer Agent, kein neuer PR, kein Ready, kein Merge. M04/N11 unverändert.

- Repack `6545eb28…744b` ist der lokale Pin. Diese Session hat ihn nicht gelesen. `--research-root` ist kein Ersatz. HR/NL bleiben Hold auch bei Split. SO-K2 nur AT, ES, GR, NL.
- `project_launch` zählt frei gelieferte Angaben nicht als Rechtsbeleg. Vollständige Profile bleiben 0. Checkpoints binden Archiv, CSV, Tracker, Skript-Digest und Ausgabe. Lokaler Work-Ablauf: `docs/OFFICIAL_TRUTH_PACKET_I_LOCAL_WORK_RUN_2026-11-27.md`. Datenbankimport bleibt gestoppt.
- CI des Korrektur-Heads wird nach dem Push am exakten Head belegt und hier nicht vorweg behauptet.

## 27.11.2026 — Official Truth Paket I, universeller Importer 206×50 / 6+4

Branch `cursor/official-truth-importer-206-5c1d` von `main` `ad157cf5ac64f4117787735b2d160628c09b67d1`. Auftrag [#1321](https://github.com/Jetnity/jetnity/issues/1321), Hauptplan [#1319](https://github.com/Jetnity/jetnity/issues/1319) bleibt offen. Draft. Kein Ready, kein Merge, kein Deploy, keine Datenbank, kein Import, keine Aktivierung, keine neuen Kosten.

- Die drei bestehenden Offline-Skripte kennen jetzt den gepinnten 206-Ziele-Katalog, 10'300 Profile, die unveränderten 26 Themen und eine logische 6+4-Projektion. `CN-HK` und `CN-MO` bleiben getrennt. Neun Extras und Legacy-Dubletten werden nicht als zusätzliche Pässe importiert. `HR`/`NL` bleiben strukturell gesperrt, `SO` bleibt auf K2 gesperrt.
- Trockener Lauf, append-only Checkpoint, Resume und Idempotenz laufen nur gegen synthetische Dateien ausserhalb des Repos. `import` endet mit `PRIVATE_PAYLOAD_PATH_STOP`. Rechtsbeleg und Publikation bleiben 0. Das PO-Mac-Archiv wurde nicht gelesen; der Repack `6545eb28…` ist nicht erneut geprüft.
- Lokal: Python 21 + 6 + 9 Tests OK, drei Node-Integrationsprüfungen OK. CI auf dem Code-Head `f5ba18762`: [Run 45913537567](https://github.com/Jetnity/jetnity/actions/runs/45913537567), 14 von 14 `success`. Draft [#1323](https://github.com/Jetnity/jetnity/pull/1323). Der Dokumentations-Head `489f2ea8` ist rot: [Run 45916385150](https://github.com/Jetnity/jetnity/actions/runs/45916385150). Diff nur zwei Doku-Sätze. Fehler ist der bestehende M04-Nativbeweis N11 (Katalog vor/nach Deferred-Trigger), nicht der Importer. Paket II bleibt unangetastet. Das ist kein Rechtsbeleg und kein Import. Protokoll: `docs/OFFICIAL_TRUTH_UNIVERSAL_IMPORTER_206_PACKET_I_PROTOCOL_2026-11-27.md`. Nächster Schritt: Exact-Head-Review durch den Technical Lead.

# Jetnity – Active Work Status

## 02.12.2026 — Hauptplan 109, öffentlicher Dunkelmodus /einreise

Branch `cursor/einreise-public-dark-4029`. Ausgang main exakt `0d0bf409f2fa97054ac0d91721f0e9cef144d3f2`. Ein Draft-PR für #1331. Kein Ready, kein Merge, kein Deploy, keine Production-, Datenbank-, Auth- oder RLS-Änderung, keine Migration, keine neuen Kosten.

Öffentliche `/einreise` blieb hell, weil `PublicChrome` im öffentlichen Zweig immer `data-white-mint="home"` setzt und `white-mint.css` die Flächen dort hell erzwingt. Die gespeicherte Darstellung (`jetnity:workspace-theme:v1`, Boot-Skript, Hell/Dunkel im bestehenden Kontomenü) galt dort nicht. Jetzt trägt nur genau `/einreise` das Attribut `data-public-theme="einreise"`. Bei `html[data-workspace-theme="dark"]` nutzen Inhalt und «Nach oben» die bestehenden neutralen Tokens aus `workspace-surfaces.css`. Hell, die öffentliche Kopfzeile, der Markenfuss und alle anderen öffentlichen Seiten bleiben Weiss-Mint. Der Hinweis im Kontomenü nennt die Einreiseprüfung; andere öffentliche Seiten bleiben hell. `vercel.json` bleibt Blob `04feeb1f7c854d4c490fec5de4bb8c06afe5d141`.

Der eingebettete Prüfer unter `/reisen` lag schon im Arbeitsbereich und wird hier nicht umgebaut. AT ohne Freigabe bleibt die geschlossene 6+4-Übersicht. Keine fachliche, keine API- und keine Datenänderung.

Lokal gemessen, ohne gehostete Abfrage: der bestehende Boot-Pfad setzt bei gespeichertem Dunkel vor der Hydration `html[data-workspace-theme="dark"]`. Auf der echten SSR-Seite `/einreise` sind Inhalt `#121921`, Karte und Eingabe `#202c37`, Schrift `#f4f7f9`, Feldkante `#7f95a4`, `color-scheme: dark`, Fokusring 3 px `#f4f7f9`. Die Kopfzeile bleibt `#fdfefd`. Hell bleibt die heutige Weiss-Mint-Karte `#fdfefd`. Die Startseite bleibt bei gespeichertem Dunkel Weiss-Mint `#f2f7f4` und ohne das Einreise-Attribut. Kein horizontaler Überlauf bei 1280 und 375 px. Der Browser-Test deckt zusätzlich Grün-Migration, blockierten Speicher, Hell/Dunkel/Hell, Chips, geschlossene und aufgeklappte 6+4-Zeile und Kontrast ab. `vercel.json` bleibt Blob `04feeb1f7c854d4c490fec5de4bb8c06afe5d141`.

Main-CI #5069 auf dem unveränderten Ausgang `0d0bf409f2fa97054ac0d91721f0e9cef144d3f2` ist `success`: https://github.com/Jetnity/jetnity/actions/runs/46965257945. Ein Push folgt. Die Pflicht-CI dieses Heads ist danach noch nicht gelaufen und wird hier nicht als grün geführt.

**Nächster Schritt:** Pflicht-CI und geschützter Preview auf demselben Head. Danach unabhängiges Exact-Head-Review. Kein Ready und kein Merge durch Cursor.

## 02.12.2026 — Korrektur nach Work-FAIL auf d17e2fde, Draft #1327

Dieselbe Sitzung, Branch `official-truth-throughput-b-20261128`. Ausgang `d17e2fde311b0b3daec5c9b41e7f219316ab9231`. Kein Ready, kein Merge, kein Deploy, keine Production- oder Datenbankänderung. Die Main-Statusdatei darunter bleibt vollständig, inklusive der zwei vorhandenen Scanner-Markierungen.

Für Österreich ohne Besucherfreigabe zeigt die bestehende Einreiseauswahl nur noch die geschlossene 6+4-Übersicht. Die ältere Visa-, Gebühren- und Formularanzeige wird dort nicht mehr davor gesetzt. Das Modul bleibt im Repository und auf dem besonderen Vorschau- und Freigabepfad. Thailand und die anderen Ziele behalten ihre bisherige Anzeige. K4 bleibt unavailable. Kein Antragsbutton und keine erfundene Quelle.

Die Quellenübersicht nennt für jedes Thema Quelle und Prüfdatum. Ohne freigegebene Prüfung steht «Prüfdatum: Derzeit nicht verfügbar» und der Satz, dass noch keine freigegebene Prüfung vorliegt. Weder das Tagesdatum noch 1970 noch ein Forschungsdatum wird als fachliches Prüfdatum ausgegeben.

Der Schalter «Zusätzliche Hinweise» erhält den bestehenden Kopfabstand als `scroll-margin`, damit Tab und Shift+Tab bei 375 px nicht unter der festen Kopfzeile liegen. Der öffentliche Dunkelmodus ist in diesem PR nicht geändert: die öffentlichen Chrom-Dateien sind gegenüber dem Live-Stand nicht Teil dieser Korrektur, und es gibt keinen Beleg, dass Durchstich B den öffentlichen Dunkelmodus verschoben hat.

## 02.12.2026 — TL-Korrektur: Main-Status vollständig erhalten

Additiver Nachtrag auf Draft #1327. Die beiden folgenden B-Abschnitte bleiben im Wortlaut. Unmittelbar danach steht die Statusdatei von main `c6c3f77072c59c590dc93842c3d6347c739206e4`. Ohne die zwei Scanner-Markierungen `pragma: allowlist secret` ist sie bytegleich, Git-Blob `ba44c62d9a9ce42f79a72d562e80e558a1f068ec`, SHA-256 `38c881c605cc547d05c5776848b05c6d0fbf0b0f4f24236953fc8f2496c76879`. Die Markierung steht nur auf den zwei Zeilen, die den bereits auf main vorhandenen Projektverweis enthalten. Keine Main-Zeile wurde gekürzt oder umgeschrieben.

## 02.12.2026 — Durchstich B an gemergten A-Stand gebunden, Draft #1327

Normaler Merge von main `c6c3f77072c59c590dc93842c3d6347c739206e4` in `official-truth-throughput-b-20261128`. Beide Eltern: `974475c646c074fbffb3daed844f34c27927a36a` und `c6c3f77072c59c590dc93842c3d6347c739206e4`. Kein Rebase, kein Force-Push, kein Ready, kein Merge durch Cursor, kein Deploy. Base ist main. ADR-0254 bis ADR-0264 bleiben der Main-Text. Die B-Entscheidung heisst ADR-0265. `vercel.json`, `ci.yml`, der Testselektor und der A-Reader sind bytegleich mit main. Zähler 1'358 und Fact 144 unverändert.

Die zehn Themen hängen an der bestehenden Auswahl von «Einreise anzeigen». Kein zweites öffentliches Formular. Sechs kurze Zeilen, Zeichen «–» plus Wortlaut, vier Hinweise zugeklappt, eine gemeinsame Quellenübersicht. K4 bleibt «Derzeit nicht verfügbar». Kein Antragsbutton. Kein positives Besucherresultat aus Research. Vollprofile 0. Originale und gehostete E2E NOT_RUN. Nativer PG17-Lauf des A-Readers in dieser Umgebung übersprungen, weil PostgreSQL 17 fehlt.

Gemessen: B-Tests 6/6, dazu die bestehenden Einreise-Regressionen und der A-Lesetest ohne native Datenbank. Typecheck ohne Fehler. Prüfstand Chromium und Desktop-WebKit, 320/390/1280, hell und dunkel, Kontrast mindestens 4,5 : 1, Fokus auf den Themenstand. Echtes iPhone, VoiceOver, TalkBack und gehostete Originale: NOT_RUN. G1–G5 bleiben NO-GO.

## 28.11.2026 — Official Truth Durchstich B, Draft #1327

Branch `official-truth-throughput-b-20261128`, gestapelt auf #1325. Start `f4f46e9a6647f2922dff73a8ec03f9b7411293bc`. Kein neuer Branch, kein Ready, kein Merge, kein Deploy, keine gehostete DB, kein Preview, keine Zusatzkosten. Vollzähler 1'358 und #1319 unverändert. A ist fachlich nicht abgenommen. B übernimmt den Reader-Vertrag, kopiert keine amtlichen Regeln und veröffentlicht keine Research-Zeile als aktuelle Auskunft.

Die bestehende Seite `/einreise` zeigt zusätzlich die zehn Themen K1–K6 und Z1–Z4. Der Schalter ist aus: jedes Thema sagt «Derzeit nicht verfügbar». Schweiz, Deutschland und Österreich bleiben getrennt. Österreich mit österreichischem Pass ist der Eigenstaat. Frankreich bleibt zurückgestellt. Pflichtthemen und zusätzliche Hinweise stehen getrennt. CH→DE, die bestehende AT-Freigabe und der Workspace-Prüfer sind unverändert. Es gibt keine öffentliche Research-Route.

Forschungsanzeigen, Quelle, Abrufdatum und Prüfdatum erscheinen nur im isolierten Loopback-Prüfstand und nur nach dem Reader. Synthetische Fixtures sind als solche beschriftet. Die aktuelle Zeile bleibt auch dort «Derzeit nicht verfügbar».

Gemessen: die neuen Node-Tests 6/6. Prüfstand Chromium und Desktop-WebKit, 320/390/1280, hell und dunkel, Kontrast der aktuellen Zeile und der Darstellungswahl mindestens 4,5 : 1, kein horizontaler Überlauf, Fokus auf den Themenstand, spätere Passwahl verwirft die frühere Antwort, Flag aus, Frankreich HOLD, Eigenstaat ohne Drittstaat. `npm run typecheck` ohne Fehler. `check:dead`, `check:exports`, `check:deps`, `check:api-schutz`, `check:schema-bezug`, `check:operating-mode` grün. Echte iPhone-Safari, VoiceOver und gehostete Research-Readbacks: NOT_RUN. Kein G1.

# Jetnity – Active Work Status

## 02.12.2026 — Official Truth Durchstich A, Main `c2c49fe1` und ein Preview

PO-Go. Normaler Merge von `main` `c2c49fe1f4cf8b14206b1fc2d6dc0fe1265ed993` in Draft #1325, zwei Eltern, kein Rebase. Main-Status und A-Historie bleiben. Die Durchstich-A-Entscheidung heisst jetzt ADR-0264, weil main ADR-0254 bis ADR-0263 für Unsplash belegt. `vercel.json` behält `main: false` und `official-truth-throughput-*: false` und setzt nur `official-truth-throughput-a-20261128: true`. `ci.yml` bleibt 53'746 Bytes, SHA-256 `c0caf615d5fb00a9905bba326abe3056879d919165ef3690a4891e34f436c33d`. Der integrierte Selektor ist 11'500 Bytes, SHA-256 `c5ce13acfe09dbceb40ff1b01118933de2709035023b524b78a7401e534dd82b`, der Selektortest 15'369 Bytes, SHA-256 `1f3ae5dec55ff5b86cd59f97e0415f7b2c72f738e46fa33d97f9617429c5e204`. Er enthält die Main-Tests und die A-Tests. Zähler 1'358. Fact 144 unverändert. Vollprofile 0. Kein Ready, kein Merge, kein Production-Deploy.

## 02.12.2026, 13:20 Zürich — #1330 Pins, Main-Merge, BG1 bleibt blockiert

Dieselbe Sitzung, Draft #1330, Branch `feat/official-truth-n11-fixture-20261202`. Ausgang `03585627f6ea751320a9b2424c04726f5c8201b7`. Normaler Merge von `main` `6488c811ee9a48f55774406740873c40f791cb3f` (#1329), keine History-Umschreibung. `vercel.json` behält `main:false` und die Branch-Sperre. Kein Ready, kein Merge, kein Deploy, kein CI-Rerun, keine gehostete DB, kein Supabase, keine Auth-/RLS-Änderung.

- **Pins.** Die aktiven HRS-Identitätspins binden `native.ts` an die Bytes nach der Diagnosebegrenzung: 265703 Bytes, Git-Blob `13de187bbf5f2cb94982a8f832740007de60acc0`, SHA-256 `8763f63f85607c719a09999eaddae58461458298f638dc88904868b7aab79301`. Der von TL geprüfte Stand `03585627f` bleibt 264731 Bytes, Blob `988105d7a3a49eb167cc13282f474563a2d9c44a`, SHA-256 `3f4622092e22354df81eded698c637af7c0e3d0b625c6caad7e2b3bec27fca46`. Govuk- und Regulierungs-Offsets unverändert (Token 29808/42044, Kontext 29777–30023 und 42013–42237). `HOSTED_RESULT_STORE_MANIFEST_V1.json` und `HOSTED_DEV_PACKAGE_MANIFEST_V1.json` bleiben die historische Quittung der alten Bytes.
- **Diagnose.** Die Zusatzrechnung in `raw()` läuft nur, wenn der N11-Probe für genau `publication`, `publication_confirm` oder `projection` armed ist. Andere Aufrufe behalten den bisherigen Antwortpfad.
- **Projektion OFFEN.** CI-Job 143129172934 lieferte `missing` mit COMMIT-ACK. Der ursprüngliche CI-Fehler `unconfirmed` ist nicht reproduziert und gilt nicht als behoben. Kein neuer Work-Lauf. Der gemeldete lokale Commit `7bb86e2c` ist in diesem Repository nicht vorhanden und wurde nicht übernommen.
- **Organisieren.** Die gemergte #1329-Prüfung ist lokal grün: 50 Kombinationen inklusive 375 px/Hell und der manuelle Scroll-Regressionstest, 3/3.
- **BG1 BLOCKED.** Job 143129173043: Konfigurationsabgleich 56/56, danach Dev-Guard `guard_unavailable`. Das ist der reale Dev-Incident, keine PR-Abweichung. Keine Resume-Aktion, kein Skip, kein Rerun.

**Lokal.** Pin-Tests 519/519. HRS1 N01–N12 13/13, Effekte 135040 ms, `proofFailed` false, 1897/1897 Verbindungen geschlossen. `tsc --noEmit` grün. ESLint der geänderten Dateien: 0 Fehler. Die Pflicht-CI dieses Heads ist beim Schreiben noch nicht gelaufen.

**Nächster Schritt:** unabhängiges Exact-Head-Review. Merge bleibt blockiert, solange der Dev-Guard rot ist. Kein eigener Merge.

## 02.12.2026, 02:02 Zürich — #1330 isolierter N11-PG17-Nachweis

Dieselbe Sitzung, genau Draft #1330, Branch `feat/official-truth-n11-fixture-20261202`. Ausgangs-Head `c819339bd5fb331f813666dbd909406dce69f096`, Parent `44fb5676ae25c0dc0062d615006f9f49cb708459`. Kein neuer PR, kein Rebase, kein Force-Push, kein Ready, kein Merge, kein Deploy. `vercel.json` unverändert. Keine gehostete Datenbank, keine Production, keine Secrets. #1323, #1324, #1325, #1327 und #1329 unverändert.

- **A, belegt.** `publication_confirm` bindet `notAfter` an Quelle und Projektion. Mit `Date.now()+3000` vor `prepare` blieben lokal 1256 ms vor Confirm; die monotone 5000-ms-Frist war noch offen. Eine kontrollierte Verzögerung von 1150 ms nach der Transition liess die Quelle während der Query ablaufen: SQLSTATE `P7806`, Query dispatched, kein COMMIT, `sqlStatus` null, Antwort `unconfirmed`, Drain abgeschlossen, Abbruchzähler 0. PostgreSQL-Restzeit danach −56 ms.
- **B, getrennt.** Der öffentliche Leseaufruf nach echtem Ablauf nutzt nur die 2000-ms-CI-Frist. Keine Quellen- oder Projektionskappe. Lokal `sqlStatus=missing`, COMMIT bestätigt, Drain abgeschlossen. PostgreSQL-Restzeit −120 ms vor der unveränderten missing-Assertion. Die CI-Antwort `unconfirmed` wurde lokal nicht reproduziert und nicht in `missing` umgedeutet.
- **Korrektur.** Nur die synthetische N11-Quelle: 12000 ms ab Setzen, Beobachtung bis 15000 ms. 750/2000/5000 ms, Gesamtbudget 180000 ms und die missing-Assertion bleiben. Nach der Korrektur: Confirm mit 10120 ms Quellenrest und `sqlStatus=confirmed`; danach PostgreSQL-Restzeit −138 ms und `sqlStatus=missing`. Mit zusätzlichen 4000 ms Verzögerung: Confirm weiterhin `confirmed` bei 6120 ms Quellenrest, Projektion danach `missing` bei −171 ms. Diese Verzögerung ist nicht im Commit.
- **Lokal, isoliertes PostgreSQL 17.12, `GITHUB_ACTIONS=true`.** HRS1 N01–N12: vorher 13/13, Effekte 129688 ms; nach der Korrektur 13/13, Effekte 140885 ms; verzögert 13/13, Effekte 139920 ms. Grenze 180000 ms. `tsc` grün. ESLint der Datei: 0 Fehler, 3 bestehende Warnings. Pflicht-CI dieses Heads ist beim Schreiben noch nicht gelaufen.

**Nächster Schritt:** unabhängiges Exact-Head-Review durch den Technical Lead nach grüner Pflicht-CI. Vorher kein Ready, kein Merge, kein Deploy. Kein Übertrag nach #1329.

## 02.12.2026, 02:08 Zürich — Pflicht-CI von `87a93fe95` grün

Draft #1329, Branch `cursor/unsplash-production-aktivierung-e59e`. Der geprüfte Head ist `87a93fe95d960828fa7149dc5499c7fc9de6f933`. Lauf [46781112229](https://github.com/Jetnity/jetnity/actions/runs/46781112229), abgeschlossen 2. Dezember 2026, 02:07 Uhr Zürich. Alle 12 GitHub-Actions-Jobs sind `success`, darunter Repository verification, Typecheck, Lint & Build, Hosted V3 — native PostgreSQL 17 (main) und (quota). Vercel und Vercel Preview Comments sind `success`. Zusammen 14 von 14. Kein Ready, kein Merge, kein Deploy, keine Production-ENV, keine gehostete Datenbank, keine Anbieteranfrage, kein PrivacyBee, keine neuen Kosten, keine Überwachung.

Quota, PostgreSQL 17.12: 142 bestanden, 0 fehlgeschlagen. B26 ist `ok` in 3 Sekunden. `UNSPLASH_BG1_AUDIT_BEWEIS` ist nicht gesetzt. Dieser Lauf prüft Installation, Formel, geschlossenen Guard und Rückbau. Den echten Drei-Slot-Vollnachweis trägt der lokale Lauf vom 2. Dezember 2026, 01:41 Uhr Zürich: 23 von 23, B26 708 Sekunden, Generation 8 mit offenem Guard und Alarm `current`, danach der V8-Rückbau.

Main, PostgreSQL 17.12: 285 bestanden, 0 fehlgeschlagen. N11 ist in diesem Lauf mitgelaufen und bestanden (`HRS1 N11 complete`, `proofFailed` false). `scripts/db/official-truth-v3-hosted-result-store-1/native.ts` ist in `87a93fe95` nicht geändert. N11 bleibt bei Hauptplan 107. Es gibt keinen manuellen Rerun des vorher roten N11-Jobs.

Dieser Commit ändert nur die Aufzeichnung. Seine eigene Pflicht-CI ist beim Schreiben noch nicht gelaufen und wird hier nicht als grün geführt. Der Push startet sie. Das ist nicht der Nachweis-Lauf.

**Nächster Schritt:** unabhängiges Exact-Head-Review durch den Technical Lead, nachdem die Pflicht-CI dieses Aufzeichnungs-Commits grün ist. Ready und Merge bleiben dort. Release 2 macht die frische Production-Vorprüfung und die gehostete Installation.

## 02.12.2026, 01:41 Zürich — #1329 echter audit_v1-Vollnachweis

Dieselbe Sitzung, derselbe Draft #1329, Branch `cursor/unsplash-production-aktivierung-e59e`. Ausgangs-Head `b90f74fe6ada6bed909a2e0311bd3bf7df77d4f7`. Die V9-Codekorrektur dieses Heads bleibt: die dauerhafte Katalogprüfung vergleicht `required_generation` nicht mit der laufenden Generation. Formel, Pins, Laufzeitsperren und Rückbau bleiben. Die Pflicht-CI des neuen Heads ist beim Schreiben noch nicht gelaufen und wird hier nicht als grün geführt. Kein Ready, kein Merge, kein Deploy, keine Production-ENV, keine gehostete Datenbank, keine Anbieteranfrage, kein PrivacyBee, keine neuen Kosten, keine Überwachung. N11 bleibt bei Hauptplan 107. Kein weiterer Rerun, keine Änderung an N11 oder Official Truth.

`audit-lauf.sql` ruft `official_v3_guard_private.audit_v1()` auf und schreibt `state_v1` oder `runs_v1` nicht. Die Checker sind die Originalkörper. Die Kontrollgenerationen 1 bis 6 liegen nur deshalb in der Testkomposition, weil `check_control_v1` eine lückenlose Kette verlangt und `gesund.sql` die V8-Generation daraus berechnet. Sie sind nicht der V9-Nachweis. Drei echte 5-Minuten-Slots nach der Installation ergeben Generation 7 mit geschlossenem Guard, Generation 8 mit bestandenen Assert, `require_open_v1()` und Alarm `current`, und Generation 9 als weitere gültige Generation. Danach bleiben ein veralteter und ein ungültiger Zustand gesperrt, und der V8-Rückbau läuft.

Die gehostete Pflicht-CI setzt `UNSPLASH_BG1_AUDIT_BEWEIS` nicht. Der Main-Lauf hat ein Limit von 30 Minuten; der letzte Lauf von `b90f74fe6` brauchte 25 Minuten 27 Sekunden. Drei echte Slots passen dort nicht hinein. Ohne die Variable prüft B26 Installation, Formel, geschlossenen Guard und Rückbau und schreibt keinen Nachweis.

**Lokal geprüft, 02.12.2026, 01:41 Zürich:** `UNSPLASH_BG1_AUDIT_BEWEIS=1 node --import tsx --test scripts/db/unsplash-budget-1/native.test.ts` auf PostgreSQL 17, 23 von 23 grün. B26 dauerte 708 Sekunden. Derselbe Test ohne die Variable: 23 von 23 grün. `npm run typecheck`, `npm run check:exports` und `npm run build` sind grün. Der lokale Build setzt `VERCEL_ENV` nicht; `/` bleibt statisch, `/entdecken` ist dynamisch, weil die Seite Suchparameter und die öffentliche Inspiration liest. Diese Seiten wurden nicht geändert. Keine Anbieteranfrage, Budget bleibt 40.

**Prüfsummen des Production-Pakets:** nur `README.md` ändert sich, auf `d123ec53b51fe52004a6af3037da32cea917d0f4e1779a4167c9e6b61e7e3b45`. Die übrigen acht Dateien behalten die Prüfsumme von `b90f74fe6`. Die vier Development-Dateien bleiben bytegleich.

**Nächster Schritt:** Pflicht-CI dieses Heads. Vorher kein Ready, kein Merge, kein Deploy. Release 2 macht die frische Production-Vorprüfung und die gehostete Installation.

## 02.12.2026, 00:31 Zürich — #1329 Katalogprüfung vom Vollnachweis getrennt

Dieselbe Sitzung, derselbe Draft #1329, Branch `cursor/unsplash-production-aktivierung-e59e`. Ausgangs-Head `a441ed5d29e1ccd01b5ea5639f850a4bde8aa1c5`. R1, R4 und die Installationsmechanik von R3 bleiben. Die Pflicht-CI dieses Heads ist beim Schreiben noch nicht gelaufen und wird hier nicht als grün geführt. Kein Ready, kein Merge, kein Deploy, keine Production-ENV, keine gehostete Datenbank, keine Anbieteranfrage, kein PrivacyBee, keine neuen Kosten, keine Überwachung. N11 und Official Truth sind nicht geändert. Budget-Adapter, die vier Development-SQL-Dateien, Design, Buchung und Preis bleiben.

Die dauerhafte Katalogprüfung verglich `required_generation` mit der laufenden `state_v1.generation`. Sobald der verlangte Vollnachweis diese Generation erreicht, wurde der Assert dadurch ungültig. Diese Bedingung steht nicht mehr in `guard-aus-v8.mjs` und nicht mehr in `guard-objekte.sql`. Die Formel `GREATEST(V8.required_generation, state_v1.generation) + 1` bleibt die Installation und wird in `guard-ende.sql` geprüft, bevor der Abschlussassert läuft. Historische Pins, die Integritätsprüfung und `require_open_v1` bleiben.

Der PostgreSQL-17-Nachweis B26 führt den V9-Lebenszyklus auf der getrennten Testkomposition: Installation mit Abschlussassert, `COMMIT` und Readback; davor ist der Guard geschlossen und der Katalog-Assert besteht; der erste Vollnachweis erreicht `required_generation`, danach bestehen Assert, `require_open_v1` und der Alarm `current`; eine weitere gültige Generation besteht ebenfalls; ein veralteter und ein ungültiger Nachweis bleiben gesperrt, der Katalog-Assert besteht weiter; die bisherigen Negativtests bleiben; der positive Rückbau läuft nach dem erfolgreichen Vollnachweis, und der wiederhergestellte V8-Assert läuft vor `COMMIT`. `vollnachweis.sql` liegt ausserhalb des Production-Pakets. Die Fixture enthält `audit_v1` nicht; eine Schemaänderung würde den Katalog verschieben. Der Nachweis schreibt eine abgeschlossene Generation in die bestehenden Spalten, nachdem `assert_catalog_v1()` bestanden hat.

**Lokal geprüft, 02.12.2026, 00:31 Zürich:** `scripts/db/unsplash-budget-1/native.test.ts` auf PostgreSQL 17, 23 von 23 grün. `npm run typecheck`, `npm run check:exports` und `npm run build` sind grün. Der lokale Build setzt `VERCEL_ENV` nicht; `/` bleibt statisch, `/entdecken` ist dynamisch, weil die Seite Suchparameter und die öffentliche Inspiration liest. Diese Seiten wurden nicht geändert. Keine Anbieteranfrage, Budget bleibt 40.

**Prüfsummen des Production-Pakets:**

```
d3872e4610a9c35eaf435551600e12d691549380f3895048a732d0b734f61118  README.md
82dd2f9efaaebbb447047c1222447c346a6c4c4663164085e45b2ec778531476  anwenden.sql
b623ac0d7bef4da414a4f153d74314a4e720ea73f3383d84580dd1267e22ca68  guard-anfang.sql
5eded121b3552fdfff233d34c12142153ff703811ac003522ba93189788f78ed  guard-assert.sql
eb2cfe30d12c091b8aafe4ac7aa024e7671226638a1d4bc7a40bbff5ad699bac  guard-aus-v8.mjs
33b14e2d95a732455c20aae08559be928ed0f48c2b5b5f6184ec5e13f92995b1  guard-ende.sql
036cd07ed3dfba2a377aafd393a356da925023f48ac9c3db4e6259ed1f952ca8  guard-objekte.sql
73347bb8a5fde0de51fdf585baac790052b0e9172e8ad4a94e3266dcdf2698bb  integritaet.sql
3eb9e3a7802c23e112bb8d483cc78930c8f8d3d11e1edb719f13bb79e4d9aade  rollback.sql
```

`guard-anfang.sql`, `anwenden.sql`, `guard-assert.sql`, `integritaet.sql` und `rollback.sql` behalten die Prüfsumme des vorigen Heads. Die vier Development-Dateien bleiben bytegleich.

**Nächster Schritt:** Pflicht-CI dieses Heads. Vorher kein Ready, kein Merge, kein Deploy. Release 2 macht die frische Production-Vorprüfung und die gehostete Installation.

## 01.12.2026, 23:39 Zürich — #1329 verbleibende Abnahmelücken, lokal nachgewiesen

Dieselbe Sitzung, derselbe Draft #1329, Branch `cursor/unsplash-production-aktivierung-e59e`. Ausgangs-Head `36ef6b7e785aea9c7d4ea46eae38ae48051c4288`. Dessen Pflicht-CI bleibt grün und wird durch diesen Commit abgelöst. Die Pflicht-CI des neuen Heads ist beim Schreiben noch nicht gelaufen und wird hier nicht als grün geführt. Kein Ready, kein Merge, kein Deploy, keine Production-ENV, keine gehostete Datenbank, keine Anbieteranfrage, kein PrivacyBee, keine neuen Kosten. Budget-Adapter, die vier Development-SQL-Dateien, Design, Buchung und Preis bleiben.

- **R1.** Nach der anfänglichen Layoutkorrektur, zwei Frames, lässt `organisierenZeileBeobachten` manuelles Scrollen stehen. Der Regressionstest bei 375 px wechselt die Kategorie, prüft die freie erste Zeile und scrollt danach nach unten und oben, ohne Zurückspringen. Die bisherigen 50 Kombinationen bleiben in demselben Test.
- **R2.** Der positive PostgreSQL-17-Nachweis ist eine gesunde V8-Komposition, der vollständige Installer inklusive `guard-assert.sql`, `COMMIT`, Readback und der zwingende frische Vollnachweis (`require_open_v1` mit `P7902`). `required_generation` ist `GREATEST(V8, state_v1.generation)+1`. Die historischen Pins im Production-Paket bleiben. Die Testkomposition `scripts/db/unsplash-budget-test-komposition/` setzt nur Digests dieser Installation ein und ist kein Production-Katalog. Der unveränderte Installer bricht dort mit `UNSPLASH_BG1_GUARD_ABWEICHUNG` ab. Die synthetische Komposition bricht weiter mit `P7905` ab.
- **R3.** `psql -v ON_ERROR_STOP=1 -f` auf `anwenden.sql` und, getrennt, auf `rollback.sql`. `COMMIT` steht in der jeweiligen Datei. Der Rückbau akzeptiert nur den aktiven V9-Zustand. Eine höhere fremde `required_generation` und ein ausgetauschter Assert-Körper brechen mit `UNSPLASH_BG1_FREMDER_GUARD` ab und lassen V9 stehen. Gespeicherte V8-Körper und der wiederhergestellte Katalog werden verglichen. Der V8-Assert läuft vor `COMMIT`. Wiederherstellung und Löschen sind zwei Statements, damit der V9-Plan freigegeben wird, solange die Tabelle noch existiert.
- **R4.** Gemessen am 1. Dezember 2026, 23:24 Uhr Zürich, ohne Anmeldung: `https://jetnity-app.vercel.app/` HTTP 200, `https://jetnity-34gmxuzgd-jetnity-e1b93c82.vercel.app/` HTTP 302 auf `https://vercel.com/sso-api`. Der vorhandene Zugangsschutz genügt. Keine neue Schutzfunktion. Der eingeschaltete Testkandidat bekommt keine öffentliche Domain. Fehlt die Umleitung auf seiner eigenen Deployment-URL, ist er blockiert. Danach wird dieselbe Auslieferung veröffentlicht. Der Rückfall ist die vorherige Auslieferung.

**Lokal geprüft:** `lib/trips/organisieren-routing-1/browser.test.ts` grün, 50 Kombinationen und der Scroll-Regressionstest. `scripts/db/unsplash-budget-1/native.test.ts` auf PostgreSQL 17: 23 von 23 grün, darunter B26 mit vollständigem Assert, Readback, fremdem Abbruch und positivem Rückbau. `npm run typecheck`, `npm run check:exports` und `npm run build` sind grün. Der lokale Build setzt `VERCEL_ENV` nicht; `/` bleibt statisch, `/entdecken` ist dynamisch, weil die Seite Suchparameter und die öffentliche Inspiration liest. Diese zwei Seiten wurden in dieser Korrektur nicht geändert. Eine Production-Auslieferung mit `VERCEL_ENV=production` liest den Schalter pro Anfrage. Keine Anbieteranfrage, Budget bleibt 40.

**Nächster Schritt:** Pflicht-CI dieses Heads. Vorher kein Ready, kein Merge, kein Deploy. Release 2 macht die frische Production-Vorprüfung und die gehostete Installation.

## 01.12.2026, 12:47 Zürich — Pflicht-CI von `9373b629a` grün

Draft #1329, Branch `cursor/unsplash-production-aktivierung-e59e`. Der geprüfte Head ist `9373b629a2c61b8fc71222a29cc9e53e2a105ec0`. Alle 13 GitHub-Actions-Jobs sind `success`, darunter Typecheck, Lint & Build, Repository verification und Hosted V3 — native PostgreSQL 17 (main). Der kombinierte Status ist `success`. Vercel meldet «Deployment has completed» um 12:19 Uhr Zürich. Kein Ready, kein Merge, kein Deploy, keine Production-ENV, keine gehostete Datenbank, keine Anbieteranfrage, keine neuen Kosten.

**Nächster Schritt:** unabhängiges Exact-Head-Review durch den Technical Lead. Ready und Merge bleiben dort. Release 2 macht die frische Production-Vorprüfung und die gehostete Installation.

## 01.12.2026, 12:16 Zürich — CI von `82cec5f6`, Export und Paketspiegel

Die Pflicht-CI von `82cec5f6` ist rot. Die Repository-Prüfung nennt `dienstFuerProjekt` in `lib/travel-images/produktion.ts` als Export ohne Aufrufer. Die Funktion bleibt, der Export entfällt; sie wird nur innerhalb der Datei benutzt. `npm run check:exports` ist danach grün. Der Job «Hosted V3 — native PostgreSQL 17 (main)» endete mit `curl: (28) SSL connection timeout` beim PGDG-Paketspiegel, bevor ein Test lief. Das ist kein Befund an diesem SQL. Der Folge-Push startet die Pflicht-CI neu. Vorher kein Ready, kein Merge, kein Deploy.

## 01.12.2026, 11:28 Zürich — #1329 CHANGES REQUIRED, K1–K5

Dieselbe Sitzung, derselbe Draft #1329, Branch `cursor/unsplash-production-aktivierung-e59e`. Ausgangs-Head `8cbf12609448d40183154d827e1911d2e313b0c1`. Kein Ready, kein Merge, kein Deploy, keine Production-ENV, keine gehostete Datenbank, keine Anbieteranfrage, keine neuen Kosten.

- **K1.** Die Organisieren-Zeile misst dieselbe fixierte Leiste wie die Abnahme: `.workspace-bottom-nav` und `.workspace-cost-bar`. Eine Positionsänderung nach dem Rendern misst erneut. Die 50 Kombinationen bleiben. Reise-, Buchungs- und Preislogik bleiben.
- **K2.** Der Datenbank-Port trägt Umgebung, Projekt und Origin. Ein Development-Port gilt nicht für Production. Development zu Production, Production zu Preview, Schalter aus, fremdes Projekt, fehlende oder ungültige Dienstberechtigung und eine abgelehnte PostgREST-Authentisierung sind geprüft. Bei Ablehnung geht keine Anbieteranfrage hinaus.
- **K3.** Der Nachfolger ist `bg1_prod_unsplash_budget_v9` auf der V8-Komposition aus `scripts/db/official-truth-at-stage3/`. Fehlt eine erforderliche Guard-Funktion, bricht die Transaktion ab. Historische Pins bleiben. Digests entstehen in der Sitzung.
- **K4.** `anwenden.sql` hat kein `COMMIT`. `integritaet.sql` ist die bestehende Nachprüfung ohne deren `COMMIT`. Budget, Übergang und Prüfung liegen in einer Transaktion. Der Rückbau stellt die gespeicherten V8-Körper wieder her. B26 prüft das auf PostgreSQL 17 gegen die Repo-Komposition: Erfolg, fremde Abweichung, fehlender Guard, manipuliertes Objekt, Fehler vor COMMIT, Rollback. Die synthetische Komposition lässt `assert_catalog_v1()` schon vor Unsplash mit `P7905` fehlschlagen; `guard-assert.sql` bleibt der letzte Schritt vor einem echten COMMIT.
- **K5.** Ein Vercel-ENV-Wechsel gilt erst mit einer neuen Auslieferung. Der geschützte Kandidat bekommt keine öffentliche Domain, bevor dieselbe Auslieferung abgenommen ist. Rückfall: vorherige Auslieferung oder neue Auslieferung mit ausgeschaltetem Schalter. Keine öffentliche Testroute, Preview bleibt Preview.

**Lokal geprüft:** `lib/trips/organisieren-routing-1/browser.test.ts` grün, alle 50 Kombinationen. `lib/travel-images/budget.test.ts`, `produktion.test.ts`, `nennung.test.ts` und `lib/trips/organisieren/zeile-frei.test.ts` grün. `scripts/db/unsplash-budget-1/native.test.ts` auf PostgreSQL 17: B14–B26 grün, darunter fehlender Guard, fremdes Recht, fremde Tabelle, manipulierter Funktionskörper, Fehler vor COMMIT, Rollback und Wiederherstellung der V8-Pins. Die synthetische Komposition lässt `assert_catalog_v1()` mit `P7905` fehlschlagen; das ist der historische Pin, nicht eine gelockerte Prüfung. `npm run typecheck` und `npm run build` sind grün. Der lokale Build setzt `VERCEL_ENV` nicht; `/` und `/entdecken` bleiben dort statisch. Eine Production-Auslieferung setzt `VERCEL_ENV=production`, ruft `connection()` auf und macht diese zwei Seiten dynamisch. Ein Schalterwechsel braucht diese neue Auslieferung. Keine Anbieteranfrage, keine neue Abhängigkeit, Budget bleibt 40. Preview ohne Schlüssel bleibt statisch und schliesst keinen Dienst an.

**Nächster Schritt:** Pflicht-CI dieses Heads. Vorher kein Ready, kein Merge, kein Deploy. Release 2 macht die frische Production-Vorprüfung und die gehostete Installation. Die Pflicht-CI ist zum Zeitpunkt dieses Eintrags noch nicht gelaufen.

## 01.12.2026, 01:20 Zürich — Unsplash Production-Aktivierung, neuer Draft

Die Sätze dieses Eintrags zu «kein neuer Build» und zur offenen Layoutprüfung sind durch den Eintrag 11:28 ersetzt.

PO-Gesamtfreigabe vom 01.12.2026. #1326 ist gemergt. Ausgang ist `main` `44fb5676ae25c0dc0062d615006f9f49cb708459`. Genau ein neuer Draft auf `cursor/unsplash-production-aktivierung-e59e`. #1323, #1324, #1325 und #1327 bleiben unberührt. Kein Ready, kein Merge, kein Deploy, keine Production-ENV, keine gehostete Datenbank, kein PrivacyBee, keine Anbieteranfrage, keine neuen Kosten.

- **A.** `UNSPLASH_PRODUCTION_ENABLED` ist serverseitig und standardmässig aus. Nur `true` oder `1` schalten ein. Production braucht zusätzlich `VERCEL_ENV=production`, genau `qscbgcdmivbbnzrcyegn`, einen Dienst-JWT mit `role=service_role` und diesem `ref`, einen gültigen `UNSPLASH_ACCESS_KEY` und eine positive Budgetfreigabe. Development bleibt am bekannten Development-Origin. Preview schliesst keinen Dienst an. `providerOpsZustand` bleibt für die übrigen Anbieter hart aus.
- **B.** Weiter das Paket `scripts/db/unsplash-budget-1/`: 40 JSON-Aufrufe, Suche und Meldung gemeinsam, offene Sendung, atomare Reservierung, Limitsperre, vollständiger Körper, Fail-closed. Kein Ersatzzähler, kein höheres Budget. Die vier SQL-Prüfsummen bleiben.
- **C.** `scripts/db/unsplash-budget-production-1/` ist der BG1-Nachfolger. Die V6-Erfassung sieht nur die fünf `EXECUTE`-Rechte für `service_role`. Schema, drei Tabellen mit `FORCE RLS`, vier Indizes, eine Sequenz, acht Constraints, drei Policies und `ist_dienst()` werden zusätzlich gezählt und bei Abweichung abgelehnt. Kein erfundener Katalogdigest. `assert_catalog_v1()` wird nicht ersetzt; lehnt sie ab, schreibt die Transaktion nicht fest.
- **D.** `unsplashProduktionsprobe` ist serverseitig und hat keine Route. Production-Antworten von `/api/travel-images` sind `private, no-store`. Startseite und «Entdecken» lesen den Schalter pro Anfrage. Ein ENV-Wechsel braucht keinen neuen Build. Das Ausschalten liefert wieder das Motiv, ohne weiteren Anbieteraufruf.
- **E.** Negative Proben für Schalter, Projekt, Preview, Schlüssel, Dienst, fehlendes Budget, Sperre und Abschaltung. B26 prüft Installation, Katalogdelta, fremdes Recht, fremde Tabelle, ablehnenden Guard und Rollback auf PostgreSQL 17. Keine echte Anbieteranfrage.

**Lokal geprüft, vor dem ersten Push:** 90 Bild- und Budget-Tests grün, darunter die negativen Production-Tore und die Abschaltung. `scripts/db/unsplash-budget-1/native.test.ts` auf PostgreSQL 17: B14–B26 grün, inklusive Installation, Katalogdelta, fremdem Recht, fremder Tabelle, ablehnendem `assert_catalog_v1` und Rollback. `npm run typecheck` und `npm run build` grün. Der lokale Build setzt `VERCEL_ENV` nicht; `/` und `/entdecken` bleiben dort statisch. Ein Production-Build liest `VERCEL_ENV=production` und ruft `connection()` auf, dadurch werden diese zwei Seiten dynamisch. Der Schalter selbst braucht keinen neuen Build. Keine Anbieteranfrage, keine neue Abhängigkeit, Budget bleibt 40. Preview ohne Schlüssel bleibt statisch und schliesst keinen Dienst an.

**CI `e2b466261`:** Repository verification rot. Neu war nur, dass `UNSPLASH_ACCESS_KEY` in `produktion.ts` und `unsplash.ts` stand. Der Name bleibt allein in `unsplash.ts`; die Tore bekommen den Wert als Argument. Dieselbe Prüfung fällt auf `main` `44fb5676` bereits bei `fluege-375-light Zeile ragt in die Leiste` mit denselben Koordinaten aus. Das ist keine Folge dieses Slices.

**Nächster Schritt:** Pflicht-CI auf dem neuen Exact-Head, danach unabhängiges Review. Vorher kein Ready, kein Merge, kein Deploy. Die Installation bleibt bei Release & Production 2. Die Layoutprüfung auf `main` bleibt offen und gehört nicht in diesen Draft.

## 30.11.2026, 20:39 Zürich — #1326 K1 Ecken der Reisekarte, K2 iPhone-Umgebung

Dieselbe Sitzung, derselbe Branch `cursor/unsplash-ortsbilder-e59e`, nur Draft-PR #1326. Ausgangs-Head `b09b1e5c8f20fc29127c5a0e8c08ed9a2ac6cbbc`. Pflicht-CI dieses Vorgängers: [46335306486](https://github.com/Jetnity/jetnity/actions/runs/46335306486). Kein neuer PR, kein Rebase, kein Ready, kein Merge, kein Deploy, keine ENV-Änderung, keine Installation, keine gehostete Datenbank. Unsplash-Adapter, SQL-Paket, Budget, Datenschutztext und die bereits bestandenen Funktionen bleiben. A4 bleibt. TalkBack bleibt NOT_RUN und ist kein Merge-Blocker. Das bisherige PO-Go gilt nicht für eine Neuinstallation.

- **K1.** Auf der Reisekarte sitzt der Bildnachweis unten links am Bild (`ecke="unten-links"`), das Aktionsmenü bleibt oben rechts. Der geschlossene Nachweis behält `z-index: 5`. Das Feld ist links verankert, öffnet nach unten und bleibt in der Karte. Das Menü darf nicht in die 44-px-Fläche des ⓘ wachsen. Organisieren, Hero, Inspiration und Etappenplan behalten ihre Ecken. Ohne Foto und bei einer fehlenden Bilddatei bleibt das neutrale Motiv, ohne ⓘ. Der Nachweis bleibt ausserhalb des Reise-Links.
- **K2.** Kein Auth-Umbau. `app/(public)/reisen/page.tsx` erzeugt den bestehenden Supabase-Serverclient und liest `getUser()`, bevor Gast und Konto sich verzweigen. Der bestätigte Laufzeitfehler ist der Text von `assertEnvAnon()` in `lib/supabase/server.ts`: `NEXT_PUBLIC_SUPABASE_URL` oder `NEXT_PUBLIC_SUPABASE_ANON_KEY` fehlt beim Laden des Moduls. Die Prüfung bleibt. Diese Korrektur setzt keine Variable und liest keinen Schlüssel.
- **iPhone-Nachtest.** Diese Cloud-Umgebung und ein `next dev` auf Loopback sind vom iPhone aus nicht erreichbar. Es wird kein Tunnel und kein neuer Anbieter eingerichtet. Der bestehende lokale Weg gilt nur auf einem Rechner im selben Netz wie das iPhone, mit den beiden öffentlichen Variablen der bestehenden DEVELOPMENT-Umgebung. Eine Vercel-Preview braucht ein separates PO-Go und danach einen neuen Build dieses Branches, weil `NEXT_PUBLIC_*` beim Build eingesetzt wird. Nur diese Namen: `NEXT_PUBLIC_SUPABASE_URL` und `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Ziel: Vercel Preview, nur dieser Branch, Werte der bestehenden öffentlichen DEVELOPMENT-Umgebung, Rolle anon. Keine Production-Schlüssel und keine Übernahme einer anderen Branch-Konfiguration. Eine Preview ist nicht Development: `VERCEL_ENV` bleibt `preview`. Der Budget-Adapter schliesst nur bei `VERCEL_ENV=development` und nur an den bekannten DEVELOPMENT-Origin an. Production bleibt hart aus.
- **Lokal geprüft, ohne Unsplash-Netz.** `lib/trips/my-trips-premium-hub-ux-1.test.ts` enthält die Regression der Ecken. `scripts/reisekarte-ecken/abnahme.mjs` misst die echten Komponenten in Chrome und in Playwright-WebKit: 320, 390 und 1280 px, hell und dunkel, 100 % und 200 % Schrift, Tastatur, Trefferfläche mindestens 44 px, kein verschachteltes Bedienelement, geöffnetes Menü und geöffnetes Feld ohne Überdeckung und ohne abgeschnittenes Popover. WebKit hier ist die Engine-Simulation, kein Safari auf einem iPhone und kein VoiceOver.

**Nächster Schritt:** unabhängiges Exact-Head-Review durch den Technical Lead und der gezielte Work-Nachtest, nachdem die Pflicht-CI dieses Heads grün ist. Vorher kein Ready, kein Merge, kein Deploy, keine Installation. Die Pflicht-CI dieses Heads ist zum Zeitpunkt dieses Eintrags noch nicht gelaufen.

## 30.11.2026, 02:23 Zürich — #1326 Nachprüfung unabhängig von der Locale

Dieselbe Sitzung, derselbe Branch `cursor/unsplash-ortsbilder-e59e`, nur Draft-PR #1326. Ausgangs-Head `17c42138b3d871551e24e105661809001f6947e5`. Die DEVELOPMENT-Installation am 30.11.2026, 02:12 Uhr Zürich, wurde sicher abgebrochen: Vorprüfung PASS, Nachprüfung FAIL `P0001`, kein COMMIT, keine verbliebenen Budget-Objekte. Ursache war die Locale-Sortierung des Objektbestands, nicht ein fehlendes Objekt. Kein neuer PR, kein Rebase, kein Ready, kein Merge, kein Deploy, keine Installation, keine ENV, keine Änderung der gehosteten Datenbank, ihrer Locale, von Auth oder bestehender RLS. ADR-0262. Die Budget-Logik A und die Zielabsicherung B bleiben. A4 bleibt. Das bisherige PO-Go gilt nur für `17c42138b` und reicht für eine Neuinstallation nicht.

- **Nachprüfung.** Textuelle Sortierschlüssel in `nachpruefung.sql` nutzen `COLLATE "C"`: Objektbestand, Identität, Constraints, Funktionssignaturen. Die erwarteten Zeichenketten und die Rechte-, RLS- und Funktionskörperprüfungen bleiben.
- **B25.** Zwei isolierte PostgreSQL-17-Cluster. Locale C, und `en_US.UTF-8` mit ICU-Provider und ICU-Locale `en-US`. Jeweils Vorprüfung, Installation, Nachprüfung, COMMIT, Rückbau. Danach fehlen ein Index, eine zusätzliche Tabelle, eine geänderte Identität, ein umbenannter Constraint und eine veränderte Funktionssignatur. Jeder Fall bricht ab und hinterlässt kein Schema. B19–B24 bleiben.
- **Nicht angewendet.** Kein Lauf auf DEVELOPMENT oder Production.

**Lokal geprüft, isoliertes PostgreSQL 17.12, keine gehostete Datenbank.** `native.test.ts` 22/22, darunter B19–B25. Prüfsummen SHA-256: `install.sql` 13'831 Bytes `31a44306b6a86fcf4dbe642f766a80dac55e0eb5b15460c964c4057f28685b8b`, `rollback.sql` 2'488 Bytes `e0c0063a3727e5c28491c4ecb2275aad5553d9ad9c7f00aa1cb5c65731808da7`, `vorpruefung.sql` 1'198 Bytes `f4608f274d357f0fe765e07f302b5763f184a98e36225d175b2cd65bb93780b3`, `nachpruefung.sql` 15'729 Bytes `1409bb3cd58c7d4acb1bbc1e6f9b2ade6ddfbdef3ebf6ef27bba19b31bdd9c08`. Die Pflicht-CI dieses Heads ist zum Zeitpunkt dieses Eintrags noch nicht gelaufen. Sie darf hier nicht als grün gelten.

**Nächster Schritt:** unabhängiger Exact-Head-Review durch Jetnity Arbeitsplan Update 9, nachdem die Pflicht-CI dieses Heads grün ist und B25 in den Quota-Logs als bestanden steht. Danach braucht eine Neuinstallation ein neues ausdrückliches PO-Go. Vorher kein Ready, kein Merge, kein Deploy.

## 30.11.2026, 00:54 Zürich — #1326 nur der fehlende A1-Nachweis über zwei Prozesse

Dieselbe Sitzung, derselbe Branch `cursor/unsplash-ortsbilder-e59e`, nur Draft-PR #1326. Ausgangs-Head `981fb379b3a62b98ce90ff8d5e978db94fe9ba19`. Pflicht-CI dieses Vorgängers: [46320736254](https://github.com/Jetnity/jetnity/actions/runs/46320736254), 12/12, Quota 139/139, PostgreSQL 17.12, B19–B23 in den Logs. Das war kein Review-PASS und kein Dev-Installations-Go. Technical Lead: CHANGES REQUIRED. A bleibt TEIL-PASS, B PASS, C PASS, D PASS. A2, B1, D1, D2, D3, D4 und C werden nicht wieder geöffnet. Kein neuer PR, kein Rebase, kein Force-Push, kein Ready, kein Merge, kein Deploy, keine Installation, keine ENV, keine gehostete Datenbank, auch nicht DEVELOPMENT. Production bleibt im Code hart aus. A4 bleibt. TalkBack NOT_RUN.

- **A1, nur der Nachweis.** Der Adapter schliesst die Sendung unverändert erst nach vollständig gelesenem Körper. Neu ist B24 in `scripts/db/unsplash-budget-1/native.test.ts`. Zwei tatsächlich getrennte Node-Prozesse laden `unsplashOrtsfoto`. Der Port ruft die installierten Funktionen `unsplash_budget_freigeben`, `unsplash_budget_sendung_schliessen` und `unsplash_budget_sperren` auf. Prozess A erhält einen abgebrochenen Antwortkörper, lässt genau eine Sendung und genau einen gezählten Aufruf stehen und hat genau einmal `api.unsplash.com/search/photos` berührt. Prozess B startet danach, mit eigener PID, und löst keinen zweiten API-Aufruf aus. Grund `limit`. Die SQL-Dateien sind unverändert.
- **Nicht angewendet.** Das Paket liegt weiter nur unter `scripts/db/unsplash-budget-1/`. `supabase/migrations` und die Workflow-Dateien gegenüber `main` sind unberührt. #1323, #1324, #1325 und #1327 sind unberührt.
- **Offen, unverändert.** PrivacyBee, `unsplash.com/privacy`, ⓘ-Bestätigung HOLD, Meldeverfahren, automatische Auswahl, Production-Zulassung, PO-Go für DEVELOPMENT, echte API, echte Preview des Budget-Adapters, Safari, iPhone, VoiceOver, TalkBack.

**Lokal geprüft, isoliertes PostgreSQL 17.12, keine gehostete Datenbank.** `native.test.ts` 21/21, darunter B19–B24. Prüfsummen SHA-256 unverändert: `install.sql` 13'831 Bytes `31a44306b6a86fcf4dbe642f766a80dac55e0eb5b15460c964c4057f28685b8b`, `rollback.sql` 2'488 Bytes `e0c0063a3727e5c28491c4ecb2275aad5553d9ad9c7f00aa1cb5c65731808da7`, `vorpruefung.sql` 1'198 Bytes `f4608f274d357f0fe765e07f302b5763f184a98e36225d175b2cd65bb93780b3`, `nachpruefung.sql` 15'530 Bytes `25f3b4c9482f9077ca742f5bf8282771031c4bcd79b950ddae0f4ddb20368285`. Die Pflicht-CI des neuen Heads ist zum Zeitpunkt dieses Eintrags noch nicht gelaufen. Sie darf hier nicht als grün gelten.

**Nächster Schritt:** unabhängiger Exact-Head-Review durch Jetnity Arbeitsplan Update 9, nachdem die Pflicht-CI dieses Heads grün ist und B24 in den Quota-Logs als bestanden steht. Danach wartet die Installation auf ein ausdrückliches PO-Go. Vorher kein Ready, kein Merge, kein Deploy, kein Dev-Installations-Go.

## 29.11.2026, 23:34 Zürich — Korrektur #1326: vollständiger Körper, Sendungskennung, Origin, Nachprüfung vor COMMIT

Dieselbe Sitzung, derselbe Branch `cursor/unsplash-ortsbilder-e59e`, nur Draft-PR #1326. Ausgangs-Head `38ba3199b223e10ca88bfe8c7bdb242fa61f5b81` war der live geprüfte Exact-Head (Pflicht-CI 46306855345, 12/12 success, Quota 138/138, B19–B22 in den Logs, SHA-256 4/4). Technical Lead: CHANGES REQUIRED, Dev-Install NO-GO. Option A bleibt. C bleibt geschlossen; diese Korrektur ändert den nativen Test nur um die neuen Fälle. Kein neuer PR, kein Rebase, kein Force-Push, kein Ready, kein Merge, kein Deploy, keine ENV-Änderung, keine gehostete Datenbank, auch nicht DEVELOPMENT. ADR-0261. A4 bleibt. TalkBack NOT_RUN.

- **A1.** `apiAnfrage` schliesst die Sendung nicht mehr nach Status und Limit-Headern. Suche und Meldung schliessen erst, wenn der Körper vollständig gelesen ist. Ein Abbruch lässt die Sendung stehen. Der Adaptertest mit einem abbrechenden Strom erwartet danach keinen zweiten Aufruf.
- **A2.** `freigeben` vergibt eine UUID. `sendung_schliessen(uuid)` und `sperren(integer, uuid)` löschen nur die Zeile derselben Kennung. B23: eine fremde Kennung schliesst nicht, eine Limitsperre mit fremder Kennung lässt die Zeile stehen, eine spätere Freigabe übersteht die alte Kennung. Der Adapter übergibt die Kennung, die er bekommen hat.
- **B1.** Erlaubt ist nur der vollständige DEVELOPMENT-Origin über HTTPS ohne abweichenden Port. `:8443` schliesst nicht an und trennt eine schon angeschlossene Datenbankverbindung. Production, Preview, HTTP und fremde Hosts bleiben ausgeschlossen. Keine neue ENV.
- **D1–D4.** Die Nachprüfung erfasst Spaltenrechte, `MAINTAIN`, `BYPASSRLS` am Katalog, Constraints, `NOT NULL`, Identität und zusätzliche Trigger. `install.sql` hat kein `COMMIT`. Die Nachprüfung schreibt fest. B22: Fehler vor dem ersten `DROP`, Fehler nach einem `DROP` (die Funktion kommt zurück), Fehler in der Installation und Fehler in der Nachprüfung hinterlassen keinen Teilzustand. Ein zusätzlicher Trigger, `GRANT MAINTAIN` und ein Spaltenrecht an `anon` führen zum STOPP und zum Rückbau.
- **Nicht angewendet.** Das SQL-Paket ist auf keiner gehosteten Datenbank installiert. Ein Dev-Installations-Go gibt es in diesem Auftrag nicht.
- **Offen, unverändert.** PrivacyBee, `unsplash.com/privacy`, ⓘ-Bestätigung HOLD, Meldeverfahren, automatische Auswahl, Production-Zulassung, PO-Go für DEVELOPMENT, echte API, echte Preview, Safari, iPhone, VoiceOver, TalkBack.

**Lokal geprüft, isoliertes PostgreSQL 17, keine gehostete Datenbank.** `native.test.ts` 20/20, darunter B19–B23. Travel-Image-Tests 81/81, darunter der abbrechende Körper und die Kennung am Adapter. Prüfsummen SHA-256: `install.sql` `31a44306b6a86fcf4dbe642f766a80dac55e0eb5b15460c964c4057f28685b8b`, `rollback.sql` `e0c0063a3727e5c28491c4ecb2275aad5553d9ad9c7f00aa1cb5c65731808da7`, `vorpruefung.sql` `f4608f274d357f0fe765e07f302b5763f184a98e36225d175b2cd65bb93780b3`, `nachpruefung.sql` `25f3b4c9482f9077ca742f5bf8282771031c4bcd79b950ddae0f4ddb20368285`. Die Pflicht-CI dieses Heads ist zum Zeitpunkt dieses Eintrags noch nicht gelaufen. Sie darf hier nicht als grün gelten.

**Nächster Schritt:** unabhängiger Exact-Head-Review, nachdem die Pflicht-CI dieses Heads grün ist, einschliesslich «Hosted V3 — native PostgreSQL 17 (quota)». Danach wartet die Installation auf ein ausdrückliches PO-Go. Vorher kein Ready, kein Merge, kein Deploy, keine Installation.

## 29.11.2026, 20:14 Zürich — Korrektur #1326: offene Sendung, gebundene DEVELOPMENT-URL, Nachprüfung

Dieselbe Sitzung, derselbe Branch `cursor/unsplash-ortsbilder-e59e`, nur Draft-PR #1326. Ausgangs-Head `5a6c9f13d10e779909e803ed011040caad8d51f5` war unverändert (CI-Lauf 46268493436, 14/14 grün, 15:06 Zürich). Technical Lead: NO-GO, kein Dev-Installations-Go. Kein Ready, kein Merge, kein Deploy, keine ENV-Änderung, kein Schlüssel, keine gehostete Datenbank, auch nicht DEVELOPMENT. ADR-0260. A4 aus ADR-0258 ist unverändert. TalkBack NOT_RUN. PostgreSQL 17 in der Pflicht-CI aus ADR-0259 bleibt; der native Test wurde nur um die neuen Fälle erweitert.

- **A. Offene Sendung.** `unsplash_budget_freigeben` schreibt die Zeile, bevor der Aufruf hinausgeht. Ein zweiter Prozess bekommt keine Freigabe, solange sie steht. `unsplash_budget_sperren` entfernt sie nur zusammen mit der gespeicherten Limitsperre. B20 beendet den ersten Prozess mit SIGKILL nach dem Ausführen und vor dem Festschreiben: die Sperrzeile fehlt, die Sendung bleibt, der zweite Prozess sendet nicht. B21 hält die Sendung in einem Prozess offen, bis die Antwort verarbeitet ist. B19: von 12 gleichzeitigen Freigaben bleibt genau eine. Eine verlorene Antwort oder eine Zeitüberschreitung läuft nicht von selbst ab; eine verarbeitete HTTP-Antwort ohne Limit, auch ein Fehlerstatus, nimmt die Sendung weg und erlaubt einen späteren Versuch.
- **B. Projekt-URL.** Der Adapter schliesst nur bei `VERCEL_ENV=development` und nur an `https://` plus `ENTWICKLUNGS_PROJEKT_REF` plus `.supabase.co` an. Fremde URL, Production-URL und HTTP schliessen nichts an. Preview bleibt ohne Adapter. Keine neue ENV.
- **D. Nachprüfung und Transaktion.** Die Nachprüfung vergleicht den vollständigen Funktionskörper, Eigentümer, effektive Rechte und die drei Policy-Bedingungen. `install.sql` und `rollback.sql` sind Transaktionen. B22: ein Fehler in beiden lässt keinen Teilzustand und entfernt keine fremde Abhängigkeit. B18 bleibt.
- **Nicht angewendet.** Das SQL-Paket ist auf keiner gehosteten Datenbank installiert.
- **Offen, unverändert.** PrivacyBee, `unsplash.com/privacy`, ⓘ-Bestätigung HOLD, Meldeverfahren, automatische Auswahl, Production-Zulassung, PO-Go für DEVELOPMENT, echte API, echte Preview, Safari, iPhone, VoiceOver, TalkBack.

**CI.** Der erste Push dieser Korrektur (`35e9a5db3`, Lauf 46302110088) fiel in «Repository verification»: eine verlorene Antwort erwartete der alte Test noch einen zweiten Aufruf. `f6c4e0b9412c0e3c361e8e32c2ca04d7ec69e4cc` stellt den Test auf die geschlossene Sendung. Lauf [46303968655](https://github.com/Jetnity/jetnity/actions/runs/46303968655) auf diesem Head: conclusion success, 29.11.2026, 21:26 Zürich. 13 Check-Runs success, darunter «Repository verification» und «Hosted V3 — native PostgreSQL 17 (quota)» (PostgreSQL 17.12, B19–B22 `ok`, `# fail 0`). Vercel-Status success. Dieser Statuseintrag folgt danach und ändert nur die Aufzeichnung.

**Nächster Schritt:** unabhängiger Exact-Head-Review. Danach wartet die Installation auf ein ausdrückliches PO-Go. Vorher kein Ready, kein Merge, kein Deploy.

## 29.11.2026, 14:11 Zürich — Korrektur #1326: Sperre, kein lokaler Zähler, PostgreSQL 17, enger Rückbau

Dieselbe Sitzung, derselbe Branch `cursor/unsplash-ortsbilder-e59e`, nur Draft-PR #1326. Ausgangs-Head `a4e4c94c9989311b2e8e5c8163f58c1cf04f2c55` war unverändert (CI-Lauf 46258233473 grün). Technical Lead: NO-GO, kein Dev-Installations-Go. Kein Ready, kein Merge, kein Deploy, keine ENV-Änderung, kein Schlüssel, keine gehostete Datenbank, auch nicht DEVELOPMENT. ADR-0259. A4 aus ADR-0258 ist unverändert. TalkBack NOT_RUN.

- **A. Sperre.** `pausieren` wertet das Schreiben aus. Schlägt es fehl, hält `budgetSperreHalten` jede Instanz dieser Prozesskopie an. Es gibt keinen Ersatz, der Anfragen freigibt. Vor `fetch` prüft `budgetDarfSenden` die gemeinsame Sperre unter derselben Beratungssperre. Eine schon abgesendete Anfrage wird nicht zurückgeholt. Eine Übertragung, die den Datenbankserver nie erreicht, sehen andere Prozesskopien nicht; sie brauchen vor dem Absenden eine positive Freigabe, und Fehler zählen als Nein.
- **B. Kein lokaler Zähler.** `budgetQuelle` ist nur noch `gemeinsam` oder `null`. `budgetBereitstellen` schliesst nur bei `VERCEL_ENV=development` an. Production bleibt hart aus. Preview und `next dev` rufen nicht auf. Keine neue ENV, kein neuer Schlüssel, keine neuen Kosten.
- **C. PostgreSQL 17.** `scripts/db/unsplash-budget-1/native.test.ts` verlangt Major 17 und steht in `HOSTED_PG17_QUOTA_FILES`. Der bestehende Job «Hosted V3 — native PostgreSQL 17 (quota)» führt ihn aus. Lokal gelesen: PostgreSQL 17.12, isoliert, ohne gehostete Datenbank. DEVELOPMENT wurde zuvor als 17.6 gelesen; beides ist Major 17. Ein früherer Lauf auf PostgreSQL 16 zählt nicht. B01–B11 und B14–B18 lokal PASS, einschliesslich 60 paralleler Verbindungen und des Rückbaus bei fremder Abhängigkeit. B12 und B13 PASS in den Einheitstests ohne Datenbank. Der AA-Revisionspin der beiden Selektordateien ist auf die neuen Bytes nachgezogen; der Probe-Ablauf selbst ist unverändert.
- **D. Rechte und Rückbau.** Die Nachprüfung sichert Eigentümer, Funktionskörper, Policies und effektive Rechte. Der isolierte Test setzt `BYPASSRLS` und erwartet trotzdem kein `SELECT`. `rollback.sql` hat kein `CASCADE` und bricht bei einer fremden Abhängigkeit ab. Vorprüfung, Nachprüfung und Rückbau laufen nur lokal.
- **Nicht angewendet.** Das SQL-Paket ist auf keiner gehosteten Datenbank installiert. Schema und Funktionen fehlen auf DEVELOPMENT, bis ein ausdrückliches PO-Go kommt.
- **Offen, unverändert.** PrivacyBee, `unsplash.com/privacy`, ⓘ-Bestätigung HOLD, Meldeverfahren, automatische Auswahl, Production-Zulassung, PO-Go für DEVELOPMENT, echte API, echte Preview, Safari, iPhone, VoiceOver, TalkBack.

**Nächster Schritt:** unabhängiger Exact-Head-Review dieses Korrekturstands. Danach wartet die Installation auf ein ausdrückliches PO-Go für die gehostete DEVELOPMENT-Datenbank. Vorher kein Ready, kein Merge, kein Deploy.

## 29.11.2026, 12:01 Zürich — PO-/TL-Auftrag #1326: Option A vorbereitet, A4 korrigiert, nicht angewendet

Dieselbe Sitzung, derselbe Branch `cursor/unsplash-ortsbilder-e59e`, nur Draft-PR #1326. Ausgangs-Head `2135fb1652840db25100070100ec592de28b8ef2` war unverändert (CI-Lauf 46212383876, 14/14 grün). Kein Ready, kein Merge, kein Deploy, keine ENV-Änderung, kein Schlüssel, keine gehostete Datenbank, auch nicht DEVELOPMENT. ADR-0258.

- **Option A.** Paket `scripts/db/unsplash-budget-1/` (install, rollback, vorpruefung, nachpruefung, README, `checksums.sha256`). Adapter `lib/travel-images/budget-datenbank.ts` am bestehenden Port `GemeinsamesBudget`. Production schliesst ihn nicht an. Ohne erreichbaren Zähler kein Aufruf von `api.unsplash.com`.
- **Lokal, isoliert, PostgreSQL 16.** `scripts/db/unsplash-budget-1/native.test.ts`: B01–B11 und B14–B15 PASS, 60 parallele Verbindungen, genau 40 Erfolge. B12 und B13 PASS in `lib/travel-images/budget.test.ts` (ohne Datenbank: fehlender Adapter, Production bleibt aus). Kein gehosteter Lauf. Die CI installiert das Paket nicht. Der Nachweis importiert `pg` und steht dafür auf der geprüften Importeurliste in `scripts/db/official-truth-v3-node-postgres-transport-1/boundary.test.ts`. Das ist kein zweiter Laufzeittransport.
- **A4.** Vorher FAIL (Satz ohne Live-Region, Fokus blieb auf «Offen»). Nachher: dauerhaftes `role="status"`, `aria-live="polite"`. TalkBack NOT_RUN.
- **Offen, unverändert.** PrivacyBee, `unsplash.com/privacy`, ⓘ-Bestätigung HOLD, Meldeverfahren, automatische Auswahl, Production-Zulassung, PO-Go für DEVELOPMENT, echte API, echte Preview, Safari, iPhone, VoiceOver, TalkBack.

**Nächster Schritt:** unabhängiger Exact-Head-Review. Danach wartet die Installation auf ein ausdrückliches PO-Go für die gehostete DEVELOPMENT-Datenbank. Vorher kein echter Preview-Test.

## 29.11.2026, 02:08 Zürich — TL-Korrektur #1326, Rest: Prüfskripte, WebKit-Simulation, Bestand an den Code angeglichen

Dieselbe Sitzung, derselbe Branch `cursor/unsplash-ortsbilder-e59e`, nur Draft-PR #1326. Kein Ready, kein Merge, kein Deploy, keine ENV-Änderung, kein Schlüsselzugriff, keine Hosted-DB- oder CMS-Schreibzugriffe, keine Zusatzkosten, keine Überwachung. Der Eintrag «PO-Ergänzung» darunter bleibt gültig (Marken-Linkvorschau, Share-Datei). Dieser Eintrag schliesst den Prüf- und Dokumentationsrest des TL-Auftrags vom 28.11.2026.

- **PR-A-Skripte erneut ausgeführt**, gegen den lokalen Production-Build mit Testdaten (kein echter Schlüssel). `dunkelstart.mjs`: 80/80 bestanden, Negativkontrollen 8/8, Pixel-Negativkontrollen 4/4, Exit 0. `abnahme.mjs` (Chromium und WebKit, 390/1440/320/430, hell und dunkel, Konto-Prüfstand dabei): 224 Erfassungen, Exit 0. `tastatur-a11y.mjs`: 22 PASS, 1 FAIL, 1 HINWEIS. Die Bildprüfungen E1–E4 (ⓘ per Enter, UTM-Links, Tab ins Feld, Escape zurück) sind PASS. Der FAIL ist A4 und liegt ausserhalb der Bilder: der Satz «Diese Ansicht ist ohne Suche in Offen.» steht nicht in einer Live-Region. H2b bleibt ein bestehender Hinweis (`aria-invalid` nicht gesetzt). A4 wurde nicht abgeschwächt.
- **Unsplash-Abnahme** (`scripts/unsplash-ortsbilder/abnahme.mjs`, frischer Server je Modus, Testdaten): Chromium normal 910/910, Ausfall 336/336, ohne gemeinsamen Speicher 334/334, alle Exit 0. WebKit über den TLS-Vorsatz (selbst erzeugtes Zertifikat, `https://127.0.0.1:3480`): **910/910 PASS, Exit 0**. Das ist eine Engine-Simulation, kein Safari auf Mac oder iPhone, kein VoiceOver, kein TalkBack.
- **Bestand.** `ARCHITECTURE.md` §5b beschreibt die Meldung bei tatsächlicher Darstellung und das eine Budget von 40 für Suche, Meldung und Wiederholung. ADR-0255 Punkt 3 und Offen (e) sowie ADR-0256 Offen (c) und (f) sind fortgeschrieben: Miniaturen haben ein ⓘ, die PR-A-Skripte sind gelaufen. Nachweis, ungesendete Anfrage und Datenschutzentwurf: `docs/UNSPLASH_ZULASSUNG_UND_ATTRIBUTION_2026-11-28.md`, `docs/UNSPLASH_DATENSCHUTZ_ENTWURF_2026-11-28.md`.
- **Nicht gemessen (NOT_RUN).** Echte Unsplash-API, echte Preview, Production, echtes Safari/iPhone, VoiceOver, Android/TalkBack. Ein prozesslokaler Zähler ist kein globaler Budget-PASS. PrivacyBee-Inhalt ungelesen. Die Anfrage an Unsplash wurde nicht gesendet.
- **CI auf `12ac46e96` (29.11.2026, 02:36 Zürich): Lint rot, 9 Fehler `react-hooks/refs`.** `useFotoBild` gab ein `useRef` im selben Objekt wie `onLoad` und `onError` zurück; das Lesen jeder Eigenschaft beim Rendern gilt als Ref-Zugriff. Der Nachhol-Rückruf ist jetzt eine Funktion (`knoten`), kein Ref-Objekt. `npx eslint` auf den vier Dateien Exit 0, `flaechen.test.ts` 11/11, `tsc` Exit 0. Der Rest der CI dieses Laufs (native PostgreSQL-Jobs) war grün. «Typecheck, Lint & Build» fiel nur, weil der Lint-Job Voraussetzung ist.

**Nächster Schritt (Technical Lead / PO):** unabhängiger Exact-Head-Review dieses Draft. Danach die echte Preview (Graz, Bali, Startseite, Entdecken, ⓘ, Meldung, Motiv, Budget) durch TL/Work, ohne Production. Production-Schlüssel, Freigabe der Anwendung, ⓘ-Attribution und der Datenschutzhinweis bleiben Release-Notizen. Das gemeinsame Budget braucht einen Entscheid (Optionen A–E in der Zulassungsnotiz); bis dahin bleibt Preview ohne Adapter auf dem Motiv.

## 29.11.2026 — PO-Ergänzung im selben Draft-PR #1326: Marken-Linkvorschau, ungenutzte Share-Datei entfernt

PO-Entscheid 29.11.2026, 00:05 Zürich, dieselbe Sitzung und derselbe Branch `cursor/unsplash-ortsbilder-e59e`, nur Draft-PR. Kein Ready, kein Merge, kein Deploy, keine ENV-Änderung, kein Schlüsselzugriff, keine Hosted-DB- oder CMS-Schreibzugriffe, keine Zusatzkosten, keine Überwachung. Entscheidung: ADR-0257 (vorläufige Nummer auf diesem Branch; beim Sync neu zuordnen, falls ein anderer PR sie schon belegt).

- **Linkvorschau.** `public/images/jetnity-og.jpg` ersetzt `hero-bali-og.jpg`: vorhandene Wortmarke `public/brand/jetnity-logo.png` (dunkle Pixel weiss, Lime-Akzent bleibt citrus-400) auf dem Markengrund des neutralen Motivs (`.jet-motiv`), Satz der Startseite «Deine ganze Reise. Intelligent an einem Ort.». 1200 × 630, Baseline-JPEG, 53919 Bytes, SHA-256 `89f75b9aef3eef1f1f499319e2e808521baae204aa24b4f568ae8f75b08793ac`. Kein Ortsfoto, keine KI-Illustration. Open Graph, Twitter und JSON-LD lesen nur `TEILENBILD`. `/datenquellen#linkvorschau` beschreibt das so. `hero-bali.png` und `hero-bali-og.jpg` sind aus dem Baum; die Git-Historie stellt sie wieder her.
- **Share-Datei gelöscht nach Suche.** `public/images/jetnity-reiseplaner-share.png` hatte im Repository keine Verwendung: keine Referenz in `app`, `components`, `lib`, `styles`, `scripts`, `public` (HTML, Sitemap-Quelle, Manifest), keine Open-Graph-/Twitter-/JSON-LD-Adresse, kein dynamischer Pfad, keine CMS-Identität (`INSPIRATION_ZIELE.image` nennt sie nicht). Treffer nur in Dokumentation und in der Allowlist dieses PR. Eine gehostete Datenbank oder ein CMS ausserhalb des Repository wurde nicht gelesen und nicht geschrieben. Die Git-Historie behält die Datei.
- **Schlüssel.** Kein Zugriff und keine Änderung. Der Technical Lead hat `UNSPLASH_ACCESS_KEY` read-only bestätigt (Sensitive, Preview und Development, kein Production-Eintrag). Der echte Preview-Test bleibt beim PO/TL nach diesem Stand; Cursor testet nicht auf Production und aktiviert nichts.

Der Eintrag vom 28.11. darunter beschreibt den Stand vor diesem Entscheid. Wo er die Bali-Linkvorschau oder die Share-Datei als offen nennt, gilt dieser Eintrag.

## 28.11.2026 — Unsplash-Bildanbindung, PO-Zusatz «Nur noch eine Bildquelle» im selben Draft-PR #1326: Unsplash ist die einzige Fotoquelle, das neutrale Jetnity-Motiv der einzige Rückfall; Katalogbilder, Wikimedia Commons und KI-Illustrationen als Ortsbild entfernt — umgesetzt und mit Testdaten gemessen; echte Unsplash-API nie aufgerufen

Zusatz des Product Owners «Zusatz PO: Nur noch eine Bildquelle», dieselbe Cursor-Sitzung, Branch `cursor/unsplash-ortsbilder-e59e`, nur Draft-PR. Kein Ready, kein Merge, kein Deploy, keine Production-Rechte, keine Datenbank-, Supabase-, Auth- oder RLS-Änderung, keine neuen Secrets, keine neuen Kosten, keine Überwachung. Entscheidung: ADR-0256 (ersetzt in ADR-0254 die Reihenfolge, in ADR-0255 den Rückfall auf Illustrationen), `DESIGN_SYSTEM.md` §6.31, `ARCHITECTURE.md` §5b, `ROADMAP.md`.

- **Eine Quelle, ein Rückfall.** Reisekopf, Etappen, Reisekarten, Organisieren, Startseiten-Hero, Reiseideen auf der Startseite und «Entdecken» zeigen nur noch ein Unsplash-Foto (Weg unverändert: Ort aus der Datenbank, Plausibilität, 24-Stunden-Zwischenspeicher, Budget, Schlüssel nur auf dem Server, «Download»-Meldung, Nennung nur im ⓘ) oder das neutrale Jetnity-Motiv (`.jet-motiv` in `styles/globals.css`, Bauteil `components/ui/Ortsmotiv.tsx`): reines CSS aus Markenfarben, dekorativ (`aria-hidden`), ohne Datei, ohne Netzanfrage, ohne ⓘ, ohne Text, ohne Ort. Das Motiv erscheint bei: kein plausibler Treffer, Ausfall, Limit, Production (dort ist Unsplash aus), kein belegter Ort, Foto lädt nicht. `GET /api/travel-images` kennt nur noch Unsplash; `{ photo, grund? }` bleibt (`kein-foto` belegt leer, `nicht-verfuegbar` ohne Aussage).
- **Entfernt (Liste für den PR).** Quelltext: `lib/travel-images/city-photo.ts` (+ Test; Commons-/Wikidata-Abfragen, CC-BY-SA-Nennung), `lib/trips/organisieren/{reisebilder,bildnachweise}.ts` (+ Tests), `ortsillustration.ts`, `lib/inspiration/bildfreigabe.ts` (+ Test), Bildhilfen in `katalog.ts`, Atlas-Zweig der `Reisekarte`, `next/image` für Ortsbilder, `scripts/premium-redesign-a/{bildlizenz,kopf-kontrast}.mjs`; auf `/datenquellen` die Abschnitte «Reisefotografien» (Commons) und «Bildnachweise» (CC BY-SA). Dateien: 22 Katalogbilder und `Bildnachweise.txt` in `public/images/organisieren/` sowie `amsterdam.png`, `bali.png`, `lisbon.png`, `zermatt.png` (27 Dateien, etwa 16,8 MB). Vorher geprüft, dass keine andere Funktion sie liest.
- **Bewusst behalten.** `public/images/reiseatlas/{world,asia}.webp` und `laender.json` (Etappenkarte, ein Kartenbild und kein Ortsfoto); `hero-bali.png` und `hero-bali-og.jpg` (nur Linkvorschau, nie auf einer Seite, Herkunft in `lib/seo/vorschaubild-herkunft.ts` und `/datenquellen#linkvorschau`); `INSPIRATION_ZIELE[].image` (persistierte CMS-Identität der Reiseideen, nirgends angezeigt, Dateien gibt es nicht mehr); `public/images/jetnity-reiseplaner-share.png` (seit jeher ungenutzt, Löschen entscheidet der PO); `public/maps/erde-relief.webp` (Weltkarte der Karte «Entdecken», kein Ortsbild).
- **Tests.** Neu `lib/travel-images/eine-bildquelle.test.ts` (23 Tests: kein Wikimedia/Wikidata, kein entferntes Modul, keine Bilddatei ausser der Allowlist, keine zweite Quelle in Route und Komponenten, Motiv reines CSS und dekorativ, Startseite und Entdecken ohne Fotos zeigen überall das Motiv, CMS-Identität, `/datenquellen` mit einer Bildquelle, Herkunft und Prüfsumme des Vorschaubilds). Angepasst, weil sie die alte Reihenfolge festhielten: `cms-public`, `inventory`, `katalog`, `foto`, `nennung` (kein Lissabon-Katalogbild mehr), `seiten`, `final-homepage`.
- **Browser-Abnahme** (`scripts/unsplash-ortsbilder/abnahme.mjs`, lokaler Production-Build, Chromium, Testdaten, frischer Server je Modus): Normal-Modus **535 von 535 PASS**, Ausfall-Modus (jede Unsplash-Antwort 503) **272 von 272 PASS**, je 390 und 1440 px, hell und dunkel. Gemessen: jede Fläche zeigt entweder ein Unsplash-Foto mit genau einem ⓘ oder das Motiv ohne ⓘ; das Motiv füllt seine Bildfläche, besteht nur aus Verläufen (kein `url()`); nie eine sichtbare Nennung; keine Bilddatei ausser dem Unsplash-Bildnetzwerk und `/images/reiseatlas/` (also nichts von Commons, Wikipedia oder aus `/images/`); Foto lädt nicht → Motiv ohne ⓘ; Ausfall → Motiv statt Foto auf Reisekopf, Hero, Karten und Entdecken, keine «Download»-Meldung; je Ort genau eine Suche; Schlüssel in keiner Anfrage (1107 bzw. 776), keiner Antwort (1003 bzw. 717) und nicht im Serverprotokoll; Kontrast am schlechtesten Pixel jeder Textzeile (Text ≥ 4,5 : 1, Titel ≥ 3 : 1) bei 320/390/1440 px: Reisekopf auf allen sieben Testbildern (42 Messungen, schlechtester Text 4,98), Hero (21 Messungen, schlechtester Text 5,30) und neutrales Motiv (6 Messungen, schlechtester Text 10,91). Ein Fund der ersten Läufe war ein Fehler der Prüfung, nicht des Produkts (zu weite Regel für «fremde Bilddatei» meldete Jetnitys eigenes Logo; Prüfung der Motivfläche verglich mit der ganzen Karte statt mit der Bildfläche) und ist in der Prüfung behoben, nicht durch Lockerung der Aussage.
- **Videos und Bilder** liegen im Artefaktordner `unsplash-ortsbilder` des PR (Desktop 1440 und Telefon 390: Hero, Reiseideen, Entdecken, Reisekopf mit Foto, Dunkel, Lissabon und Zermatt mit Motiv; Bilder je Fläche, hell und dunkel, 390 und 1440, Ausfall-Läufe).
- **Pflichtprüfungen (lokal).** `npm run typecheck` 0 Fehler; `npm run lint` 0 Fehler, 210 Warnungen wie zuvor; `check:dead`, `check:exports`, `check:deps`, `check:api-schutz`, `check:schema-bezug`, `check:operating-mode` Exit 0 (`check:schema-bezug` meldet wie zuvor lokale, nicht angewendete RPC-Kandidaten, kein Befund dieser Änderung); Production-Build (`next build`, Testschlüssel, `VERCEL_ENV=preview`, Loopback-Ortstabelle) Exit 0. `npm run test:core` (Head vor dem Dokumentations-Commit): 10861 Tests, 10828 grün, 23 rot, 10 übersprungen, 0 abgebrochen. **Die 23 sind nicht durch diese Änderung:** 22 sind native PostgreSQL-16-Beweise (`initdb ENOENT`, `lokale PostgreSQL-Binaries fehlen`; in dieser VM nicht lauffähig, in der CI native Jobs), 1 ist `lib/trips/ux-u1c-route-design-alignment-1/workspace-browser.test.ts` («Alle Etappen» wird von der aufklappenden Seitenleiste verdeckt; scheitert auch auf dem Merge-Base `13ba7fa1f`). Der erste Lauf dieser Änderung hatte zusätzlich drei abgebrochene Tests: `lib/admin/analytics/browser.test.ts` («Content inventory …» erwartete noch den Link «Katalogbild öffnen»; Echtfehler, Test auf «kein Bildlink mehr» umgestellt, danach 19 von 19 und im zweiten Gesamtlauf 0 abgebrochen). Die Zahl der Tests sinkt gegenüber früher (10895), weil die Tests der entfernten Module wegfallen und 23 neue dazukommen.
- **Nicht gemessen und OFFEN (nichts verschwiegen).** (1) Die echte Unsplash-API wurde nie aufgerufen; Antworten, Fotos und Fotograf der Abnahme sind Testdaten, der Variablenname `UNSPLASH_ACCESS_KEY` ist angenommen. (2) **Production zeigt bis zur PO-Freigabe nur das neutrale Motiv** (Schlüssel, Prüfung der Anwendung durch Unsplash, «Download»-Meldung, Limit); das ist sichtbar anders als heute (Katalogbilder, Illustrationen). (3) Das Demo-Limit von 50 Suchen je Stunde gilt jetzt für alle Orte und Seiten (mehr Orte ohne Katalogbild); Zwischenspeicher (24 Stunden je Ort und Land, je Serverinstanz im Arbeitsspeicher) und Budget (40 je Stunde) sind die Sicherung. (4) Linkvorschau (Open Graph, Twitter) bleibt `hero-bali-og.jpg`, eine gekennzeichnete KI-Illustration; Empfehlung an den PO: eine Marken-Vorschau aus Jetnity-Grün und Wortmarke statt KI-Bild (kleiner Schritt, eigene Entscheidung). (5) Etappen-Miniaturen im Reiseplan tragen kein ⓘ (zu klein, wie zuvor), das Detailbild schon. (6) Aktivitäten-Ideen zeigen kein Bild mehr (vorher Katalogbild; der Ort sagt nichts über die Aktivität). (7) Die Weltkarte mit Marker auf der Reisekarte ist durch das Motiv ersetzt. (8) Die Prüfskripte `dunkelstart.mjs`, `tastatur-a11y.mjs` und `abnahme.mjs` aus PR A erwarten noch Bildtexte des Standes von PR A, wurden nicht angepasst und nicht erneut ausgeführt. (9) Ob ein ⓘ als Nennung für die Production-Freigabe akzeptiert wird und die Datenschutzerklärung (Browser lädt Fotos direkt von `images.unsplash.com`) sind PO-Fragen wie zuvor. (10) Safari/WebKit und echte Geräte nicht gemessen. (11) Plausibilitätsprüfung bleibt eine Heuristik.

**Nächster Schritt (Technical Lead / PO):** unabhängiger Exact-Head-Review des Draft-PR; in der Preview mit dem echten Zugang Graz, Bali, Startseite und «Entdecken» ansehen und den Variablennamen bestätigen; PO entscheidet über Production-Freigabe bei Unsplash, die Marken-Vorschau statt KI-Bild und das Löschen von `jetnity-reiseplaner-share.png`.

---

## 28.11.2026 — (teilweise ersetzt durch den Eintrag oben: Reihenfolge der Quellen und Rückfall auf Illustrationen gelten nicht mehr) Unsplash-Bildanbindung, PO-Korrektur im selben Draft-PR #1326: Nennung nur im ⓘ, Hero und Reiseideen auf Unsplash, «Download»-Meldung auf dem Server, Verlauf statt Grünfläche — umgesetzt und mit Testdaten gemessen; echte Unsplash-API nie aufgerufen

Korrektur des Product Owners «PO-Korrektur für #1326» (ersetzt seine vorherige Korrektur), dieselbe Cursor-Sitzung, Branch `cursor/unsplash-ortsbilder-e59e`, nur Draft-PR. Kein Ready, kein Merge, kein Deploy, keine Production-Rechte, keine Datenbank-, Supabase-, Auth- oder RLS-Änderung, keine neuen Secrets, keine neuen Kosten, keine Überwachung. Entscheidungen: ADR-0255 (korrigiert ADR-0254), `DESIGN_SYSTEM.md` §6.30, `ARCHITECTURE.md` §5b.

- **1. Nennung nur im ⓘ.** Die sichtbare Zeile «Foto: … auf Unsplash», das Abzeichen «KI-Illustration», die Ortslabel-Leisten mit Nachweis und die Nachweisliste sind entfernt (`IllustrationsHinweis` und `Bildnachweisliste` gelöscht). Reisekopf, Reisekarte, Organisieren, Detailbild im Etappenplan, Hero, Reiseideen der Startseite und «Entdecken» tragen nur noch ein kleines ⓘ (`components/ui/bildnachweis.tsx`): Hover (Maus), Antippen, Klick oder Tastatur öffnen Fotograf und Unsplash mit Links; Escape, zweiter Klick, Tipp daneben schliesst. «Datenquellen & Lizenzen» hat den Abschnitt «Fotos von Unsplash».
- **Download-Meldung (Production-Voraussetzung).** `lib/travel-images/unsplash.ts` ruft einmal im Hintergrund `links.download_location` auf, mit dem Schlüssel nur im Kopf `Authorization`, streng geprüfter Adresse (Host, Pfad mit Foto-Kennung, `ixid` erhalten), eigenem Budget (60 je Stunde, 600 je Tag), höchstens drei Versuchen, nie ein Warten, nie ein Fehler nach aussen. Die Adresse steht in keiner Antwort und in keinem Client-Bündel (Browser-Abnahme: 0 Treffer in 1019 Antworten).
- **2. Hero und Reiseideen auf Unsplash.** `lib/travel-images/seiten.ts` holt beim Seitenaufbau die Fotos über denselben Weg wie der Arbeitsbereich (Ort aus der Datenbank, Plausibilität, 24-Stunden-Zwischenspeicher, Budget; Hero zweites geeignetes Foto von Bali, 1600 px; Karten 720 px). Wartezeit höchstens zwei Sekunden, nie ein Fehler. Ohne Zugang (Production, kein Schlüssel) bleiben die Seiten statisch. Rückfall still: freigegebene Illustration oder neutrales Motiv ohne Abzeichen, auch wenn die Bilddatei nicht lädt (das ⓘ nennt dann die Illustration, nie das nicht sichtbare Foto).
- **3. Mehr Foto, weniger Grün.** Reisekopf und Hero haben einen Verlauf aus Jetnity-Grün statt einer deckenden Fläche. Gemessene Deckung (Foto ausgeblendet, Grund weiss): Desktop Reisekopf 0,89 / 0,63 / 0,06, Hero 0,89 / 0,68 / 0,09 (links / Mitte / rechts); Telefon Reisekopf 0,86 / 0,81 / 0,69, Hero oben 0,10 (Streifen nur mit Foto), beim Text 0,85, unten 0,54. Kontrast am schlechtesten Pixel jeder Textzeile (Text ausgeblendet, Textschatten aus): auf dem absichtlich hellen Testbild Reisekopf Text 6,34 / Titel 5,98, Hero Text 7,16 / Titel 5,98; auf allen 22 mitgelieferten Reisebildern bei 320/390/1440 px: Reisekopf (132 Messungen) schlechtester Text 4,99, Titel 5,23, Hero (66 Messungen) Text 5,32, Titel 4,79; keine Zeile unter 4,5 bzw. 3. Zusätzlich leichter Textschatten, keine Unschärfe über dem Bild.
- **Fund der Browser-Abnahme, behoben.** Im Ausfall-Modus wurde Bali 20 Sekunden nach einem Fehler erneut gesucht: Next.js lädt `unsplash.ts` für Seiten und Route-Handler getrennt, und der Zustand auf Modulebene (Zwischenspeicher, Pause, Budgets, Meldeadressen) war nicht geteilt. Er liegt jetzt in einem Halter an `globalThis` (ADR-0255 Punkt 8). Der gleiche Lauf ist danach 531 von 531 PASS.
- **Tests.** Browser-Abnahme `scripts/unsplash-ortsbilder/abnahme.mjs` (lokaler Production-Build, Chromium, Testdaten): Normal-Modus **642 von 642 Urteilen PASS**, Ausfall-Modus **531 von 531 PASS**; je Ort genau eine Suche über Route, Startseite und «Entdecken»; Download-Meldung genau einmal je gezeigtes Foto; Schlüssel in keiner Anfrage (1164), keiner Antwort (1019) und nicht im Serverprotokoll; kein horizontales Scrollen bei 390 und 1440 px; Foto lädt nicht → still Illustration, ⓘ nennt sie. Node-Tests `lib/travel-images/*.test.ts`: 84 grün (inkl. Download-Meldung, Halter, Seitenorte).
- **Pflichtprüfungen (lokal, Head `b2fbe35eb`).** `npm run typecheck` 0 Fehler; `npm run lint` 0 Fehler, 210 Warnungen wie zuvor (keine in einer geänderten Datei); `check:dead`, `check:exports`, `check:deps`, `check:api-schutz`, `check:schema-bezug`, `check:operating-mode` Exit 0; Production-Build (`next build`, Schlüssel und `VERCEL_ENV=preview` gesetzt, Loopback-Ortstabelle) Exit 0, seither ist kein Produktcode mehr geändert worden (nur Prüf-Harnesse und Dokumentation). `npm run test:core`: 10895 Tests, 10862 grün, 23 rot, 10 übersprungen, 0 abgebrochen. **Die 23 sind nicht durch diese Änderung:** 22 sind native PostgreSQL-16-Beweise (`spawnSync /usr/lib/postgresql/16/bin/initdb ENOENT`, `lokale PostgreSQL-Binaries fehlen`, `local_proof_connection_override_forbidden`), die in dieser VM nicht laufen; 1 ist `lib/trips/ux-u1c-route-design-alignment-1/workspace-browser.test.ts` («Verbindungsdetail, direkter Link …»: «Alle Etappen» wird von der aufklappenden Seitenleiste verdeckt). Dieser eine scheitert auch auf dem Merge-Base `13ba7fa1f` (`main`) mit demselben Fehler, auch einzeln gestartet (7 von 8); die frühere Annahme «nur unter Last» gilt in dieser VM nicht. Der Erstlauf vor `b2fbe35eb` hatte zusätzlich 17 abgebrochene Tests, weil zwei Browser-Harnesse (`white-mint-home-workspace-1/browser.test.ts`, `workspace-niveau-1/bundle.ts`) die Startseite nicht mehr bündeln konnten (`server-only` über `lib/travel-images/seiten.ts`) und `styles/bildnachweis.css` fehlte (ⓘ unstyliert 16 statt 44 px, Test «Ziele» rot). Beides in `b2fbe35eb` behoben (Ersatz `seiten-stub.ts` mit der Signatur des echten Moduls, CSS wie in `app/layout.tsx`), danach `white-mint-home-workspace-1/browser.test.ts` 13/13 und `workspace-niveau-1/browser.test.ts` 6/6 grün.
- **Nicht gemessen und OFFEN (nichts verschwiegen).** (1) Die echte Unsplash-API wurde nie aufgerufen (kein Schlüssel); Antworten, Fotos und Fotograf der Abnahme sind Testdaten, der Name `UNSPLASH_ACCESS_KEY` ist angenommen. (2) Ob Unsplash ein ⓘ als Nennung für die Production-Freigabe akzeptiert, ist offen (PO-Risiko). (3) Datenschutz: Der Browser lädt Fotos direkt von `images.unsplash.com` (IP-Adresse); die Seite «Datenquellen & Lizenzen» sagt es, die Datenschutzerklärung wurde nicht geprüft (PO). (4) Telefon: Hero und Reisekopf zeigen das Foto oben und gedämpft unter dem Text (Deckung 0,85 bzw. 0,81); der Streifen macht den Hero um etwa 100 px höher; mehr Foto geht nur mit mehr Höhe oder weniger Kontrastreserve (PO-Entscheidung, ADR-0255 Offen (c)). (5) Öffentliche Seiten sind bewusst in beiden Themes hell, der Hero ist in Hell und Dunkel gleich. (6) Die Prüfskripte `scripts/premium-redesign-a/dunkelstart.mjs` und `bildlizenz.mjs` erwarten für Startseite und Entdecken noch sichtbare Bildtexte und sind überholt, nicht angepasst und nicht erneut ausgeführt. (7) Etappenplan-Listen-Miniaturen ohne eigenes ⓘ; Fussnoten-Links «Bildnachweise» unverändert. (8) Safari/WebKit und echte Geräte nicht gemessen; Zwischenspeicher je Serverinstanz im Arbeitsspeicher. (9) Plausibilitätsprüfung bleibt eine Heuristik.

**Nächster Schritt (Technical Lead / PO):** unabhängiger Exact-Head-Review des Draft-PR; in der Preview mit dem echten Zugang Graz, Bali und die Startseite ansehen, den Variablennamen bestätigen; PO entscheidet über die Telefon-Darstellung (Offen 4), die Datenschutzerklärung (Offen 3) und den Antrag bei Unsplash (Offen 2).

---

## 28.11.2026 — (erste Fassung, in Teilen durch die beiden Einträge oben ersetzt: Reihenfolge der Quellen, sichtbare Nennung, Startseite/Entdecken, Download) Unsplash-Bildanbindung für Ortsbilder im Arbeitsbereich (eigener Draft-PR nach Premium-Redesign PR A, vor PR B) — umgesetzt und mit Testdaten gemessen; echte Unsplash-API nie aufgerufen

Task des Product Owners «Jetnity Unsplash-Bildanbindung», Cursor-Sitzung Generation 1 für diesen Slice. Ausgangspunkt `main` @ `13ba7fa1f` (PR A #1320 gemergt). Branch `cursor/unsplash-ortsbilder-e59e`, nur Draft-PR. Kein Ready, kein Merge, kein Deploy, keine Production-Rechte, keine Datenbank-, Supabase-, Auth- oder RLS-Änderung, keine neuen Secrets, keine neuen Kosten, keine Überwachung. ADR-0254.

- **Umgesetzt.** Reihenfolge je Etappe: Katalogbild → Unsplash (Preview/Development, Production hart aus) → Commons (bestehend) → gekennzeichnete KI-Illustration (nur Reisekopf, nur einzeln freigegebene Orte) → neutrales Motiv. `lib/travel-images/unsplash.ts` (server-only): Suche nach «Ort Land», Querformat, `content_filter=high`, Kopf `Authorization`; Ort nur aus `public.places` zur belegten Kennung (`ort-lesen.ts`), nie aus einer Eingabe des Clients; Plausibilitätsprüfung (`plausibel.ts`: Ort als ganzes Wort in den Angaben des Fotos, kein anderes Land, mindestens 1600 px breit, Querformat, nicht gesponsert, Fotograf belegt); 24-Stunden-Zwischenspeicher je Ort und Land mit gemeinsamer Suche bei gleichzeitigen Anfragen, Fehler 5 min, Pause 15 min bei 401/403/429 oder `x-ratelimit-remaining ≤ 1`, Budget 40 je Stunde und 400 je Tag global (Demo-Limit 50 je Stunde), je Client 24 je 10 min und 120 je Tag. Route `/api/travel-images` mit `grund` (`kein-foto`, `nicht-verfuegbar`, `ungueltig`). Anzeige: Unsplash-CDN, Reisekopf `w=1600`, Miniatur `w=720`, sichtbare Zeile «Foto: <Fotograf> auf Unsplash» (beide verlinkt, UTM), ⓘ mit Urheber, Quelle, Lizenz; Alt-Text von Jetnity erzeugt («Foto von Graz, Österreich», Schweizer Schreibweise); Illustration «KI-Illustration, kein Foto». `/datenquellen` nennt Unsplash; `.env.example` nennt den Variablennamen ohne Wert.
- **Echter Fehler, vom Browserlauf gefunden und behoben.** `useStadtbild` zeigte bei Zielen mit Katalogbild (Lissabon) die KI-Illustration statt des Katalogbilds. Jetzt nur noch ohne Katalogbild; Regressionstest in `lib/travel-images/nennung.test.ts`.
- **Tests (Node-Test-Runner).** `lib/travel-images/*.test.ts`: 63 Tests grün (Parser, Plausibilität inklusive «Georgia», «Rom»/«Romantik», Zwischenspeicher, gleichzeitige Anfragen, Budget, Limit-Pause, Schlüsselwächter über den Quelltext, Route, Anzeige, Reihenfolge der Quellen).
- **Browser-Abnahme (`scripts/unsplash-ortsbilder/abnahme.mjs`, lokaler Production-Build, Chromium).** 159 von 159 Urteilen PASS, 0 FAIL: vier Reisen (Graz Foto, Bali Illustration, Lissabon Katalogbild, Zermatt neutral) × 390/1440 px × hell/dunkel; kein horizontales Scrollen; Nennung 12 px, ungekürzt, überlappt das ⓘ nicht; Alt-Texte, Links (neuer Tab, `noopener noreferrer`, UTM); geöffnetes ⓘ im Fenster; Kontrast am schlechtesten Pixel: alle Texte im Reisekopf mindestens 7,89 : 1, Nennungszeile mindestens 8,49 : 1 auf allen 22 mitgelieferten Reisebildern bei 320/390/1440 px hell und dunkel (132 Messungen). Zwischenspeicher: trotz vieler Seitenaufrufe frischer Browser genau eine Suche je Ort. Eingaben des Clients (unbekannter Ort, Land-Widerspruch, fremder Name, ungültige Kennung) lösen nie eine Suche aus. Schlüssel in keiner Anfrage (959), keiner Antwort (883) und keinem Serverprotokoll; nie eine Anfrage des Browsers an `api.unsplash.com`. Zwei Videos (Desktop, Telefon) und Bilder in den Artefakten des PR.
- **Pflichtprüfungen (lokal).** `npm run typecheck` 0 Fehler; `npm run lint` Exit 0, 210 Warnungen wie zuvor, keine in einer geänderten Datei; `check:dead`, `check:exports`, `check:deps`, `check:api-schutz`, `check:schema-bezug`, `check:operating-mode` Exit 0; `npm run build` Exit 0 (mit Loopback-Adresse für die Ortstabelle). `npm run test:core`: 10871 Tests, 10838 grün, 23 rot: 22 sind native PostgreSQL-16-Beweise, die hier nicht laufen können (`spawnSync /usr/lib/postgresql/16/bin/initdb ENOENT`, bekannter lokaler Zustand, nicht durch diese Änderung); 1 ist `workspace-browser.test.ts` («Verbindungsdetail, direkter Link …»), das im Gesamtlauf wegen Last mit einem Zeitüberschreitungs-Klick auf die hover-expandierende Seitenleiste scheiterte und einzeln 8 von 8 besteht.
- **Nicht gemessen und OFFEN (nichts verschwiegen).** (1) Die echte Unsplash-API wurde nie aufgerufen; es gibt keinen Schlüssel und es durfte keiner angelegt werden. Antworten, Bilddatei und Fotograf der Abnahme sind Testdaten (`vorsatz.mjs`, `testbild.mjs`, «Erika Testbild»). (2) Der Name der vorhandenen Umgebungsvariable ist nicht geprüft (Vercel-Projektliste in dieser Sitzung leer); angenommen `UNSPLASH_ACCESS_KEY`. Weicht der Name ab, ist es eine Zeile in `lib/travel-images/unsplash.ts`, in `.env.example` und im Wächtertest. (3) Plausibilität ist eine Heuristik; gleichnamige Orte im selben Land trennt sie nicht. (4) Der Zwischenspeicher gilt je Serverinstanz; kalte Instanzen auf Vercel starten leer, das CDN (`s-maxage=86400`) fängt den Rest ab; ein gemeinsamer Speicher wäre eine Kostenentscheidung. (5) Production: Unsplash bleibt aus; für Production verlangt Unsplash eine Freigabe der Anwendung samt Meldung «Download», hier nicht gebaut (PO-Entscheidung). (6) Startseite und Entdecken unverändert (PR B oder PO). (7) Safari/WebKit und echte Geräte nicht gemessen (in dieser Umgebung nicht vorhanden). (8) Die Nennungszeile erscheint mit dem Foto; der Kopf wächst einmal um etwa eine Zeile.

**Nächster Schritt (Technical Lead / PO):** unabhängiger Exact-Head-Review des Draft-PR; danach in der Preview mit dem echten Zugang Graz, Bali und einen Ort ohne Katalogbild ansehen und den Variablennamen bestätigen. Production-Freigabe bei Unsplash und die Frage nach Startseite und Entdecken sind PO-Entscheidungen.

## 02.12.2026 — Official Truth Durchstich A, Draft #1325, Hauptplan 108 Restpunkte

Ausgang `f215fce73f8f3227d0e70b555f8f1307f344e54a`. Der SQL-Folgepunkt rückt um das ganze verworfene Token vor und liest die linke Grenze an der absoluten Zeichenposition. `x16.4` innerhalb von `6.1` bleibt im Span bis `6.2`. JavaScript und SQL liefern dasselbe Diagnoseobjekt. `predecessor_protection_digest_v3` ist der Vergleich in `assert_sealed_batch_v3`. Preflight prüft vor der Installation denselben Mitgliedschafts-, MA1-Abhängigkeits- und Zeilenvertrag und stoppt bei Drift. Die beiden Constraint-Trigger `whole_originals_v3_seal` und `original_batches_v3_seal` gehören zur Zielidentität. Der Digest `ec10ab1c289c8ba2e034aabeaf9dcd363a88e99d8b1bb831d8c46ac3bf9852cc` gilt nur für die Wegwerf-Fixture. `install.sql` ist 81'952 Bytes, SHA-256 `d05ffb65ae8556516611e1bb08a4f9e0e3ab6303a2425befe6658018bd8f9b76`, und endet mit `ROLLBACK`. `install-commit.sql` ist nicht ausgeführt. Zähler 1'358. Fact 144 unverändert. Vollprofile 0. Kein Ready, kein Merge, kein Deploy.

## 02.12.2026 — Official Truth Durchstich A, Draft #1325, Hauptplan 108

Ausgang `ef0276bcb2fefb587a45ef2a0ff09715dc4f2cac`. Punktkennungen `6.1`, `6.2` und `6.3` brauchen auf beiden Seiten die Wortgrenze `boundary-v1`. `16.1`/`16.2`/`16.3`, `6.1a` und eine eingebettete Kennung sind FAIL auf `k6_02_annex_vii_points_6_1_to_6_3`. Eine abgegrenzte `6.1`/`6.2`/`6.3`-Folge bleibt HOLD mit Lage `parts`. JavaScript und SQL liefern dasselbe Diagnoseobjekt. Das ist kein Originalnachweis. Preflight nennt jede Installer-Funktion, darunter `manifest_accepted_v3()`, `refuse_direct_seal_v3()` und `aggregate_passage_gaps_v3(jsonb)`. Ein vorhandenes Zielobjekt, fehlendes V2-FORCE-RLS und ein fremder V2-Eigentümer stoppen Preflight und `assert_sealed_batch_v3`. `predecessor_protection_digest_v3` enthält Mitgliedschaftsoptionen, die BG1-Identität sowie MA1-Eigentümer, Sichtdefinition und Abhängigkeiten. Der Proxy zählt jedes weitergeleitete COMMIT-Frame. Zwei Frames in einem TCP-Chunk zählen zwei. Ein Parameterwert `COMMIT` zählt nicht. Ein verlorenes ACK bleibt `TX_STATUS_UNKNOWN` ohne Retry. `install.sql` ist 78'881 Bytes, SHA-256 `2df60a28d5e9a97dc2f0224363b926e8a5ea8644abfc9059eae2bd8ab1f7239c`, und endet mit `ROLLBACK`. `install-commit.sql` ist 78'918 Bytes, SHA-256 `641b7a3d903636d621440897cf759babf4dcdfbb7d3e07201ad999b6e06020b9`, und ist nicht ausgeführt. `preflight.sql` ist 9'795 Bytes, SHA-256 `65912c1480251b04dce90d7b16050f744e44134b3c06bab506497dbfc1575116`. `passage-contract.mjs` ist 18'383 Bytes, SHA-256 `a0ba1e9b820ee1fb8f8427cfec231743415ab024e2abdfbd8a9db7721b4c787d`. `predecessor-inventory.sql` bleibt 13'321 Bytes, SHA-256 `926179dc32b62cb747fa7ed19aa1980d057620c352267bbc13dcf7738c9031c1`. Zähler 1'358. Fact 144 unverändert. Vollprofile 0. K4 bleibt `unavailable`. Echte Originale `NOT_RUN`. Live-Pins, WAL, Kapazität, Backup und Kosten bleiben `OFFEN`. Kein Ready, kein Merge, kein Deploy.

## 30.11.2026 — Official Truth Durchstich A, Draft #1325, Abschluss der drei Nachweise

Ausgang `f3451add7efd0bb205c9f8d8394bb2a940ee128c`. Der Grenzvertrag ist `boundary-v1`: `Article 32ä` ist nicht Article 32, `6.10` ist nicht `6.1`, `not_applicable` ist ein Wort. Überlappende oder falsch geordnete Spannen bleiben `overlapping_order` und werden nicht sortiert. Das Inventar hasht die vollständigen Fact-144-Spalten, Visa-Zeilen, Dispatcher-Beobachtungen inklusive `publication_allowed`, die MA1-Abhängigkeit und die Zielidentitäten einzeln. Preflight und `assert_sealed_batch_v3` stoppen bei einem deaktivierten V2-Trigger, einem anon-SELECT und einer fremden Policy. Der Commit-Nachweis zählt Parse-Frames: ein verlorenes ACK erst nach CommandComplete `COMMIT` und ReadyForQuery, ein Abbruch leitet `COMMIT` nicht weiter. `install.sql` ist 76'374 Bytes, SHA-256 `1542c1b98b8513c7f5bfacafa2410e1cf93f4b986335cc6eda80cf5c806d064b`, und endet mit `ROLLBACK`. `install-commit.sql` ist nicht ausgeführt. Live-Pins, WAL, Kapazität, Backup und Kosten bleiben `OFFEN`. Zähler 1'358. Fact 144 unverändert. Vollprofile 0. Kein Ready, kein Merge, kein Deploy.

## 30.11.2026 — Official Truth Durchstich A, Draft #1325, Hauptplan 107

Ausgang `ca217a2e43b7bc5af42df0ade72c87e3a7a6bf3d`. Jede materielle Teilregel trägt geordnete UTF-8-Byte-Spannen, Basis 0, Ende exklusiv. Die zurückgewonnenen Bytes und ihr SHA-256 sind die Diagnose, nicht ein zusammengefügter Abschnitt. Eine mehrdeutige Stelle bleibt FAIL auf der gewöhnlichen Regel-ID. `legal=NOT_RUN`, kein Regeltext, kein Approval-Pin, Originalidentität `NOT_RUN`. 29 und 30 Kandidaten werden geprüft, der 31. ist `passage_search_limit`. Der unabhängige Prüfer `predecessor-inventory.sql` hasht Katalog, Rechte und Vorgängerzeilen, darunter die Relation `at_50_group_source_review_v2` und Fact 144. Geänderte Inhalte, MA1, ACL, Funktionsargument, Rolle, Trigger, RLS und ein zusätzliches Zielobjekt ändern den Digest und werden zurückgerollt. Ein Proxy lässt ein COMMIT serverseitig wirksam werden und verwirft die Bestätigung: der Client bleibt `TX_STATUS_UNKNOWN`, eine neue Sitzung sieht die Zehnercharge. Ein Abbruch vor dem Weiterleiten von COMMIT hinterlässt keine Zeile. `install.sql` ist 74'295 Bytes, SHA-256 `2aecaa3ec4cf01b64467b241049bedb6085349a3416cc7eeeda597a8bd60b056`, und endet mit `ROLLBACK`. `install-commit.sql` ist nicht ausgeführt. Live-Pins, WAL, Kapazität, Backup und Kosten bleiben `OFFEN`. Zähler 1'358. Fact 144 unverändert. Vollprofile 0. Kein Ready, kein Merge, kein Deploy.

## 30.11.2026 — Official Truth Durchstich A, Draft #1325, Restmängel ca. 01:54 Europe/Zurich

Ausgang `7a97a8a773309b0f02151611d566b535a899b524`. Article 32 prüft die Verneinung im ganzen Satz, auch nach den erforderlichen Wörtern. Annex VII 6.2 und 6.3 tun dasselbe. Ein Hold bleibt `passage_identity_not_verified`, `legal=NOT_RUN` in JavaScript und SQL, ohne Regeltext und ohne Approval-Pin. Jede Regel nennt Abschnitt, Start- und End-Offset, Bytezahl und einen Diagnose-Digest. Der Digest ist kein Approval-Pin. Mehr als 30 Kandidaten, auch ohne Regelinhalt, ergeben auf beiden Seiten `passage_search_limit`. Zwei Annex- oder Article-Treffer ergeben dieselbe eine Fehler-ID. Der Commit-Test sieht `BEGIN`, `SET`, `SET`, `SELECT`, `SET`, `SELECT` und genau ein `COMMIT`, danach den Verbindungsverlust. Eine frühere falsche Antwort erreicht `COMMIT` nicht. Der serverseitige Ausgang dieses `COMMIT` bleibt unbekannt. `predecessor_protection_digest_v3` vergleicht zusätzlich Funktionsrechte, Policy-Ausdrücke, Rollenmitgliedschaften und die ausdrückliche Abwesenheit der geprüften MA1-/Publication-Namen. Nach `install.sql` ist das Schema-Inventar unverändert und die sechs neuen Tabellen fehlen. Das ist ein Wegwerf-Nachweis, kein gehosteter Rollback. Live-Dev-Pins, Serverlogs, WAL, Kapazität, Backup und Kosten bleiben `OFFEN`/`NOT_RUN`/`STOP`. `install.sql` ist 65'524 Bytes, SHA-256 `1c18a1e65e5755b69712d218597ebbdd3d927fec724b8705b74961f2e1a07e64`, und endet mit `ROLLBACK`. `install-commit.sql` ist nicht ausgeführt. Zähler 1'358. Fact 144 unverändert. Vollprofile 0. Kein Ready, kein Merge, kein Deploy.

## 30.11.2026 — Official Truth Durchstich A, Draft #1325, Restmängel der Exact-Head-Prüfung

Ausgang `2cb019b137af2cfae48cc2e76973dce5d01a9e3b`. Eine Negation irgendwo im Satz ist kein Hold mehr: `Eine Anmeldung binnen drei Tagen ist nicht erforderlich` fällt durch, der Ortstaxe-Gegensatz bleibt abgewehrt. Jede Regel trägt Abschnittsidentität, normalisierte Bytezahl und `diagnosticSha256` mit der Rolle `diagnostic_not_approval_pin`. Approval-Pin, Regeltext und `passageSha256` bleiben leer. `verify-passage-windows.mjs` schreibt diese Zeilen und keinen Originaltext. Mehr als 30 Kandidaten ergeben auf beiden Seiten `passage_search_limit`. Ein Verbindungsverlust nach dem COMMIT-Senden ist `TX_STATUS_UNKNOWN` und wird nicht wiederholt. Der Rollback-Vergleich nutzt `predecessor_protection_digest_v3` über Constraint, Trigger, Funktionen, Eigentümer, ACL, RLS, Policies, die BG1-Kette und das Visitor-Recht. `install.sql` selbst endet mit `ROLLBACK` und hinterlässt die neuen Objekte nicht. Live-Dev-Pins und gehostete Logs bleiben `NOT_RUN`/`OFFEN`. `install.sql` ist 62'641 Bytes, SHA-256 `0aa2f37e3262b341a9bc301c92795f1348ae1441af6516909fa3fb8363fb9c45`. Zähler 1'358. Fact 144 unverändert. Kein Ready, kein Merge, kein Deploy.

## 29.11.2026 — Official Truth Durchstich A, Draft #1325, Restmängel nach zweiter Exact-Head-Prüfung

Ausgang `6b1d9570c13ee7f5e75b1f39570bbb64b4b8512f`. Eine verneinte Aussage ist kein struktureller HOLD: `Die Ortstaxe richtet sich nicht nach lokalem Recht` fällt durch, ebenso die gleiche Negationsprüfung in den anderen vier Belegen. Ein Hold bleibt `passage_identity_not_verified`, `legal=NOT_RUN`, ohne Regeltext und ohne Approval-Pin. Der normalisierte Abschnitt liefert `diagnosticSha256` mit der Rolle `diagnostic_not_approval_pin`. Der Store prüft alle Teilregeln und versteckt eine spätere FAIL nicht hinter dem ersten Hold. `Article 320` ist nicht Article 32. Mehr als 30 Überschriften ergeben `passage_search_limit`.

`hostedTargetAllowed` bleibt falsch. `DEV_SERVER_IDENTITY` ist `STOP`. Ein Test darf nur einen echten Socket unter dem temporären Verzeichnis binden, und nur während ein Node-Test läuft. Das ist keine Dev-Freigabe. Ein unklarer Commit-Status wird nicht wiederholt. Ob der Server Parameter in seine Logs schreibt, ist `OFFEN`. Die synthetischen Katalogdigests für V2-Constraint, Trigger, Triggerfunktion, BG1 und Dispatcher sind im Preflight und in `assert_sealed_batch_v3` festgelegt. Ein Live-Dev-Katalogpin ist `NOT_RUN`/`STOP`. WAL, Kapazität, Backup und Kosten bleiben `OFFEN` und sind ein STOP vor jeder Installation. `install.sql` ist 56'559 Bytes, SHA-256 `f6a09e130d31f8f4303b252f367ef0538c76ec6229bfaab6ee88d1842de1219c`, und endet mit `ROLLBACK`. Zähler 1'358. Fact 144 unverändert. Kein Ready, kein Merge, kein Deploy, kein Import.

## 29.11.2026 — Official Truth Durchstich A, Draft #1325, CHANGES REQUIRED, Installations-NO-GO

Ausgang `b3c47e497a67b42c888be67e4620d1516837e48e`, CI 46268330194. Eine Wortnähe ist kein Rechtsnachweis mehr. Ein strukturell vollständiger Abschnitt bleibt `HOLD` mit Lücke `passage_identity_not_verified`, `legal=NOT_RUN` und leerem Regeltext. `available_research` und `fullProfile=1` entstehen daraus nicht. K4 bleibt `unavailable`. Der relative Positionsfehler in den Annex-/Article-Schleifen ist behoben: absolute Position = Basis + relativer Treffer − 1. JS und SQL vergleichen auf den fünf synthetischen Belegen dieselben Lücken, Regelstatus und normalisierten Bytes, einschliesslich mehrzeiliger script/nav-Blöcke. Ein Satz nur mit Ortstaxe, eine verneinte Zustimmung, blosse Nummern 6.1–6.3 und Article 32 mit `not reintroduced` fallen durch. Echte Originalpassagen bleiben `NOT_RUN`; das private Archiv wurde nicht gelesen.

Eine Umgebungsvariable und ein lokaler Socket sind keine Dev-Serveridentität. `hostedTargetAllowed` bleibt falsch. Die Kommandozeile verbindet auch mit `--commit` nicht. Der Socket begrenzt Rahmen und Wartezeit, akzeptiert nur Trust-Auth, und wiederholt einen Commit mit unbekanntem Status nicht. Der Wegwerf-Rollback prüft danach in einer zweiten Sitzung leere Batch-, Siegel-, Original- und Revocation-Tabellen. Ein positiver synthetischer Preflight gilt nur auf dem gepinnten Wegwerf-Katalog und ist kein Live-Preflight. Gehostete WAL-, Kapazitäts-, Backup- und Kostenfrage bleibt `OFFEN` und ist ein STOP vor jeder Installation. `install.sql` ist 51'331 Bytes, SHA-256 `dfaae63929ef5dc91ac8d1b7d1ef0b618ed09e52249e0c09814e4e175996a2bc`, und endet mit `ROLLBACK`. Zähler 1'358. Fact 144 unverändert. Der erste Push `b57cef917` liess CI-Lauf 46303218502 im Schritt «Bezug auf das Schema» rot werden, weil `Buffer.from('I')` wie ein Tabellenname aussah. Die Prüfbytes laufen jetzt über einen Helfer ohne dieses Muster. Kein Ready, kein Merge, kein Deploy, kein Import.

## 29.11.2026 — Official Truth Durchstich A, Draft #1325, Passagen nach Work-Befund

Ausgang `879fc3498e0bdf1486deb17ceb985c1a41e95214`. Die Passagenprüfung normalisiert erst und bindet dann den Abschnitt: ein Satz oder ein Satzpaar, nicht der erste Roh-HTML-Treffer. Eine Passgültigkeits-Empfehlung erfüllt K6-01 nicht. K6-02 verlangt den englischen Anhang VII Nr. 6.1–6.3 und Article 32 mit `internal borders` und `reintroduced`. `install.sql` ist 44'945 Bytes, SHA-256 `727820fefee390b67d57a9e4b95f03b7f9b23935f979e46a0583aa418f9859cf`. Der Intake-Client schreibt keine Klartextdatei, importiert `pg` nicht und verbindet sich von der Kommandozeile nicht. Die gebundene Probe läuft über den lokalen Socket. Die Rollback-Probe bindet zehn Körper, löst das Siegel vor `ROLLBACK` aus und liest danach leer. Preflight bricht mit `PREFLIGHT_STOP` ab, wenn BG1 nicht delegiert oder der Dispatcher-Pin fehlt. Echte Work-Passagen bleiben `NOT_RUN`. Zähler 1'358. Kein Installations-Go, kein Ready, kein Merge, kein Deploy.

## 29.11.2026 — Official Truth Durchstich A, Draft #1325, V3-Leseanbindung

Branch `official-truth-throughput-a-20261128`. Ausgang `d05989ae3043c441ac12855c721e4f106be82340`. Kein zweiter Branch, kein Ready, kein Merge, kein Deploy. Vollzähler 1'358 unverändert. Kein Hosted-Write.

`read-core.sql` ist 24'648 Bytes, SHA-256 `9634a3ad66dfc82ca8a1aed390d1b05a5a7266187e3dc4d0af48aa709499506d`. Vorgänger 42'987 Bytes, `27c75cf91d15c9b6717d306a22396225f8265b57fbe3d2f1680f6618150240e0`. Der statische Kern stuft K5 und K6 nicht mehr hoch. `k5_k6_from_store_v3` liest nur eine versiegelte Zehnercharge, prüft SHA-256 neu und verlangt zusammenhängende Passagen. `fullProfile` wird 1 erst bei 6/6. K4 bleibt `unavailable`. Die zehn Originale sind 7'756'026 Bytes. `install.sql` endet mit `ROLLBACK`. `install-commit.sql` ist derselbe Objektstand und endet mit `COMMIT`; er ist nicht ausgeführt. Ein positiver CH-Text ist im Wegwerf-PostgreSQL 17 nur mit synthetischen Körpern gleicher Länge belegt. Die echten Work-Passagen sind `NOT_RUN` bis `verify-passage-windows.mjs` auf dem privaten Archiv läuft. Gehostete Kapazität und Kosten bleiben `OFFEN`.

## 28.11.2026 — Official Truth Durchstich A, Draft #1325

Branch `official-truth-throughput-a-20261128`. Ausgang `6b50107d2278b706d7131f50325ca72fb16ef539`. Kein zweiter Branch, kein Ready, kein Merge, kein Deploy. Vollzähler 1'358 unverändert.

TL-Korrektur: `read_at_v1` liest die bestehenden AT-Original- und Fact-Tabellen. Keine zweite Faktentabelle, keine vom Aufrufer gelieferten Hashes. Produktive Antwort bleibt `derzeit nicht verfügbar`. CH/DE/AT nach Österreich: alle zehn Slots sichtbar, K1-Regeltext `NOT_RUN` ohne Originalbytes, K2–K6 und die Hinweise unbelegt, Vollprofil 0. Der CH-Fact wird ohne Originalkette nicht angezeigt und nicht auf DE oder AT übertragen. F13512 bleibt Archividentität, kein FR-Pass. Lokaler PG17-Test 2/2. Live-BG1, MA1, gehostete Installation und G1 sind `NOT_RUN`. Nächster Schritt: Exact-Head-Abnahme. Kein Draft B.

**TL-Read-only-Nachtrag:** Live Dev bestätigt die vorhandene BMI-Matrix/Originalbindung für CH, DE und AT; BG1 current. `read_at_v1` ist nicht installiert, K2–K6 sowie Adapter-/UI-Abnahme offen. `public.digest` ist in Dev nicht vorhanden; der Kandidat verwendet die exakte eingebaute PG17-SHA-256-Funktion. Alle Main-Fortschritte unten vollständig erhalten.

**A1/A2, 29.11.2026:** `read-core.sql` 42'987 Bytes, SHA-256 `27c75cf91d15c9b6717d306a22396225f8265b57fbe3d2f1680f6618150240e0`. Vorgänger 33'367 Bytes, `68119228e96d7010b422ef299fdab47636bc418c9221368452fbb0cee43a9e2c`. K5/K6 zählen nur für CH, und nur wenn Originalkörper, Hash und Passage zusammenpassen. K4 bleibt `unavailable`. Vollprofil erst bei 6/6, hier 0. Der statische Readback liest den nicht installierten v3-Speicher nicht. `scripts/db/official-truth-at-whole-originals-v3/` ist ein unausgeführtes CREATE-Paket und endet mit `ROLLBACK`. Zehn Originale summieren sich auf 7'756'026 Bytes, nicht 7'756'035. Privater Import `NOT_RUN`. Kein Dev-Write. Zähler 1'358.

## 28.11.2026 — Premium-Redesign PR A: Work-Korrektur, «27. Dez..» bei der bestehenden Graz-Reise (Draft #1320) — zweite Ursache im Einstieg «Meine Reisen» behoben, Regel jetzt für jeden Satzbauer; Nachtest am neuen Preview liegt beim Work-Team

TL-Korrekturauftrag «Korrektur in PR #1320 (gleicher PR, gleicher Branch, Draft bleibt Draft)», dieselbe Cursor-Sitzung. Ausgangs-Head `c1cc91529117dedbee61a5f6b110d025afd02bc3`. Work-Bericht: auf der echten Vorschau (iPhone/Safari, Mac/Safari/Chrome, hell und dunkel) steht bei der **bestehenden** Graz-Reise weiterhin «27. Dez..»; die früheren 32/32 PASS deckten nur die neuen Gast-Beispielreisen `zermatt` und `zermatt-bahn` ab. **Produktcode dieses Auftrags: `46538a25d`** (eine Komponente und ein Testfile), danach nur Prüfskripte, Dokumentation und Belege. **Draft bleibt: kein Ready, kein Merge, kein Production-Deploy, keine Promotion, keine Production-/Dev-DB-/Auth-/RLS-/Passkeys-/BG1-/Official-Truth-Änderung, keine ENV-Änderung, keine Änderung an Reisedaten, kein neuer PR oder Agent, keine Schlüssel oder Tokens ausgegeben, keine Kosten, keine Überwachung.** PR B–D und Premium Destination Images bleiben gesperrt.

- **1. Läuft die Vorschau auf `c1cc91529`?** Ja, soweit prüfbar: GitHub meldet für genau diesen Commit das Deployment `8123154475` (Umgebung «Preview», Status `success`, erzeugt 28.11.2026 02:20 UTC, Adresse `https://jetnity-24zza2cns-jetnity-e1b93c82.vercel.app`). Der **Inhalt** der Vorschau war dieser Sitzung nicht lesbar (SSO-Schutz, die Vercel-Verbindung sieht kein Projekt; kein Umgehungsschlüssel verwendet). Der Fehler war also kein veralteter Stand, sondern eine Stelle, die die früheren Läufe nicht erreichten.
- **2. Ursache (reproduziert).** Auf «Meine Reisen» zeigt eine **angemeldete** Person die Karte «Dein nächster Schritt» (`components/account/PersoenlicherReiseeinstieg.tsx`). Ihr Satz lautete `Hier hast du zuletzt weitergeplant · ${zeitraum}. Öffne deinen Reiseplan …`. `zeitraum` kommt aus `etappenZeitraumAnzeigen`; liegt die Reise im selben Jahr, hat der Zeitraum **kein Jahr** und endet auf das Kurzmonat mit eigenem Punkt («27. Dez. – 31. Dez.»). Mit dem angehängten Satzpunkt entstand «27. Dez. – 31. Dez..». Die Karte gibt es nur im Konto: die Gast-Läufe (Zermatt) erreichten sie nie, und der Wächter von ADR-0252 suchte nur `${datumKurz(…)}.` in einer Zeile, nicht die verschachtelte Vorlage. Reproduziert im Konto-Prüfstand (echte Komponenten, bestehende Graz-Reise 27.–31. Dezember) auf `c1cc91529`: **12 von 12** Kombinationen (Chromium und WebKit × 320/390/1440 px × hell/dunkel) zeigen «27. Dez. – 31. Dez.. Öffne deinen Reiseplan …». Gespeicherte ISO-Tage waren nie betroffen.
- **2b. Inventar aller Stellen, an denen ein abgekürztes Datum mit Satzpunkt, Trennzeichen oder Vorlage zusammengesetzt wird.** Alle Dateien in `app`, `components`, `lib` per Syntaxbaum geprüft (jede Vorlage, jeder JSX-Text, jede Verkettung, auch verschachtelt, in der ein Datumsausdruck unmittelbar vor einem Punkt steht), dazu alle 20 Dateien mit `month: 'short'` und alle `toLocale…String`-Aufrufe (liefern nur numerische Daten und Zahlen, also Ziffernende) von Hand: Reisekarten und Listen (`MyTripsCollection`, Reisekarte), Reisekopf, Plan/Timeline (`Etappenplan`, `TripWorkspacePlan`, `TripWorkspaceRoute`, `etappen-tagesagenda`), Detailseiten (Verbindung, Planpunkt), Aktivitäten, Wetter, Mietwagen, Organisieren, Vorbereitung, Einreise, Reiseprüfung, 12Go, Omio, Weltkarte, Exporte (`datenexport.ts`: nur ISO/JSON), Konto-Seiten (`AccountUebersicht`, Merkliste, Einstellungen), Edge-Funktionen (keine Datumsformatierung). **Ergebnis: ein neuer Fehlerort (diese Karte)**, dazu die zwei Orte aus ADR-0252 (`audit.ts`, `kanten.ts`, bereits korrigiert). Sechs weitere Fundstellen stehen mit Begründung auf der Liste der Ziffernenden (Datum trägt das Jahr oder besteht aus Ziffern; z. B. «19. Dez. 2026», Achsenbeschriftung «TT.MM.»); jede Zeile ist im Test begründet und wird bei Veralten gemeldet.
- **3. Korrektur und zentrale Regel (ADR-0253).** Die Karte verwendet `mitSatzpunkt` aus `lib/trips/datum-anzeige.ts` («ein Punkt bleibt ein Punkt»): kein neues Datumssystem, keine globale Ersetzung von «Dez..», `datumKurz`, `etappenZeitraumAnzeigen`, ISO-Daten, UTC-Kalendertag, Zeitraum-, Reise-, Buchungs-, W3- und Official-Truth-Logik unverändert. Neuer Wächter `lib/trips/datum-satzpunkt.test.ts` (21 Tests, ersetzt den Zeilen-Wächter in `datum-anzeige.test.ts`): **(a)** Syntaxbaum über `app`, `components`, `lib`; **(b)** der echte Einstieg wird mit Daten aus Datenbankzeilen gerendert (Graz 27.–31. Dezember, Jahreswechsel, ein Tag, nur Ankunft, ohne Datum, alle zwölf Monate); **(c)** **gespeicherte Reisen, nicht nur Fixtures:** die Graz-Reise wird als Datenbankzeilen (`date` als ISO-Zeichenfolge, `time` mit Sekunden, `numeric` als Zeichenfolge) durch die echte Abbildung `reiseAus` geführt und über alle Textbildner geschickt (Reiseprüfung, Routenmodell, Mobilitätsabdeckung, 12Go-Kanten, chronologische Läufe, Übersicht, Tagesagenda, Mietwagen, Organisieren); jedes Datum mit eigenem Punkt trägt dabei eine unsichtbare Marke vor dem Punkt, ein zweiter Punkt dahinter lässt den Test scheitern, gleich welcher Code ihn anhängt. **Negativkontrollen (gegen den alten Code gemessen):** mit dem alten Einstieg 3 von 21 rot (Wächter, Einstieg, zwölf Monate), mit dem alten `audit.ts`/`kanten.ts` (`ef738c454`) 8 von 21 rot (Wächter plus alle Graz-Läufe); mit dem neuen Code 21/21 grün, `datum-anzeige.test.ts` 18/18.
- **4. Browser-Matrix auch auf eine bestehende, nicht neu angelegte Reise.** Neue Treiber `scripts/premium-redesign-a/datum-tiefenpruefung.mjs` (jede adressierbare Ansicht, jedes Bedienelement, «Reise prüfen», «Reise ändern», Text **und** unsichtbare Marke, Thema pro Ansicht nachweislich gesetzt), `datum-konto-bilder.mjs` und `datum-konto-video.mjs`; Graz-Reisen in `fixtures.ts` (`graz`, `graz-jahreswechsel`, `graz-ohne-namen`, `wien-graz`). Konto-Prüfstand mit den echten Komponenten (`/reisen`, `/reisen/konto`, `/account`, Merkliste, Einstellungen, Archiv/Offen) und Production-Build der Gast-App:

| Lauf | Kombinationen | Ergebnis |
|---|---|---|
| **Vorher** Konto, Karte «Meine Reisen», `c1cc91529` (`datum-konto-bilder.mjs`): Chromium und WebKit × 320/390/1440 px × hell/dunkel | 12 | **12 FAIL** («27. Dez. – 31. Dez.. Öffne …») |
| **Vorher** Konto, alle Ansichten und Klicks, Chromium 390 dunkel (`datum-tiefenpruefung.mjs`, Thema geprüft) | 1 | **FAIL**, 11 Text- und 11 Marke-Treffer |
| **Nachher** Karte «Meine Reisen», dieselbe Matrix | 12 | **12 PASS** («27. Dez. – 31. Dez. Öffne …», Thema je Lauf bestätigt) |
| **Nachher** Konto, Graz: alle Ansichten und Klicks (271 Ansichten je Lauf), Chromium und WebKit × 390 px × hell/dunkel | 4 | **4 PASS**, 0 Text-, 0 Marke-Treffer |
| **Nachher** Konto, Graz: alle adressierbaren Ansichten (33 je Lauf), Chromium und WebKit × 320/1440 px × hell/dunkel | 8 | **8 PASS** |
| **Nachher** Konto, andere bestehende Reisen (`graz-jahreswechsel` 280 Ansichten, `wien-graz` 250, `graz-ohne-namen` 271), Chromium 390 px × hell/dunkel | 6 | **6 PASS** |
| **Nachher** Gast-App (Production-Build von `7514b3995`), Graz: Klicks 390 px und alle Ansichten 320/1440 px, Chromium und WebKit × hell/dunkel; dazu `wien-graz` Chromium hell und `graz-jahreswechsel` WebKit dunkel | 14 | **14 PASS** |
| **Nachher** Basislauf Zermatt (`datumsanzeige.mjs`, Production-Build `7514b3995`; 2 Reisen, Chromium und WebKit × 390/1440/320 px × hell/dunkel, 320 px auch bei 200 % Schrift): Befundzeile exakt, Text, Name, Überlauf | 32 | **32 PASS** |

  Insgesamt 4710 gemessene Ansichten in den Nachher-Läufen, 0 Treffer. Bilder (24, Vorher/Nachher der Karte in allen Kombinationen) und zwei Videos (hell dann dunkel, Vorher mit «31. Dez..», Nachher mit «31. Dez.») liegen im Artefaktordner `stand-28-11-2026-datum-bestehende-reise`; das Nachher-Video wurde von einem unabhängigen Videoprüfer bestätigt (genau ein Punkt, hell dann dunkel, Zeiger sichtbar).
- **Pflichtprüfungen (lokal, Code `46538a25d`, Prüfstände unverändert):** `npm run typecheck` 0 Fehler; `npm run lint` Exit 0; `check:dead`, `check:exports`, `check:deps`, `check:api-schutz`, `check:schema-bezug`, `check:operating-mode` grün; Production-Build (`next build`) Exit 0; `npm run test:core`: 10816 Tests, 10784 grün, 22 rot, 10 übersprungen; **die 22 sind dieselben lokalen PostgreSQL-16-Beweise wie in den Vorrunden (Wegwerf-Datenbank, in dieser VM nicht lauffähig, in der CI grün), keine Datums-, Befund- oder Workspace-Zeile.** Die 20 zusätzlichen Tests (21 neu, ein Zeilen-Wächter entfallen) sind grün.
- **Nicht gemessen und OFFEN (nichts verschwiegen).** (1) Welche Zeile genau auf dem Gerät des Work-Teams stand, ist nicht beobachtet (Vorschau SSO-geschützt, kein Projektzugriff); belegt und behoben ist die Karte «Meine Reisen» mit «27. Dez. – 31. Dez..»; ein Datum, das nur aus **einem** Tag ohne Jahr besteht und am Satzende steht, kommt im Produktcode nicht vor (Einzeltag und einseitiger Zeitraum tragen das Jahr; im Test belegt). Bleibt «27. Dez..» auf dem Gerät sichtbar, bitte Ansicht und Konto-Pfad (Screenshot oder Adresse) melden. (2) Echte Konto-Reisen aus der Dev-Datenbank der Vorschau wurden **nicht** gelesen (keine Production-/Dev-Datenbankverbindung in dieser Sitzung); der Konto-Prüfstand bildet sie mit den echten Komponenten und der echten Abbildung `reiseAus` nach. (3) Breite 430 und Schrift 150 % der Karte nicht erneut gemessen (kein CSS betroffen, eine Zeichenzahl weniger). (4) Echtes iPhone, VoiceOver und TalkBack liegen beim Work-Team.

**Nächster Schritt (Work/TL/PO):** Datums-Nachtest in Safari auf dem echten iPhone und am Mac (Safari und Chrome), hell und dunkel, mit angemeldetem Konto am neuen Dev-Preview (Adresse und exakter Head im PR-Bericht): «Meine Reisen» → Karte «Dein nächster Schritt» der Graz-Reise mit «… · 27. Dez. – 31. Dez. Öffne deinen Reiseplan …» (ein Punkt), Reise öffnen → «Reise prüfen» → Zeile «Zürich → Graz · 27. Dez.» (ein Punkt). Danach entscheidet der PO separat über den Merge.

## 28.11.2026 — Premium-Redesign PR A: Work-Endtest, Datumsanzeige «19. Dez..» (Draft #1320) — Ursache behoben und im echten Browser gemessen (ergänzt durch den Abschnitt darüber: zweite Ursache im Konto)

TL-Korrekturauftrag «letzter Work-Endtest 27.11.2026, Datumsanzeige», dieselbe Cursor-Sitzung, derselbe Draft #1320. Ausgangs-Head des Auftrags `ef738c454680b039205e8bd2374cd770fc12a344` (Vorfahr des zuletzt gemeldeten Heads `5c3f90180`; `lib/trips/datum-anzeige.ts`, `lib/trips/trip-audit-v1/` und `lib/providers/twelve-go/affiliate/` sind zwischen beiden byteidentisch). Work-Bericht des PO: iPhone/Safari Zermatt, Planung, Reisen und Reisekopf PASS; Kontrast 48 Messungen PASS; VoiceOver vom PO selbst gehört PASS; einziger sichtbarer FAIL «19. Dez..» (doppelter Punkt). Produktcode dieses Auftrags: `a7fed3713`. **Draft bleibt: kein Ready, kein Merge, kein Production-Deploy, keine Promotion, keine Production-/Dev-DB-/Auth-/RLS-/Passkeys-/BG1-/Official-Truth-Änderung, keine ENV-Änderung, kein neuer PR oder Agent, keine Kosten, keine Überwachung.** Der PO entscheidet nach dem Datums-Nachtest separat über den Merge; PR B–D und Premium Destination Images bleiben gesperrt.

- **Ursache (reproduziert auf dem Ausgangs-Head, Chromium und WebKit, 390 px; Rohdaten `vorher/datumsanzeige.json` im Artefaktordner).** `datumKurz()` (`lib/trips/datum-anzeige.ts`) formatiert mit `Intl.DateTimeFormat('de-CH', { day: 'numeric', month: 'short', timeZone: 'UTC' })`. `de-CH` liefert für Januar, Februar, April, August, September, Oktober, November und Dezember eine Abkürzung **mit eigenem Punkt** («19. Dez.», «19. Sept.»); März, Mai, Juni und Juli sind ausgeschrieben. Die Reiseprüfung (`lib/trips/trip-audit-v1/audit.ts`, Befund «Planungslücke», Übersicht → «Reise prüfen») baut in Zeile 266 die Ortszeile `place` («Zürich → Zermatt · 19. Dez.») und hängte in den Zeilen 271 und 280 (`${place}.`) beim Satzabschluss einen zweiten Punkt an: «Zürich → Zermatt · 19. Dez..». Dieselbe Bauart steckte in `lib/providers/twelve-go/affiliate/kanten.ts` Zeile 155 («Geplant am 19. Dez.. Bitte …»); diese Zeile ist in der jetzigen Oberfläche nicht erreichbar, wurde mit korrigiert und per Test gesichert. Gespeicherte Daten (ISO-Tage) waren nie betroffen; die Anzeige war es in acht von zwölf Monaten.
- **Korrektur (kleinste wahre Änderung im bestehenden Pfad).** `mitSatzpunkt(text)` in `lib/trips/datum-anzeige.ts` hängt den Satzpunkt nur an, wenn der Text nicht schon auf `. ! ? …` endet (Duden: der Abkürzungspunkt am Satzende ist zugleich der Satzpunkt). Angewendet an den drei Stellen (`audit.ts` 271 und 280, `kanten.ts` 155). **Nicht geändert:** `datumKurz`, `datumMitJahr`, `datumMitWochentag`, gespeicherte ISO-Daten, UTC-Kalendertag, Zeitraum-, Reise-, Buchungs-, W3- und Official-Truth-Logik, kein neues Datumssystem, keine globale Ersetzung von «Dez..» (sie hätte Sept., Okt. usw. nicht getroffen und die Ursache versteckt). Schweizer Schreibweise bleibt. März, Mai, Juni und Juli werden nicht künstlich abgekürzt und behalten den Satzpunkt, den sie schon hatten («19. März.»); jede Zeile endet mit genau einem Punkt. ADR-0252.
- **Regressionstests (Node-Test-Runner, 44 Tests in den drei Dateien, alle grün; gegen den alten Code gemessen rot, 9 von 44 Tests scheitern mit «19. Dez..», «15. Nov.. Bitte …» usw.).** `lib/trips/datum-anzeige.test.ts`: genau «19. Dez.» / «19. Dez. 2026» / «Sa, 19. Dez. 2026» / Datumsbereich «19. Dez. – 26. Dez.»; `mitSatzpunkt` (ein Punkt, März/Mai bekommen ihn, `! ? …` bleiben); alle zwölf Monate (kein `..`, kurze Namen tragen ihren Punkt selbst, März/Mai/Juni/Juli exakt unabgekürzt); Jahreswechsel («19. Dez. 2026 – 03. Jan. 2027»); **Quelltext-Wächter**, der `app`, `components` und `lib` nach `${datumKurz(...)}.` durchsucht. `lib/trips/trip-audit-v1/datum-satzende.test.ts` (neu): gerenderter Befund (`renderToStaticMarkup` von `TripAuditFinding`) für Dezember, März, Mai, alle zwölf Monate, fehlendes Datum («Datum unbekannt.»), Satz mit Datum in der Mitte, kein `aria-label`, `title` oder `aria-description` mit Datum. `kanten.test.ts`: Datumshinweis exakt und für zwölf Monate. Bestehende Zeitzonen-, Jahreswechsel- und Kalendertagstests unverändert.
- **Browser-Matrix (`scripts/premium-redesign-a/datumsanzeige.mjs`; Beispielreisen `zermatt` und `zermatt-bahn` aus `fixtures.ts`; Gastreisen im Browserspeicher, keine Anmeldung, kein Produktionszugriff).** Je Kombination alle Ansichten (Übersicht, «Reise prüfen», «Reise ändern», Reiseplan samt Verbindungsdetail, jeder Unterbereich von «Organisieren», Vorbereitung, Einreise, Meine Reisen); Urteile: Befundzeile exakt, kein `..` im sichtbaren Text, in Attributen und im Zugänglichkeitsbaum (ariaSnapshot, in Chromium zusätzlich CDP-Accessibility-Baum), kein Überlauf der Seite und der Befundzeilen.

| Lauf | Kombinationen | PASS | FAIL |
|---|---|---|---|
| **Vorher** (`ef738c454`): Chromium und WebKit × 390/1440/320 px × hell/dunkel, 320 px zusätzlich bei 200 % Schrift, 2 Reisen | 32 | 0 | **32** (Zeile «Zürich → Zermatt · 19. Dez..», auch im Zugänglichkeitsbaum) |
| **Nachher** (`a7fed3713`): dieselbe Matrix | 32 | **32** | 0 (Zeile «Zürich → Zermatt · 19. Dez.», Überlauf 0) |
| **Monatsdurchlauf vorher** (`--monate 1`, Ankunft 19. / Rückreise 26. in jedem Monat, Chromium und WebKit, 390 px; Erwartung aus der Datumsschreibung des Browsers selbst) | 24 | 8 (März, Mai, Juni, Juli) | **16** (alle anderen Monate) |
| **Monatsdurchlauf nachher** | 24 | **24** | 0 |

  Sichtbarer Text und Zugänglichkeitsname lauten nachher identisch «Zürich → Zermatt · 19. Dez.» und «Zermatt → Zürich · 26. Dez.» (Reisekopf unverändert «18. Dez. – 26. Dez.»). Eine nicht ausgeführte Messung ist nie PASS (Skript prüft, dass alle 12 Ansichten gemessen wurden).
- **Regressionen auf `a7fed3713` (Production-Build, Chromium und WebKit):** Zustandsmatrix Auswahlfelder, alle 18 Ansichten × Chromium/WebKit × 390/1440 px × hell/dunkel: **10776 Messungen, 10776 PASS, 0 FAIL, 0 OFFEN**; Filter «Alle» unverändert 12,1039 : 1 (gewählt, hell), 5,5533 : 1 (ungewählt, Zeigen, hell), 12,6954 : 1 / 8,0156 : 1 (dunkel); kleinster Textwert 5,5533 : 1 (Grenze 4,5 : 1). Reisekopf-Kontrast: 22 Bilder, 132 Messungen, 0 nicht bestanden, schlechtester Wert 7,46 : 1. Der Diff gegenüber dem zuletzt abgenommenen Stand `5c3f90180` enthält keine CSS-, Komponenten- oder Layoutdatei (nur `audit.ts`, `kanten.ts`, `datum-anzeige.ts`, Tests, `DESIGN_SYSTEM.md`). Breiten 320 und 430, Schrift 150 %, vor der Hydration und Themawechsel wurden **nicht** erneut gemessen (kein CSS betroffen, Stand `5c3f90180`).
- **Pflichtprüfungen (lokal, `a7fed3713`):** `npm run typecheck` 0 Fehler; `npm run lint` 0 Fehler, 210 Warnungen (keine in einer geänderten Datei; frühere Runde 211); `check:operating-mode`, `check:api-schutz`, `check:exports`, `check:deps`, `check:dead`, `check:schema-bezug` grün; Production-Build (`next build`) Exit 0; gezielte Tests 44/44. `npm run test:core`: 10796 Tests, 10764 grün, 22 rot, 10 übersprungen; **die 22 sind dieselben lokalen PostgreSQL-16-Beweise (Wegwerf-Datenbank) wie in den Vorrunden, in dieser VM nicht lauffähig und in der CI grün; keine Datums-, Befund- oder Workspace-Zeile.** Ein erster Lauf unter paralleler Browserlast zeigte zusätzlich einen instabilen Workspace-Browsertest (`workspace-browser.test.ts`, Klick durch die einblendende Seitenleiste); allein zweimal 8/8 grün und im ruhigen Wiederholungslauf des ganzen `test:core` nicht mehr aufgetreten.
- **Nicht Teil dieses Auftrags und OFFEN (nichts verschwiegen).** (1) `preview-abnahme.mjs` gegen die echte Vorschau: nur mit bereits autorisiertem Zugriff und ohne neue Kosten; die Vorschau ist SSO-geschützt und die Vercel-Verbindung dieser Sitzung sieht kein Projekt, daher OFFEN mit Grund im PR-Bericht. (2) Android/TalkBack bleibt ein eigener offener Gate (kein Emulator, nichts installiert, keine Überwachung). (3) Echte iPhone-Prüfung der korrigierten Datumszeile in Safari (hell/dunkel) liegt beim Work-Team; Anleitung im PR-Bericht.

**Nächster Schritt (Work/TL/PO):** Datums-Nachtest in Safari auf dem echten iPhone am neuen Dev-Preview (Adresse und exakter Head im PR-Bericht), hell und dunkel: Zermatt-Reise, Übersicht → «Reise prüfen», Zeilen «Zürich → Zermatt · 19. Dez.» und «Zermatt → Zürich · 26. Dez.» mit genau einem Punkt. Danach entscheidet der PO separat über den Merge.

## 27.11.2026 — Premium-Redesign PR A: Work-Nachtest, Kontrast-FAIL Filter «Alle» (Draft #1320) — Ursache behoben und gemessen; Nachtest am neuen Preview liegt beim Work-Team

TL-Korrekturauftrag «Work-Nachtest 27.11.2026, Kontrast-FAIL», dieselbe Cursor-Sitzung, derselbe Draft #1320. Ausgangs-Head `d64298bd0884cfe3b29ee1363524e50592906bf3`: an diesen Head bleibt der frühere Work-PASS (Planung Zermatt, Konto-Reisen, Reisekopf hell/dunkel) historisch gebunden und wird hier weder erneuert noch widerrufen. Work meldete am Dev-Preview: Filter «Alle» (hell) 1,91 : 1 statt 4,5 : 1; VoiceOver über die Geräteverbindung nicht prüfbar. **Produktcode dieses Standes: `9ab05f0a6`** (CSS, ein Wächtertest und wenige Klassen; nichts an Filter-, Reise-, Buchungs-, Preis- oder Datenlogik). Danach nur Messskripte, README, DESIGN_SYSTEM.md, DECISIONS.md (ADR-0251 samt Fortschreibungen) und diese Datei. Draft bleibt: kein Ready, kein Merge ohne Work-/PO-Go; Premium Destination Images und PR B–D bleiben gesperrt. Keine ENV-Änderung, kein Production-Zugriff, kein neuer Provider und Schlüssel, kein Patch an Login, Auth, RLS, Datenbank, Official Truth, BG1 oder W3-Fachlogik, keine echte Buchung, keine Kundendaten, keine Kosten, keine Überwachung. CI und Vorschau am endgültigen Head stehen im PR-Bericht (der Head ändert sich mit jedem Commit, die Datei kann ihn nicht selbst nennen). Die Preview-Anbindung des Abschnitts darunter ist überholt: TL/PO haben die Dev-Anbindung des Branches gesetzt, Work hat Planung, Konto-Reisen und Reisekopf am Preview mit PASS bestätigt.

- **Ursache (reproduziert auf `d64298bd0`, Chromium, 390 px, hell, Konto-Prüfstand mit echten Komponenten und echtem Projekt-CSS; Rohdaten `ursache-vorher-light.json` im Artefaktordner).** Klassen des Knopfs: `text-ink-700 aria-pressed:bg-brand-800 aria-pressed:text-white`. **Gewinnende Regel für `color`:** `.workspace-shell[data-workspace-theme="light"] .workspace-content :where(.text-ink-500, .text-ink-600, .text-ink-650, .text-ink-700, .text-ink-800) { color: var(--white-mint-muted) }` in `styles/white-mint.css`, Spezifität (0,3,0), schlägt `.aria-pressed\:text-white[aria-pressed="true"]` (0,2,0). **Gewinnende Regel für `background-color`:** `.aria-pressed\:bg-brand-800[aria-pressed="true"]` (0,2,0), von der hellen Themenabbildung nicht umgefärbt. Ergebnis: Vordergrund `rgb(74 95 87)` auf Grund `rgb(21 58 51)`, kein Verlauf, keine Transparenz, `opacity: 1`, Zustand `aria-pressed=true`: **1,8194882 : 1** (ungerundet). Die von Work gemeldeten 1,91 : 1 reproduziere ich nicht (Abweichung 0,09, Messweg unbekannt); gleiche Ursache, gleicher Verstoss, kein Grund zur Entwarnung. Die Regel war kein Einzelfall: dieselbe Paarung (Zustandsklasse gegen Themenabbildung) steckte an weiteren Auswahlfeldern.
- **Korrektur, zentral im bestehenden Design-System (kein zweites Paket, kein globales `!important`, keine Umfärbung bereits dunkler Flächen).** `styles/globals.css`: Klasse `.jet-wahl` setzt je Zustand ein zusammengehöriges Farbpaar aus den semantischen Tokens (ungewählt `--muted-foreground` auf Fläche, Zeigen `--muted`, gewählt `--primary-foreground` auf `--primary`); die Tokens wechseln mit dem Thema der Shell, auch vor der Hydration, deshalb stehen dort weder `text-ink-*` noch `bg-brand-*`. Auswahl ist nicht nur Farbe: ein Häkchen aus CSS-Linien erscheint bei `aria-pressed|aria-selected|aria-checked|aria-current`, bleibt im Kontrastmodus (`forced-colors`) mit `Highlight/HighlightText`. `.jet-wahl-kante`: Kontur ≥ 3 : 1 (`--steuerkante`). `.jet-bild-knopf`: helle Scheibe mit dunkler Tinte für Knöpfe auf Fotos. Zweifarbiger Fokusring (dunkler Umriss über hellem Halo) in `styles/white-mint.css` und `styles/startseite.css`; Kartenwerkzeuge der Etappenkarte in `components/trips/reiseplan/etappen.css`. Umgestellt auf `.jet-wahl`: `MyTripsCollection.tsx` (Alle/Offen/Archiv), `KontoReiseArchivAktion.tsx`, `PlanenEinstiegNavigation.tsx` (Wegwahl, `aria-current`), `TwelveGoTimetable.tsx`, `ParisKartenSuche.tsx`, `EinreiseLaenderpruefer.tsx` (Rand des deaktivierten Knopfs). Wächtertest `lib/ui/auswahlfeld-kontrast.test.ts` (7/7) sperrt die Paarung (Klassen, Regeln, Reihenfolge), ohne W3-Tests zu berühren.
- **Drei weitere echte Defekte, die die neue Matrix erst bei grosser Schrift und vor der Hydration fand (alle in `9ab05f0a6` und `7d0ae3aec` behoben, ADR-0251 Fortschreibung 27.11.2026).** (1) `.workspace-header[data-flow="true"]` war `position: static`, `z-index` wirkungslos: ab 150 % Schrift lag das Profilmenü unter dem Reisekopf; jetzt `position: relative`. (2) Dunkler Fokusring der Navigation (`outline-offset: 3px`) überdeckte die helle Oberkante des Nachbarpunkts (1,03 : 1) bei 4–6 px Abstand; jetzt `outline-offset: 1px`. (3) Gemischter Zustand vor der Hydration (html dunkel durch das Startskript, Shell noch `light`): die Spiegelregel färbte `text-brand-900` hell auf Limette («Reise fortsetzen» 1,1244 : 1); jetzt bleibt die Tinte auf Limette dunkel.
- **Farbpaare «Alle» (ungerundet, Chromium und WebKit identisch, gemessen am tatsächlichen Grund, Zustände wirklich hergestellt):**

| Thema | Zustand | Vordergrund | Grund | Kontrast |
|---|---|---|---|---|
| hell | gewählt (normal, Zeigen, Fokus, aktiv) | `rgb(251 252 249)` | `rgb(21 58 51)` | 12,1039 : 1 |
| hell | ungewählt normal / Fokus | `rgb(74 95 87)` | `rgb(253 254 253)` | 6,7755 : 1 |
| hell | ungewählt Zeigen | `rgb(74 95 87)` | `rgb(220 235 226)` | 5,5533 : 1 |
| dunkel | gewählt | `rgb(18 25 33)` | `rgb(172 231 205)` | 12,6954 : 1 |
| dunkel | ungewählt normal / Fokus | `rgb(202 214 222)` | `rgb(32 44 55)` | 9,6047 : 1 |
| dunkel | ungewählt Zeigen | `rgb(202 214 222)` | `rgb(42 57 69)` | 8,0156 : 1 |

Kleinster gemessener Wert je Art über alle 48414 Messungen (ungerundet): Text 5,5533 : 1 (Grenze 4,5 : 1, auch für grossen Text angewendet), Text auf Bild oder Verlauf (Pixel) 5,8405 : 1, Symbole 5,9509 : 1, Feldgrenze von Eingabefeldern 4,562 : 1 (1480 Messungen, Grenze 3 : 1), Fokusindikator 8,9174 : 1 (11674 Messungen, Grenze 3 : 1, Breite mindestens 2 px).

- **Bestand und Matrix (`scripts/premium-redesign-a/auswahl-kontrast.mjs`, `auswahl-messung.mjs`, `auswahl-bericht.mjs`).** Jedes Auswahl-, Filter-, Chip-, Segment-, Tab-, Menü-, Status-, Siegel- und Eingabefeld der 18 Ansichten von PR A (Startseite, Entdecken, Meine Reisen Alle/Offen/Archiv, Konto, Einstellungen, Merkliste, die fünf Reise-Workspace-Tabs, Etappen-/Tages-/Streckenauswahl, Organisieren, Vorbereitung/Einreise, Begleiter, Menüs und Darstellungswahl) wird einzeln hergestellt und gemessen: normal, ausgewählt, ungewählt, Zeigen, Fokus (Tastatur), aktiv, deaktiviert (wo sichtbar), je mit tatsächlichem Hintergrund (Pixelmessung bei Bild und Verlauf), Text ≥ 4,5 : 1 ungerundet, Fokusindikator und Feldgrenze ≥ 3 : 1 (Fokus mindestens 2 px), Auswahl nicht nur über Farbe. W3-Bedeutung unverändert.

| Lauf | Messungen | PASS | FAIL | OFFEN |
|---|---|---|---|---|
| **Vorher** `d64298bd0` (Chromium und WebKit × 390/1440 × hell/dunkel) | 10768 | 10485 | **282** | 1 |
| Nachher: alle Ansichten × Chromium/WebKit × 390/1440 × hell/dunkel | 10776 | 10776 | 0 | 0 |
| Nachher: Breiten 320 und 430 px × hell/dunkel × Chromium/WebKit | 8788 | 8788 | 0 | 0 |
| Nachher: Schrift 150 % und 200 % bei 390 px (Chromium und WebKit), 200 % bei 1440 px (nur Chromium) | 11979 | 11979 | 0 | 0 |
| Nachher: vor der Hydration (JavaScript aus, Startskript allein) | 3886 | 3886 | 0 | 0 |
| Nachher: Themawechsel im laufenden Betrieb (echte Bedienung, kein erzwungener Zustand) | 5207 | 5207 | 0 | 0 |
| Nachher: echte Bedienung der Auswahlgruppen | 7778 | 7730 | 0 | 48 |
| **Nachher gesamt** (Produktcode `9ab05f0a6`) | **48414** | **48366** | **0** | **48** |

  Negativbelege des Ausgangsstands (alle 282 FAIL mit Element, Zustand und Wert, Gegenprobe im neuen Stand je Signatur 0 FAIL): Filter «Alle/Offen/Archiv» 1,8195 : 1 in allen Zuständen und Auswahl nur durch Farbe (Flächen 1,14 : 1); Etappen-/Tagesauswahl «Etappen», «Mit Anreise» Auswahl 1,21 : 1; Wegwahl «In eigenen Worten» 1,14 : 1; Fokusindikatoren 1,0107 bis 1,3728 : 1 (Karte, Zoom, Pins, Knöpfe); «Neue Reise beginnen» / «Reise fortsetzen» Fokus 1,1986 : 1; Optionen-Symbol auf Reisekarten 1,0190 : 1; Bildnachweis-Knopf auf Bild 1,0004 bis 1,0196 : 1; Feldgrenzen von Eingabefeldern 2,0541 bis 2,5563 : 1; «Einreise anzeigen» deaktiviert 3,7409 : 1. Vollständiger Bericht `kontrastbericht.md` und Rohwerte `rohwerte.csv` im Artefaktordner.

  Die 48 OFFEN sind ausschliesslich die Darstellungswahl: Sie wechselt das Thema und schliesst ihr Menü, deshalb lässt sich ihr zweiter Zustand im Echtlauf nicht fortsetzen. Beide Zustände sind erzwungen gemessen (PASS); in den Workspace-Ansichten ist die echte Bedienung zusätzlich im Lauf «Themawechsel» gemessen (5207/0 FAIL); in den öffentlichen Ansichten (Startseite, Entdecken, Menüs, Profil, Begleiter) bleibt die echte Bedienung der Darstellungswahl **OFFEN** und ist nur durch Bild und Video belegt. Kein OFFEN wird als PASS gezählt.

- **Regressionen auf dem endgültigen Produktcode (Production-Build `9ab05f0a6`, Chromium und WebKit):**

| Prüfung | Ergebnis |
|---|---|
| A-Matrix 100 % / 150 % / 200 % Schrift (je 224 Erfassungen, 14 Ansichten, 320/390/430/1440 px, hell/dunkel) | 672/672, Überlauf 0, nichts ungemessen |
| W3-Kostenkarte (Gast und Konto, 320/390/430 px, 100/150/200 %, hell/dunkel, zu und offen) | 288/288, Beträge unverändert |
| Kopfkontrast Reisekopf (22 Bilder) | 264 Messungen, 0 nicht bestanden, schlechtester 7,46 : 1 |
| Interaktion und Tastaturlauf | 130/130 |
| Dunkelstart mit Pixelmessung vor der Hydration | 80/80; Negativkontrollen erkannt 8/8, Pixel-Negativkontrollen 4/4 |
| Bildlizenz-Abnahme | 24/24 |
| Wächtertest `auswahlfeld-kontrast.test.ts` | 7/7 |

- **Screenreader (ehrliche Trennung).** Echte Sprachausgabe ist nicht gleich Zugänglichkeitsbaum, axe oder Playwright. **VoiceOver (iPhone/Safari) und TalkBack (Android/Chrome) sind OFFEN**: nicht bedient, nichts gehört, kein PASS behauptet. Kostenlose Ergänzung `scripts/premium-redesign-a/tastatur-a11y.mjs` (Chromium-Zugänglichkeitsbaum, Tastatur, Fokusreihenfolge, Dialogfokus hinein/gefangen/zurück, Rückmeldungen): 19 PASS, 1 FAIL (A4), 1 HINWEIS (H2b). **A4 (Befund, nicht behoben):** der Satz «Diese Ansicht ist … in Offen.» nach dem Filtern steht in einem `sr-only`-Absatz ohne Live-Region (`data-sammlung-besitz`); eine blosse `role="status"` ohne echte Sprachausgabe zu setzen, wäre unverifiziert und könnte mit der angesagten Auswahl doppelt sprechen; Empfehlung: erst Schritt 4 des manuellen Plans mit VoiceOver/TalkBack durchführen, dann entscheiden. **H2b (Empfehlung):** das Planen-Eingabefeld meldet bei leerem Absenden die Meldung in einer Live-Region, setzt aber weder `aria-invalid` noch `aria-describedby`. Kurzer manueller Abnahmeplan (Zehn Schritte: Menü öffnen/schliessen, Darstellung, Filter «Alle/Offen/Archiv» mit Ansage des Auswahlzustands, Navigation und Reisekopf, Dialoge, Bildnachweis, Formularlabel und Fehler, Reiseplan-Tabs und Fokus nach Änderungen) in `docs/PREMIUM_REDESIGN_A_SCREENREADER_ABNAHMEPLAN_2026-11-27.md`: nur Dev-Preview mit synthetischer Testreise, keine Buchung, keine Datenschreibung, Login/2FA macht der PO, Android nur über vorhandenes Gerät oder den kostenlosen Android-Studio-Emulator mit Accessibility Suite (dann ausdrücklich als Emulator gekennzeichnet). Keine Installation, keine Anmeldung, keine Kosten ohne PO.
- **Befunde und bewusst nicht Behobenes (nichts verschwiegen).** (a) A4 und H2b oben. (b) Der feste Knopf «Nach oben» (88 × 88 px bei 200 %) kann bei einzelnen Scrollpositionen die unten rechte Leaflet-Zoomtaste der Etappenkarte überdecken: Beobachtung, kein Kontrastfehler, kein Eingriff in dieser Ordre. (c) Abweichung 1,91 (Work) gegen 1,8195 (hier), siehe Ursache. (d) `/ui-audit` liegt ausserhalb dieses Auftrags. (e) Eine OFFEN-Zeile im Ausgangslauf (WebKit 1440 dunkel) bleibt unerklärt; der neue Lauf hat keine unerklärte OFFEN-Zeile.
- **Pflichtprüfungen (lokal, Produktcode `9ab05f0a6`):** `npm run typecheck` 0 Fehler; `npm run lint` 0 Fehler, 211 Warnungen (keine in einer von diesem Auftrag geänderten Datei; frühere Runde 210, die Differenz stammt nicht aus diesen Dateien); `check:operating-mode`, `check:api-schutz`, `check:exports`, `check:deps`, `check:dead` und `check:schema-bezug` Exit 0 (schema-bezug nennt wie bisher lokale, noch nicht angewendete RPCs informativ); Production-Build des Produktcodes grün (Grundlage aller Messungen oben); `npm run test:core`: 10780 Tests, 10746 bestanden, 24 fehlgeschlagen, 10 übersprungen. **Die 24 sind keine Folge dieser Änderung:** 22 sind lokale Datenbank-Beweise, die in dieser VM nicht laufen (21 «native/disposable/throwaway PostgreSQL»-Beweise und `weather quotas are atomic across independent database sessions`, Fehler `local_proof_connection_override_forbidden`: die für die VM gesetzte Datenbankverbindung ist als Override verboten), `N1 refuses in_place during an actual descriptor read` ist wie in früheren Runden rot (Official-Truth-Dateiaufnahme `ingress/file.test.ts`, erwartet `rejected`, erhält `recorded`; kein UI-Bezug), und `mounted workspace route contract` (`lib/trips/ux-u1c-route-design-alignment-1/workspace-browser.test.ts`) war im vollen Lauf unter Last rot (30-s-Zeitüberschreitung beim Klick auf «Alle Etappen», Seitenleiste fing den Zeiger ab), allein erneut gefahren **8/8 bestanden**. Geschützte W3-Tests (`lib/ui/white-mint-home-workspace-1/*.test.ts`, 16/16) unverändert und grün. Nicht ausgeführt: `db:*` und `auth:pruefen` (kein Datenbank-, Auth- oder RLS-Bezug in diesem Auftrag).

**Nächster Schritt (Work/TL/PO):** Der Work-Nachtest am neuen Dev-Preview des Branches (Adresse und exakter Head im PR-Bericht) mit demselben Filter «Alle» hell und den übrigen Filtern; danach der manuelle VoiceOver-/TalkBack-Plan. Erst bei Work-PASS und PO-Go kann TL Ready entscheiden; Cursor setzt weder Ready noch merged.

## 27.11.2026 — Premium-Redesign PR A: Preview-Anbindung nach Work-Gerätetest NO-GO (Draft #1320) — **STOPP: Vercel-Zugriff dieser Sitzung fehlt** (überholt, siehe Abschnitt darüber)

TL-Korrekturauftrag «Work-Gerätetest NO-GO» (27.11.2026, vom PO beauftragt), dieselbe Cursor-Sitzung, derselbe Draft #1320, Ausgangs-Head `24d02196d2e80252e22d3697213121c267cd1a87`. **Der Produktcode ist unverändert.** Dieser Stand ändert nur diese Statusdatei, `scripts/premium-redesign-a/README.md` und das neue Prüfskript `scripts/premium-redesign-a/preview-abnahme.mjs`. Draft bleibt: kein Ready, kein Merge, kein Production-Deploy, keine Datenbank-Änderung, keine Kosten, keine Überwachung. Kein Patch an Auth, Datenbank/RLS, Passkeys, W3, Official Truth/BG1 oder Sicherheitsmechanismen; keine Fehlerbehandlung abgeschwächt, kein Supabase-Ersatz.

- **Ursache (vom TL belegt, hier nicht erneut behauptet).** Vorschau `dpl_CYuggTT1vCxVy3mCGcGc8T6bwthM` (Head `24d02196d`): Laufzeitprotokoll 27.11.2026, GET `/planen` 11:15:18 UTC (Digest `2785848348`) und GET `/reisen` 11:17:44 UTC (Digest `1359446268`), beide `Error: [supabase] NEXT_PUBLIC_SUPABASE_URL oder NEXT_PUBLIC_SUPABASE_ANON_KEY fehlt`; `/account/{settings,bookings,merkliste}` melden im Proxy dieselbe fehlende Konfiguration. Für den Branch `feat/workspace-premium-redesign-a` gibt es **0** Umgebungsvariablen (branchgefiltert). Der Unterschied zu `main` ändert weder Supabase-Client, Proxy, `planen`, `reisen`, Next- noch Vercel-Konfiguration: ein Konfigurationsblocker der Vorschau, kein Redesign- oder Safari-Codefehler.
- **Ergebnis dieser Sitzung: STOPP, genau wie aufgetragen.** Die Vercel-Verbindung dieser Cursor-Sitzung erkennt das Team `Jetnity` (`team_fgOHJvth4GbXnyclxk95GQul`, ein Mitglied mit Rolle OWNER), **sieht aber kein Projekt und keine Bereitstellung**: `list_projects` (Team, auch mit Repo-Filter und persönlicher Bereich) → 0 Projekte; `get_project` `jetnity-app` und `prj_wTTVawPItEO7a4HihEmaU3PsuaXM` → 404 `Project not found` (Anfrage-Kennungen `iad1:iad1:iad1:sfo1::cgcfs-1795778678919-01c52c16ea89`, `…::v8lm2-1795778755602-d09d6e2c4b48`); `get_deployment` `dpl_CYuggTT1vCxVy3mCGcGc8T6bwthM` → 404 (`…::j6vs8-1795778684631-de7d1ad58c5c`); `list_deployments` → 0. Es gibt kein Vercel-Token und keine CLI in der VM. Die Vorschau selbst (`https://jetnity-ax8jihx0r-jetnity-e1b93c82.vercel.app`, GitHub-Bereitstellung 8101030030, Status `success`) ist SSO-geschützt (HTTP 302 zu `vercel.com/sso-api`); ohne Zugriff auf das Projekt gibt es weder Schutzschlüssel noch Freigabelink. **Nichts wurde gesetzt, geändert, neu bereitgestellt oder umgangen:** keine Variable angelegt, kein Deployment, kein Redeploy, kein Einwilligungslink (`authorize_team_access`) erzeugt (das wäre eine Rechteerweiterung und ist untersagt), kein Schlüssel in Code, Kommentar, Log oder Screenshot.
- **Was der TL (oder PO) in der geschützten Dev-Konfiguration setzen muss, genau zwei Variablen:** Projekt `jetnity-app` (`prj_wTTVawPItEO7a4HihEmaU3PsuaXM`, Team `team_fgOHJvth4GbXnyclxk95GQul`); Variablen `NEXT_PUBLIC_SUPABASE_URL` und `NEXT_PUBLIC_SUPABASE_ANON_KEY`; Ziel `["preview"]`; **Branch** `feat/workspace-premium-redesign-a` (kein globaler Preview-Override, kein anderer Branch); Werte: die bereits vorhandenen öffentlichen Werte des Jetnity-**DEVELOPMENT**-Projekts (Referenz wie in den früheren Dokumenten nicht ausgeschrieben, gemeint ist das bestehende Dev-Projekt) (dieselben, die die früheren autorisierten Dev-Vorschauen tragen, siehe `JETNITY_GESAMTSTAND_RECONCILIATION_2026-11-18.md`); kein Production-Wert, kein Service-Role- oder Secret-Key, keine neuen Schlüssel, Anbieter oder Kosten. Danach **eine neue Vorschau desselben Branches** bauen lassen (`NEXT_PUBLIC_*` wird beim Build eingebettet; der Weg ist ein Preview-Redeploy der bestehenden Bereitstellung ohne Production-Ziel und ohne Promotion, oder der nächste Push). Keine künstliche Codeänderung nötig.
- **Lokaler Gegenbeweis, ausdrücklich kein Vorschau-Nachweis.** Damit der TL nicht auf eine unvollständige Variablenliste wartet, wurde der exakte Head `24d02196d` lokal als Production-Build mit **genau diesen zwei Dev-Werten** gebaut und in echten Browsern geprüft (Quelle der Werte: die für die VM hinterlegten öffentlichen Supabase-Secrets; geprüft wurde nur, dass der Host zur Referenz des Dev-Projekts gehört, es wurden keine Werte ausgegeben; dass sie mit den in Vercel für frühere Dev-Vorschauen gebundenen Werten identisch sind, ist von hier nicht prüfbar). Vorab lesender Abruf der Dev-Tabelle `places`: `geonames:2657928` = Zermatt und `geonames:2657915` = Zofingen sind vorhanden (HTTP 200); keine Schreibzugriffe. Ergebnis: `/planen?zielId=geonames%3A2657928` zeigt Zermatt (Stadt · Visp District, Valais, Schweiz), `…2657915` zeigt Zofingen, `/reisen` (Gast) 200 mit Inhalt, `/account` und die drei Unterpfade leiten zur Anmeldung um, kein 5xx, keine Fehlermarke. Es genügen demnach die zwei Variablen. Das Prüfskript `scripts/premium-redesign-a/preview-abnahme.mjs` (echter Build, kein Fixture, kein Mock, legt keine Reise an) lief **97/97** (Chromium 49/49 und WebKit 48/48, 390 und 1440 px, hell und dunkel, jeweils Startseite → Zermatt-Karte → Planung, direkte Planungs-Adresse, `/reisen`, vier Kontopfade, keine Reise im lokalen Speicher, kein Schreibzugriff auf `/api/trips` oder `/reisen`, kein HTTP-5xx und kein Seitenfehler). WebKit lief über den TLS-Vorsatz `tls-proxy.mjs` (lokale Eigenheit: `upgrade-insecure-requests`), eine echte Vorschau braucht ihn nicht. Beim Aufbau gefunden und behoben: der erste Klick-Test zählte «Zermatt» auf der Startseite fälschlich als Planungsbeleg; er verlangt jetzt Pfad `/planen` und Zermatt im Zielfeld.

| Pfad (Vorschau `dpl_CYuggTT1…`, Head `24d02196d`) | Stand |
|---|---|
| `/planen?zielId=geonames%3A2657928`, `/reisen` | **FAIL** (TL-belegt, HTTP 500, Digests `2785848348` und `1359446268`); hier nicht erneut geprüft (SSO) |
| `/account`, `/account/{settings,bookings,merkliste}` | **FAIL** im Proxy (TL-belegt, gleiche fehlende Konfiguration) |
| neue Vorschau mit Dev-Anbindung desselben Branches | **OFFEN** (nicht erzeugt: kein Vercel-Zugriff) |
| Auslesen der beiden ursprünglichen Digest-Fehler im neuen Testfenster | **OFFEN** (braucht die neue Vorschau und Laufzeitprotokolle; `preview-abnahme.mjs` protokolliert `x-vercel-id` je Aufruf) |
| lokaler Build mit den zwei Dev-Werten (Exact-Head-Code, nicht die Vorschau) | **PASS** 97/97 (Belege im PR) |
| iPhone/Safari, vollständiger Reisekopf, Hell/Dunkel, VoiceOver | **OFFEN bis zum erneuten Work-Test** |
| Android/TalkBack-Funktionstest (Android-Studio-Emulator mit Chrome und aktivem TalkBack, kein Gerätenachweis) | **OFFEN**: in dieser VM gibt es weder Android-SDK noch Emulator (`adb`, `emulator`, `avdmanager` fehlen); nichts installiert, keine Anmeldung, keine Kosten |

**Nächster Schritt (TL/PO):** die zwei Variablen wie oben setzen und eine neue Vorschau desselben Branches bauen lassen; dann die Abnahme mit `node scripts/premium-redesign-a/preview-abnahme.mjs --app <Vorschau-Adresse> --out <Ordner> --commit <sha> --video <Ordner>` (geschützte Vorschau: `PREVIEW_BYPASS_SECRET` oder `PREVIEW_SHARE_TOKEN` aus der Umgebung, nie in Protokoll oder Bild), die Digest-Fehler im neuen Fenster im Laufzeitprotokoll gegenlesen (HTTP 200 genügt nicht), danach der Work-Test. Alternative nur auf PO-Entscheid: dieser Cursor-Verbindung den Projektzugriff erteilen (`authorize_team_access`); das wurde **nicht** veranlasst. Bleiben die 500 trotz Variablen bestehen, ist die Ursache mit der neuen Anfrage-Kennung zu belegen, bevor ein Codefix im selben PR folgt. PR B bis D und Premium Destination Images bleiben gesperrt.

## 26.11.2026 — Premium-Redesign PR A: gemeinsame Kopfzeile, Reisekopf, Design-System (Draft)

Branch `feat/workspace-premium-redesign-a`, Ausgang `main` `ad157cf5a` (enthält #1307 W3, #1315, #1318). PO-Go 26.11.2026 nur für PR A; PR B, C und D sind nicht begonnen. Draft bleibt. Kein Ready, kein Merge, kein Production-Deploy, keine Migration, keine neuen Kosten, kein Login/2FA-Eingriff, Official Truth bleibt RESEARCH_ONLY. Geschützte W3-Tests sind unverändert. Den vollständigen Abnahmebericht (A Ursachen, B Belege, C Messwerte, D Testprotokoll, E Bestandsschutz, F Grenzen) trägt der PR. **Stand nach dem TL-Korrekturauftrag** (verbindlicher Review [#1320 (comment)](https://github.com/Jetnity/jetnity/pull/1320#issuecomment-7198134615), Ausgangs-Head `d122179f5`): Produktcode-Head `6ab64af9c`; danach nur Dokumentation und Abnahmeskripte (`dunkelstart.mjs`). Alle Messwerte der Korrekturrunde stammen von einem Production-Build genau dieses Produktcodes.

**Letzte PO-Korrekturen nach TL-Exact-Head-Nachreview (PR-Kommentar [#1320 (comment)](https://github.com/Jetnity/jetnity/pull/1320#issuecomment-7207422459), 27.11.2026), ADR-0250 Fortschreibung. Ausgangs-Head `f28ef2f70`, Produktcode `11b0d4c28`; danach nur Dokumentation und Prüfskripte. Alle Messwerte dieses Abschnitts stammen von einem Production-Build genau dieses Produktcodes; Zahlen früherer Runden (unten) gelten nicht für diesen Head. Draft bleibt: kein Ready, kein Merge, kein Deploy, keine Datenbank-Änderung, keine Kosten, keine Überwachung, kein neuer Agent oder PR. Hinweis PO: Die KI-Illustrationen werden nach PR A durch Unsplash-Fotos ersetzt (eigener PR); deshalb nur diese drei Korrekturen.**
- **1. Zermatt-Kennung.** GeoNames: `2657915` = Zofingen, `2657928` = Zermatt. `INSPIRATION_ZIELE` trennt `placeId` (redaktionelle CMS-Identität, persistiert, unverändert `geonames:2657915`) von `zielId` (kanonische Kennung für Anzeige und Übergabe, Zermatt `geonames:2657928`). `zielHref` ergibt `/planen?zielId=geonames%3A2657928&idee=…` für Startseite, Entdecken, veröffentlichte CMS-Revisionen, statischen Katalog, Rückfall und Ergänzung; Deduplizierung über `placeId`; Zofingen bleibt Zofingen; keine Alias-Tabelle; Seeds, Migrationen, CMS-Vertrag und Daten unverändert, keine Schreibzugriffe. Die lokale GeoNames-Fixture führt beide Orte getrennt (`lib/places/fixtures/README.md`). Dev-Nachweis `scripts/premium-redesign-a/zermatt-uebergabe.mjs` (eigener Build mit Loopback-Fixture): **13/13** (Startseite und Entdecken übergeben `2657928`, kein Link mit `2657915`, die Planung bestätigt `2657928` und zeigt Zermatt im Zielfeld, die alte Kennung `2657915` zeigt Zofingen, bei Ausfall der Ortsquelle wird kein Ort geraten). Veröffentlichte, fehlende, leere und nicht erreichbare CMS-Stände prüft `cms-public.test.ts` (das CMS-Gate ist lokal aus). **OFFEN (PO/TL, nur lesend):** ob die Production-Tabelle `places` `geonames:2657928` führt; bei Bedarf eigenes PO-Paket, hier STOP statt Schreibzugriff.
- **2. Vorschaubild.** `public/images/hero-bali-og.jpg`: JPEG 1200 × 630, 258726 Bytes (unter 300 KB), SHA-256 `589ad9de…5ac7`, abgeleitet aus dem unveränderten Original `hero-bali.png` (2382129 Bytes, 1536 × 1024, `0d8aa860…ee45`) mit `scripts/premium-redesign-a/og-bild.mjs`; eingebrannter Hinweis «KI-Illustration»; eigener Datensatz `KI_VORSCHAUBILD` (Ableitung, Quell-Prüfsumme, Abmessungen, Bytes) in Katalog, `Bildnachweise.txt` und `/datenquellen#ki-illustrationen`; kein neues Original, nicht unabhängig C2PA-verifiziert, keine neue Generierung, kein Provider. `lib/seo/startseitenbild.ts` trennt `STARTSEITENBILD` (sichtbares Hero, unverändert) und `TEILENBILD`; Open Graph, Twitter und JSON-LD nennen dieselbe absolute kanonische Adresse mit `image/jpeg`, 1200 × 630, wahrem Alt-Text und `encodingFormat`.
- **3. PNG mit richtiger Endung.** `bali`, `lisbon`, `zermatt`, `amsterdam`: byteidentisch zu `.png` umbenannt (kein Neukodieren, SHA-256 und Herkunft unverändert, Git-Verlauf). Der alte Pfad bleibt CMS-Identität; `LEGACY_BILDPFADE` (genau diese vier, aus `fruehererPfad`) bildet ihn nur im Freigabe-Gate und im Admin-Link ab, unbekannte Pfade bleiben neutral. Der Admin-Link «Katalogbild öffnen» zeigt auf `.png`, für Zermatt auf den Bildnachweis (Anmeldung und Logik unverändert). Alte Adressen `/images/*.jpg` liefern 404 (keine Weiterleitung nötig: keine aktive Seite, kein Open-Graph-Bild und keine Sitemap verweist darauf; begründet in ADR-0250). Zermatt bleibt neutral und wird nicht automatisch freigegeben. CMS-Zeilen, Seeds und Fixtures behalten ihre alten Pfade (Identität).
- **Tests (stärker, nichts gelockert):** `bildfreigabe.test.ts` (Endung und Dateikopf über ganz `public/`, SHA-256, Pixelmasse, Gewicht, Metadaten, kein Vorschaubild im sichtbaren Bild), `bildnachweise.test.ts`, `cms-public.test.ts`, `katalog.test.ts`, `homepage-route-entry-1.test.ts`, `final-homepage.test.ts`, `lib/admin/content/inventory.test.ts`, `lib/admin/analytics/browser.test.ts` (Admin-Link). Geschützte W3-Tests unverändert.

| Prüfung (Production-Build `11b0d4c28`, Chromium und WebKit) | Ergebnis |
|---|---|
| Bildlizenz-Abnahme, 24 Läufe (Startseite, Entdecken, Datenquellen; 390/1440 px; Hell/Dunkel gesetzt, die öffentlichen Seiten bleiben dabei hell) | **24/24**: nur die vier `.png` angefragt und gezeigt, Vorschaubild nur in Metadaten, Open Graph, Twitter und JSON-LD als JPEG 1200 × 630 (258726 Bytes, `image/jpeg`, Dateikopf JPEG), ausgelieferte Dateien mit Inhaltstyp, Dateikopf und SHA-256 wie im Nachweis, alte `.jpg`-Adressen 404, sechs Herkunftsnachweise. **Negativkontrolle:** gegen einen Build von `main` scheitern alle 24 Läufe |
| A-Matrix, 100 % / 150 % / 200 % Schrift (je 224 Erfassungen, 14 Ansichten, 320/390/430/1440 px, Hell/Dunkel) | **672/672**, Überlauf 0 px, nichts ungemessen, kleinster Textkontrast 4,56:1 (Grenze 4,5:1); Bildtexte pixelgemessen 2190 / 2190 / 2100. Ein erster 150-%-Lauf blieb in einem Browser-Worker hängen (4 Erfassungen offen, Prozess beendet); er wurde vollständig neu gefahren und ist die gezählte Messung |
| W3-Kostenkarte | **288/288** (Gast und Konto, Kostenansicht und Thailand-Reise, 320/390/430 px, 100/150/200 % Schrift, Hell/Dunkel, zu und offen, Chromium und WebKit): Überlauf, Körper, ausserhalb und abgeschnitten je 0 px, Beträge unverändert; `kostenZeile`, `ansteuern`, `toggleTheme` unverändert |
| Kopfkontrast Reisekopf | **264 Messungen, 0 nicht bestanden**, schlechtester Kontrast 7,46:1 (Grenze 4,5:1) |
| Interaktion | **130/130** |
| Dunkelstart mit Pixelmessung vor der Hydration | **80/80**; Selbsttest 12/12; Negativkontrollen erkannt 8/8, Pixel-Negativkontrollen erkannt 4/4; 80 Pixelläufe vor der Hydration (mit geladenem Bild und ohne Bilder), 9280 Pixelmessungen, 1360 Bildtexte gemessen, 0 nicht gemessen, 0 verfehlt, schlechtester Bildtext 5,98:1 (Hero-Überschrift, Chromium, Startseite, 1440 px), kleinster Kontrast aller gemessenen Texte 4,76:1 (Grenze 4,5:1) |
| Pflichtprüfungen (lokal) | TypeScript (`npm run typecheck`) 0 Fehler; ESLint 0 Fehler, 210 Warnungen (unverändert); `check:operating-mode`, `check:api-schutz`, `check:exports`, `check:deps`, `check:dead` und `check:schema-bezug` grün (schema-bezug nennt wie bisher lokale, noch nicht angewendete RPCs informativ); `npm run test:core` 10741 bestanden, 22 fehlgeschlagen, 10 übersprungen: **dieselben 22 Tests wie in der vorigen Runde, alle auf einer lokalen nativen PostgreSQL-16-Engine (Umgebung dieser VM, in CI grün); kein Test mit Bezug zu Bild, Zermatt, Vorschaubild oder Admin-Link scheitert**. Der Abnahme-Build ist inhaltsgleich mit dem Stand `11b0d4c28`: ein frischer Build desselben Baums liefert nach Normalisierung der Build-ID byteidentische Seiten, Chunks und Server-Ausgaben. Keine Datenbank-Änderung, daher kein `db:*` |

Real iPhone, VoiceOver und TalkBack bleiben **OFFEN**: Der Work-Test 27.11.2026 am finalen Preview ist ein eigenes Gate. Kein Ready und kein Merge ohne Work-PASS und PO-Go. PR B bis D und Premium Destination Images bleiben bis zum A-Merge blockiert.

**Vorige Runde (Stand vor den Korrekturen vom 27.11.2026: Dateinamen und Zermatt-Kennung wie damals, die Messwerte gelten nur für Produktcode `18fcfe358`):** Bildkorrektur nach TL-Nachreview (PR-Kommentar [#1320 (comment)](https://github.com/Jetnity/jetnity/pull/1320#issuecomment-7204725750), PO-Erklärung 26.11.2026), ADR-0250. Ausgangs-Head `12debf09b`, Produktcode `18fcfe358`, Skripte bis `49a6b91a1`; danach nur Dokumentation. Alle Messwerte dieser Runde stammen von einem Production-Build genau dieses Produktcodes.**
- **Herkunft dokumentiert, nichts erfunden.** `hero-bali.png`, `bali.jpg`, `lisbon.jpg`, `zermatt.jpg`, `amsterdam.jpg` sind KI-Illustrationen, keine Fotos: «KI-generiert (ChatGPT/OpenAI), Eigentum Jetnity/Sasa Feirov (PO-Erklärung 26.11.2026)». An vier Stellen: `public/images/organisieren/Bildnachweise.txt`, Katalog `lib/trips/organisieren/bildnachweise.ts` (`KI_ILLUSTRATIONEN`), `/datenquellen#ki-illustrationen`, Nachweis am Bild. Ersteintrag im Repository (hero-bali.png 19.07.2025, `6f59d83eec14…`; vier `.jpg` 02.09.2025, `265887dd8a5d…`) ausdrücklich kein verifiziertes Erstellungsdatum; SHA-256 je Datei; OpenAI-Bedingungen (Archivfassung 11.12.2024, aktuelle Fassung 16.01.2026, «Ownership of content»). Keine erfundenen Prompts, Generierungs-Kennungen, Original-Adressen, CC-Lizenzen oder Rechtegarantien. Das eingebettete C2PA-Manifest ist nur ein schwacher Hinweis (Prüfung insgesamt «ungültig»: Zertifikat nicht vertrauenswürdig und abgelaufen, Aktionsangabe von der Bibliothek als fehlerhaft gewertet); Binär- und EXIF-Angaben gelten als nicht unabhängig verifiziert.
- **Explizite Allowlist, Medium getrennt.** `FREIGEGEBENE_ILLUSTRATIONEN` = `hero-bali.png`, `bali.jpg`, `lisbon.jpg`, `amsterdam.jpg`; `ki-illustration` ist vom `foto` getrennt; unbekannte oder fremde Dateien bleiben neutral.
- **Kennzeichnung.** Sichtbarer, dezenter Hinweis «KI-Illustration» an Hero und Karten (`components/ui/IllustrationsHinweis.tsx`), Alt-Text «KI-Illustration: …, Motiv <Ort>», OpenGraph-/Twitter-Alt und JSON-LD-`ImageObject` (caption, creditText, echte Abmessungen) ohne Ortsfoto-Anspruch. `STARTSEITENBILD` bleibt die einzige Stelle (wieder `hero-bali.png`, 1536 × 1024; der Test liest die echten Kopfdaten der Datei).
- **Zermatt neutral.** `zermatt.jpg` ist belegt, aber nicht freigegeben: die Orts-ID der Reiseidee (`geonames:2657915`, nach GeoNames Zofingen) widerspricht der des Reisekopf-Katalogs (`2657928`, Zermatt). Nicht gleichgesetzt, keine Änderung an CMS-Identität, Daten oder Seeds. **Offener Datenfehler für PO/TL.**
- **Tests umgestellt, nichts gelockert:** `bildfreigabe.test.ts`, `bildnachweise.test.ts`, `final-homepage.test.ts`, `cms-public.test.ts`, `scripts/premium-redesign-a/bildlizenz.mjs` (Netz, DOM, Open Graph, Twitter, JSON-LD, statisch/CMS/Rückfall, Negativfälle unbekannte Quelle und alte Kennungen). Beim Testen gefunden und behoben: der Hero-Nachweis der Startseite wurde still verworfen (falsche Katalogfunktion); ein Test pinnt die richtige.
- **Bildkontrast an den Pixeln, auch vor der Hydration.** `dunkelstart.mjs` zählte Bildtexte vor der Hydration nur und verlangte je Bereich `maxTexte > 0`. Jetzt misst es jede Seite mit Bildflächen vor der Hydration an den Pixeln (Seitenskripte nicht ausgeliefert; mit geladenem Bild und ohne Bilder), listet jeden gemessenen Einzeltext, verlangt Bildtexte je Seite (zum Beispiel «KI-Illustration»), wertet jeden gezählten, aber nicht gemessenen Bildtext als FAIL und hat eine Pixel-Negativkontrolle (Text mit zu geringem Kontrast über dem echten Bild). Beim Aufbau gefunden: ein bloss angehaltenes Skript hielt das Ladeereignis zurück (Bildaufnahme wartete ewig auf Schriften) → die Skripte werden nicht ausgeliefert; die erste Negativkontrolle auf Entdecken blieb wirkungslos, weil das Bild unter dem Sichtfeld lag (jetzt ins Sichtfeld geholt, sonst Abbruch).

| Prüfung (Production-Build, Chromium und WebKit) | Ergebnis |
|---|---|
| Bildlizenz-Abnahme, 24 Läufe (Startseite, Entdecken, Datenquellen; 390/1440 px; Hell/Dunkel) | **24/24**: nur die Allowlist angefragt und gezeigt, Hinweis sichtbar, Alt-Texte, Open Graph, Twitter, JSON-LD, Zermatt neutral |
| A-Matrix, 100 % / 150 % / 200 % Schrift (je 224 Erfassungen, 14 Ansichten, 320/390/430/1440 px, Hell/Dunkel) | **672/672**, Überlauf 0, nichts ungemessen, kleinster Textkontrast 4,56:1; Bildtexte pixelgemessen 2190 / 2190 / 2100 |
| W3-Kostenkarte, 288 Messungen | **288/288**, Beträge unverändert |
| Kopfkontrast Reisekopf (22 Bilder, 264 Messungen) | schlechtester 7,46:1, 0 nicht bestanden |
| Interaktion | **130/130** |
| Dunkelstart mit Pixelmessung vor der Hydration (Chromium und WebKit, 390/1440 px, vier Seiten) | **80/80**, Selbstprüfung 12/12, Negativkontrollen 8/8, Pixel-Negativkontrollen 4/4. 80 Pixelläufe vor der Hydration (mit geladenem Bild und ohne Bilder), 1360 Bildtexte gemessen, 0 nicht gemessen, 0 verfehlt; schlechtester Bildtext 5,98:1 (Hero-Überschrift, Bild geladen, 1440 px); «KI-Illustration» 280 Einzelmessungen, kleinster Wert 11,39:1 |
| Pflichtprüfungen (lokal) | `typecheck`, `lint` (0 Fehler; 210 Warnungen wie zuvor, keine in geänderten Dateien), `check:dead`, `check:exports`, `check:deps`, `check:api-schutz`, `check:schema-bezug`, `check:operating-mode` grün. `test:core`: 10762 Tests, 10730 grün, 10 übersprungen, 22 rot. Die 22 sind ausschliesslich native PostgreSQL-Nachweise (Wegwerf-Datenbank), die in dieser Umgebung nicht laufen und in der CI grün sind; keine Zeile betrifft Bilder, Kopfzeile oder Reisekopf. Production-Build grün |

Real iPhone, VoiceOver und TalkBack bleiben **OFFEN** (Work-Test 27.11.2026).

**Ursachen (Befund → Lösung):**
- Zwei Kopfzeilen-Systeme (`PublicNavbar`, `WorkspaceShell`) mit etwa 100 Zeilen Media-Query-Überschreibungen, per CSS versteckten Beschriftungen, Rahmen und Text am Menü, «Reise ändern» und «Begleiter» über ein Portal in der globalen Kopfzeile, doppeltem Titel und Hell/Dunkel in der Kopfzeile → eine Kopfzeile mit denselben `kopf-*`-Klassen, Menü ohne Rahmen und Text (44 px, «Menü»), Originallogo 48 px, «Begleiter» als beschriftete Pille nur wo verfügbar, stilles Profil, Darstellung im Menü.
- Reisekopf mit Bild nur in Plan/Organisieren, immer von `stages[0]`, Budget dreifach, `text-white/xx` von der hellen Umfärbung überstimmbar, Speicherzeile nur in der Übersicht → ein `Reisekopf` für alle fünf Ansichten, eigene Textfarben `--reisekopf-*`, «Reise ändern» als Stiftaktion neben dem Titel, kein Budget im Kopf.
- Katalogfotos ohne sichtbaren Nachweis, `Bildnachweise.txt` mit kaputter URL → `BildnachweisKnopf` am Foto, zentrale Liste «Bildnachweise» in den Datenquellen, neutrales Reisebild statt geratener Ortsbilder.
- 117 px feste Fläche unten (73 px Leiste plus 44 px Kostenzeile), unterer Abstand mit drei Eigentümern, «Nach oben» dauernd sichtbar → eine feste Leiste, ein Eigentümer (`--workspace-bottom-nav-hoehe`), «Nach oben» erst nach einer Bildschirmhöhe.
- Dunkelstart: die Shell trägt vor der Hydration `light`, `html` schon `dark`, helle Regeln hoher Spezifität zeigten Flächen und Rahmen hell (auf `/planen` Kontrast 1,06:1) → die W3-Regel gilt jetzt auch für Flächen, Rahmen und Felder (nur CSS).
- Layout-Sprung: die Phasenzeile war vor dem Mounten des Gerätekalenders leer und wuchs um eine Zeile → ihre Höhe ist reserviert (`min-height`).
- Gefunden und behoben bei der Abnahme: die öffentliche Leiste zeigte ab 768 px einen wirkungslosen Menü-Knopf (`md:hidden` verlor gegen `.kopf-menue`); bei Schrift ab 150 % wurde das Profil in die zweite Zeile geschoben und sein Panel lag ausserhalb des Bildes (Ziele jetzt fest 44 px, öffentliche Leiste ohne Umbruch unter `md`); die Knöpfe in den Reiseoptionen (`Entwurf verwerfen`, `Reise löschen`) liefen bei 200 % über den Rand und trugen `text-white/70` (jetzt umbrechend, Kopf-Textfarbe).

**Reisephase (A3):** nur Anzeige aus `lib/trips/reisephase.ts` (`reisephaseAbleiten(reise, heute)`), Tageszahl vom Gerätekalender (`useGeraetekalendertag`, nie UTC), keine gespeicherte Phase, keine Buchung, kein Official-Truth-Zugriff, kein KI-Aufruf. Vorher «Noch N Tage bis zur Abreise», während «Tag N von M» und «Heute laut Plan: Ort» nur bei eindeutiger Etappe, nachher «Deine Reise im Rückblick», unklar «Reisezeitraum noch offen» und «Heutige Etappe noch offen». 36 Tests in `lib/trips/reisephase.test.ts` und 6 in `lib/trips/organisieren/reisebilder.test.ts`: Vortag, erster, laufender, letzter und Folgetag, fehlender und widersprüchlicher Zeitraum (Tages- und Etappendaten widersprechen sich: nie eine eindeutige aktuelle Stadt), mehrere Etappen am selben Tag, Land ohne Stadt (`nenntNurLand`: kein Stadtfoto), laufende Reise mit belegtem Etappenbild der heutigen Etappe statt `stages[0]`, unklare Zuordnung bleibt neutral, Monats- und Jahreswechsel, Zeitzonenwechsel.

**Korrekturrunde (TL-Review #1320), Befund → Lösung:**
1. **Kostenkarte bei 320 px und 200 % Schrift.** Vier FAIL der W3-Kostenkarte (Ausgangs-Head: 64 von 288 Messungen mit Überlauf, 32 bei 320 px/200 %, 16 bei 320 px/150 %, 16 bei 390 px/200 %) → nur Layout: die Karte ist ein CSS-`container` (`components/trips/kostenkarte.css`, Breite in `em`), unter 14 em stapelt jede Zeile, ein Betrag darf als letzte Stufe zwischen Währung und Zahl umbrechen (eng begrenzt, `DESIGN_SYSTEM.md` 6.5). Kein `overflow: hidden`, keine kleinere Schrift, keine Auslassungspunkte, keine Toleranz. `Preis`, `betragLesbar`, Betragstexte, Status und alle W3-Tests sind byteidentisch; `TripWorkspaceKosten.tsx` trägt nur Klassen-Anker `kosten-*` und einen Kommentar.
2. **Bestand.** `kostenZeile`, `TripWorkspaceKosten.ansteuern` und `toggleTheme` bleiben erhalten (keine Löschung). Nicht mehr aktive Audit-Skripte tragen den Hinweis «historisch» (`scripts/unified-workspace-1/*.mjs`, `scripts/mobile-accessibility-1-audit.mjs`, `scripts/trip-workspace-premium-experience-3-audit.mjs`, `scripts/ux-u1a3-header-density-1/audit.mjs`); aktuell ist `scripts/premium-redesign-a/` (README).
3. **Lizenz-Gate (abgelöst durch die Bildkorrektur oben, ADR-0250).** `hero-bali.png`, `bali.jpg`, `lisbon.jpg`, `zermatt.jpg` und `amsterdam.jpg` haben keinen belegten Lizenznachweis → `lib/inspiration/bildfreigabe.ts` (`inspirationsbild`) ersetzt sie in allen aktiven Pfaden (Startseite, Entdecken, CMS-Rückfall, OpenGraph, Twitter, JSON-LD) durch bereits geklärte, eindeutig passende Jetnity-Bilder oder das neutrale Kartenmotiv; `lib/seo/startseitenbild.ts` führt das Startseitenbild auf `organisieren/nusa-penida.webp` mit Nachweis (800 × 450). Keine neue Quelle, Bildnachweise vollständig. Referenzliste: `docs/PREMIUM_REDESIGN_A_BILDLIZENZ_REFERENZEN_2026-11-26.md`. *(Stand 27.11.2026: `bali`, `lisbon`, `zermatt`, `amsterdam` heissen jetzt `.png`, byteidentisch; siehe den Abschnitt «Letzte PO-Korrekturen» oben.)*
4. **Ein Kopfbaustein.** `components/layout/KopfLeiste.tsx` (Varianten `oeffentlich` und `arbeitsbereich`, Slots `mitte`, `aktionen`, `darunter`) rendert Menü, Logo, Aktionen und Profil für `PublicNavbar` und `WorkspaceShell`. Die Darstellungswahl (Hell/Dunkel) steht im Menü beider Leisten. Auth- und Abmeldelogik unverändert. Die weisse Marken-Kopfzeile bleibt in beiden Themes weiss.
5. **Reisephase und Ortsbild.** Der Reisekopf zeigt bei laufender Reise das belegte Bild der heutigen Etappe, bei unklarer Zuordnung das neutrale Reisebild, nie ein Stadtfoto für ein Land ohne konkreten Ort; widersprüchliche Daten behaupten nie eine eindeutige aktuelle Stadt (Regressionstests oben).
6. **Abnahmeskripte.** `dunkelstart.mjs` übergibt `themenfaehig`; Negativkontrollen vor jedem Lauf beweisen, dass helle Flächen im dunklen Arbeitsbereich und ein stilles Dunkel auf öffentlichen Seiten als FAIL erkannt werden (6/6). `kontrast.mjs` misst 4,5 : 1 ungerundet für jeden sichtbaren Text, auch grosse Schrift; Texte auf Bildern an den Buchstabenpixeln (drei Aufnahmen: ohne Text, schwarz, weiss); ungemessen oder verdeckt ist FAIL, nie PASS. `abnahme.mjs` wartet vor Messung und Aufnahme auf endliche Animationen.
7. **Bei der Abnahme gefunden und behoben (grosse Schrift und Kontrast):** Hero- und Karten-Verlauf der Startseite in `rem` (bei 150 %/200 % zu kurz, Kontrast bis 1,2:1), Ortsmarke im Hero umbricht, Pins der Etappenkarte `line-height: 1`, Massstabsleiste der Etappenkarte nach der Schrift begrenzt (`lib/trips/massstab-breite.ts`, vorher 2,82:1), ⓘ am Reisekopf in einem eigenen Streifen unter dem Text (ein Seitenrand dafür hatte die Spalte verbreitert), Reflow-Rückhalt für Einreise (49–170 px), Vorbereitung (69 px), Konto-Einstieg (24 px) und «Dein nächster Schritt» ausschliesslich per CSS mit `data-workspace-modus` als Umfang.

**Abnahme der Korrekturrunde (Production-Build `next start` des Produktcodes `6ab64af9c`, synthetische Reisen, Uhr fest auf 2026-12-03T10:00Z Europe/Zurich, Chromium und WebKit, 14 Ansichten, 320/390/430/1440 px, Hell und Dunkel). Vorher: Matrix und Lizenz-Gate gegen `main` `ad157cf5a` mit denselben neuen Skripten; Kostenkarte und Interaktion gegen den Ausgangs-Head `d122179f5`; Dunkelstart gegen `main`:**

| Prüfung | Vorher | Nachher |
|---|---|---|
| Matrix 100 % Schrift (224 Erfassungen) | 208 bestanden, 16 ohne Messung (Ansicht «Begleiter» fehlt), Überlauf 0 | 224/224, Überlauf 0 |
| Matrix 150 % Schrift | 140/160 bestanden (20 Kontrast-FAIL: Startseite-Kartentexte auf Fotos bis 2,18:1, Etappenkarten-Massstab 2,82:1); Einreise läuft bei 320 px um 49 px über | 224/224, Überlauf 0 |
| Matrix 200 % Schrift | 140/160 bestanden (Kontrast bis 1,2:1); Überlauf Einreise 170, Laden 104, Vorbereitung 69, Konto und Konto-Reise je 24, Übersicht 3 px (320 px); Einreise 100 px (390 px) | 224/224, Überlauf 0 |
| W3-Kostenkarte, 288 Messungen (320/390/430 px, 100/150/200 %, Hell/Dunkel, zu/offen, Gast/Konto, Chromium/WebKit) | 224/288 (64 FAIL, Beträge sonst unverändert) | **288/288**, Überlauf 0, Beträge unverändert |
| Lizenz-Gate, 16 Läufe (Startseite, Entdecken, 390/1440, Hell/Dunkel, Chromium/WebKit; Netzwerk, DOM, Meta, JSON-LD) | 0/16 (die fünf Dateien wurden angefragt und angezeigt) | **16/16**, gesperrte Treffer 0 in Netz, DOM, Meta und JSON-LD |
| Dunkelstart, 60 Läufe (5 Speicherzustände, 3 Seiten, 390/1440, Chromium/WebKit) | 0/2 (Planen 1,06:1) | **60/60**, Negativkontrollen 6/6 als FAIL erkannt |
| Kopfkontrast Reisekopf (22 Bilder, 264 Messungen) | – | schlechtester 7,46:1 (Grenze 4,5), 0 nicht bestanden |
| Interaktion (Menü, Schublade, Darstellung, Reise ändern, Begleiter, Profil, Tastatur, 320/430, 200 %, reduzierte Bewegung) | 126/130 (vier FAIL = 3 px `Preis`) | **130/130** |

Rohmesswerte und Aufnahmen liegen an den Artefakten des PR (`messwerte.json`, `kostenkarte-*.json`, `bildlizenz.json`, `dunkelstart.json`).

**Gemessen in der ersten Runde (Ausgangs-Head `4cbdafab8`), lokal, Production-Build `next start`, synthetische Reise, 390×844, Mittel über Chromium und WebKit, Hell und Dunkel (Vorher = Basis `ad157cf5a`):**

| Grösse | Vorher | Nachher |
|---|---|---|
| Kopfzeile Telefon | 72–73 px | 61 px |
| Kopfzeile Desktop 1440 | 72 px Arbeitsbereich, 73 px Startseite | 73 px beide |
| Feste Fläche unten | 117 px | 73 px |
| Nutzbare Inhaltshöhe | 655 px (78 %) | 710 px (84 %) |
| Inhaltsende bis Fusszeile | 162–203 px | 32–73 px |
| Horizontaler Überlauf | 0 | 0 |
| Kleinster Textkontrast (Hell) | 4,56:1 | 4,56:1 |
| Kleinster Textkontrast Reisekopf, 22 Bilder, 264 Messungen | – | 7,46:1 |
| Dunkelstart bei verzögerter Hydration (Vorher: 2 gemessene Zustände, dunkel 390 auf Reise und Planen) | 0/2 bestanden: helle Pillen, Kontrast 1,06:1 auf `/planen` | 60/60 (Chromium und WebKit, Speicher dunkel/hell/fehlend/blockiert/alt grün, 3 Seiten, 390/1440), 0 helle Flächen, 0 Hydration-Fehler |

**Angepasste, nicht geschützte Anzeige-Tests (alt → neu, Zusicherung bleibt):**
- `official-jetnity-logo-1.test.ts`: Logo `h-[48px] w-auto md:h-[32px] lg:h-[48px]` → `h-[48px] w-auto max-w-full object-contain`, kein `md:h-[32px]` (das Logo soll auf jeder Breite gleich gross sein).
- `nach-oben.test.ts` / `nach-oben.ts`: `{telefon, eigenerPlatz}` → `{engerRand}`, dazu `nachObenSchwelle` (mindestens eine Bildschirmhöhe); die Sichtbarkeitsregeln bleiben, auf engem Rand nur beim Hochscrollen.
- `workspace-two-themes-w2.test.ts`: Knopf «Dunkle Darstellung aktivieren» → «Darstellung» im Menü (`darstellungWaehlen`); neuer Pin auf `DarstellungWahl` (nur Hell und Dunkel, `aria-pressed`, kein `green`).
- `ux-u1c-route-design-alignment-1/workspace-browser.test.ts`: «Navigation öffnen» → «Menü», Darstellungswechsel über das Menü (`darstellungWaehlen`) statt «Dunkle Darstellung aktivieren».
- `ux-u1c-route-design-alignment-1/browser.test.ts`: «Nach oben» wird nach einer Bildschirmhöhe und Hochscrollen erwartet (vorher schon nach 400 px); die Geometrie gegen die Leiste ist dieselbe Prüfung.
- `white-mint-home-workspace-1/browser.test.ts`: «Menü öffnen» → «Menü», Darstellung über das Menü; der CC-BY-Link steht mit «Bildnachweise» mehrfach, `.first()` statt strikter Einzeltreffer.
- Korrekturrunde: `lib/inspiration/cms-public.test.ts` (der Rückfalltext enthält `reiseatlas.webp` und `bali.jpg` nicht; Lizenz-Gate), `lib/seo/final-homepage.test.ts` (`hero-bali.png` und PNG 1536 × 1024 → `STARTSEITENBILD.pfad` mit Bildnachweis, WebP 800 × 450; das JSON-LD-Bild folgt demselben Pfad), `lib/trips/create-entry.test.ts` (`<GastCreateLink` zweimal in `PublicNavbar` → einmal dort und einmal in `KopfLeiste`; die `header`-Prüfung liest `KopfLeiste.tsx`), `lib/layout/mobile-accessibility-1.test.ts`, `lib/layout/official-jetnity-logo-1.test.ts` und `lib/layout/footer-official-logo-white-1.test.ts` (Menüknopf, Symbole und Marke stehen im Baustein `KopfLeiste`; die Zusicherungen selbst bleiben). Neue Tests: `lib/inspiration/bildfreigabe.test.ts` (13), `lib/layout/kopfleiste.test.ts` (11), `lib/trips/massstab-breite.test.ts` (4). Geschützte W3-Tests: keine Änderung. *(Stand 27.11.2026: `bali`, `lisbon`, `zermatt`, `amsterdam` heissen jetzt `.png`, byteidentisch; siehe den Abschnitt «Letzte PO-Korrekturen» oben.)*

**Grenzen, offen, dem Technical Lead gemeldet:**
- Behoben (Korrekturrunde): der 3 px Überlauf der W3-Betragsanzeige bei 200 % Schrift und 320 px; die Kostenkarte besteht 288/288. Beträge, `Preis` und W3-Tests sind unverändert. Der Preis darf in der engen Karte als letzte Stufe zwischen Währung und Zahl umbrechen (`DESIGN_SYSTEM.md` 6.5); das ist eine Layoutentscheidung für das Technical-Lead-Review.
- `kostenZeile` (`lib/trips/kostenbild.ts`), `TripWorkspaceKosten.ansteuern` und `toggleTheme` bleiben erhalten (durch Tests gepinnt bzw. Bestand), werden in der App aber nicht mehr benutzt.
- **Bilder (Stand 27.11.2026, ADR-0250 Fortschreibung):** vier Dateien (`hero-bali.png`, `bali.png`, `lisbon.png`, `amsterdam.png`) sind als KI-Illustration mit dokumentierter Herkunft freigegeben und gekennzeichnet; Zermatt bleibt neutral; das Open-Graph-Bild ist das abgeleitete `hero-bali-og.jpg` (1200 × 630, unter 300 KB, kein neues Original, nicht unabhängig C2PA-verifiziert); die Zermatt-Planungskennung ist korrigiert (`zielId` `geonames:2657928`). Offen für PO/Technical Lead: ob die Production-Tabelle `places` `geonames:2657928` führt (nur lesend prüfen; bei Bedarf eigenes PO-Paket); die CMS-Identität (`placeId` `geonames:2657915`, alte `.jpg`-Pfade in CMS-Zeilen, Seeds und Fixtures) bleibt bewusst unverändert; die Rohpfade stehen weiter im CMS-Seitenpayload; die öffentlichen Asset-Adressen der vier Dateien haben sich geändert (alte `.jpg`-Adressen liefern 404, keine Weiterleitung); `jetnity-reiseplaner-share.png` (485 KB) bleibt ungenutzt; keine rechtliche Prüfung der Rechte Dritter (KI-Ausgaben können Dritten ähnlich sein); das C2PA-Manifest der Originale ist nur ein schwacher Hinweis; Ersatz der KI-Illustrationen durch Unsplash-Fotos in einem eigenen PR nach PR A (PO).
- Reflow-Rückhalt für Einreise, Vorbereitung und Konto-Einstieg ist reines CSS im Umfang `data-workspace-modus`; PR B (Tab-Inhalte) kann ihn mit den Komponenten ablösen.
- Die Phasenzeile «Heute laut Plan» wird nach dem Mounten des Gerätekalenders gesetzt; Höhe reserviert, Textwechsel einmalig sichtbar.
- Eingabefelder auf Desktop 1440 in Vorbereitung und Einreise sind 14 px (unverändert gegenüber der Basis; unter 640 px und auf Touchgeräten gelten 16 px).
- **OFFEN:** echtes iPhone, VoiceOver und TalkBack (Work-Test 27.11.2026). WebKit ersetzt kein echtes iPhone; die Abnahme der Kopfzeile, des Reisekopfs und der Kostenkarte auf realer Hardware zählt nicht als PASS. `npm run test:core` lokal auf `6ab64af9c`: 10 748 Tests, 10 716 bestanden, 22 fehlgeschlagen, 10 übersprungen; alle 22 sind native PostgreSQL-Beweise (`initdb ENOENT`, `lokale PostgreSQL-Binaries fehlen`, `local_proof_connection_override_forbidden`) ohne Bezug zu PR A und laufen in der Pflicht-CI (native PG-Jobs). Auf der Basis schlagen `N1 refuses in_place …` und `weather quotas …` ebenfalls lokal fehl (vorbestehend). `ux-u1c-route-design-alignment-1/workspace-browser.test.ts` («Alle Etappen» von der aufklappenden Seitenleiste verdeckt) scheitert bei drei parallelen Läufen auf der Basis `ad157cf5a` und auf diesem Stand gleich (je 2 von 3 Läufen rot, einzeln 8/8 grün); vorbestehende Lastempfindlichkeit, nicht durch PR A.
- Manuelle Audit-Skripte ausserhalb der CI (`scripts/unified-workspace-1/*.mjs`, `scripts/mobile-accessibility-1-audit.mjs`, `scripts/trip-workspace-premium-experience-3-audit.mjs`, `scripts/ux-u1a3-header-density-1/audit.mjs`) nennen noch alte Bedienelemente («Navigation öffnen», «Menü öffnen», `[data-workspace-aktionen]`); sie sind nicht Teil der Pflicht-CI, nicht angepasst und seit der Korrekturrunde als «HISTORISCH» gekennzeichnet (nicht gelöscht, weil sie den früheren Nachweis belegen).
- Lokale http-Läufe in Chromium melden `net::ERR_SSL_PROTOCOL_ERROR` und `ERR_ABORTED` für Vorabrufe (`upgrade-insecure-requests`); als Umgebungsrauschen klassifiziert und im Bericht gezählt, nicht gefiltert. WebKit läuft über einen lokalen TLS-Vorsatz (`scripts/premium-redesign-a/tls-proxy.mjs`), die CSP bleibt unverändert.

Nächster Schritt: Pflicht-CI auf dem exakten Head, unabhängiger Technical-Lead-Review, danach PR B (Tab-Inhalte, Etappen- und Organisieren-Bilder) nur nach neuem PO-Go. Kein Ready durch Cursor.

## 26.11.2026 — W3 drei Korrekturen, Draft #1307

Branch `feat/workspace-w3-angebot-buchung-20261124`, Ausgang `d7ab56fe9285a136c5abd71157fa35cbb3ae062d` (CI [45725565721](https://github.com/Jetnity/jetnity/actions/runs/45725565721) grün, main `69ab3fa20` enthalten). PO-Go 26.11.2026 für drei Korrekturen vor Merge. Draft bleibt. Kein Ready, kein Merge, kein Production-Deploy, keine DB-Migration, kein Login/2FA, keine neuen Kosten.

**PO-Gate, ausdrücklich:** D6 keine eigene Aktion «als ausgewählt markieren»; ein gespeicherter Punkt ist die Auswahl. D7 Aktivitäten ohne Buchungsmarkierung. D8 «Preisstand unbekannt» ohne Beleg, kein erfundenes Datum. D1–D5 und D9 bleiben OFFEN und werden nach Release mit Work/PO am iPhone geprüft, nicht als PASS gezählt. D10 bleibt lokal offen; die native CI ist separat. Der PO akzeptiert diese Grenzen für einen Code-Merge nach TL-PASS und voller neuer CI, nicht als Production-Speicherabnahme.

- **A Beträge:** `betragLesbar` zeigt gespeicherte Hundertstel, de-CH, Trenner U+2019, Dezimalpunkt, zwei Nachkommastellen. Keine Rundung auf Franken. Beispiel gerendert: CHF 420.50 + 610.00 + 79.90 = CHF 1’110.40, nach Flugmarkierung gebucht 420.50 und ausgewählt 689.90, Budget 1’500.00, Rest 389.60. Ungenaue oder unsichere Werte heissen «Betrag nicht lesbar». Gespeicherte Beträge, Preisprüfung und Anbieterpayloads bleiben.
- **B Hell-Aufblitzen:** Ein Skript im Dokumentkopf setzt `data-workspace-theme="dark"` aus `jetnity:workspace-theme:v1`, bevor der Körper gezeichnet wird. `green` wird `dark`. Blockierter oder leerer Speicher bleibt hell. Die dunklen Workspace-Tokens gelten schon über das `html`-Attribut, nicht erst nach der Hydration. Keine neue Sperre, kein Verstecken der Oberfläche.
- **C Doppelklick:** Am gemeinsamen Weg für Flug, Unterkunft, Verbindung und Mietwagen gilt das Ziel des ersten Klicks. Ein zweiter Mausklick, Doppelklick (`detail` > 1) oder Touch/Stift innerhalb von 500 ms auf denselben Eintrag schreibt nicht noch einmal. Tastatur und ein späterer Einzelklick bleiben möglich. Fehler und anschliessender Einzelversuch schreiben erneut. Pending, Reisewechsel und verschwundener Eintrag bleiben wie bisher.

**Gemessen, lokal, Production-Build `next start`, keine externen Anfragen (0):**

| Schritt | Erwartet | Tatsächlich | Ergebnis |
|---|---|---|---|
| Vorher, JavaScript aus, 390 px | helle Prüffläche | Shell `rgb(242, 247, 244)`, Luminanz 0,919, Text «Der Browserspeicher wird geprüft.» | Vorher-Befund |
| Chromium dunkel, erste Frames während der Prüfung | dunkle Fläche ab erstem Frame | `html=dark`, Shell `rgb(18, 25, 33)`, Luminanz 0,009, 10 Warte-Frames, 0 helle | PASS |
| Chromium hell, fehlend, blockiert | hell, kein Absturz | Luminanz 0,919, Hydration-Fehler 0 | PASS |
| Chromium `green` | wird dunkel, Speicher `dark` | Shell dunkel, gespeichert `dark`, 0 helle Warte-Frames | PASS |
| Harter Reload dunkel, Chromium | bleibt dunkel | Shell `rgb(18, 25, 33)` | PASS |
| WebKit 320/390/1440 hell und dunkel über HTTPS | gleiche Summen, Shell je Theme | 6/6 Summen, Shell hell `rgb(242, 247, 244)` bzw. dunkel `rgb(18, 25, 33)`, Hydration 0 | PASS |
| Chromium und WebKit, 320/390/1440, hell/dunkel | CHF 1’110.40, Budget 1’500.00, Rest 389.60, kein CHF 421 | 12/12, `rounded` falsch, «ohne Preis» vorhanden | PASS |
| Doppelklick «Als gebucht markieren» | genau eine Markierung, Quelle `user` | danach `booked`/`user`, nicht zurück auf unconfirmed | PASS |
| Danach ein Klick «Buchung korrigieren» | wird unconfirmed | `bookingStatus` unconfirmed, Quelle null | PASS |
| Zwei schnelle Touch-Taps | eine Markierung | `booked`/`user` | PASS |
| Tastatur Enter | eine Markierung | `booked`/`user` | PASS |

D1–D5 und D9 bleiben OFFEN. main `59ba8c8cb` (#1318, AT Stage 3) ist in diesem Branch enthalten. CI [45733859653](https://github.com/Jetnity/jetnity/actions/runs/45733859653) auf `5de3e9cab` hatte zwei Folgen des Dunkelstarts: der Locator `[data-workspace-theme="dark"]` traf `html` und die Shell, und der Schlüssel-Pin suchte `jetnity:workspace-theme:v1` noch in `useWorkspaceTheme.ts`. Der Locator ist jetzt `.workspace-shell[data-workspace-theme="dark"]`. Der Pin liest den Schlüssel in `lib/ui/workspace-theme-boot.ts` und prüft, dass die Theme-Datei genau diese Konstante verwendet. Die alte Bezeichnung «grünen Workspace» heisst «hellen und dunklen». Die zwei Ladeplatzhalter haben `data-gast-lese-platzhalter` und eine stärkere dunkle Fläche, weil `bg-white/70` die allgemeine Umfärbung überstimmt hat. Die Messung prüft zwölf Frames der Platzhalter, nicht nur den Shell-Hintergrund. Eine doppelte Buchungskorrektur hat einen eigenen Test und schreibt einmal. CI [45741045729](https://github.com/Jetnity/jetnity/actions/runs/45741045729) auf `3cf6c2a5d` lief in das 30-Minuten-Limit; die Messung ist danach zeitlich begrenzt. Auf `c73858bfd` ist die Pflicht-CI [45745109255](https://github.com/Jetnity/jetnity/actions/runs/45745109255) grün. Die Textregeln in `white-mint.css` (262–268) blieben dabei aktiv, weil die Shell vor der Hydration noch `light` trägt: dunkle Schrift auf der schon dunklen Fläche, 1,18:1 und 2,58:1. Die Kollision wird nur im Dunkelstart überschrieben. Gemessen, zwölf Frames, echte Styles: Dunkel Shell und Haupttext 16,45:1, Nebentext und Credit 11,95:1, Kopfzeile 14,94:1. Hell unverändert: Shell und Haupttext 13,79:1, Nebentext 6,32:1, Kopfzeile 14,94:1, Credit 4,56:1. Nächster Schritt: Pflicht-CI auf dem neuen Head, TL-Review. Kein Ready durch Cursor.

## 25.11.2026 — Official Truth AT Stage 3, nur Dev-Vorbereitung #1317

Branch `cursor/official-truth-at-stage3-dev-a92d` von `main` `69ab3fa203f45cd97ee3ed5187ca51a0497c625b`. Draft bis zum Technical-Lead-Review. Kein Ready, kein Merge, kein Deploy, keine Production-SQL, keine Faktenerneuerung, keine Publikation, kein Besucherflag, keine Kosten.

- Ein unangewandtes Paket: read-only Preflight, ROLLBACK-Probe, COMMIT-Kandidat, Readback, Withdrawal-Probe und Withdrawal. Der V6-Katalogdigest kommt nur aus einem frischen Readback und steht nicht im Git.
- BG1-Nachfolger `bg1_prod_ch_at_stage3_v8` ist append-only. `catalog_status_v1` bleibt der V6-Körper. V7 bleibt reserviert. `renew_ch_v1`, HTTP-Allocator, CH→DE und die übrigen Cron-Kommandos bleiben.
- Nach dem NO-GO auf `752f32baa`: der Produktionskandidat ruft `assert_catalog_v1()` vor dem DDL und nach dem V8-Körper auf. Auf der synthetischen Datenbank enden Probe und Commit-Kandidat mit `P7905` und Rollback. Die markierte Datei `native-isolated-guard.sql` ist kein Installer. Die Delta-Allowlist ist an Namen und konkrete OIDs gebunden. Zwei Freigaben derselben jüngsten Charge 692 und desselben Vorgängers 83 ergeben genau `0` und `1` und Faktversion 84. Renew gegen Withdrawal ist in beiden Reihenfolgen überlappend geprüft, mit Digest der jeweiligen Charge. Der echte V8-Guard bleibt fail-closed.
- Nachweis: `docs/OFFICIAL_TRUTH_AT_STAGE3_DEV_PREPARATION_2026-11-25.md`. Die CI-Datei ist unverändert. Der Stage-3-Nachweis steht im bestehenden PostgreSQL-17-Selektor; die zwei AA-Bytepins dieses Selektorpaars sind auf die tatsächlichen Bytes nachgeführt. Der Bestandstest und seine Reihenfolge bleiben. Nächster Schritt: Exact-Head-CI und Technical-Lead-Review. Italien, Frankreich und Spanien bleiben zu.

## 25.11.2026 — de-CH-Ortsnamen und Schweizer Texte #1314

Branch `cursor/de-ch-ortsnamen-73ea` von `main` `ef378ba74` (#1312 und #1308). Draft bis zum Technical-Lead-Review. Kein Ready, kein Merge, kein Production-Deploy, keine Migration, keine Kosten.

- Eine Anzeige über `ortAnzeigeName` in `lib/places/titel-name.ts`. `ortTitelName` bleibt darüber erreichbar. Gespeicherte Etappen, IDs, Koordinaten, IATA, Anbieterabfragen und persönliche Titel bleiben.
- Sichtbar: Ortssuche samt Auswahl und `aria-label`, Meine Reisen, Reiseplan/Etappen, Unterkunft, Verbindungen/Flugauswahl, KI-Etappen mit Ländercode.
- Nachzug: exakter de-CH-Name liest die Tabellenzeile Land+Typ+Katalogname, bevor gerankt wird. Vienna (US) kommt dadurch nicht als Wien herein. Der Browsernachweis mountet die echten Flächen; Screenshots nur bei gesetztem `DE_CH_ANZEIGE_EVIDENCE_DIR`.
- CI auf `adc50bf8` rot: Länder ohne Tabellentreffer behalten das deutsche Label (Schweiz, Kongo-Brazzaville). Die Ortssuche reicht weiter `name: option.label` und hängt `anzeige` nur an. Die zwei sichtbaren Passwortsätze folgen dem Katalog; die Prüfung bleibt.
- Nicht geraten: Abreise ohne Land, Freitext, Mobilitätskanten, Omio-Freitext. Die 15 genannten `ß`-Stellen sind auf `ss` gestellt.
- Konfliktpotenzial, Branches unangetastet: #1313 teilt `DECISIONS.md` und `docs/ACTIVE_WORK_STATUS.md`. #1307 teilt `Organisieren.tsx`, `TripWorkspacePlan.tsx`, `DiscoverCarsMietwagen.tsx`, den Arbeitsstatus und den Gesamtstand. Nachweis: `docs/DE_CH_ORTSNAMEN_2026-11-25.md`.

## 25.11.2026 — Organisieren, Mobile Routing #1311 und Bestand #1310

Branch `cursor/organisieren-mobile-routing-9117`, Draft #1312. `main` `1fa5ee8f9` inklusive gemergtem #1308 ist ohne Force-Push eingebunden. Befund: `docs/ORGANISIEREN_ROUTING_MOBILE_2026-11-25.md`.

- Übernommen aus #1310: gespeicherte Leistungen zuerst, klarer Leerzustand, Anbietersuche nur nach Knopf oder ausdrücklichem Einstieg mit Etappe, Ort oder Kante, keine alte tiefe Scrollposition. #1310 bleibt offen für den Technical Lead.
- Die erste Zeile rückt auf 390 px 8 px über die fixierte Leiste. «Flug suchen» und «Unterkunft suchen» im Planpunkt bleiben.
- Vor dem Such-Fix rot: die Booking-Fläche steht sofort im Dokument. Danach WebKit mit echter Shell, 30 Kombinationen, lokal grün. Die Pflicht-CI startet dieselbe Prüfung auf Chromium, weil der Runner kein WebKit-Binary hat. Der Harness bleibt über den esbuild-Einstieg erreichbar. Seine Hilfsfunktionen und die Leisten-Konstante sind nicht exportiert, weil nur die Datei selbst einen Aufrufer hat. Kein Merge, kein Production-Deploy. #1313 unberührt.

## 25.11.2026 — W3-Abnahme (unabhängig), Draft #1307

Gleicher Branch, gleicher PR, gleiche Agent-Sitzung. Getestet wurde Head `29ac61ec61df0419fe81ccf92c78b20d391dedc6` (enthält `main` mit #1312, #1313, #1315, #1316; `git log HEAD..origin/main` leer). Dev-Vorschau `7R7Wpd7mPqjdv3Q9ywMk4zRCExaN` ist Ready, liegt aber hinter Vercel-SSO. Kein Ready, kein Merge, keine Production-Änderung, keine Migration, keine Kosten, keine Login-/2FA-Änderung. Das Protokoll steht als Kommentar im PR.

- **Umgebung:** exakter Head als lokaler Production-Build (`next build`/`next start`), synthetische Gastreisen A (Flug, zwei Unterkünfte, Aktivität, Budget CHF 1’500), B (CHF und EUR, Budget CHF 800) und C (leer). Alle Fremd-Hosts blockiert und protokolliert, Supabase nicht erreichbar gesetzt. Kein Dev-Konto, kein Production-Zugriff, keine echten Personendaten, keine Anbieter- oder KI-Aufrufe.
- **Ergebnis lokal:** 8 Kombinationen (Chromium und WebKit, 390 und 1440 px, hell und dunkel) je 43 Schritte: 328 PASS, 16 OFFEN, 0 FAIL. Zusatzlauf 320 px: 164 PASS, 8 OFFEN, 0 FAIL. Die Messung ist kalibriert (eingebaute Fehler werden erkannt). Neun W3-nahe Testdateien: 162 bestanden, 0 fehlgeschlagen.
- **Kein W3-Fehler gefunden, kein Code geändert.** Hinweise ohne Fix: Der Betrag wird einzeln auf ganze Franken gerundet (421 + 690 = 1111 gegenüber Summe 1110); ein Mausdoppelklick auf «Buchung korrigieren» kann nach dem Anzeigewechsel als zweite Umschaltung zählen (kein Duplikat, Anzeige = Speicher); Flug, Unterkunft und Aktivität zeigen kein Standdatum, weil das Datenmodell keinen Preisstand-Zeitpunkt speichert (ehrlich «Preisstand unbekannt»); beim Laden blitzt die helle Prüfansicht «Der Browserspeicher wird geprüft.» im Dunkelmodus kurz auf (nicht W3, nicht in diesem PR geändert).
- **OFFEN (nie als PASS gezählt):** Browsertest auf der Dev-Vorschau (SSO), Abnahme mit autorisiertem Dev-Testkonto (kein Konto, `SUPABASE_ACCESS_TOKEN` ungültig), Konten-Speichern, Revisions-/Konfliktschutz und Eigentum im Konto, Unverändert-Nachweis der Bestandsreisen in der Dev-Datenbank, «als ausgewählt markieren» als eigene Aktion (gibt es nicht), «gebucht» für Aktivitäten (bewusst nicht vorgesehen, Entscheid Product Owner), «Angebot speichern» aus einer Anbietersuche, echtes Gerät, nativer PostgreSQL-Lauf lokal (CI läuft ihn).
- **Aufräumen:** Es wurden keine Reisen in einer Dev-Datenbank angelegt; die Gastdaten lebten nur in kurzlebigen Browserkontexten.
- **Nächster Schritt:** Technical Lead prüft das Protokoll im PR. Merge erst nach ausdrücklichem Product-Owner-Go. Der Production-Speichertest folgt getrennt durch Work.

## 24.11.2026 — W3 CI-Sollwerte, Draft #1307

Branch `feat/workspace-w3-angebot-buchung-20261124`, Ausgangshead `27a4654ed2ffad84d269d4a8e255eb88ca9f7a85`. Einmaliger Auftrag: nur die roten W3-Regressionen aus CI [45485351071](https://github.com/Jetnity/jetnity/actions/runs/45485351071), Job Repository verification [138769138386](https://github.com/Jetnity/jetnity/actions/runs/45485351071/job/138769138386). Der rote Typecheck, Lint & Build ist der nachgelagerte Aggregate. Draft bleibt. Kein Ready, kein Merge, kein Production-Deploy.

- **Ursache:** Die Darstellung sagt bereits «Unverbindliches Angebot – nicht gebucht» und, nur bei `bookingSource: user`, «Von dir als gebucht markiert – nicht vom Anbieter bestätigt». Gespeicherte Beträge ohne Suchzeitpunkt zeigen «Preisstand unbekannt». `lodging-coverage-truth-1.test.ts`, `organisieren-action-recovery-1.test.ts` und `trip-plan-premium-experience-4.test.ts` verlangten noch «Ausgewählt», «Gebucht» oder «zum Auswahlzeitpunkt». `detail.test.ts` setzte `bookingStatus: booked` ohne Nutzerquelle; Hinweis und Kostenstand blieben deshalb leer bzw. «ausgewählt». Die Sperre «Anbieter bestätigt» traf die vorgeschriebene Verneinung.
- **Änderung:** Nur Solltexte und die Detail-Fixture. Eigene Markierung nur über `gebuchteBuchung`. Ohne Quelle bleiben Anbietername, Link, Referenz, Betrag und Zeitpunkt ein unverbindliches Angebot. Positive Anbieterbestätigung, Zahlung und «bezahlt» bleiben verboten. Der Reiseplan bindet `GespeicherterPreisstand` ohne Suchzeitpunkt.
- **Nicht geändert:** Buchungs-, Preis- und Speicherlogik, Datenmodell, DB, Login/2FA, Provider, Production, Kosten, CI-Konfiguration. #1308 und andere PRs unberührt.
- **Tests:** Die vier Dateien lokal 66 bestanden, 0 fehlgeschlagen. `npm run test:core` lokal: 10573 bestanden, 23 fehlgeschlagen, 10 übersprungen. Die 23 sind hier fehlende PostgreSQL-16-Binaries, ein Dateisystem-Beweis (`in_place` wurde `recorded` statt `rejected`) und ein Playwright-Klick, den die Workspace-Navigation verdeckt. Keiner davon liegt in den vier W3-Dateien. Auf dem GitHub-Runner von CI 45485351071 waren genau die acht W3-Sollwertfehler rot, die nativen Beweise dort grün. Exact-Head-CI auf dem neuen Head und die isolierte Dev-Vorschau bleiben vor der Work-Abnahme offen.

## 22.11.2026 — Main-CI-Reparatur vor #1240 und #1272

Aktiv ist nur der [Atomic-Claim-Testfix mit echter BG1-Taktpflege](JETNITY_MAIN_CI_ATOMIC_CADENCE_RECOVERY_2026-11-22.md). Native Slotwechsel-Evidence liegt vor; eigene PR-CI, normaler Merge und der tatsächliche neue Main-Push-Lauf bleiben die Abschlussgates. Danach hier kein weiterer Merge, bis sowohl #1240 als auch #1272 gemergt sind. Profile-Cron vor PR/Hosted-SQL eingefroren; AT bleibt Hauptplan 97, Small-Beobachtung bleibt rein lesend.

## Aktueller Writer — Workspace auf dem Niveau der Startseite, nur Darstellung

**TL-Nachtrag 25.11.2026:** #1312 ist auf `main` `ef378ba74` gemergt, #1310 geschlossen. Dieser Branch übernimmt den Routingfix ohne Force-Push; die kombinierte CI und Work-iPhone-Abnahme sind vor einem Merge zwingend. Die bisherigen lokalen Belege gelten für den damaligen Stand.

**TL-Korrektur 25.11.2026 (Head `35372c1e9`, CI [45663394622](https://github.com/Jetnity/jetnity/actions/runs/45663394622), Repository verification 139378952634):** zwei echte Testfehler nach dem Einbinden von #1312, in derselben Agent-Sitzung auf demselben Branch behoben, kein neuer PR, #1316, #1307 und andere PRs unberührt.

- **1 Struktur-Sollwert:** `lib/trips/organisieren/navigation-eigene-reise.test.ts` erwartete die #1264-Regel `[data-workspace-theme='dark'] .org-workspace`. Seit #1313 erben `.org-workspace` und Organisieren Hell und Dunkel zentral aus `--wn-*`. Der Test prüft jetzt dieselbe Aussage strenger: beide Themes definieren in `workspace-niveau.css` genau dieselben `--wn-*`-Tokens je einmal, es gibt nur `light` und `dark`, `.org-workspace` verwendet nur dort definierte Tokens und folgt über `--workspace-*` dem Theme; keine Geräteverzweigung (unverändert). Negativkontrollen (fehlendes dunkles Token, undefiniertes Token) sind rot.
- **2 Schalterrand:** der neue #1312-Schalter `[data-organisieren-suche-toggle]` trug nur `border-input` (1,28:1 hell, 2,41:1 dunkel auf der Karte). `organisieren.css` setzt jetzt Kante `--org-feld-kante` (= `--wn-feld-kante`) und Grund `--org-feld-grund`, eng gescopt, in Hell und Dunkel. Keine Logikänderung, keine Ausnahme im Kontrast-Audit.
- **3 Neue Prüfung:** `lib/ui/workspace-niveau-1/browser.test.ts` prüft die Angebotssuche geschlossen, offen und wieder geschlossen für alle fünf Kategorien bei 320/375/390/430 px in Hell und Dunkel: kein Überlauf, Ziele ≥ 44 px, 3:1 für die UI-Kante und 4,5:1 für Text (Audit, der Schalter muss darin vorkommen), erste Zeile nach dem Reiterwechsel weder unter Kopfzeile noch unter Fussleiste und an der Oberkante getroffen, Tastaturfokus mit sichtbarem Ring ≥ 2 px und 3:1, Enter und Leertaste öffnen und schliessen, der Fokus bleibt auf dem Schalter. Ohne die CSS-Regel ist der Test rot (1,28:1 hell, 2,41:1 dunkel). `lib/trips/organisieren-routing-1/browser.test.ts` (#1312) läuft zusätzlich bei 375 und 430 px und mit `workspace-niveau.css`: 50 statt 30 Kombinationen, nichts entfernt oder gelockert.
- **Stand:** `main` (`8f92559a8`, nur Gesamtstand-Dokumentation zu W2 #1302) ist ohne Force-Push eingemerged, die Einträge von #1312 und W2 bleiben. CI auf dem finalen Head wird im PR dokumentiert. #1313 bleibt Draft, kein Merge, kein Deploy, keine Kosten, keine Überwachung. Der echte iPhone-Test bleibt Owner-/Work-Gate.

25. November 2026. Branch `cursor/workspace-niveau-2ba1` von `main` `c52b9df12` (inkl. #1309), danach `main` `1fa5ee8f9` (inkl. #1308) eingemerged, Cursor-Agent Session [bc-726acf4e-a89b-4668-b1a6-d0934d792ba1](https://cursor.com/agents/bc-726acf4e-a89b-4668-b1a6-d0934d792ba1). Auftrag des PO: den eingeloggten Workspace (Übersicht, Reiseplan, Organisieren, Vorbereitung, Einreise samt Such- und Formularansichten) auf die Gestaltungsqualität der Startseite #1278 bringen; Anlass war der Production-Befund auf dem iPhone (Flugsuche verschiebt sich seitlich, Platzhalter abgeschnitten, Flughafenliste ragt links heraus). Entscheidung: ADR-0244, Regeln: `DESIGN_SYSTEM.md` 6.25.

- **Umgesetzt (nur CSS, ein Klassenhaken, fünf Texte):** gemeinsame Ebene `components/workspace/workspace-niveau.css` (`--wn-*`, Radien 14/20/28, Felder 16 px und 3,5 rem, Ziele 44 px, nichts unter 12 px); Organisieren (Flüge mit beiden Varianten, Unterkunft, Aktivitäten, Mietwagen, Verbindungen, Kalender) und Reiseplan (Liste, Karte, Tage) folgen den Tokens in Hell und Dunkel; Plan-Karten waren im dunklen Workspace weiss, weil ihre Farb-Tokens nie definiert waren. Fünf Texte `ß` → `ss`; Trefferfläche der Flughafenfelder unter 700 px deckt das ganze Feld.
- **Test:** `lib/ui/workspace-niveau-1/browser.test.ts` (Chromium, echte CSS-Reihenfolge der App): zehn Ansichten (Plan als Liste und als Karte) bei 320/375/390/430 px in Hell und Dunkel ohne Überlauf, ohne Element ausserhalb des Bildes, Felder ≥ 16 px, Ziele ≥ 44 px, Text ≥ 12 px, Platzhalter und Kartentext nicht abgeschnitten; Flughafenliste, Kalender und Gästepanel im Bild; Kontrast ≥ 4,5:1. Gemessen mit fester Referenzschrift (Breite von Noto Sans), weil die Systemschrift des CI-Runners (DejaVu Sans, 12 % breiter) den ersten CI-Lauf rot gemacht hatte; auf `main` scheitern alle vier Prüfungen, auf dem Head sind sie grün.
- **Nicht angefasst:** alle Komponenten, die die offenen PRs #1307, #1308, #1310 ändern (`Organisieren.tsx`, `OrganisierenBestand.tsx`, `Stay22Ergebnisse.tsx`, `Flugergebnisse.tsx`, `EtappenTage.tsx`, `TripWorkspace*.tsx`, `TripIntegratedDay.tsx`, `TripWorkspaceMap.tsx`, `rental/*` und weitere); keine Logik, keine Daten, keine Texte ausser den vier.
- **Offen:** (1) Abnahme auf einem echten iPhone: der iOS-Fokus-Zoom (vermutete Ursache des Überlaufs) tritt in Playwright nicht auf, ein grüner Test ersetzt sie nicht. (2) `ß` in Texten ausserhalb der Workspace-Ansichten (`lib/localization/*` für Konto-Sicherheit, Einstellungen und CMS-Editor, Admin-Seiten); in den Workspace-Ansichten sind keine sichtbaren Vorkommen mehr, nach dem Merge von #1308 am 25. November 2026 auch nicht in `TripIntegratedDay.tsx`, `TripWorkspaceMap.tsx` und `TripTimelineZeitpruefung.tsx`. (3) `kartenauswahl.css`, `reisekarte.css`, `allocation.css` sind nicht überarbeitet. (4) Kopfzeile und Seitenleiste bleiben nach W2 #1302 in beiden Themes weiss.
- **Grenzen:** kein Production-Zugriff, kein Deploy, kein Merge durch den Agenten; Vorher/Nachher-Bilder stammen aus lokalen Production-Builds (`next build`/`next start`, Supabase-Variablen auf eine nicht erreichbare lokale Adresse gesetzt), die Gastreise liegt im Browser-Speicher.
- **Nächster Schritt:** CI auf dem finalen Head grün, dann unabhängige Prüfung und Merge durch den Technical Lead; danach die Abnahme auf einem echten iPhone (Owner-/Work-Gate).

## Aktueller Writer — Datenschutzerklärung, nur Darstellung

22. November 2026. Branch `cursor/datenschutz-darstellung-2ba1` von `main` `c8cd06732` (inkl. #1278), Cursor-Agent Session [bc-726acf4e-a89b-4668-b1a6-d0934d792ba1](https://cursor.com/agents/bc-726acf4e-a89b-4668-b1a6-d0934d792ba1). Auftrag des PO: `/privacy` soll wieder wie das PrivacyBee-Original aussehen (Karten, «mehr anzeigen»). Einbindung und Inhalt bleiben. Entscheidung: ADR-0243.

- **Ursache:** nicht #1264/#1272 und nicht #1278. Die CSP vom 20. November 2026 blockiert `https://app.privacybee.io/widget.css` und `imprint-widget.css` (`style-src` ohne diesen Host). Die grünen Balken sind die Inline-Hintergründe der Icons, die ohne das Stylesheet die ganze Spalte füllen.
- **Änderung:** `style-src` nennt genau diesen Host, den Skript und Verbindung schon dürfen. Kein Wildcard, kein kopiertes CSS, keine Textänderung. Die Spalte von `/privacy` ist `max-w-3xl`, weil PrivacyBee «mehr anzeigen» erst ab 680 px selbst einblendet.
- **Kontrolle:** Impressum hat denselben Block und ist mit gedeckt. AGB sind in Ordnung (Schweizer Schreibweise, keine Balken). In den eigenen Rechtstexten steht kein `ß`.
- **Grenzen:** kein Production-Zugriff, kein Deploy, kein Merge durch den Agenten. Wirksam erst nach Merge und Deploy durch den Technical Lead.
- **Nächster Schritt:** CI auf dem Head grün, dann Prüfung und Merge durch den Technical Lead.

## Abgeschlossen — Startseite neu gestaltet #1278 gemergt

22. November 2026. Branch `cursor/startseite-neugestaltung-2ba1` von `main` `b42cf9e55` (inkl. #1277), gemergt als `c8cd06732`, Draft-PR [#1278](https://github.com/Jetnity/jetnity/pull/1278), Cursor-Agent Session [bc-726acf4e-a89b-4668-b1a6-d0934d792ba1](https://cursor.com/agents/bc-726acf4e-a89b-4668-b1a6-d0934d792ba1). Auftrag des PO: Startseite hochmodern gestalten, ohne einen SEO-/KI-Text, eine Überschrift, FAQ oder strukturierte Daten zu verlieren. Entscheidung: ADR-0242. Umfang und Belege: `docs/STARTSEITE_NEUGESTALTUNG_2026-11-22.md`, Regeln: `DESIGN_SYSTEM.md` 6.24.

22. November 2026. Branch `cursor/startseite-neugestaltung-2ba1` von `main` `b42cf9e55` (inkl. #1277), Draft-PR [#1278](https://github.com/Jetnity/jetnity/pull/1278), Cursor-Agent Session [bc-726acf4e-a89b-4668-b1a6-d0934d792ba1](https://cursor.com/agents/bc-726acf4e-a89b-4668-b1a6-d0934d792ba1). Auftrag des PO: Startseite hochmodern gestalten, ohne einen SEO-/KI-Text, eine Überschrift, FAQ oder strukturierte Daten zu verlieren. Entscheidung: ADR-0242. Umfang und Belege: `docs/STARTSEITE_NEUGESTALTUNG_2026-11-22.md`, Regeln: `DESIGN_SYSTEM.md` 6.24.

- **Grenzen (PO):** nur Darstellung. Keine Änderung an Logik, Preisen, Einreisedaten, Login/2FA/Passkeys oder Datenbank; keine neuen kostenpflichtigen Dienste, keine externen Schriften, keine schweren Bibliotheken; Animationen höchstens 250 ms und mit `prefers-reduced-motion`. Kein Merge ohne PO-Go; kein Production-Deploy durch den Agenten.
- **Umgesetzt:** Foto-Hero mit schwebender Suchkarte (H1 und alle drei Zusagen im ersten Bildschirm bei 390×800 und 1440×900), asymmetrisches Bento-Raster mit vier Mini-Oberflächen (Routen-Linie, Pass-Check-Badge, Preisvergleich, Werkzeug-Kette), `styles/startseite.css` (Präfix `hs-`), «Nach oben» auf Telefonen nur beim Hochscrollen (`lib/layout/nach-oben.ts`), `ß` → `ss` in zwei Texten und einem `aria-label`.
- **Belege:** Rohdokument mit abgeschaltetem JavaScript vorher gegen nachher: Titel, Canonical, Meta und JSON-LD gleich, 31 Überschriften, 4 FAQ-Einträge, 112 Textblöcke und Link-Ziele unverändert, neu nur 12 `aria-hidden`-Beschriftungen. Lighthouse 13.6, je drei Läufe: Desktop 100/100/69/100 vorher wie nachher (Performance/Barrierefreiheit/SEO/Best Practices); mobil Performance 100 → 88 bei gleicher Barrierefreiheit 100 und SEO 69 (Modelleffekt der Simulation durch das Foto als LCP, gemessener LCP ≈ 0,15 s, mit DevTools-Drosselung 98 gegen 97; die Live-Seite liegt mit derselben Methode bei 74). SEO 69 stammt allein vom bewussten Site-weiten `noindex` (Owner-Hold), nicht geändert. Kontrast im Hero pixelgenau gemessen: H1 ≥ 6,49:1, kleiner Text ≥ 6,81:1. Kein Überlauf von 280 bis 1920 px, auch nicht bei 200 % Systemschrift.
- **Abweichung:** «Eine Reise statt fünf getrennte Tools» steht im DOM jetzt vor «Du beschreibst deine Wünsche» (Rasterzelle); Überschriften, Texte und JSON-LD sind gleich.
- **Offen:** Abnahme auf einem echten Telefon (nur Playwright-Touch geprüft); kein FAQPage-JSON-LD vorhanden (möglicher SEO-Punkt, erst sinnvoll bei Aufhebung des `noindex`); bei einem anderen Hero-Foto Kontrast erneut messen.
- **Stand:** gemergt als `c8cd06732`. Offen bleibt die Abnahme auf einem echten Telefon.

## Abgeschlossen — Ortssuche, Reisetitel, Pass-Zuordnung #1277 gemergt

22. November 2026. Branch `cursor/ortssuche-titel-pass-2ba1` von `main` `0ca0fb2fa` (inkl. #1272), vom PO am 22.11. um 14:40 MEZ gemergt (Merge-Commit `b42cf9e55`, Head `916ea88e0`, CI 14/14), Cursor-Agent Session [bc-726acf4e-a89b-4668-b1a6-d0934d792ba1](https://cursor.com/agents/bc-726acf4e-a89b-4668-b1a6-d0934d792ba1). Auftrag des PO: Folge-PR mit bewusst erweitertem Umfang, parallel zu einem zweiten PR (Startseite) ohne gemeinsame Dateien. Entscheidung: ADR-0241.

- **Grenzen (PO):** nicht ändern: Einreisedaten, Login/2FA/Passkeys, Preise, Datenbank; keine neuen kostenpflichtigen Dienste. Kein Merge ohne PO-Go; kein Production-Deploy durch den Agenten.
- **1 Ortssuche:** Ursache war, dass bei gleichem exaktem Namen nur der Typ entschied (Insel vor Stadt) und maschinelle Umschriften wie Aliase zählten. Fix in `lib/places/suche.ts`: Bedeutungsbonus (Einwohner, Hauptstadt/Verwaltungssitz, eigener Name) nur beim Gleichstand exakter Treffer; Umschriften zählen bei Orten nicht als Alias. Production-Messung (nur lesend, 104 Städte): 11 falsche erste Treffer vorher, 2 nachher; Abreise 2 von 25 vorher, 0 nachher. Production war gleich betroffen (Lissabon, Rom, Berlin, Porto, Amsterdam, Sydney, Valencia, San Francisco, Jerusalem, Rio); Madrid und Barcelona waren in Production schon richtig, in Dev fehlen sie im Katalog (Datenlücke, kein Codefehler). Tests: `lib/places/suche-bedeutung.test.ts` (rot ohne Fix, grün mit Fix), alle bestehenden Ortstests grün.
- **2 Reisetitel:** `lib/places/titel-name.ts` (geprüfte Tabelle, ß → ss), nur `title` in `createZieleGraph`; Etappennamen, Abreise und Anbieter bleiben beim Katalognamen; bestehende Reisen behalten ihren Titel. `Organisieren` erkennt einen automatischen Titel weiter.
- **3 Pass-Zuordnung:** «Gehört zu: …» unter jedem Pass-Feld und die Reisenden in den Ergebniskarten, nur aus vorhandenen Staatsangehörigkeiten; keine Speicherung, kein Schema.
- **Offen für den PO:** «Granada» (ES) steht nach ADR-0196 hinter «Grenada»; «Valencia» (VE) vor «Valencia» (ES) nach Bevölkerung; Dev-Katalog ohne Madrid/Barcelona (Betreiberlauf); deutsche Namen für Etappen und Abreise brauchen die Katalog-Migration (F).
- **Stand:** gemergt; Preview-Variablen des Branches `cursor/abschluss-schliff-2ba1` sind entfernt, #1272 ist gemergt (`0ca0fb2fa`). Kein Production-Deploy durch den Agenten.
- **Nächster Schritt:** PO-Entscheide zu den offenen Punkten oben (Granada/Grenada, Valencia VE/ES, Dev-Katalog Madrid/Barcelona, deutsche Etappennamen).

## Aktueller Writer — Abschluss-Schliff (nur Aussehen und Texte)

21. November 2026. Branch `cursor/abschluss-schliff-2ba1` von `main` `5bb0d5909` (inkl. #1264, #1267, #1268, #1270), Cursor-Agent Session [bc-726acf4e-a89b-4668-b1a6-d0934d792ba1](https://cursor.com/agents/bc-726acf4e-a89b-4668-b1a6-d0934d792ba1). Auftrag des PO: ein einziger, ganzheitlicher Schliff in zwei Teilen, Farbwelt und Tiefe (Massstab Airbnb, Linear, Apple) sowie Perspektivwechsel Erstbesucher. Vollständige Einzelliste mit Vorher-Nachher: `docs/ABSCHLUSS_SCHLIFF_2026-11-21.md`, Entscheid: ADR-0240 in `DECISIONS.md`, Regeln: `DESIGN_SYSTEM.md` 2.1, 2.2, 5.2, 5.3, 7.5a.

- **Grenzen (PO):** nur Aussehen und Texte. Keine neuen Funktionen oder Seiten, keine Änderung an Logik, Datenbank, Login/2FA, Passkeys (#1240), Preisen oder Einreisedaten (#1254), keine neuen kostenpflichtigen Dienste. Alle Texte Deutsch in Schweizer Schreibweise. Kein Merge ohne PO-Go; Deploy später wie bisher (separat bauen und prüfen, dann umschalten, Rückfall `dpl_4KySqFCx4qgvLn7bhP9uRLeKJwt1` bereit).
- **Wirksame Farbschicht:** `styles/white-mint.css` bildet Tailwind-Klassen auf feste Werte ab; deshalb sind Palette (`lib/ui/white-mint-home-workspace-1/palette.ts`) und CSS gemeinsam geändert. Seitengrund `#F2F7F4`, Karte `#FDFEFD`, Navigation `#E9F1EC`, Auswahl `#DCEBE2`, Rand `#D3E0D8`, Text Anthrazit `#1B2A26`, Nebentext `#4A5F57`, Steuerelement `#46665B`; Kontraste gemessen (Text 12,1–14,8:1, Nebentext 5,5–6,8:1, Steuerelement 5,1–6,3:1). Header und Seitenleiste im Workspace bleiben rein weiss (`--white-mint-chrome`, PO-Entscheid vom 02.11.2026). Das grüne Workspace-Thema ist unverändert.
- **Tiefe und Zustände:** drei Schattenstufen, ruhende Karten mit Tiefe, verschachtelte Karten flach, 160 ms Übergänge und 1 px Druckzustand nur ohne reduzierte Bewegung, ausgewogene Überschriften. Status-Familien `ok`, `schaetzung`, `achtung`, `neutral` (weiche Fläche, Rand, Text; Wort bleibt Pflicht, «Farbe allein nie»): «Noch nicht bestätigt» ist neutral grau gestrichelt statt grün, «ausgewählt, geschätzt» warmes Gelb gestrichelt, «Handlung nötig» warmes Orange.
- **Einstieg:** Hero mit ruhigem Lichtverlauf, weichem Bildübergang, angehobener Fläche, Citrus-Ring um das Suchfeld bei Fokus; konkrete Zusagen statt vager («Flug, Unterkunft und Tage in einem Plan», «Einreise für jede reisende Person im Blick», «Buchungen bestätigst du selbst»).
- **Texte (sieben):** Reisekopf «Angaben für 2 von 3 hinterlegt»; Ziele ohne Tage nennen den Weg «Reise ändern» (Übersicht, Reiseplan); Hinweis zur Tagesverteilung gekürzt; Pass-Hinweis im Einreise-Prüfer bei mehreren Reisenden; Hero-Hilfezeile. Test `lib/trips/uebersicht.test.ts` auf den neuen Satz angepasst.
- **Lokales Gate auf dem Arbeitsstand:** `typecheck` 0, `lint` 0 Fehler (206 Warnungen, identisch zur Basis), `check:dead`/`exports`/`deps`/`api-schutz`/`schema-bezug`/`operating-mode` 0, `npm run build` 0. `test:core`: 10 426 bestanden, 21 fehlgeschlagen, 10 übersprungen. Die 21 sind genau die Tests, die eine echte PostgreSQL-16-Engine brauchen (lokal nicht vorhanden, in CI grün); keine Abweichung durch den Schliff. Der erste Lauf hatte 29 Fehler, alle durch feste Farbwerte oder Übergangs-Momentaufnahmen in vier Browser-Tests; diese sind angepasst (neue Palette, 350 ms Beruhigung vor der Farbmessung), keine Abschwächung der Prüfung (Kontrast, «deckend weiss», Auswahlanzeige bleiben geprüft).
- **Beleg:** Vorher-Nachher-Bilder bei 1280 und 390 px für Start, «Reise planen», Übersicht, Plan, Organisieren, Vorbereitung und Einreise sowie die echten Bausteine `StatusSiegel` und `Hinweis` einzeln; zwei Videos des Durchlaufs (1280, 390) mit derselben Gastreise (drei Reisende, drei Länder, vier Ziele). Nicht mit Bild belegt, nur über Token und Tests: Änderungsvorschau, Flugsuche-Teilhinweis, Badge «Nur auf diesem Gerät», Omio-Vergleich (brauchen Anbieterdaten).
- **Preview (21.11., 21:40 MEZ):** Link `https://jetnity-app-git-cursor-abschluss-schliff-2ba1-jetnity-e1b93c82.vercel.app` (geschützt, mit Vercel-Anmeldung). Die Supabase-Variablen der Preview sind je Git-Branch gebunden; auf PO-Freigabe des Geräte-Logins wurden `NEXT_PUBLIC_SUPABASE_URL` und `NEXT_PUBLIC_SUPABASE_ANON_KEY` (beide öffentlich, Rolle `anon`, Dev-Projekt) für den Branch `cursor/abschluss-schliff-2ba1` aus dem Eintrag von #1264 kopiert, danach wurde die Preview neu gebaut. Nichts an Production, Secrets oder Kosten; CLI danach abgemeldet. Geprüft über `vercel curl` und Headless-Chromium: Start, `/planen`, `/login`, `/reisen`, `/entdecken` antworten 200, kein «Das hat gerade nicht funktioniert», neue Texte und Palette sichtbar. Nach dem Merge oder Schliessen: die zwei Variablen des Branches in Vercel entfernen (Aufräumen offen, wie bei #1264).
- **Nicht lösbar ohne neuen Umfang (PO entscheidet):** (1) Ortssuche in Dev findet Madrid und Barcelona nicht richtig, Production ungeprüft, P1 für Spanien-Reisen. (2) Reisetitel folgt dem ersten Ziel auf Englisch; deutsche Ortsnamen brauchen Migration (F). (3) «Pass 1/2/3» ohne Personenzuordnung im öffentlichen Prüfer braucht eine neue Funktion je Person. *(22.11.: (1) bis (3) bearbeitet im Folge-PR, siehe ADR-0241.)* (4) Einreisedaten bleiben «noch nicht bestätigt», bis #1254 bestätigte Aussagen liefert. (5) Hero-Aussage «Intelligent» und Bildwelt sind PO-Entscheid.
- **Offene PRs (Stand 22.11., vor dem Folge-PR):** nur dieser (#1272, danach vom PO gemergt, `0ca0fb2fa`). #1240 (Passkeys), #1271 (Docs), #1269, #1270, #1273 und #1275 sind gemergt; der Branch enthält `main` (Stand 22.11., 11:2x MEZ, bis `601fc38c0`).
- **Nächster Schritt (erledigt 22.11.):** PO hat #1272 gemergt und veröffentlicht selbst; die zwei Preview-Variablen des Branches sind entfernt. Rückfall bei Bedarf `dpl_4KySqFCx4qgvLn7bhP9uRLeKJwt1`.

## Abgeschlossen — Erstbesucher-Funktionen #1268 gemergt und live

- **Merge:** PR [#1268](https://github.com/Jetnity/jetnity/pull/1268) am 21.11. um 19:34 MEZ vom PO gemergt (Merge-Commit `1acee55c4`, Baum identisch mit dem geprüften Head `614bca2aa`, CI 14/14). Der Agent hatte den PR auf PO-Go auf Ready gesetzt; sein Merge-Versuch scheiterte erneut an der fehlenden GitHub-Berechtigung (403).
- **Production-Deploy auf PO-Go:** Deployment `dpl_4KySqFCx4qgvLn7bhP9uRLeKJwt1` (`jetnity-34gmxuzgd-jetnity-e1b93c82.vercel.app`) aus `main` `1acee55c4` über die Vercel-API gebaut, ohne Domains umzuschalten. Auf der Deployment-URL mit Production-Daten geprüft: Seiten, Gastreise, Ortsbilder, CSP und alle acht Punkte (A, E, J, B, I, D, H, C). Um 19:47 MEZ auf `jetnity.com` und `www.jetnity.com` umgeschaltet.
- **Live-Prüfung auf jetnity.com (mit Video, 390 und 1280 px):** alle acht Punkte wie lokal (A 15 Tage bleiben 15, verteilt 6/5/4; E BSL/LIS aus dem Production-Flughafenbestand; D Ziel PT, Pässe CH/RS/DE, drei Karten; I je Land eine Karte; H, J, B, C wie erwartet), dazu echte Stay22-Hotelsuche mit Preisen und Flug-Widget mit Preiskarten. Konsole: nur die bekannten Permissions-Policy-Hinweise. Keine 5xx auf jetnity.com nach dem Umschalten; vorher eine einzelne 503 der unveränderten Ortssuche auf der Deployment-URL (die alte Live-Version zeigt ähnliche gelegentliche 503 beim CMS). Keine Datenbank, keine Variablen geändert. Teilen-Link widerrufen, Vercel-CLI abgemeldet.
- **Rollback-Ziel:** `dpl_BRvrnHtZUkiUYDaLZbwPYZzXdtq2` (#1267, `ff668f215`, vorher live). Rollback per Instant Rollback / Promote dieses Deployments; kein Git-Revert nötig.
- **Offen:** F (deutsche Ortsnamen, braucht Migration) und K (intelligente Planung, Kostenentscheid) als eigene PO-Entscheide; «Übernachtungsintervalle» im Unterkunftsbestand als möglicher Folgepunkt.

## Abgeschlossen — Erstbesucher-Funktionen (Writer-Protokoll)

21. November 2026. Branch `cursor/erstbesucher-funktionen-2ba1` von `main` `48fe0d21f`, Cursor-Agent Session [bc-726acf4e-a89b-4668-b1a6-d0934d792ba1](https://cursor.com/agents/bc-726acf4e-a89b-4668-b1a6-d0934d792ba1). Auftrag des PO: Hürden A, B, C, D, E, H, I, J aus `docs/UI_UX_ERSTBESUCHER_PERSPEKTIVE_2026-11-21.md`, zuerst kurzer Plan mit Reihenfolge.

- **Plan:** `docs/ERSTBESUCHER_FUNKTIONEN_PLAN_2026-11-21.md`. Reihenfolge A → E → J → B → I → D → H → C. **PO 21.11., 17:38 MEZ: Plan freigegeben, PR als vierter Draft neben #1240, #1266 und #1267 erlaubt.**
- **Grenzen:** keine Migration, keine Production, keine neuen Kosten, Login/2FA unberührt, keine neuen Einreiseregeln. Ready/Merge nur nach PO-Go.
- **Stand 21.11., abends: alle acht Punkte umgesetzt** in Draft-PR [#1268](https://github.com/Jetnity/jetnity/pull/1268), je ein Commit mit Tests: A `cab1ec5a0`, E `9b4e0fa91`, J `6e0a069af`, B `5a85de4be`, I `edeef8a21`, D `67a6e59c7`, H `90391ca2e`, C `099507922`; `main` `ff668f215` (#1267) eingemischt in `2ce45beff`. Entscheidung und Abweichungen vom Plan: ADR-0239 (E belegt auch «Von» vor und schlägt nur `large`-Flughäfen vor; D übergibt auch die Länder der Etappen).
- **Lokales Gate auf `2ce45beff`:** `typecheck` 0, `lint` 0 Fehler (Warnungen nur bestehende), `check:dead`/`exports`/`deps`/`api-schutz`/`schema-bezug`/`operating-mode` 0, `npm run build` 0. `test:core`: 10 423 bestanden, 22 fehlgeschlagen. 21 davon sind native PostgreSQL-Nachweise, die lokal blockiert sind (keine PG16-Binaries bzw. `local_proof_connection_override_forbidden`), unabhängig von diesem PR. Einer (`workspace-browser.test.ts`, «Alle Etappen» von der Seitenleiste verdeckt) scheiterte nur, solange parallel der Build lief; danach viermal grün, auch auf `main`. CI muss beides bestätigen.
- **Browser (lokal, Dev-Supabase, Gastreise) mit Video, 390 und 1280 px:** A 15 Tage bleiben 15, verteilt 6/5/4, Fehler bei 19; E BSL/LIS als Vorschlag mit Hinweis; J drei ausführbare Punkte oben, zwei unter «Gut zu wissen»; B Text im Feld «Wünsche», eigener Text bleibt; I je Land eine Karte «Gleiche Angabe für alle 3 Einträge»; D Ziel PT, Pässe CH/RS/DE, Chip Marokko, drei Karten, Knopf öffnet «Reisende & Dokumente»; H neue Sätze; C beide Hinweise, bei 1 Person mit Zusatz. Konsole: nur die Dev-eval-Meldung.
- **Nächster Schritt (erledigt 21.11., 19:34/19:47 MEZ):** PO-Review von #1268, Merge und Production-Deploy auf PO-Go. Danach offen: F (deutsche Ortsnamen, Migration) und K (intelligente Planung, Kosten) als eigene Entscheide; «Übernachtungsintervalle» im Unterkunftsbestand als möglicher Folgepunkt.

## Abgeschlossen — UI/UX-Feinschliff #1264 gemergt und live

- **Merge:** PR [#1264](https://github.com/Jetnity/jetnity/pull/1264) am 21.11. um 17:03 MEZ vom PO gemergt (Merge-Commit `48fe0d21f`, Head `ee77fca85`, CI 14/14). Der Agent hatte den PR auf PO-Go auf Ready gesetzt; sein Merge-Versuch scheiterte an der fehlenden GitHub-Berechtigung (403).
- **Production-Deploy auf PO-Go (21.11.):** Deployment `dpl_2gn98GqZpFq6Wg7N5kVRuvZbZM5w` aus `main` `48fe0d21f` über die Vercel-API gebaut, ohne Domains umzuschalten. Auf der Deployment-URL geprüft: Seiten, Gastreise, Ortsbilder, CSP mit Stay22 und Flug-Widget. Um 17:16 MEZ auf `jetnity.com` und `www.jetnity.com` umgeschaltet. Danach auf jetnity.com erneut im Browser geprüft (mit Video): Startseite, `/login`, `/account` leitet auf Login, `/planen`, Gastreise Zürich → Lissabon → Porto → Marrakesch, Ortsbilder im Reisekopf von Reiseplan und Organisieren, echte Stay22-Hotelsuche mit Karte und Preisen, Flug-Widget mit Preiskarten. Konsole: nur die Permissions-Policy-Hinweise wie vorher. Keine Datenbank, keine Variablen geändert. Teilen-Link widerrufen, Vercel-CLI abgemeldet.
- **Rollback-Ziel:** `dpl_6ADk112pL7VsxiCWSxdzA5pxa4ba` (Commit `b533c178a`, #1265, live seit 15:24 MEZ). Rollback in Vercel per Instant Rollback / Promote dieses Deployments; kein Git-Revert nötig.
- **Production-Daten, kein Fehler von #1264:** Die Ortssuche liefert für «Lissabon» zuerst eine finnische Insel, auf dem alten und dem neuen Deployment gleich.

## Vorher — UI/UX-Feinschliff der ganzen App

20. November 2026. Draft-PR [#1264](https://github.com/Jetnity/jetnity/pull/1264), Branch `cursor/ui-ux-feinschliff-2ba1`, ein einziger PR für alle Etappen. Cursor-Agent Session [bc-726acf4e-a89b-4668-b1a6-d0934d792ba1](https://cursor.com/agents/bc-726acf4e-a89b-4668-b1a6-d0934d792ba1). PO-Go für alle vier Etappen mit den Entscheidungen: Kostenzeile ja, `/planen` ein Weg mit «In eigenen Worten» zuerst, kompakte Gast-Zeile, Systemschrift bleibt. Kein Merge ohne ausdrückliches PO-Go am Schluss; Cursor setzt weder Ready noch Merge.

- **Etappe 1 (Design-System) umgesetzt:** Schrift-, Ecken- und Schattenstufen, Bausteine Statussiegel/Seitenkopf/Leerzustand/Ladeplatzhalter, flacher Reisekopf in allen fünf Ansichten, einzeilige Kopfzeile bis 1023 px (Mond/Sonne bleibt in der Kopfzeile), Weiss-Mint als Grundton aller öffentlichen Seiten. `DESIGN_SYSTEM.md` 4.1, 5.2, 6.1–6.9, 7.13 und ADR-0229. Typprüfung, Lint (0 Fehler), Hygiene-Checks und Production-Build grün. `test:core`: nur die bekannten umgebungsbedingten Fehlschläge (native PostgreSQL fehlt lokal), betroffene Browser-Tests einzeln grün.
- **Etappe 2 (Planen, Übersicht, Kostenbild) umgesetzt:** `/planen` zeigt einen Weg mit Segmentschalter, «In eigenen Worten» zuerst, ein Ziel aus der URL startet in «Schritt für Schritt». Übersicht neu geordnet: Als Nächstes (höchstens drei) → Route mit Unterkunft pro Etappe → Kosten → Einreise und Ziele → Gut organisiert mit Reiseprüfung; ab `xl` zwei Spalten. `lib/trips/kostenbild.ts` und `lib/trips/reiselinie.ts` als reine Funktionen mit Tests. Kostenzeile über der unteren Leiste unter 64rem, führt zum Kostenbild. Bausteine Karte, Abschnitt, Preis. `DESIGN_SYSTEM.md` 6.3–6.12 und ADR-0230. Typprüfung, Lint (0 Fehler), Hygiene-Checks und Production-Build grün; `test:core` nur mit den bekannten Fehlschlägen ohne lokale PostgreSQL-Binaries; Workspace-Browser-Tests grün.
- **Etappe 3 (Detailansichten) umgesetzt:** Organisieren beginnt mit «Das hast du schon» (Zeile öffnet den Punkt im Plan), lesbare Reiter, einklappbare Unterkunftsfilter, Such-Button auf dem Handy nach allen Feldern (`org-aktion-ende`). Vorbereitung mit einem Satz zum eigenen Stand, einem Hinweis statt Zahlkacheln, Segment-Auswahl für den Stand (390 px: 3860 → 3020 px). Baustein Hinweis. Planpunkt-Detail mit Siegel, Zeitpunkt und «Preis beim Auswählen». Entfernen eines Planpunkts fragt in der Zeile nach; «Gebucht» wird in jedem Bestandsbereich in einem Satz erklärt. Einreise übernimmt die Länder der Reise (minimal wegen #1254). `DESIGN_SYSTEM.md` 6.8, 6.13–6.15 und ADR-0231. Kein seitliches Scrollen bei 280 und 320 px in Organisieren, Vorbereitung und Einreise. Typprüfung, Lint (0 Fehler, Warnungen wie auf main), Hygiene-Checks und Production-Build grün; `test:core` nur mit denselben Fehlschlägen wie in Etappe 2 (native PostgreSQL fehlt lokal); betroffene Tests der geänderten Bereiche grün. Bekannt und nicht aus diesem PR: `scripts/trip-personal-preparation-workflow-completion-1/arbeitsbereich.test.ts` scheitert auch auf main an einem esbuild-Fehler (`node:crypto`).
- **Etappe 4 (Zustände, Konto, Breiten) umgesetzt:** Ladeplatzhalter mit sichtbarem Status in Such- und Anbieterflächen; Kontoseiten mit Seitenkopf, Karte, Leerzustand, Hinweis; Merkliste trennt Lesefehler und Abmeldung; untere Leiste unter 360 px und quer als Raster, Kopfzeile bei 280 px ohne Überlappung; Einblenden 160 ms (aus bei reduzierter Bewegung); Fliesstext höchstens 65 Zeichen; Grundschrift ab 2400 px grösser. ADR-0232.
- **Umfang erweitert (PO, 20.11.2026 abends):** jede bestehende Seite inklusive Workspace-Panels, Dialoge und Zustände, Admin, Anmeldung (nur Aussehen), Fehler- und Leerseiten. Vollständige Liste mit Haken: `docs/UI_UX_FEINSCHLIFF_SEITENLISTE_2026-11-20.md`, gesichert durch `lib/ui/seitenliste.test.ts`. Blog, Suche, Hilfe/Kontakt gibt es nicht als Seiten (neuer Umfang, PO-Entscheid nötig). Plan: Phase-1-Dokument §10, Etappen 5–8.
- **Etappe 5 (öffentliche Seiten) umgesetzt:** Impressum, Datenschutz, AGB und Datenquellen als eine Lesespalte mit Kicker «Rechtliches»; keine Mintbänder mehr auf öffentlichen Seiten; jede 404 mit Kopf- und Fusszeile, 404 und Fehlerseiten als Karte; Entdecken mit Token-Karten und Leerzustand; Meine Welt mit Seitenkopf, sichtbarem Fehlerkasten und Leerzustand; `/einreise` nur Seitenrahmen (#1254). Unbelegter Satz «Deine gespeicherten Reisen sind davon nicht betroffen» auf der öffentlichen Fehlerseite entfernt. ADR-0233. Gemessen bei 320/390/768/1280/1920 px ohne seitliches Scrollen und ohne zu kleine Bedienflächen. Typprüfung, Lint der geänderten Dateien, Hygiene-Checks und betroffene Tests grün.
- **Etappe 6 (Anmeldung, nur Aussehen) umgesetzt:** Baustein `Statuskarte` für 404, Anmeldung abschliessen, Passwort-Link, kein Zugriff und Konto gelöscht; Callback und Passwort mit `Markenrahmen` (Marke ohne Sitzungsabfrage); `/unauthorized` mit Kopf- und Fusszeile; doppelter Anzeigen-Knopf im Passwortformular entfernt; gemeinsames Eingabefeld auf Touch 44 px über die ganze Höhe, in Weiss-Mint mit einem Fokusrahmen. Logik (Codeaustausch, Weiterleitung, Passwortprüfung, Abmelden) unverändert. `/login` und `/account/security` nur teilweise, Rest nach dem Merge von #1240. ADR-0234. Gemessen bei 320/390/768/1280/1920 px ohne seitliches Scrollen. Typprüfung, Lint der geänderten Dateien, Hygiene-Checks und betroffene Tests grün.
- **Etappe 7 (Admin) umgesetzt:** jede Admin-Seite beginnt mit `Seitenkopf` (Kicker „Administration“ bzw. „Amtliche Quellen“) und hat genau eine `h1`; die Kopfleiste zeigt nur den Ort, Zwischenstufen ohne Seite sind im Pfad kein Link; `role="application"` und `aria-live` am Hauptelement entfernt; Lesebreite für Absätze und Nachweise; Sprachkatalog auf dem Handy als Liste; Fehler, 404 und Laden mit `Statuskarte` und `Ladeplatzhalter`; Admin-Anmeldung und MFA als Karte, Logik unverändert; leere Navigationsgruppe ausgeblendet; Nebentext der Creme-Palette `ink-900` (vorher 4,48:1 auf der Grundfläche, jetzt 6,2:1). Dateien von #1254 unverändert. ADR-0235. Gemessen bei 390/768/1280/1920 px in hell und dunkel ohne seitliches Scrollen, eine `h1` pro Seite. Typprüfung, Lint der geänderten Dateien, Hygiene-Checks und betroffene Tests grün. Hinweis: Eine unbekannte Admin-Adresse zeigt weiter die allgemeine 404 (eigene Route wäre neuer Umfang).
- **Etappe 8 (Workspace vollständig, Schlussmessung) umgesetzt:** 35 Panels, Dialoge und Zustände einzeln geöffnet und bei 320/390/768/1280/1920 px hell und grün gemessen. Behoben: gewählte Option unsichtbar («Direkt bearbeiten» dunkel auf dunkel, gewählter Schritt im Vorher/Nachher weiss), Stopp-Formular ohne Feldrahmen (`var(--color-*)` gibt es nicht), Stopp-Vorschau im grünen Thema ohne lesbare Überschrift, ISO-Daten und «1 Nächte» in Reiseprüfung und Begleiter, «Budget Noch offen», Absätze bis 130 Zeichen, Reiseziel der Unterkunftssuche abgeschnitten, Reiter, Kalendertage, Zusatzfelder und Verbindungszeilen auf Tablets unter 44 px, Datenschutz-Titel bei 280 px zu breit, Nummern der Kartenpins nicht mittig, Kartenwerkzeuge und Pins auf Touch-Tablets zu klein, Hinweistexte und Vorbereitungsbereiche bis 860 px breit. Test `lib/ui/knopf-symbol.test.ts` hält Symbole in `leftIcon`/`rightIcon`. Schlussmessung aller Seiten 280–2560 px und quer, Workspace hell und grün, Admin hell und dunkel: übrig sind nur die einzeilige Gast-Hinweiszeile und die Stellen in Dateien von #1240 und #1254. Typprüfung, Lint der geänderten Dateien, Hygiene-Checks, Production-Build, 147 Testdateien (Reisen, UI, Admin, Begleiter, Änderung) und der Browser-Test der Reiseprüfung grün; den Browser-Test mit `TRIP_AUDIT_UI_URL=http://localhost:3000` starten, weil der Dev-Server Anfragen von `127.0.0.1` als fremde Herkunft blockiert. Demo-Video 390 px. `DESIGN_SYSTEM.md` 6.21, ADR-0236.
- **Abschluss «Perspektivwechsel Erstbesucher» umgesetzt (21.11.2026):** komplexe Reise (drei Reisende, zwei Pässe, Zürich → Lissabon → Porto → Marrakesch) als Gast von der Startseite bis zur fertigen Reise durchgespielt. 20 Textstellen geklärt, nur Text und Darstellung: Hinweise sagen, was Jetnity mit der Angabe tut und in welchem Bereich es weitergeht; «Als Nächstes» nennt den Zielbereich; Route, leere Etappe und «Reise ändern» nennen Ziele ohne Tage; Sperrmeldung der intelligenten Planung verweist auf «Schritt für Schritt»; «Gut organisiert» heisst «Was schon organisiert ist»; zwei Beschriftungen der Einreise-Anzeige (Regeln und Daten unverändert). Liste mit Vorher/Nachher-Bildern im PR, Hürden und offene PO-Entscheide in `docs/UI_UX_ERSTBESUCHER_PERSPEKTIVE_2026-11-21.md`, ADR-0237, `DESIGN_SYSTEM.md` 6.11 und 6.22. Typprüfung, Lint (0 Fehler), Hygiene-Checks, Production-Build, 540 betroffene Tests und fünf Browser-Tests grün. Video des Durchlaufs bei 390 px.
- **PO-Entscheide 21.11.2026:** Hürde G bleibt (Startseite unverändert, Hinweise auf kommende Funktionen bewusst). Hürde F (deutsche Ortsnamen) braucht neuen Umfang (sprachmarkierte Namen im Ortskatalog, Migration) und ist nicht in #1264. A, B, C, D, E, H, I, J kommen nach dem Go für #1264 in einen eigenen PR «Erstbesucher-Funktionen» (zuerst kurzer Plan, dann bauen; höchstens drei offene PRs beachten). Siehe `docs/UI_UX_ERSTBESUCHER_PERSPEKTIVE_2026-11-21.md` und Nachtrag ADR-0237.
- **CI vollständig grün seit Head `aa3c180a7` (21.11., 14/14 inkl. «Auth-Konfiguration gegen config.toml»):** ohne Änderung in #1264; der Dev-BG1-Guard meldet offenbar wieder `current`. Der folgende Befund bleibt als Erklärung der roten Läufe davor stehen.
- **CI «Auth-Konfiguration gegen config.toml» war rot, Ursache ausserhalb dieses PR:** Der Auth-Abgleich selbst stimmt (56/56). Rot macht der anschliessende Schritt «Dev-Guardstatus»: Der Dev-BG1-Guard meldet seit 20.11. ca. 22:55 UTC `unavailable`, weil ein in Dev installierter Wetter-RPC (Arbeit von #1265) eine neue ACL-Abhängigkeit an `authenticated` erzeugt hat (Befund in #1265 und #1254). Behebung liegt in der BG1-/#1265-Spur: Dev-BG1-Reparatur oder die Workflow-Änderung aus #1265. Diese Änderung ist nicht in #1264 übernommen, weil `ci.yml` in den Official-Truth-Tests mit Länge und SHA-256 festgeschrieben ist (`official-truth-aa-revision-probe-1-policy.ts`, `pilot-context.test.ts`); ohne angepasste Festschreibung fällt «Repository verification» (lokal geprüft: 2 Fehler). Danach `main` übernehmen und neu prüfen.
- **Preview von #1264 zeigt auf `/planen` und `/login` «Das hat gerade nicht funktioniert» (PO-Test 21.11., Fehler-ID #3176023129):** Ursache ist die Vercel-Konfiguration, nicht der Code. Die Supabase-Variablen der Preview sind je Git-Branch gebunden; der Branch `cursor/ui-ux-feinschliff-2ba1` hat `NEXT_PUBLIC_SUPABASE_URL` und `NEXT_PUBLIC_SUPABASE_ANON_KEY` nicht, also wirft `lib/supabase/server.ts` beim Rendern «[supabase] NEXT_PUBLIC_SUPABASE_URL oder NEXT_PUBLIC_SUPABASE_ANON_KEY fehlt». Lokal nachgestellt (Production-Build ohne die zwei Variablen): `/planen` und `/login` antworten 500 mit genau dieser Meldung und derselben Fehlerseite; mit den Variablen laden beide. Gleicher Befund früher in `docs/STAY22_REISEKONTEXT_2026-11-11.md`. Die Vercel-Logs bestätigen es (nach PO-Freigabe per Vercel-CLI-Anmeldung gelesen): Deployment `dpl_CMARkZLeZ6JMz5e82wXooeDkyjMe` meldet auf `/planen` und `/reisen` genau diesen Fehler, auf `/account/*` «[proxy] Supabase-ENV fehlt». Behebung ohne Code, am 21.11. ca. 02:50 MEZ: `NEXT_PUBLIC_SUPABASE_URL` (plain) und `NEXT_PUBLIC_SUPABASE_ANON_KEY` (encrypted) unverändert aus dem Dev-QA-Branch `fix/release1260-csp-ki-wetter-logout-cancel-dev-20261120` kopiert, nur Ziel Preview, nur Git-Branch `cursor/ui-ux-feinschliff-2ba1` (Vercel-IDs `ys3KHmJtAdFfjo1B`, `I9SykEAAAcDu2kv0`). Vorher geprüft: URL ist das Dev-Projekt, nicht Production; der Schlüssel hat die Rolle `anon` und gehört zum Dev-Projekt. Rücklesen identisch. Wie bei den übrigen QA-Branches seit dem 13.11. Kein service_role, keine geheimen Schlüssel, nichts an Production, Login/2FA, Preview-Schutz oder Kosten. Rücknahme: die zwei Variablen löschen.
- **Preview selbst geprüft (21.11., Deployment `dpl_wS96sPScz8r6ob6fLq7dZyLDXZbZ`, Head `f7047823a`, Headless-Chromium mit Video):** `/planen`, `/login`, `/reisen` antworten 200. Anmelden: Formular sendet an Supabase Dev, Antwort «E-Mail oder Passwort ist falsch.» für ein nicht vorhandenes Konto; `/account` leitet sauber auf `/login?next=%2Faccount`. Eine erfolgreiche Anmeldung mit echtem Konto und 2FA konnte der Agent nicht selbst machen (kein Dev-Testkonto; Dev hat keinen eigenen SMTP, Bestätigungsmails gehen nur an Team-Adressen) – das prüft der PO mit seinem Dev-Konto. Gastreise Lissabon → Porto → Marrakesch ab Zürich angelegt. Ortsbilder: Lissabon (lokal), Marrakesch (Commons mit Nachweis), Porto neutraler Atlas, weil Wikidata für dessen GeoNames-ID kein lizenziertes Bild liefert (lokal identisch, gewolltes Verhalten). Request-Log des Deployments: 285 Anfragen, kein 5xx. Rest-Konsolenmeldung: das Vercel-Feedback-Werkzeug (`vercel.live`) wird von der Seiten-CSP blockiert, ohne Wirkung auf Jetnity. Der befristete Teilen-Link für die Prüfung wurde danach widerrufen, die Vercel-CLI abgemeldet.
- **Vergleich live ↔ Preview (PO-Auftrag 21.11., «es fehlt sehr viel»):** alle öffentlichen Seiten, Weiterleitungen und alle Reise-Ansichten mit derselben Gastreise, Desktop und Handy; Ursachen über drei lokale Builds mit gleicher Dev-Umgebung getrennt (Live-Code `f0f376fa2`, `main` `4b4e1b7f5`, #1264). Liste: `docs/UI_UX_VERGLEICH_LIVE_PREVIEW_2026-11-21.md`, Screenshots im PR. Ergebnis: Der Feinschliff hatte nur die Ortsbilder oben in Reiseplan und Organisieren entfernt – zurück als Bildvariante des Reisekopfs (ADR-0238, `DESIGN_SYSTEM.md` 6.2). Der Rest: fehlende Anbieter-Einstellungen der Preview (Travelpayouts, OpenWeather, Omio, Google Maps, PrivacyBee nur auf jetnity.com), Dev- statt Production-Daten, Änderungen anderer PRs in `main`, Umstellungen ohne Verlust. Zwei Befunde ausserhalb #1264: (1) die CSP aus #1260 in `main` blockiert Stay22-Hotelergebnisse und das Flug-Widget, Korrektur in #1265 – vor dem nächsten Production-Deploy von `main` nötig; (2) jetnity.com zeigt auf Startseite und `/entdecken` «Reiseideen derzeit nicht verfügbar», weil die CMS-Abfrage in Production scheitert. Typprüfung, Lint, Hygiene-Checks grün; `test:core` 10 346 von 10 378, die 22 Fehlschläge sind die bekannten ohne lokale PostgreSQL-Binaries plus ein Official-Truth-Zeittest, der einzeln dreimal grün ist. Neue Preview `dpl_3kp6QJi1BAVAcUuuvysH3W7Po1hN` mit Ortsbildern bestätigt. Die Detailabschnitte der Etappen stehen wegen der Zeichengrenze des PR-Texts jetzt unverändert in `docs/UI_UX_FEINSCHLIFF_AENDERUNGEN_IM_DETAIL_2026-11-20.md`.
- **`main` mit #1265 übernommen (PO-Auftrag 21.11. nachmittags; #1265 seit 15:24 MEZ live):** Merge von `main` `b533c178a`. Ein Konflikt in `app/(public)/admin/login/page.tsx`: Abmelde-Ziel `ziel="/admin/login"` aus #1265 übernommen, Aussehen aus #1264 behalten. Alle übrigen Dateien aus #1265 (CSP in `next.config.js`, Logout, Bilder/Commons-Wiederholung in `Stadtbild.tsx` und `lib/travel-images/*`, Supabase-Server, Wetter, Mietwagen-Rückfall) sind byte-gleich mit `main`. Seitenliste um `/ui-audit/hotel-discovery` und `/ui-audit/runtime` aus #1265 ergänzt. Lokal: Operating Mode, Typprüfung, Lint, BG1-Alarmtests, Hygiene-Checks und Production-Build grün; lokaler Build sendet `frame-src` mit Stay22 und Flug-Widget, Ortsbilder in Reiseplan und Organisieren weiter da. `test:core`: nur die bekannten Fehlschläge ohne lokale PostgreSQL-Binaries und Zeittests, die einzeln grün sind.
- **Nächster Schritt:** PO-Endtest auf der Preview (Anmelden mit eigenem Dev-Konto inkl. 2FA, Reise anlegen, Ortsbilder), danach PO-Go (Ready/Merge nur durch den Technical Lead). Nach dem Merge von #1240: Login, Anmeldung & Sicherheit und Konto löschen nachziehen. #1254 ist gemergt und `main` übernommen; Einreise (eine `h1` im Workspace) und die neue Admin-Seite `at-50-method` sind nachgezogen.
- **Grenzen:** Keine Datenbank, keine Production, keine neuen Kosten, Login-Logik und 2FA unberührt. `lib/readiness/einreise-laenderpruefer.ts` nicht anfassen; `EinreiseLaenderpruefer.tsx` nur im Aussehen (seit dem Merge von #1254), `OfficialTruthVisitorV3.tsx` unverändert. Höchstens 3 offene PRs. Ready/Merge nur durch den Technical Lead nach PO-Go.

## Aktueller Writer — KI-Reiseänderung Datenverlustschutz 1

19. November 2026. Draft PR #1252, Branch `fix/ki-reiseaenderung-datenverlust-1-20261119`, Issue #1247. Cursor-Agent **Jetnity KI Datenverlustschutz 1**, Generation 1, Session [bc-8bcd33df-ceae-48b0-b81e-ee1de890e6f5](https://cursor.com/agents/bc-8bcd33df-ceae-48b0-b81e-ee1de890e6f5), Modell `grok-4.7-high-fast`. Strukturelle KI-Kürzung behält Planpunkte ungeplant. `punkt_entfernen` neben einer Tages- oder Etappenänderung wird vor dem Apply abgelehnt. Kein Merge, kein Ready. Nächster Schritt: unabhängiger Exact-Head-Review. Handoff: `docs/JETNITY_KI_REISEAENDERUNG_DATENVERLUST_1_HANDOFF_2026-11-19.md`.

## Aktueller Anzeige-Slice — Premium-Kundenanzeige Einreise & Visum

**16. November 2026.** Issue [#1222](https://github.com/Jetnity/jetnity/issues/1222). Nur Kundenanzeige auf dem Branch `cursor/premium-einreise-anzeige-80eb`. Einreise & Visum steht in der Vorbereitung zuerst. Ampel und To-dos kommen ausschliesslich aus bereits bestätigten Evaluationen: Grün nur bei frischer Visumbefreiung `visa_exempt`, Orange nur bei bestätigter Visum- oder ETA-Pflicht mit vorhandenem amtlichen Link, sonst neutral. Unbestätigte Themen sind eine zugeklappte Zeile. `/einreise` nutzt die durchsuchbare Länderauswahl, beschriftet Pass und Ziel getrennt und bündelt unbestätigte Themen in wenige Gruppen. Der Prüfer hängt am bestehenden Besucher-Controller: nur CH→DE wird abgefragt, ein Länder- oder Passwechsel verwirft eine laufende Antwort, und ein abgelaufenes Ergebnis fällt auf neutral zurück. Jede andere Kombination bleibt „Noch nicht bestätigt“. Keine Datenbank, keine Änderung an #1218/#1221, kein Merge, keine Production. Die geschützte Datei `components/readiness/OfficialTruthVisitorV3.tsx` bleibt unverändert. Generische Auskunft ausser CH→DE ist ein benannter Anbinde-Blocker, kein UI-Ersatz.

<!-- OFFICIAL_TRUTH_PRODUCT_V3_CURRENT_BEGIN -->

**12. November 2026 — M04 R41: tatsächlicher Main-Lauf fehlgeschlagen; unmittelbarer Review-Fix in derselben Generation4-Sitzung.** Main ist `4313049c2a8c276f2a63101dda8df996327230e0`, Tree `5a331f1a8846e8dc07a3e0a6de033fcf8da7400f`. #1190 ist gemergt, sein eigener [Push-Lauf 43150141948 / #4117 / Versuch 1](https://github.com/Jetnity/jetnity/actions/runs/43150141948) ist **FAILURE**. M04 erreicht 24 vollständige Prüfgruppen; Gruppe 25 überschreitet das feste 240-Sekunden-Budget beim 64. Start, sechs weitere Gruppen werden nicht ausgeführt. Die übrigen sechs CI-Jobs sind erfolgreich; Core und Aggregate schlagen fehl. Sauberes Cleanup ersetzt die fehlenden Prüfungen nicht. [Vollständige Root-Fehlerevidence](https://github.com/Jetnity/jetnity/pull/1190#issuecomment-6814174877).

**Erster offener Schritt:** [R41 / V31 v3](https://github.com/Jetnity/jetnity/issues/751#issuecomment-6814186404) mit [Phase B1](https://github.com/Jetnity/jetnity/issues/751#issuecomment-6814328565). Tatsächlicher Implementierer bleibt **Jetnity Official Truth V3 Durable Jobs1 — Codex Generation4**, erreichbare ursprüngliche Sitzung `/root/m04_durable_jobs_writer_g4`. Der eng begrenzte Native-Test-Fix lässt genau die beiden unabhängigen Quotenprüfungen auf demselben bestehenden Cluster überlappen. Alle 520 Fixed-Aufrufe, 256 Ledger-Commits, 64 Starts mit echter 65.-Claim-Verweigerung, sämtliche 31 Prüfgruppen, beide R9-Nachweise und die Zeit-/Ressourcengrenzen bleiben verbindlich. Produkt-SQL und alle 17 übrigen M04-Quellen bleiben exakt. Keine gemessene Beschleunigung oder Production-SLO wird vorweggenommen.

[Versionierter Auftrag](official-truth-product-v3/M04_RECOVERY_R41_TASK_V1.md), [Root-Quellreview und Abnahmegrenzen](official-truth-product-v3/M04_RECOVERY_R41_ROOT_REVIEW_V1.md), [vollständige originale PR-/fehlgeschlagene Main-Evidence](official-truth-product-v3/M04_RECOVERY_R41_EVIDENCE_V1.json), [aktueller Handoff](official-truth-product-v3/M04_HANDOFF_V1.md). Dies ist der datierte Vorpublikationsstand des R41-Pakets: unabhängiges Paketreview, eigene frische CI/Preview, Root-Ready/Expected-Head-Merge und eigene tatsächliche Main-/Production-Abnahme bleiben erforderlich. Spätere Ergebnisse stehen im zugeordneten PR und [#751](https://github.com/Jetnity/jetnity/issues/751); kein Selbstattestations-Commit-Zyklus.

**#917 ist sauber administrativ abgelöst und CLOSED / not_planned.** [Abschlussdisposition](https://github.com/Jetnity/jetnity/issues/917#issuecomment-6814301389): OPEN #1162 übernimmt die echte öffentliche CH→DE-Antwort; OPEN #1139 behält die tatsächlichen Ziel-/Autoritäts-/Installationsbedingungen. Der menschliche Run2 ist für die beobachteten Stage1-Funktions-/Konfigurations-/ACL-/Fingerprint-Felder anerkannt. Tatsächliche Ledger-ID und Historienabgleich bleiben unbekannt, Stage2 historisch NOT_ATTEMPTED; der Plattform-STOP bleibt unverändert. Ticketabschluss ist kein Installations- oder Release-PASS. #1142 ist nicht als installiert abgenommen; MA1 verlangt dessen echten Guard. #1131 ist unabhängig **NOT_REQUIRED** und bleibt unberührt.

Alle fünf Schritte einschließlich D1 und erweitertem Pilotfenster sind bereits vom Product Owner genehmigt; keine erneute Freigabe-Rückfrage. Ausschließlich CH→DE hat Priorität, Zieltermin **15. November 2026**. Die AA-Probe ist separat SOURCE_ONLY geprüft, jedoch unveröffentlicht, unarmed / Run0 und nach repariertem Main neu zu binden. Aktuelle Quellenqualifikation, Fenster über den 13. November, tatsächliche D1-/Import-/Cache-/Job-/Update-Verbindungen und gehostete Installation bleiben offen. **Die erste echte öffentliche CH→DE-Antwort ist nicht live.** Production `dpl_FLBpBApGDVwQen2K6YcAJjUqZWJk` ist READY/exakt Main4313049 und beide öffentlichen Aliase sind zugeordnet; das ersetzt keinen fehlenden fachlichen oder CI-Nachweis. Historische R40-PASS-Receipts bleiben datierte Evidence, keine Gates für R41.

<!-- OFFICIAL_TRUTH_PRODUCT_V3_CURRENT_END -->

## Aktueller Fortsetzungsanker — post-merge Fix15 / R11

**08.11.2026: #1155 bleibt offen; tatsächlicher Main-Gate ist rot.** [PR #1156](https://github.com/Jetnity/jetnity/pull/1156) wurde nach vollständigem unabhängigen 4fbe-PASS regulär gemergt. Der neue tatsächliche Main `11423774b2c2c5e84af040b546ad564c2e3850e8` scheitert im Core-Publication-Test; die frühere Freigabe ersetzt diese Prüfung nicht. [Vollständige 114-Evidence](evidence/official-truth-accepted-store-trip-integration-1/11423774-ci-checkpoint.json) und [aktueller TL-Entscheid 6722301930](https://github.com/Jetnity/jetnity/pull/1156#issuecomment-6722301930) sind maßgeblich. Browser 13/13, die drei anderen R10-Suiten, Recovery, Auth, Persisted und Atomic bestehen an 114; insgesamt bleibt CHANGES REQUIRED.

Verbindliche unmittelbare Korrektur ist [Fix15 TASK V1.2 / R11](OFFICIAL_TRUTH_ACCEPTED_STORE_TRIP_INTEGRATION_1_REVIEW_FIX15_TASK_2026-11-08.md), Blob `0113e0436e3c03628d7547fd78caf9f18097fa4e`, auf Branch `fix/official-truth-accepted-store-trip-integration-1-postmerge-20261108`; eingefrorener Aufgaben-Parent `b3bc5ed857b05064ca3b6427748947f46b3f9d82`, Quellbasis 114. Derselbe Autor **Jetnity Official Truth Accepted Store Trip Integration 1 — Codex Generation 1**, Session `/root/accepted_store_trip_integration_writer`, liefert drei begrenzte Fixture-Korrekturen sowie die verpflichtende Aufteilung aller acht unveränderten Runtime-Wrapper in zwei CI-Gruppen. TypeScript-Abdeckung wird ausdrücklich erhalten; Produkt/SQL/Assertions/240s-Einzelfristen bleiben bestehen. Das [Fix15-Manifest](evidence/official-truth-accepted-store-trip-integration-1/native-ci-fix15-manifest.json), [V11-Handoff](OFFICIAL_TRUTH_ACCEPTED_STORE_TRIP_INTEGRATION_1_HANDOFF_2026-11-08.md) und [V11-Matrix](OFFICIAL_TRUTH_ACCEPTED_STORE_TRIP_INTEGRATION_1_ACCEPTANCE_MATRIX_2026-11-08.md) beschreiben den noch nicht ausgeführten Kandidaten.

Der vollständige Code-Quellenreview ist durch Root und beide unabhängigen Fachreviewer ohne offenen Befund abgeschlossen: [Source-only-Entscheid6722653175](https://github.com/Jetnity/jetnity/issues/1155#issuecomment-6722653175). Dies ist kein Typecheck-, Runtime- oder Release-PASS.

**Erster offener Schritt:** abschließender Dokument-/Manifestreview, danach ausschließlich durch Root Veröffentlichung des begrenzten Korrektur-PR und vollständige neue Gates einschließlich beider CI-Matrixgruppen; nach möglichem Merge tatsächliche Main-/Production-Prüfung. Korrektur-PR-Nummer und neuester Head sind live zu ermitteln, nicht aus dem gemergten 1156 abzuleiten. Keine eigenständige Ready-/Merge-Entscheidung, kein günstiger Rerun und kein Folgeslice. SQL_UNAPPLIED / FEATURE_NOT_LIVE sowie #917-Readback-Refusal, #1131-Transport-Hold und sämtliche besonderen Owner-/Source-/Key-/Retention-/Privacy-Gates bleiben unverändert. Alle folgenden älteren Anker sind historische Snapshots.

<!-- ACCEPTED_STORE_TRIP_INTEGRATION_1_CONTINUITY_BEGIN -->
> **08.11.2026 — Fortsetzungsanker für Datenbank und Einreiseanforderungen:**  
> Verbindliches Paket: **Official Truth Accepted Store Trip Integration 1**, [Work #1155](https://github.com/Jetnity/jetnity/issues/1155), [PR #1156](https://github.com/Jetnity/jetnity/pull/1156), Branch `feat/official-truth-accepted-store-trip-integration-1-20261108`. [Versionierter Auftrag](OFFICIAL_TRUTH_ACCEPTED_STORE_TRIP_INTEGRATION_1_TASK_2026-11-08.md) und eingefrorene TL-Entscheidungen R1–R10 gelten gemeinsam. Der [vollständige Author-Handoff](OFFICIAL_TRUTH_ACCEPTED_STORE_TRIP_INTEGRATION_1_HANDOFF_2026-11-08.md) und die [Akzeptanzmatrix](OFFICIAL_TRUTH_ACCEPTED_STORE_TRIP_INTEGRATION_1_ACCEPTANCE_MATRIX_2026-11-08.md) beschreiben die Lieferung; ihre Ausführungsstände sind mit der neuesten Live-Evidence abzugleichen. Unveränderliche Ausgangsbasis: main `e1fe0c696ade9f39b417772b5c065f87530204d6`.
>
> Tatsächlicher Autor: **Jetnity Official Truth Accepted Store Trip Integration 1 — Codex Generation 1**, Session `/root/accepted_store_trip_integration_writer`. ChatGPT / Technical Lead steuert, prüft unabhängig und entscheidet allein über PASS, Ready und Merge. Agenten-Self-Review ist keine TL-Freigabe; jeder neue Head benötigt vollständige neue Gates.
>
> Exakten aktuellen Head, Draft-/Merge-Status, CI, Preview/Production und ersten offenen Schritt aus dem PR, dem dortigen neuesten TL-Checkpoint sowie [kanonischer Continuity #751](https://github.com/Jetnity/jetnity/issues/751) und [Einreise-/Datenbank-Handoff #917](https://github.com/Jetnity/jetnity/issues/917) **live** rekonstruieren. Diese Datei ist ein dauerhafter Einstiegsanker, kein fortgeschriebener Exact-Head-PASS.
>
> Fix9 ist im [vollständigen Autor-Manifest](evidence/official-truth-accepted-store-trip-integration-1/native-ci-fix9-manifest.json) festgehalten: R8 korrigiert die verlustfreie Receipt-/Engine-Referenz und den Acquired-Token-Observer; R9 ändert ausdrücklich nur den Atomic-Aggregatrahmen; R10 verteilt alle bisherigen nativen Familien auf vier verpflichtende Suiten. Der [vollständige a75-CI-Checkpoint](evidence/official-truth-accepted-store-trip-integration-1/a75e709f-ci-checkpoint.json) bleibt historische rote Evidence; [drei gemessene Atomic-Läufe](evidence/official-truth-accepted-store-trip-integration-1/atomic-three-run-measurements.json) begründen die R9-Entscheidung ohne zukünftigen Laufzeiterfolg zu behaupten. Neuer Quellcode-Review ersetzt keine Ausführung: Jeder neue Head benötigt vollständige echte Type-/Native-/Mounted-/CI- und Release-Gates.
>
> Der [vollständige c847-CI-Checkpoint](evidence/official-truth-accepted-store-trip-integration-1/c8478edd-ci-checkpoint.json) hält die neue tatsächliche Ausführung fest: alle vier R10-Suites, R4-Recovery, Persisted und vollständige Atomic-Matrix einschließlich Ressourcenfreigabe bestehen; Core bleibt wegen des Dokument-Locators und einer veralteten statischen Budgeterwartung rot. Nur die ersten zwei Browser-Proofs sind belegt; Hygiene und Build wurden übersprungen. Die [Fix11-Quelldateien](evidence/official-truth-accepted-store-trip-integration-1/native-ci-fix11-manifest.json) korrigieren ausschließlich diese beiden Testbefunde. Ihr neuer Head benötigt sämtliche Gates erneut; der aktuelle Entscheidungsstand steht in den Live-Receipts des PR.
>
> Der [vollständige b5-CI-Checkpoint](evidence/official-truth-accepted-store-trip-integration-1/b5abb399-ci-checkpoint.json) dokumentiert die danach tatsächlich geprüfte Ausführung: Auth, Persisted und Atomic bestehen; Core bleibt bei 8.208 Tests / 8.204 PASS / zwei Fehlern rot. Browser erreicht sieben von dreizehn Stufen und scheitert beim CDP-Bodyzugriff; die Publication-Suite scheitert im semantischen Reproof, dessen innere Ursache das ursprüngliche AggregateError-Log nicht zeigt. Die übrigen drei R10-Suiten und Recovery bestehen; Hygiene und Build bleiben unausgeführt. [Fix12](evidence/official-truth-accepted-store-trip-integration-1/native-ci-fix12-manifest.json) adressiert die genaue Browser-Request-/Body-Beobachtung und die begrenzte native Fehlerdiagnose. Historische Ursachen werden nicht erfunden; unveränderte Assertions und Zeitgrenzen sowie vollständige neue Gates bleiben verbindlich.
>
> Der [vollständige 41c-CI-Checkpoint](evidence/official-truth-accepted-store-trip-integration-1/41c365c4-ci-checkpoint.json) belegt alle vier abgeschlossenen nativen Suiten sowie Persisted, Atomic und Auth; Core bleibt bei 8.208 Tests / 8.205 PASS / einem Browserfehler rot. Der erste Browser-Read protokolliert einen Beobachtungseintrag, aber keinen HTTP-Request; Hygiene und Build wurden übersprungen. [Fix13](evidence/official-truth-accepted-store-trip-integration-1/native-ci-fix13-manifest.json) korrigiert ausschließlich die durch gepinnte Compiler-/Playwright-Quellen belegte Serialisierung des lokalen Abort-Observers. Die ursprüngliche Exception wurde nicht protokolliert; historische b5-Ursachen bleiben offen. Alle Assertions und Zeitgrenzen bleiben erhalten, der neue Head benötigt vollständige neue Gates.
>
> Der [vollständige 557-CI-Checkpoint](evidence/official-truth-accepted-store-trip-integration-1/55707347-ci-checkpoint.json) hält die danach vollständig geprüfte Ausführung fest: Auth, Persisted und Atomic bestanden; Core bleibt bei 8.208 Tests / 8.204 PASS / zwei Fehlern rot. Browser erreicht fünf von dreizehn Stufen und scheitert am zusätzlichen CDP-Bodyzugriff; Native-publication scheitert an der sofortigen Reservierungs-Nullassertion, nachdem semantische Ablehnung, positive Reproof-Kontrolle und unveränderte dauerhafte History/Witness bereits geprüft wurden. Verbliebene Anzahl und konkrete Transportursache sind unbekannt. Die drei anderen nativen Suiten schließen vollständig; Hygiene/Build wurden übersprungen. [Fix14](evidence/official-truth-accepted-store-trip-integration-1/native-ci-fix14-manifest.json) verbindet die Beobachtung tatsächlich vom unveränderten Produkt gelesener Reader-Bytes mit bestätigter normaler Cleanup innerhalb der ursprünglichen semantischen Laufzeit und der zusätzlichen release()-Methodenkorrektur. Keine CDP-Fehlerfallbacks, Dispose-Retries, Produkt-/SQL-/R4- oder Budgetänderungen. V10, tatsächliche neue Ausführung und unabhängige vollständige Gates sind verbindlich; Source-Review ersetzt keinen Runtime-PASS.
>
> Paketgrenze: geschlossene Verbindung von geschützter Akzeptanz und unveränderlicher Datenbankhistorie über frischen tatsächlichen Trip-/Pass-Read zur Workspace-Anzeige; SQL-Kandidat bleibt UNAPPLIED, Provider und Contracts bleiben inaktiv. #917-Readback-Refusal, #1131-Transport-Hold sowie alle besonderen Source-/Owner-/Key-/Retention-/Privacy-/ownerMac-/Aktivierungs-Gates bleiben eigenständig. Kein Retry oder Umweg um abgelehnte Aktionen und kein automatischer Folgeslice.
>
> **Die folgenden älteren Einträge sind historische Snapshots. Sie erteilen keine konkurrierenden Writer-Aufträge und ersetzen keine neuere Live-Evidence.**
<!-- ACCEPTED_STORE_TRIP_INTEGRATION_1_CONTINUITY_END -->

> **04.11.2026 – Trip Maps JS V1, Draft [#1112](https://github.com/Jetnity/jetnity/pull/1112):** Codex ist alleiniger Writer auf `feat/trip-maps-js-v1-20261104`, Baseline main `d2f38f78`. Implementation zur Prüfung; Google Maps bleibt im Code und in der Cloud OFF. Keine Cursor-Session, keine DB-/Auth-/Provider-STOP-Änderung, kein Merge. [Handoff mit Kostenkontrolle und offenen Gates](TRIP_MAPS_JS_V1_HANDOFF_2026-11-04.md).

> **02.11.2026 — Homepage Reiseintelligenz 2:** Root ist alleiniger Writer auf
> `codex/homepage-reiseintelligenz-20261102`, Baseline main `2311260f`.
> Aktueller Auftrag: finaler Auftritt des intelligenten Reisebegleiters ohne „KI“
> in Kundentexten; [Auftrag](HOMEPAGE_REISEINTELLIGENZ_2_TASK_2026-11-02.md) und
> [Prüfstand](HOMEPAGE_REISEINTELLIGENZ_2_EVIDENCE_2026-11-02.md).
> Kein Provider-/Datenbank-/Auth- oder Indexierungs-Gate wird geöffnet.
> Release-Status aus dem aktuellen PR/Deployment verifizieren; ältere Abschnitte
> unten sind historische Snapshots und keine konkurrierenden Writer-Aufträge.

> **01.11.2026 – Orts-/Länderqualität, PR #1103:** Implementierung und Development-Prüfung laufen; Production-Migration/Referenzdatenrefresh noch nicht freigegeben. [Aktueller Prüfstand und nächster Schritt](PLACES_PLANNING_QUALITY_EVIDENCE_2026-11-01.md). Root alleiniger Writer, separate unabhängige Reviews. Dieser Hinweis ist der aktuelle Stand dieses Slices; ältere Einträge bleiben historische Snapshots.

<!-- ACTIVITIES_DESTINATION_FIRST_1_BEGIN -->
## Aktueller Writer — Activities Destination First 1

1. November 2026, Europe/Zurich. PR #1100, branch `codex/activities-destination-first-20261101`. Codex ist alleiniger Writer nach ausdrücklicher Owner-Übergabe (Kommentar 6557791273); Cursor `bc-b961dce1-751e-403e-ade6-52d2c56a648b` gestoppt. TASK V4: sichtbare automatische Zielangebote und Veröffentlichung nach Prüfung autorisiert, umfassende Datenschutzarbeit verschoben. Tatsächliche Ablehnungen und Ausblenden bleiben wirksam; gemeinsame CMP/native Viator Production bleiben aus. 208 fokussierte Tests/Typen/Lint/Build/Hygiene bestanden; lokale Gesamttest-Ausnahmen dokumentiert. Viator Versuch 7 zeigt echte Karten/CHF, 7 Render/0 Klicks/0 HTTP403 insgesamt. GYG 1 TL-Render/1 Klick/1 HTTP403, STOP. Unabhängige Prüfung und Exact-Head-CI/Preview/Releasebewertung stehen bei dieser Revision aus. Handoff: `docs/ACTIVITIES_DESTINATION_FIRST_1_HANDOFF_2026-11-01.md`.
<!-- ACTIVITIES_DESTINATION_FIRST_1_END -->

<!-- U1C_ROUTE_DESIGN_ALIGNMENT_1_BEGIN -->
## Aktueller Writer — UX V1 Route Design Alignment 1

30 October 2026, night Europe/Zurich. Draft PR #1082, branch `feat/ux-v1-u1c-route-design-alignment-1`, tracking #1081. Session `bc-4904589f-a8f0-4106-a65a-507bc53e084a`, read-back name `Jetnity UX V1 Route Design Alignment 1 — Cursor Generation 1`, `originalModelName=grok-4.7-high-fast`. R7 hides the optional Back-to-top control while the visible mobile navigation is in flow. STOP for independent exact-head review. This pointer is not Ready, merge, hosted account acceptance, or #1068. #751 remains the canonical live index. The blocks below stay historical.
<!-- U1C_ROUTE_DESIGN_ALIGNMENT_1_END -->

<!-- R109_ROOT_CONTINUITY_POINTER_BEGIN -->
## Aktueller R109-Checkpoint — fünf Produkt-Lanes akzeptiert

**2026-10-26 16:26:25 UTC; Modus NORMAL.** S/T/A/U/K sind jeweils unabhängig auf tatsächlichem main abgenommen. Akzeptierter Produkt-main: `e070a39dccaa51c4d768a7f9d744821ee50fb0a3`. Der eigene endliche Docs-Abschluss ist bei Erstellung dieses Commits noch offen; seine spätere Abnahme steht in den Live-Receipts.

Aktueller kombinierter [Technical-Lead-Handoff und Continuity-Checkpoint](JETNITY_R109_FINITE_BATCH_CLOSURE_HANDOFF_2026-10-26.md). Zuerst weiterhin den verbindlichen Technical-Lead-/Cursor-Betriebsstandard lesen; danach diesen neuen Handoff, ACTIVE_WORK_STATUS und die Live-Indizes [#751](https://github.com/Jetnity/jetnity/issues/751) / [R109#1026](https://github.com/Jetnity/jetnity/issues/1026) samt neuesten Root-Review-/Merge-/Post-Merge-Receipts.

[Letzte tatsächliche Produkt-Abnahme K](https://github.com/Jetnity/jetnity/pull/1036#issuecomment-6421260513). Die fünf einzelnen FINAL-/POST-PASS-Belege, Originalsessions, verbleibende Phase1-Abhängigkeiten und besonderen PO-Gates sind im neuen Checkpoint zusammengeführt. Geerbte A-P2-KPI-Frische, U-P3-Layout, breiter Dependency-Audit, Viator-Anbieterbedingungen und übrige V1-Gates bleiben sichtbar. Kein Gesamtprodukt-/Launch-PASS.

**Erster offener Schritt dieses Snapshots:** endlicher Root-Docs-PR mit eigenen Exact-Head- und tatsächlichen Main-Gates. Spätere aktuelle Wahrheit gewinnt; #751/#1026 zeigen, wenn dieser Schritt abgeschlossen ist. Alle fünf Produkt-Autoren STOP. Kein sechster Produktauftrag und kein automatischer Folgeslice. Die historischen Inhalte unter diesem Block bleiben unverändert.
<!-- R109_ROOT_CONTINUITY_POINTER_END -->

> **R107 — fünf begrenzte Lanes T → S → D → W → M actual-main abgeschlossen; Stand 25. Oktober 2026, 22:15:20 UTC.** Nach dem [Technical-Lead-/Cursor-Betriebsstandard](JETNITY_TECHNICAL_LEAD_CURSOR_AGENT_OPERATING_STANDARD.md) den [R107-Handoff](JETNITY_R107_FINITE_BATCH_CLOSURE_HANDOFF_2026-10-25.md), den [Continuity-Checkpoint](JETNITY_R107_POST_MERGE_CONTINUITY_CHECKPOINT_2026-10-25.md), [V24 / Live-Index #751](https://github.com/Jetnity/jetnity/issues/751#issuecomment-6404106059) und [Auftrag #1011](https://github.com/Jetnity/jetnity/issues/1011) lesen. Alle fünf Produkt-PRs und Trackings sind abgeschlossen. Root verifizierte Main `b932d15ac99fe4bbb1f3ecc22579e5c2e9c15006`, Tree `503752c1bee097f5bba47487061415730429cc57`, native CI sowie Production und direkte Domain; [M-POST-MERGE-PASS 6404092020](https://github.com/Jetnity/jetnity/pull/1019#issuecomment-6404092020). **Erster noch offener Schritt ist der endliche Dokumentationsabschluss durch Root mit eigenen Docs-Gates; kein automatischer sechster Task.** S bleibt Triage mit 40 vorläufigen P1 und zwei P2 ohne Remediation. Sämtliche besonderen Holds bleiben erhalten. Neuere Live-Receipts bestimmen den tatsächlichen Fortsetzungsstand.

> **R106 — endlicher Arbeitsstand O → A → T (25. Oktober 2026).** Nach dem [Technical-Lead-/Cursor-Betriebsstandard](JETNITY_TECHNICAL_LEAD_CURSOR_AGENT_OPERATING_STANDARD.md) den [R106-Handoff](JETNITY_R106_FINITE_BATCH_CLOSURE_HANDOFF_2026-10-25.md), [Live-Index #751](https://github.com/Jetnity/jetnity/issues/751) und [Auftrag #1003](https://github.com/Jetnity/jetnity/issues/1003) lesen. Dort stehen die getrennten Abnahmestände von O (PR #1007, Tracking #1004), A (PR #1008, Tracking #1005) und T (PR #1009, Tracking #1006) sowie der erste noch offene Schritt. Den späteren Docs-PR und seine eigenen Gates stets live rekonstruieren.
>
> **Kein automatischer vierter Produktauftrag.** Der begrenzte Abschluss erklärt weder diese Produktbereiche insgesamt noch V1 oder Launch für fertig. Bestehende Holds und Sondergates bleiben verbindlich. Ältere datierte Arbeitsstände darunter bleiben unveränderte historische Evidence; dauerhaft gültige Verträge bleiben bestehen. Live-Evidence gewinnt.

> **R105 — genehmigtes Produktpaket A → C → B abgeschlossen (25. Oktober 2026).** Nach dem [Technical-Lead-/Cursor-Betriebsstandard](JETNITY_TECHNICAL_LEAD_CURSOR_AGENT_OPERATING_STANDARD.md) den [aktuellen Abschluss-Handoff und Continuity-Checkpoint](JETNITY_R105_FINITE_BATCH_CLOSURE_HANDOFF_2026-10-25.md) sowie den [kanonischen Live-Index #751](https://github.com/Jetnity/jetnity/issues/751) lesen. A #999/#996, C #1001/#998 und B #1000/#997 sind jeweils regulär gemergt, auf dem tatsächlichen main abgenommen und als Produktarbeit abgeschlossen. Zum Handoff-Snapshot ist der neueste vollständig akzeptierte main `6a9b26b8f2f8671c8c70ee463fcb8ebe44cb2753`; alle ursprünglichen Cursor-Sessions bleiben STOP.
>
> Der zum Snapshot verbleibende Dokumentationsabschluss ist [PR #1002](https://github.com/Jetnity/jetnity/pull/1002). Dessen aktuellen Head, Review-, Merge- und Post-Merge-Stand stets live aus #1002/#751 rekonstruieren. Falls er noch offen ist, zuerst seine eigenen finalen Docs-/CI-/Preview-Gates und anschließend actual-main CI/Production/Domain abnehmen. Falls er bereits vollständig akzeptiert ist, den belegten Abschluss nicht erneut ausführen. **Kein automatischer vierter Produkt-Slice.** Sämtliche besonderen Owner-Gates und HOLD/STOP/PAUSE-Entscheidungen bleiben bestehen.
>
> Der darunter unverändert erhaltene 19:50-Übergang und alle später im Alttext als „current/aktuell“ bezeichneten Blöcke sind ältere datierte Snapshots. Ihre damaligen Pending-/Fehlerstände bleiben historische Evidence; sie sind kein aktueller Writer- oder main-Nachweis. Live-Evidence gewinnt.

> **Aktueller Chat-Übergang R105 — 24. Oktober 2026,19:50 UTC.** Der Product Owner verlangt nach Unterbrechung die sofortige Übergabe. Zuerst [kanonischen Live-Index #751](https://github.com/Jetnity/jetnity/issues/751#issuecomment-6388806885) und [vollständigen R105-Checkpoint](https://github.com/Jetnity/jetnity/blob/docs/r105-chat-transition-2026-10-24-1950z/docs/JETNITY_CHAT_TRANSITION_R105_2026-10-24_1950Z.md) lesen. Letzter Live-Stand: main43124; A#999 gemergt und Post-Merge-Gates geprüft, Abschlusskommentar/#996-Schließung noch offen; C#1001 und B#1000 bleiben Draft und nicht integriert. Exakte Heads, Sessions, verbleibender C-Witness-Fix, noch nicht versandter Integrationsauftrag und alle Holds stehen im Checkpoint. Diese Pointer sind reine Continuity; ältere datierte Absätze bleiben historische Evidence. Live-Evidence gewinnt.

> **Durable startup pointer — Guardian Intelligence Current State 1, 2 October 2026.** Do not infer the current writer, an open pull request, or live `main` from this paragraph. [Issue #751](https://github.com/Jetnity/jetnity/issues/751) is the canonical live Current State and current-writer index. A new chat live-reads `origin/main` and `.jetnity/operating-mode.json`, then #751. `AI_OS_BUILD_HOLD` remains historical evidence unless that fresh mode read shows it. [PR #754](https://github.com/Jetnity/jetnity/pull/754) is the delivery slice for this contract. This paragraph does not assert that #754 stays open or remains the current writer after merge. [Issue #748](https://github.com/Jetnity/jetnity/issues/748) remains the append-only raw MATERIAL inbox. At the delivery read, Chief of Staff direct MATERIAL posting was proven for `COS-20261002-2010-001`, comment `5958412971`, and Technical-Lead receipt `5958628250` classified it `PARTIAL`. Jetnity Guardian direct posting was not yet proven at that read. #751 carries any later proof state. During an active Technical-Lead workflow, re-read live main and live mode, then #751, then only reports #751 still lists as open and newer unread MATERIAL #748 reports after the last processed marker. Do not rescan all of #748. Re-read at a new, resumed, or materially paused chat; immediately after a Cursor agent declares a material slice finished or STOP for Technical-Lead review; immediately after a new material pull-request head that invalidates older Guardian evidence; before Technical-Lead FINAL PASS on a Truth, Security, Auth, database, or release-relevant slice; immediately after merge and post-merge verification, before selecting the next slice; and before a reserved Product-Owner gate when Guardian or Chief of Staff evidence may be relevant. The hourly ChatGPT watch is a backstop, not the canonical handoff. Guardian and Chief of Staff post on a material event, a material new head, or a material risk. A commit with no material change may produce no #748 report. Resolved, STALE and SUPERSEDED reports stay outside that default read. Merged #755 resolved #749 F1 for the binding server-held live/autonomous entry. #741 remains blocked by the remaining #749 P1 findings F2, F3, F5, F7, F8 and F9. The Technical Lead has already updated the #751 body, and that body remains the live index. This slice does not implement #741 and does not remediate the remaining findings. Public repository intelligence contains no personal data. The delivery record is `docs/JETNITY_GUARDIAN_INTELLIGENCE_CURRENT_STATE_1_HANDOFF_2026-10-02.md` and the contract. They are not the live writer index. Later blocks in this file that still say "current" are earlier snapshots. Live evidence wins. Cursor does not Ready or merge and does not start a follow-up slice.

> **Binding Entry Requirements / Official Truth autonomy directive — 2 October 2026.** Read `docs/JETNITY_ENTRY_REQUIREMENTS_OFFICIAL_TRUTH_AUTONOMY_DIRECTIVE_2026-10-02.md`. Jetnity is building its own first-party Entry Requirements / Official Truth system. Missing/stale queries should trigger immediate bounded research from approved official primary sources; visitors must not wait for routine owner storage approval when a freshly verified answer can safely be shown. Owner-only `official-truth-freigeben` is a protected bootstrap, not the permanent operating model. **High-priority target:** owner supervises while Jetnity Copilot Pro autonomously runs and decides the routine Official-Truth pipeline wherever deterministic Jetnity verification proves promotion safe. Model output alone is never the trust proof. Ambiguous/conflicting/stale/gap cases remain blocked/review-needed. Human override and an autonomous-promotion kill switch remain required. Live evidence wins.

> **Historical Product-Owner gate — Official Truth reviewer authority, 2 October 2026; superseded by APPROVE A.** `docs/OFFICIAL_TRUTH_REVIEWER_AUTHORITY_PO_DECISION_PACKET_1_2026-10-02.md` records the decision packet. Issue #739 is now CLOSED / APPROVE A: dedicated `official-truth-freigeben`, V1 minimum role `owner`, current AAL2 and role-grant only; break-glass is not Official Truth authority. Issue #742 / PR #743 are the bounded owner-capability foundation and remain subject to exact-head Technical-Lead merge evidence. This historical paragraph is not a current unresolved gate. The binding autonomy directive above defines the long-term operating model.

> **Current Technical-Lead continuity — post #734, 2 October 2026.** Read `docs/JETNITY_POST_RULE_REVIEW_DECISION_INTENT_CONTINUITY_1_2026-10-02.md` first. At creation current `main` is `1bdc0db95b4ba2a3fb3e473a90ab60a154a8a87b` (Merge #734), post-merge CI `37019452146` is SUCCESS, and exact Production `dpl_5tCXEHdejQw45juz6mK5mofyNH2c` is READY with `aliasError=null`. #733 is CLOSED. No current writer is intentionally started. The next known ungated candidate is a fresh-prechecked reconciliation of the pre-existing #717/#723 vs #731 same-source-composition inconsistency. Reserved Auth/AAL/role/RLS/capability, DB/Production, provider/secret/cost, payment and launch gates remain binding. Live evidence wins.

> **Current chat-transition checkpoint — 2 October 2026, 14:00 Europe/Zurich.** The canonical resume aid is `docs/JETNITY_CHAT_TRANSITION_CHECKPOINT_2026-10-02_1400.md`. At checkpoint creation current `main` is `b6574611ac1bf1935b90d4acf07076dfee93b000` (Merge #731) and exact Vercel Production `dpl_BS4WWKT2hAXBFzMdmbmrwribmRdx` is READY with `aliasError=null`. #730 and #731 are merged. No current writer is intentionally started by this checkpoint. Reconstruct live before acting; live evidence wins. The next known ungated candidate is a fresh-prechecked pure Rule Review Decision Intent contract. Reserved Auth/AAL/role/RLS, DB/Production, provider/secret/cost, payment and launch gates remain binding.

> **Tooling continuity — OpenAI Developers plugin, 2 October 2026.** The Product Owner's ChatGPT environment has the official **OpenAI Developers** plugin installed and enabled. Future Jetnity Technical-Lead chats may use it when relevant for current OpenAI API / Agents SDK guidance, OpenAI development best practices, API troubleshooting, DevDay guidance, and API-key setup guidance. This installation is **not** authorization to create/rotate or expose API keys, store secrets, activate paid/live OpenAI calls, change provider selection, or create material recurring cost; all existing provider/secret/cost/Production gates remain binding. Jetnity's own Official-Truth / Source-Registry / Evidence / Rule-Claim contracts remain canonical; plugin or model output cannot mint Official Truth.

Stand: 2. Oktober 2026
Status: **NORMAL / DRAFT #727 IS THIS DOCS WRITER / POST OFFICIAL-TRUTH CHAIN CONTINUITY 1 / R1 CORRECTION / CURRENT main@8aeed0e576a98de9b1a00644acc11a36e70e1851 IS MERGE #726 / PUBLIC SITE MATCHES THAT DEPLOYMENT / NOINDEX REMAINS / NO PROVIDER SELECTED / NOT A LAUNCH PASS / LIVE-EVIDENCE WINS**

## 0-current. Post Official-Truth chain continuity reconciliation 1

- Arbeitsblock: refresh the canonical startup pointer after the Official-Truth chain through #723. Docs only. Issue #725. Binding task `docs/POST_OFFICIAL_TRUTH_CHAIN_CONTINUITY_1_TASK_2026-10-02.md`. Task seed `69b349d35d0240fbf6e2db6fa9404bb78a42eb5e` is not the review head.
- Branch / PR: `docs/post-official-truth-chain-continuity-1`. Draft [PR #727](https://github.com/Jetnity/jetnity/pull/727). The review head is the branch tip after the delivery commit that adds this status. Re-fetch before review.
- Logical agent **Jetnity post Official Truth chain continuity reconciliation 1**, Generation 1. Session https://cursor.com/agents/bc-8c2330bb-3ff0-4ed1-afc4-7596d9814927. `originalModelName=grok-4.7-high-fast`. Not Auto.
- Status: R1 correction on this Draft. Technical-Lead R1 `5390511598` on `8b39e6638d7146d279bc776f96955b79e2527fe0` is `COMMENTED` and its body names CHANGES REQUIRED. That head is not the review head. No Ready. No merge.
- Machine mode: `NORMAL`. This slice does not edit `.jetnity/operating-mode.json`.
- Current `main` at the R1 fetch: `8aeed0e576a98de9b1a00644acc11a36e70e1851`. This correction merges that SHA and stays 0 behind. Re-fetch before treating a later SHA as current. That SHA is `Merge #726: fingerprint Official Truth Rule review packets`. The earlier pin `146664ac006fc0e79ecbb4d3f77f29cc25c861cf` is Merge #723 and is not current `main`.
- #726 is **MERGED**. Accepted head `b9c5fa632f8a7626b44c8f6cc179a7734f3e84e6`. Technical-Lead FINAL PASS review `5390504658` is `COMMENTED`; the review body names FINAL PASS on that head. Merge is current `main`. Issue #724 is **CLOSED / COMPLETED** at `2026-10-02T09:56:17Z`. `officialTruthRegelReviewPacketFingerprint` identifies review material only. It does not mint Rule truth and it does not accept a Rule Claim. The merge did not activate a model, a network call, a database write, or a provider.
- Post-merge CI `36992642993` on current `main` was re-read before this R1 commit and is **SUCCESS**. Auth job `110792162779` **SUCCESS**. Typecheck, Lint & Build job `110792162380` **SUCCESS**. Those jobs gate `main`, not this branch tip. Vercel commit status **success**, target `https://vercel.com/jetnity-e1b93c82/jetnity-app/7ZJFBq5sfUUXcLHSRCgJuc6PhVpw`. GitHub deployment `6805899006` environment `Production`, status **success**. Its `production_environment` boolean is false. Public `https://jetnity.com/` returned `data-dpl-id="dpl_7ZJFBq5sfUUXcLHSRCgJuc6PhVpw"`, H1 **Deine ganze Reise. Intelligent an einem Ort.**, meta robots `noindex, nofollow`. Public `robots.txt` is `Disallow: /`. `aliasError` was not re-read. This public read is not a launch PASS.
- Earlier delivery read of Merge #723, not current `main`: post-merge push CI `36990191420` **SUCCESS**. Auth job `110784344201` **SUCCESS**. Typecheck, Lint & Build job `110784344094` **SUCCESS**. Vercel target `https://vercel.com/jetnity-e1b93c82/jetnity-app/AJYaEhLU4a5yrqRCxeC7LKdtB4Kq`. GitHub deployment `6805462873`. The public `data-dpl-id="dpl_AJYaEhLU4a5yrqRCxeC7LKdtB4Kq"` read from that delivery is not the live site after #726.
- This session did not read Supabase Production and did not apply a migration. The historical Development-history sentence in the trusted-store section below stays that section's delivery-time record. It is not a new apply claim.
- Merged Official-Truth chain, closed, not active writers. Product order. Merge SHAs are the live `mergeCommit` values. #709's merge clock is earlier than #708's.
  - #702 research request. PR head `51f6bbcf68911245e661e9b950d7cc36f146998b`. Merge `12d0e24b4268b878695f5b67c04cf34588166c51`. Merged `2026-10-01T21:56:44Z`.
  - #703 Candidate batch validator. PR head `2943724f582b45e7de1cb6b9be03e8c3722659cd`. Merge `0e62a532831e0711aad3bde645b239edea674705`. Merged `2026-10-01T22:07:32Z`.
  - #705 source routing. PR head `b9257a92faed2d5b4da9ad7f3727acc823ef6075`. Merge `e32c60e9f9d2bdc9db42c80eba6721e59e5120df`. Merged `2026-10-01T22:39:23Z`.
  - #708 pre-fetch allowlist. PR head `d7b08e300fdfdab4e4b611e654813745bb8fe35a`. Merge `3f4b1bfd5fe545c36fdc689cb0c6204b4287c403`. Merged `2026-10-01T23:36:58Z`.
  - #709 retrieved material receipt. PR head `ae276f21376ea5c1269a0e194e77d3c9f20cf5ce`. Merge `0842f9854a1362e9fc71dfe22f0c49617c122e65`. Merged `2026-10-01T23:12:31Z`.
  - #712 URL candidate validator. PR head `b1c91c8e4fc1ed7275a2a7875b59a447e93e7bd5`. Merge `115fe6ff75bfb122564b70b0c2ccf1f0cb40a8da`. Merged `2026-10-02T00:11:22Z`.
  - #713 Candidate Evidence bridge. PR head `7965bb8f4ac7179431b86864239275f9e21776e8`. Merge `16f3a8d631bb823c9daafc724df67c000dcb5985`. Merged `2026-10-02T00:34:39Z`.
  - #716 accepted Evidence bridge. PR head `60e7571f738e69012135a42ce6ab2c1830df8f2e`. Merge `6b7f92be217bdc5b7463c7699fc2ac585a7a27cf`. Merged `2026-10-02T00:57:52Z`.
  - #717 Rule Candidate bridge. PR head `03b5c3a26a2c83675cc4dbdb54873b17cbb4b92c`. Merge `708a77defa5092e43d5dec991aa09a77e34822db`. Merged `2026-10-02T08:47:02Z`.
  - #721 safe refresh diff. PR head `25d94f72c3fba7ac51ebada291dc5566bf8cf9f4`. Merge `d7ef81197484a58820197c632938e7a5acc00d09`. Merged `2026-10-02T09:11:35Z`.
  - #723 Rule Review Packet. PR head `a836b610d6920de2c7cba9fe122042b7d81504b2`. Merge `146664ac006fc0e79ecbb4d3f77f29cc25c861cf`. Merged `2026-10-02T09:30:37Z`. Not current `main` after #726.
  - #726 Rule Review Packet fingerprint. PR head `b9c5fa632f8a7626b44c8f6cc179a7734f3e84e6`. Merge and current `main` `8aeed0e576a98de9b1a00644acc11a36e70e1851`. Merged `2026-10-02T09:56:16Z`. Review material identity only. No Rule acceptance.
- #719 is **CLOSED / SUPERSEDED / UNMERGED**. Published head `41f24c265d04cd8d56e5a5ff7f1955f4b2969242`. `mergedAt` is null. Closed `2026-10-02T08:49:03Z`. Close comment [5948484032](https://github.com/Jetnity/jetnity/issues/719#issuecomment-5948484032). R1 review `5387397094` is `COMMENTED` and its body names CHANGES REQUIRED on that head. That head must never be merged. #721 is the merged successor.
- OpenAI Developers plugin: installed and enabled in the Product Owner's ChatGPT environment. Use for current OpenAI API / Agents SDK guidance does not authorize keys, secrets, paid or live calls, provider selection, or material recurring cost. Jetnity Official Truth contracts remain canonical. Plugin or model output cannot mint Official Truth.
- `requirementsProviderAus()` in `lib/readiness/provider.ts` returns `null`. `git diff origin/main -- lib/readiness/provider.ts` is empty. No provider is selected or activated.
- Latest #294 comment [5937384129](https://github.com/Jetnity/jetnity/issues/294#issuecomment-5937384129), `2026-10-01T18:01:37Z`: IATA Timatic **RESPONSE RECEIVED / NOT SELECTED NOW / LOWER-COMMITMENT OPTION INVITED IF AVAILABLE**; Sherpa **RESPONSE RECEIVED / NOT SELECTED NOW / OUTGOING FOLLOW-UP PAUSED**; first-party Official Truth remains the approved strategy. No contract, credential, Terms/DPA acceptance beyond the earlier enquiry, API call, spend, adapter or Production change is authorized by that comment. This reconciliation did not read a mailbox and did not send a follow-up. The earlier intake [5936988554](https://github.com/Jetnity/jetnity/issues/294#issuecomment-5936988554) is not the current selection state.
- #395 remains **OPEN / WAITING FOR KAYAK RESPONSE**. Latest comment [5908413693](https://github.com/Jetnity/jetnity/issues/395#issuecomment-5908413693). No newer comment. The #294 decision does not select KAYAK and does not close #395.
- #585 remains deferred at [5874769319](https://github.com/Jetnity/jetnity/issues/585#issuecomment-5874769319). No newer comment. Do not hand-edit PrivacyBee.
- #626 remains **OPEN / BLOCKED** / `reopened`. Latest comment [5908548520](https://github.com/Jetnity/jetnity/issues/626#issuecomment-5908548520). No newer comment. Temporary operator permission: **NOT established**. Three genuine producer-owned events: **NOT STARTED**. Authenticated populated erasure: **NOT RUN**. Do not retry, reformulate, delegate or route around the blocked privileged role operation.
- #440 remains **OPEN**. Its only comment [5913367968](https://github.com/Jetnity/jetnity/issues/440#issuecomment-5913367968) is a 30 September new-chat anchor that names then-active #642/#644. Those pulls later merged. The comment does not assign a current writer. Special Product-Owner gates remain. Generic continuation is not approval for a special gate.
- Open issues re-read at R1: #725, #626, #585, #440, #395, #294, #236, #20. #724 is **CLOSED / COMPLETED**. Latest comments on #626, #395, #585, #294 and #440 are unchanged from the earlier read: `5908548520`, `5908413693`, `5874769319`, `5937384129`, `5913367968`.
- Open pull requests re-read at R1: this Draft #727; historical #52, #50, #40, #39 and #28. #726 is merged and is not an open Draft. The historical drafts are not current writers.
- The earlier delivery text that called #726 an open Draft at `b9c5fa632f8a7626b44c8f6cc179a7734f3e84e6` was true before R1. R1 records that head as the accepted head of the merge. It is not an open writer.
- #683 later merged at `9c494110196a2877f6eba3babe7cf5ae7c00acf1` (`2026-10-01T18:17:59Z`) and is not an open writer. #671 later merged at `4379eeede564fcf387dee9d8178bcafcf6692586` and is not an open writer.
- `package.json` pins `next` **16.3.8**. This slice does not change it. Preflight 3 remains the last accepted A–O release-readiness reassessment. This slice does not rewrite that report.
- Finding 5.2, Release Gate G, launch, provider selection and reserved Production gates stay open. Prelaunch/`noindex` remains. This reconciliation is not a launch PASS.
- R1-F2 updates only the current top block of `JETNITY_HANDOFF.md` so it matches this status. Historical sections below that block stay intact. Live evidence wins over those older sections. The earlier sentence that the handoff was outside the allowlist was true before this correction.
- Read first: this section, then `docs/POST_OFFICIAL_TRUTH_CHAIN_CONTINUITY_1_HANDOFF_2026-10-02.md`, then `docs/POST_OFFICIAL_TRUTH_CHAIN_CONTINUITY_1_REPORT_2026-10-02.md`.
- R1 local gates, rerun on this correction tree before the R1 commit: `git diff --check` pass; `check:operating-mode` PASS; typecheck pass; lint 0 errors and 148 pre-existing warnings; `npm test` 4381 pass / 0 fail across 756 suites. The count is higher than the first delivery because #726's fingerprint proofs are now on this branch through the main merge. No remote database was contacted. `check:api-schutz`, `check:schema-bezug`, `check:dead`, `check:exports`, `check:deps` and the production build pass. Schema reference still lists the same three LOCAL/UNAPPLIED RPCs. `auth:pruefen` was not run locally because it needs repository secrets. Exact-head GitHub CI, Auth and Vercel for this branch tip exist only after the push.
- Local gates on the first delivery tree, before that delivery commit: `git diff --check` pass; `check:operating-mode` PASS; typecheck pass; lint 0 errors and 148 pre-existing warnings; `npm test` 4371 pass / 0 fail across 755 suites after a local PostgreSQL 16.15 install. The first `npm test` failed 2 tests only because `/usr/lib/postgresql/16/bin/initdb` was absent. Those two tests are the existing throwaway source-catalog and trusted-store proofs. No remote database was contacted. The package install created a local cluster and `policy-rc.d` denied starting it. `check:api-schutz`, `check:schema-bezug`, `check:dead`, `check:exports`, `check:deps` and the production build pass. Schema reference still lists `admin_account_counts_v1`, `official_truth_source_catalog_v1` and `official_truth_store_accepted_v1` as LOCAL/UNAPPLIED. This slice added no RPC. `auth:pruefen` was not run locally because it needs repository secrets.
- Exact next step: independent main-chat Technical-Lead review of the exact branch tip. Cursor does not Ready or merge and does not start a follow-up slice.

The trusted-store section below is the previous continuity snapshot. Its Draft #683 sentence was true when written. #683 later merged at `9c494110196a2877f6eba3babe7cf5ae7c00acf1`. That section is not the current writer.

## 0-historical. Official Truth trusted accepted-store writer 1 — superseded as the current pointer

- Historical pointer, not the live writer: `docs/OFFICIAL_TRUTH_TRUSTED_STORE_WRITER_1_HANDOFF_2026-10-01.md`, then `docs/OFFICIAL_TRUTH_TRUSTED_STORE_WRITER_1_REPORT_2026-10-01.md`. Issue #682. [PR #683](https://github.com/Jetnity/jetnity/pull/683) later merged at `9c494110196a2877f6eba3babe7cf5ae7c00acf1`. Branch `feat/official-truth-trusted-store-writer-1`. The Draft #683 sentence below was true when written.
- Logical agent **Jetnity Official Truth trusted accepted-store writer 1**, Generation 1. Session https://cursor.com/agents/bc-9f6575c9-7aa3-4b97-b0a4-4ff4db26f877. `originalModelName=grok-4.7-high-fast`. Not Auto.
- Machine mode: `NORMAL`. This slice does not edit `.jetnity/operating-mode.json`.
- Baseline: `main@7c3dc2835622355d3dd8f5fb9efa4b3e63899b9e`. Re-fetch before treating a later SHA as current. The post-premium pin `63af11cda231b26ada4717d29b78fc7f9ab4d828` and Draft #671 are not the live writer.
- The writer is dormant. It stores only Evidence accepted by `evidenceKandidatAkzeptieren` and Rule Claims returned by `regelKandidatAkzeptieren`, through one server-only RPC. `accepted_evidence` persists only lifecycle `accepted` and validation `valid`. `check:schema-bezug` lists `official_truth_store_accepted_v1` as LOCAL/UNAPPLIED. No direct `private.official_*` grant. No import. No source-catalog seed. `requirementsProviderAus()` stays `null`.
- Technical-Lead R1 review `5383176732` on `7eff82b7bc3fee950dc85f4525e6f57b152f1c13` is corrected on this tip. That head's CI, Auth and Vercel Preview are historical. The next review is independent and exact-head.
- Canonical migration `supabase/migrations/20261001180549_official_truth_trusted_store_writer_1.sql`. Original CLI filename `20261001171111` is historical. SHA-256 `8b9a47f42ac9d2fcef62775a8a824c2e79abc86f583ebeea5a5ece56f7a93df4` is unchanged. Development has this gateway exactly once. Production is not touched. Do not apply it again.
- Exact-head GitHub CI, Auth and Vercel Preview belong to the pushed tip. This status does not embed a run id.
- Cursor does not Ready or merge and does not start a follow-up slice.

The post-premium section below is the previous continuity snapshot. Its Draft #671 sentence is not the current writer.

## 0-historical. Post-premium parallel continuity — superseded as the current pointer

#671 later merged at `4379eeede564fcf387dee9d8178bcafcf6692586`. The Draft #671 sentences in this section were true when written. The current pointer is the post Official-Truth chain section at the top of this file. The trusted-store section immediately above is the previous pointer.

- Historical pointer, not the live writer: `docs/POST_PREMIUM_PARALLEL_CONTINUITY_RECONCILIATION_1_HANDOFF_2026-10-01.md`, then `docs/POST_PREMIUM_PARALLEL_CONTINUITY_RECONCILIATION_1_REPORT_2026-10-01.md`. Issue #670. Draft [PR #671](https://github.com/Jetnity/jetnity/pull/671), branch `docs/post-premium-parallel-continuity-reconciliation-1`. This branch is not current `main`. Do not invent a merge SHA for #671.
- Logical agent **Jetnity post-premium parallel continuity reconciliation 1**, Generation 1. Session https://cursor.com/agents/bc-bd487a26-e9ad-4d28-9f9f-c03a9e1ca052. `originalModelName=grok-4.7-high-fast`. Not Auto.
- Machine mode: `NORMAL`. This slice does not edit `.jetnity/operating-mode.json`.
- Re-fetch before treating any later SHA as current. Pre-edit `git fetch origin main` in this session: `origin/main` `63af11cda231b26ada4717d29b78fc7f9ab4d828`, merge-base the same SHA, 0 ahead / 0 behind versus that pin. That SHA is `Merge #665: structure Vorbereitung premium workspace`.
- Closed historical integrations, not active writers: #653 merge `8571db776bb58042a8107e341052a36cbbe9a50c`; #657 merge `a2685812022258610e0cf34d926695b7067e55df`; #655 merge `1ea6ddd03a290683d3d787823621c535a611a90f`; #659 merge `c9bc71f450f445d0e6991d5d32bc01ffe9060f86`; #661 merge `2530020dbc6797b17d64c064ca5474cf90804272`; #669 merge `1930e61a0a409b83bd18b99e21939a89f73bbbd6`; #663 merge `85d730993148b058a2dd3acd19947c025bdcf7f7`; #667 merge `133c47da00930c0ae0d18bac7c494aca3adbe36e`; #665 accepted head `58ffb5a983cfc0045577c719c46d0d435d3ef476`, Technical-Lead FINAL PASS review `5373607058` (`COMMENTED` in the GitHub review API; the review body names FINAL PASS), merge and current `main` `63af11cda231b26ada4717d29b78fc7f9ab4d828`.
- The most recent closed runtime writer was **Jetnity Preparation premium experience 5**, Generation 1, session `bc-37a6cdc4-88dd-4132-8c15-08cda875f94a`, `originalModelName=grok-4.7-high-fast`. Do not restart it. R1 on `db42f6db571574896551b75905904d4ec07f709a` removed that writer's global status edit and deferred this reconciliation.
- Post-merge push CI `36797445609`: **SUCCESS** on `63af11cda231b26ada4717d29b78fc7f9ab4d828`. Re-read in this session. Auth job `110164026136` **SUCCESS**. Typecheck, Lint & Build job `110164025983` **SUCCESS**.
- Vercel commit status on that SHA: **success**, target `https://vercel.com/jetnity-e1b93c82/jetnity-app/5qgrb4KHYxcXypWMb1YA224tuk3z`. GitHub deployment `6773360434` environment `Production`, status **success**. The deployment object's `production_environment` boolean is false and its payload is empty. This session does not treat that boolean as an alias inventory. Public `https://jetnity.com/` returned `data-dpl-id="dpl_5qgrb4KHYxcXypWMb1YA224tuk3z"`, H1 **Deine ganze Reise. Intelligent an einem Ort.**, meta robots `noindex, nofollow`, four `/brand/jetnity-logo.png` references, `/icon.png` and `/apple-icon.png`. Public `robots.txt` is `Disallow: /`. Public `/brand/jetnity-logo.png`, `/icon.png` and `/apple-icon.png` returned HTTP 200 `image/png`. `aliasError` was not re-read from the Vercel API. The Vercel dashboard was not opened. This public read is not a launch PASS, not an indexing change, and not a runtime re-test of Trip Workspace, `/planen`, Reiseplan, Organisieren or Vorbereitung.
- `package.json` pins `next` **16.3.8**. No dependency change in this slice. Preflight 3 remains the last accepted A–O release-readiness reassessment. Its delivery-time `16.3.3` pin is historical after #655. This slice does not rewrite that report.
- Integrated from the merged sequence, without a new capability claim: premium homepage and official Jetnity brand assets; Trip Workspace four-mode IA plus the premium cross-device cockpit; `/planen` as the premium unified creation entry; Reiseplan refined for long trips and mobile; Organisieren as a connected domain workspace; Vorbereitung as a structured readiness workspace. Phone-first quality remains binding. Tablet, laptop and desktop remain first-class. These merges do not authorize fake prices, availability, provider truth or official entry truth.
- No active product or runtime writer exists after the #665 closure. Open pull requests besides this Draft are historical #52, #50, #40, #39 and #28. They are not current writers. Open issues re-read here: #670, #440, #626, #294, #395, #585, #236, #20. Issue #645 is **CLOSED** since `2026-09-30T15:55:16Z`. While Draft #671 is open, this docs reconciliation is the only new bounded writer. After it closes, run a fresh Binding Slice Precheck on the then-current live state. Only then may the Technical Lead choose a genuinely justified ungated bounded slice. This slice selects no runtime follow-up.
- #626 remains **OPEN / BLOCKED** / `reopened`. Latest comment re-read here: [5908548520](https://github.com/Jetnity/jetnity/issues/626#issuecomment-5908548520). No newer material comment. Temporary operator permission: **NOT established**. Three genuine producer-owned events: **NOT STARTED**. Authenticated populated erasure: **NOT RUN**. Do not retry, reformulate, delegate or route around the blocked privileged role operation.
- Sherpa: **RESPONSE RECEIVED / PRODUCT-OWNER CONSIDERATION / OUTGOING FOLLOW-UP PAUSED**. Pause [5888940598](https://github.com/Jetnity/jetnity/issues/294#issuecomment-5888940598). Inbox restatement [5908419844](https://github.com/Jetnity/jetnity/issues/294#issuecomment-5908419844) is the latest #294 comment. KAYAK **WAITING FOR KAYAK RESPONSE**: latest [5908413693](https://github.com/Jetnity/jetnity/issues/395#issuecomment-5908413693). IATA **WAITING FOR RESPONSE**: same latest #294 comment `5908419844`. This reconciliation did not read a mailbox and did not send a follow-up.
- #585 remains deferred at [5874769319](https://github.com/Jetnity/jetnity/issues/585#issuecomment-5874769319). No newer comment. Do not hand-edit PrivacyBee and do not turn it into a current implementation task.
- Special Product-Owner gates remain: Production or destructive database and Production identity/security mutations; major Auth/MFA/AAL/RLS changes; sensitive passport/MRZ/biometric/health persistence; real provider secrets, terms, paid or live calls or activation; payments; public indexing, public launch and app-store live; new material recurring cost outside existing budget governance; PITR/restore purchase or rehearsal where separately gated. Generic continuation is not approval for a special gate.
- Finding 5.2, Release Gate G, launch, provider selection and reserved Production gates stay open. This reconciliation is not a launch PASS.
- Cursor does not Ready or merge and does not start a follow-up slice.

The Post-Homepage/Logo section below is the previous continuity snapshot. Its Draft #653 sentence was true when written. #653 later merged at `8571db776bb58042a8107e341052a36cbbe9a50c`. That section is not the current writer.

## 0-historical. Post-Homepage/Logo continuity — superseded as the current pointer

Historical snapshot. #653 later merged at `8571db776bb58042a8107e341052a36cbbe9a50c`. The Draft #653 sentences below were true when written.

- Current pointer: `docs/POST_HOMEPAGE_LOGO_CONTINUITY_RECONCILIATION_1_HANDOFF_2026-09-30.md`, then `docs/POST_HOMEPAGE_LOGO_CONTINUITY_RECONCILIATION_1_REPORT_2026-09-30.md`. Issue #652. Draft [PR #653](https://github.com/Jetnity/jetnity/pull/653), branch `docs/post-homepage-logo-continuity-reconciliation-1`. This branch is not current `main`. Do not invent a merge SHA for #653.
- Logical agent **Jetnity post-Homepage/Logo continuity reconciliation 1**, Generation 1. Session https://cursor.com/agents/bc-e1991970-36f6-46c7-9e5d-6c385c8e70ef. `originalModelName=grok-4.7-high-fast`. Not Auto.
- Machine mode: `NORMAL`. This slice does not edit `.jetnity/operating-mode.json`.
- [PR #649](https://github.com/Jetnity/jetnity/pull/649) / Issue #648: **CLOSED / MERGED**. Accepted head `e076f20839c8e793a748299729a930f547dba33d`. Technical-Lead FINAL PASS review `5369643181` (`COMMENTED` in the GitHub review API; the review body names FINAL PASS). Merge `7f2dcdbc211d32a0affa323fba822521535e7bb9`. Post-merge push CI `36750865483` **SUCCESS** on that SHA. GitHub Production deployment `6765731557` **success**. Vercel inspector `dpl_71bRNF7Rm2MkvyJaU3JQiBQyzfuY`. Issue #648 has no later closure comment. That deployment is not the live Production after #651. The #649 review records that the Search/AI/entity/truth architecture from #644 was preserved.
- [PR #651](https://github.com/Jetnity/jetnity/pull/651) / Issue #650: **CLOSED / MERGED / POST-MERGE VERIFIED**. Accepted head `bdbbd0286296a0d87c3718d5d06865051626df0c`. Technical-Lead FINAL PASS review `5370352311` (`COMMENTED` in the GitHub review API; the review body names FINAL PASS). Merge and current `main`: `b5534340b0535402ffbe223f3687744e465c11b9`. Closure [5917424313](https://github.com/Jetnity/jetnity/issues/650#issuecomment-5917424313). Re-fetch before treating any later SHA as current.
- Post-merge push CI `36758986306`: **SUCCESS** on that merge SHA. Re-read in this session. Auth configuration and Typecheck, Lint & Build both passed.
- Vercel Production `dpl_5yh4KNcckHse86VmHQtSx3ggLDwf`: GitHub Production deployment `6767103412` **success** on that SHA. Vercel commit status target `https://vercel.com/jetnity-e1b93c82/jetnity-app/5yh4KNcckHse86VmHQtSx3ggLDwf`. This session re-read public `https://jetnity.com/` and found `data-dpl-id="dpl_5yh4KNcckHse86VmHQtSx3ggLDwf"`, H1 **Deine ganze Reise. Intelligent an einem Ort.**, canonical `https://jetnity.com/`, one JSON-LD script with Organization, WebSite and SoftwareApplication, `Produktvorschau`, **Übersicht / Reiseplan / Organisieren / Vorbereitung**, `Was heute gilt`, a native `details` disclosure, four `/brand/jetnity-logo.png` references, and `noindex, nofollow`. Public `https://jetnity.com/brand/jetnity-logo.png` returned HTTP 200 `image/png`. Public `robots.txt` is `Disallow: /`. The premium homepage and the official logo are live together. This public read is not a launch PASS and not an indexing change. This session did not re-open the Vercel dashboard and did not re-test Trip Workspace runtime.
- No active runtime or product writer exists after the #651 closure. Open pull requests besides this Draft are historical #52, #50, #40, #39 and #28. They are not current writers. [PR #647](https://github.com/Jetnity/jetnity/pull/647) later merged at `5ed4a9e3abb5a2920cee21359f5efb703a090a72`. While Draft #653 is open, this docs reconciliation is the only new bounded writer. After it closes, do not auto-start a runtime slice. The next rule is a fresh Binding Slice Precheck on the then-current live state. Only then may the Technical Lead choose a new bounded runtime or product slice if one is genuinely justified and ungated.
- #626 remains **OPEN / BLOCKED** / `reopened`. Latest comment re-read here: [5908548520](https://github.com/Jetnity/jetnity/issues/626#issuecomment-5908548520). Temporary operator permission: **NOT established**. Three genuine producer events: **NOT STARTED**. Authenticated populated erasure: **NOT RUN**. Do not retry, reformulate, delegate or route around the blocked privileged role operation.
- Sherpa: response received / Product Owner consideration / outgoing follow-up paused. Pause [5888940598](https://github.com/Jetnity/jetnity/issues/294#issuecomment-5888940598). Alternatives note `5889155160` selects nothing. Inbox restatement [5908419844](https://github.com/Jetnity/jetnity/issues/294#issuecomment-5908419844). KAYAK waiting: inbox [5908413693](https://github.com/Jetnity/jetnity/issues/395#issuecomment-5908413693); send record `5869751056`. IATA waiting: same inbox comment `5908419844`; send record `5875963553`. This reconciliation did not read a mailbox.
- #585 remains deferred at [5874769319](https://github.com/Jetnity/jetnity/issues/585#issuecomment-5874769319). Do not hand-edit PrivacyBee.
- Preflight 3 remains the last accepted A–O release-readiness reassessment. This slice does not replace that map and does not select a Next.js patch. No dependency change here.
- Finding 5.2, Release Gate G, launch, provider selection and reserved Production gates stay open. This reconciliation is not a launch PASS.
- Cursor does not Ready or merge and does not start a follow-up slice.

The Post-Trip/Homepage section below is the historical continuity snapshot. Its Draft #647 sentence was true when written. #647 later merged at `5ed4a9e3abb5a2920cee21359f5efb703a090a72`. Issue #645 later closed on 30 September 2026 at `2026-09-30T15:55:16Z`; the sentence below that it stays open was true when written. That section is not the current writer.

## 0-historical. Post-Trip/Homepage continuity — superseded as the current pointer

- Current pointer: `docs/POST_TRIP_HOMEPAGE_CONTINUITY_RECONCILIATION_1_HANDOFF_2026-09-30.md`, then `docs/POST_TRIP_HOMEPAGE_CONTINUITY_RECONCILIATION_1_REPORT_2026-09-30.md`. Issue #646. Draft [PR #647](https://github.com/Jetnity/jetnity/pull/647), branch `docs/post-trip-homepage-continuity-reconciliation-1`. This branch is not current `main`. Do not invent a merge SHA for #647.
- Logical agent **Jetnity post-Trip/Homepage continuity reconciliation 1**, Generation 1. Session https://cursor.com/agents/bc-5ac8a797-2e4f-4dab-9e94-283f79026824. `originalModelName=grok-4.7-high-fast`. Not Auto.
- Machine mode: `NORMAL`. This slice does not edit `.jetnity/operating-mode.json`.
- [PR #642](https://github.com/Jetnity/jetnity/pull/642) / Issue #641: **CLOSED / MERGED**. Accepted head `fd2dab1ae962904ce7b4875a128417692f44bbfb`. Technical-Lead FINAL PASS review `5367949643`. Merge `c1eae921a37db1d1f661af4b5d58139d3dc752ec`. Closure [5913833256](https://github.com/Jetnity/jetnity/issues/641#issuecomment-5913833256). Trip Workspace four-mode IA is integrated: Übersicht, Reiseplan, Organisieren, Vorbereitung. That closure's Production deployment `dpl_41zDag1nzv8WfkindLKUYFrgYDvc` was the then-current Production. It is not the live Production after #644.
- [PR #644](https://github.com/Jetnity/jetnity/pull/644) / Issue #643: **CLOSED / MERGED / POST-MERGE VERIFIED**. Accepted head `4da31b9b52f9b71f52272179b4a07d60b6e25c59`. Technical-Lead FINAL PASS review `5368332024`. Merge and current `main`: `e59d204ff40961aaa03fddbf06d63d0f1fc20cc8`. Closure [5914399970](https://github.com/Jetnity/jetnity/issues/643#issuecomment-5914399970). Re-fetch before treating any later SHA as current.
- Post-merge push CI `36736124249`: **SUCCESS** on that merge SHA. Re-read in this session.
- Vercel Production `dpl_7cgh1NSnBHGuRNJPXmY6CS87WDDz`: GitHub Production deployment `6763178773` **success** on that SHA. This session re-read public `https://jetnity.com/` and found `data-dpl-id="dpl_7cgh1NSnBHGuRNJPXmY6CS87WDDz"`, H1 **Deine ganze Reise. Intelligent an einem Ort.**, the visible definition, **Übersicht / Reiseplan / Organisieren / Vorbereitung**, `Produktvorschau`, JSON-LD, and `noindex, nofollow`. Public `robots.txt` is `Disallow: /`. The final homepage is live. This public read is not a launch PASS and not an indexing change. This session did not re-open the Vercel dashboard.
- No active runtime or product writer exists after the #644 closure. Open pull requests besides this Draft are historical #52, #50, #40, #39 and #28. They are not current writers. While Draft #647 is open, this docs reconciliation is the only new bounded writer. After it closes, do not auto-start a runtime slice. The next rule is a fresh Binding Slice Precheck on the then-current live state. Only then may the Technical Lead choose a new bounded runtime or product slice if one is genuinely justified and ungated.
- [Issue #645](https://github.com/Jetnity/jetnity/issues/645) stays open as transition history. Latest update [5914404408](https://github.com/Jetnity/jetnity/issues/645#issuecomment-5914404408) records both writers closed. Do not treat its title as a live writer assignment.
- #626 remains **OPEN / BLOCKED** / `reopened`. Latest comment re-read here: [5908548520](https://github.com/Jetnity/jetnity/issues/626#issuecomment-5908548520). Temporary operator permission: **NOT established**. Three genuine producer events: **NOT STARTED**. Authenticated populated erasure: **NOT RUN**. Do not retry, reformulate, delegate or route around the blocked privileged role operation.
- Sherpa: response received / Product Owner consideration / outgoing follow-up paused. Pause [5888940598](https://github.com/Jetnity/jetnity/issues/294#issuecomment-5888940598). Alternatives note `5889155160` selects nothing. Inbox restatement [5908419844](https://github.com/Jetnity/jetnity/issues/294#issuecomment-5908419844). KAYAK waiting: inbox [5908413693](https://github.com/Jetnity/jetnity/issues/395#issuecomment-5908413693); send record `5869751056`. IATA waiting: same inbox comment `5908419844`; send record `5875963553`. This reconciliation did not read a mailbox.
- #585 remains deferred at [5874769319](https://github.com/Jetnity/jetnity/issues/585#issuecomment-5874769319). Do not hand-edit PrivacyBee.
- Preflight 3 remains the last accepted A–O release-readiness reassessment. This slice does not replace that map and does not select a Next.js patch. `package.json` still pins `next` to `16.3.3`. No dependency change here.
- Finding 5.2, Release Gate G, launch, provider selection and reserved Production gates stay open. This reconciliation is not a launch PASS.
- Cursor does not Ready or merge and does not start a follow-up slice.

The Preflight 3 section below is the historical continuity snapshot. Its Draft #634 sentence was true when written. #634 later merged at `b42d1ce1ee52fcb02a58acd269b10c121f906213`. That section is not the current writer.

## 0-historical. Accepted Preflight 3 — superseded as the current pointer

- Current pointer: `docs/POST_PREFLIGHT_3_CONTINUITY_CLEANUP_1_HANDOFF_2026-09-30.md`, then `docs/V1_RELEASE_READINESS_PREFLIGHT_3_REPORT_2026-09-30.md` and `docs/V1_RELEASE_READINESS_PREFLIGHT_3_HANDOFF_2026-09-30.md`. The report and handoff keep their delivery-time Draft wording. Closure receipt [5901241670](https://github.com/Jetnity/jetnity/pull/632#issuecomment-5901241670) is the post-merge successor. Do not edit those delivery files to pretend they were written after the merge.
- [PR #632](https://github.com/Jetnity/jetnity/pull/632) is **MERGED / POST-MERGE VERIFIED / CLOSED**. Issue #631 is **CLOSED**. Accepted head `a494ddc3717e0b5c5b601d44ef026fe02b4d6fdb`. Technical-Lead FINAL PASS review `5359844130`. Merge and current `main` at this reconstruction: `949eced2d2bbd3c10054a7c8e0357a8211df4f6b`. Post-merge CI `36646933749` **SUCCESS** on that SHA. Re-fetch before treating any later SHA as current. Do not redispatch session `bc-bc5cfa85-7a5c-4208-9aee-ba9c0256d2e2`.
- Closure receipt `5901241670` records Vercel Production `dpl_C6BP9K4jobWWLGFnHN2Ex35EfgDN` READY on that merge SHA, with `jetnity.com` among the aliases. This continuity session re-read public `https://jetnity.com/` HTML and found `data-dpl-id="dpl_C6BP9K4jobWWLGFnHN2Ex35EfgDN"`. That public read is not a launch PASS. This session did not re-open the Vercel dashboard.
- No active runtime or product writer exists after the #632 closure. While Draft [PR #634](https://github.com/Jetnity/jetnity/pull/634) is open, the only new bounded writer is this docs continuity cleanup, logical agent **Jetnity post-Preflight 3 continuity cleanup 1**, Generation 1, session https://cursor.com/agents/bc-3317864b-7a78-4160-bdcd-5377b456a62f, `originalModelName=grok-4.7-high-fast`. After it closes, do not auto-start another slice. Cursor does not Ready or merge.
- #630 and #629 are merged and closed. #628/#627 stay merged and closed. Do not restart those writers.
- #626 remains **OPEN / BLOCKED** and was explicitly reopened in https://github.com/Jetnity/jetnity/issues/626#issuecomment-5900593201 after the #630 merge closed it. This session re-read the issue as `open` / `reopened`. D1 and D2-MFA stay accepted only inside their recorded bounds. Temporary operator permission: **NOT established**. Three genuine producer events: **NOT STARTED**. Authenticated populated erasure: **NOT RUN**. Do not retry, reformulate, delegate or route around the blocked privileged role operation.
- The Preflight 3 delivery recorded R1 `5359714624` on `e21a876b`, R2 `5359789077` on `d1589bc`, an agent Management API 401, and the then-current Production inspector `dpl_DEqXrqyw6QxJKiZkk6WqhJq6TBRm` after #630. Those sentences were true at delivery. They are not an open review and they do not replace the #632 closure deployment above.
- Framework: `next` and `eslint-config-next` remain `16.3.3`. Published `16.3.7` is a bugfix backport and is not evidenced as the nine-vulnerability package. Do not select a patched version until the vendor security release and full advisories are independently retrievable. The exact patched version is selected later from those advisories. Repository search found no `next/og` and no `ImageResponse`. That ImageResponse fact is separate. No dependency bump in this cleanup.
- Sherpa: response received / Product Owner consideration / outgoing follow-up paused. Latest #294 comment in this session is `5889155160`. KAYAK #395 comment `5869751056` and IATA #294 comment `5875963553` remain the last recorded sent/waiting repository states. This cleanup did not read a mailbox.
- #585 remains deliberately deferred at comment `5874769319`. Do not hand-edit PrivacyBee.
- Immediate ungated V1 implementation candidates: **NONE**. Finding 5.2, Release Gate G, launch, provider selection and reserved Production gates stay open. This closure is not a launch PASS.
- `docs/CHATGPT_NEW_CHAT_CHECKPOINT_2026-09-29.md` now has a 30 September current block. Its numbered sections remain the 29 September historical persist, including the then-true “Draft #630 is open” sentence.

The #630 section below is the historical delivery-time snapshot. Its “Draft PR is open” sentence was true when written. Its “Preflight 2 remains the release boundary” sentence was also true at that delivery and is not the current map.

## 0-historical. Delivery-time snapshot — Development acceptance continuity 1

- Current pointer: `docs/DEV_SECURITY_ACCEPTANCE_CONTINUITY_1_REPORT_2026-09-29.md`. Issue #629. Draft [PR #630](https://github.com/Jetnity/jetnity/pull/630), branch `docs/dev-security-acceptance-continuity-1`. Logical agent **Jetnity Development acceptance continuity 1**, Generation 1. Session https://cursor.com/agents/bc-bb32b1dd-327b-48c7-be4f-36750d37de75. `originalModelName=grok-4.7-high-fast`. No UI rename.
- Baseline `main@94f2747137e2a788c7120f27dc1f23cde12cbcf1`. Task seed `39f96019a957ef0ebfad7491c8cb9ab6e9ddc193` is not the review head.
- #628/#627 implementation is completed and closed. Accepted head `80bccb5abb7d56479b65c548e15edde852bec51f`. Do not restart that writer. Closure: https://github.com/Jetnity/jetnity/pull/628#issuecomment-5890198290.
- #626 remains **OPEN**. Last recorded producer health is the dated receipt https://github.com/Jetnity/jetnity/issues/626#issuecomment-5898958642: active/healthy, seven-day retention, hourly cleanup, cap 1,000, zero owned events, five triggers. This line cites that receipt. Native scheduler execution was observed in https://github.com/Jetnity/jetnity/issues/626#issuecomment-5891138087. Manual rolled-back expiry, cap and erasure rehearsals are not populated scheduled-expiry or authenticated HTTP erasure evidence. The full hosted rollback sequence remains local-package evidence.
- Deployed client evidence, the Development Settings receipt and one correlated shared-server read are bounded proofs. D1 `JETNITY-626-D1-20260929` is accepted on attributed Work observations, the owner-supplied view and limited independent operational corroboration. D2-MFA `JETNITY-626-D2-MFA-20260929` is accepted at its observation time: one verified TOTP factor and current AAL2. That session observation is not an indefinitely valid AAL2 guarantee.
- Temporary operator permission: **NOT established**. Three genuine producer events: **NOT STARTED**. Authenticated populated erasure: **NOT RUN**. The blocked SQL/Auth/profile operations stay blocked.
- No current runtime or browser task. While this Draft PR is open, it is the only new bounded writer. After it closes, do not restart the blocked test or auto-start another slice.
- Sherpa: response received / Product Owner consideration / outgoing follow-up paused (https://github.com/Jetnity/jetnity/issues/294#issuecomment-5888189192, https://github.com/Jetnity/jetnity/issues/294#issuecomment-5888940598). The later read-only alternatives note https://github.com/Jetnity/jetnity/issues/294#issuecomment-5889155160 selects nothing and leaves the pause in force. KAYAK #395 comment `5869751056` and IATA #294 comment `5875963553` remain the last recorded sent/waiting repository states. This persist did not read a mailbox.
- Preflight 2 remains the release boundary. Finding 5.2, Release Gate G, launch, provider selection and reserved Production gates are not closed here.
- Resume only after genuinely new authorized evidence resolves the recorded tooling restriction. The sequence is in the acceptance report. Cursor does not Ready or merge.
- R1 correction, same writer and Draft PR: the repository expectation in `supabase/config.toml` now records the one already saved Development callback from #626 receipt `5893640399`. Reviewed head `8d21b1ec` received CHANGES REQUIRED `5900016686`. The review head is the branch tip after that correction. Closure is the main-chat Technical Lead review of #630. Until a closure comment on #630 names a merge SHA, fetch live `main`. The automatic Preview of #630 is not the #626 acceptance Preview `dpl_HatmCkzhDDbbdVCGMkoCMmjmPCcu`. This correction does not apply Auth config and does not unblock #626.

The #628 section below is the historical delivery-time snapshot. Its hosted-apply sentence was true when written.

## 0-historical. Delivery-time snapshot — Development security event logging retention 1

- Product Owner approval: https://github.com/Jetnity/jetnity/issues/626#issuecomment-5887161416. This opens the already-presented Development stage only. Other reserved gates stay closed.
- Draft [PR #628](https://github.com/Jetnity/jetnity/pull/628), branch `feat/dev-security-event-logging-retention-1`. Implementation issue #627 may close with the PR. Parent #626 stays open until hosted Development acceptance.
- Logical agent: **Jetnity development security event logging retention 1**, Generation 1. Session https://cursor.com/agents/bc-b1f79b09-d5cb-4f74-97a5-50bb9a4ee7ab. `originalModelName=grok-4.7-high-fast`. No UI rename.
- Baseline at dispatch and at the R2 fetch of `origin/main`: `e785cd00b090042ac6622383bceebd7f6ddfed88`. Re-fetch before review. The task seed `6c314815`, the R1 reviewed head `ebc6bbbd`, and the R2 reviewed head `51ad3a38` are not the review head.
- R2 `5351648702` corrects the remaining R1-F3 gap. Activation now requires the schema-qualified function OID, an empty `tgattr`, and the exact whole-row update deparse. The earlier name-and-keyword check was not exact. Local PostgreSQL 16.15 and 17.11 each passed 63/63, including the three wrong-wiring fixtures. Hosted Development, native scheduled run, and Production `qscbgcdmivbbnzrcyegn` were not touched. Finding 5.2 and Release Gate G remain partial.
- Product Owner comment https://github.com/Jetnity/jetnity/issues/294#issuecomment-5888940598 pauses further provider questions. This correction did not contact a provider.
- Canonical files: `docs/DEV_SECURITY_EVENT_LOGGING_RETENTION_1_{TASK,DESIGN,RUNBOOK,STATUS,HANDOFF,SELF_REVIEW}_2026-09-29.md` and `docs/evidence/dev-security-event-logging-retention-1/`.
- Cursor does not Ready, merge, apply the runbook, or start a follow-up. Next step is independent main-chat Technical-Lead review.

The Preflight 2 block below is the historical release-boundary persist. Its "no runtime writer" sentence was true when written. This section does not rewrite that history.

## 0. Historical work boundary — accepted Preflight 2

- Canonical release boundary: accepted V1 Release Readiness Preflight 2. Closure: `docs/V1_RELEASE_READINESS_PREFLIGHT_2_CLOSURE_2026-09-29.md`. Checkpoint: `docs/CHATGPT_NEW_CHAT_CHECKPOINT_2026-09-29.md`.
- Live `main` at this reconstruction: `a9a8898ca2362b2ef86ccb1817a62eaa439c2d30` (Merge #622). Re-fetch before treating any later SHA as current.
- Issue #621: **CLOSED**. PR #622: **MERGED**. Accepted exact head `5b2cb44e500323e6a3573fb5709b6c7769afccc4`. Technical-Lead FINAL PASS review `5345955245`.
- Exact-head CI `36498483601`: **SUCCESS**. Exact-head Vercel Preview `dpl_2RTuPAkn9iUUWcYQuLTYbizHFUHD`: GitHub Preview deployment `6722939513` **success** on that SHA.
- Post-merge CI `36499178855`: **SUCCESS** on the merge SHA (Auth configuration and Typecheck, Lint & Build).
- Post-merge Vercel Production: GitHub commit status **success**, inspector `dpl_9EAtK55s6XSyAf2yLZgv17fkrQdw`, GitHub Deployment `6723050820`, environment Production, same SHA. Public-alias bytes were not re-proven in this session.
- This closure is **not** a launch PASS and authorizes no provider, Production, payment, indexing or legal-text action.
- Immediate ungated V1 implementation candidates: **NONE**.
- Machine mode: `NORMAL`. The older `activeMetaScope` object inside `.jetnity/operating-mode.json` still names historical Continuity Refresh 1. It is not the current writer. This slice does not edit that file.
- Current writer while Draft [PR #625](https://github.com/Jetnity/jetnity/pull/625) is open: this docs continuity persist only (`docs/v1-preflight-2-continuity-persist`). No other product or runtime writer is active.
- After this continuity slice ends, no runtime writer is authorized. Idle Cursor is not a reason to start one.
- Waiting tracks: KAYAK #395, Sherpa #294 and IATA Timatic #294 remain **SENT / WAITING FOR RESPONSE**. Latest comments re-read in this session are still the send records. No reply is recorded.
- Gated residuals that remain: finding 5.2 persistent security-event ingestion; retention and consent persistence; observability/alerting; backup/restore proof; real provider/Official-Truth E2E; final device proof; public indexing/launch. The last Production Supabase readback is the Preflight 1 closure. Preflight 2 did not repeat it, and this persist did not either.
- #585 remains deliberately deferred. Do not hand-edit PrivacyBee.
- Admin F palette is the #545 shipment. Do not rebuild it.
- Recent Admin/runtime work #606, #608, #610, #612, #614, #616, #618 and #620 is **CLOSED**. Do not redispatch any of it.
- Exact next rule: wait for a material provider or Official Truth reply, or for fresh evidence of a genuine ungated defect. Technical Lead reviews that evidence before any next gate. Do not invent work.
- Cursor does not Ready or merge and does not start a follow-up slice.

The sections below are historical continuity snapshots. They must not be read as the current writer.

## 0-historical. Delivery-time snapshot — Admin Users Search Navigation 1

Historical as of 29 September 2026. #608 is closed. This section records the 28 September delivery-time state. It is not an open review.

- [PR #608](https://github.com/Jetnity/jetnity/pull/608), branch `fix/admin-users-search-navigation-1`, Issue #607. Draft wording here is the 28 September 2026 delivery-time snapshot. It does not preclaim PASS, merge, or a deployment.
- Live-state rule: while #608 is open, the next step is independent Work/Technical-Lead review of the exact branch tip. Once #608 is merged, this slice is closed: do not redispatch it, read the Technical Lead closure on #608, and run a fresh precheck before any next bounded work.
- Cursor-Agent: **Jetnity admin users search navigation 1**, Generation 1. Session https://cursor.com/agents/bc-32378ddb-57fe-45cb-8134-62721416684c. Tool model field `originalModelName=grok-4.7`. Dispatch states Grok 4.7 High Fast was visibly selected. Not Auto. Session UI rename was not available.
- Baseline main `46b35d9808dc8929fae6adf96aef3572249bf2f8` (merge #606, CI `36476538615` SUCCESS). Seed `cbef14d1b31c22b5a8068d15f689c81c88d4ffc9`.
- R1 review `5344508093` on `433e9a25426c93f9949c017ef36229c569996d5b` found that a delayed own-search acknowledgement dropped a newer draft. That correction remains in the tip.
- R2 review `5344639303` on `99d2ab4a30b3915db35890bd4f5a395ae8cd8c89` found that native Back to a pending own-search URL was classified as that acknowledgement. The current tip distinguishes `popstate` from own acknowledgement. Evidence: `docs/evidence/admin-users-search-navigation-1/`. Not signed-in Admin and not a physical device. Exact-head CI/Auth/Vercel on the pushed tip are TL gates; `99d2ab4a` is not the correction gate.
- Admin F palette stays the #545 shipment. Admin E and AP-8 remain gated. No new data/permission contract.
- Cursor does not Ready or merge. Same session for a head-bound fix only. No follow-up slice. Normal ChatGPT main chat keeps later selection.
- Canonical report: `docs/ADMIN_USERS_SEARCH_NAVIGATION_1_REPORT_2026-09-28.md`.

The Admin F block below is an earlier historical delivery-time snapshot.

## 0b-historical. Previous delivery-time snapshot — Admin F reconciliation 1

- [PR #606](https://github.com/Jetnity/jetnity/pull/606), branch `docs/admin-f-reconciliation-1`, Issue #605. Draft/review wording here is the 28 September 2026 delivery-time snapshot. It does not preclaim PASS, merge, or a post-merge deployment.
- Live-state rule: while #606 is open, the next step is independent Technical-Lead review of the exact head. Once #606 is merged, this reconciliation is closed: do not redispatch it, read the Technical Lead closure evidence on #606, and run a fresh precheck before any next bounded work.
- Cursor-Agent: **Jetnity admin F reconciliation 1**, Generation 1. Session https://cursor.com/agents/bc-ef444eaa-ff16-4737-97a8-2a5c11e8aa83. Tool model field `originalModelName=grok-4.7`. Dispatch states Grok 4.7 High Fast was visibly selected.
- Admin F palette is already on main via #545. Accepted `43720a65ca5296e2009158ccd0bce6b30796ca95`. Merge `8fcccd6475f41703bd2a31deecb3067391f330b4`. Do not rebuild.
- This slice is docs/evidence only. Fresh checks at the earlier delivery: 24 unit pass, 12 harness pass, under `docs/evidence/admin-f-reconciliation-1/`. Signed-in and device proof not claimed. Those checks and any checks on `27776ca5` are not a gate for a later head.
- While KAYAK, Sherpa and IATA are pending, safe provider-independent useful residuals may be considered only after the fresh precheck in the live-state rule. No second Admin F, no Phase-2 bulk rollout, no new API/data/permission contract, no special gate.
- R1 review `5343870824` and its resolution: `docs/ADMIN_F_RECONCILIATION_1_REPORT_2026-09-28.md` §10.
- Cursor does not Ready or merge.

The preflight block below is the historical Preflight 1 external-wait record. Accepted Preflight 2 in section 0 supersedes it as the current release boundary.

## 0a-historical. Previous current block — V1 Preflight 1 closure / external response wait

- PR #603 **MERGED** at `d961a5402fc363a481918f1a5830aff22dcc878e`; Issue #602 **CLOSED / completed**.
- Accepted exact head: `5c2f0ef25c90ccdbda5bef06ff38db7a38420fcc`.
- Technical-Lead FINAL PASS review: `5343161510`.
- Exact-head CI `36466410801`: **SUCCESS**.
- Exact-head Vercel Preview `dpl_Fd6xxmKdbUtQPi2F3aYMFN8MS7N8`: **READY**.
- Post-merge CI `36467497747`: **SUCCESS**.
- Vercel Production `dpl_HjBdggZpQx79CvPjdrTeigxtJf3M`: **READY** on exact merge SHA with alias `jetnity.com`.
- #603 is docs/evidence only. It is **not** the final V1 Release Readiness Gate and creates no launch/indexing authority.
- Independent TL Production readback reconfirmed:
  - migration `20260927230000_reise_graph_kaskade_tiefe` present;
  - `account-delete-v1` ACTIVE v1, `verify_jwt=true`, expected bundle hash;
  - current Supabase Security Advisor output is WARN-only on reviewed GraphQL-visibility / authenticated SECURITY DEFINER surfaces; RLS is enabled on advisor-flagged tables and reviewed user/admin RPCs preserve ownership or role+AAL2 gates. This does **not** close Security Gate B or finding 5.2.
- External Official/Commercial truth:
  - **KAYAK #395** — SENT / WAITING FOR RESPONSE;
  - **Sherpa #294** — SENT / WAITING FOR RESPONSE;
  - **IATA Timatic #294** — SENT / WAITING FOR RESPONSE.
- No provider or Official Truth source is selected.
- No signup/account creation, further Terms/DPA/commercial acceptance, credentials, Sandbox/live calls, spend, runtime adapter work or Production provider activation follows automatically.
- #585 PrivacyBee wording remains deferred by Product-Owner decision and is not a current engineering task.
- Public indexing remains disabled.
- Accepted preflight result: **no justified ungated V1-critical implementation slice while KAYAK, Sherpa and IATA are waiting**.
- Exact next step: **wait for the first material external response; Technical Lead reviews the complete reply and every linked term before any registration, acceptance, credential/API use, spend or implementation decision.**
- No current Cursor/runtime writer is authorized.

Canonical preflight report:
`docs/V1_RELEASE_READINESS_PREFLIGHT_1_REPORT_2026-09-28.md`

Canonical TL closure:
`docs/V1_RELEASE_READINESS_PREFLIGHT_1_CLOSURE_2026-09-28.md`

The sections below are historical continuity snapshots and must not override this current block.

---

### Historical pre-activation snapshot — superseded by the current block above

Stand: 28. September 2026
Status: **NORMAL / A-KAYAK-INQUIRY-1 SENT / WAITING FOR KAYAK RESPONSE / NO ACTIVE WRITER**

## 0. Current work boundary — KAYAK inquiry sent / waiting for response

- Read-only refresh completed in `docs/PROVIDER_ACCESS_READINESS_REFRESH_2026-09-28.md`.
- Task base was `main@d86aabbea373e47f5f7b8eda789aecfc31c39224`; always re-fetch live main after this docs branch merges.
- No provider contact, application, registration, Terms acceptance, secret, Sandbox/live call, spend or Production mutation occurred.
- Current public evidence:
  - **KAYAK**: startup/enterprise API posture; free Sandbox request available; no numeric traffic threshold stated on reviewed API pages; Production terms/cost/licence details remain externally unknown.
  - **Skyscanner**: Travel API still requires at least 100K MAU; affiliate programme requires >5,000 unique visitors/month plus a complete HTTPS travel site.
  - **Wego**: live Affiliate API remains technically suitable, but public company material still states USD 1,000/year; 5% Search-to-Click; current Terms retain material Wego-customer/user-information language.
  - **Duffel**: accessible test mode, but sandbox prices are not real; live path is transactional search-to-order with public order/search fees.
  - **Travelfusion**: sales/licence-led Search & Book/API path with contract-defined fees.
  - **Amadeus extra check**: current portal states Self-Service was decommissioned on 17 July; not promoted into the active shortlist.
- Product Owner **approved `A-KAYAK-INQUIRY-1`** and sent the bounded inquiry from `info@jetnity.ch` to `partnerships@kayak.com`.
- Sent subject: `Jetnity – Pre-launch inquiry for KAYAK Flights API Sandbox access`.
- No KAYAK public form was submitted; no KAYAK Terms/Privacy were accepted; no signup/account, credentials, API calls, payment, runtime adapter work or Production activation occurred.
- Exact first unfinished step: **wait for KAYAK response; Technical Lead reviews the full reply and any linked terms before any next action**.
- No current Cursor/runtime writer is authorized.
- Existing special gates remain: #592 account-erasure Production activation, #587 AGB/legal content, #585 PrivacyBee wording, #395 provider access.
- Public indexing remains disabled.

Canonical provider refresh:
`docs/PROVIDER_ACCESS_READINESS_REFRESH_2026-09-28.md`

Canonical handoff:
`docs/CHATGPT_NEW_CHAT_CHECKPOINT_2026-09-28.md`

The sections below are historical continuity snapshots and must not override this current block.

---

### Historical pre-refresh snapshot — superseded by the current block above

Stand: 28. September 2026
Status: **HISTORICAL SNAPSHOT / NORMAL / CLEAN HANDOFF / NO ACTIVE WRITER / NEXT PROVIDER ACCESS READINESS REFRESH / EXTERNAL PROVIDER ACTION GATED**

## 0. Current work boundary — post-#588/#590/#591 handoff

- Application/closure baseline immediately before the handoff-docs merge: `f611235aeb8cf224dd43a2018e3976b160567d17` (Merge #591).
- Handoff docs were merged through PR #593; the exact current `main` must be fetched live rather than inferred from this static file.
- Vercel Production for #593 merge was **READY**; subsequent docs-only continuity merges may advance `main` without changing the product runtime.
- #588 V1 Account Erasure Development: **CLOSED / 11/11 PASS**.
- #590 implementation: **MERGED**; accepted head `8d1755e926756776bd6f62e0e042bfb3169844e3`.
- #591 continuity closure: **MERGED**.
- #589 older deletion Draft: **CLOSED / superseded by #590**.
- Production account-erasure activation remains separately gated in **#592**; Production Supabase still has **0 Edge Functions** and the graph-cascade migration is unapplied there.
- #587 AGB remains on HOLD because the identified paid legal path was rejected as too expensive.
- #585 PrivacyBee/Infomaniak legal-basis wording remains a prelaunch legal/vendor-text residual.
- No current Cursor/runtime writer is authorized by this handoff.
- Old open Drafts #52/#50/#40/#39/#28 are historical/stale and must not be resumed or merged merely because they remain open.
- Public indexing remains disabled.

### Preferred next action

Run a **read-only Provider Access Readiness Refresh** against current public conditions and current Jetnity truth.

Refresh KAYAK, Skyscanner, Wego, Duffel and Travelfusion (plus another serious candidate only if fresh evidence justifies it), distinguish affiliate/API/sandbox/production access, compare current provider requirements to Jetnity's real website/product/Admin evidence, and return a concrete smallest Product-Owner decision package.

This refresh does **not** authorize provider application/contact, Terms acceptance, provider selection, secrets, paid/live calls, Production activation or new recurring cost.

Canonical handoff:
`docs/CHATGPT_NEW_CHAT_CHECKPOINT_2026-09-28.md`

The sections below are historical continuity snapshots and must not override this current block.

---


Stand: 28. September 2026
Status: **NORMAL / V1 ACCOUNT ERASURE DEVELOPMENT 11/11 PASS + MERGED / PRODUCTION ACTIVATION GATED / NO PUBLIC INDEXING**

## 0. Current work boundary — V1 Account Erasure closure

- Live `main`: `84356ba1830adf1d1ebd5c84a29df355ff8f2b30` (Merge #590).
- Accepted PR #590 exact head: `8d1755e926756776bd6f62e0e042bfb3169844e3`.
- Vercel Production `dpl_A5kkmrKWwztUF6PwLvD5Su1Yxpv2`: **READY** on that exact merge SHA.
- Final exact-head CI `36359427168`: **SUCCESS**; Vercel Preview `dpl_8o4EHxvjFutr2ZFLbbypsTZC2afV`: **READY**.
- Development Supabase: `yfvbxvijcorffwxbxahl`. // pragma: allowlist secret
- Development `account-delete-v1`: **ACTIVE v2**, `verify_jwt=true`.
- Development-only migration `reise_graph_kaskade_tiefe` is applied and live-read back.
- Final disposable Development proof on exact accepted head: **11/11 PASS**, `status=pass`, `grund=pass`, `Proof exit=0`.
- Passed cases: wrong confirmation; missing session; wrong password; MFA bypass rejection; AAL2/TOTP deletion; owned Storage removal; linked security-event removal; account graph cascade; stale-token authority rejection; second-delete no false success; foreign synthetic data unchanged.
- Final cleanup readback: proof users **0**, proof events **0**, proof buckets **0**, proof objects **0**, proof policies **0**, temporary `account_visits` SELECT grant **absent**.
- Production Supabase `qscbgcdmivbbnzrcyegn`: **0 Edge Functions**. Migration `20260927230000_reise_graph_kaskade_tiefe.sql` is **not applied** to Production. No real Production account was deleted.
- Production activation of account erasure remains a **separate Product-Owner gate**. Do not deploy `account-delete-v1`, apply the graph-cascade migration, expose the deletion UI, or delete a real Production user without that gate.
- Public launch/indexing remains disabled.
- Issue #587 AGB/legal-content purchase path remains on HOLD because the current paid option was rejected as too expensive.
- PrivacyBee legal-basis wording residual remains tracked separately in #585.

The sections below are historical continuity snapshots and must not override this current block.

---


Stand: 27. September 2026
Status: **NORMAL / PRODUCTION SMTP + AUTH CALLBACK PHYSICAL ACCEPTANCE CLOSED / PRIVACYBEE LEGAL-BASIS RESIDUAL #585 / NO PUBLIC INDEXING**

## 0. Current work boundary — SMTP/Auth closure

- Live `main`: `58b419193dc1bf0ddd3c6b738cc945592e76cd9c`.
- Vercel Production `dpl_5nv4Dd1u3u33wYtAYWmBuELgoN2v`: **READY** on that exact SHA with alias `jetnity.com`.
- Push CI `36335635086`: **SUCCESS** on exact main.
- Production Auth URL gate #581 is **CLOSED / completed**:
  - Site URL `https://jetnity.com`;
  - redirects `https://jetnity.com/auth/callback**` and `https://jetnity.com/auth/update-password`.
- Production SMTP gate #582 is **CLOSED / technically completed**:
  - dedicated included-slot mailbox `no-reply@jetnity.com`;
  - Infomaniak SMTP `mail.infomaniak.com:587` / STARTTLS;
  - no added recurring cost;
  - SMTP credential remains private and is not repository evidence;
  - existing public/support mailboxes remain unchanged.
- Password-reset delivery passed and reached Jetnity's new-password UI on `jetnity.com`.
- Signup-confirmation delivery passed. The first-load callback defect discovered during the original smoke was fixed by PR #583, merged at `1969ac5f1bfb31b6ac9090415dbac4601b84ac6c`.
- Physical iPhone first-load signup confirmation retest after #583: **PASS without refresh**. No further live auth-email send is authorized by this closure.
- PR #584 is the docs-only callback/acceptance continuity merge that advanced main to `58b419193d...`.
- Live `https://jetnity.com/` remains `noindex, nofollow`; live `/robots.txt` remains `User-Agent: * / Disallow: /`. **No public launch/indexing approval.**
- PrivacyBee now lists Infomaniak as the SMTP processor and its cookie-banner classification is `Nicht verwendet`. The vendor-generated Infomaniak paragraph still names consent under Art. 6(1)(a) GDPR. This is split to **Issue #585** as a launch-legal/vendor-text residual. It is **not** a SMTP/Auth technical blocker and must not be hand-edited in Jetnity code.
- No active Cursor/runtime writer from #582/#583. Choose the next prelaunch slice only after fresh live reconstruction; do not reopen #581/#582/#583.

The sections below are historical continuity snapshots and must not override this current block.

---


Stand: 27. September 2026
Status: **NORMAL / AUTH CALLBACK #583 MERGED / PRODUCTION READY / #582 PHYSICAL RETEST AND PRIVACYBEE FOLLOW-UP OPEN**

## 0. Technical-Lead closure — Auth Confirmation Callback 1

- PR #583 merged at `1969ac5f1bfb31b6ac9090415dbac4601b84ac6c`; accepted exact head `7bd68e52a7839840901d3b5ca98bbd5279e2cf13`. Accepted head → merge has **0 changed files**.
- Independent TL PASS: https://github.com/Jetnity/jetnity/pull/583#issuecomment-5857892496. All prior R1–R6 findings resolved. Pinned-SDK isolated callback suite: **37 passed / 0 failed**, including the two retained independent TL reproductions.
- Exact-head CI `36334752924` SUCCESS; Auth configuration and Typecheck/Lint/Tests/Production build independently read. Exact-head Preview `dpl_FrryecVViX3ezJqosjJQMsSvto7h` READY. No unresolved GitHub review threads or branch Vercel toolbar feedback.
- Exact-merge Production `dpl_63V1Rqh17T5u9CpLHjZMRZYjVVJS` READY, alias `jetnity.com`, Git SHA matches merge. Post-merge CI `36335244515` is being verified; latest result must be read live and from #582/#583 closure comments before claiming completion.
- Live readback after deployment: https://jetnity.com HTTP 200 with `noindex, nofollow`; https://jetnity.com/robots.txt HTTP 200 with `User-Agent: *` and `Disallow: /`.
- Writer **Jetnity auth confirmation callback 1**, Generation 1, session `bc-bdb579ac-f2b5-452e-8e48-0aeb403f4c4d`, actual model `grok-4.7-high-fast`, completed. Do not restart this writer. No active runtime writer. Older draft/no-PASS wording below is historical delivery evidence superseded by this closure.
- No hosted Auth/SMTP/OAuth/MFA/AAL/DB/RLS/DNS/provider configuration was changed by this code integration. No extra auth email, new cost, public launch or indexing activation.

### #582 remains open — precise remaining work

1. **First unfinished acceptance step:** obtain bounded authorization for one fresh signup-confirmation email and perform a physical iPhone first-load retest on this deployed version. Exactly the original two auth smokes were previously authorized and used; do not send additional messages automatically. A fresh confirmation must reach the intended Jetnity destination on first opening without PKCE error or refresh. Never publish token-bearing links, session data or passwords.
2. Original reset smoke: delivered from Jetnity / `no-reply@jetnity.com` to `admin@jetnity.com`; user confirmed `https://jetnity.com/auth/update-password` and the new-password form. Original signup smoke: delivery to `booking@jetnity.com` passed, first opening failed, refresh reached Meine Reisen. The physical first-load defect is **not yet accepted as resolved** merely by automated tests/deployment.
3. PrivacyBee follow-up for newly configured Infomaniak SMTP remains open. Existing domain/PrivacyBee technical integration from #579/#580 is completed; do not rebuild it or replace vendor legal content with handwritten text. Last observed PrivacyBee app access required login. Canonical public contact `info@jetnity.ch` remains unchanged. No support wait is required as a blanket prerequisite.
4. SMTP credentials remain private. Previously verified custom SMTP: `no-reply@jetnity.com`, sender name Jetnity, `mail.infomaniak.com`, port 587 / STARTTLS, minimum interval 60. Mailbox used an included free slot; other addresses unchanged. DNS before/after evidence is in #582; no speculative DNS changes.
5. #581 URL configuration was completed previously. No OAuth enablement, MFA/AAL change, DB/RLS/migration change or Public Launch is authorized by this closure.

This continuity-only update does not change runtime or claim a new physical smoke. Re-fetch current GitHub/Vercel state before subsequent action.

---

## Historical writer handoff before independent TL acceptance

Stand: 27. September 2026
Status: **NORMAL / AUTH CONFIRMATION CALLBACK 1 REVIEW ROUND 3 / DRAFT / NO PASS / NO READY / NO MERGE**

## 0. Current work — Auth Confirmation Callback 1

| Field | Value |
| --- | --- |
| Arbeitsblock | Auth Confirmation Callback 1 |
| Branch / PR | `fix/auth-confirmation-callback-1` / Draft https://github.com/Jetnity/jetnity/pull/583 |
| Parent | #582 bleibt offen |
| Base | `2ae99dc0d37e325fe6a021d6767aca18d24ad4f3` plus Task-Scaffold `82b4f44b9924df8a523cc3f55a38a2faad095334` |
| Status | Review-Runde 3, R5/R6, auf demselben Draft. Wartet auf unabhängigen Technical-Lead exact-head Review. Head `239e7917cff4914cf4385f66b9740daa0021de9a` gilt nicht weiter. Implementierung `d8e26143490764847d161c67ade2a4fbc636b883`. |
| Agent | Jetnity auth confirmation callback 1, Generation 1, Session `bc-bdb579ac-f2b5-452e-8e48-0aeb403f4c4d` |
| Model laut Auftrag | `cursor-grok-4.6-high-fast` war der Pin dieses Tasks. Der Technical Lead hat ihn als veraltet korrigiert: neue Sessions sollen Grok 4.7 High Fast nutzen. |
| Model dieser Session | `grok-4.7-high-fast`. Dieselbe Session, kein Wechsel, kein neuer Agent. |
| UI-Titel | `Auth callback PKCE conflict`. Keine programmierbare Umbenennung ausgeführt. |

Der erste Ladevorgang eines gültigen Bestätigungslinks soll ohne zweiten PKCE-Tausch zum erlaubten Ziel führen. Wiederherstellung hängt an der Sitzung dieses Versuchs, auch wenn der Client den Tausch erst selbst ausführt, und endet bei Abmelden oder einer anderen Sitzung. Ein expliziter Fehler in der Adresse übernimmt keinen laufenden Erfolg. Zwei verschiedene Links teilen sich keinen laufenden Versuch. `origin/main` beim Handoff: `2ae99dc0d37e325fe6a021d6767aca18d24ad4f3`, unverändert. Physischer Erstlade-Test bleibt offen. Kein Ready, kein Merge, kein Follow-up.

Details: `docs/AUTH_CONFIRMATION_CALLBACK_1_STATUS_2026-09-27.md`, HANDOFF, SELF_REVIEW, ADR-0214.

Die folgenden Abschnitte sind vorherige Abschlüsse und keine aktiven Writer.

---

Stand: 27. September 2026
Status: **NORMAL / DOMAIN UND PRIVACYBEE TECHNISCH ABGESCHLOSSEN / NO PUBLIC INDEXING**

## Technical-Lead-Abschluss — 27. September 2026, 10:58 UTC

**DOMAIN GATE A UND PRIVACYBEE EINBINDUNG TECHNISCH ABGESCHLOSSEN.** Product-Owner-Auftrag: beide Aufgaben abschliessen, nicht auf Support warten. Keine Freigabe für Public Indexing oder zusätzliche Verträge/Kosten.

- PR #579 nach unabhängigem Review von Head `2f539899a70e5340d479f08b4e852d23f3706996` gemergt. Merge/Runtime-Baseline: `39eeaa1de87fc396b080b293c6c97b4a5e397640`.
- Exakte Post-Merge-CI: **Typecheck, Lint & Build SUCCESS**; **Auth-Konfiguration gegen config.toml SUCCESS**.
- Production `dpl_G4ooyWRW1gnHqdDBnhjMpzXGMnaU`: **READY**, Git-SHA identisch mit der Runtime-Baseline.
- Domain `jetnity.com`: Infomaniak-Nameserver `nsany1.infomaniak.com` / `nsany2.infomaniak.com`, A `216.150.1.1`, DNSSEC AD=true; HTTP→HTTPS und HTTPS 200 geprüft. Keine DNS-, Mail- oder Env-Mutation in diesem Abschluss.
- Live-Browser auf https://jetnity.com/privacy: offizielles Widget `bereit`, 25.390 Zeichen, ein H1, Supabase/Vercel/PrivacyBee sichtbar, Canonical auf `jetnity.com/privacy`.
- Live-Browser auf https://jetnity.com/impressum: offizielles Widget `bereit`, ein H1; Feirov Global Trading, EIU, Adresse, `info@jetnity.ch`, Website und UID sichtbar. Desktop-Darstellung visuell geprüft.
- Footer-Navigation Datenschutz→Impressum→Datenschutz bestanden. Beide offiziellen Scripts jeweils genau einmal; erneutes Datenschutz-Widget wieder `bereit`. Keine App-/Vendor-Fehler in den gelesenen Browser-Logs; separate Browser-Extension-Metadatenfehler nicht der App zugerechnet.
- Preview separat geprüft: beide Fallbacks sichtbar, keine PrivacyBee-Scripts. Lokale 390-/1280-px-Prüfung stammt vom Writer; kein behaupteter Live-Mobilgerätetest.
- `noindex, nofollow` bleibt aktiv; Live-`robots.txt` weiterhin `Disallow: /`. Kein Cookie-Banner eingeführt, kein Ersatztext verfasst, keine Vendor-Passagen verändert.
- Writer **Jetnity PrivacyBee integration 1**, Generation 1, Session `bc-a147647d-4bb1-4136-a0a2-045e201f5c6a`, nach Handoff beendet. Nicht erneut starten. #578 bleibt historische Vorbereitung, keine Merge-Abhängigkeit.

Technischer Abschluss ist keine Bescheinigung rechtlicher Vollständigkeit. Bekannte Vendor-Textreste bleiben nach ADR-0213 dokumentiert, ohne Support-Abhängigkeit. `/terms` und `/datenschutz` gehören nicht zu diesem Slice. Kein neuer Produkt-Slice automatisch gestartet.

Nächster Schritt: neue Priorität anhand frischer Live-Evidence wählen; Domain/PrivacyBee nicht erneut als unerledigt behandeln. Rollback bleibt `PRIVACYBEE_KILL_SWITCH=aus` (Env-Änderung und Redeploy unter eigenem Gate) oder Rücknahme der geprüften Aktivierung über normalen PR.

Details: `docs/PRIVACYBEE_INTEGRATION_1_STATUS_2026-09-27.md`, ADR-0213, PR #579. Die folgenden Abschnitte sind historische Continuity und keine aktiven Writer.

---

Stand: 27. September 2026
Status: **NORMAL / HOMEPAGE NATURAL ROUTE INTENT MERGED / NO V1-CRITICAL UNGATED RUNTIME SLICE PROVEN / NEXT STEP REQUIRES GATED LAUNCH DECISION OR RELEASE PROOF**

> Live evidence wins. This file is continuity only; always re-fetch GitHub/Vercel/Supabase before acting.

## 0. Current work boundary — 27 September 2026

- Live main before this docs persist: `8faa0447a89d613cb7d00c8173c3bda57a3524fc`.
- Real Product-Owner Mac run `aaclr1-20260926T214335Z`: **LOCAL_FULL_STACK_PASS**, `fullLocalExecution=true`, `dockerUsable=true`, `cliVerified=true`.
- Local Account Counts acceptance is **CLOSED**.
- Raw Mac run artifacts are not claimed repository-backed by this docs persist.
- Account-count Production migration/RPC/grant/live exposure remains a **separate Production/Product-Owner gate** and is **not auto-started**.
- No hosted Supabase mutation occurred in the local acceptance run.
- PR #573 is merged and no longer a writer.
- Homepage natural multi-destination intent #575 is merged on `f517da74a187a26db387a6578fe66893c8646782`; #110 runtime scope is integrated. Physical-device acceptance remains release proof, not an unimplemented runtime foundation.
- Visitor Search country-alias correctness was already integrated via PR #168; issue #109 remains only as historical/device-proof tracker.
- Fresh remaining-work reconciliation finds no additional V1-critical ungated runtime slice proven ready for autonomous dispatch. Remaining V1 launch work is primarily provider/legal/SMTP/deletion-retention/observability/security-ingestion/Production/release-proof gated.

Canonical closure:
`docs/ADMIN_ACCOUNT_COUNTS_LOCAL_FULL_STACK_PASS_CLOSURE_2026-09-27.md`

---

Stand: 26. September 2026
Status: **NORMAL / DRAFT PR #573 G16/G17 STREAMED STATE WAIT / WAITING EXACT-HEAD REVIEW / NOT READY / NOT MERGED**

> This file is a current-state continuity aid, not a substitute for live reconstruction. Every new chat must re-fetch GitHub/Vercel and relevant Supabase truth before acting. Mutable heads below are observation pins, not permanently current.

## 0. Current work boundary — 26 September 2026

**Live `main` machine mode is `NORMAL`.** Special Product-Owner gates remain. Cursor does not Ready or merge.

| Field | Value |
| --- | --- |
| Arbeitsblock | Admin Account Counts G16/G17 Streamed State Wait 1 |
| Branch / PR | `fix/admin-account-counts-g16-g17-streamed-state-wait-1` / Draft https://github.com/Jetnity/jetnity/pull/573 |
| Base | `a82aa92dc9b5f06582e88e21c2e50453042256fa` (Merge #572) |
| Status | Implementation frozen / wartet auf unabhängigen Technical-Lead exact-head Review |
| Agent | Jetnity admin account counts G16 G17 streamed state wait 1, Gen 1, session `bc-b06cf43d-9f72-4e03-8aa1-6cb4b8972676` |
| Model | cursor-grok-4.6-high-fast |

Authorized real-Mac run `aaclr1-20260926T204346Z` proved cleanup PASS, artifacts exported, G6–G15/G18/G19 PASS, and only G16/G17 FAIL as `generic unknown page cannot become a denial PASS`. Product source confirms those states are async `AdminAccountCounts` copy inside `/admin`. This Draft PR adds a bounded exact-state wait, then keeps the existing fail-closed disclosure asserts. Controlled suite **52/52 PASS, 0 FAIL**. No real Mac rerun from this writer.

Noch offen: independent TL exact-head review of the live head; authorized later real-Mac full acceptance run. CI/Auth/Preview are not claimed on this persist. No Production/hosted mutation. No real Docker from this writer.

DB / RLS / Production-Grenze: none crossed. Kosten / Provider / Secrets: none added. Docker credentials were not copied. Official CLI was not downloaded or executed. No Docker Desktop/global setting was changed.

Exakter nächster Schritt: independent Technical-Lead exact-head review of Draft PR #573. Cursor does not Ready, merge, or start a follow-up. No real Mac rerun before that review.

Zuerst lesen: `docs/ADMIN_ACCOUNT_COUNTS_G16_G17_STREAMED_STATE_WAIT_1_TASK_2026-09-26.md`, STATUS / HANDOFF / SELF_REVIEW, then `scripts/e2e/admin-account-counts-browser-flows-1/counts.mjs` and `flows.mjs`.

#572 is **MERGED** on this base. #571 remains the superseded G8 observation PR and must not be merged independently. #570/#569/#568/#567/#566/#565 remain merged.

The 22 September Continuity Refresh 3 checkpoint below is historical observation, not this writer.

Canonical current-work checkpoint:

`docs/CHATGPT_NEW_CHAT_CHECKPOINT_2026-09-22.md`

That dated file already exists on `main` from #546. Branch fallback depends on **PR #551 merge / content-version state**, not mere file existence. While Draft #551 is open, read the corrected Refresh-3 content from branch `docs/v1-continuity-refresh-3`. If #551 is merged, read it from `main` and do not reactivate session `bc-e268a98c-10c1-428f-94ae-99f3246f460a`. The 21 September checkpoint remains historical Continuity Refresh 1 capture. The 18 September checkpoint remains historical OS-2 / HOLD-exit evidence.

## 0. Current work boundary — 22 September 2026

**Live `main` machine mode is `NORMAL`.** Issue #440 historical override remains recorded. Special Product-Owner gates remain in force. Historical HOLD / exclusive OS-2 writer / parked-#487 prose below this section is historical evidence, not the current writer. `.jetnity/operating-mode.json` `activeMetaScope` still names #511/#512; that descriptive metadata is historical and was **not** edited here.

Re-fetch live #551. If still open, continue independent review/fixes of the exact current head. If merged, do not reactivate this session; reconstruct the next unfinished work. This persist owned only named global startup/status files. It did not own or edit #550 SQL/proof/docs, #552 evidence, runtime, operating-mode or gates. After #551, account-count Production/exposure remains separately gated and is not auto-dispatched.

### 22 September 2026 Continuity Refresh 3 C1–C3 observation (dated pin)

| Stream | Issue / PR | Branch | Observation (re-fetch) | Agent / session | Classification |
| --- | --- | --- | --- | --- | --- |
| Admin account counts local proof 1 | #550 | `feat/admin-account-counts-local-proof-1` | accepted `b5bbe211bc82c16da34bc8f48b58f39920af5f5a`; TL PASS [5282850421](https://github.com/Jetnity/jetnity/pull/550#pullrequestreview-5282850421); merge `34686af3a12317d5eb40ab12056a1188298e04c6`; closure [5782888984](https://github.com/Jetnity/jetnity/pull/550#issuecomment-5782888984); post-merge CI `35775349060` SUCCESS (fresh API); Production `dpl_AVsTBxQRgymFUo6ocTZnLripADgL` READY (dated TL receipt). Intermediate R1–R4 / intake `5782510116` historical | **Jetnity admin account counts local proof 1**, Gen 1, `bc-49dd67e9-5979-44af-9476-1df8bcdfff93`; display name `Admin account counts local proof`; UI rename not performed | **CLOSED / MERGED / POST-MERGE VERIFIED**; **LOCAL / UNAPPLIED**; session completed, do not restart |
| Independent account-count verification 1 | #552 | `audit/admin-account-counts-independent-verification-1` | accepted `3bb98706cb70383f8e9dd41b7250009e1d99ebd1`; TL PASS [5283137155](https://github.com/Jetnity/jetnity/pull/552#pullrequestreview-5283137155); merge / current main `0d4c871867e7c4daac45af4a737cc032723863ae`; closure [5783340076](https://github.com/Jetnity/jetnity/pull/552#issuecomment-5783340076); post-merge CI `35777992016` SUCCESS (fresh API); Production `dpl_8tg95sUyqkVE6Hw96ra1smAvdbvZ` READY (dated TL / Vercel receipt). Intermediate `cbba1264` historical | **Jetnity admin account counts independent verification 1**, Gen 1, `bc-4a3288b3-eb42-480b-9c37-f74b584e2419`; footer **verified** in comment `5782508582` HTML | **CLOSED / MERGED / POST-MERGE VERIFIED**; Cursor specialist, **not Guardian**; session completed, do not restart |
| Continuity refresh 3 | #551 | `docs/v1-continuity-refresh-3` | task seed `096272cc…`; authorized main sync `0d4c8718`; this C1–C3 persist | **Jetnity V1 continuity refresh 3**, Gen 1, `bc-e268a98c-10c1-428f-94ae-99f3246f460a`; model from run-info `cursor-grok-4.6-high-fast`; footer **verified** in comment `5782480321` HTML; display name `Jetnity V1 continuity refresh`; UI rename not performed | remaining assigned current work / this persist / not a permanent current-writer claim after merge |

Last completed (do not restart):

- Independent account-count verification #552 — **MERGED / POST-MERGE VERIFIED** on current main `0d4c8718`; accepted `3bb98706`; TL PASS `5283137155`; closure `5783340076`; CI `35777992016` SUCCESS (fresh API). Cursor specialist evidence, not Guardian. Do not reactivate session `bc-4a3288b3-eb42-480b-9c37-f74b584e2419`.
- Admin account counts local proof #550 — **MERGED / POST-MERGE VERIFIED** on `34686af3`; accepted `b5bbe211`; TL PASS `5282850421`; closure `5782888984`; CI `35775349060` SUCCESS (fresh API). **LOCAL / UNAPPLIED** only; no live counts. Do not reactivate session `bc-49dd67e9-5979-44af-9476-1df8bcdfff93`.
- Audience/partner metric inventory #549 — **MERGED / POST-MERGE VERIFIED** on historical `e28ab43b`; accepted `877f1d88`; CI `35765366096` SUCCESS (historical). Docs-only. Internal raw-ops ≠ clean partner-audience reporting.
- HBX offline hotel adapter foundation #548 — **MERGED / POST-MERGE VERIFIED** on `e71218b4`; accepted `125f2936`; CI `35764518842` SUCCESS; Production `dpl_RV1LUx7XMCQDN8S23tdNgHowGWwU` READY. **Offline code only; no live provider activation.** Latest application-runtime-changing merge.
- Admin navigation search #545 — **MERGED / POST-MERGE VERIFIED** on `8fcccd64`; accepted `43720a65`; CI `35761281074` SUCCESS; Production `dpl_7qg2UUWu5xMFTCiwAj6SVrAQvd5P` READY.
- Read-only Admin indexing configuration #547 — **MERGED / POST-MERGE VERIFIED** on `88bf3a07`; accepted `ed25bd07`; CI `35758420028` SUCCESS; Production `dpl_CJxLPjWNzodxTJoznL16UEiZK8Cf` READY. Not public indexing activation.
- Continuity refresh 2 #546 — **MERGED / POST-MERGE VERIFIED** on `9dc8926e`; accepted `092978ac`. Do not reactivate session `bc-a65f0017-f2c2-4617-a825-7197c4409c44`.
- Homepage confirmed route entry #543 — **MERGED / POST-MERGE VERIFIED** on `d03a0486`; #110 NL remainder open.
- Remaining-build-map #544 — **MERGED**; report Draft header is historical source evidence. Use that report for remaining programme; later #545–#549 closures prevail. Do not repeat audits.
- Continuity refresh 1 #511 / #512 — **MERGED**.
- Visual UX #506, Trip/Account #509, Admin foundation spec #510 — **MERGED**, with later accepted implementation repairs. Not current writers.
- MFA existing-factor step-up #542 — **MERGED** with PO device acceptance.

Binding current tasks:

- Continuity refresh 3: `docs/V1_CONTINUITY_REFRESH_3_TASK_2026-09-22.md` (v1; TL-owned, not rewritten) — remaining assigned current work
- Closed #550 / #552 tasks remain historical slice records on main; do not restart those sessions

Do not restart, wake or create completed prior docs/runtime sessions from this file. Incoming #550/#552 files from the authorized main merge are read-only. Uncommitted local work is not claimed backed up. After #551, account-count Production/exposure remains separately gated and is not auto-dispatched.

First unfinished action: independent Technical-Lead exact-head review of **this #551 C1–C3 persist**. After #551 closure, the account-count Production migration / privilege exposure / live activation decision remains a separately scoped and gated later step — not a blanket Product-Owner gate on every later local UI/RPC design, and not automatically dispatched. Cursor does not Ready, merge or start a follow-up.

Sections 1+ below are **historical closures** and remain valid as dated evidence. They are not the current writer. Current work is reconstructed live from §0 plus GitHub.

Closed later integrations that must not be reconstructed as active writers:

- #492 HOLD closure **MERGED**; live mode is NORMAL
- #487 architecture **MERGED**, not parked; finding 5.2 / release-gate G / persistent ingestion remain OPEN
- #494 local disposable PostgreSQL proof **MERGED**; author-reported 67-of-67; Guardian count qualification is nonblocking P3; no remote DB apply
- #498 Core Regression Hunter and #497 Live Gap Reconciliation **MERGED** evidence
- #502 Mobility Canonical Stage Order, #500 Auth Lookup Failure Truth, #504 Security KPI Taxonomy **MERGED** fixes

OS-1 / PR #489 is **MERGED / POST-MERGE VERIFIED** and must not be reconstructed as the active writer. Issue #488 is closed. Merge/current main at that closure: `ff0df56ae32e3f28e0f9c160a40fa75de81ba133`. Post-merge CI `35376407897` SUCCESS. Vercel Production success / READY. Technical-Lead PASS `5733949233` and post-merge verification `5733986499`. GitHub Ruleset `21875372` is live-verified as the already-active non-lockout baseline.

Historical HOLD-exit checklist and OS-2 accepted limitations remain: `native_scheduled_pass=false`; `native_material_archive_proof=false`; permission visibility SATISFIED BY EXPLICIT ACCEPTED LIMITATION `5757763756`. Tracker: `docs/JETNITY_FULL_POTENTIAL_AI_OPERATING_SYSTEM_2_EXTERNAL_SETUP_TRACKER_2026-09-18.md`. Historical closure status: `docs/JETNITY_FULL_POTENTIAL_AI_OPERATING_SYSTEM_2_HOLD_CLOSURE_STATUS_2026-09-21.md`. Acceptance matrix: `docs/JETNITY_FULL_POTENTIAL_AI_OPERATING_SYSTEM_2_ACCEPTANCE_MATRIX_2026-09-20.md`. NORMAL grants no reserved Product-Owner gate and no native-proof promotion. The in-repo guard is not tamper-proof. Cursor must not activate GitHub settings. `no automatic follow-up slice` binds Cursor/Guardian/reviewers, not Technical-Lead slice selection.

Assistant Runtime 1 and the Multi-Agent Operating System are **CLOSED / MERGED / POST-MERGE VERIFIED**.

V1 Legal Claim Hygiene 1 is **CLOSED / MERGED** via PR #457.

V1 Admin MFA Loss Recovery Runbook 1 is **CLOSED / MERGED** via PR #460.

V1 Incident Process 1 is **CLOSED / MERGED** via PR #464.

Parallel V1 remediation group is also **CLOSED / MERGED / POST-MERGE VERIFIED**:
- PR #472 / issue #469 — Admin Revenue Truth 1;
- PR #471 / issue #468 — Account Error Boundary 1;
- PR #470 / issue #467 — Support Process 1.

Dated historical #480 evidence (original wording; not the current runtime baseline — later #548 `e71218b4` is the latest application-runtime-changing merge; current `main` is later #552 evidence `0d4c8718`, see §0):

Latest verified product/runtime closure baseline is now `main@581e8ad1f0d3f80e2631b967568fec51e67555af` after PR #480. Accepted exact head `b7a9764331ec813361f850c52129f624c42c45ca` had CI `35348781454` SUCCESS, Auth job `105611618459` SUCCESS, Preview `dpl_EHxhGsfhLBpbJVimzmryaw2RL9hb` READY and external Guardian exact-head PASS. Accepted head -> merge has 0 changed files; exact-merge Production `dpl_C58unv1yazveBQ1v7MjdUAiQEaSE` is READY. The available GitHub connector does not expose push-triggered main workflow runs, so no unseen post-merge Actions run is claimed. A later continuity-only merge may advance repository `main` without changing this runtime closure truth.

V1 Production Auth Verification 1 is **CLOSED / MERGED / POST-MERGE VERIFIED** via PR #480 / issue #479. Production AAL2 truth and requested HIBP/rate-limit fields are verified. Residual **P0 SMTP** and **P2 redirect** remediation remain separate gated work; no Production Auth write occurred in #480.

Dated historical last-completed wording from the #480-era persist (later completed slices include #542 and #543; reconstruct current writers live from §0):

Last completed Cursor slice: **Jetnity V1 production auth verification 1**, Generation 1, session `bc-1d490756-eed2-4390-a8bf-04645bf58082`, model Cursor Grok 4.6 High Fast. It is completed/not active.

Latest verified governance integration baseline:
- PR #453 accepted head: `afc09b378676d7350101f2ee7b5b2dfd2f93d934`;
- merge/main baseline: `30855fbb91e11e19f74afbaf1578dc67828714f2`;
- exact-head CI #1800: SUCCESS;
- post-merge CI #1801: SUCCESS;
- exact-head Preview and post-merge Production Vercel: READY.

Normal bounded work may be selected by the Technical Lead while mode is NORMAL and no special Product-Owner gate is crossed. Reconstruct live #551, #550 and #552 before treating any as the current writer. Direct Cursor UI/session state must still be re-fetched when accessible. Scheduled Technical-Lead automation remains disabled. Product-Owner primary domain is `jetnity.com` with no implied cutover.

Current Product-Owner Cursor model preference: **Cursor Grok 4.7 High Fast** for every NEW Cursor agent/session. Do not use Auto. Existing already-bound sessions keep their explicitly versioned model (for example historical 4.6 sessions) through their same-session review/fix loop. If Grok 4.7 High Fast is unavailable for a new slice, stop/report instead of silently substituting.

Always reconstruct live state before acting. A later continuity-only merge may move `main` without changing runtime truth.

## 1. Assistant Runtime 1 — CLOSED

**CLOSED / MERGED / POST-MERGE VERIFIED**

| | |
| --- | --- |
| Product-Owner Preview/Development gate | #433 |
| Coding issue | #434 |
| PR | #435 |
| Accepted exact product head | `8915ef45849b6544fe6fea201fb1450392c15f83` |
| Merge commit / post-merge main at closure | `fdbd3735c0bfd4993bd78d41a3ab70edd895988c` |
| Accepted-head CI | #1794 / `35277776782` — SUCCESS |
| Post-merge CI | #1795 / `35286865941` — SUCCESS |
| Post-merge Vercel Production | `dpl_Dni4i6FZDYKvabhEshEra4VDQUa7` — READY |
| Guardian | exact-head GUARDIAN PASS |
| Cursor agent | `Jetnity assistant runtime 1`, Generation 1, session `bc-c94275d6-9625-464f-9cbb-ea932c703043` — COMPLETED / NOT ACTIVE |

Accepted runtime contract:
- in-trip, account-trip-only Assistant;
- accepted privacy-minimized Assistant truth projection reused;
- no guest Assistant;
- generated/advisory only;
- no trip auto-apply;
- no provider/live official/safety/seasonal fetch;
- no hidden fallback/retry;
- visible content is server-rendered from closed Jetnity-owned catalogues selected by the model;
- truth classes remain structurally separate;
- Multi-Traveller / Multi-Citizenship / Multi-Document remain peer options;
- no default/primary/preferred credential inference.

## 2. Paid Preview/Development smoke — PASS

Exactly one successful bounded paid call was executed:
- model: `gpt-5.6-terra`;
- function: `reisebegleiter`;
- kind: `konto`;
- result: `erfolg`;
- input: **2196 tokens**;
- cached: **0**;
- output: **102 tokens**;
- total: **2298 tokens**;
- runtime: **3387 ms**;
- cost: **5616 micro-USD = USD 0.005616**;
- persisted Development usage ID: `70608b03-dbcd-4d16-8ad3-95a350ed48ba`;
- reservation-before-call and completion persistence verified.

After the call:
- Preview model kill switch returned to fail-closed / inactive;
- final diagnostic: HTTP 425 / `model-inactive`;
- temporary smoke routes/workflows removed;
- temporary smoke branches had 0 file differences versus the accepted product head after cleanup.

## 3. Supabase / Production truth after #435

Development:
- ref `yfvbxvijcorffwxbxahl`; // pragma: allowlist secret
- Assistant migration `20260917090000_modell_reisebegleiter` applied;
- contains the one accepted smoke `reisebegleiter` usage row.

Production:
- ref `qscbgcdmivbbnzrcyegn`;
- `model_usage`: **0 total / 0 reisebegleiter** at post-merge verification;
- Assistant migration `20260917090000_modell_reisebegleiter`: **NOT applied**;
- later `20260917120000_account_visits`: applied;
- no Production Assistant call;
- no Production model activation;
- merge to `main` did not auto-apply the Assistant migration.

Any future Production Assistant migration/model activation remains a special Product-Owner gate and requires a forward-only migration/history decision.

## 4. Multi-Agent Operating System — CLOSED

`docs/JETNITY_MULTI_AGENT_OPERATING_SYSTEM.md` is canonical on `main`.

PR #453:
- accepted exact head `afc09b378676d7350101f2ee7b5b2dfd2f93d934`;
- merge commit `30855fbb91e11e19f74afbaf1578dc67828714f2`;
- post-merge CI #1801 / `35289213441`: SUCCESS;
- Vercel Production `dpl_G2DWAPB8c2NaThE7FmnQy1Ydfyhd`: READY;
- docs/governance only; no runtime, Supabase, Auth/RLS, provider, secret, model, paid-call or cost mutation.

The new document is in the mandatory startup path. PR #453 must not be reopened as unfinished work.

No automatic product follow-up is implied.

## 4a. V1 Legal Claim Hygiene 1 — CLOSED

PR #457 / issue #456:
- accepted exact head `f132ac092ff1bd78e22dde0055a45fe74dab7d24`;
- merge commit `e534e0f55cb4da5ebdc5222351e4e29e608b1007`;
- exact-head CI run `35292084238`: SUCCESS;
- Vercel Preview `dpl_GnzRuwcv5oMktSbSajh6W8kycaL3`: READY on the accepted head;
- Vercel Production `dpl_6hpZrab1QPVk1o7m4nNPw4PhZUiX`: READY on the exact merge SHA;
- merge commit has 0 changed files relative to the accepted head;
- unsupported standalone `Datenschutz: DSGVO & CH-DSG konform.` copy removed from Login/Register;
- registration terms/privacy checkbox, links, validation and submit gating preserved;
- no legal text generation, Auth semantics change, Supabase mutation, provider activation, secret change or new cost.

The available GitHub connector only exposes PR-triggered workflow runs through commit lookup, so the main push run is not independently visible here and is not falsely claimed.

## 4b. V1 Admin MFA Loss Recovery Runbook 1 — CLOSED

PR #460 / issue #459:
- accepted exact head `f0f6c892dc22cfc1cf2cf00093f8740b36155c03`;
- merge/current continuity baseline `6f79b45a70374518aef0b6f1a9ab4479f0798827`;
- exact-head CI run `35294323671`: SUCCESS;
- exact-head Vercel Preview `dpl_FY7MzpD7mEAuMQeyncdnbCPW9PJJ`: READY;
- exact-merge Vercel Production `dpl_doA4VePRj6BAuAvQXWqQerHUdHqc`: READY;
- accepted head -> merge: 0 changed files;
- independent Guardian session: GUARDIAN PASS, no P0/P1/P2 finding;
- TL P2 correction preserved: post-recovery data-plane validation is read-only/non-mutating;
- runbook preserves app-user-vs-platform-MFA separation, exact identity/factor verification, permanent AAL2, fail-closed compromise handling and later Product-Owner gate for any live Production factor deletion;
- no live Auth/Supabase mutation, factor deletion, provider/secret/cost change.

Guardian review issue #461 is closed as completed.

## 4c. V1 Incident Process 1 — CLOSED

PR #464 / issue #463:
- accepted exact head `eeff277e319b6ea5d4fb4a202b900652030c7506`;
- merge/current continuity baseline `3fcebbb128a1fd3c157073ed903518b6ad3f6566`;
- exact-head CI `35325063544`: SUCCESS;
- exact-head Vercel Preview `dpl_GFuvVfHmVBqFdeSE4MUW7BbxKec8`: READY;
- external Jetnity Guardian targeted recheck: **PASS — P3 resolved — no new P0/P1/P2/P3**;
- exact-merge Vercel Production `dpl_EK8FfncRZA2nknr7zM7sMRZrdQ48`: READY;
- accepted head -> merge: 0 changed files;
- process half of audit finding 5.5 is documented;
- automated error-tracking/alerting/log-aggregation tooling half remains OPEN / Product-Owner-gated;
- no runtime/Auth/RLS/Supabase/provider/secret/env/cost mutation.

### Guardian activation — binding correction

Jetnity Guardian / Grok Bot is the **separate Jetnity-Guardian app used by the Product Owner**, not a Cursor agent/session and not Cursor Grok 4.6 High Fast. When Guardian review is needed, the Technical Lead supplies a complete ready-to-paste prompt; the Product Owner runs it in Jetnity Guardian. `@cursor` must never be used as a Guardian substitute.

## 4d. Parallel V1 remediation group — CLOSED

### V1 Admin Revenue Truth 1 — PR #472 / issue #469
- accepted exact head `cb5ec6601e10ad9ec421a6a960dcead957b4afef`;
- merge `b051b2c2c08572b8948d24deb013d930d77ec503`;
- exact-head CI `35328619930`: SUCCESS;
- exact-head Preview `dpl_vQraWALQNEYvR7pWU3fqci97FFoS`: READY;
- exact-merge Production `dpl_2mo4Zm77Z8PiBr863ck16miEhc5E`: READY;
- accepted head -> merge: 0 changed files;
- unsupported revenue/order/refund/payout/conversion truth removed from the admin overview;
- only independently grounded trip/account operational aggregates remain;
- no payment/provider/schema/RPC/database mutation.

### V1 Account Error Boundary 1 — PR #471 / issue #468
- accepted exact head `93ae93d727560c0154fb0dba6d3c8a032a73b71b`;
- merge `d0a940c28b46f6435f9215a4fe428fa09fd4cf2d`;
- exact-head CI `35333116999`: SUCCESS;
- exact-head Preview `dpl_9uDsTGWVotFGDE7uHfk3i1ATV4L9`: READY;
- exact-merge Production `dpl_HWeaF4BdegEB9koDEoPfEecFJtpx`: READY;
- accepted head -> merge: 0 changed files;
- account-scoped error recovery surface added;
- TL P2 fixed before merge: raw Error objects are not logged in Production;
- no Auth/session/MFA/AAL/RLS/Supabase mutation.

### V1 Support Process 1 — PR #470 / issue #467
- accepted exact head `992148303700c2abcb181875edb994eb865e8554`;
- merge/current continuity baseline `9a3fe265dc47864897ab9f7da1c0ae7e9765a778`;
- exact-head CI `35334515586`: SUCCESS, including Auth configuration;
- exact-head Preview `dpl_5mGwk2ptmy1rsCPgyU59zayLkhB9`: READY;
- external Jetnity Guardian exact-head verdict: **PASS — prior P1 resolved — no P0/P1/P2/P3**;
- exact-merge Production `dpl_A9QFhq6hrj5pXohE1tMX2nd2UDhV`: READY;
- accepted head -> merge: 0 changed files;
- TL P1 fixed before merge: ordinary email cannot be used as an account-existence/status oracle; `/admin/users` is internal AAL2 triage only;
- no runtime/Auth/RLS/Supabase/provider/secret/env/cost mutation.

Audit findings **4.1 process half, 4.2 and 6.3 are therefore closed**. Do not reconstruct them as open remediation work.

No next product slice is selected by this continuity update. The previously identified credentialed Production Auth verification item may be a future candidate only after fresh live reconstruction and gate review.

## 4e. V1 Data Portability / Cookie Hygiene group — CLOSED

### V1 Cookie Consent Hygiene 1 — PR #477 / issue #475
- accepted exact head `f4bdd74626a0c079f8395bcdabe06c1765ea5565`;
- merge `ac3539d9ceff4e96308a48c51d2d317927245b54`;
- exact-head CI `35337224693`: SUCCESS;
- exact-head Preview `dpl_BGBN6ChgFpURWBZK5xihJ8nVezPy`: READY;
- exact-merge Production `dpl_DGH3PW31YhX6Ge4nX7JTBAXVBw7E`: READY;
- accepted head -> merge: 0 changed files;
- stale orphaned `CookieConsent.tsx` and its false processing claim were removed;
- no replacement banner, tracker, legal text, Supabase/Auth/RLS/provider/secret/cost mutation.

### V1 Account Data Export 1 — PR #476 / issue #474
- accepted exact head `f58a3902382c2bbf458bf0be0d977eaa2aadaef0`;
- merge/runtime closure baseline `57efdb2b796e5d99e0bf0010c5d1ef5af3842af7`;
- exact-head CI `35342076752`: SUCCESS including Auth configuration;
- exact-head Preview `dpl_AVzFSpwuCc2gJRLDk8qwvAn3R3nH`: READY;
- external Jetnity Guardian exact-head verdict: **GUARDIAN PASS — prior P2 resolved — no P0/P1/P2/P3**;
- exact-merge Production `dpl_7DRw8h3PQ3zU2FyzaNiGECJ5Wx1q`: READY;
- accepted head -> merge: 0 changed files;
- authenticated direct JSON download added under existing session-bound RLS;
- no service role, admin client, privileged SQL, DB mutation, migration or export persistence;
- export scope is exactly 13 reviewed owner-scoped account/travel tables;
- explicit per-table column allowlists replaced wildcard selects after TL P2;
- UI truthfully warns about sensitive data and does not claim legal DSAR completeness or deletion;
- residuals remain honest: no durable cross-instance throttle and no transactional legal-snapshot guarantee.

Audit finding **2.1 data export is closed for the scoped V1 product export**. Audit finding **1.2(a) stale CookieConsent artefact is closed**. This does **not** close separate legal-content, account-deletion/retention, Production-auth-verification or automated-observability gates.

No next product slice is selected by this continuity update.

## 5. Current broader product state

Closed/core surfaces include:
- Flight Multi-Leg;
- Flight 0..N Multi-Provider orchestration;
- Destination Essentials 1;
- World Map planned-account truth foundation;
- Realistic World Cartography 1;
- Assistant Truth Context 1;
- Assistant Runtime 1;
- Mobile Accessibility 1.

Product directive #441 is **CLOSED / COMPLETED**. Explicit Visit History 1 is already implemented and Production-backed via `20260917120000_account_visits`; prior live verification confirmed RLS/grants/RPC boundaries and real Production usage. Do not reconstruct #441 as future implementation.

Planned ≠ visited remains a hard semantic invariant.

## 6. Provider / Production gates

Provider inquiries remain deferred by Product Owner.

Still closed unless explicitly approved:
- provider application/signup/contact/partner engagement;
- Terms/DPA/contract acceptance;
- real provider/live secret activation;
- paid/live provider calls;
- Production S6 runtime/HMAC/>0 budget;
- Commercial Provenance runtime writer;
- final Production provider activation;
- Production Assistant migration/model activation;
- public indexing/domain cutover;
- sensitive passport/MRZ/scan/biometric/health expansion.

Generic `weiter`, `bauen`, `start` or Cursor authorization does not approve a special gate.

## 7. Hard Traveller truth

> **1 Traveller → mehrere Staatsbürgerschaften → mehrere Reisedokumente/Credentials → kontextabhängig bewertete Optionen.**

Never infer default/primary/preferred citizenship or passport, array order as truth, Residence → Citizenship or Issuer Country → Citizenship.

## 8. Truth architecture

> **OFFICIAL TRUTH ≠ PROVIDER TRUTH ≠ JETNITY RECOMMENDATION ≠ COMMUNITY OPINION ≠ GENERATED SUGGESTION.**

`unknown ≠ not_required`. `unavailable ≠ not_required`. `stale ≠ current`. LLM ≠ Official Truth.

Planned/account-trip evidence ≠ visited.

## 9. Agent / review governance

- ChatGPT is the overarching Technical Lead.
- Cursor agents implement bounded versioned slices.
- Grok/Guardian is an independent challenge/evidence layer.
- Many readers / one writer.
- Agent self-review is never Technical-Lead PASS.
- Changed heads invalidate previous exact-head gates.
- CHANGES REQUIRED returns to the same logical agent/session.
- Cursor and Guardian do not mark Ready and do not merge.
- Technical Lead may merge normal, fully reviewed, scope-faithful work under standing authorization.
- Product-Owner special gates remain explicit.
- Cursor, Guardian and reviewer agents start no automatic follow-up slice. After HOLD exit the Technical Lead may autonomously select the next bounded slice unless a Product-Owner HOLD or special gate says otherwise.
- Relevant continuity must be persisted in GitHub/repository evidence. Agent UI state alone is never continuity.
- Read `.jetnity/operating-mode.json` before any dispatch.

## 10. First action for a new chat

Read:
0. `.jetnity/operating-mode.json`;
1. `JETNITY_START_HERE.md`;
2. `docs/JETNITY_TECHNICAL_LEAD_CURSOR_AGENT_OPERATING_STANDARD.md`;
3. `docs/JETNITY_MULTI_AGENT_OPERATING_SYSTEM.md`;
4. `docs/JETNITY_GROK_BOT_OPERATING_STANDARD.md`;
5. `docs/CHATGPT_NEW_CHAT_CHECKPOINT_2026-09-22.md` (file already exists on `main` from #546; while #551 is open, read the corrected Refresh-3 content from this branch);
6. this file and `JETNITY_HANDOFF.md`;
7. historical `docs/CHATGPT_NEW_CHAT_CHECKPOINT_2026-09-21.md` and `docs/CHATGPT_NEW_CHAT_CHECKPOINT_2026-09-18.md` only as dated capture / OS-2 accepted-limitation evidence.

Then reconstruct live:
- current `main`;
- all open PRs/issues;
- active/relevant branches and exact heads;
- merge-base/ahead/behind/diffs;
- Actions/Vercel/review/toolbar evidence;
- current Cursor/Guardian evidence;
- Supabase only when selected scope requires it.

Do not treat historical Draft PRs as active work merely because they are open. Do not reconstruct merged #487 as a parked live writer. Do not invent a third product writer from this file. Do not reconstruct closed #512/#506/#509/#510/#545/#546/#547/#548/#549/#550/#552 as current. Do not label #552 Cursor reviewer output as Guardian evidence. Do not restart completed #550/#552 sessions.

**LIVE-EVIDENCE WINS. MACHINE MODE NORMAL ON LIVE MAIN. CURRENT CHECKPOINT 22 SEP 2026. RE-FETCH LIVE #551. MAIN 0d4c8718 = #552 EVIDENCE-ONLY. LATEST RUNTIME-CHANGING MERGE #548 OFFLINE HBX, NOT LIVE PROVIDER. #545–#550 #552 CLOSED. #550 LOCAL/UNAPPLIED CLOSED. #551 REMAINING ASSIGNED CURRENT WORK. #512/#506/#509/#510 CLOSED. #492 HOLD CLOSURE MERGED. #487 ARCHITECTURE MERGED NOT PARKED. #494 LOCAL PROOF MERGED; FINDING 5.2 / GATE G OPEN. JETNITY.COM IS PO PRIMARY DOMAIN, NO CUTOVER. HISTORICAL OS-2 LIMITATIONS UNCHANGED: ALL SIX DAILY SPECIALISTS FINAL PASS / DAILY V2 ACTIVE / WEEKLY ACTIVE / GUARDIAN EVENT ASSURANCE SETUP COMPLETE / BOUNDED NATIVE PR-PUSHED TRANSPORT ACCEPTED FOR e0524311 / NATIVE SCHEDULED PASS FALSE / NATIVE MATERIAL ARCHIVE PROOF FALSE / PATH C OFF-SESSION BLOCKED / SCHEDULED ROUTING REPORTED CONFIGURED NOT NATIVE PASS. TL AUTOMATION DISABLED. ASSISTANT RUNTIME 1 CLOSED. MULTI-AGENT OPERATING SYSTEM CANONICAL. EXPLICIT VISIT HISTORY / #441 CLOSED. V1 LEGAL CLAIM HYGIENE 1 / #457 CLOSED. V1 ADMIN MFA LOSS RECOVERY RUNBOOK 1 / #460 CLOSED. V1 INCIDENT PROCESS 1 / #464 CLOSED. V1 SUPPORT PROCESS 1 / #470 CLOSED. V1 ACCOUNT ERROR BOUNDARY 1 / #471 CLOSED. V1 ADMIN REVENUE TRUTH 1 / #472 CLOSED. V1 COOKIE CONSENT HYGIENE 1 / #477 CLOSED. V1 ACCOUNT DATA EXPORT 1 / #476 CLOSED. V1 PRODUCTION AUTH VERIFICATION 1 / #480 CLOSED. JETNITY GUARDIAN = SEPARATE PRODUCT-OWNER GUARDIAN APP, NEVER CURSOR. CURRENT CURSOR MODEL PREFERENCE: CURSOR GROK 4.6 HIGH FAST, NO AUTO. PRODUCTION ASSISTANT MIGRATION/MODEL ACTIVATION CLOSED. CURSOR/GUARDIAN START NO AUTOMATIC FOLLOW-UP SLICE.**
