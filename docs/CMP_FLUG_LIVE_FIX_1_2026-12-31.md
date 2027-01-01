# Flugsuche, Einwilligung und aktive Reise am 31.12.2026

Lokale Korrektur auf `5d8809a3632a02895f04c1813b26a9b423d55535`. Grundlage sind der Work-Bericht und das geprüfte Paket `Jetnity-CMP-Flug-Live-20261231`. Alle neuen Browsermessungen verwenden synthetische Reisen und lokale Antworten. Die externe Abnahme bleibt offen.

## Widerruf und Eingaben

Der alte Rahmen fragte die PrivacyBee-API des eigenen Dokuments ab. Nach einem Widerruf in einem anderen Tab lieferte sie dort weiterhin die frühere Zustimmung. Ein erneuter Blick in dasselbe Objekt konnte den Fehler nicht erkennen. Im lokalen Vorher-Test blieb der Rahmen stehen. Zwei weitere Versuche erzeugten je einen Rahmen-, Ticket- und Trackingabruf. Work hatte live drei Ticket- und zwei Trackingabrufe beobachtet.

- Der frühe [Bannerstart](../lib/privacy/privacybee-cmp/bootstrap.ts) beobachtet die offiziellen Ereignisse. Eine Änderung entwertet andere Dokumente desselben Ursprungs über einen Speicherwechsel und, wo verfügbar, einen BroadcastChannel. Die Zahl unter `jetnity:cmp:revision:1` enthält weder Einwilligungen noch Identitäten. Eine Meldung kann nur sperren. Die vor dem Bereitschaftssignal gemeldete Wiederherstellung einer Wahl bleibt von einer neuen Eingabe unterscheidbar.
- Suchklick, Aktualisieren, Wiederholen und Einbau eines Rahmens prüfen die Freigaben, die aktuelle Änderungsnummer und die vollständigen PrivacyBee-Antworten. Der Flugvergleich verlangt weiterhin die ausdrückliche, konsistente Zustimmung zu allen fünf optionalen Kategorien. Abweichende Einzelwerte, unlesbarer Speicher, unvollständige Ereignisse oder eine überholte Nummer sperren. Fokus, Sichtbarkeit, Navigation und Seitenrückkehr lösen neue Prüfungen aus. Beim Einfrieren oder Verlassen wird das Dokument ungültig.
- Ein veralteter Tab braucht einen neuen Seitenaufbau mit PrivacyBee. Auch ein verspätetes positives Ereignis hebt diese Sperre nicht auf. Es gibt keine automatische Suche. Der Test [Zwei Tabs](../lib/privacy/privacybee-cmp/release.browser.test.ts) beobachtet nach dem Widerruf die Entfernung des Rahmens und null weitere Abrufe, einschliesslich Wiederholung, Navigation und Neuladen. Erst eine neue gültige Wahl und ein neuer Suchauftrag starten wieder einen Abruf. Bereits versandte Anfragen lassen sich nicht zurückholen. Die tatsächliche Laufzeit eines eingefrorenen Fremdrahmens und die Synchronisation des echten Banners bleiben live zu prüfen.
- Beim Neuladen nach einer Änderung der Einwilligung bleiben die Formulardaten im selben Tab erhalten. [Formularstand](../components/trips/organisieren/fluege/formularstand.ts) sichert beim Verlassen nur bei einem kürzlichen Wechsel oder Öffnen der Einstellungen die Eingabe unter `jetnity:flugformular:1` in sessionStorage. Nur dieselbe Reise, derselbe Pfad, ein echtes Neuladen innerhalb von zwei Minuten und gültige Felder werden berücksichtigt. Beim Einbinden wird der Eintrag gelöscht. Die Daten enthalten keine Such-URL, Berechtigung oder Ergebnisse. Bei gesperrtem Sitzungsspeicher bleibt die Eingabe im offenen Formular möglich. Ein Wiederherstellen über einen vollständigen Seitenwechsel ist dann technisch nicht gesichert.

## Klassen und Auslieferung

Die Reise übergibt die Klasse über Fluggaeste und Flugvergleich an [flugVergleichUrl](../lib/providers/travelpayouts/suche.ts). Der getrennte [Widget-Host](../widgets/travelpayouts/bootstrap.js) prüft die erlaubte URL vor dem Laden des White-Labels. In `Daten/Kabinen.csv` von Work sind für den 17. Februar die tatsächlichen Ticketklassen belegt.

| Klasse | Wert in der bisherigen URL | Ticket laut Work | Neuer Weg |
| --- | --- | --- | --- |
| Economy | `ZRH1702JFK1` | Y | unverändert |
| Business | `ZRH1702JFKc1` | C | unverändert |
| Premium Economy | `ZRH1702JFKw1` | Y | als derzeit nicht verfügbar erklärt, abgewiesen |
| First Class | `ZRH1702JFKf1` | Y | als derzeit nicht verfügbar erklärt, abgewiesen |

Die Abweichung entsteht nach der Übergabe des unterschiedlichen Parameters. Die genaue Stelle innerhalb des Anbieterwegs bleibt unbekannt. Es gibt keinen belegten Ersatzparameter. Erst ein erfolgreicher Endnachweis erlaubt weitere Klassen.

Das statische Paket `Jetnity-Flugwidget-CMP-FLUG-LIVE-FIX-1-20261231.zip` hat SHA-256 `57b31e41430d61a917cab91b909db9da99c87f66eb57fe78c119e0cbd3670dc2`. Alle acht Dateien einschliesslich der unveränderten Host-Konfiguration gehören zusammen. Die lokale Matrix kombiniert beide App-Versionen mit beiden Host-Versionen und allen vier Klassen. Economy und Business erreichen jeweils die Skriptattrappe. Nur die alte Kombination reicht auch die beiden problematischen Klassen durch. Bei einer später genehmigten Auslieferung zuerst den Host aktualisieren und dessen Sperren prüfen, dann die App. Alte Tabs und alte zwischengespeicherte Dokumente separat prüfen. Den Host mit der engeren Prüfung auch bei einem App-Rollback behalten. Keine Auslieferung in diesem Auftrag.

## Google Maps und Wetter

Die App verlangt für die Karte die eigene widerrufbare Freigabe. Marketing allein öffnet weder Karte noch Wetter. Die lokale Prüfung deckt den Betrieb bei abgelehntem Marketing, Widerruf und blockiertem Rahmen ab. Wird der Kartenrahmen entfernt, ersetzt, umgeleitet oder ausgeblendet, endet der Versuch mit einem Hinweis. Die URL wird nicht wieder eingesetzt. Die Planung bleibt ohne Karte bedienbar. Wetter behält seine eigene Zustimmung, Anmeldung, Rundung, Kontingente und BG1.

**Prüfauftrag für Work vor einer Live-Freigabe.** Bild 46 zeigt eine zusätzliche Marketingsperre. Im [Dienstverzeichnis](../lib/privacy/privacybee-cmp/dienste.ts) steht Google Maps unter «Marketing / Media». Jetnity ordnet diesem Eintrag keine wirksame Bannerfreigabe zu. Im PrivacyBee-Konto der Website jetnity.com unter Dienste → Google Maps die Kategorie und die zugehörige automatische Medien- bzw. iframe-Blockierung für `/embed/trip-map` prüfen. Feststellen, welche Regel den Platzhalter erzeugt und ob sie den Jetnity-Rahmen oder den nachgelagerten Google-Dienst trifft. Die Auslösung durch eine bestimmte Kontoregel ist durch den Screenshot allein nicht bewiesen.

Falls die automatische Marketingregel den zweckgebundenen Kartenrahmen erfasst, muss die Zuordnung genau für diesen bereits lokal geschützten Einbettungsweg entfallen. Das wäre nur mit einer dokumentierten, genehmigten Begrenzung auf diesen Weg vertretbar. Die lokale Zustimmung, der Widerruf und alle übrigen Blockierungen müssen dabei wirksam bleiben. Laut [bisheriger Kontoprüfung](WORKSPACE_CMP_FLUG_COORDINATED_LIVE_RELEASE_1_R1_FINAL_2026-12-30.md) bietet der Diensteditor nur «Nicht verwendet», «Notwendig», «Statistik» und «Marketing». Keine dieser Einstellungen bildet die separate Zustimmung ab. Keine Umdeklaration, pauschale Ausnahme oder globale Abschaltung. Ob eine Einzelregel verfügbar ist, ist offen. Ohne nachweisbare Trennung bleibt die externe Sperre bestehen. Kein Kontoeingriff in diesem Auftrag.

## Darstellung und Randbefunde

Der PO-Entscheid von 01:45 CET beschränkt die Rückkehr zum Layout von `0adc98842084a641379242544f3b9e3184ee4bf2` auf «Organisieren». Die fünf Reiter behalten die späteren Schutzregeln und Anbieterhinweise. Die Flugsuche behält die drei Flugarten, abweichenden Rückflugort, mobile Flughafenwahl und Ergebnisse im Seitenfluss. Die Auswahl für 12Go und Omio berücksichtigt wiederkehrende Strecken und bleibt beim Ausfall des Katalogs bedienbar. Entfernte Booking.com- und CJ-Wege bleiben entfernt.

Nach dem Nachtrag von 01:51 CET entfällt die Farbabweichung aus #1430. Alle Reisebereiche und die Seitenleiste verwenden die Grundfläche der Startseite aus `--white-mint-canvas`. Die Karten, Kanten, Typografie und das Layout der anderen Bereiche bleiben erhalten. Der [Bereichstest](../lib/ui/aktive-reise.browser.test.ts) vergleicht die berechneten Hintergrundfarben direkt mit der lokal gerenderten Startseite.

Für die vier in `Daten/Konsole.csv` gemeldeten Schriften erlaubt ausschliesslich `font-src` zusätzlich `https://app.privacybee.io`. Die isolierte Browserprüfung verwendet Ersatzschriften und gesperrte Kontrolladressen. Das vorhandene PNG der App liegt für `/favicon.ico` auch im ICO-Container vor. Der deutsche Banner bleibt unverändert. WebKit, Android und TalkBack sind NOT_RUN.
