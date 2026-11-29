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
| Tabelle `unsplash_budget_private.sendung` | Eine Zeile, solange eine Freigabe offen ist. Sie läuft nicht von selbst ab. |
| `unsplash_budget_private.ist_dienst()` | Prüft den Dienst. Nicht ausführbar für Besucher. |
| `public.unsplash_budget_reservieren()` | Atomare Reservierung, rollendes 60-Minuten-Fenster, höchstens 40. Eine offene Sendung ist ein Nein. |
| `public.unsplash_budget_freigeben()` | Zählt einen Aufruf und lässt die Sendung stehen. Weitere Freigaben sind dann ein Nein. |
| `public.unsplash_budget_darf_senden()` | Liest Sendung und Limitsperre. Zählt nicht und öffnet nichts. |
| `public.unsplash_budget_sperren(integer)` | Gemeinsame Limitsperre, 1 bis 86400 Sekunden. Entfernt die Sendung in derselben Transaktion. |
| `public.unsplash_budget_sendung_schliessen()` | Entfernt die Sendung nach einer verarbeiteten Antwort ohne Limit. |

RLS ist für alle drei Tabellen eingeschaltet und erzwungen. Jede Policy gilt nur für `postgres`, mit `USING (true)` und `WITH CHECK (true)`. `anon` und `authenticated` haben weder Tabellen- noch Ausführungsrechte. `service_role` darf die fünf öffentlichen Funktionen ausführen, nicht die Tabellen, die Sequenz oder `ist_dienst`. `BYPASSRLS` auf `postgres` und `service_role` ändert daran nichts: ohne Tabellenrecht bleibt der Zugriff verweigert. Die Nachprüfung liest den Katalog: Eigentümer aller neuen Objekte, den vollständigen Funktionskörper (`md5` von `prosrc`), Policy-Ausdruck und -Rolle, und die effektiven Rechte.

Der Zähler speichert keinen Schlüssel, kein Foto, keine Reise und keine Person.

## Reihenfolge, wenn der Product Owner die Installation freigibt

1. `vorpruefung.sql` als `postgres` oder `supabase_admin`. Sie ändert nichts und bricht ab, wenn eine Rolle fehlt oder der Zähler schon existiert.
2. `install.sql` in derselben Sitzung. Die Datei ist eine Transaktion: ein Fehler nimmt alles zurück.
3. `nachpruefung.sql`. Sie ändert nichts und bricht ab, wenn Form oder Rechte abweichen.

Rückbau, nur für diese Objekte und ohne `DROP SCHEMA ... CASCADE`: `rollback.sql`, ebenfalls eine Transaktion. Hängt etwas anderes davon ab, bricht er ab und löscht nichts. Danach muss `vorpruefung.sql` wieder durchlaufen. Vorprüfung, Nachprüfung und Rückbau laufen nur gegen eine isolierte lokale Testdatenbank, nie gegen eine gehostete.

Prüfsummen SHA-256: `checksums.sha256`, zwei Leerzeichen zwischen Hash und Dateiname, in der Reihenfolge `install.sql`, `rollback.sql`, `vorpruefung.sql`, `nachpruefung.sql`.

## Anschluss im Code

`lib/travel-images/budget-datenbank.ts` benutzt den bestehenden Dienst-Schlüssel und die bestehende Projekt-URL. Es gibt keine neue Umgebungsvariable. Angeschlossen wird nur bei `VERCEL_ENV=development` und nur, wenn die URL genau das bekannte DEVELOPMENT-Projekt über HTTPS ist. Production, Preview, `next dev` ohne diese Umgebung und jede andere URL schliessen nichts an. Einen Zähler im Prozess gibt es nicht. Ohne diese Verbindung, bei Fehler, Zeitüberschreitung oder unlesbarer Antwort bleibt Unsplash aus und die Fläche zeigt das neutrale Jetnity-Motiv. Production bleibt im Code hart aus.

`unsplash_budget_freigeben` lässt vor dem Aufruf eine Sendung stehen. Ein anderer Prozess bekommt keine Freigabe, solange sie steht. Eine Limitsperre entfernt sie nur, wenn das Schreiben gelingt. Sonst bleibt sie stehen, auch wenn der Prozess, der das Limit gesehen hat, beendet wird. Eine schon abgesendete Anfrage kann nicht zurückgeholt werden. Eine verlorene Antwort öffnet das Budget nicht wieder.

Der native Nachweis `native.test.ts` verlangt PostgreSQL 17, liegt in der verpflichtenden CI-Auswahl (`hosted-pg17-quota`) und wird dort ausgeführt. Ein Lauf auf PostgreSQL 16 gilt nicht.

Solange dieses Paket nicht installiert ist, schlägt der Funktionsaufruf fehl. Das ist das gewollte Verhalten: kein Aufruf von `api.unsplash.com` über einen ungesicherten Zähler.
