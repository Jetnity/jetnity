# Stripe-Vorbereitung, Slice 2: dauerhafter Ereignis- und Zuordnungsvertrag

Stand: 25. Dezember 2026. Auftrag: TL-Entwicklungsauftrag, Update 13. Zustand: **`PREPARED_DISABLED`**. SQL-Paket: **`UNAPPLIED`**. CHF 0.

`DECISIONS.md`, `ROADMAP.md` und `docs/ACTIVE_WORK_STATUS.md` bleiben auf Anweisung unverändert.

## S2-01 – Bestand

| Wahrheit | Ort | Verwendung hier |
|---|---|---|
| Abo-Berechtigung | `lib/abo/abo-stand.ts`, `public.abo_stand_uebernehmen()` aus #1381 | Unverändert. Einzige kanonische Abo-Wahrheit. |
| Stripe Slice 1 | `lib/abo/stripe/`, `docs/STRIPE_VORBEREITUNG_SLICE_1_2026-12-25.md` | Unverändert. Lokale Speicher bleiben isolierte Testmodelle. |
| Zahlungen und Erstattungen | `public.payments`, `public.refunds` | Unverändert. |
| Webhook-Anzeige | `public.stripe_webhooks` | Unverändert. Nur Kennung, Typ, Zeit. |

Keine zweite Abo-Wahrheit. Keine Änderung an #1381 oder Slice 1.

`public.abo_stand_uebernehmen()` reicht für diesen Vertrag: Sie läuft in der Transaktion des Aufrufers, serialisiert je Konto, verwirft verspätete Stände, erkennt Widerspruch und verhindert den Kontowechsel eines Abos. Die neue Verarbeitung ruft sie unverändert auf.

## Architektur

```
verifiziertes Ereignis
  -> dauerhafte Identitätsbindung Konto ↔ Kunde ↔ Abo
  -> public.stripe_ereignis_verarbeiten()
       -> public.abo_stand_uebernehmen()
       -> stripe_ereignis_private.ereignisse
  -> aktuelle kanonische Berechtigung
```

Der Live-Pfad in `lib/abo/stripe/persistenz/` bleibt `PREPARED_DISABLED` und schreibt nichts.

## Datenmodell und Identitätsmatrix

Schema `stripe_ereignis_private`, ohne Recht für `anon`, `authenticated` oder `service_role`:

| Tabelle | Schlüssel | Inhalt |
|---|---|---|
| `kunden` | `kunde_ref` | ein bestätigtes Konto je Kunde, ein Kunde je Konto |
| `abos` | `abo_ref` | Abo, Kunde und Konto |
| `ereignisse` | `ereignis_id` | Fingerabdruck, Typ, Ausgang, optional Abo/Kunde/Konto, Übernahmeergebnis |

Nicht gespeichert: Karten, Geheimnisse, vollständige Payloads, aktuelle Berechtigung.

| Prüfung | Erstverarbeitung | Wiederholung |
|---|---|---|
| bestätigte Bindung Konto, Kunde, Abo | erforderlich | erforderlich |
| kanonische Kontoinhaberschaft | erforderlich | erforderlich |
| fehlende oder widersprüchliche Bindung | fail-closed, keine Teiländerung | fail-closed |
| Checkout-Rückkehr, E-Mail, Browserdaten | keine Zuordnung | keine Zuordnung |
| Übertragung auf ein anderes Konto | abgelehnt | abgelehnt |

## Transaktion und Sperren

Eine lokale PostgreSQL-Transaktion umfasst Ereignisbuch und kanonische Übernahme. Ein Fehler hinterlässt keinen widersprüchlichen Teilzustand.

Sperrreihenfolge:

1. Ereigniskennung
2. Kundenkennung
3. Abonnementkennung
4. Kontosperre von `abo_stand_uebernehmen()`

Es gibt keine ausschliesslich prozesslokale Sperre und keine behauptete Atomarität zwischen Stripe und Jetnity.

## Zustandsmatrix

Unverändert aus Slice 1. `trialing` bleibt `unklar`. `berechtigt` ist immer der aktuelle kanonische Stand, nie das historische Ereignisergebnis.

| Ausgang | Ereignisbuch | Abo | Berechtigung |
|---|---|---|---|
| `VERARBEITET` | neu | über `abo_stand_uebernehmen()` | aktuell |
| `WIEDERHOLUNG` | unverändert | unverändert | aktuell |
| `IGNORIERT` | neu, ohne Freigabe | unverändert | nein |
| widersprüchliche Ereignisidentität | unverändert | unverändert | nein |
| unbekannte Evidenz | unverändert | unverändert | nein |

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

Evidence: `scripts/stripe-vorbereitung-2/evidence/`.

## Offene Punkte

- Unabhängige Exact-Head-TL-Abnahme.
- Produktive Installation nur nach eigenem PO-Go und unabhängigem Readback.
- `trialing` bleibt Produktentscheid.
- Aufbewahrung und Kontolöschung der neuen Nachweiszeilen bleiben offen.

## Nächster Schritt

STOP zur unabhängigen Exact-Head-TL-Abnahme. Kein Ready, kein Merge, kein Deploy, keine Installation, keine Aktivierung.
