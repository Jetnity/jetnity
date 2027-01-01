# RP-06 · Tagesreihenfolge im Reiseplan · 30.12.2026

**LOCAL_ONLY · PREPARED_DISABLED** auf `1404f0c381a3f4ad652887239c41f225f6a78eb7`. Der Stand von #1438 bleibt separat. Keine Auslieferung und kein neuer Schalter. Release #1435 hat Vorrang.

## Bedienung

`TripWorkspacePlan` reicht einen optionalen Verbraucher in den vorhandenen Zusatzbereich der Tagesansicht. Nur der lokale Einstieg `scripts/workspace-rp06-reihenfolge-integration-1/PlanMitReihenfolge.tsx` setzt ihn. Im regulären Arbeitsbereich fehlen Knopf, Dialog und Kontoaktion. Es gibt keinen URL-, Speicher- oder Umgebungsparameter zur Aktivierung. Bei fehlender Quelle oder Bestätigung, im Editor, in der Detailansicht, bei Schnellwahl oder laufender Löschung bleibt der Einstieg aus. Ein offener Dialog meldet sich beim bestehenden Editorstatus an.

Ziehen, Pfeile, Pos1/Ende oder direkt einen Platz wählen. Nur freie Plätze mit gleicher Startzeit oder ohne Startzeit lassen sich innerhalb eines Tages neu belegen. Zeitachse und Positionslücken bleiben erhalten. Fest bleiben insbesondere Buchungen, Flüge, Preise und abweichende Zeit-, Zeitzonen- oder Etappenbindungen. Escape verwirft zuerst die Auswahl oder Vorschau. Nach dem Schliessen kehrt der Fokus zurück. Erst «Übernehmen» schreibt. Die bestätigte Inverse gilt für die vorhandene Rücknahmefrist und nur auf dem zugehörigen Reisestand. Beim Verlassen oder Neuladen geht die flüchtige Rücknahmemöglichkeit verloren.

## Schreibgrenzen

- Das Modell und der Auftrag aus dem Vorbereitungspaket liegen gemeinsam unter `lib/trips/rp06-reihenfolge-integration-1`. Die Oberfläche und die Adapter nutzen denselben Vertrag. Eingabe sind Kennungen, Revision, Mutationsgrundlage und Prüfsummen. Der Auftrag rekonstruiert die zulässige Permutation aus dem aktuellen Eigentümerstand. Gleichzeitige Klicks teilen ein Ergebnis. Nur unabhängiges Nachlesen mit passender Revision, Mutation und Bedeutung bestätigt einen Erfolg. Nach ungewissem Ausgang liest «Stand prüfen» ausschliesslich. Eine abweichende Fassung erfordert erneutes Laden.
- Gast nutzt `gastreiseAendern` und `gastreiseSpeichern`. Der manuelle Nachgang akzeptiert die Reihenfolge nur mit internem Symbol, erneuter Rekonstruktion und identischem Ausgangs- und Zielstand. Keine Kombination mit Modelloperationen, Orten oder Währung. Alle Bestandsschutzprüfungen laufen weiter. Einzige Ablage bleibt die aktive Gastreise `jetnity:reise:v3`. Die Revisionsprüfung erfasst veraltete Tabs. Web Storage bietet keine atomare Transaktion über getrennte Tabs.
- Das Konto verwendet `konto()`, den kanonischen RLS-Graphen, `aenderungAlsNutzlast` und `public.reise_aendern` unter der angemeldeten Sitzung. Es gibt keine neue RPC und keine privilegierte Verbindung. Der Server erhält bei der Sortierung Etappenzuordnungen und sekundengenaue Zeiten aus der Rohlesung. Die bestehende RPC aktualisiert technische Zeilenzeitstempel sowie Revision und Mutationskennung. Prüffälle vergleichen die fachlichen Rohdaten separat. Bei unvollständigen Daten, möglicher Kürzung ab 1000 Punkten, mehrdeutigen Positionen oder einer drohenden Normalisierung von Bestandswerten verweigert der Adapter den Auftrag.

## BLOCKED für Kontoreisen mit Flugrouten

Die RPC `20260820130000_reise_aendern_places.sql` setzt `kind` in allen Einträgen. Das aktiviert `trip_items_route_itinerary_schuetzen` aus `20260822150000` auch bei unverändertem Wert. `flug_route_itinerary_metadata` aus `20260824140000` kann die Route neu bestimmen oder eine historische Hülle entfernen. Auch die Sortierung eines anderen Tages wäre betroffen.

Die lokale Negativkontrolle ruft die Originalfunktion innerhalb einer zurückgerollten Transaktion mit identischem Graphen auf. Die synthetische Hülle `{"routeItinerary":{"v":0}}` verschwindet. Nach dem Rollback ist die Zeile wieder identisch. Der Adapter verweigert die gesamte Kontoreise vor dem RPC, sobald bei einem Flug der rohe Schlüssel vorhanden oder die Metadatenprüfung unmöglich ist. Das gilt vorsorglich auch für gültige Routen. Der Plan zeigt für erkennbare Routen den Grund. Der Server erfasst auch von der Anzeige verworfene Hüllen. Gebuchte Flüge ohne diesen Schlüssel blieben im Positivtest einschliesslich Zeiten, Buchungsstatus und Preis erhalten.

Für die gesperrte Teilmenge wäre ein separat autorisierter, revisions- und mutationsgebundener Schreibweg erforderlich, der ausschliesslich `position` der validierten freien Einträge aktualisiert. Eigentümerprüfung, feste Plätze, Rücknahme und Nachlesung müssen erhalten bleiben. Keine Änderung an SQL, Triggern, Rechten oder Datenbankkonfiguration in diesem Paket.

## Lokale Nachweise

- `node --import ./scripts/server-only-test-register.mjs --import tsx --test --test-concurrency=1 lib/trips/rp06-reihenfolge-{prep,integration}-1/*.test.ts` in Bash. Die Browserfälle verwenden den gemeinsamen Chromium-Start, echte Komponenten und synthetisch abgelehnte optionale Zwecke. Es gibt keinen Anbieteraufruf.
- `konto-lokal.mjs` ist ausschliesslich für den flüchtigen, netzlosen Prüfcluster aus dem Evidence-Paket vorgesehen. Dort laufen die Originalmigrationen der geprüften Pfade, RLS, echte SQL-Transaktionen und die Rolle `authenticated`. Eine Testbrücke ersetzt Next-Transport, Identitätsquelle und PostgREST. Reisende und Vorbereitungseinträge sind leere Testrelationen. Es werden weder eine gehostete Sitzung noch ein vollständiges Produktionsschema nachgewiesen.
- Die erste Tastaturprobe deckte den fehlenden Fokus am Griff auf. Der erste Paralleltest zeigte unterschiedliche Rückgaben beim Doppelklick. Beide Fehler sind im Kandidaten korrigiert und durch Assertions abgedeckt. Die Gastprobe prüft die Ablehnung einer unzulässigen Preisneuanlage vor der Prüfung historischer Werte.
- Chromium mit Touch-Emulation deckt die mobilen Breiten ab. WebKit, natives Safari, Android und TalkBack bleiben NOT_RUN. Die SHA-gebundenen Logs, Bilder, Deltas und die Prüfumgebung liegen im gemeinsamen Evidence-Paket.
