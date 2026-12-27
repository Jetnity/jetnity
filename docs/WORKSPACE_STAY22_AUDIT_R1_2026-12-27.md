# WORKSPACE-STAY22-AUDIT-R1 — Stay22-Browsernachweis aktualisieren

Stand: 27.12.2026  
Auftrag: verbindlicher TL-Auftrag G aus «Jetnity Arbeitsplan Update 14»  
Art: Testpflege. Kein Produktauftrag.  
Basis: `main` `53d85c310e9aa9962a3f952c152534ecbf196100`  
Branch: `fix/workspace-stay22-audit-r1-20261227`  
Schreibkorridor: `scripts/stay22-browser.mjs`, `scripts/workspace-stay22-audit-r1/**`, dieses Dokument  
Unverändert: Produktcode, Pflicht-CI-Tests, `docs/ACTIVE_WORK_STATUS.md`, `ROADMAP.md`, `DESIGN_SYSTEM.md`, `DECISIONS.md`  
Kein Ready, kein Merge, kein Deploy, CHF 0. Keine echte Stay22-Abfrage, keine Production-/Dev-Datenbank.

## 1. Reproduktion auf unverändertem Main

Umgebung: Node `v22.24.0`, Playwright `1.55.0`, lokaler Production-Build von `53d85c31…` auf `http://127.0.0.1:3970`.  
Zugangsdaten: nur Platzhalter `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:9`.  
Originalskript-Blob `dd1e1c1ea280bda1cbbd82f49f9ddc476ff9905f`, SHA-256 `cfbdf3db0dde63f8d65fb713264fca9fedc35c35a48d0a83c8b5d82d07cf8b57`.

`STAY22_BROWSER_CASE='Desktop Chromium' node scripts/stay22-browser.mjs http://127.0.0.1:3970` endete mit Exit 1:

```
locator.selectOption: Timeout 15000ms exceeded.
waiting for locator('form.stay22-search').getByRole('combobox', { name: 'Hotelsterne', exact: true })
```

Protokoll: `scripts/workspace-stay22-audit-r1/nachweise/vorher-original-desktop-chromium.log`.

## 2. Veraltete Testbedienung, kein Produktfehler

Die aktuelle Oberfläche gruppiert Lage und Filter unter dem zugeklappten Block «Lage und Filter». «Hotelsterne» liegt im DOM, ist vor dem Öffnen aber nicht bedienbar. Nach regulärem Öffnen sind Suchumgebung, Hotelsterne, Gästebewertung, Preisanzeige und Währung sichtbar. Das ist eine veraltete Testbedienung.

Einzeln nachgewiesen, ohne pauschale Neufassung:

| Historische Annahme | Aktuelle Oberfläche | Einordnung |
| --- | --- | --- |
| `Hotelsterne` / `Gästebewertung` direkt im Formular | erst nach «Lage und Filter» | veraltete Bedienung |
| `Anreise`/`Abreise` als `fill()`-Felder | Kalenderknöpfe `Anreise: TT.MM.JJJJ` | veraltete Bedienung |
| Etappenleiste «Aufenthalt wählen», «Alle Reiseziele ansehen», `.org-stages` | Reiseziel-Auswahl | veraltete Bedienung |
| Kinder/Zimmer als Combobox, Vorbelegung 2 Erwachsene | Zähler, Belegung bleibt offen | veraltete Bedienung |
| Suche ohne Belegung prüft zuerst das Abreisedatum | zuerst «Bitte wähle Erwachsene, Kinder und Zimmer.» | aktuelle Produktregel |
| Abreise = Anreise per Feld setzen | Kalendertag ist gesperrt | aktuelle Kalenderregel |
| `Suchen` bleibt nach der ersten Suche | danach «Aktualisieren» | veraltete Bedienung |
| Datums-/Filteränderung entfernt den Rahmen sofort | Hinweis «Du hast die Suche geändert…», Rahmen bleibt bis «Aktualisieren» | aktuelle UX, kein Anbieteraufruf |
| Reiterwechsel entfernt den Hotelrahmen aus dem DOM | Unterkunftsbereich bleibt `hidden`/`inert` | aktuelle UX |
| «Ausblenden» | zugänglicher Name «Angebote ausblenden» | veraltete Bedienung |
| `.stay22-viewactions button[title="Vergrössern"]` | `button[title="Vergrössern"]` in `.stay22-panel` | veraltete Bedienung |
| Plan: `.et-tabs` «Übersicht», «Unterkunft nahe einem Reiseort» | «Überblick», «Unterkünfte nahe» | veraltete Bedienung |
| «Ort in Bangkok» | «Adresse oder Ort in Bangkok» | veraltete Bedienung |
| `minguestrating=8` | Oberfläche weiter 8/10, Embed sendet 4 auf der Fünf-Punkte-Skala | dokumentierte Abbildung in `lib/providers/stay22/suche.ts` |
| Ko-Chang-Zeitraum 14.–18. Tag bei Reiseende am 14. Tag | Zeitraum ausserhalb des Reisekalenders bleibt offen | Fixture an den bestehenden Datumsvertrag angepasst |
| Filter je Etappe auf 0 zurück | Filter und Belegung gelten für die ganze Suche | aktuelle Produktregel |
| HTTP-Lauf in Playwright-WebKit | Build sendet `upgrade-insecure-requests`; WebKit lädt Loopback nur über lokalen TLS-Vorsatz | bekannte Prüfumgebung, kein Produktfehler |

Es wurde kein Produktfehler festgestellt. Produktcode blieb unverändert.

## 3. Korrektur

Nur die Testbedienung in `scripts/stay22-browser.mjs` wurde angepasst:

1. «Lage und Filter» wird regulär geöffnet; die danach sichtbaren Filter werden geprüft.
2. Daten, Belegung und Reiseziel nutzen die aktuellen Bedienelemente.
3. Fachliche Zusicherungen bleiben: keine Anbieteranfrage vor ausdrücklicher Suche, Suchparameter, Zählerparität 2 Erwachsene / 1 Kind / 2 Zimmer, POI-/Ansichtsparität, unveränderte Gastreise, kontrollierte lokale Anbieterantwort.
4. Nach History-Navigation wird die Belegung erneut gesetzt, weil sie nicht aus `travellers` abgeleitet wird.
5. Fremde Netzziele ausser der lokal simulierten Stay22-Antwort werden im Test abgebrochen.

Keine Assertion wurde entfernt, um einen Produktfehler zu verdecken. Die ungültige Abreise ist über den Kalender nicht mehr setzbar; der Test prüft die Sperre und weiterhin, dass unvollständige Belegung und unbestätigter Ort keinen Anbieteraufruf auslösen.

## 4. Nachher-Matrix

Gleicher Production-Build, Chromium über HTTP, WebKit über lokalen TLS-Vorsatz `https://127.0.0.1:3971`.

| Fall | Ergebnis | Dauer |
| --- | --- | --- |
| Desktop Chromium | PASS | 20694 ms |
| Mobile Chromium | PASS | 19206 ms |
| iPhone WebKit | PASS | 16803 ms |
| Small mobile Chromium, 320 px | PASS | 21778 ms |

Rohdaten: `scripts/workspace-stay22-audit-r1/nachweise/`.

## 5. Geschützte Hashes

Vorher = `main` `53d85c31…`. Nachher unverändert, ausser dem Testskript.

| Datei | SHA-256 vorher | SHA-256 nachher |
| --- | --- | --- |
| `scripts/stay22-browser.mjs` | `cfbdf3db0dde63f8d65fb713264fca9fedc35c35a48d0a83c8b5d82d07cf8b57` | `a50d6dc417b50602748c720c8b5a095b9d7e6cc418a0260ae96098693365ac19` |
| `components/trips/organisieren/Hotelsuche.tsx` | `d4aeec9eb375e4f0879c7de9ad0ecd23b67d44c577038dd36b8a4d48a3e26c61` | unverändert |
| `components/trips/organisieren/Stay22Ergebnisse.tsx` | `faf216a8b60d65a67d8f61c3734e34306a090fb5a6a571120ffb603dc8a2db17` | unverändert |
| `lib/providers/stay22/suche.ts` | `29f84d5ace149df3640a253a47c4b645487f61aacaed3aed6f7c9a2f798cee21` | unverändert |
| `docs/ACTIVE_WORK_STATUS.md` | `26f970e08b17e622a66fca8d06409374f5050922ad0635016a79c472cad31000` | unverändert |
| `ROADMAP.md` | `f3eb34c36692a54802bf59c3383db3885c4529dd38cbd8090012f5e4a855a93b` | unverändert |
| `DESIGN_SYSTEM.md` | `82ee7b07ee010e7db551c0e0cc1b787961d17ef8c63f545acaca93b3545f9e40` | unverändert |
| `DECISIONS.md` | `07b911a3e7dd02e2fe26e1ac789d870be25dbe64cef6ea8eb25f7014b083da56` | unverändert |

## 6. Grenzen

Playwright-WebKit ist nicht natives Safari. Der TLS-Vorsatz ändert den Build nicht. Es gab keine echte Stay22-Inventarprüfung und keine Buchung.

## 7. R2 — Exact-Head-Nacharbeit

Auftrag: STAY22-AUDIT-R2 nach CHANGES REQUIRED auf `740186e966a3e404ab19855ec3dd339010d498ef`.  
Weiterhin nur Testpflege. `minguestrating=4` und Reiseende `date(18)` bleiben, wie vom TL akzeptiert.  
R1-Nachweise archiviert unter `scripts/workspace-stay22-audit-r1/nachweise/r1/`.

### R2.1 Validierung und Fehlerfokus

- Unvollständige Belegung: Alert «Bitte wähle Erwachsene, Kinder und Zimmer.», Gäste-Auslöser `data-invalid=true`, `aria-describedby` auf die Fehlermeldung, Tastaturfokus auf `button[name=gaeste]`, kein Anbieteraufruf.
- Vollständige Belegung, unvollständiger Zeitraum (Wat Pho ohne Daten): Alert zur An-/Abreise, Anreise `data-invalid=true`, `aria-describedby` auf die Fehlermeldung, Fokus auf `button[name=anreise]`, kein Anbieteraufruf.
- Die Oberfläche setzt `data-invalid` und `aria-describedby`, nicht `aria-invalid`. Das ist die aktuelle zugängliche Fehlerführung.

### R2.2 Anbieteraufrufe und Ergebnisaktualisierung

- Vor der ersten Suche steht «Suchen», danach «Aktualisieren».
- Nach Datumsänderung und ausdrücklichem Aktualisieren: Aufrufzähler +1 und neue Parameter `checkin=date(11)`, `checkout=date(14)`, `adults=2`, `children=1`, `rooms=2`.
- Flüge → Unterkunft: Aufrufzahl unverändert.
- Unbestätigtes Reiseziel: direkte Zählerprüfung, kein neuer Aufruf.
- Browser-Zurück und -Vorwärts: getrennte Zählervergleiche, kein Anbieteraufruf.
- Nach History-Wiederherstellung prüft die ausdrückliche Suche die Belegungsparameter.

### R2.3 Unverändertheit des Reisegraphen

`addInitScript()` schreibt die Gastreise nur, wenn `localStorage` noch leer ist. Der Graph wird nach erstem Laden, Plan-Navigation, Handoff, Zurück, Vorwärts und am Fallende gegen den einmal gesetzten Sollzustand gelesen. Es gibt keine Wiederherstellung während der Prüfung.

### R2.4 Reiseweite Filter und Belegung

Nach gesetzter Belegung 2/1/2, 4 Sternen und Bewertung 8 bleiben diese Werte beim Wechsel Bangkok ↔ Ko Chang gleich. Die Datumsentwürfe bleiben getrennt: Ko Chang behält `date(15)`/`date(18)`, Bangkok behält `date(10)`/`date(14)`.

### 17 historische Änderungen und Nachweise

| Nr | Historische Änderung | Nachweis im Test |
| --- | --- | --- |
| 1 | Hotelsterne/Gästebewertung hinter «Lage und Filter» | Start zugeklappt; nach Öffnen sichtbar |
| 2 | Kalender statt `fill()` | `datumSetzen` / `zeitraumSetzen`, Aria-Label `TT.MM.JJJJ` |
| 3 | Reiseziel statt Etappenleiste | `selectOption('far'|'bkk'|'near')` |
| 4 | Zähler statt Kinder/Zimmer-Combobox | `belegungSetzen(2,1,2)` |
| 5 | Belegung vor Datumsprüfung | R2.1 Occupancy-Alert, Fokus, Zähler 0 |
| 6 | Kalender sperrt Abreise = Anreise | Same-Day-Taste `disabled` |
| 7 | «Suchen» wird «Aktualisieren» | R2.2 Beschriftungsprüfung |
| 8 | Änderungshinweis statt sofortigem Rahmenabbau | `sucheGeaendert`, Zähler unverändert bis Aktualisieren |
| 9 | Reiterwechsel lässt Rahmen `hidden`/`inert` | Sichtbarkeit plus R2.2 Zähler |
| 10 | «Angebote ausblenden» | Klick auf den aktuellen Namen |
| 11 | Vergrössern in `.stay22-panel` | Fokus- und Sichtprüfung nach Schliessen |
| 12 | «Überblick» / «Unterkünfte nahe» | Plan-Handoff |
| 13 | «Adresse oder Ort in Bangkok» | Textsuche Hauptbahnhof |
| 14 | `minguestrating=4` | TL akzeptiert; Assertion bleibt |
| 15 | Reiseende `date(18)` | TL akzeptiert; Ko-Chang-Zeitraum gültig |
| 16 | Filter/Belegung reiseweit | R2.4 |
| 17 | WebKit über TLS-Vorsatz | Matrixfall iPhone WebKit |

### R2-Matrix

Gleicher Production-Build `pnOLFqeWY-XYRNq5xFnkR`, Skript-SHA-256 `fbaf9bd4b12ff168f932626b18b452b34aa2fb41bdf6a22e30ea95270f77e6e6`.

| Fall | Ergebnis | Dauer |
| --- | --- | --- |
| Desktop Chromium | PASS | 23931 ms |
| Mobile Chromium | PASS | 24178 ms |
| iPhone WebKit | PASS | 21495 ms |
| Small mobile Chromium, 320 px | PASS | 23983 ms |

Die Matrix ist an Head `d6455c676f6a486661987f5565220a13c2d10895`, Tree `d0a29f4b59ea1ba15b3b0e43afd844668f6f9553`, Build `pnOLFqeWY-XYRNq5xFnkR` und Skript-SHA-256 `fbaf9bd4b12ff168f932626b18b452b34aa2fb41bdf6a22e30ea95270f77e6e6` gebunden.

Rohdaten: `scripts/workspace-stay22-audit-r1/nachweise/r2/`.

### 10 geschützte Hashes

Vorher = nachher = `main` `53d85c31…`:

| Datei | SHA-256 |
| --- | --- |
| `components/trips/organisieren/Hotelsuche.tsx` | `d4aeec9eb375e4f0879c7de9ad0ecd23b67d44c577038dd36b8a4d48a3e26c61` |
| `components/trips/organisieren/Stay22Ergebnisse.tsx` | `faf216a8b60d65a67d8f61c3734e34306a090fb5a6a571120ffb603dc8a2db17` |
| `components/trips/organisieren/auswahl/Suchkalender.tsx` | `b96717b807470fd2ce7268c07031fcb9ccc96e0b60a8d1bc7efe4c7925aae2f7` |
| `components/trips/organisieren/suchleiste/Suchpopover.tsx` | `0da766a8aa20f77b8ef57d5b7ec1aa03de99961cc62d6af9e09ee45671570a90` |
| `components/trips/reiseplan/Aufenthalt.tsx` | `11accdc9d93c3070a501ceb39a61be35e2cb0580fad1ebddff5462c7c53c287b` |
| `lib/providers/stay22/suche.ts` | `29f84d5ace149df3640a253a47c4b645487f61aacaed3aed6f7c9a2f798cee21` |
| `docs/ACTIVE_WORK_STATUS.md` | `26f970e08b17e622a66fca8d06409374f5050922ad0635016a79c472cad31000` |
| `ROADMAP.md` | `f3eb34c36692a54802bf59c3383db3885c4529dd38cbd8090012f5e4a855a93b` |
| `DESIGN_SYSTEM.md` | `82ee7b07ee010e7db551c0e0cc1b787961d17ef8c63f545acaca93b3545f9e40` |
| `DECISIONS.md` | `07b911a3e7dd02e2fe26e1ac789d870be25dbe64cef6ea8eb25f7014b083da56` |

## 8. R3 — Exact-Head-Nacharbeit

Auftrag: STAY22-AUDIT-R3 nach CHANGES REQUIRED auf `ce6815736e96f385ba7364d27920de3646cc8ea1`.  
Weiterhin nur Testpflege. R2.1 bleibt PASS. `minguestrating=4` und Reiseende `date(18)` bleiben.  
R1- und R2-Nachweise bleiben unverändert unter `nachweise/r1/` und `nachweise/r2/`.

### R3.1 Eindeutige Suchaufrufprüfung

Unmittelbar vor jeder gültigen Suche oder Aktualisierung wird der Aufrufzähler gelesen. Danach gilt `calls.length === before + 1`, und die Parameter genau dieses neuen Aufrufs `calls[before]` werden geprüft. Das gilt für die erste Suche, dieselbe Suche, die Suche nach «Angebote ausblenden», die Datumsaktualisierung, die Suche nach unbestätigtem Ziel, die Filteraktualisierung, die Textsuche, die Suche ohne POIs, die History-Wiederherstellung und die Desktop-Paris-Suchen.

Nach allen Filteränderungen (Sterne, Bewertung, Preisanzeige, Suchumgebung) und vor «Aktualisieren» bleibt der Zähler unverändert. Blockierte Suchen, Reiterwechsel, Einwilligung und History behalten ihre bisherigen Zählervergleiche.

### R3.2 Einmalige Fixture-Initialisierung

Die Gastreise wird über ein Session-Flag genau einmal pro frischem Testkontext geschrieben. Spätere Dokumentnavigationen schreiben die Fixture nicht erneut, auch wenn `localStorage` geleert wurde. Die vorhandenen Graphvergleiche bleiben.

Isolierte Gegenprobe mit derselben synthetischen Fixture: Graph setzen, Eintrag löschen, erneut navigieren. Der Eintrag bleibt leer. Die Integritätsprüfung erkennt den fehlenden Graphen. Nachweis: `nachweise/r3/gegenprobe.json`.

### R3.3 Rückkehr nach Ko Chang

Beim abschliessenden Wechsel zurück zu Ko Chang prüft der Test Anreise `date(15)`, Abreise `date(18)`, Belegung 2 Erwachsene / 1 Kind / 2 Zimmer, 4 Sterne und Bewertung 8.

### R3.4 Gebundene Browsermatrix

Die R3-Matrix baut den lokalen Production-Stand aus dem eingefrorenen Code-Head neu, startet den Server und prüft die bediente Build-ID über `/_next/static/<BUILD_ID>/_buildManifest.js`.

Gebunden an Code-Head `fe644657a0961f1cb027445bb74900b761ef2bd7`, Tree `a8c4239e75e4d8ccd8b6cd36ecbed307752d4767`, Build `m5-lNqWe890ZcC_TTlmPo`, bediente Build-ID `m5-lNqWe890ZcC_TTlmPo`, Skript-SHA-256 `cf9bccc9dc36dd7b80a9d4d5a3c87ceaecc315d48344a8e3f29cc212d403030c`, Fixture `trip-stay22-browser`.

| Fall | Ergebnis | Dauer |
| --- | --- | --- |
| Desktop Chromium | PASS | 24261 ms |
| Mobile Chromium | PASS | 24188 ms |
| iPhone WebKit | PASS | 22850 ms |
| Small mobile Chromium, 320 px | PASS | 24207 ms |
| Gegenprobe Fixture | PASS | 985 ms |

Rohdaten: `scripts/workspace-stay22-audit-r1/nachweise/r3/`. Die 10 geschützten Hashes bleiben unverändert.

### R3 CI-Hinweis

Exact-Head `b7be21174b7fd9bf62383a5a186d84655aeedd68`, CI-Lauf `52097950317`: Vercel SUCCESS. `Repository verification` scheiterte an einem Test ausserhalb des R3-Korridors: `lib/ui/white-mint-home-workspace-1/browser.test.ts`, «workspace uses the neutral values in light and dark», Kontrast «Reise planen» 3.09 und «Hell» 1.70. R3 ändert weder diese Testdatei noch Produktcode. Derselbe Test lief lokal auf diesem Stand PASS. `Typecheck, Lint & Build` fiel nur, weil die Core-Familie nicht grün war. Dieser Hinweis löst den Exact-Head-Lauf erneut aus.

## 9. R4 — Exact-Head-Nacharbeit

Auftrag: STAY22-AUDIT-R4 nach CHANGES REQUIRED auf `c37365ae321b759ac8f73e6b48f338ea81dcf112`.  
R3.2, R3.3, R3.4 und die unveränderte R1/R2-Evidence bleiben PASS. Verbleibender Befund: R3.1.  
`scripts/workspace-stay22-audit-r1/matrix.mjs` bleibt unverändert und wurde mit `--out scripts/workspace-stay22-audit-r1/nachweise/r4` aufgerufen.  
R1-, R2- und R3-Nachweise bleiben unverändert.

### R4.1 Zähler vor Textsuche und POI-Wechsel

Der Aufrufzähler wird vor dem Wechsel zur Textsuche und vor der Texteingabe gelesen. Ebenso vor dem Ausschalten der POIs. Nach diesen Änderungen und unmittelbar vor dem ausdrücklichen Suchaufruf bleibt der Zähler unverändert. Danach gilt genau ein neuer kontrollierter Aufruf mit den erwarteten Parametern.

Vor der ersten gültigen Suche verlangt der Test weiterhin exakt null Anbieteraufrufe.

### R4.2 Gegenprobe mit lokaler Netzwerkabschottung

Die Fixture-Negativgegenprobe verwendet dieselbe lokale Netzwerkabschottung wie die vier regulären Browserprofile: lokale Anfragen laufen weiter, Stay22 wird kontrolliert abgefangen, alle übrigen Hosts werden abgebrochen.

### R4.3 Gebundene Browsermatrix

Frischer Production-Build aus Code-Head `f6783b696271ac5b62d6413e276489c32c73271a`, Tree `43a8f6087bd6dc1ba93a8dfb5953330b6e47c9d1`, Build `yXFRrKQwmIPtQGRrN5DhP`, bediente Build-ID `yXFRrKQwmIPtQGRrN5DhP`, Skript-SHA-256 `3fb9d4cf9f0ef4191071ae6fd09cf934f322fabada61f058dc45b8b4eedc0073`, Fixture `trip-stay22-browser`.

| Fall | Ergebnis | Dauer |
| --- | --- | --- |
| Desktop Chromium | PASS | 22526 ms |
| Mobile Chromium | PASS | 23210 ms |
| iPhone WebKit | PASS | 21323 ms |
| Small mobile Chromium, 320 px | PASS | 22763 ms |
| Gegenprobe Fixture | PASS | 890 ms |

Rohdaten: `scripts/workspace-stay22-audit-r1/nachweise/r4/`. Die 10 geschützten Hashes bleiben unverändert.

## 10. SYNC-1 — Merge auf Main `5fac559aa4b5518e31669dc6235618b06bfac33a`

Auftrag: STAY22-AUDIT-SYNC-1 nach inhaltlichem R4-PASS auf `9dda1e0a01acd9a011a3de4f332c8bc262d6282b`.  
Regulärer Merge von `main` `5fac559aa4b5518e31669dc6235618b06bfac33a`, kein Rebase, kein Force-Push.  
R4-Testlogik unverändert: `scripts/stay22-browser.mjs` SHA-256 `3fb9d4cf9f0ef4191071ae6fd09cf934f322fabada61f058dc45b8b4eedc0073`.  
`matrix.mjs` unverändert, aufgerufen mit `--out scripts/workspace-stay22-audit-r1/nachweise/sync-5fac559a`.  
R1–R4-Nachweise unverändert.

### Vorgelagerte Main-Änderung

`main` wanderte von `53d85c310e9aa9962a3f952c152534ecbf196100` auf `5fac559aa4b5518e31669dc6235618b06bfac33a` durch Merge von PR #1407 (`integration/workspace-a-d-20261227`).  
Von den 10 geschützten Dateien änderte sich nur `DESIGN_SYSTEM.md`. Grund: PO-CANVAS-R1 setzt den hellen Seitengrund von `#F7F8F6` auf `#F2F7F4` und dokumentiert `--white-mint-canvas` / `--thema-canvas`. Die übrigen neun geschützten Dateien sind bitgleich mit dem alten und dem neuen Main.

| Datei | Pin bis R4 / altes Main | Pin nach Sync / neues Main | Grund |
| --- | --- | --- | --- |
| `components/trips/organisieren/Hotelsuche.tsx` | `d4aeec9eb375e4f0879c7de9ad0ecd23b67d44c577038dd36b8a4d48a3e26c61` | unverändert | keine Main-Änderung |
| `components/trips/organisieren/Stay22Ergebnisse.tsx` | `faf216a8b60d65a67d8f61c3734e34306a090fb5a6a571120ffb603dc8a2db17` | unverändert | keine Main-Änderung |
| `components/trips/organisieren/auswahl/Suchkalender.tsx` | `b96717b807470fd2ce7268c07031fcb9ccc96e0b60a8d1bc7efe4c7925aae2f7` | unverändert | keine Main-Änderung |
| `components/trips/organisieren/suchleiste/Suchpopover.tsx` | `0da766a8aa20f77b8ef57d5b7ec1aa03de99961cc62d6af9e09ee45671570a90` | unverändert | keine Main-Änderung |
| `components/trips/reiseplan/Aufenthalt.tsx` | `11accdc9d93c3070a501ceb39a61be35e2cb0580fad1ebddff5462c7c53c287b` | unverändert | keine Main-Änderung |
| `lib/providers/stay22/suche.ts` | `29f84d5ace149df3640a253a47c4b645487f61aacaed3aed6f7c9a2f798cee21` | unverändert | keine Main-Änderung |
| `docs/ACTIVE_WORK_STATUS.md` | `26f970e08b17e622a66fca8d06409374f5050922ad0635016a79c472cad31000` | unverändert | keine Main-Änderung |
| `ROADMAP.md` | `f3eb34c36692a54802bf59c3383db3885c4529dd38cbd8090012f5e4a855a93b` | unverändert | keine Main-Änderung |
| `DESIGN_SYSTEM.md` | `82ee7b07ee010e7db551c0e0cc1b787961d17ef8c63f545acaca93b3545f9e40` | `82055a9e87f1762b6eb1dd071a0aa622debd25dab8dd89cc11c3df5a739d96e2` | vorgelagerte #1407 / PO-CANVAS-R1 |
| `DECISIONS.md` | `07b911a3e7dd02e2fe26e1ac789d870be25dbe64cef6ea8eb25f7014b083da56` | unverändert | keine Main-Änderung |

### Sync-Matrix

Frischer Production-Build aus Merge-Head `5c60db0efef5d8f2297bfba9a6ea0d83b02b8a79`, Tree `110f1f45b883f28467b0fd4931577034bce28f89`, Build `CfSLlfBVMx18o4xC2h5ZV`, bediente Build-ID `CfSLlfBVMx18o4xC2h5ZV`, Skript-SHA-256 `3fb9d4cf9f0ef4191071ae6fd09cf934f322fabada61f058dc45b8b4eedc0073`.

| Fall | Ergebnis | Dauer |
| --- | --- | --- |
| Desktop Chromium | PASS | 23837 ms |
| Mobile Chromium | PASS | 23764 ms |
| iPhone WebKit | PASS | 22255 ms |
| Small mobile Chromium, 320 px | PASS | 23313 ms |
| Gegenprobe Fixture | PASS | 1053 ms |

Rohdaten: `scripts/workspace-stay22-audit-r1/nachweise/sync-5fac559a/`.
