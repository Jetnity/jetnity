# TRAVELPAYOUTS-CONSENT-P1 – DP-R1.1

Stand: 29. Dezember 2026  
Auftrag: «Jetnity Arbeitsplan Update 15», TRAVELPAYOUTS-CONSENT-P1  
Zustand: `PREPARED_DISABLED / UNACTIVATED`  
Branch: `feat/travelpayouts-consent-p1-20261229`  
Freigegebene Main-Basis: `a68ce5861bfe97fd9ed80af4d633bc5c2c68cdf3`  
Basis-Tree: `52dd1da1d31e400f54fb4a9473b0b77966df3cbd`  
Kosten: CHF 0  
Ready/Merge/Deploy/Aktivierung: nein

`docs/ACTIVE_WORK_STATUS.md` bleibt unverändert, weil der Schreibkorridor diese Datei nicht erlaubt. Dieser Bericht ist der persistierte Arbeitsstand dieses Slices.

Vor der Branch-Erstellung wurde `origin/main` erneut gelesen: Commit `a68ce5861bfe97fd9ed80af4d633bc5c2c68cdf3`, Tree `52dd1da1d31e400f54fb4a9473b0b77966df3cbd`. Die Pflicht-CI auf dieser Main-SHA war grün.

## Ziel

Technische Vorbereitung einer wirksamen Einwilligungsprüfung und eines wirksamen Widerrufs für den eingebetteten Travelpayouts-Flugrahmen. Fehlende, ungültige oder widerrufene Einwilligung sperrt jede Einbettung. Die vorhandene PrivacyBee-CMP-Architektur bleibt die einzige Einwilligungsquelle.

Dieser Slice hebt DP-R1.1 nicht allein auf. Der echte CMP- und Anbieternachweis bleibt `TRAVELPAYOUTS-RELEASE-D0`. Die Zuordnung der erforderlichen Einwilligungszwecke wird nicht geraten. Bis zu dieser Prüfung gilt konservativ: nur eine ausdrückliche, aktuell gültige CMP-Lesung mit erfüllten optionalen Kategorien darf den Rahmen öffnen.

## Schreibkorridor

Gegenüber `main` `a68ce5861bfe97fd9ed80af4d633bc5c2c68cdf3` wurden nur freigegebene Pfade geändert oder angelegt:

- `lib/providers/travelpayouts/rahmen.ts`
- `lib/providers/travelpayouts/rahmen.test.ts`
- `lib/providers/travelpayouts/suche.test.ts`
- `components/trips/organisieren/fluege/Flugergebnisse.tsx`
- `lib/trips/flug-inline-p1.browser.test.ts`
- `lib/trips/flug-inline-p2.browser.test.ts`
- `lib/legal/travelpayouts-consent-p1/**`
- `lib/legal/travelpayouts-datenschutz-p1/seite.test.ts`
- `app/(public)/privacy/page.tsx`
- `docs/WORKSPACE_TRAVELPAYOUTS_CONSENT_P1_2026-12-29.md`

`components/trips/organisieren/Flugsuche.tsx` blieb unverändert. Die erneute bewusste Suche läuft weiter über «Suchen», «Aktualisieren» und «Erneut laden».

Nicht geändert: globale PrivacyBee-CMP-Freigabe, Kill-Switch, Widget-Host, CSP, CI-Workflows, Datenbank, Auth, RLS, `CMP_RELEASE_AUTHORIZED`.

## Umsetzung

`flugDatenschutzErlaubt()` erlaubt den Rahmen nur noch bei `read.status === 'explicit'` und `optionalSatisfied === true`. Fehlt die CMP-API, ist sie fehlerhaft, inkonsistent, ohne ausdrückliche Einwilligung oder nicht mehr verfügbar, bleibt die Einbettung gesperrt. Der frühere Fail-open-Pfad bei fehlender API und `CMP_RELEASE_AUTHORIZED = false` ist entfernt.

Die Laufzeit liest weder Query-Parameter noch LocalStorage, SessionStorage oder Client-Schalter. Der bisherige Session-Latch `jetnity:flugsuche-cmp-observed` ist für Travelpayouts entfallen, weil eine fehlende API ohnehin sperrt.

Widerruf, Fokus, `pageshow` und `privacybee:consent-changed` prüfen erneut. Ablehnung entfernt den Rahmen. Nach dem Entfernen bleiben verspätete Status- und Höhenmeldungen wirkungslos. Eine spätere Einwilligung lädt den Rahmen nicht selbst nach.

`Flugergebnisse` zeigt die Sperre ohne vorgetäuschte Widerrufsoberfläche. Die offizielle Schaltfläche `PrivacyBeeCmpPreferences` erscheint nur, wenn die bestehende CMP-Funktion tatsächlich sichtbar ist.

Die Datenschutzseite beschreibt Sperre, Widerruf, erneute bewusste Suche und die weiterhin nicht freigeschaltete gemeinsame Einwilligungsverwaltung. Kundensichtbare Texte enthalten kein «KI».

## Unveränderte globale Schutzschalter

- `lib/privacy/privacybee-cmp/vertrag.ts`: `CMP_RELEASE_AUTHORIZED = false as const`
- Kill-Switch-Wert bleibt `aus` über `PRIVACYBEE_KILL_SWITCH_AUS`
- `serverReleaseAllowsCmp()` bleibt falsch, solange die Release-Konstante falsch ist
- Production-Bootstrap lädt das CMP-Banner weiter nur bei Release, ohne Kill-Switch und auf dem lizenzierten Host
- `components/privacy/PrivacyBeeCmpPreferences.tsx` bleibt an `bakedProductionGateAllows` gebunden

Solange die globale CMP-Freigabe falsch ist, existiert in Production keine CMP-API. Die neue Fail-closed-Prüfung sperrt den Flugrahmen dann ohne Anbieteranfrage.

## Abnahmematrix C01–C14

| ID | Nachweis | Stand |
| --- | --- | --- |
| C01 | Ohne CMP-API kein Rahmen und keine Anbieteranfrage | PASS lokal, Vertrag und Browser Chromium/WebKit |
| C02 | Ohne ausdrückliche gültige Einwilligung keine Anbieteranfrage | PASS lokal |
| C03 | Fehlerhafte, inkonsistente oder verschwundene CMP-API sperrt | PASS lokal |
| C04 | Globale Release-Sperre und Kill-Switch unverändert | PASS, Quellen unverändert, Konstante `false` |
| C05 | Query, LocalStorage, SessionStorage und Client-Schalter öffnen nicht | PASS lokal |
| C06 | Positiver Fall nur mit isoliertem CMP-Testmock | PASS lokal, synthetischer Rahmen, keine echte Anbieteraktivierung |
| C07 | Nach Einwilligung erneute bewusste Suchaktion, kein automatisches Nachladen | PASS lokal |
| C08 | Widerruf entfernt den Rahmen unverzüglich | PASS lokal |
| C09 | Verspätete Status- und Höhenmeldungen bleiben wirkungslos | PASS lokal |
| C10 | Nach Widerruf keine automatische Wiederöffnung; Formularbestand bleibt | PASS lokal |
| C11 | Offizielle Einstellungen nur bei verfügbarer CMP-Funktion; keine vorgetäuschte Oberfläche | PASS lokal, Button in Werkbank unsichtbar |
| C12 | FLUG-INLINE-P1/P2, vier Kabinen, Höhenprotokoll, Booking-Fallback | PASS lokal Chromium; P1/P2 WebKit bis auf einen Last-Flake, isolierte Wiederholung PASS |
| C13 | Chromium und Playwright-WebKit, 1440/1280/768/390/375, Hell/Dunkel, Netzwerkprotokoll | PASS lokal |
| C14 | Exact-Head-CI, SHA-gebundenes Evidence-ZIP, unveränderte Schutzschalter | CI folgt auf dem Draft-PR; ZIP nach Exact-Head |

Android/TalkBack: `NOT_RUN`, kein Blocker.

## Tests

Lokal ausgeführt:

- `lib/providers/travelpayouts/rahmen.test.ts`
- `lib/providers/travelpayouts/suche.test.ts`
- `lib/legal/travelpayouts-consent-p1/vertrag.test.ts`
- `lib/legal/travelpayouts-consent-p1/browser.test.ts` mit Chromium und `ORGANISIEREN_WEBKIT=1`
- `lib/legal/travelpayouts-datenschutz-p1/seite.test.ts`
- `lib/legal/privacybee-integration.test.ts`
- `lib/trips/flug-inline-p1.browser.test.ts`
- `lib/trips/flug-inline-p2.browser.test.ts`
- `npm run typecheck`
- `npm run lint` (0 Fehler)
- `check:dead`, `check:exports`, `check:deps`, `check:api-schutz`, `check:schema-bezug`, `check:operating-mode`
- `npm run build`

Ergebnis der fokussierten Unit-/Vertragsgruppe: 40/40 PASS. Consent-Browser: 12/12 PASS in Chromium und Playwright-WebKit. P2: 6/6 PASS mit WebKit. P1 Chromium allein: 6/6 PASS. Im gemeinsamen P1/P2-WebKit-Lauf schlug `chromium: Fehler, langsames Laden und erfolgreiches erneutes Laden` einmal an `ladenBeginn` fehl; die isolierte Wiederholung war PASS. Keine Timeout-Erhöhung, kein Skip, keine abgeschwächte Fachassertion.

Positive Rahmentests setzen einen isolierten CMP-Testmock. Ohne diesen Mock bleibt der Rahmen gesperrt.

## Offene Punkte

- `TRAVELPAYOUTS-RELEASE-D0` bleibt die Anbieter- und CMP-Nachweisstufe.
- Die erforderliche Einwilligungszweck-Zuordnung ist offen und hier nicht vorweggenommen.
- `CMP_RELEASE_AUTHORIZED` bleibt `false`. Die sichtbare Fusszeilensteuerung bleibt unfreigeschaltet.
- Ein erfolgreicher synthetischer Consent-Test hebt DP-R1.1 nicht auf.
- Bereits übermittelte Anbieterdaten holt das Entfernen eines iframes nicht zurück.
- Production, Widget-Host-Deploy, echte Anbieteraufrufe und juristische Abschlussprüfung sind nicht Teil dieses Slices.
- Exact-Head-CI des Draft-PR ist der massgebende C14-Nachweis.

## Nächster Schritt

STOP zur unabhängigen Exact-Head-Abnahme durch den Technical Lead. Kein Ready, kein Merge, kein Deploy, keine Aktivierung.
