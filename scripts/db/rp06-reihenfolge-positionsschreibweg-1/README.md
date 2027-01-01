# RP-06 · Positionsschreibweg 1

**LOCAL_ONLY · PREPARED_DISABLED · HOSTED UNAPPLIED**
Ausgangspunkt ist der lokale Integrationsstand `9c16dd86e4198da35d6658b9b78b454d522725c1`. Dieses Verzeichnis liegt ausserhalb der automatischen Migrationen. Die Dateien enthalten keine Zugangsdaten. Eine spätere Datenbankinstallation braucht eine eigene Freigabe. Die Installation allein schaltet die Oberfläche nicht frei.

## Vertrag und Grenzen

Die isolierte Tagesansicht führt die zugelassenen Platzwechsel im kanonischen Reisegraphen aus. Die Kontofunktion prüft die Sitzung über `konto()`, liest die Reise unter RLS neu und berechnet die Permutation aus den gewünschten Kennungen. Das Auftragsmodul prüft Revision, Ausgangsstand, Bedeutung beider Fassungen und gegebenenfalls die letzte bestätigte Mutation samt Rücknahmefrist. Dem Kontoschreiber wird nur das Positionspaket übergeben. Die vorhandene Gastablage und ihr Mutationsformat bleiben erhalten.

`public.reise_tagespositionen_v1(_auftrag jsonb)` akzeptiert exakt diese Schlüssel.

| Schlüssel | Bedeutung |
|---|---|
| `trip_id`, `day_id` | Kanonische UUIDs derselben eigenen Reise |
| `revision`, `seed`, `undo` | Ausgangsrevision, UUID des Auftrags und Richtung |
| `before_hash`, `after_hash` | SHA-256 über die kanonische fachliche Bedeutung im Auftragsmodul |
| `changes` | Nur tatsächlich bewegte Einträge, nach UUID sortiert, jeweils `id`, `von`, `nach` |
| `mutation_id` | Bindet Version, IDs, Basisrevision, Seed, Richtung, beide Hashes und jeden einzelnen Platzwechsel |

Die Funktion läuft als `SECURITY INVOKER` unter `authenticated` mit aktiver RLS und eingeschränktem Suchpfad. Sie vergleicht die Mutationskennung erneut. Die fachlichen Hashes stammen vom Server. Die Datenbank prüft die Berechtigung, Revision und Zulässigkeit jedes Platzwechsels selbst an ihren gesperrten Zeilen. Die Hashes erteilen keine Rechte.

Die Reisesperre serialisiert konkurrierende Aufträge. Der Tag und dessen Einträge werden in fester Reihenfolge mit `NOWAIT` gesperrt. Ein Konflikt bricht die Transaktion ab. Freie Plätze müssen eindeutig sein und innerhalb desselben Tages und derselben Startzeit eine Permutation bilden. Die Datenbank prüft die Startzeit in ihrer vollen Genauigkeit. Mehrdeutige Positionsnummern, unterschiedliche Sekunden trotz gleicher Minutenanzeige, geschützte Plätze, fremde Etappen, Zeiten über Tagesgrenzen, Zeitzonen und Preisbindungen führen zur Ablehnung. Unvollständige Graphen und potenziell gekürzte Lesungen ab 1000 Punkten bleiben wie bisher im Kontoadapter gesperrt.

Ein einziges `UPDATE` ändert nur `trip_items.position` der betroffenen Zeilen. Der bestehende Statement-Trigger muss die Revision genau einmal erhöhen. Die Funktion schreibt daraufhin die Mutationskennung. Bestehende Änderungszeitstempel laufen mit. Eine abweichende Zeilenzahl oder Revision führt zum Rollback. Die Flugrouten- und Handelsfeldtrigger erhalten keinen Schreibanlass. Die frühere Sperre für gesamte Kontoreisen mit Flugrouten entfällt ausschliesslich an diesem Einstieg. Ein fehlender RPC führt zur Ablehnung. Es gibt keinen Ersatzschreiber.

Eine Wiederholung derselben Mutation wird nur bei unmittelbar folgender Revision und bereits passenden Zielpositionen lesend bestätigt. Eine Inverse muss die vorherige Mutation spiegeln und innerhalb von 120 Sekunden erfolgen. Die Bestätigung im Plan benötigt eine unabhängige Neulesung mit passender Revision, Kennung und fachlicher Bedeutung. Bei ungewisser Antwort liest «Stand prüfen» ausschliesslich.

## Spätere Installation nach separater Freigabe

1. Freigegebenen Commit, Zielprojekt, Datenbankidentität und Prüfsummen abgleichen. Den regulären Produktverbraucher deaktiviert lassen. Die beiden SQL-Dateien weder in `supabase/migrations` übernehmen noch über einen allgemeinen Schema-Push anwenden.
2. Mit der autorisierten Datenbankverwaltung PostgreSQL 17, `auth.uid()`, die Rollen und bestehende RLS sowie die Spalten von `trips`, `trip_days` und `trip_items` prüfen. Insbesondere müssen die Revisions- und Zeitstempeltrigger dem geprüften Stand entsprechen. Bei Abweichungen oder bereits vorhandenem Funktionsnamen abbrechen. Keine Rechte oder Trigger zum Zweck der Installation ändern.
3. Nur die geprüfte Installationsdatei als eine Transaktion ausführen. Beispiel im Paketverzeichnis mit bereits sicher ausgewählter und unabhängig bestätigter Verbindung.

   `psql -X -v ON_ERROR_STOP=1 -f install-candidate.sql`
4. Die unten stehende Kontrolle wiederholen, die Definition mit dem Kandidaten vergleichen und das Ergebnis für den Rückbau sichern. Nur die vorgesehene Signatur darf existieren. `prosecdef` muss falsch und `row_security=on` gesetzt sein. Die App-Rolle `authenticated` darf die Funktion ausführen. `PUBLIC`, `anon` und `service_role` erhalten keine Ausführungsrechte. Keine Tabellen-, Policy- oder Triggeränderungen. Die PostgREST-Sichtbarkeit im separaten Auftrag prüfen. Bei Abweichung bleibt die Funktion ungenutzt.
5. Vor fachlicher Freigabe die tatsächlichen Rollen-, Sitzungs-, Konflikt- und Bestandsschutzprüfungen im dafür genehmigten Testkontext wiederholen.

```sql
select current_database(), current_user, current_setting('server_version');
select p.oid::regprocedure, p.prosecdef, p.proconfig, p.proacl, pg_get_functiondef(p.oid)
from pg_proc p
where p.pronamespace = 'public'::regnamespace and p.proname = 'reise_tagespositionen_v1';
select c.relname, c.relrowsecurity, t.tgname, t.tgenabled, pg_get_triggerdef(t.oid)
from pg_class c join pg_trigger t on t.tgrelid = c.oid
where c.relnamespace = 'public'::regnamespace and not t.tgisinternal
  and c.relname in ('trips', 'trip_days', 'trip_items');
```

## Separat freizugebender Rückbau

Aufrufer stoppen, laufende Schreibvorgänge abschliessen lassen, Ziel und installierte Definition erneut abgleichen. Bei unbekanntem Stand abbrechen. `psql -X -v ON_ERROR_STOP=1 -f rollback-candidate.sql` entfernt ausschliesslich diese Signatur mit `RESTRICT`. Bei Abhängigkeiten bleibt die Transaktion ohne Wirkung. Anschliessend muss die Funktionsabfrage leer sein. Der Rückbau ändert keine gespeicherten Positionen. Die frühere Ganzgraph-RPC bleibt für die Tagesreihenfolge ausgeschlossen.

## Prüfstand

Die isolierte Werkbank verwendet zwei synthetische Eigentümer, PostgreSQL 17 über Unix-Socket, bestehende Migrationsdateien und Chromium. Identitätsquelle, Flughafentabelle, PostgREST und Next-Transport sind lokale Testgrenzen. Es gibt keinen Nachweis einer gehosteten Sitzung oder des vollständigen Zielschemas. Das Evidence-Paket enthält den Netzabschluss, den Aufbau des Testclusters, die Testbefehle, die Rohvergleiche und den Rückbaunachweis.
