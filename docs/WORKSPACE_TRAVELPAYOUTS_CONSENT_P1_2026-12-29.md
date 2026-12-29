# TRAVELPAYOUTS-CONSENT-P1 – DP-R1.1

Stand: 29. Dezember 2026  
Auftrag: «Jetnity Arbeitsplan Update 15», TRAVELPAYOUTS-CONSENT-P1 und Pflichtkorrektur TRAVELPAYOUTS-CONSENT-P1-R1 / C04-R1  
Zustand: `PREPARED_DISABLED / UNACTIVATED`  
Branch: `feat/travelpayouts-consent-p1-20261229`  
Freigegebene Main-Basis vor R1: `a68ce5861bfe97fd9ed80af4d633bc5c2c68cdf3`  
Basis-Tree: `52dd1da1d31e400f54fb4a9473b0b77966df3cbd`  
R1-Ausgangs-Head: `2f982ff3d00f36a298bbd31a5c18e42be83bfd2a`  
Kosten: CHF 0  
Ready/Merge/Deploy/Aktivierung: nein

`docs/ACTIVE_WORK_STATUS.md` bleibt unverändert, weil der Schreibkorridor diese Datei nicht erlaubt. Dieser Bericht ist der persistierte Arbeitsstand dieses Slices.

## Ziel

Technische Vorbereitung einer wirksamen Einwilligungsprüfung und eines wirksamen Widerrufs für den eingebetteten Travelpayouts-Flugrahmen. Fehlende, ungültige oder widerrufene Einwilligung sperrt jede Einbettung. Die vorhandene PrivacyBee-CMP-Architektur bleibt die einzige Einwilligungsquelle.

Zusätzlich nach TL-Exact-Head-Abnahme von `2f982ff3` (`CHANGES_REQUIRED`, ausschliesslich C04-R1): eine unabhängige, im normalen Produkt-Build fest geschlossene Release-Sperre für den Travelpayouts-Flugrahmen. `CMP_RELEASE_AUTHORIZED` ist keine eigenständige Flugsperre. Wird PrivacyBee später für andere Dienste freigeschaltet, muss FLUG-INLINE-P2 unabhängig gesperrt bleiben.

Dieser Slice hebt DP-R1.1 nicht allein auf. Der echte CMP- und Anbieternachweis bleibt `TRAVELPAYOUTS-RELEASE-D0`. Die Zuordnung der erforderlichen Einwilligungszwecke wird nicht geraten. Bis zu dieser Prüfung gilt konservativ: nur eine ausdrückliche, aktuell gültige CMP-Lesung mit erfüllten optionalen Kategorien darf den Rahmen öffnen, und nur wenn die unabhängige Flugfreigabe wahr ist.

## Schreibkorridor

Gegenüber `main` `a68ce5861bfe97fd9ed80af4d633bc5c2c68cdf3` wurden nur freigegebene Pfade geändert oder angelegt:

- `lib/providers/travelpayouts/rahmen.ts`
- `lib/providers/travelpayouts/freigabe.ts`
- `lib/providers/travelpayouts/rahmen.test.ts`
- `lib/providers/travelpayouts/freigabe.test.ts`
- `lib/providers/travelpayouts/suche.test.ts`
- `components/trips/organisieren/fluege/Flugergebnisse.tsx`
- `lib/trips/flug-inline-p1.browser.test.ts`
- `lib/trips/flug-inline-p2.browser.test.ts` – isolierter Test-Build plus Ohne-Höhe-Fixture ohne Resize-Sender, damit der bestehende Höhenfehlertest keine gültige Höhe mehr erhält
- `lib/legal/travelpayouts-consent-p1/**`
- `lib/legal/travelpayouts-datenschutz-p1/seite.test.ts`
- `app/(public)/privacy/page.tsx`
- `docs/WORKSPACE_TRAVELPAYOUTS_CONSENT_P1_2026-12-29.md`
- `lib/trips/organisieren/bedienung.browser.test.ts` – bestehender Rahmentest, nach Exact-Head-CI von `7dbe61e8` an die strengere Einwilligungsanforderung angepasst. Fachassertions, Timeouts und Skips unverändert. Der TL-Auftrag erlaubt diese Anpassung bestehender Tests ausdrücklich.
- `lib/ui/workspace-niveau-1/bundle.ts` – ausschliesslich isolierte Test-Build-Anpassung: positive Flugrahmen-Tests dürfen die Flugfreigabe nur in diesem Test-Build simulieren. Der normale Produktcode bleibt `false`.

`components/trips/organisieren/Flugsuche.tsx` blieb unverändert. Die erneute bewusste Suche läuft weiter über «Suchen», «Aktualisieren» und «Erneut laden».

Nicht geändert: globale PrivacyBee-CMP-Freigabe, Kill-Switch, Widget-Host, CSP, CI-Workflows, Datenbank, Auth, RLS, `CMP_RELEASE_AUTHORIZED`.

## Umsetzung

`flugDatenschutzErlaubt()` erlaubt den Rahmen nur noch bei `read.status === 'explicit'` und `optionalSatisfied === true`. Fehlt die CMP-API, ist sie fehlerhaft, inkonsistent, ohne ausdrückliche Einwilligung oder nicht mehr verfügbar, bleibt die Einbettung gesperrt. Der frühere Fail-open-Pfad bei fehlender API und `CMP_RELEASE_AUTHORIZED = false` ist entfernt.

`FLUG_INLINE_P2_RELEASE_AUTHORIZED` in `lib/providers/travelpayouts/freigabe.ts` ist `false as const`. `flugRahmen()` prüft diese unabhängige Freigabe vor der Rahmenerzeugung und erneut vor `frame.src`. Eine vollständig gültige CMP-Einwilligung öffnet den Rahmen nicht, solange die Flugfreigabe falsch ist. Query, Storage, Window-Variablen, Hostname und öffentlich konfigurierte Laufzeitschalter öffnen die Flugfreigabe nicht.

Die Laufzeit liest weder Query-Parameter noch LocalStorage, SessionStorage oder Client-Schalter. Der bisherige Session-Latch `jetnity:flugsuche-cmp-observed` ist für Travelpayouts entfallen, weil eine fehlende API ohnehin sperrt.

Widerruf, Fokus, `pageshow` und `privacybee:consent-changed` prüfen erneut. Ablehnung entfernt den Rahmen. Nach dem Entfernen bleiben verspätete Status- und Höhenmeldungen wirkungslos. Eine spätere Einwilligung lädt den Rahmen nicht selbst nach.

`Flugergebnisse` zeigt die Sperre ohne vorgetäuschte Widerrufsoberfläche. Die offizielle Schaltfläche `PrivacyBeeCmpPreferences` erscheint nur, wenn die bestehende CMP-Funktion tatsächlich sichtbar ist.

Die Datenschutzseite beschreibt Sperre, Widerruf, erneute bewusste Suche und die weiterhin nicht freigeschaltete gemeinsame Einwilligungsverwaltung. Kundensichtbare Texte enthalten kein «KI».

Positive Consent-, Widerrufs-, Höhen- und Kabinentests bleiben erhalten. Sie simulieren die Flugfreigabe nur im isolierten Testvertrag (`mock.module`) oder im isolierten Test-Build (`bundeln(..., true)`). Der normale Produktpfad bleibt unverändert geschlossen.

## Unveränderte globale Schutzschalter

- `lib/privacy/privacybee-cmp/vertrag.ts`: `CMP_RELEASE_AUTHORIZED = false as const`
- `lib/providers/travelpayouts/freigabe.ts`: `FLUG_INLINE_P2_RELEASE_AUTHORIZED = false as const`
- Kill-Switch-Wert bleibt `aus` über `PRIVACYBEE_KILL_SWITCH_AUS`
- `serverReleaseAllowsCmp()` bleibt falsch, solange die CMP-Release-Konstante falsch ist
- Production-Bootstrap lädt das CMP-Banner weiter nur bei Release, ohne Kill-Switch und auf dem lizenzierten Host
- `components/privacy/PrivacyBeeCmpPreferences.tsx` bleibt an `bakedProductionGateAllows` gebunden
- die fünf bisherigen optionalen Einwilligungskategorien bleiben unverändert: `ANALYTICS_STORAGE`, `AD_STORAGE`, `AD_USER_DATA`, `AD_PERSONALIZATION`, `PERSONALIZATION_STORAGE`

Solange die globale CMP-Freigabe falsch ist, existiert in Production keine CMP-API. Die Fail-closed-Prüfung sperrt den Flugrahmen dann ohne Anbieteranfrage. Unabhängig davon bleibt der Flugrahmen gesperrt, solange `FLUG_INLINE_P2_RELEASE_AUTHORIZED` falsch ist.

## Abnahmematrix C01–C14

| ID | Nachweis | Stand |
| --- | --- | --- |
| C01 | Ohne CMP-API kein Rahmen und keine Anbieteranfrage | PASS lokal, Vertrag und Browser Chromium |
| C02 | Ohne ausdrückliche gültige Einwilligung keine Anbieteranfrage | PASS lokal |
| C03 | Fehlerhafte, inkonsistente oder verschwundene CMP-API sperrt | PASS lokal |
| C04 | Globale Release-Sperre und Kill-Switch unverändert | TL Exact-Head `2f982ff3`: CHANGES_REQUIRED, ausschliesslich C04-R1. `CMP_RELEASE_AUTHORIZED` war keine eigenständige Flugsperre. R1 ergänzt die unabhängige Flugfreigabe. |
| C05 | Query, LocalStorage, SessionStorage und Client-Schalter öffnen nicht | PASS lokal |
| C06 | Positiver Fall nur mit isoliertem CMP-Testmock und isolierter Flugfreigabe | PASS lokal, synthetischer Rahmen, keine echte Anbieteraktivierung |
| C07 | Nach Einwilligung erneute bewusste Suchaktion, kein automatisches Nachladen | PASS lokal |
| C08 | Widerruf entfernt den Rahmen unverzüglich | PASS lokal |
| C09 | Verspätete Status- und Höhenmeldungen bleiben wirkungslos | PASS lokal |
| C10 | Nach Widerruf keine automatische Wiederöffnung; Formularbestand bleibt | PASS lokal |
| C11 | Offizielle Einstellungen nur bei verfügbarer CMP-Funktion; keine vorgetäuschte Oberfläche | PASS lokal, Button in Werkbank unsichtbar |
| C12 | FLUG-INLINE-P1/P2, vier Kabinen, Höhenprotokoll, Booking-Fallback | PASS. Exact-Head `7dbe61e8` scheiterte in CI an `bedienung.browser.test.ts`, weil der Rahmen ohne CMP-Mock gesperrt blieb. Nach isoliertem Allow-Mock: Bedienungs-Suite 8/8 PASS lokal; P1/P2 Chromium PASS nach R1. |
| C13 | Chromium, 1440/1280/768/390/375, Hell/Dunkel, Netzwerkprotokoll | PASS lokal Chromium. Playwright-WebKit in diesem R1-Lauf nicht erneut ausgeführt. |
| C14 | Exact-Head-CI, SHA-gebundenes Evidence-ZIP, unveränderte Schutzschalter | Implementierungs-Head `393d3ac58aed8778260aa070678feb5e73e0d28e`: CI-Run `52504893222` 14/14 PASS. Docs-Head `2f982ff3d00f36a298bbd31a5c18e42be83bfd2a`: CI-Run `52510398579` 14/14 PASS. TL-Abnahme dieses Heads: CHANGES_REQUIRED nur C04-R1. |

Android/TalkBack: `NOT_RUN`, kein Blocker.

## Abnahmematrix R101–R108

| ID | Nachweis | Stand |
| --- | --- | --- |
| R101 | Eigenständige, source-seitig kontrollierte Flug-Release-Freigabe, standardmässig false | PASS. `FLUG_INLINE_P2_RELEASE_AUTHORIZED = false as const` in `lib/providers/travelpayouts/freigabe.ts`. |
| R102 | Jeder produktive Flugrahmen prüft die unabhängige Release-Freigabe vor Erstellung und vor jeder Anbieteranfrage | PASS. `flugRahmen()` prüft `erlaubt()` vor `createElement('iframe')` und erneut vor `frame.src`. |
| R103 | Auch bei vollständig gültiger CMP-Einwilligung bleibt der Flugrahmen bei ausgeschalteter Flug-Release-Freigabe geschlossen | PASS. `freigabe.test.ts` und Browser-R106. |
| R104 | Die Flugfreigabe darf nicht über Query, Storage, Window-Variablen, Client-Parameter, Hostname oder öffentlich konfigurierte Laufzeitschalter geöffnet werden | PASS. Quelle ohne diese Leser; Negativtest setzt Query, Storage, Window und Hostname und bleibt gesperrt. |
| R105 | Bestehende positive Consent-, Widerrufs-, Höhen- und Kabinentests erhalten. Positive Release-Freigabe nur in isolierten Test-Builds oder Testkontrakten | PASS. Vertrag mockt die Freigabe; Browser-Positivtests nutzen `bundeln(..., true)`. Kein Laufzeitschalter im normalen Produktcode. |
| R106 | Negativtest des unveränderten normalen Release-Pfads mit vollständig gültiger CMP: 0 iFrames, 0 Widget-/Provider-Aufrufe | PASS lokal. Unit: 0 erzeugte iFrames. Browser Chromium: 0 iFrames, 0 abgefangene Anbieteraufrufe. |
| R107 | `CMP_RELEASE_AUTHORIZED = false`, Kill-Switch, alle fünf bisherigen optionalen Einwilligungskategorien sowie bestehende Consent-Negativtests unverändert | PASS. Quellen und C01–C05/C11 unverändert wirksam. |
| R108 | Dokumentation: technische Consent-Vorbereitung abgeschlossen, unabhängige Flugfreigabe geschlossen, D0/D1B und DP-R1.1 weiterhin offen | PASS in diesem Bericht. |

## Tests

Lokal auf dem R1-Stand vor Main-Sync ausgeführt:

- `lib/providers/travelpayouts/rahmen.test.ts`
- `lib/providers/travelpayouts/suche.test.ts`
- `lib/providers/travelpayouts/freigabe.test.ts`
- `lib/legal/travelpayouts-consent-p1/vertrag.test.ts`
- `lib/legal/travelpayouts-consent-p1/browser.test.ts` mit Chromium
- `lib/legal/travelpayouts-datenschutz-p1/seite.test.ts`
- `lib/legal/privacybee-integration.test.ts`
- `lib/trips/flug-inline-p1.browser.test.ts` Chromium
- `lib/trips/flug-inline-p2.browser.test.ts` Chromium
- `lib/trips/organisieren/bedienung.browser.test.ts` Chromium
- `npm run typecheck`
- `npm run lint` (0 Fehler, 228 bestehende Warnungen)
- `check:dead`, `check:exports`, `check:deps`, `check:api-schutz`, `check:schema-bezug`, `check:operating-mode`
- `npm run build`

Ergebnis der fokussierten Unit-/Vertragsgruppe: 24/24 PASS. Consent-Browser Chromium: 7/7 PASS einschliesslich R106. P1 6/6, P2 3/3, Bedienung 8/8, PrivacyBee-Integration und Datenschutzseite PASS. Keine Timeout-Erhöhung, kein Skip, keine abgeschwächte Fachassertion.

Positive Rahmentests setzen einen isolierten CMP-Testmock und eine isolierte Flugfreigabe. Ohne gültige CMP oder ohne isolierte Flugfreigabe bleibt der Rahmen gesperrt. Der normale Produktpfad bleibt `FLUG_INLINE_P2_RELEASE_AUTHORIZED = false`.

Exact-Head-CI von `7dbe61e8b9117bda701a2e3d7bf79f9f09723c2b` (Run `52499744980`): 12 631 PASS, 2 FAIL, 12 skipped. Die beiden Fehler warteten 30 s auf `.flug-frame-host iframe` in `chromium: Flüge übergeben Erwachsene, Kinder, Babys und Klasse unverändert` und `chromium: vier Kabinenklassen bleiben wählbar, sichtbar und ohne Suche vor «Suchen»`. Ursache: fehlende CMP-API sperrt jetzt fail-closed. Keine Timeout-Erhöhung, kein Skip, keine abgeschwächte Assertion. Der Test erhält denselben isolierten Allow-Mock wie FLUG-INLINE-P1/P2.

Exact-Head-CI von `393d3ac58aed8778260aa070678feb5e73e0d28e` (Run `52504893222`): alle 14 Checks PASS. Repository verification: 12645 Tests, 12633 PASS, 0 FAIL, 12 skipped. Typecheck, Lint & Build PASS. Vercel Preview PASS.

Exact-Head-CI von `2f982ff3d00f36a298bbd31a5c18e42be83bfd2a` (Run `52510398579`): 14/14 PASS. TL-Abnahme: CHANGES_REQUIRED ausschliesslich C04-R1.

Exact-Head-CI von `f5d1f0b93e7d91b32ca27a8698d2e6a0b3acbad2` (Run `52518974324`): Repository verification FAIL, 12648 Tests, 12635 PASS, 1 FAIL, 12 skipped. Typecheck, Lint & Build FAIL nur als Folgefehler. Der eine Fehler war `chromium: ungültige Höhen bleiben wirkungslos und fehlende Höhe ist kein stiller Erfolg` in `lib/trips/flug-inline-p2.browser.test.ts`: Timeout 15 s auf den Höhenfehlertext. Diagnose: der Ohne-Höhe-Rahmen sendete über den Resize-Listener trotzdem eine gültige Höhe (`data-flug-hoehe=530`) und wurde bereit. Der Fixture-Pfad ohne Höhe registriert den Resize-Sender nicht mehr. Fachassertion, Timeout und Skip unverändert.

## Offene Punkte

- Technische Consent-Vorbereitung ist abgeschlossen. Die unabhängige Flugfreigabe bleibt geschlossen.
- `TRAVELPAYOUTS-RELEASE-D0` und D1B bleiben offen.
- DP-R1.1 bleibt offen. Ein erfolgreicher synthetischer Consent-Test hebt DP-R1.1 nicht auf.
- Die erforderliche Einwilligungszweck-Zuordnung ist offen und hier nicht vorweggenommen.
- `CMP_RELEASE_AUTHORIZED` bleibt `false`. Die sichtbare Fusszeilensteuerung bleibt unfreigeschaltet.
- `FLUG_INLINE_P2_RELEASE_AUTHORIZED` bleibt `false`.
- Bereits übermittelte Anbieterdaten holt das Entfernen eines iframes nicht zurück.
- Production, Widget-Host-Deploy, echte Anbieteraufrufe und juristische Abschlussprüfung sind nicht Teil dieses Slices.
- Bedingtes kombiniertes R1-/SYNC-GO: nach lokal grüner R1-Korrektur `main` erneut prüfen. Nur bei unveränderter Main-SHA `547e5bcccf0eeef9b2f36496e43e1ac8d03a73ce` regulärer Merge-Sync mit `git merge --no-ff`. Kein Rebase, Squash oder Force-Push.
- Playwright-WebKit und Android/TalkBack sind in diesem R1-Lauf `NOT_RUN`. CI startet Chromium.

## R202-F1 · Höhenmeldungen der synthetischen Fixture

Auf Basis von `1eddb6794389da335efd5940898185a6a42a97e6` beendet `senden()` im Modus `ohne-hoehe` die Ausführung vor der ersten Messung und vor dem Einplanen des nächsten Frames. Die Bereitmeldung bleibt separat. Die übrigen Modi, Fachassertionen, Timeouts und Skips bleiben unverändert.

Das Chromium-Nachrichtenprotokoll zeigt eine Bereitmeldung und jeweils null Höhenmeldungen beim Start, beim Resize von 800 auf 430 px, beim Filtern, Sortieren, Öffnen der Details und Laden weiterer Angebote. Die positive Kontrolle mit `bereit` meldete bei allen Aktionen Höhen. Playwright-WebKit 2203 ist lokal nicht vorhanden und der Download scheiterte mit HTTP 403. Die WebKit-Nachweise einschliesslich R106, Widerruf und C13 bleiben daher `NOT_RUN`. Die ergänzende Evidence enthält die Einzelläufe und den CI-Stand zum Folgecommit.

Beide Freigabesperren bleiben `false`. Für R202-F1 erfolgt kein Main-Sync.

## Nächster Schritt

STOP zur TL-Schlussabnahme. Kein Ready, kein Merge, kein Deploy, keine Aktivierung.
