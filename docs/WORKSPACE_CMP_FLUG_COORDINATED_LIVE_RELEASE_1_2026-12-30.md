# CMP-FLUG-COORDINATED-LIVE-RELEASE-1

30.12.2026 · Lokaler Kandidat für jetnity.com · Push und Betrieb gesperrt bis zur separaten Abnahme

Main `81f80c9de5efaace17088344490628f30c9067b9` enthält #1432 mit den Korrekturen für 12Go, Omio, Flughafen und Einreisefokus. Der Kandidat baut direkt darauf auf. Er enthält keine Übernahme von Intui oder weiteren Arbeitszweigen.

## Freigabe und Einwilligung

| Schalter | Wert | Wirkung |
| --- | --- | --- |
| `CMP_BANNER_RELEASE_AUTHORIZED` | true | Der bestehende Bootstrap lädt das Banner nur auf dem Lizenzhost jetnity.com. |
| `CMP_RELEASE_AUTHORIZED` | true | Die gemeinsame Prüfung kann die aktuelle PrivacyBee-API lesen. |
| `FLUG_INLINE_P2_RELEASE_AUTHORIZED` | true | Nur der Flugvergleich darf den eigenen Freigabepfad benutzen. |
| `VENDOR_SCRIPT_EXECUTION_AUTHORIZED` | false | Alle übrigen Nutzer von `providerCmpApi` und `widgetCmpApi` erhalten auch bei vollständiger Zustimmung keine API. |

Der Server übernimmt den bisherigen Kill-Switch `PRIVACYBEE_KILL_SWITCH=aus` in den Bootstrap. Er verhindert Banner und Flugfreigabe. Statisch erzeugte Seiten übernehmen den beim Erzeugen eingebetteten Wert. Auf Unterdomains, Preview-Hosts und localhost gibt es keine Hostfreigabe. Erst ein erfolgreich geladenes Skript mit Ready-Signal erlaubt eine aktuelle Prüfung. Eine Fehlermeldung des Skripts sperrt den Zugriff für dieses Dokument.

Für den Flugvergleich prüft Jetnity die ausdrückliche Einwilligung und die konsistenten aktuellen Werte aller fünf optionalen Kategorien. Das sind `ANALYTICS_STORAGE`, `AD_STORAGE`, `AD_USER_DATA`, `AD_PERSONALIZATION` und `PERSONALIZATION_STORAGE`. Die beiden notwendigen Kategorien sind keine optionale Zustimmung. Diese konservative Jetnity-Regel ist keine Aussage über minimale Anbieteranforderungen. Die Datenschutzerklärung nennt die Kategorien und den Weg zum Widerruf.

Nach «Suchen», «Aktualisieren» oder «Erneut laden» prüfen Oberfläche und Rahmen getrennt. Die letzte Kontrolle erfolgt unmittelbar vor dem Setzen der Adresse. Eine Einwilligung ohne neue Aktion lädt nichts nach. Ein Widerruf, eine unbrauchbare API oder ein Skriptfehler entfernt den aktiven Rahmen bei der nächsten Prüfung. Consent-Signale, Sichtbarkeitswechsel, Fokus und Seitenrückkehr lösen diese Prüfung aus. Die native Eingabe und der bewusste externe Buchungsweg über Booking.com bleiben bei Ablehnung nutzbar.

## Auswirkungen auf andere Pfade

| Pfad | Verhalten im Kandidaten |
| --- | --- |
| Stay22 und Aktivitäten mit Viator oder GetYourGuide | Der gemeinsame Widget-Zugriff bleibt gesperrt. |
| 12Go und Omio | 12Go-Widget, Vermittlung, Fahrplanabruf und optionale Streckenkarte bleiben zu. Neutrale Links, lokaler Vergleich und manuelle Eingabehilfe bleiben erhalten. Omio verwendet keinen Impact-Redirect. Der Google-Maps-Link erfordert eine externe Aktion. |
| DiscoverCars | Die Anbieterfreigabe ist falsch und die Richtlinie fehlt. Keine Ausführung über die CMP. |
| Airalo | Eigene unveränderte Sperre. |
| Reisekarte und Wetter | Der bestehende direkte PrivacyBee-Kontakt wirkt als Veto. Mit vorhandener API ist die bisherige lokale Einzelzustimmung gesperrt. |
| Datenschutz-Einstellungen | Offizieller Link in Fusszeile und Flugbereich bei betriebsbereitem Banner. Keine zweite Einwilligungsquelle. |

## Prüfgrenzen

Die Testdatei `koordinierte-freigabe.test.ts` prüft die Quellschalter, jede einzeln fehlende optionale Kategorie und geschlossene Drittpfade ohne Modulattrappen. `release.browser.test.ts` prüft den Produktpfad mit abgefangenen Skript- und Rahmenanfragen sowie Rücknahme, Fehler, Zustimmungswechsel, Tastatur und Buchungsalternative. Die separaten Positivproben für gesperrte Anbieter verwenden nur im Testprozess oder Testbundle die Anbieterattrappe unter `scripts/privacybee-cmp-widget-consent-s2/`. Der eigene Rückfalltest simuliert den gesperrten Flugschalter.

Lokale Prüfungen verwenden synthetische Reisen und abgefangene Browseranfragen. Das SHA-gebundene Paket enthält Befehle, Ergebnisse, Netzwerkbeobachtungen und Screenshots. WebKit bleibt nach dem bekannten HTTP 403 NOT_RUN. Android und TalkBack sind NOT_RUN.

Vor einem Live-Betrieb bleiben die gesonderte Freigabe, die Prüfung der echten Bannerkonfiguration und die Bestätigung der vorhandenen `NEXT_PUBLIC_TRAVELPAYOUTS_FRAME_ORIGIN` samt Widget-Host und CSP offen. Die lokale Prüfung bestätigt weder Kontoeinstellungen noch die Bedienung des echten Banners oder die Erreichbarkeit des Partners. Keine Änderung an diesen Einstellungen, an Datenbank, Auth, RLS, CI oder Deployment. Alle sonstigen HOLDs gelten weiter.
