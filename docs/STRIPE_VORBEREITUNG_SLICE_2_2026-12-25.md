# Stripe-Vorbereitung, Slice 2: dauerhafter Ereignis- und Zuordnungsvertrag

Stand: 25. Dezember 2026. Auftrag: TL-Restauftrag R4 zu PR #1389, Update 13. Zustand: **`PREPARED_DISABLED`**. SQL-Paket: **`UNAPPLIED`**. CHF 0.

`DECISIONS.md`, `ROADMAP.md` und `docs/ACTIVE_WORK_STATUS.md` bleiben auf Anweisung unverändert.

Geprüfter Ausgangsstand der Nacharbeit: Exact-Head `ee8d3afafe42cf731db439fd9d071c58d2e74d00`, Tree `93cb7a506b8212dbbd7072a99c17a44082cb2642`. Die damaligen Nachweise liegen unter `scripts/stripe-vorbereitung-2/evidence/vorher-ee8d3afa/`. Die älteren Stände bleiben unter `vorher-144b65a0b/` und `vorher-64e1de1b4/`.

## S2-01 – Bestand

| Wahrheit | Ort | Verwendung hier |
|---|---|---|
| Abo-Stand | `lib/abo/abo-stand.ts`, `public.abo_stand_uebernehmen()` aus #1381 | Unverändert. Einzige kanonische Abo-Wahrheit. |
| Produktberechtigung | `public.ki_anfrage_beanspruchen()` | Unverändert. Slice 2 ruft sie nicht auf und umgeht sie nicht. |
| Stripe Slice 1 | `lib/abo/stripe/`, `docs/STRIPE_VORBEREITUNG_SLICE_1_2026-12-25.md` | Unverändert. Lokale Speicher bleiben isolierte Testmodelle. |
| Zahlungen und Erstattungen | `public.payments`, `public.refunds` | Unverändert. |
| Webhook-Anzeige | `public.stripe_webhooks` | Unverändert. Nur Kennung, Typ, Zeit. |

Keine zweite Abo-Wahrheit. Keine zweite Berechtigungsautorität. Keine Änderung an #1381 oder Slice 1.

`public.abo_stand_uebernehmen()` reicht für diesen Vertrag: Sie läuft in der Transaktion des Aufrufers, serialisiert je Konto, verwirft verspätete Stände, erkennt Widerspruch und verhindert den Kontowechsel eines Abos. Die neue Verarbeitung ruft sie unverändert auf.

## Architektur

```
bestätigte Identitätsbindung Konto ↔ Kunde ↔ Abo
  -> Abgleich mit vorhandener kanonischer Abo-Eigentümerschaft
verifiziertes Ereignis
  -> Fingerabdruck aus den tatsächlichen Verarbeitungseingaben
  -> public.stripe_ereignis_verarbeiten()
       -> public.abo_stand_uebernehmen()
       -> stripe_ereignis_private.ereignisse
  -> aktuelle Abo-Gültigkeit, keine Produktberechtigung
```

Der Live-Pfad in `lib/abo/stripe/persistenz/` bleibt `PREPARED_DISABLED` und schreibt nichts.

## Datenmodell und Identitätsmatrix

Schema `stripe_ereignis_private`, ohne Recht für `anon`, `authenticated` oder `service_role`:

| Tabelle | Schlüssel | Inhalt |
|---|---|---|
| `kunden` | `kunde_ref`, eindeutig `konto`, eindeutig `(kunde_ref, konto)` | ein bestätigtes Konto je Kunde, ein Kunde je Konto |
| `abos` | `abo_ref`, Fremdschlüssel `(kunde_ref, konto)` auf `kunden` | Abo, Kunde und Konto müssen zusammenpassen |
| `ereignisse` | `ereignis_id` | Fingerabdruck, Typ, verarbeitete Eingaben, Ausgang, optional Abo/Kunde/Konto, Übernahmeergebnis |

Nicht gespeichert: Karten, Geheimnisse, vollständige Payloads, Produktberechtigung.

Die Bindung prüft bei der Anlage den vorhandenen kanonischen Stand in `abo_private.abos`. Gehört das Abo dort einem anderen Konto, wird nichts geschrieben.

| Prüfung | Erstverarbeitung | Wiederholung |
|---|---|---|
| bestätigte Bindung Konto, Kunde, Abo | erforderlich | erforderlich |
| kanonische Kontoinhaberschaft | erforderlich | erforderlich |
| Fingerabdruck und tatsächliche Eingaben | erforderlich | erforderlich |
| fehlende oder widersprüchliche Bindung | fail-closed, keine Teiländerung | fail-closed |
| Checkout-Rückkehr, E-Mail, Browserdaten | keine Zuordnung | keine Zuordnung |
| Übertragung auf ein anderes Konto | abgelehnt | abgelehnt |

## Transaktion und Sperren

Eine lokale PostgreSQL-Transaktion umfasst Ereignisbuch und kanonische Übernahme. Ein Fehler hinterlässt keinen widersprüchlichen Teilzustand.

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
| widersprüchliche Ereignisidentität oder Eingaben | unverändert | unverändert | nein | nein |
| unbekannte Evidenz | unverändert | unverändert | nein | nein |

## Installation und Katalog

`install.sql`, `nachpruefung.sql` und `rollback.sql` verwenden denselben Katalogvertrag in `katalog.sql`. Geprüft werden Spalten, Defaults, Constraints samt Validierungszustand, Indexdefinitionen und Gültigkeit, Eigentümer, vollständige Tabellen- und Spalten-ACLs einschliesslich unerwarteter Rechteempfänger, RLS und Policies, unerwartete Trigger, die erwarteten internen Fremdschlüsseltrigger samt Aktivierungszustand und weitere Schemaobjekte sowie die gepinnten Funktionsrümpfe. Ein zweiter Installationslauf ersetzt nichts. Abweichende vorhandene Objekte werden abgelehnt und nicht übernommen. `rollback.sql` bleibt ohne `CASCADE`, prüft zuerst die bestätigte Paketidentität und lässt kanonische Abo-Daten unberührt.

Der Fingerabdruck ist eine typisierte JSON-Darstellung aller Verarbeitungseingaben. `NULL` und die leere Zeichenkette bleiben unterscheidbar. Zeitwerte werden nach UTC normalisiert. Die Wiederholung vergleicht weiterhin die gespeicherten Eingaben direkt.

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

Evidence: `scripts/stripe-vorbereitung-2/evidence/`. Die Nachweise des geprüften Ausgangsstands bleiben unter `vorher-ee8d3afa/`, `vorher-144b65a0b/` und `vorher-64e1de1b4/`.

## Offene Punkte

- Unabhängige Exact-Head-TL-Nachabnahme.
- Produktive Installation nur nach eigenem PO-Go und unabhängigem Readback.
- `trialing` bleibt Produktentscheid.
- Aufbewahrung und Kontolöschung der neuen Nachweiszeilen bleiben offen.

## Nächster Schritt

STOP zur unabhängigen Exact-Head-TL-Nachabnahme. Kein Ready, kein Merge, kein Deploy, keine Installation, keine Aktivierung.
