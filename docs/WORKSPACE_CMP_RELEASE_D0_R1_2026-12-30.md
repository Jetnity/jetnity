# CMP-RELEASE-D0-R1 · PrivacyBee-Banner und Datenschutzeinstellungen

30.12.2026 · Draft zur unabhängigen TL-Abnahme · **Keine Aktivierung**

Ausgangspunkt ist [Main `74e9d046fc2c745cd471e2fa32522d50519e353c`](https://github.com/Jetnity/jetnity/commit/74e9d046fc2c745cd471e2fa32522d50519e353c) mit [CI #5535, Versuch 2](https://github.com/Jetnity/jetnity/actions/runs/52628025761/attempts/2), 12/12 erfolgreich. Der Branch `fix/cmp-release-d0-r1-20261229` baut direkt darauf auf. Die fünf gemeinsamen Dateien von #1428 und #1430 bleiben unverändert.

## Einbindung und Grenzen

- **D0R101** · Der Bootstrap setzt am Banner genau `data-website-id="cmuj24t7p05512zwul6dghfhu"`. Quelle `https://app.privacybee.io/cookie-banner.js`, interner Marker `data-jetnity-cmp="banner"` und `async = false` bleiben erhalten. Die separaten Rechtstext-Embeds bleiben unverändert.
- **D0R102** · Der bisherige Inline-Bootstrap steht in `app/layout.tsx` als erstes Element im bestehenden Head vor dem Theme-Skript. Er registriert `privacybee:ready` und `privacybee:consent-changed` vor dem Einfügen des externen Skripts. Der Browser darf das Skript nur bei Bannerfreigabe, inaktivem Kill-Switch und exakt lizenziertem Host einfügen. Next.js kann eigene Ressourcen voranstellen. Die externe Ausführungsreihenfolge muss D1B separat belegen.
- **D0R103** · `PrivacyBeeCmpPreferences` liefert in der Fusszeile und im Flugkontext einen Link mit `href="#"` und `privacybee-display-preferences`. Laden, Ready-Signal, Host, Freigabe, Fehlerstatus und eine lesbare API bestimmen gemeinsam die Sichtbarkeit. Eine Ablehnung erlaubt weiterhin die Wiederöffnung. Klick und Enter nutzen die native Linkaktivierung. Die Leertaste verhindert Scrollen und löst beim Loslassen einen Klick aus. Jetnity öffnet keinen eigenen Dialog und schreibt keine Zustimmung.

## Lokale Prüfung

Die 25 Chromium-Fälle in `release.browser.test.ts` bestanden mit abgefangenen Anfragen. Im Mock übernimmt ein delegierter Listener die Linkaktivierung und verhindert die Fragmentnavigation. Die Beobachtungen gelten ausschliesslich für diesen Testaufbau.

| Kriterium | Beobachtung |
| --- | --- |
| D0R104–105 | Null Banneranfragen im ausgelieferten Sperrzustand, bei alleiniger Anbieterfreigabe, Kill-Switch und fremden Hosts. Skriptfehler, fehlendes Ready und unbrauchbare API sperren Einstellungen und Rahmen. |
| D0R106 | Die VM prüft beide Listener und die Attribute beim Einfügen. Chromium prüft die vollständige Attributliste, Position im Head und Requestzahl. Navigation, Remount und ein zweiter Bootstrap belassen es bei einem Skript. Ein Reload erzeugt ein neues Dokument. |
| D0R107 | Nach Ablehnung ergeben Maus, Enter und Leertaste an beiden Links genau sechs Öffnungen, auch mit Tastenwiederholung. Tab-Reihenfolge, sichtbarer Fokus und Erreichbarkeit wurden bei 375, 390, 768, 1280 und 1440 px in beiden Farbschemata geprüft. |
| D0R108–109 | Die bisherigen Widerrufsfälle prüfen kumulierte Anfragen, späte Meldungen, erneute Zustimmung und Abmeldung der Aktivitätenansicht. Eine beendete Suche lädt dadurch keinen Anbieter erneut. Native Suche, Reiseplan und Booking-Fallback bleiben unverändert. Keine echte Partnernavigation. |
| D0R110 | `CMP_BANNER_RELEASE_AUTHORIZED`, `CMP_RELEASE_AUTHORIZED`, `FLUG_INLINE_P2_RELEASE_AUTHORIZED` und `VENDOR_SCRIPT_EXECUTION_AUTHORIZED` bleiben `false`. Keine Änderungen an 12Go, Omio, Airalo, Anbieter-Policies, Auth, Datenbank, RLS, CI oder Abhängigkeiten. Keine neuen laufenden Kosten. |

**D0R111 ist blockiert.** Die 130 lokalen Unit- und Vertragstests sowie TypeScript und ESLint für die geänderten Dateien bestanden. Im separaten Test `lib/legal/travelpayouts-consent-p1/browser.test.ts` erwartet `gesperrt` weiterhin ein Element vom Typ `button` mit entsprechender Rolle. R106 scheiterte lokal am Selektor in Zeile 156. Diese Testdatei liegt ausserhalb des Schreibkorridors. Die Umstellung auf den offiziellen Link erfordert dort die Freigabe für eine gleichwertige Prüfung von Element, Rolle, Name, Klasse, Ziel und Anzahl. Kein Ersatz-Button, keine Testausnahme.

**D0R112** · Massgeblich sind der tatsächliche Lauf am PR-Head und das zugehörige Evidence-ZIP mit Commit, Tree, Diff, Testprotokollen, Mock-Requests, Screenshots, CI-Daten und Prüfsummen. Der Stand der Main-CI gilt ausschliesslich für die Basis.

## Reproduktion

Node 22, Playwright und Chromium aus der Projektumgebung verwenden. `CMP_RELEASE_EVIDENCE_DIR` kann auf ein Verzeichnis ausserhalb des Repositories zeigen.

```sh
node --experimental-test-module-mocks --import ./scripts/server-only-test-register.mjs --import tsx --test --test-concurrency=1 lib/privacy/privacybee-cmp/*.test.ts lib/privacy/widget-consent/*.test.ts
node --experimental-test-module-mocks --import ./scripts/server-only-test-register.mjs --import tsx --test --test-concurrency=1 lib/legal/travelpayouts-consent-p1/*.test.ts lib/trips/flug-inline-p1.browser.test.ts lib/trips/flug-inline-p2.browser.test.ts lib/trips/organisieren/bedienung.browser.test.ts lib/activities/destination-first.browser.test.ts lib/providers/viator/activities/browser.test.ts
```

**STOP zur unabhängigen TL-Abnahme.** D0.7, echte PrivacyBee-Laufzeit, echte Anbieter-Cookies und D1B bleiben offen. Die No-Gap-Vorgabe für Flüge gilt weiter. Keine Freigabe, kein Ready, kein Merge und kein manueller Deploy.
