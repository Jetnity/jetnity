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
| `unsplash_budget_private.ist_dienst()` | Prüft den Dienst. Nicht ausführbar für Besucher. |
| `public.unsplash_budget_reservieren()` | Atomare Reservierung, rollendes 60-Minuten-Fenster, höchstens 40. |
| `public.unsplash_budget_darf_senden()` | Letzte Prüfung vor dem Absenden. Dieselbe Beratungssperre, kein zusätzlicher Zählschritt, keine Rückerstattung. |
| `public.unsplash_budget_sperren(integer)` | Gemeinsame Limitsperre, 1 bis 86400 Sekunden. |

RLS ist für beide Tabellen eingeschaltet und erzwungen. Die einzige Policy gilt für `postgres`. `anon` und `authenticated` haben weder Tabellen- noch Ausführungsrechte. `service_role` darf nur die drei öffentlichen Funktionen ausführen, nicht die Tabellen lesen. `BYPASSRLS` auf `postgres` und `service_role` ändert daran nichts: ohne Tabellenrecht bleibt der Zugriff verweigert. Die Nachprüfung sichert Eigentümer, Funktionskörper, Policies und diese Rechte.

Der Zähler speichert keinen Schlüssel, kein Foto, keine Reise und keine Person.

## Reihenfolge, wenn der Product Owner die Installation freigibt

1. `vorpruefung.sql` als `postgres` oder `supabase_admin`. Sie ändert nichts und bricht ab, wenn eine Rolle fehlt oder der Zähler schon existiert.
2. `install.sql` in derselben Sitzung.
3. `nachpruefung.sql`. Sie ändert nichts und bricht ab, wenn Form oder Rechte abweichen.

Rückbau, nur für diese Objekte und ohne `DROP SCHEMA ... CASCADE`: `rollback.sql`. Hängt etwas anderes davon ab, bricht er ab und löscht nichts. Danach muss `vorpruefung.sql` wieder durchlaufen. Vorprüfung, Nachprüfung und Rückbau laufen nur gegen eine isolierte lokale Testdatenbank, nie gegen eine gehostete.

Prüfsummen SHA-256: `checksums.sha256`, zwei Leerzeichen zwischen Hash und Dateiname, in der Reihenfolge `install.sql`, `rollback.sql`, `vorpruefung.sql`, `nachpruefung.sql`.

## Anschluss im Code

`lib/travel-images/budget-datenbank.ts` benutzt den bestehenden Dienst-Schlüssel und die bestehende Projekt-URL. Es gibt keine neue Umgebungsvariable. Angeschlossen wird nur bei `VERCEL_ENV=development`. Production, Preview und `next dev` ohne diese Umgebung schliessen nichts an. Einen Zähler im Prozess gibt es nicht. Ohne diese Verbindung, bei Fehler, Zeitüberschreitung oder unlesbarer Antwort bleibt Unsplash aus und die Fläche zeigt das neutrale Jetnity-Motiv. Production bleibt im Code hart aus.

Kommt eine Limitsperre nicht im gemeinsamen Speicher an, hält die Prozesskopie jede weitere Anfrage an. Es gibt keinen Ersatz, der Anfragen freigibt. Unmittelbar vor dem Absenden prüft `unsplash_budget_darf_senden` die Sperre erneut. Eine schon abgesendete Anfrage kann nicht zurückgeholt werden.

Der native Nachweis `native.test.ts` verlangt PostgreSQL 17, liegt in der verpflichtenden CI-Auswahl (`hosted-pg17-quota`) und wird dort ausgeführt. Ein Lauf auf PostgreSQL 16 gilt nicht.

Solange dieses Paket nicht installiert ist, schlägt der Funktionsaufruf fehl. Das ist das gewollte Verhalten: kein Aufruf von `api.unsplash.com` über einen ungesicherten Zähler.
