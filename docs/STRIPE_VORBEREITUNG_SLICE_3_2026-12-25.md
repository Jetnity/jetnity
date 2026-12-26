# Stripe-Vorbereitung, Slice 3: abgesicherte serverseitige Integration

Stand: 26. Dezember 2026. Auftrag: verbindlicher TL-Minimalauftrag R7 zu PR #1390, Update 14. Option D und der typisierte Persistenzfehler-Vertrag bleiben verbindlich. Zustand: **`PREPARED_DISABLED`**. SQL-Paket: **`UNAPPLIED`**. CHF 0.

Ausgangs-Exact-Head: `2d47fe7e21f4b16b81fba33d8f114cc098168a82`, Tree `1dc64f80bdb15b1270d67e780581b3e18d00eb9f`. Die damaligen Nachweise liegen unter `scripts/stripe-vorbereitung-3/evidence/vorher-2d47fe7e/`. Die älteren Stände bleiben unter `vorher-72771b42/`, `vorher-8e45f1b4/`, `vorher-4cfe38e9/`, `vorher-09c16bc3/`, `vorher-fce8c1be/` und `vorher-10072a34/`.

Basis: `main` `c9016ecb13e7fce73e254a50da6b67cff2f63bb1` nach Merge von PR #1387. Dieser Slice ändert keine Dateien aus PR #1387.

## S3.1 – Bestand und Verbindung

| Wahrheit | Ort | Verwendung hier |
|---|---|---|
| Abo-Stand | `lib/abo/abo-stand.ts`, `public.abo_stand_uebernehmen()` | Unverändert. Einzige kanonische Abo-Wahrheit. |
| Produktberechtigung | `public.ki_anfrage_beanspruchen()` | Unverändert. Dieser Slice ruft sie nicht auf. |
| Stripe Slice 1 | `lib/abo/stripe/`, `docs/STRIPE_VORBEREITUNG_SLICE_1_2026-12-25.md` | Unverändert. Signatur, Übersetzung und Live-Sperre. |
| Stripe Slice 2 | `lib/abo/stripe/persistenz/`, `scripts/db/stripe-ereignisvertrag-1/` | Eng begrenzte, weiterhin `UNAPPLIED` Vertragserweiterung gemäss R2. |

```
signiertes Rohereignis
  -> Slice-1-Herkunftsprüfung
  -> kanonische Ereignisidentität stripe-ereignis-identitaet-1
  -> bestätigte Bindung Konto ↔ Kunde ↔ Abo
  -> gelesener aktueller Anbieterstand mit eigener Snapshot-Version
  -> Slice-1-Übersetzung
  -> dauerhafte Verarbeitung nach dem erweiterten Slice-2-Vertrag
  -> aktuelle Abo-Gültigkeit
Produktberechtigung bleibt getrennt und wird hier nicht erteilt.
```

Der Live-Pfad in `lib/abo/stripe/integration/` bleibt `PREPARED_DISABLED`. Die isolierte Verarbeitung schreibt nur in übergebene Ports, nie in eine gehostete Datenbank.

## R2.1 – Dauerhafte Ereignisidentität

Dieselbe bestehende Ereigniszeile trägt die vom Snapshot getrennte Identität. Formatversion `stripe-ereignis-identitaet-1`.

Mindestfelder: Kennung, Typ, Objektart, Kunde, Abo, Erstellungszeit, Rohstatus, Perioden, `cancel_at_period_end` und die relevanten `pause_collection`-Eigenschaften. Fehlender Schlüssel, JSON-`null`, ungültiger Wert und gültiger Wert bleiben unterscheidbar. Ungültige Identität wird abgelehnt. Mehrdeutige Periodenquellen und doppelte JSON-Schlüssel bleiben geschlossen. Identität und Verarbeitungsfingerabdruck bleiben getrennt.

Die kanonische Serialisierung ist längenpräfixierter UTF-8-Text. TypeScript und PostgreSQL müssen bytegenau denselben SHA-256 bilden. Feste Sollwerte:

- Abo-Ereignis `evt_synthetisch_1`: `d0d7350f6495f4e466e8ccbd1d36821cac4c0c6f32b43eada94357c06fcb0b8d`
- ignoriertes Ereignis `evt_ignoriert`: `9b339580741e01644eb012c84aadc208d26b5628fd4c76d460e5bff2a4fd9566`

## S3.2 – Vertrauensgrenzen

- HMAC-Prüfung vor jeder vertrauenswürdigen Verarbeitung.
- Der Ereignisinhalt allein begründet keinen Abo-Stand. Massgebend ist der gelesene aktuelle Anbieterstand.
- Konto nur aus bestätigter serverseitiger Bindung. Client-Kontoangaben werden abgelehnt.
- Antworten enthalten keine Geheimnisse, Zahlungsdaten oder Rohereignisse.
- Keine öffentliche Webhook-Route. Kein Import aus `app/`, `components/` oder `proxy.ts`.

## S3.3 / R2.2 / R2.3 – Transaktion und Persistenzfehler

- Identische Wiederholung derselben Ereignisidentität bleibt idempotent und liest die aktuelle Abo-Gültigkeit, auch nach einer späteren Änderung des Anbieterstands und auch wenn der Anbieter nicht erreichbar ist.
- Vor jeder Wiederholung wird die neu eingegangene Ereignisidentität gegen die dauerhaft gespeicherte Identität geprüft. Historische Verarbeitungseingaben ersetzen diese Identität nicht.
- Dieselbe Kennung mit anderer Identität wird abgelehnt.
- Die Erstellungszeit des Ereignisses und die Version des gelesenen Anbieter-Snapshots sind getrennt. Fehlt eine belastbare Snapshot-Version, bleibt die Erstverarbeitung geschlossen.
- R3.1: Bei ignorierten Ereignissen bleibt `anbieterStand` `null`. Die Erstellungszeit liegt nur in der Ereignisidentität. Eine vorgetäuschte Snapshot-Version wird abgelehnt.
- R3.2: Schreibport-Fehler ohne bestätigten Rollback bleiben `UNBEKANNT` mit `geschrieben: null`. Nur der transaktionsführende Adapter darf einen Rollback-Nachweis erzeugen. Fingerabdruckfehler vor dem Schreibport bleiben getrennt.
- R4.1: Ein Rollback-Nachweis entsteht nur im tatsächlichen Transaktionsablauf. Er ist eingefroren, an den konkreten Vorgang gebunden und einmalig verbrauchbar. Frei aufrufbare Bestätigungsfunktionen ohne Transaktionsführung gibt es nicht.
- R5.1: Jeder Schreibport-Aufruf trägt einen eigenen expliziten Aufrufkontext. Nachweiserzeugung und Nachweisverbrauch gehören demselben Kontext. Eine modulglobale Vorgangsvariable gibt es nicht.
- R5.2 / R6.1: `transaktionAusfuehren()`, `speicherSchreibvorgangAusfuehren()`, `nativerSchreibvorgangAusfuehren()`, `adapterLaufBinden()` und jede dateinamen- oder stacktrace-basierte Adapterprüfung sind entfernt. Die Nachweisautorität liegt in privaten WeakMaps des jeweiligen transaktionsführenden Adapters. `persistenzfehler.ts` erzeugt keine Rollback-Nachweise und bestätigt keine Transaktionsphasen. Callback-Rückgaben und ein frei gebundener Lebenszyklus erzeugen keinen Nachweis. Der Speicheradapter stellt den Nachweis erst nach tatsächlichem Zurücksetzen aus. Der native Adapter bestätigt `ROLLBACK` auf demselben persistenten Kanal. Ein fingierter Kanal und ein nachgelagertes `SELECT 1` sind kein Rollback-Nachweis.
- R7.1: Der übergeordnete Integrationsvertrag bindet Schreiboperation und abschliessende Persistenzbewertung an denselben `Schreibadapter`. `IntegrationsPorts` führt keine getrennten Schnittstellenfunktionen `dauerhaftVerarbeiten` und `schreibfehlerPruefen` mehr. Vertrauensbereich: Die lokale Integrationsschnittstelle vertraut nur diesem zusammengehörigen Adapter. Die private Nachweisautorität der Adapter bleibt unverändert. Fehlt der zusammengehörige Adapter oder bleibt der Transaktionsausgang unbestätigt, gilt `UNBEKANNT` mit `geschrieben: null` und `wiederaufnahme: true`.
- Ein älterer Snapshot-Versionsstand überschreibt keinen neueren.
- Fehler vor dem Schreiben, nach der Abo-Übernahme und im Ereignisbuch hinterlassen keinen Teilzustand.
- Persistenzfehler sind typisiert. Regex- und Freitextklassifizierung entfallen.
- `JT001` widersprüchliche Identität, `JT002` fehlende oder fremde Zuordnung, `JT003` ungültige oder unvollständige Evidenz. Die Kollisionsprüfung im Repository fand keine vorhandenen `JT00x`-Codes.
- `UNVERAENDERT` gilt nur bei nachgewiesenem fehlendem Schreibversuch oder sicherem Rollback. Ein SQLSTATE allein beweist keinen Rollback.
- `UNBEKANNT` ist der geschlossene Default. `geschrieben` ist dann `null`, nicht `false`.
- Die Phase `COMMIT_GESENDET` gilt vor dem Absenden von `COMMIT`.
- Nach unklarem Transaktionsabschluss wird dieselbe Sitzung nicht ungeprüft wiederverwendet.
- Kombinationen aus Code, Speicherlage, Phase und Wiederaufnahme werden zur Laufzeit geprüft.
- S3-R1.2 und S3-R1.4 bleiben erhalten: Wiederholung prüft den neu eingegangenen Inhalt; die Live-Sperre gibt je Aufruf ein eigenes eingefrorenes Ergebnis zurück.

## S3.4 / S3.5 – Deaktivierung und Schutz

- Keine Stripe-Anfrage, keine Zahlung, kein Schlüssel, keine ENV-Aktivierung.
- Keine neue Dependency. `package.json` unverändert.
- Slice 1, Auth, RLS, BG1, Official Truth und Production-Konfiguration unverändert.
- Das SQL-Paket bleibt unangewendet. Der native Nachweis verwendet nur lokale Wegwerf-Cluster.

## Hash-Pins

R5 ändert keine Slice-2-Datei. Die R3-Pins der Slice-2-Dateien bleiben gültig. Unveränderte Schutzdateien behalten ihre bisherigen Werte.

| Datei | alt | neu | Begründung | Auftrag |
|---|---|---|---|---|
| `lib/abo/stripe/persistenz/native.test.ts` | `1259fd47fdd814e50516ca114f2f26548786e42a5a4739cc2c0c315d06a901a7` | `6eae55a51348d6ef7a1ad486c8bea1651309bdada7491e2b43c8a673719c60fd` | R3.1 Gegenproben für ignorierte Ereignisse | R3 |
| `docs/STRIPE_VORBEREITUNG_SLICE_2_2026-12-25.md` | `64e81749120b2befe4dc80e055f982d1a6741407661ee3db6863e75d781a046c` | `397f768c494f12a02275ce429f9b8753acd5bbb0476c12e88a98ab6a61199c14` | R3.1 Snapshot-Semantik | R3 |
| `scripts/db/stripe-ereignisvertrag-1/install.sql` | `996d68d9b0a7a345e9b04d224bcce73e748c72d33c5af8a9b90532e21cf6950f` | `3ed19c6a13c1b71ba4901cbbdcf02697b67114a4683ab63e0fa723e6a2432381` | ignorierte Ereignisse ohne Snapshot-Version | R3 |
| `lib/abo/stripe/persistenz/vertrag.ts` | `7172da897c08348b5b69d2530a030c0a4ffa89ad6b6b9d6f409221d24e454b1c` | unverändert | Live-Pfad bleibt PREPARED_DISABLED | R3 |
| `lib/abo/stripe/persistenz/zustand.ts` | `86d916969d95baaec3105d318ef3980eaa200bdc07618d1e8d3aaef9a68f1f0a` | unverändert | keine Zustandsänderung | R3 |

## Prüfung

```bash
node scripts/stripe-vorbereitung-3/pruefen.mjs
```

Evidence: `scripts/stripe-vorbereitung-3/evidence/`.

## Offene Punkte

- Unabhängige R7-Exact-Head-TL-Nachabnahme.
- Produktive Installation und Aktivierung nur nach eigenem PO-Go.
- `trialing` bleibt Produktentscheid.

## Nächster Schritt

STOP zur unabhängigen R7-Exact-Head-TL-Nachabnahme durch Jetnity Arbeitsplan Update 14. Kein Ready, kein Merge, kein Deploy, keine Installation, keine Aktivierung.
