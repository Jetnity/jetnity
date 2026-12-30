# CMP-RELEASE-1 · PrivacyBee-Banner und Einwilligung vor dem ersten Widget

Stand 29.12.2026 · Jetnity Arbeitsplan Update 15 · Draft zur unabhängigen TL-Prüfung

**Release gesperrt.** Der Banner ist technisch vorbereitet. Die unabhängige Kontobestätigung D0 fehlt. Auch auf `jetnity.com` startet dieser Stand keinen Banner. Die gemeinsame Einwilligungsverwaltung und der Widerruf über die Fusszeile sind damit im Produkt nicht verfügbar. Stay22 und die Aktivitätswidgets bleiben ohne wirksame Einwilligung ebenfalls aus. Der Flugvergleich hat eine zusätzliche, geschlossene Freigabe. Die separate Booking.com-Suche bleibt erreichbar. Ihre echte Partnernavigation und die vollständige Übernahme der gewählten Suchdaten sind ungeprüft. Die No-Gap-Vorgabe bleibt verbindlich. Dieser Draft belegt keinen gleichwertigen Ersatz und erteilt keine Freigabe für einen Wechsel.

## CMP-RELEASE-1-R2-F2 · Widerruf ohne gemountete Aktivitätenansicht

**F201.** Der geprüfte Start von Draft #1428 war `2fc207bbae8ed4c5dd7166bd65ec1217aa671374`, Tree `265bad8a14841ed01e7a6bf7fd354f7e20ed7f24`, [CI #5531](https://github.com/Jetnity/jetnity/actions/runs/52606743095) 14/14. Der Arbeitsbaum war sauber. Main `3f61e676cea776c3f7212681cc20917f8edd28b0` mit [CI #5530](https://github.com/Jetnity/jetnity/actions/runs/52596205014) 12/12 war bereits enthalten. F2 folgt direkt auf F1.

Der Nachweis von F1 erfasste Widerrufe bei angemeldeter Oberfläche. Auf dem unveränderten Produktcode scheiterten fünf neue Chromium-Gegenproben. Nach vollständiger Abmeldung, Widerruf und erneuter Zustimmung lud der automatische Wiedereinstieg beide Anbieterrahmen nochmals. Bei Rückkehr vor erneuter Zustimmung lief bereits eine zweite interne Suche an. In der eigenständigen Ansicht blieb das gemeinsame Standardobjekt gesperrt, selbst nach einer bewussten Suche, bei einer anderen Reise und bei einer anderen Etappe.

**F202–F203.** Pro Dokument bleibt nach der ersten aktiven Suche ein gemeinsamer Beobachter für die vorhandenen CMP-Signale angemeldet. Er hält keine React-Komponenten. Verliert die aktuelle Live-Prüfung ihre Freigabe, endet die Generation der aktiven Suchabsichten. Der Beobachter meldet sich dabei ab. Der automatische Einstieg behält die Nummer seiner ursprünglichen Generation. Das Dokument speichert pro Einstieg höchstens eine solche Nummer, keine Einwilligung. Weder Cookies noch Web Storage oder Datenbank werden dafür verwendet. Ein neues Dokument beginnt ohne diese Zuordnung.

**F204–F206.** In der eigenständigen Ansicht gehören die Suchabsichten zur jeweiligen Reise und Etappe. Das Formular in «Organisieren» übergibt seine eigene Suche. Ein bewusster neuer Auftrag mit gültiger Einwilligung kann dasselbe Ziel öffnen, ohne den automatischen Einstieg wieder freizugeben. Jede Widget-Anzeige setzt die aktuelle Anbieter- und CMP-Prüfung voraus. Ein bewusster nativer Suchauftrag bleibt auch bei verweigerter optionaler Zustimmung möglich.

**F207–F209.** Die neuen Tests verwenden eine synthetische CMP, den echten Aktivitätenpfad und lokal beantwortete Dokumente für Viator und GetYourGuide. Sie prüfen `root.unmount()`, die leere Oberfläche, die Zahl der Listener und die kumulierten Anfragen. Ein separater Test durchläuft 20 An- und Abmeldungen mit Widerruf. Alle drei F1-Fälle prüfen weiterhin die exakten Embed-Zahlen. Beim bewussten Absenden unter Ablehnung verlangen sie jetzt gemäss F206 genau einen zusätzlichen nativen Aufruf. Die erneute Zustimmung darf keine weitere Anfrage auslösen. Der SHA-gebundene Prüfbericht enthält die Rohdaten und den tatsächlichen CI-Stand. WebKit 2203 ist lokal **NOT_RUN**, da die Laufzeit fehlt.

Alle vier Freigabeschalter bleiben `false`. No-Gap für Flüge gilt weiter. D0, D1B sowie echte Booking.com-Navigation und Suchdatenübernahme sind offen. AIRALO-P2 bleibt deaktiviert. Echter Feedabruf, AIRALO-P3-PRICES und alle bestehenden HOLDs bleiben gesperrt. Draft bis zur unabhängigen TL-Nachabnahme, CHF 0.

## Historischer Prüfstand CMP-RELEASE-1-R2-F1 · Widerruf einer Aktivitätensuche

**F101.** Draft #1428, Branch `feat/cmp-release-1-20261229`, sauberer Start `a9909fcbc2e60a334e708b227bc58953876831d2`, Tree `348b5a14d2ff8175e0bd7c554d161fe277e7cec9`. Die PR-Metadaten nannten noch die alte Basis `c4e43a83…`. Die direkte Abfrage der drei Git-Referenzen bestätigte den Start und Main `3f61e676cea776c3f7212681cc20917f8edd28b0` mit [CI #5530](https://github.com/Jetnity/jetnity/actions/runs/52596205014), Versuch 1, 12/12 erfolgreich. Merge `0a452cd912f43e04d4a3a3a946541516f3771f95` hat Start und Main in dieser Reihenfolge als Eltern. Der einzige von Main übernommene Unterschied ist der RP-Dokumentationsnachtrag. Die Korrektur folgt in einem eigenen Commit.

**F102.** Die frühere Aussage zu R105 galt nur für die geprüfte Ereignisfolge. Am Start-Head blockierte `retiredNotification` während der synchronen Benachrichtigung. Ein späteres Lesen durch React sah nach erneuter Zustimmung wieder eine Freigabe. Im isolierten Chromium-Versuch mit derselben Bangkok-Etappe stieg die Zahl der abgefangenen Einbettungen von zwei auf vier. Das geschah bei einem unabhängigen Rendern, beim Neuaufbau des Partnerbereichs und beim Neuaufbau des gesamten Formulars. Nur der Test und sein Harness wurden für diese Gegenprobe auf den Ausgangsstand übertragen.

**F103–F107.** Das Formular besitzt die Suchabsicht. Der Partnerbereich und beide Widget-Prüfungen sehen denselben Zustand. Eine Suche darf bei der ersten wirksamen Zustimmung öffnen. Verliert eine aktive Suche ihre Freigabe, endet sie dauerhaft. Das gilt auch beim direkten Lesen und bei unmittelbar aufeinanderfolgenden Ereignissen. Im laufenden Dokument merkt sich die Anwendung für den automatischen Wiedereinstieg nur widerrufene Paare aus Reise und Etappe. Ein reguläres Absenden bei gültiger Einwilligung erzeugt eine eigenständige Suche, auch am selben Ziel. Jede positive Anzeige verlangt weiterhin die aktuelle CMP-Prüfung. Es gibt keine gespeicherte Einwilligung, keinen Browser-Speichereintrag und keine Übertragung der Identität an Widgets. Ein vollständiger Seitenreload beginnt ein neues Dokument.

Die Testreihe `CMP-R105-F1` verwendet `Aktivitaeten`, `AktivitaetenBereich`, die echte Freigabekomponente und beide Rahmenrenderer. Sie prüft die Anzahl der Rahmen, der Embed-Anfragen und der internen Suchaufrufe nach jedem Übergang. Erneute Einwilligung, wiederholte CMP-Signale, Fokus, `pageshow`, späte Nachrichten, ein synthetisches Submit-Ereignis und eine Eingabe bei entzogener Zustimmung dürfen die Suche nicht reaktivieren. Nur der bewusste Klick bei gültiger Einwilligung lädt beide Testdokumente erneut. Der Snapshot-Test prüft zusätzlich Abmeldung, API-Verlust und die Unabhängigkeit einer zweiten Etappe.

**F108–F110.** Die bisherigen Prüfungen für Flug, Stay22, Aktivitäten und 12Go bleiben bestehen. Alle Anfragen des CMP-Tests werden lokal beantwortet oder abgebrochen. Im ersten Testaufbau verursachte das von Playwright injizierte Service-Worker-Skript in beiden undurchsichtigen Sandbox-Rahmen einen Browserfehler. Die neuen Fälle sperren Worker deshalb per `worker-src 'none'` auf allen Testdokumenten. Die Rahmen-Sandbox und die Prüfung auf Browserfehler bleiben bestehen. Chromium ist verfügbar. Playwright-WebKit 2203 ist **NOT_RUN**, da die Laufzeit fehlt und die Download-Hosts in der Cloud-Umgebung nicht zugelassen sind.

Der Exact-Head, Tree, beide Diffs, die Rohprotokolle und der tatsächliche CI- und Vercel-Stand gehören zur PR-Beschreibung und zum separaten SHA-gebundenen Paket. D0, D1B, echte Booking.com-Navigation und Suchdatenübernahme bleiben offen. No-Gap und sämtliche HOLDs gelten weiter, einschliesslich AIRALO-P2, echtem Feedabruf und AIRALO-P3-PRICES. Kein Release, CHF 0.

## Historischer Prüfstand CMP-RELEASE-1-R1-SYNC-1 · CMP-R1.1

Vor dem ersten Schreibschritt wurden Draft [#1428](https://github.com/Jetnity/jetnity/pull/1428), Branch und PR-Head `9285c53fd78356ec4e96e54e7ad2aeb77bd2ae7e` sowie Live-Main `c4e43a83e7dd284300ba4548002da2114f29445f` geprüft. [Main-CI #5527](https://github.com/Jetnity/jetnity/actions/runs/52576115787) meldete 12/12 erfolgreiche Jobs. Die PR-Metadaten zeigten noch die frühere Basis. Der direkte Git-Abgleich der drei Referenzen und die Abfrage von `main` bestätigten die vorgegebene Sync-Basis. Der lokale Merge `fd797fb4c8ddee2cf043230f4cd7fdcf8d7d6796` mit `git merge --no-ff` hat genau diese beiden Eltern. CMP-R1.1 folgt separat. Beide Commits gehen in einem normalen Push auf den bestehenden Branch.

| Kriterium | Umsetzung und Prüfung |
| --- | --- |
| R101–R102 | `providerCmpApi()` verlangt einen vollständigen Bootstrap, die Banner- und Anbieterfreigabe, den lizenzierten Host, inaktiven Kill-Switch, genau ein Skript, Load und Ready ohne Fehler. Die frühere Ausnahme für Komponenten ohne Bootstrap entfällt. Travelpayouts prüft auch im direkten Rahmenaufruf, vor dem Setzen von `src` und bei laufenden Signalen. Die Capability-Fassade prüft bei Anforderung, Gültigkeitsprüfung und Verbrauch. |
| R103–R104 | Die Einstellungen hängen an der Bannerbereitschaft. Selbst eine vollständig positive API bei reiner Bannerfreigabe liefert keinen Anbieterrahmen. Bei reiner Anbieterfreigabe bleibt auch die 12Go-Capability gesperrt. Einwilligung wird bei jedem Zugriff neu geprüft. Für Flug, Unterkunft und Aktivitäten müssen alle optionalen Kategorien zugestimmt sein. Die geprüfte 12Go-Policy verlangt unverändert explizite Analytics-Einwilligung mit konsistenten Einzelwerten. |
| R105 | Widerruf oder nachträglicher Skriptfehler entfernt die Rahmen. Die 12Go-Reservierung verfällt und bleibt unverwendbar. Eine frühere Suche wird durch Ready, Consent-Signal, Fokus, Seitenwiederherstellung und späte Rahmenmeldungen nicht wiederholt. Das bestehende Aktivitäten-Abo blockiert die automatische Wiederaufnahme bei diesen Signalen. Eine neue Aktivitätensuche prüft die Einwilligung erneut. |
| R106–R107 | Isolierte Positivfälle simulieren beide Freigaben und die Skriptbereitschaft. Playwright beantwortet den lizenzierten Ursprung ausschliesslich über lokale Antworten. Die CMP-Suite führt den echten Bootstrap mit abgefangenem Bannerskript aus. Die Regression umfasst Flug-P1/P2, Consent-P1, Stay22, Viator und GetYourGuide. Die 12Go-Prüfung umfasst den einmaligen Grant, abgewiesene Kopien und Widerruf. Keine Timeout-Erhöhung, keine neuen Skips. |
| R108–R109 | Alle 35 von Main übernommenen Dateien einschliesslich AIRALO-P2 bleiben bytegleich zur Sync-Basis. Widget-Host, CI, Abhängigkeiten, vier Freigabeschalter und 12Go-Policy bleiben unverändert. |
| R110 | Die abschliessende SHA, der Tree, die Prüfliste für genau diese SHA, lokale Rohdaten und der Dateivergleich stehen in der aktualisierten PR-Beschreibung und im separaten Evidence-ZIP. Für diesen Nachweis zählt ausschliesslich der Folgecommit. |

Bei der Entwicklung des Nachweises prüfte ein Quelltexttest das Widerrufsereignis noch im Flugmodul. Er kontrolliert jetzt die Verbindung zur gemeinsamen Registrierung, alle drei CMP-Signale und das Fehlen des direkten API-Zugriffs. Ein Zwischenlauf erwartete nach einer neuen Flugsuche auch eine neue Aktivitätsanfrage. Die Prüfung trennt beide Suchaktionen und verlangt pro Schritt die exakte Folge der abgefangenen Anfragen. Die Protokolle der Zwischenläufe sind von den finalen Nachweisen getrennt.

## Historischer Ausgangspunkt und Prüfgrenze von CMP-RELEASE-1

- Branch `feat/cmp-release-1-20261229` ab Live-Main `9e9ce0c9ad739a48f247932a9fe2f98958351394`, Tree `10c2cbcd7360ade01337ee93278d305682703953`. GitHub und `git ls-remote` vor Branch-Erstellung abgeglichen. [Main-CI #5519](https://github.com/Jetnity/jetnity/actions/runs/52544253644) mit 12 von 12 erfolgreichen Jobs.
- Implementierung und Prüfharness bis `ca99a61ebc1ec94f8e1078894d6e1dbb77e28845`, Tree `6c5497b03dc71af7779c02e74f2f995d0e4fa37d`. Der Bericht folgt separat. Finale SHA, Tree, Remote-Abgleich, vollständiger Diff, Schutzdateien, CI-Jobliste und Vercel-Status gehören zum Prüfpaket des letzten Commits und zur PR-Beschreibung. Jeder neue Commit erfordert einen neuen Nachweis.
- Keine Änderung an Datenbank, Supabase, Auth, RLS, API-Routen, Reisegraph, Affiliate-Verträgen, Anbieter-Widgets, CI, Abhängigkeiten, Indexierung oder Launch. Keine neuen Secrets, keine Support-Anfrage, CHF 0. Keine manuelle Auslieferung. Keine Änderung der bestehenden PrivacyBee-Rechtstext-Widgets.

## Was D0 noch belegen muss

Der [historische S2-Vertrag](JETNITY_PRIVACYBEE_CMP_WIDGET_CONSENT_S2_TASK_V1_2026-10-31.md) und die vorhandenen Quellkonstanten stimmen für die unten genannten Werte überein. In den vorliegenden Unterlagen ist kein aktuell und unabhängig bestätigter Export des PrivacyBee-Bannerkontos belegt. Ein Mock kann diesen Nachweis nicht liefern.

| Benötigter Nachweis | Aktueller Code oder offener Punkt |
| --- | --- |
| Offizielles Banner-Snippet einschliesslich Attribute, Position und Ladefolge | `https://app.privacybee.io/cookie-banner.js`, Attribut `website-id`, dynamische Einbindung in den Kopf über den bestehenden Root-Bootstrap. Das aktuelle Original fehlt. |
| Aktive Lizenz für die Bannerfunktion und Zuordnung der Website | Vorhandene ID `cmuj24t7p05512zwul6dghfhu` und exakter Host `jetnity.com` stammen aus dem Rechtsseitenvertrag. Banner-Zuordnung separat bestätigen. |
| Publizierte Erstansicht und Auswahlregeln | «Alle ablehnen» auf erster Ebene, keine vorausgewählten optionalen Kategorien, keine Zustimmung beim Schliessen, Navigieren oder Suchen. Aktuelle Kontoansicht und Verhalten fehlen. |
| Wiederöffnung und Widerruf nach Ablehnung sowie nach Reload | Offizielle Klasse `privacybee-display-preferences`, Ereignisse `privacybee:ready` und `privacybee:consent-changed`, Lesemethoden und Kategorien mit der tatsächlich publizierten Fassung abgleichen. |

Auch nach D0 erfordert eine Production-Auslieferung eine separate Freigabe für die konkrete SHA. Die endgültige Zweckzuordnung für Travelpayouts bleibt bei D1B.

## Architektur und Folgen

1. `lib/privacy/privacybee-cmp/{vertrag,freigabe,bootstrap}.ts` trennt die Freigabe des Banners von der Anbieterentscheidung. `CMP_BANNER_RELEASE_AUTHORIZED`, `CMP_RELEASE_AUTHORIZED`, `FLUG_INLINE_P2_RELEASE_AUTHORIZED` und `VENDOR_SCRIPT_EXECUTION_AUTHORIZED` sind alle `false`. Der Produkt-Bootstrap setzt getrennte schreibgeschützte Werte. Nur die bisherige isolierte S2-Testform des Builders simuliert eine gemeinsame Freigabe. Die 12Go-Fassade verlangt seit CMP-R1.1 beide Freigaben und einen vollständig bereiten Banner. Die ausgewählte Analytics-Policy bleibt unverändert.
2. Das vorhandene Root-Layout und die Boundary reichen aus. Der bisherige serverseitige Kill-Switch `PRIVACYBEE_KILL_SWITCH=aus` verhindert die Einbindung. Der Browser prüft den exakten Host und vorhandene Skripte. Ein erfolgreiches Laden und das Bereitschaftssignal sind beide erforderlich. Ein Skriptfehler sperrt die Verwendung. Die vorhandene Footer-Integration verwendet `PrivacyBeeCmpPreferences`. Diese zeigt die offizielle Schaltfläche nur bei nutzbarer API, auch nach einer Ablehnung. Kein eigener Einwilligungsspeicher, keine schreibende Consent-API.
3. `lib/providers/stay22/rahmen.ts` und `lib/activities/widget-konfiguration.ts` verlangen ab dem ersten Rendern eine ausdrückliche, konsistente Zustimmung. Die Aufrufer setzen die CMP-Pflicht immer auf wahr. Die alten reinen Hilfsfunktionen mit einem Parameter für eine optionale Prüfung werden im Produkt nie mit falsch aufgerufen. Ohne Root-Bootstrap bleiben auch isolierte Einzelkomponenten gesperrt. Eine fehlende Entscheidung, eine verweigerte optionale Kategorie oder ein Fehler sperren. Signale, Fokus und Seitenwiederherstellung führen zu einer neuen Prüfung. Bei Widerruf werden die Rahmen entfernt. Schon übertragene Daten bleiben übertragen.
4. `Flugergebnisse` zeigt im normalen Build direkt die technische Sperre, ohne leere Rahmenfläche oder nutzlose Wiederholung. Bei separat freigegebenem Testvergleich braucht es eine gültige Einwilligung und eine neue Suche oder bewusstes erneutes Laden. Das Öffnen der Einstellungen startet keine Suche. `Flugsuche` verwendet die unveränderte `BookingFlugsuche` mit CJ-Partnerziel, `sid`, Zielparameter und neuem Tab. Das Aufklappen zeigt ein eigenes Formular mit Reisedaten zur Prüfung. Der Vertrag unterstützt Erwachsene. Keine automatische Übernahme einer Kinder- oder Babybelegung und keine Weiterleitung beim Öffnen.
5. Die Datenschutzseite beschreibt den tatsächlichen Sperr- und Widerrufsstand bei Flug, Aufenthalt und Aktivitäten. Die bisherige Offenlegung von Empfängern und Speicherangaben bleibt erhalten.

## Abnahme und Grenzen

| Kriterium | Nachweis und verbleibende Grenze |
| --- | --- |
| CMP01 | Alle Kombinationen der zwei Bootstrap-Entscheidungen. Banner allein liefert selbst mit Analytics-Zustimmung keine 12Go-Capability. Direkte Proben für DiscoverCars, Airalo und reguläre Flugfreigabe bleiben geschlossen. |
| CMP02 | Host- und Snippet-Abgleich im Code. Localhost, Preview und fremder Host erzeugen keinen Bannerrequest. Unabhängiger Kontoabgleich **OFFEN**. |
| CMP03 | Ein abgefangenes Skript je freigegebenem Dokument, auch nach Client-Hydration, History-Wechsel, Remount und erneutem Bootstrap. Ein Reload erstellt ein neues Dokument. |
| CMP04 | Kill-Switch, abgebrochener Skriptrequest, fehlendes Ready, fehlende und werfende API. Eine alte positive API allein genügt nicht. |
| CMP05 | Kein optionaler Rahmen beim Erstbesuch. Zusätzlicher Stay22-Test vor dem Erzeugen des Rahmens. Die bestehenden Aktivitätstests in `lib/activities/destination-first.browser.test.ts` und `lib/providers/viator/activities/browser.test.ts` prüfen die Sperre vor der expliziten Mock-Zustimmung und danach die beiden bisherigen Positivfälle für Viator und GetYourGuide. |
| CMP06 | Im Mock erteilt weder Schliessen noch Navigation oder Suchen eine Zustimmung. Echte erste Ebene und Voreinstellungen **OFFEN** bis D0. |
| CMP07 | Echte Footer-Komponente öffnet nach Ablehnung per Tastatur die delegierte Mock-Oberfläche. Verhalten im echten Konto bleibt D0. |
| CMP08–09 | Technischer Hinweis und getrennte Einwilligungssperre im Seitenfluss. Kein Dialog. Einstellungen bei intakter API erreichbar, bei fehlender oder fehlerhafter API verborgen. |
| CMP10 | Bestehendes Booking-Formular aufklappbar, eingeblendete Alternative ohne Anbieterrequest oder Prefetch. Keine echte Partnernavigation getestet. |
| CMP11–12 | Isolierte Flugfreigabe und synthetische Rahmen. Nach Zustimmung keine automatische Flugsuche. Widerruf entfernt Flug, Stay22 und Aktivitätsrahmen. Späte Höhen-, Fehler- und Statusmeldungen sowie erneute Zustimmung starten keinen Flugrahmen. |
| CMP13 | Unverändertes `readCmpApi` mit allen sieben Kategorien und Einzelabgleich. Nur Analytics reicht für die drei geprüften optionalen Einbettungen nicht. Die getrennte 12Go-Policy bleibt erhalten. |
| CMP14 | Chromium mit Projekt-CSS bei 1440, 1280, 768, 390 und 375 px, jeweils hell und dunkel. Geprüft werden berechnete Hintergrundfarbe, Tab, Enter, Leertaste, Fokus, Erreichbarkeit, Breite, Sperrhinweis, Footer und Alternative. Playwright-WebKit 2203 **NOT_RUN**, ausführbare Datei fehlt. Keine Aussage zu nativem Safari. |
| CMP15 | Vollständig abgefangene Requests mit Zustand, URL, Typ und Methode. Positivfälle ausschliesslich in isolierten Builds. Keine echten CMP-, Partner- oder Anbieterdaten. |
| CMP16 | Basis und Code-Tree oben. Finaler Exact-Head-Nachweis im PR und im SHA-gebundenen ZIP mit Manifest und SHA256SUMS. Unabhängige TL-Abnahme ausstehend. |

## Reproduktion

Für die folgenden Kommandos gelten die bereits installierten Projektversionen von Node 22, Playwright und Chromium. `CMP_RELEASE_EVIDENCE_DIR` auf ein Verzeichnis ausserhalb des Repositories setzen, um Screenshots und JSON-Rohdaten zu schreiben. Bei verfügbarer Playwright-WebKit-Laufzeit zusätzlich `ORGANISIEREN_WEBKIT=1` setzen.

```sh
node --experimental-test-module-mocks --import ./scripts/server-only-test-register.mjs --import tsx --test --test-concurrency=1 lib/privacy/privacybee-cmp/release.browser.test.ts
node --experimental-test-module-mocks --import ./scripts/server-only-test-register.mjs --import tsx --test --test-concurrency=1 lib/trips/flug-inline-p1.browser.test.ts lib/trips/flug-inline-p2.browser.test.ts lib/legal/travelpayouts-consent-p1/browser.test.ts lib/trips/organisieren/bedienung.browser.test.ts lib/activities/destination-first.browser.test.ts lib/providers/viator/activities/browser.test.ts
```

Der erste parallele lokale Flight-P1-Lauf verpasste beim synthetischen Fehlerfall den kurz sichtbaren Ladezustand. Dieser unveränderte Test bestand im Nachlauf. Dort überschritt ein anderer P1-Fall beim Laden der lokalen Seite vor der Widerrufsprüfung das 30-Sekunden-Limit. Beide Läufe bleiben im Protokoll. Zum damaligen Stand blieben Flight-P1/P2 unverändert. CMP-R1.1 ergänzt dort ausschliesslich den isolierten Banneraufbau. Zeitlimits und Skips bleiben unverändert. Im ersten eigenen Testaufbau fehlten die CSS-Klassen des App-Layouts und die lokale Antwort für den Reload der navigierten Route. Beide wurden im Harness ergänzt. In einem weiteren Lauf waren alle drei simulierten Anbieterrequests belegt, doch die globale Netzwerkruhe wurde nicht innerhalb von 30 Sekunden gemeldet. Der Test wartet jetzt auf sichtbaren Testinhalt in jedem der drei Dokumente und prüft weiterhin die vollständige Requestliste. Nur der abschliessende Lauf zählt für die Bild- und Netzwerkbelege.

### Nachprüfung der bisherigen Testannahmen

[CI #5522](https://github.com/Jetnity/jetnity/actions/runs/52556965279) am Zwischenstand `e811a6d38` bestand Flight-P1/P2, Consent-P1 und die neue CMP-Suite. Vier Aktivitätsfälle erwarteten jedoch beide Widget-Rahmen schon bei fehlender API. Der Nachtrag beschränkt sich auf die Einwilligungsvoraussetzung im betroffenen Browsertest und diesen Bericht. Bei fehlender API werden null Rahmen und null Embed-Anfragen geprüft, danach werden die bisherigen Angebote, Suchfunktionen und Layouts mit expliziter synthetischer Zustimmung geprüft. Beide Embed-Ziele werden lokal beantwortet.

Der lokale P1-Timeout in `ladenBeginn` liess sich auch mit einem isolierten Archiv der unveränderten Main-Basis und derselben Chromium-Laufzeit reproduzieren. Im Diagnoseprotokoll des Zwischenstands wurde der Rahmen bereits vor dem Senden der Ladeprüfung entfernt. Die lokalen Fehlversuche, der Basisvergleich und die CI-Ergebnisse sind im Prüfpaket getrennt ausgewiesen.

**STOP zur unabhängigen TL-Prüfung.** Kein Ready, Merge nach Main, Rebase, Force-Push, Ruleset-Bypass oder Deploy durch diesen Auftrag.
