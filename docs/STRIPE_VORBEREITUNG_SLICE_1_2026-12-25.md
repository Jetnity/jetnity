# Stripe-Vorbereitung, Slice 1: Jetnity Pro

Stand: 25. Dezember 2026. Auftrag: TL-Entwicklungsauftrag B, Update 13. Zustand: **`PREPARED_DISABLED`**. Keine Stripe-Aktivierung, keine Live-Zahlung, keine Installation, CHF 0.

`DECISIONS.md`, `ROADMAP.md` und `docs/ACTIVE_WORK_STATUS.md` bleiben auf Anweisung unverändert. Die Entscheidungen dieses Slices stehen deshalb hier und müssen nach der Abnahme dort nachgetragen werden.

## B01 – Bestand

| Wahrheit | Ort | Verwendung hier |
|---|---|---|
| Abo-Berechtigung | `lib/abo/abo-stand.ts`, später `public.abo_stand_uebernehmen()` aus `scripts/db/abo-ki-kontingent-1/` | Unverändert. Einzige kanonische Abo-Wahrheit aus #1381. |
| Testkontingent und KI-Entscheid | `lib/abo/ki-anfrage.ts`, `lib/modell/kontingent.ts` | Unverändert. Startkontingent 5, kein Reset, Modellkostenschranke bleibt. |
| Zahlungen und Erstattungen | `public.payments`, `public.refunds`, Admin-Routen unter `app/api/admin/payments/` | Unverändert. Bleiben die Zahlungswahrheit. |
| Webhook-Anzeige | `public.stripe_webhooks`, `GET /api/admin/payments/webhooks` | Unverändert. Nur Kennung, Typ, Zeit. Kein Empfänger. |

Keine parallele Abo-Tabelle. Keine zweite Zahlungswahrheit. Die Admin-Zahlungsfunktionen bleiben, wie sie sind.

## Architektur- und Autoritätsvertrag

```
Browser  --tarif only-->  Checkout-Vertrag  --Konto aus Sitzung-->  (später) Stripe
Stripe   --signiertes Ereignis-->  Herkunftsprüfung  --aktueller Anbieterstand-->  Übersetzung
Übersetzung  -->  kanonischer AboStand  -->  später abo_stand_uebernehmen()
```

Autorität:

- Konto nur aus vertrauenswürdiger serverseitiger Identität.
- Preis, Tarif, Betrag, Währung nur serverseitig. In diesem Slice sind Preis, Intervall, Steuer, Rabatt und Betrag `null`.
- Weiterleitung nur auf `/account` oder `/planen`.
- Checkout-Rückkehr und `checkout.session.completed` begründen keine Berechtigung.
- Unbekannte oder unvollständige Evidenz bleibt fail-closed.
- Der vorbereitete Adapter liest keine ENV und öffnet kein Netz.

Die isolierte Übernahme in `lib/abo/stripe/speicher.ts` bildet nur die Regeln von `abo_stand_uebernehmen()` nach. Sie ist kein zweiter Speicher und schreibt nicht in die Datenbank.

## Anbieter-Zustandsmatrix

| Stripe | Jetnity | Berechtigung im Zeitraum |
|---|---|---|
| `active`, bestätigt, nicht gekündigt | `aktiv` | ja |
| `active` mit `cancel_at_period_end` | `gekuendigt` | ja, bis Periodenende |
| bezahlter Zeitraum abgelaufen | `beendet` | nein |
| `past_due`, `unpaid`, `incomplete` | `zahlung_offen` | nein |
| `canceled`, `incomplete_expired` | `beendet` | nein |
| `paused`, `pause_collection`, `trialing` | `unklar` | nein |
| jeder andere oder fehlende Zustand | `unklar` bzw. kein Stand | nein |

`trialing` bleibt `unklar`, bis ein Produktentscheid vorliegt. Das folgt der vorgesehenen Matrix aus `docs/ABOSYSTEM_SLICE_1_2026-12-24.md`. Vor einer echten Anbindung ist die dann gültige Stripe-Dokumentation erneut zu prüfen.

Kein Stripe-Zustandswechsel verlängert das Abo gratis und setzt kein Testkontingent zurück.

## Checkout und Portal

`lib/abo/stripe/checkout.ts` prüft nur den Vertrag. `stripeCheckoutStarten()` und `stripePortalStarten()` liefern `PREPARED_DISABLED` und `session: null`. Es gibt keine öffentliche Route.

Der Browser darf nur `{ tarif: 'jetnity-pro' }` bzw. `{}` senden. Betrag, Währung, Preiskennung, freie URLs und eine Kontokennung aus dem Browser werden abgelehnt.

## Webhook-Vertrag

Isoliert geprüft, ohne öffentliche Route und ohne registrierten Stripe-Webhook:

1. HMAC-SHA256 über `t.rohkoerper`, zeitkonstante Prüfung, Toleranz fünf Minuten.
2. Ereigniskennung `evt_…` ist die Idempotenzkennung.
3. Dieselbe Kennung erneut: `WIEDERHOLUNG`, kein zweites Schreiben.
4. Älterer `anbieterStand`: `VERALTET`, neuerer bestätigter Stand bleibt.
5. Gleicher Zeitpunkt mit anderem Inhalt: `WIDERSPRUCH`, Status `unklar`.
6. Fehlende Kontozuordnung oder fehlender gelesener Anbieterstand: keine Freigabe, kein Erfolg.
7. Unbekanntes Ereignis: `IGNORIERT`, keine Freigabe.
8. Persistenzfehler: `ok: false`, Ereignis nicht als erledigt gemerkt.

Es gibt keine behauptete systemübergreifende Atomarität. Die spätere Speicherung muss `abo_stand_uebernehmen()` verwenden.

## Späterer Datenbankbedarf

Nicht in diesem Slice angelegt. Vor einer Aktivierung braucht es nach TL-Freigabe ein eigenes SQL-Paket für:

- eine dauerhafte Ereignisidentität mit Verarbeitungsergebnis, über die heutige Tabelle `stripe_webhooks` hinaus;
- die serverseitige Zuordnung Stripe-Kunde / Stripe-Abo → Jetnity-Konto;
- den Aufrufer von `abo_stand_uebernehmen()`.

`stripe_webhooks` bleibt die Admin-Lesewahrheit für Kennung, Typ und Zeit. Zahlungen bleiben in `payments` und `refunds`.

## PREPARED_DISABLED

- Kein Import aus `app/`, `components/`, `proxy.ts` oder `lib/modell/kontingent.ts`.
- Keine neue Dependency, kein Stripe-SDK.
- Vorhandene oder gesetzte Stripe-ENV-Werte schalten nichts ein.
- `.env.example` unverändert. Keine Schlüssel angefordert oder hinterlegt.
- Live-Funktionen fragen keinen Anbieter, erzeugen keine Session und schreiben nichts.

## Produktregel

Kundensichtbar bleibt «Jetnity Pro». Dieser Slice fügt keine Verkaufsseite und keine Preisübersicht hinzu. Manuelles Entdecken, Browsen und Planen bleiben unverändert. Das Startkontingent bleibt 5 und liegt weiter nur in der Datenbank.

## Prüfung

Lokal:

```bash
node scripts/stripe-vorbereitung-1/pruefen.mjs
```

Lokal PASS: 28 neue Stripe-Tests und die 16 bestehenden Abo-Anbindungstests, Typecheck, Lint (0 Fehler), `check:*`, Production-Build, BG1 Offline 7/7. Die nativen Abo-Fälle aus #1381 bleiben unverändert; lokal fehlt PostgreSQL (`local_postgresql_not_available`), massgebend ist die Pflicht-CI.

Gegenproben: ungültige Signatur, Browserpreis, Checkout-Rückkehr, Persistenzfehler, ENV-Werte, Netzwerksperre.

Evidence und SHA-256: `scripts/stripe-vorbereitung-1/evidence/`.

## Aktivierungsplan – nicht ausführen

Jeder Schritt braucht ein eigenes PO-Go. Dieser Slice ist keine Aktivierungsfreigabe.

1. **PO-Preisentscheidungen:** Betrag, Währung, Intervall, Steuer, Rabatt, Testphase, Kulanz bei `zahlung_offen`, Rückerstattung.
2. **Stripe-Konto und Betriebsumgebung:** zuerst Testmodus auf Development, getrennt von Production.
3. **Testmodus-Freigabe:** eigenes TL/PO-Go, eigene ENV, nicht durch vorhandene Werte.
4. **Schlüsselverwaltung:** nur Server, Rotation, keine `NEXT_PUBLIC_`-Geheimnisse, kein Log von Zahlungsdaten.
5. **Checkout- und Webhook-Freigabe:** öffentliche Routen erst nach Review; Signaturgeheimnis; Allowlist der Rückkehrziele.
6. **Datenbank- und Berechtigungsprüfung:** Installation des Abo-Pakets, neues Ereignis-/Zuordnungspaket, `nachpruefung.sql`.
7. **Kündigung und Rückerstattung:** Kundenportal, Periodenende, bestehender Admin-Refund bleibt die lokale Journalwahrheit, bis ein PO-Prozess Stripe-Refunds festlegt.
8. **Steuer und Rechnung:** PO/Legal, nicht dieser Slice.
9. **Datenschutz und Kontolöschung:** vor Löschung Abo beim Anbieter kündigen; Ereignisdaten minimieren.
10. **Reconciliation:** abweichende Zustände durch erneutes Lesen beim Anbieter, nie durch Checkout-Rückkehr.
11. **Kontrollierter Rückweg:** Adapter wieder `PREPARED_DISABLED`, Webhook abschalten, Abo-Widerruf laut bestehendem Paket.
12. **Kosten- und Sicherheitsgrenzen:** CHF 0 bis zur Freigabe; Modellkostenschranke und Startkontingent bleiben eigene Entscheide.

## Offene Punkte

- Unabhängige Exact-Head-TL-Abnahme.
- Native Abo-Tests lokal ohne PostgreSQL: NOT_RUN.
- Pflicht-CI 12/12, Vercel, BG1: nach dem Push am Exact-Head.
- `trialing` bleibt Produktentscheid.
- SDK nur nach eigener TL-Begründung, in diesem Slice nicht eingeführt.

## Nächster Schritt

STOP zur unabhängigen Exact-Head-TL-Abnahme. Kein Ready, kein Merge, kein Deploy, keine Stripe-Aktivierung.
