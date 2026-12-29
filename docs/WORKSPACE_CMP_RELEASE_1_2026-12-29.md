# CMP-RELEASE-1 · PrivacyBee-Banner und Einwilligung vor dem ersten Widget

Stand 29.12.2026 · Jetnity Arbeitsplan Update 15 · Draft zur unabhängigen TL-Prüfung

**Release gesperrt.** Der Banner ist technisch vorbereitet. Die unabhängige Kontobestätigung D0 fehlt. Auch auf `jetnity.com` startet dieser Stand keinen Banner. Die gemeinsame Einwilligungsverwaltung und der Widerruf über die Fusszeile sind damit im Produkt nicht verfügbar. Stay22 und die Aktivitätswidgets bleiben ohne wirksame Einwilligung ebenfalls aus. Der Flugvergleich hat eine zusätzliche, geschlossene Freigabe. Die separate Booking.com-Suche bleibt erreichbar.

## Ausgangspunkt und Prüfgrenze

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

1. `lib/privacy/privacybee-cmp/{vertrag,freigabe,bootstrap}.ts` trennt die Freigabe des Banners von der Anbieterentscheidung. `CMP_BANNER_RELEASE_AUTHORIZED`, `CMP_RELEASE_AUTHORIZED`, `FLUG_INLINE_P2_RELEASE_AUTHORIZED` und `VENDOR_SCRIPT_EXECUTION_AUTHORIZED` sind alle `false`. Der Produkt-Bootstrap setzt getrennte schreibgeschützte Werte. Nur die bisherige isolierte S2-Testform des Builders simuliert eine gemeinsame Freigabe. Die produktive 12Go-Fassade liest weiter ausschliesslich das Anbietergate. Die ausgewählte Analytics-Policy bleibt unverändert.
2. Das vorhandene Root-Layout und die Boundary reichen aus. Der bisherige serverseitige Kill-Switch `PRIVACYBEE_KILL_SWITCH=aus` verhindert die Einbindung. Der Browser prüft den exakten Host und vorhandene Skripte. Ein erfolgreiches Laden und das Bereitschaftssignal sind beide erforderlich. Ein Skriptfehler sperrt die Verwendung. Die vorhandene Footer-Integration verwendet `PrivacyBeeCmpPreferences`. Diese zeigt die offizielle Schaltfläche nur bei nutzbarer API, auch nach einer Ablehnung. Kein eigener Einwilligungsspeicher, keine schreibende Consent-API.
3. `lib/providers/stay22/rahmen.ts` und `lib/activities/widget-konfiguration.ts` verlangen ab dem ersten Rendern eine ausdrückliche, konsistente Zustimmung. Die Aufrufer setzen die CMP-Pflicht immer auf wahr. Die alten reinen Hilfsfunktionen mit einem Parameter für eine optionale Prüfung werden im Produkt nie mit falsch aufgerufen. Auch die isolierten Einzelkomponenten ohne Root-Bootstrap benötigen eine gültige API. Eine fehlende Entscheidung, eine verweigerte optionale Kategorie oder ein Fehler sperren. Signale, Fokus und Seitenwiederherstellung führen zu einer neuen Prüfung. Bei Widerruf werden die Rahmen entfernt. Schon übertragene Daten bleiben übertragen.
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
| CMP13 | Unverändertes `readCmpApi` mit allen sieben Kategorien und Einzelabgleich. Nur Analytics reicht für die drei geprüften optionalen Einbettungen nicht. |
| CMP14 | Chromium mit Projekt-CSS bei 1440, 1280, 768, 390 und 375 px, jeweils hell und dunkel. Geprüft werden berechnete Hintergrundfarbe, Tab, Enter, Leertaste, Fokus, Erreichbarkeit, Breite, Sperrhinweis, Footer und Alternative. Playwright-WebKit 2203 **NOT_RUN**, ausführbare Datei fehlt. Keine Aussage zu nativem Safari. |
| CMP15 | Vollständig abgefangene Requests mit Zustand, URL, Typ und Methode. Positivfälle ausschliesslich in isolierten Builds. Keine echten CMP-, Partner- oder Anbieterdaten. |
| CMP16 | Basis und Code-Tree oben. Finaler Exact-Head-Nachweis im PR und im SHA-gebundenen ZIP mit Manifest und SHA256SUMS. Unabhängige TL-Abnahme ausstehend. |

## Reproduktion

Für die folgenden Kommandos gelten die bereits installierten Projektversionen von Node 22, Playwright und Chromium. `CMP_RELEASE_EVIDENCE_DIR` auf ein Verzeichnis ausserhalb des Repositories setzen, um Screenshots und JSON-Rohdaten zu schreiben. Bei verfügbarer Playwright-WebKit-Laufzeit zusätzlich `ORGANISIEREN_WEBKIT=1` setzen.

```sh
node --experimental-test-module-mocks --import ./scripts/server-only-test-register.mjs --import tsx --test --test-concurrency=1 lib/privacy/privacybee-cmp/release.browser.test.ts
node --experimental-test-module-mocks --import ./scripts/server-only-test-register.mjs --import tsx --test --test-concurrency=1 lib/trips/flug-inline-p1.browser.test.ts lib/trips/flug-inline-p2.browser.test.ts lib/legal/travelpayouts-consent-p1/browser.test.ts lib/trips/organisieren/bedienung.browser.test.ts lib/activities/destination-first.browser.test.ts
```

Der erste parallele lokale Flight-P1-Lauf verpasste beim synthetischen Fehlerfall den kurz sichtbaren Ladezustand. Dieser unveränderte Test bestand im Nachlauf. Dort überschritt ein anderer P1-Fall beim Laden der lokalen Seite vor der Widerrufsprüfung das 30-Sekunden-Limit. Beide Läufe bleiben im Protokoll. Keine Anpassung an Flight-P1/P2, Zeitlimits oder Skips. Im ersten eigenen Testaufbau fehlten die CSS-Klassen des App-Layouts und die lokale Antwort für den Reload der navigierten Route. Beide wurden im Harness ergänzt. In einem weiteren Lauf waren alle drei simulierten Anbieterrequests belegt, doch die globale Netzwerkruhe wurde nicht innerhalb von 30 Sekunden gemeldet. Der Test wartet jetzt auf sichtbaren Testinhalt in jedem der drei Dokumente und prüft weiterhin die vollständige Requestliste. Nur der abschliessende Lauf zählt für die Bild- und Netzwerkbelege.

### Nachprüfung der bisherigen Testannahmen

[CI #5522](https://github.com/Jetnity/jetnity/actions/runs/52556965279) am Zwischenstand `e811a6d38` bestand Flight-P1/P2, Consent-P1 und die neue CMP-Suite. Vier Aktivitätsfälle erwarteten jedoch beide Widget-Rahmen schon bei fehlender API. Der Nachtrag beschränkt sich auf die Einwilligungsvoraussetzung im betroffenen Browsertest und diesen Bericht. Bei fehlender API werden null Rahmen und null Embed-Anfragen geprüft, danach werden die bisherigen Angebote, Suchfunktionen und Layouts mit expliziter synthetischer Zustimmung geprüft. Beide Embed-Ziele werden lokal beantwortet.

Der lokale P1-Timeout in `ladenBeginn` liess sich auch mit einem isolierten Archiv der unveränderten Main-Basis und derselben Chromium-Laufzeit reproduzieren. Im Diagnoseprotokoll des Zwischenstands wurde der Rahmen bereits vor dem Senden der Ladeprüfung entfernt. Die lokalen Fehlversuche, der Basisvergleich und die CI-Ergebnisse sind im Prüfpaket getrennt ausgewiesen.

**STOP zur unabhängigen TL-Prüfung.** Kein Ready, Merge, Rebase, Force-Push, Ruleset-Bypass oder Deploy durch diesen Auftrag.
