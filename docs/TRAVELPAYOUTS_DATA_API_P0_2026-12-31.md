# TRAVELPAYOUTS-DATA-API-P0 · Günstigere Reisetage

Stand 31.12.2026 · LOCAL_ONLY · PREPARED_DISABLED · CHF 0
Basis `5d8809a3632a02895f04c1813b26a9b423d55535`, Tree `36739a7743dae0976bd6e91db8ebb34cea7e650e`.

Die Vorschau beantwortet eine Frage mit Beispieldaten. Wie sahen die bisher gefundenen Preise ein paar Tage vor oder nach dem Wunschtermin aus? Ein Klick oder eine Pfeiltaste ändert nur ein Datum im lokalen Suchentwurf. Es gibt keine Einbindung in die App, keine Suchaktion und keinen Schreibzugriff auf eine Reise.

## Quellen und Reichweite

Ausgewertet wurde **TRAVELPAYOUTS-POTENZIAL-ANALYSE-1** von Work vom 30.12.2026, besonders Abschnitt 2 A und Priorität 4 (SHA-256 `d299bad83553adc18bacf9b31b6f1e8193e552d5a45af2a27ff7c3430572efe6`). Die [Voraussetzungen D1][D1], [Methoden D2][D2], [Fristen D3][D3], [FAQ D4][D4] und [Limits A2][A2] sind über den Bericht belegt. D2 war hier direkt mit HTTP 403 gesperrt. Eine individuelle Freigabe, ein Test mit echten Daten und eine aktuelle Kostenzusage folgen daraus nicht. Der [ältere Beitrag D5][D5] reicht als Kostenbeleg nicht aus.

Die im Bericht verlinkte [offizielle Referenz D6][D6] wurde über ihren [veröffentlichten Stand vom 02.09.2026][Stand] geprüft. Sie dokumentiert die JSON-Hülle und die folgenden V2-Methoden mit Fundzeit und Aktualitätsmerkmal. Sie ersetzt für diesen Entwurf die ältere Referenz von 2019. Der [Jetnity-Zugangscheck](SKYSCANNER_APPLICATION_READINESS_PRECHECK_2026-09-01.md#8-access-risk-fallback-recheck) bestätigt die Einordnung als historische Preisorientierung.

| Situation | Dokumentierter Kandidat | Einschränkung in P0 |
| --- | --- | --- |
| Einfach | [GET /v2/prices/latest](https://github.com/travelpayouts/slate/blob/4344444e17e653237321265ddb0605ba32657f4a/source/includes/_dataapiv2.md#L17-L153) mit `one_way=true`, `period_type=month`, `beginning_of_period` am Monatsersten | Nur Seite 1 mit Limit 100. Keine Folgeseite und kein zweiter Monat. `return_date=""` ist eine vorsichtige Fixture-Annahme aus dem [Monatsbeispiel](https://github.com/travelpayouts/slate/blob/4344444e17e653237321265ddb0605ba32657f4a/source/includes/_dataapiv2.md#L248-L269). Das aktuelle Format bei `latest` ist zu bestätigen. |
| Hin und zurück | [GET /v2/prices/week-matrix](https://github.com/travelpayouts/slate/blob/4344444e17e653237321265ddb0605ba32657f4a/source/includes/_dataapiv2.md#L428-L552) mit `depart_date` und `return_date` | Nur Treffer mit exakt gleichem Gegenflugdatum. Den Hin- oder Rückflug einzeln verschieben. Der angezeigte Wert bezieht sich auf beide Strecken zusammen. |

Beide Entwürfe verwenden `origin`, `destination`, `show_to_affiliates=true` und `currency=chf`. Die V1-Tagesübersicht hat kein belegtes Funddatum. Die V2-Monatsmatrix belegt keinen expliziten `one_way`-Schalter. Beide bleiben ungenutzt. Es gibt keine Integration von Search API, Statistics API oder White Label.

**Methodenabgleich mit Work.** Als weitere Kandidaten für Einzeltermine und Gruppierung sind `/v3/prices_for_dates` und `/v3/grouped_prices` vor einem späteren Anschluss zu prüfen. Work nennt je 48 Stunden Fundfenster und 600 Aufrufe pro Minute, für `/v3/get_latest_prices` 300 und für die Wochenmatrix 60 pro Minute. D6 enthält keine V3-Feldverträge. Darum verwendet P0 ausschliesslich die oben belegten V2-Formate als synthetische Prüfprofile. Das V3-Limit wird nicht auf `/v2/prices/latest` übertragen. Für dieses V2-Profil belegt D6 48 Stunden Fundfenster. Keine dieser Zahlen belegt eine Nutzungsfreigabe oder die für Jetnity geltende Quote.

Die V2-Dokumentation beschreibt Stadt- oder Ländercodes. ZRH, GVA und BSL sind hier synthetische Ausgangspunkte. Die genaue Flughafenabdeckung, vor allem die Abgrenzung Basel, EuroAirport und Metropolregion, bleibt zu belegen. Es gibt keine stillen Ersetzungen. CHF ist eine angefragte Währung. `markt=CH` steht als bindende interne Vorgabe ausserhalb der V2-Parameter. Der Adapter verlangt zusätzlich einen unabhängigen CH- und CHF-Nachweis der Fixture. Vor einer Verbindung müssen Markt und Währung ausdrücklich einstellbar und verifizierbar sein. Implizite Markt- oder RUB-Standardwerte sind gesperrt. Dies sind interne Testmetadaten. Die Quelle belegt weder einen Marktparameter noch eine verlässliche Rückbestätigung der Währung. Widersprechende `market`- oder `currency`-Angaben verwerfen die Antwort. Ein optionales `expires_at` kann die Frist nur verkürzen. Keines dieser drei Felder wird als garantierte V2-Eigenschaft vorausgesetzt.

## Server und Anzeige

- [Vertrag](../lib/travelpayouts-data-api-p0/vertrag.ts) und [Adapter](../lib/travelpayouts-data-api-p0/adapter.ts) sind `server-only`. `preisorientierung()` liefert immer `deaktiviert`. Kein Transport, Host, Schlüssel, ENV-Schalter, Endpunkt, Server Action, Hintergrundjob oder App-Import. Die Anfrage beschreibt lediglich eine Methode, einen Pfad und zulässige Sachparameter. Der Prüfadapter nimmt nur vorab definierte synthetische Katalogfälle an. Es gibt neun Kombinationen von Start, Richtung und Datumsfeld für das Beispielziel LIS. Nur ein numerischer Katalogindex dient als Schlüssel für Cache und laufende Abfragen. Freie Nutzereingaben und Reisedaten gelangen weder in Schlüssel noch zu externen Diensten.
- Strenge Eingabe mit drei zugelassenen Startcodes, abweichendem dreistelligem Ziel, Richtung und gültigen Kalendertagen. Die lokale Produktgrenze ist heute bis 330 Tage in der Zukunft, gerechnet in Zürich. Bis zu drei Tage je Seite, gekürzt an Zeit-, Monats- und Hin-/Rückfluggrenzen. Keine Namen, Reise-, Konto-, Sitzungs- oder Nutzerkennungen und keine Browserdaten im Anfragevertrag.
- Nur erfolgreiche, geprüfte JSON-Antworten bis 65'536 Byte und 100 Einträge. Nur die exakte Strecke, Economy, `actual=true`, `show_to_affiliates=true` und positive CHF-Beträge bis 100'000 mit höchstens zwei Nachkommastellen. Intern ganze Rappen. Fundzeit mit Zeitzone erforderlich. Ab sechs Stunden seit dem Fund oder ab früherem Ablauf entfällt der Wert. Zukunft, ungültige Daten oder unklare Herkunft ergeben keine Preise. Abruf und Cache verlängern die Frist nie.
- Je Tag gewinnt der jüngste gültige Fund, bei gleichem Zeitpunkt der kleinere Betrag. Nur ein gültiger Wunschtag mit gleicher Umstiegsanzahl erlaubt eine Differenz. Fehlende Tage sind gesperrt. Ohne verwertbare CH-/CHF-Werte bleibt der gesamte Hinweis ausgeblendet. Eine Lücke sagt nichts über freie Plätze aus. Die Anzeige nennt die simulierte Quelle, Währung, Strecke, Preisbasis, Fundzeit in Schweizer Zeit und Alter und weist auf mögliche Preis-, Verfügbarkeits- und Zahlungswährungsänderungen hin. Keine Garantie für den günstigsten Preis oder eine buchbare Verbindung.
- Interne Schutzwerte pro Prüfadapter, ohne Aussage über Anbieterlimits. Insgesamt 1'500 ms, höchstens eine Wiederholung bei 502/503/504. Sechs Versuche je rollender Minute inklusive Wiederholungen, maximal zwei parallele Abfragen und Zusammenfassung gleicher Aufträge. Bei 429 oder 503 mit angeordneter Wartefrist keine Wiederholung und mindestens eine Minute Pause für die gesamte Instanz. `Retry-After` als Sekunden oder HTTP-Datum kann die Frist verlängern. Ohne eindeutige Frist bleibt die Instanz gesperrt. Das ist eine konservative lokale Regel. Die tatsächlich geltenden Rückgabeheader sind vor Anschluss mit [A2][A2] und [A3][A3] abzugleichen. Fehler und Zeitüberschreitungen liefern keine alten Ersatzwerte. `stoppen()` bricht offene Aufträge ab, leert den Cache und sperrt die Instanz dauerhaft.
- Höchstens 32 normalisierte Treffer im Arbeitsspeicher, pro Auswahl maximal fünf Minuten und nie über die früheste Preisfrist. Erneute Kalenderprüfung beim Lesen, Rendern und Übergeben. Keine Rohdatenablage, keine Protokollierung von Antwortinhalten. Die bei Work genannte Cache-Empfehlung von 24 Stunden verlängert weder Preisfristen noch Nutzungsrechte. P0 nutzt die kürzere interne Grenze.

## Lokaler Nachweis

Im Repo-Stamm mit bestehenden CI-Abhängigkeiten und vorhandenem Chromium ausführen.

```sh
node --experimental-test-module-mocks --import ./scripts/server-only-test-register.mjs --import tsx --test --test-concurrency=1 lib/travelpayouts-data-api-p0/*.test.ts
```

Der [Browserprüfstand](../lib/travelpayouts-data-api-p0/browser.test.ts) nutzt `motorStarten('chromium')`. Optional schreibt er bei gesetztem `TP_P0_PROOF` in ein vorhandenes lokales Ausgabeverzeichnis. Dies ist eine reine Testoption. Die [Vorschau](../scripts/travelpayouts-data-api-p0/vorschau.tsx) verwendet die vorhandenen White-Mint-Farben und natives HTML ohne Skripte. Das Dokument sperrt Formularversand und externe Ressourcen. Die feste Beispieluhr steht am 7. April 2027 um 09:35 Schweizer Zeit. Die HTML-Dateien bleiben statische Simulationen. Ein späterer Verbraucher muss beim Übernehmen `ausgewaehltesDatum()` mit aktueller Zeit und serverseitigem Ergebnis prüfen. Nur ein gültiges Datum darf in das gewählte Feld gelangen.

Chromium prüft Touch und Tastatur bei 320, 390, 1024 und 1280 Pixeln, hell und dunkel, mit ausgeschaltetem JavaScript. Geprüft werden die einzelne Formularangabe, fehlende und abgelaufene Werte, keinerlei Folgeabruf, Navigation, Cookies oder Browserablage. WebKit, Android und TalkBack bleiben NOT_RUN. Mobilbreiten im Desktop-Chromium ersetzen keine Geräteabnahme.

## Vor jeder Aktivierung offen

1. Die aktuell zulässigen V2-/V3-Profile mit D2 und D6 abgleichen. Methoden, HTTPS-Ziel, Parameter, Einwegformat, Ablauf, Fundzeit, Preisumfang, Gebühren, Umstiege, Personenbezug und korrekte Vergleichbarkeit bestätigen.
2. Registrierung, Aviasales-Verbindung, Autorisierung, gültige Partnerbedingungen und CHF-0-Kostendeckung für das konkrete Projekt, Anzeige-, Vergleichs-, Attributions-, Cache- und Löschrechte sowie erlaubte Weiterverwendung schriftlich klären. Work fand für die reguläre Data API keine separate Mindestreichweite oder Antragspflicht. Daraus folgt kein Zugangsrecht. Keine Zugangsbeschaffung oder Vertragsannahme in P0.
3. CH-Markt, CHF ohne unbemerkten Währungsrückfall und tatsächliche Flughafenabdeckung je Start und Richtung separat belegen. Ohne belastbaren Nachweis bleibt die Anzeige gesperrt.
4. Tages- und Kurzzeitlimits, Sperrfristen, Antwortgrössen und Caching gegen die geltenden Regeln prüfen. Ein globales Budget für alle Instanzen, eine zentrale Abschaltung und Schutz gegen Missbrauch müssen vor dem ersten echten Abruf nachgewiesen sein. Ein Prozesszähler genügt dafür nicht.
5. Datenfluss, Zweck, rechtliche Grundlage und Einwilligung separat abnehmen. Der [bestehende Flug- und Consent-Vertrag](WORKSPACE_CMP_FLUG_COORDINATED_LIVE_RELEASE_1_R1_FINAL_2026-12-30.md) bleibt unberührt. Eine Datumswahl erteilt keine Zustimmung und startet keine Suche. Für den bestehenden Rahmen gelten weiterhin die vollständige Freigabe, eine konsistente ausdrückliche Entscheidung und die bewusste Suchaktion. Widget-Host, Banner und vier Freigabeschalter bleiben unverändert.
6. Erst nach separatem TL-/PO-Entscheid einen gesonderten Transport und einen datensparsamen Integrationspfad prüfen. Keine Weitergabe personenbezogener Reisedaten. Keine automatische Freischaltung durch Merge, Konfiguration oder vorhandene Widget-Berechtigungen.

Bis zur unabhängigen TB02-Abnahme bleibt der Kandidat lokal. Keine Änderung an Datenbank, Auth, RLS, Produktionskonfiguration oder Anbieteranbindung.

[A2]: https://support.travelpayouts.com/hc/en-us/articles/4402565416594-API-rate-limits
[A3]: https://support.travelpayouts.com/hc/en-us/articles/41497868337426-API-limits-and-errors-429-400-403-deprecated-APIs
[D1]: https://support.travelpayouts.com/hc/en-us/articles/203956083-Requirements-for-Aviasales-data-API-access
[D2]: https://support.travelpayouts.com/hc/en-us/articles/203956163-Aviasales-Data-API
[D3]: https://support.travelpayouts.com/hc/en-us/articles/41495676976146-How-fresh-is-Aviasales-Data-API-data-and-how-long-can-I-cache-it
[D4]: https://support.travelpayouts.com/hc/en-us/articles/204529267-FAQ-about-Aviasales-API
[D5]: https://www.travelpayouts.com/blog/dohop-white-label-alternative/amp/
[D6]: https://travelpayouts.github.io/slate/
[Stand]: https://github.com/travelpayouts/slate/blob/b68a0efdd73fbc761f82df52e714f02c4c4cb603/index.html#L1392-L2165
