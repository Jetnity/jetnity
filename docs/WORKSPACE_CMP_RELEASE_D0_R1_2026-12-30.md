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

## D0R111 · TL-Nachtragsfreigabe für Consent-P1

**Consent-P1 bestand nach der Anpassung vollständig mit 7/7 in Chromium.** Auf dem [Vorgänger `80bfd7a58`](https://github.com/Jetnity/jetnity/commit/80bfd7a58b2c6faf4a83c5a6a6a7e6f29d88c69f) bestanden lokal vier von sieben Fällen. R106, C08–C10 und C13 warteten in der gemeinsamen Prüfung `gesperrt` auf das frühere Button-Element. [CI #5537](https://github.com/Jetnity/jetnity/actions/runs/52642399878/job/162907194482) bestätigte genau diese drei Fehler. Die 130 Unit- und Vertragstests bestanden lokal.

Der TL hat die Anpassung von `lib/legal/travelpayouts-consent-p1/browser.test.ts` für D0R103 freigegeben. Nur `gesperrt` ändert sich. Bei verfügbarer CMP muss genau ein sichtbarer Link namens «Datenschutz-Einstellungen» im Flugkontext stehen. Er muss ein `a` mit `href="#"`, Klasse `privacybee-display-preferences` und dem bestehenden Kontextmarker sein. Ohne verfügbare CMP darf kein solches Bedienelement vorhanden sein. Die zusätzliche DOM-Zählung erfasst auch versteckte Duplikate. Die sieben Testfälle einschliesslich ihrer fachlichen Assertions, Zeitlimits und Testauswahl sind bytegleich geblieben. Keine neuen Skips oder Retries.

**Flight-P1 am Vorgänger.** Im gemeinsamen lokalen Lauf erreichte die simulierte Fehlerantwort in `ladenBeginn` nach 30 Sekunden das Zeitlimit (29/30). Der anschliessende vollständige Einzellauf von Flight-P1 bestand unverändert mit 6/6. Auch in CI #5537 bestanden Flight-P1 und Flight-P2. Der Nachtrag enthält keine Korrektur an diesen Tests. Die beiden lokalen Protokolle liegen im Evidence-Paket getrennt von den Ergebnissen des neuen Heads.

**D0R112** · Massgeblich sind der tatsächliche Lauf am PR-Head und das zugehörige Evidence-ZIP mit Commit, Tree, Diff, Testprotokollen, Mock-Requests, Screenshots, CI-Daten und Prüfsummen. Der Stand der Main-CI gilt ausschliesslich für die Basis.

## Reproduktion

Node 22, Playwright und Chromium aus der Projektumgebung verwenden. Für Belege können `TRAVELPAYOUTS_CONSENT_EVIDENCE_DIR` und `CMP_RELEASE_EVIDENCE_DIR` auf getrennte Verzeichnisse ausserhalb des Repositories zeigen.

```sh
node --experimental-test-module-mocks --import ./scripts/server-only-test-register.mjs --import tsx --test --test-concurrency=1 lib/legal/travelpayouts-consent-p1/browser.test.ts
node --experimental-test-module-mocks --import ./scripts/server-only-test-register.mjs --import tsx --test --test-concurrency=1 lib/privacy/privacybee-cmp/*.test.ts lib/privacy/widget-consent/*.test.ts
node --experimental-test-module-mocks --import ./scripts/server-only-test-register.mjs --import tsx --test --test-concurrency=1 lib/legal/travelpayouts-consent-p1/vertrag.test.ts lib/trips/flug-inline-p1.browser.test.ts lib/trips/flug-inline-p2.browser.test.ts lib/trips/organisieren/bedienung.browser.test.ts lib/activities/destination-first.browser.test.ts lib/providers/viator/activities/browser.test.ts
```

**STOP zur unabhängigen TL-Abnahme.** D0.7, echte PrivacyBee-Laufzeit, echte Anbieter-Cookies und D1B bleiben offen. Die No-Gap-Vorgabe für Flüge gilt weiter. Keine Freigabe, kein Ready, kein Merge und kein manueller Deploy.
