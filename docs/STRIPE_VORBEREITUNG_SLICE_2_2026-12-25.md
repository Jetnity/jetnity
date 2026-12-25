# Stripe-Vorbereitung, Slice 2: dauerhafter Ereignis- und Zuordnungsvertrag

Stand: 25. Dezember 2026. Auftrag: begrenzte R2-Vertragserweiterung zu PR #1390, Update 14, mit PO-Go für das weiterhin `UNAPPLIED` Paket. Zustand: **`PREPARED_DISABLED`**. SQL-Paket: **`UNAPPLIED`**. CHF 0.

`DECISIONS.md`, `ROADMAP.md` und `docs/ACTIVE_WORK_STATUS.md` liegen ausserhalb des R2.4-Schreibkorridors und bleiben unverändert.

Geprüfter Ausgangsstand: Exact-Head `fce8c1beb445e660d438f73c36f4e07b841978f7`, Tree `e4ceb7572eaa06f4dba0bb30fbae222959e49edb`. Die damaligen Nachweise liegen unter `scripts/stripe-vorbereitung-2/evidence/vorher-fce8c1be/`. Die älteren Stände bleiben unter `vorher-ee8d3afa/`, `vorher-144b65a0b/` und `vorher-64e1de1b4/`.

## S2-01 – Bestand

| Wahrheit | Ort | Verwendung hier |
|---|---|---|
| Abo-Stand | `lib/abo/abo-stand.ts`, `public.abo_stand_uebernehmen()` aus #1381 | Unverändert. Einzige kanonische Abo-Wahrheit. |
| Produktberechtigung | `public.ki_anfrage_beanspruchen()` | Unverändert. Slice 2 ruft sie nicht auf und umgeht sie nicht. |
| Stripe Slice 1 | `lib/abo/stripe/`, `docs/STRIPE_VORBEREITUNG_SLICE_1_2026-12-25.md` | Unverändert. Lokale Speicher bleiben isolierte Testmodelle. |
| Zahlungen und Erstattungen | `public.payments`, `public.refunds` | Unverändert. |
| Webhook-Anzeige | `public.stripe_webhooks` | Unverändert. Nur Kennung, Typ, Zeit. |

Keine zweite Abo-Wahrheit. Keine zweite Berechtigungsautorität. Keine Änderung an #1381 oder Slice 1. Keine Forward-Migration und kein stiller Umbau einer bestehenden Installation.

`public.abo_stand_uebernehmen()` reicht für diesen Vertrag: Sie läuft in der Transaktion des Aufrufers, serialisiert je Konto, verwirft verspätete Stände, erkennt Widerspruch und verhindert den Kontowechsel eines Abos. Die neue Verarbeitung ruft sie unverändert auf.

## Architektur

```
bestätigte Identitätsbindung Konto ↔ Kunde ↔ Abo
  -> Abgleich mit vorhandener kanonischer Abo-Eigentümerschaft
verifiziertes Ereignis
  -> kanonische Ereignisidentität stripe-ereignis-identitaet-1
  -> Fingerabdruck aus den tatsächlichen Verarbeitungseingaben
  -> public.stripe_ereignis_verarbeiten()  (ersetzte Signatur)
       -> Identität speichern und prüfen
       -> public.abo_stand_uebernehmen()
       -> stripe_ereignis_private.ereignisse
  -> aktuelle Abo-Gültigkeit, keine Produktberechtigung
```

Der Live-Pfad in `lib/abo/stripe/persistenz/` bleibt `PREPARED_DISABLED` und schreibt nichts. `persistenz/vertrag.ts` und `persistenz/zustand.ts` bleiben byte-identisch.

## Datenmodell und Identitätsmatrix

Schema `stripe_ereignis_private`, ohne Recht für `anon`, `authenticated` oder `service_role`:

| Tabelle | Schlüssel | Inhalt |
|---|---|---|
| `kunden` | `kunde_ref`, eindeutig `konto`, eindeutig `(kunde_ref, konto)` | ein bestätigtes Konto je Kunde, ein Kunde je Konto |
| `abos` | `abo_ref`, Fremdschlüssel `(kunde_ref, konto)` auf `kunden` | Abo, Kunde und Konto müssen zusammenpassen |
| `ereignisse` | `ereignis_id` | Ereignisidentität, Fingerabdruck, Typ, verarbeitete Eingaben, Ausgang, optional Abo/Kunde/Konto, Übernahmeergebnis |

Dieselbe bestehende Ereigniszeile trägt die vom Snapshot getrennte kanonische Identität. Keine zweite Tabelle, kein Roh-Payload, keine E-Mail, keine Zahlungsdaten, keine Geheimnisse, keine Signaturköpfe.

Identitätsfelder, jeweils mit Lage `FEHLEND` / `NULL` / `GUELTIG` soweit das Feld fehlen oder JSON-`null` sein kann:

- Formatversion `stripe-ereignis-identitaet-1`
- Ereigniskennung und Typ
- Objektart, Kunde, Abo
- Erstellungszeit
- Rohstatus
- Periodenbeginn und Periodenende
- `cancel_at_period_end`
- `pause_collection` sowie `behavior` und `resumes_at`

Nicht gespeichert: Karten, Geheimnisse, vollständige Payloads, Produktberechtigung.

Die Bindung prüft bei der Anlage den vorhandenen kanonischen Stand in `abo_private.abos`. Gehört das Abo dort einem anderen Konto, wird nichts geschrieben.

| Prüfung | Erstverarbeitung | Wiederholung |
|---|---|---|
| bestätigte Bindung Konto, Kunde, Abo | erforderlich | erforderlich |
| kanonische Kontoinhaberschaft | erforderlich | erforderlich |
| kanonische Ereignisidentität | speichern und Hash serverseitig neu bilden | neu eingegangene Identität gegen gespeicherte Identität |
| Fingerabdruck und tatsächliche Eingaben | erforderlich | nicht Ersatz für die Ereignisidentität |
| fehlende oder widersprüchliche Bindung | fail-closed, keine Teiländerung | fail-closed |
| Checkout-Rückkehr, E-Mail, Browserdaten | keine Zuordnung | keine Zuordnung |
| Übertragung auf ein anderes Konto | abgelehnt | abgelehnt |

Wiederholung braucht keinen neuen Anbieter-Snapshot. Die aktuelle Abo-Gültigkeit stammt aus dem kanonischen gespeicherten Stand.

## Transaktion und Sperren

Eine lokale PostgreSQL-Transaktion umfasst Identität, Ereignisbuch und kanonische Übernahme. Ein Fehler hinterlässt keinen widersprüchlichen Teilzustand.

Sperrreihenfolge für Erstverarbeitung und Wiederholung eines verarbeiteten Ereignisses:

1. Ereigniskennung
2. Kundenkennung
3. Abonnementkennung
4. Kontosperre von `abo_stand_uebernehmen()`

Es gibt keine ausschliesslich prozesslokale Sperre und keine behauptete Atomarität zwischen Stripe und Jetnity.

## Zustandsmatrix

Unverändert aus Slice 1. `trialing` bleibt `unklar`. `abo_gueltig` ist die aktuelle kanonische Abo-Gültigkeit, nie das historische Ereignisergebnis und nie die Produktberechtigung aus `ki_anfrage_beanspruchen()`.

| Ausgang | Ereignisbuch | Abo-Stand | `abo_geaendert` | Abo-Gültigkeit |
|---|---|---|---|---|
| `VERARBEITET` / `UEBERNOMMEN` | neu | übernommen | ja | aktuell |
| `VERARBEITET` / `UNVERAENDERT` | neu | unverändert | nein | aktuell |
| `VERARBEITET` / `VERALTET` | neu | unverändert | nein | aktuell |
| `VERARBEITET` / `WIDERSPRUCH` | neu | auf `unklar` gesetzt | ja | aktuell |
| `WIEDERHOLUNG` | unverändert | unverändert | nein | aktuell |
| `IGNORIERT` | neu, ohne Freigabe | unverändert | nein | nein |
| widersprüchliche Ereignisidentität | unverändert | unverändert | nein | nein |
| unbekannte Evidenz | unverändert | unverändert | nein | nein |

## Installation und Katalog

`install.sql`, `nachpruefung.sql` und `rollback.sql` verwenden denselben Katalogvertrag in `katalog.sql`. Geprüft werden Spalten, Defaults, Constraints samt Validierungszustand, Indexdefinitionen und Gültigkeit, Eigentümer, vollständige Tabellen- und Spalten-ACLs einschliesslich unerwarteter Rechteempfänger, RLS und Policies, unerwartete Trigger, die erwarteten internen Fremdschlüsseltrigger samt Aktivierungszustand und weitere Schemaobjekte sowie die gepinnten Funktionsrümpfe. Ein zweiter Installationslauf ersetzt nichts. Abweichende vorhandene Objekte werden abgelehnt und nicht übernommen. `rollback.sql` bleibt ohne `CASCADE`, prüft zuerst die bestätigte Paketidentität und lässt kanonische Abo-Daten unberührt. `nachpruefung.sql` bleibt byte-identisch.

Die alte öffentliche Signatur `public.stripe_ereignis_verarbeiten(text,text,text,text,text,text,timestamptz,timestamptz,timestamptz)` darf nicht mehr existieren. Es gibt keine neue öffentliche Funktion ausser der ersetzten RPC.

Der Fingerabdruck bleibt die typisierte JSON-Darstellung der Verarbeitungseingaben. Die Ereignisidentität verwendet eine eigene längenpräfixierte Textserialisierung, damit TypeScript und PostgreSQL bytegenau denselben Hash bilden.

## SQLSTATE

Kollisionsprüfung im gesamten Repository vor der Vergabe: keine Treffer für `JT001`, `JT002` oder `JT003`. Bestehende Codes bleiben unverändert, darunter `42501`, `22023`, `XX000` und die Official-Truth-Codes `P79xx` / `P40xx`.

| SQLSTATE | Bedeutung |
|---|---|
| `JT001` | Widersprüchliche Ereignisidentität |
| `JT002` | Fehlende oder fremde Zuordnung |
| `JT003` | Ungültige oder unvollständige Evidenz |

## Hash-Pins der Funktionsrümpfe

| Funktion | alt | neu | Begründung | Auftrag |
|---|---|---|---|---|
| `public.stripe_identitaet_binden(uuid,text,text)` | `bbca8f4ac2c7598a8889dfdf3f1af71ba5cdf7d75d4679439b2396fee46c482e` | `bdec52a1dae5f14e316585aa72437a2c53be1fe3e4537076cd65fe17b12f6189` | Zuordnungsfehler verwenden `JT002` | R2 |
| `public.stripe_ereignis_verarbeiten(...)` alte 9-arg-Signatur | `aefd982043fd52643b9b1af0eac1b77a8c5f9801333c190608847c19a86968a8` | entfernt | A5: alte Signatur vollständig ersetzt | R2 |
| `public.stripe_ereignis_verarbeiten(...)` neue 28-arg-Signatur | — | `180c0f849a31da894b27441d19f6f437f6fbd102d88d3953fd1d42793e90801a` | Identität speichern, prüfen und Wiederholung ohne Snapshot | R2 |
| `stripe_ereignis_private.ereignis_identitaet_bilden(...)` | — | `0e3da17b2d52527660d1e0ed573237a0568968a4c5b35fd4377bd54f8a239fe9` | kanonische Identität, intern | R2 |
| `stripe_ereignis_private.konto_aktiv(uuid)` | `bca7635df270d67c967bbd610b7f8504ee7f68f9470241614ed117b9f5b95262` | unverändert | keine fachliche Änderung | R2 |
| `stripe_ereignis_private.abo_aktuell_gueltig(uuid,text)` | `be9a756e682b294674704e026b56cf4906e3b5b25dfc6799f71171816a3c9338` | unverändert | keine fachliche Änderung | R2 |
| `stripe_ereignis_private.fingerabdruck_bilden(...)` | `81dce27f5975aeaed9edd32e8897e7cdce8d5ceb82f2e3271d2501a8d3ec6a60` | unverändert | Identität und Fingerabdruck bleiben getrennt | R2 |

## Fehler und Wiederaufnahme

- Fehler vor oder nach der Übernahme: Transaktion zurück, kein Teilzustand.
- Fehler im Ereignisbuch: dasselbe.
- Verlorene Commit-Antwort: kein Erfolg. Wiederaufnahme liest den dauerhaften Stand.
- Prozessneustart: derselbe dauerhafte Stand, keine zweite Verarbeitung.
- Keine Hintergrundaufgabe, keine erneute Belastung.

## Sicherheit

- Private Tabellen, RLS ohne Policy, keine Tabellenrechte.
- RPCs nur für `service_role`, `SECURITY DEFINER`, leerer `search_path`.
- Keine öffentliche Ereignisabfrage.
- Keine neue Rolle. Auth, Admin, RLS und `proxy.ts` unverändert.

## Kontolöschung und Aufbewahrung

Die bestehende Kontolöschung und das `ON DELETE CASCADE` von `abo_private.abos` bleiben unverändert. Dieses Paket legt keine produktive Lösch- oder Aufbewahrungsfrist fest. Nach einer Kontolöschung bleibt die Verarbeitung fail-closed. Die Aufbewahrung der neuen Nachweiszeilen ist ein späterer Product-Owner- und Legal-Entscheid.

## PREPARED_DISABLED und UNAPPLIED

- Kein Import aus `app/`, `components/`, `proxy.ts` oder bestehenden Produktpfaden.
- Keine öffentliche Checkout-, Portal- oder Webhook-Route.
- Kein Stripe-SDK, keine neue Dependency, keine ENV-Änderung.
- Keine Installation auf Dev oder Production.

## Prüfung

```bash
node scripts/stripe-vorbereitung-2/pruefen.mjs
```

Evidence: `scripts/stripe-vorbereitung-2/evidence/`. Die Nachweise des geprüften Ausgangsstands bleiben unter `vorher-fce8c1be/`, `vorher-ee8d3afa/`, `vorher-144b65a0b/` und `vorher-64e1de1b4/`.

## Offene Punkte

- Unabhängige R2-Exact-Head-TL-Nachabnahme.
- Produktive Installation nur nach eigenem PO-Go und unabhängigem Readback.
- `trialing` bleibt Produktentscheid.
- Aufbewahrung und Kontolöschung der neuen Nachweiszeilen bleiben offen.

## Nächster Schritt

STOP zur unabhängigen R2-Exact-Head-TL-Nachabnahme durch Jetnity Arbeitsplan Update 14. Kein Ready, kein Merge, kein Deploy, keine Installation, keine Aktivierung.
