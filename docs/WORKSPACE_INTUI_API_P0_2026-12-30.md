# INTUI-API-P0 · Lokale Vorbereitung der Transfersuche

**PREPARED_DISABLED** · 30.12.2026 · Main-Basis `81f80c9de5efaace17088344490628f30c9067b9`

Jetnity soll Transfers später im eigenen Arbeitsbereich suchen, vergleichen und planen. Erst eine ausdrückliche Buchungsentscheidung soll zum Partner führen. P0 enthält ausschliesslich den internen Vertrag und einen gesperrten Server-Port. Es gibt weder eine sichtbare Funktion noch eine produktive Verknüpfung, einen Transport, eine URL oder eine Buchungsaktion.

## Bestehende Verträge

| Bestand | Verwendung und Grenze in P0 |
|---|---|
| [Mobilitätsdomäne](../lib/mobility/domain.ts) und [Validierung](../lib/mobility/schema.ts) | Ortsnamen, Kalendertag, Reisendenzahl und Jetnity-Grenzen werden übernommen. Die allgemeine Suche erlaubt ein fehlendes Datum, setzt Standardwerte und kennt keine Abholzeit. P0 verlangt fünf explizite Angaben. |
| [MobilityProvider](../lib/mobility/provider.ts), [Factory](../lib/mobility/factory.ts), [Orchestrierung](../lib/mobility/suche.ts) und [Route](../app/api/mobility/search/route.ts) | Die Suchnaht trennt Suche und Buchung. Die Factory liefert weiterhin null. Eine vollständige MobilityOption bräuchte unter anderem eine externe Referenz. Eine solche Referenz ist unbelegt. Kein Adapter, keine Registrierung und keine Änderung an Aktivierung oder Limits. |
| [Nutzungsrechte](../lib/provider-ops/usage-policy.ts) | Der Port verwendet die unveränderte ungeprüfte Richtlinie. Cache und Persistenz sind verboten, Attribution und Anzeigehinweis unbekannt. |
| [Währungsabgleich](../lib/commercial-provenance/waehrung.ts) und [Nachweis](../lib/mobility/nachweis.ts) | Der bestehende Vergleich kennzeichnet Übereinstimmung, Abweichung oder fehlende Währung. Eine Prüfung für die Konto-Übernahme oder kommerzielle Evidenz entsteht dadurch nicht. |
| [Server-Transport](../lib/server/providers/core/index.ts) und [Provider-Ops](../lib/provider-ops/usage-policy.ts) | Ausgehender Transport und eingehende Schutzregeln sind getrennt. Der Transport bleibt unbenutzt. Es gibt weder Credentials noch eine Test- oder Live-Verbindung. |
| [12Go](../lib/providers/twelve-go/timetable/service.ts), [Omio](../lib/providers/omio/katalog.ts) und [Mietwagensuche](../lib/providers/discovercars/search/contract.ts) | Abruf-, Katalog-, Ziel- und Gültigkeitsregeln sind anbieterspezifisch. Sie belegen keine Intui-Bedingungen. |

Grundlagen sind [Mobilität und Transfers](MOBILITY.md), [Architektur](../ARCHITECTURE.md) und die [Entscheidungen](../DECISIONS.md) ADR-0090, ADR-0091, ADR-0154, ADR-0161 und ADR-0199. Der vorhandene Reisegraph und die manuelle Erfassung bleiben unberührt.

## Such- und Ergebnisvertrag

[vertrag.ts](../lib/providers/intui/vertrag.ts) kennt ausschliesslich interne Jetnity-Daten. Die Namen der Felder, Testwerte und Grenzen sind keine Angaben zur Intui-API.

- `originName` und `destinationName` sind getrimmte, verschiedene Ortsbezeichnungen. P0 leitet daraus keine Geokoordinaten, Flughafencodes oder Stationskennungen ab.
- `date` ist ein gültiger Kalendertag im Format JJJJ-MM-TT, `pickupTime` die lokale Abholzeit in HH:mm. Es erfolgt keine automatische Umrechnung in UTC. Zeitzonen und mehrdeutige Zeitpunkte müssen vor einer echten Suche geklärt werden.
- `travellers` ist eine ganze Zahl innerhalb der Jetnity-Mobilitätsgrenzen. Kein stiller Rückfall auf eine Person. Zusätzliche Felder wie Reise-ID, E-Mail oder ein Freigabewert werden abgewiesen.
- Die [Tests](../lib/providers/intui/transfer.test.ts) ordnen rein synthetische Vergleichswerte einer Suche zu. Die Normalisierung prüft unter anderem eindeutige interne IDs, Titel, Anzahl und Preisangaben. Fehlerhafte Sätze werden vollständig verworfen. Der Vertrag trennt `invalid` für ungültige Sucheingaben, `error` für ungültige Ergebnisse, `empty` für eine gültige Leermenge und `ok` für gültige Testtreffer. Kein Treffer belegt Live-Verfügbarkeit.
- Ein fehlender Preis bleibt null. Ein vorliegender Preis enthält Betrag, Währung und Basis für Gesamtpreis, Person, Fahrzeug oder ungeklärte Basis. Es wird weder multipliziert noch umgerechnet. Der Anzeigewunsch CHF wird separat mit der Preiswährung verglichen. Ein EUR-Preis bleibt EUR. **Auch ein angezeigter CHF-Preis garantiert keine spätere Zahlung in CHF.** Die Zahlungswährung bleibt unbekannt.

## Sperre und Datenschutz

[server.ts](../lib/providers/intui/server.ts) und der Datenvertrag sind mit `server-only` markiert. Der Port antwortet für jeden Aufruf mit `unavailable` und `PREPARED_DISABLED`. Er wertet keine Eingaben aus. Port und Nutzungsrechte sind eingefroren. Es gibt keine Aktivierung über ENV, Client, Query, Cookies, Testschalter oder injizierbaren HTTP-Client. Nur der Test erzeugt eine synthetische Suche. Der gesperrte Port kann keine Fixtures ausliefern.

`cacheClass` und `persistClass` stehen auf `forbidden`. Es existieren weder Cache-Schlüssel noch Frist, Speicherung, Buchungslink oder Tracking. Der Vertrag benötigt keine optionalen Cookies. Er berührt weder lokale Vormerkungen noch das Nutzerkonto. Es gibt keine Änderung an Auth, RLS, Datenbank, CMP oder bestehenden Schaltern.

## Vor einer späteren Freigabe zu klären

| Gegenstand | Fehlender Nachweis |
|---|---|
| API und Sicherheit | Autorisierte Dokumentation, Version und Ziele, Authentisierung, Request- und Antwortvertrag, Fehler, Ortsidentitäten, lokale Zeit und Zeitzone, erlaubte Reisendenangaben |
| Preis und Buchung | Preisbasis, Gebühren, Steuern, Zuschläge, Währungen für Anzeige und Zahlung, Verbindlichkeit, Verfügbarkeit, Storno und zulässige Übergabe nach ausdrücklicher Nutzeraktion |
| Kosten und Betrieb | Programm- und Nutzungskosten, Quoten, Zugriffslimits, Zeitgrenzen, zulässige Wiederholungen, Abschaltung und Kostenobergrenzen |
| Nutzungsrechte und Datenschutz | Rechte für Vergleich, Ranking, Speicherung und Cache einschliesslich Löschung, Aktualität, Attribution, Empfänger, Zwecke, Rechtsgrundlage, nötige Einwilligungen und Tracking |
| Testbedingungen | Freigegebene Testumgebung, zulässige Testdaten und Fälle, Kostenfreiheit und Ausschluss realer Buchungen |
| Freigabe | Getrennte fachliche, vertragliche, Datenschutz-, Sicherheits-, Kosten- und TL-Freigaben vor Anschluss. Kein Beitritt, keine Bedingungen akzeptiert, kein Key und kein Partnerkontakt in P0. |

## Lokale Prüfung und Übergabe

Der fokussierte Test läuft mit dem vorhandenen Server-Testloader.

```sh
node --experimental-test-module-mocks --import ./scripts/server-only-test-register.mjs --import tsx --test lib/providers/intui/transfer.test.ts
```

Der SHA-gebundene lokale Nachweis enthält zusätzlich Isolation, Importkontrolle, Mobilitätsregressionen, TypeScript, ESLint, Repository-Prüfungen und den Vergleich mit der Main-Basis. Kein Push und kein Deployment. Für einen späteren Push sind die erfolgreiche Main-CI #5547 auf der genannten Basis sowie ein neuer ausdrücklicher Entscheid erforderlich. Die lokale Abnahme allein öffnet keine Sperre.
