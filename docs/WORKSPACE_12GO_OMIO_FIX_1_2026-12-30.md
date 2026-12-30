# Verbindungen mit 12Go und Omio

30.12.2026 · 12GO-OMIO-FIX-1 · lokaler Prüfstand vor unabhängiger TL-Abnahme

Basis ist Main `14bcd05645900a3caac919fac412ed563186b986`, Tree `85f9401b07ca5a989d6f8f36ce31efb747732581`, [CI #5542](https://github.com/Jetnity/jetnity/actions/runs/52670285397). Der Prüfstand baut auf UI-UX-REFACTOR-1 auf. Das separate Paket ordnet Ergebnisse, Screenshots und Änderungen dem geprüften Commit zu.

## Such- und Einwilligungsvertrag

Die Verbindungssuche nutzt Jetnitys Ortsregister und ausgewählte Richtungswerte. Für eine neue Suche werden nur zwei numerische Ortskennungen an die bestehende Jetnity-Route übergeben. Der Vergleich behält Tag und Personenzahl. Die Vormerkung bleibt im bisherigen Browserspeicher pro Reise, Richtung und Datum. Die manuelle Erfassung nutzt den vorhandenen Reiseplaneditor. Flugsuche, Reiseschema, Auth, Datenbank, CMP, Abhängigkeiten und CI bleiben unverändert.

Alle kopierbaren Partneradressen sind neutral. Der allgemeine 12Go-Link verlangt vor einer Vermittlung beide CMP-Quellfreigaben, den lizenzierten, bereiten Bootstrap ohne Sperre sowie einen konsistenten expliziten PrivacyBee-Stand mit AD_STORAGE und AD_USER_DATA. Der Link prüft diesen Stand beim Anzeigen, bei den bestehenden Signalen und vor einer regulären Nutzeraktivierung. Alternative Navigation behält die neutrale Adresse. Beide Quellfreigaben sind aus. Ein positiver Fall existiert nur in einem isolierten Test-Bundle. Es gibt keine Produktfreigabe über URL, Speicher, Ereignisinhalt oder einen zusätzlichen Schalter.

Der Fahrplanvertrag enthält selbst die Kennung z. Der Server verweigert den Abruf auch bei gesetztem Flag und nimmt keine Einwilligungsbehauptung des Browsers an. Die HTTP-Prüfungen, Limits und bisherigen Adaptertests bleiben erhalten. Der Vergleich fordert keine Fahrpläne an. Die optionale Karte setzt zusätzlich zur bewussten Auswahl den bisherigen vollständigen optionalen Consent mit geprüfter CMP-Freigabe voraus.

## Belege und Grenzen

- [12Go-Partnervertrag im Projekt](JETNITY_12GO_MOBILITY_AFFILIATE_LINKOUT_V1_TASK_2026-10-27.md) und [Linkplan](JETNITY_12GO_MOBILITY_AFFILIATE_LINKOUT_V1_PLAN_2026-10-27.md) belegen die allgemeine Partneradresse mit statischer Sub-ID. Das geprüfte allgemeine Ziel ohne Kennung ist `https://12go.asia/`.
- [Fahrplanbeleg](TWELVE_GO_TIMETABLE_1_EVIDENCE_2026-11-01.md) und [archivierte Antwort](../lib/providers/twelve-go/timetable/fixtures/bangkok-koh-chang-2026-11-01.html) belegen den festen Pfad Bangkok → Koh Chang und curr=CHF. Die neutrale Variante lässt z weg. Sie übergibt weder Datum noch Personenzahl. Keine Slugs aus Eingaben. Für Bangkok → Phuket fehlt ein entsprechend belegter Suchpfad. Die Eingabehilfe nennt Strecke, Datum, Reisende und CHF zur erneuten Auswahl. Es gibt keine Aussage über die Voreinstellung bei 12Go.
- Der Ortsabgleich verwendet die dokumentierten GeoNames-Identitäten. Bei manueller Wahl darf genau ein Katalogort im selben Land mit übereinstimmendem Namen und weniger als 0,02 Grad Abweichung je Koordinate den geprüften Ort vertreten. Dies ist eine technische Toleranz für die allgemeine Zielregion. Bei Mehrdeutigkeit erfolgt keine automatische Zuordnung. Die belegte Region ist separat wählbar. Eine fremde Ortskennung wird nicht überschrieben.
- [Omio-Ausgangsstand](ORGANISIEREN_REISESUCHE_2026-11-09.md) und [PR #1176](https://github.com/Jetnity/jetnity/pull/1176) belegen den Schweizer Katalog und die bisherige Übergabe über Impact. Der alte /links/-Pfad ist als neutraler Streckenlink ungeklärt. Die Anwendung öffnet nur den bekannten Ursprung `https://www.omio.com/` ohne Parameter. Das beanstandete Werbemittel wird nicht verwendet. Bei Zürich → Wien bleiben Strecke, Tag, Gruppenstärke und CHF als Eingabehilfe sichtbar. Für eine automatische externe Übergabe der Reisenden fehlt ein belastbarer Beleg. Auch mit Zustimmung gibt es keine Omio-Vermittlung.
- Der [Importer](../scripts/omio/importiere-katalog.py) übernimmt getrennte Minima je Verkehrsmittel in CHF und Minuten sowie den angegebenen Exporttag. Er belegt weder eine gemeinsame Abfahrt noch die Preisbasis. Der Dateizeitstempel ist keine Quelle. Der Server liefert ab Tag 8 oder bei unbelegtem Stand nur Dauer und Verkehrsmittel, ohne gemeinsame Cache-Nutzung. Der Browser prüft den Tag der Richtungsantwort beim Empfang und bei der Anzeige, zum Stundenwechsel und bei Rückkehr in den Tab. Es gelten Schweizer Kalendertage in Europe/Zurich. Keine Umrechnung, Aktualisierung oder Entschlüsselung des echten Katalogs für die Tests.

## Prüfung und offene Entscheidungen

Die TL-Erweiterung 1 umfasst ausschliesslich die bisherigen Erwartungen in `affiliate/flaeche.test.ts` und `omio/katalog.test.ts`. Neue Tests stehen unter `lib/legal/12go-omio-fix-1`. Sie prüfen synthetische Katalogantworten, gesperrte Serverabrufe, lokale Klickziele, Widerruf, Etappenwechsel, Merken und Speichern. Das vorhandene Gast-Harness verwendet Chromium. Der Auslieferungszustand und die isolierte CMP-Probe werden getrennt geprüft. Das optionale Ausgabeverzeichnis VERBINDUNGEN_EVIDENCE dient nur den Tests.

## R1 · Arbeitsplan Update 16

**O14-R1.** Die [Datenschutzerklärung](../app/(public)/privacy/page.tsx) unterscheidet unter «Verbindungen» die optionale Streckenkarte vom externen Routenlink. Die [Streckenkarte](../components/trips/organisieren/omio/Streckenkarte.tsx) lädt OpenStreetMap-Kacheln erst nach «Karte anzeigen» mit zwei gültigen Koordinatenpaaren, beiden CMP-Freigaben und ausdrücklich bestätigter Zustimmung zu allen optionalen Kategorien. Die beiden Marketingkategorien allein genügen dafür nicht. Der Link «Route in Google Maps» bleibt auch ohne Marketing-Einwilligung verfügbar. Erst beim Öffnen erhält Google die Route mit Koordinaten oder Ortsnamen je Endpunkt. Der [Regressionstest](../lib/legal/12go-omio-fix-1/streckenkarte-datenschutz.test.ts) prüft beide Hinweise im serverseitig gerenderten Text. Kartenfunktion, Partnernavigation und Freigabeschalter bleiben unverändert.

**O08.** Der TL akzeptiert die manuelle Eingabehilfe für Omio als Fallback. Die automatische externe Übergabe der Reisenden ist weiterhin unbelegt und findet nicht statt.

**O17.** Der TL akzeptiert WebKit als NOT_RUN wegen HTTP 403. Die 69 beim lokalen Schutzlauf der R1-Basis abgebrochenen AIRALO-Fälle zählen nicht als bestanden. Die optionale RP-02-P3-WebKit-Prüfung war übersprungen. Für R1 erfolgen keine weiteren Downloadversuche oder Anfragen zur Netzwerkfreigabe.

**Vor dem Push** gilt PUSH HOLD. Die 14 erfolgreichen Prüfungen von [Draft-PR #1432](https://github.com/Jetnity/jetnity/pull/1432) gelten für die R1-Basis `0bf4f83726e4154170f17d50a3dd6ca1ff53d649`. Der lokale Folgecommit erfordert vor einer weiteren automatischen Preview einen neuen TB02-Entscheid. Die vollständige CI auf dem neuen PR-Head und die unabhängige TL-Abnahme stehen aus.

**Vor späterer Freigabe** sind Identität und Datenschutzbedingungen der beteiligten Vertragspartner, Lizenz und Aktualisierung des Katalogs, Preisbasis, neutrale Partnerziele und Suchparameter unabhängig zu bestätigen. Affiliate-Navigation setzt eine eigene Freigabe der CMP und Zwecke voraus. Omio benötigt zusätzlich ein gültiges Werbemittel aus dem Jetnity-Impact-Konto. Ein Fahrplanabruf benötigt einen gesondert geprüften zulässigen Vertrag. Keine Produktions- oder Anbieteraktivierung im Rahmen dieser Arbeit.
