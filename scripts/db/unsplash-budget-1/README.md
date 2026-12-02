# Unsplash-Stundenbudget, Option A

Stand: 29. November 2026. PO-Entscheid zu Draft #1326.

Dieses Paket ist **vorbereitet und nicht angewendet**. Es darf auf keiner gehosteten Datenbank laufen, auch nicht auf DEVELOPMENT, bevor der Product Owner das ausdrücklich freigibt. Die CI wendet es nicht an. Es liegt nicht unter `supabase/migrations`.

Optionen B, C, D und E sind abgelehnt.

## Was es anlegt

Nur neue Objekte. Keine bestehende Tabelle, Funktion, Rolle, Policy oder Migration wird geändert.

| Objekt | Zweck |
| --- | --- |
| Schema `unsplash_budget_private` | Der Zähler. Kein Zugriff für `PUBLIC`, `anon`, `authenticated` oder `service_role`. |
| Tabelle `unsplash_budget_private.aufrufe` | Eine Zeile je reserviertem Aufruf: `aufruf_id`, `reserviert_um`. Sonst nichts. |
| Tabelle `unsplash_budget_private.sperre` | Eine Zeile: `id = 1`, `bis`. Eine kürzere Frist ersetzt eine längere nicht. |
| Tabelle `unsplash_budget_private.sendung` | Eine Zeile, solange eine Freigabe offen ist: `id = 1`, `kennung`, `geoeffnet_um`. Sie läuft nicht von selbst ab. |
| `unsplash_budget_private.ist_dienst()` | Prüft den Dienst. Nicht ausführbar für Besucher. |
| `public.unsplash_budget_reservieren()` | Atomare Reservierung, rollendes 60-Minuten-Fenster, höchstens 40. Eine offene Sendung ist ein Nein. |
| `public.unsplash_budget_freigeben()` | Zählt einen Aufruf, vergibt eine Kennung und lässt die Sendung stehen. Weitere Freigaben sind dann ein Nein. |
| `public.unsplash_budget_darf_senden()` | Liest Sendung und Limitsperre. Zählt nicht und öffnet nichts. |
| `public.unsplash_budget_sperren(integer, uuid)` | Gemeinsame Limitsperre, 1 bis 86400 Sekunden. Entfernt nur die Sendung derselben Kennung, in derselben Transaktion. |
| `public.unsplash_budget_sendung_schliessen(uuid)` | Entfernt nur die Sendung dieser Kennung, nachdem ihr Antwortkörper vollständig verarbeitet wurde. |

RLS ist für alle drei Tabellen eingeschaltet und erzwungen. Jede Policy gilt nur für `postgres`, mit `USING (true)` und `WITH CHECK (true)`. `anon` und `authenticated` haben weder Tabellen- noch Ausführungsrechte. `service_role` darf die fünf öffentlichen Funktionen ausführen, nicht die Tabellen, die Sequenz oder `ist_dienst`. `BYPASSRLS` auf `postgres` und `service_role` ändert daran nichts: ohne Tabellenrecht bleibt der Zugriff verweigert. Die Nachprüfung liest den Katalog: Eigentümer aller neuen Objekte, den vollständigen Funktionskörper (`md5` von `prosrc`), Policy-Ausdruck und -Rolle, Constraints, Identität, zusätzliche Trigger, Spaltenrechte, das Tabellenrecht `MAINTAIN` und `BYPASSRLS` der Rollen. Rechte und Rollenattribute stehen in derselben Prüfung.

Der Zähler speichert keinen Schlüssel, kein Foto, keine Reise und keine Person.

## Reihenfolge, wenn der Product Owner die Installation freigibt

1. `vorpruefung.sql` als `postgres` oder `supabase_admin`. Sie ändert nichts und bricht ab, wenn eine Rolle fehlt oder der Zähler schon existiert.
2. `install.sql` in derselben Sitzung. Sie öffnet die Transaktion und schreibt noch nicht fest.
3. `nachpruefung.sql` in derselben Sitzung, bevor irgendetwas anderes festschreibt. Sie bricht ab, wenn Form oder Rechte abweichen. Nur ihr letztes `COMMIT` schreibt die Installation fest. Ein Fehler davor nimmt alles zurück.

Rückbau, nur für diese Objekte und ohne `DROP SCHEMA ... CASCADE`: `rollback.sql`, ebenfalls eine Transaktion. Hängt etwas anderes davon ab, bricht er ab und löscht nichts. Danach muss `vorpruefung.sql` wieder durchlaufen. Vorprüfung, Nachprüfung und Rückbau laufen nur gegen eine isolierte lokale Testdatenbank, nie gegen eine gehostete.

Prüfsummen SHA-256: `checksums.sha256`, zwei Leerzeichen zwischen Hash und Dateiname, in der Reihenfolge `install.sql`, `rollback.sql`, `vorpruefung.sql`, `nachpruefung.sql`.

## Anschluss im Code

`lib/travel-images/budget-datenbank.ts` benutzt den bestehenden Dienst-Schlüssel und die bestehende Projekt-URL. Development schliesst nur bei `VERCEL_ENV=development` an, und nur wenn der vollständige Origin genau das bekannte DEVELOPMENT-Projekt über HTTPS ohne abweichenden Port ist. Production schliesst nur an, wenn `UNSPLASH_PRODUCTION_ENABLED` eindeutig `true` oder `1` ist, `VERCEL_ENV=production` gilt, der Origin genau `qscbgcdmivbbnzrcyegn` ist und der Dienst-Schlüssel ein JWT mit `role=service_role` für dieses Projekt ist (ADR-0263). Der Schalter ist standardmässig aus. Preview, HTTP, ein fremder Host, ein anderer Port und `next dev` ohne die Development-Umgebung schliessen nichts an. Eine schon angeschlossene Datenbankverbindung wird bei einer ungültigen Umgebung getrennt. Einen Zähler im Prozess gibt es nicht. Ohne diese Verbindung, bei Fehler, Zeitüberschreitung oder unlesbarer Antwort bleibt Unsplash aus und die Fläche zeigt das neutrale Jetnity-Motiv. Der BG1-Nachfolger liegt in `scripts/db/unsplash-budget-production-1/` und ist nicht angewendet.

`unsplash_budget_freigeben` lässt vor dem Aufruf eine Sendung mit einer eigenen Kennung stehen. Ein anderer Prozess bekommt keine Freigabe, solange sie steht. Geschlossen wird sie erst, wenn der Antwortkörper vollständig gelesen und verarbeitet ist, und nur mit derselben Kennung. Eine Limitsperre entfernt nur die Sendung derselben Kennung, und nur wenn das Schreiben gelingt. Eine verspätete Abschlussmeldung einer früheren Kennung lässt eine spätere Sendung stehen. Eine schon abgesendete Anfrage kann nicht zurückgeholt werden. Eine verlorene oder unvollständige Antwort öffnet das Budget nicht wieder.

Der native Nachweis `native.test.ts` verlangt PostgreSQL 17, liegt in der verpflichtenden CI-Auswahl (`hosted-pg17-quota`) und wird dort ausgeführt. Ein Lauf auf PostgreSQL 16 gilt nicht. Die Nachprüfung sortiert Katalogvergleiche mit `COLLATE "C"`. B25 wiederholt Installation, Nachprüfung, COMMIT und Rückbau auf Locale C und auf `en_US.UTF-8` mit ICU-Locale `en-US`. Ein fehlendes, zusätzliches oder verändertes Objekt bricht ab und schreibt nicht fest. B24 startet zwei getrennte Node-Prozesse. Beide laden den echten Adapter `unsplashOrtsfoto`. Der erste bekommt einen abgebrochenen Antwortkörper. Der zweite darf danach keinen API-Aufruf auslösen, weil die offene Sendung in PostgreSQL stehen bleibt. Der Port des Kindprozesses ruft dieselben drei Funktionen auf, die der Datenbankadapter aufruft. PostgREST wird dafür nicht gestartet.

Solange dieses Paket nicht installiert ist, schlägt der Funktionsaufruf fehl. Das ist das gewollte Verhalten: kein Aufruf von `api.unsplash.com` über einen ungesicherten Zähler.
