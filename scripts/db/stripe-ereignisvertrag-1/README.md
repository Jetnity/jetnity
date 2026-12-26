# Stripe-Ereignisvertrag 1

Datenbank-Kandidat für die dauerhafte Verarbeitung verifizierter Anbieterereignisse und die bestätigte Identitätsbindung. **Nicht angewendet**, weder auf Development noch auf Production. Kein Workflow und kein Skript führt ihn aus. Er liegt deshalb bewusst nicht in `supabase/migrations/`.

Voraussetzung: das unangewendete Paket `scripts/db/abo-ki-kontingent-1/` mit `public.abo_stand_uebernehmen()` und `public.ki_anfrage_beanspruchen()`.

| Datei | Zweck | Schreibt |
|---|---|---|
| `install.sql` | Schema `stripe_ereignis_private` mit drei Tabellen und zwei RPCs nur für `service_role`. Speichert die kanonische Ereignisidentität auf derselben Ereigniszeile. Idempotent, eine Transaktion. Vorhandene abweichende Objekte werden über `katalog.sql` abgelehnt und nicht übernommen. Gibt nichts frei. | ja |
| `katalog.sql` | Gemeinsamer Katalogvertrag für Installation, Nachprüfung und Rückbau. Prüft vollständige Definitionen, Defaults, Constraints, Indizes, Eigentümer, Tabellen- und Spalten-ACLs, RLS, interne Fremdschlüsseltrigger samt Aktivierungszustand und Funktionsrümpfe. Lehnt die alte öffentliche Schreibsignatur ab. | nein |
| `nachpruefung.sql` | Führt denselben Katalogvertrag wie die Installation aus. | nein |
| `rollback.sql` | Prüft zuerst die bestätigte Paketidentität. Nimmt genau diese Objekte zurück. Kein `CASCADE`. Bricht bei eingetragenen Zeilen, abweichendem Katalog oder unerwarteten Abhängigkeiten ab. Löscht keine kanonischen Abo-Daten. | ja |

Es gibt keine `freigabe.sql` und keine Aktivierungsdatei. Es gibt keine Forward-Migration einer bestehenden Installation.

## Wahrheiten

- `abo_private.abos` bleibt die einzige kanonische Abo-Wahrheit.
- `public.ki_anfrage_beanspruchen()` bleibt die einzige Produktberechtigung. Dieses Paket ruft sie nicht auf.
- `public.payments` und `public.refunds` bleiben die Zahlungswahrheit.
- `public.stripe_webhooks` bleibt die Admin-Lesewahrheit für Kennung, Typ und Zeit.
- Dieses Paket speichert nur Zuordnung, kanonische Ereignisidentität und datensparsame Verarbeitungsnachweise.

## Sperrreihenfolge

1. Ereigniskennung
2. Kundenkennung
3. Abonnementkennung
4. Kontosperre, dieselbe wie `abo_stand_uebernehmen()`

Konfliktverlierer hinterlassen keine Teiländerung, weil Bindung, Identität, Übernahme und Ereignisbuch in einer lokalen PostgreSQL-Transaktion laufen. Es gibt keine behauptete Atomarität zwischen Stripe und Jetnity.

Wiederholung vergleicht die neu eingegangene Ereignisidentität. Der Verarbeitungsfingerabdruck bleibt getrennt. Die aktuelle Abo-Gültigkeit stammt aus dem kanonischen gespeicherten Stand.

## SQLSTATE

- `JT001` widersprüchliche Ereignisidentität
- `JT002` fehlende oder fremde Zuordnung
- `JT003` ungültige oder unvollständige Evidenz

Ignorierte Ereignisse speichern die Erstellungszeit nur in der Identität. Ohne Snapshot-Übernahme bleibt `anbieter_stand` `NULL`. Eine vorgetäuschte Snapshot-Version wird mit `JT003` abgelehnt.

## Kontolöschung und Aufbewahrung

Die kanonische Tabelle `abo_private.abos` bleibt beim bestehenden `ON DELETE CASCADE`. Dieses Paket legt keine produktive Lösch- oder Aufbewahrungsfrist fest und koppelt die neuen Tabellen nicht per Fremdschlüssel an `auth.users`, damit die bestehende Kontolöschung unverändert bleibt. Nach einer Kontolöschung bleibt die Verarbeitung fail-closed. Die spätere Aufbewahrung ist ein eigener Product-Owner- und Legal-Entscheid.

## Lokaler Nachweis

Nur in einem isolierten Wegwerf-Cluster mit synthetischen Konten:

```bash
node --import ./scripts/server-only-test-register.mjs --import tsx \
  --test lib/abo/stripe/persistenz/native.test.ts
```
