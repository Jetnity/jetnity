# Stripe-Vorbereitung, Slice 3: abgesicherte serverseitige Integration

Stand: 25. Dezember 2026. Auftrag: TL-Auftrag Stripe-Vorbereitung Slice 3, Update 14, Nacharbeit R1. Zustand: **`PREPARED_DISABLED`**. SQL-Paket: **`UNAPPLIED`**. CHF 0.

Ausgangs-Exact-Head der Nacharbeit: `10072a34bdbf7659d18a1ac4edf004d26d3008f9`. Die damaligen Nachweise liegen unter `scripts/stripe-vorbereitung-3/evidence/vorher-10072a34/`.

Basis: `main` `f7a7fdff8898c8856a791647a940e0ff7efb09ab`. PR #1387 bleibt unberührt.

## S3.1 – Bestand und Verbindung

| Wahrheit | Ort | Verwendung hier |
|---|---|---|
| Abo-Stand | `lib/abo/abo-stand.ts`, `public.abo_stand_uebernehmen()` | Unverändert. Einzige kanonische Abo-Wahrheit. |
| Produktberechtigung | `public.ki_anfrage_beanspruchen()` | Unverändert. Dieser Slice ruft sie nicht auf. |
| Stripe Slice 1 | `lib/abo/stripe/`, `docs/STRIPE_VORBEREITUNG_SLICE_1_2026-12-25.md` | Unverändert. Signatur, Übersetzung und Live-Sperre. |
| Stripe Slice 2 | `lib/abo/stripe/persistenz/`, `scripts/db/stripe-ereignisvertrag-1/` | Unverändert. Dauerhafter Ereignis- und Zuordnungsvertrag. |

```
signiertes Rohereignis
  -> Slice-1-Herkunftsprüfung
  -> bestätigte Bindung Konto ↔ Kunde ↔ Abo
  -> gelesener aktueller Anbieterstand mit eigener Snapshot-Version
  -> Slice-1-Übersetzung
  -> dauerhafte Verarbeitung nach Slice-2-Vertrag
  -> aktuelle Abo-Gültigkeit
Produktberechtigung bleibt getrennt und wird hier nicht erteilt.
```

Der Live-Pfad in `lib/abo/stripe/integration/` bleibt `PREPARED_DISABLED`. Die isolierte Verarbeitung schreibt nur in übergebene Ports, nie in eine gehostete Datenbank.

## S3.2 – Vertrauensgrenzen

- HMAC-Prüfung vor jeder vertrauenswürdigen Verarbeitung.
- Der Ereignisinhalt allein begründet keinen Abo-Stand. Massgebend ist der gelesene aktuelle Anbieterstand.
- Konto nur aus bestätigter serverseitiger Bindung. Client-Kontoangaben werden abgelehnt.
- Antworten enthalten keine Geheimnisse, Zahlungsdaten oder Rohereignisse.
- Keine öffentliche Webhook-Route. Kein Import aus `app/`, `components/` oder `proxy.ts`.

## S3.3 – Transaktion

- Identische Wiederholung derselben Ereignisidentität bleibt idempotent und liest die aktuelle Abo-Gültigkeit, auch nach einer späteren Änderung des Anbieterstands.
- Vor jeder Wiederholung wird der neu eingegangene Ereignisinhalt gegen die dauerhaft gespeicherte Identität geprüft. Historische Verarbeitungseingaben ersetzen diesen Inhalt nicht ungeprüft.
- Dieselbe Kennung mit anderem Typ, anderem Kunden, anderem Abo oder anderem ignorierten Inhalt wird abgelehnt.
- Die Erstellungszeit des Ereignisses und die Version des gelesenen Anbieter-Snapshots sind getrennt. Fehlt eine belastbare Snapshot-Version, bleibt die Verarbeitung geschlossen.
- Ein älterer Snapshot-Versionsstand überschreibt keinen neueren.
- Fehler vor dem Schreiben, nach der Abo-Übernahme und im Ereignisbuch hinterlassen keinen Teilzustand.
- Eine verlorene Commit-Antwort gilt nicht als Erfolg und nicht als unveränderter Speicher. Die Wiederaufnahme liest den dauerhaften Stand.
- Ereignisspeicherung, Abo-Stand und Produktberechtigung bleiben getrennt.
- Die deaktivierten Live-Funktionen geben je Aufruf ein eigenes, eingefrorenes Sperrergebnis zurück.

## S3.4 / S3.5 – Deaktivierung und Schutz

- Keine Stripe-Anfrage, keine Zahlung, kein Schlüssel, keine ENV-Aktivierung.
- Keine neue Dependency. `package.json` unverändert.
- Slice 1, Slice 2, Auth, RLS, BG1, Official Truth und Production-Konfiguration unverändert.
- Das SQL-Paket bleibt unangewendet. Der native Nachweis verwendet nur einen lokalen Wegwerf-Cluster.

## Prüfung

```bash
node scripts/stripe-vorbereitung-3/pruefen.mjs
```

Evidence: `scripts/stripe-vorbereitung-3/evidence/`.

## Offene Punkte

- Unabhängige R1-Exact-Head-TL-Nachabnahme.
- Produktive Installation und Aktivierung nur nach eigenem PO-Go.
- `trialing` bleibt Produktentscheid.
- Slice 2 speichert die Erstellungszeit eines verarbeiteten Abonnementereignisses nicht getrennt von der Snapshot-Version. Die Wiederholung prüft deshalb Kennung, Typ, Kunde und Abo aus dem neu eingegangenen Ereignis. Eine eigene Spalte dafür wäre eine Slice-2-Änderung und bleibt ausserhalb dieses Auftrags.

## Nächster Schritt

STOP zur unabhängigen R1-Exact-Head-TL-Nachabnahme durch Jetnity Arbeitsplan Update 14. Kein Ready, kein Merge, kein Deploy, keine Installation, keine Aktivierung.
