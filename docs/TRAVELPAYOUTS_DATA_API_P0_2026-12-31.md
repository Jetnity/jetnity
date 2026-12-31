# TRAVELPAYOUTS-DATA-API-P0 · Günstigere Reisetage

Stand 31.12.2026 · LOCAL_ONLY · PREPARED_DISABLED · CHF 0
Basis `5d8809a3632a02895f04c1813b26a9b423d55535`, Tree `36739a7743dae0976bd6e91db8ebb34cea7e650e`.

Die Vorschau beantwortet eine Frage mit Beispieldaten. Wie sahen die bisher gefundenen Preise ein paar Tage vor oder nach dem Wunschtermin aus? Ein Klick oder eine Pfeiltaste ändert nur ein Datum im lokalen Suchentwurf. Es gibt keine Einbindung in die App, keine Suchaktion und keinen Schreibzugriff auf eine Reise.

## Quellen und Reichweite

Der angeforderte Work-Bericht **TRAVELPAYOUTS-POTENZIAL-ANALYSE-1** lag im verfügbaren Arbeitsbereich und den durchsuchbaren Quellen nicht vor. Der Abgleich bleibt offen. Das aktuelle Help Center war aus der Arbeitsumgebung nicht lesbar (HTTP 403). Die Methodenauswahl ist daher ein überprüfbarer historischer Entwurf. Eine Bestätigung der heutigen Schnittstelle oder der Berechtigung liegt nicht vor.

Grundlage ist die [Flight Data Access API von Travelpayouts](https://github.com/travelpayouts/api-docs/blob/e15c75b0f179d65e04a97927ce3c8bac469d4941/source/index.html.md#L20-L48) vom 24.07.2019. Dort sind zwischengespeicherte Preise und die JSON-Hülle beschrieben. Auch der [Jetnity-Zugangscheck vom September](SKYSCANNER_APPLICATION_READINESS_PRECHECK_2026-09-01.md#8-access-risk-fallback-recheck) ordnet die Daten als historische Orientierung ein. Weder die historischen 48 Stunden bei `latest` noch die Speicherdauer beim Anbieter sind eine Frische- oder Speicherzusage an Jetnity.

| Situation | Dokumentierter Kandidat | Einschränkung in P0 |
| --- | --- | --- |
| Einfach | [GET /v2/prices/latest](https://github.com/travelpayouts/api-docs/blob/e15c75b0f179d65e04a97927ce3c8bac469d4941/source/index.html.md#L46-L179) mit `one_way=true`, `period_type=month`, `beginning_of_period` am Monatsersten | Nur Seite 1 mit Limit 100. Keine Folgeseite und kein zweiter Monat. `return_date=""` ist eine vorsichtige Fixture-Annahme aus dem [Monatsbeispiel](https://github.com/travelpayouts/api-docs/blob/e15c75b0f179d65e04a97927ce3c8bac469d4941/source/index.html.md#L269-L291). Das aktuelle Format bei `latest` ist zu bestätigen. |
| Hin und zurück | [GET /v2/prices/week-matrix](https://github.com/travelpayouts/api-docs/blob/e15c75b0f179d65e04a97927ce3c8bac469d4941/source/index.html.md#L1095-L1220) mit `depart_date` und `return_date` | Nur Treffer mit exakt gleichem Gegenflugdatum. Den Hin- oder Rückflug einzeln verschieben. Der angezeigte Wert bezieht sich auf beide Strecken zusammen. |

Beide Entwürfe verwenden `origin`, `destination`, `show_to_affiliates=true` und `currency=chf`. Die [V1-Tagesübersicht](https://github.com/travelpayouts/api-docs/blob/e15c75b0f179d65e04a97927ce3c8bac469d4941/source/index.html.md#L846-L858) enthält kein belegtes Funddatum. Die V2-Monatsmatrix belegt keinen expliziten `one_way`-Schalter. Beide bleiben ungenutzt. Es gibt keine Integration von Search API, Statistics API oder White Label.

Die V2-Dokumentation beschreibt Stadt- oder Ländercodes. ZRH, GVA und BSL sind hier synthetische Ausgangspunkte. Die genaue Flughafenabdeckung, vor allem die Abgrenzung Basel, EuroAirport und Metropolregion, bleibt zu belegen. Es gibt keine stillen Ersetzungen. CHF ist eine angefragte Währung. Der Adapter verlangt zusätzlich einen unabhängigen CH- und CHF-Nachweis der Fixture. Dies sind interne Testmetadaten. Die Quelle belegt weder einen Marktparameter noch eine verlässliche Rückbestätigung der Währung. Widersprechende `market`- oder `currency`-Angaben verwerfen die Antwort. Ein optionales `expires_at` kann die Frist nur verkürzen. Keines dieser drei Felder wird als garantierte V2-Eigenschaft vorausgesetzt.

## Server und Anzeige

- [Vertrag](../lib/travelpayouts-data-api-p0/vertrag.ts) und [Adapter](../lib/travelpayouts-data-api-p0/adapter.ts) sind `server-only`. `preisorientierung()` liefert immer `deaktiviert`. Kein Transport, Host, Schlüssel, ENV-Schalter, Endpunkt, Server Action, Hintergrundjob oder App-Import. Die Anfrage beschreibt lediglich eine Methode, einen Pfad und zulässige Sachparameter. Der Prüfadapter erhält nur lokale synthetische Antworten.
- Strenge Eingabe mit drei zugelassenen Startcodes, abweichendem dreistelligem Ziel, Richtung und gültigen Kalendertagen. Die lokale Produktgrenze ist heute bis 330 Tage in der Zukunft, gerechnet in Zürich. Bis zu drei Tage je Seite, gekürzt an Zeit-, Monats- und Hin-/Rückfluggrenzen. Keine Namen, Reise-, Konto-, Sitzungs- oder Nutzerkennungen und keine Browserdaten im Anfragevertrag.
- Nur erfolgreiche, geprüfte JSON-Antworten bis 65'536 Byte und 100 Einträge. Nur die exakte Strecke, Economy, `actual=true`, `show_to_affiliates=true` und positive CHF-Beträge bis 100'000 mit höchstens zwei Nachkommastellen. Intern ganze Rappen. Fundzeit mit Zeitzone erforderlich. Ab sechs Stunden seit dem Fund oder ab früherem Ablauf entfällt der Wert. Zukunft, ungültige Daten oder unklare Herkunft ergeben keine Preise. Abruf und Cache verlängern die Frist nie.
- Je Tag gewinnt der jüngste gültige Fund, bei gleichem Zeitpunkt der kleinere Betrag. Nur ein gültiger Wunschtag mit gleicher Umstiegsanzahl erlaubt eine Differenz. Fehlende Tage sind gesperrt. Die Anzeige enthält Fundzeit in Schweizer Zeit und weist auf mögliche Preis-, Verfügbarkeits- und Zahlungswährungsänderungen hin. Keine Garantie für den günstigsten Preis oder eine buchbare Verbindung.
- Interne Schutzwerte pro Prüfadapter, ohne Aussage über Anbieterlimits. Insgesamt 1'500 ms, höchstens eine Wiederholung bei 502/503/504. Sechs Versuche je rollender Minute inklusive Wiederholungen, maximal zwei parallele Abfragen und Zusammenfassung gleicher Aufträge. Bei 429 eine Minute Pause. Fehler und Zeitüberschreitungen liefern keine alten Ersatzwerte. `stoppen()` bricht offene Aufträge ab, leert den Cache und sperrt die Instanz dauerhaft.
- Höchstens 32 normalisierte Treffer im Arbeitsspeicher, pro Auswahl maximal fünf Minuten und nie über die früheste Preisfrist. Erneute Kalenderprüfung beim Lesen, Rendern und Übergeben. Keine Rohdatenablage, keine Protokollierung von Antwortinhalten. Die Testwerte erteilen kein Recht zur späteren Speicherung.

## Lokaler Nachweis

Im Repo-Stamm mit bestehenden CI-Abhängigkeiten und vorhandenem Chromium ausführen.

```sh
node --experimental-test-module-mocks --import ./scripts/server-only-test-register.mjs --import tsx --test --test-concurrency=1 lib/travelpayouts-data-api-p0/*.test.ts
```

Der [Browserprüfstand](../lib/travelpayouts-data-api-p0/browser.test.ts) nutzt `motorStarten('chromium')`. Optional schreibt er bei gesetztem `TP_P0_PROOF` in ein vorhandenes lokales Ausgabeverzeichnis. Dies ist eine reine Testoption. Die [Vorschau](../scripts/travelpayouts-data-api-p0/vorschau.tsx) verwendet die vorhandenen White-Mint-Farben und natives HTML ohne Skripte. Das Dokument sperrt Formularversand und externe Ressourcen. Die feste Beispieluhr steht am 7. April 2027 um 09:35 Schweizer Zeit. Die HTML-Dateien bleiben statische Simulationen. Ein späterer Verbraucher muss beim Übernehmen `ausgewaehltesDatum()` mit aktueller Zeit und serverseitigem Ergebnis prüfen. Nur ein gültiges Datum darf in das gewählte Feld gelangen.

Chromium prüft Touch und Tastatur bei 320, 390, 1024 und 1280 Pixeln, hell und dunkel, mit ausgeschaltetem JavaScript. Geprüft werden die einzelne Formularangabe, fehlende und abgelaufene Werte, keinerlei Folgeabruf, Navigation, Cookies oder Browserablage. WebKit, Android und TalkBack bleiben NOT_RUN. Mobilbreiten im Desktop-Chromium ersetzen keine Geräteabnahme.

## Vor jeder Aktivierung offen

1. Work-Bericht und aktuelle offizielle Spezifikation abgleichen. Methoden, HTTPS-Ziel, Parameter, Einwegformat, Ablauf, Fundzeit, Preisumfang, Gebühren, Umstiege, Personenbezug und korrekte Vergleichbarkeit bestätigen.
2. Zugangsberechtigung und CHF-0-Kostendeckung für das konkrete Projekt, Anzeige-, Vergleichs-, Attributions-, Cache- und Löschrechte sowie erlaubte Weiterverwendung schriftlich klären. Keine Zugangsbeschaffung oder Vertragsannahme in P0.
3. CH-Markt, CHF ohne unbemerkten Währungsrückfall und tatsächliche Flughafenabdeckung je Start und Richtung separat belegen. Ohne belastbaren Nachweis bleibt die Anzeige gesperrt.
4. Tages- und Kurzzeitlimits, Sperrfristen, Antwortgrössen und Caching gegen die geltenden Regeln prüfen. Ein globales Budget für alle Instanzen, eine zentrale Abschaltung und Schutz gegen Missbrauch müssen vor dem ersten echten Abruf nachgewiesen sein. Ein Prozesszähler genügt dafür nicht.
5. Datenfluss, Zweck, rechtliche Grundlage und Einwilligung separat abnehmen. Der [bestehende Flug- und Consent-Vertrag](WORKSPACE_CMP_FLUG_COORDINATED_LIVE_RELEASE_1_R1_FINAL_2026-12-30.md) bleibt unberührt. Eine Datumswahl erteilt keine Zustimmung und startet keine Suche. Für den bestehenden Rahmen gelten weiterhin die vollständige Freigabe, eine konsistente ausdrückliche Entscheidung und die bewusste Suchaktion. Widget-Host, Banner und vier Freigabeschalter bleiben unverändert.
6. Erst nach separatem TL-/PO-Entscheid einen gesonderten Transport und einen datensparsamen Integrationspfad prüfen. Keine Weitergabe personenbezogener Reisedaten. Keine automatische Freischaltung durch Merge, Konfiguration oder vorhandene Widget-Berechtigungen.

Bis zur unabhängigen TB02-Abnahme bleibt der Kandidat lokal. Keine Änderung an Datenbank, Auth, RLS, Produktionskonfiguration oder Anbieteranbindung.
