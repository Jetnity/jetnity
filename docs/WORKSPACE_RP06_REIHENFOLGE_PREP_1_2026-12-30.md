# RP-06 · Reihenfolge innerhalb eines Reisetags

30. Dezember 2026 · `PREPARED_DISABLED` · `LOCAL_ONLY` · Basis `81f80c9de5efaace17088344490628f30c9067b9`

Die offene Arbeit aus `WORKSPACE_RP_DOC_SYNC_1_2026-12-29.md` ist als isolierter Kandidat vorbereitet. Einziger Verbraucher ist der synthetische Browseraufbau. Es gibt keinen Einstieg in der App. Die Verschiebevorschau zwischen Tagen, RP-03, RP-04 und Release #1435 bleiben getrennt.

## Bedienung

1. In einem Reisetag einen freien Eintrag am Griff ziehen oder mit den Pfeilen bewegen. Ein Druck auf den Griff öffnet die direkte Platzwahl. Bei einer langen Liste scrollt Ziehen am Fensterrand weiter. Ablegen ausserhalb oder auf einem gesperrten Ziel verwirft die Geste.
2. Mit Tab zum Griff gehen. Pfeil auf und ab verschieben einen Schritt, Pos1 und Ende wählen den ersten und letzten zulässigen Platz. Die Pfeilschaltflächen und die native Platzwahl sind auch ohne Ziehen nutzbar. Der Fokus folgt dem Eintrag.
3. Die Liste zeigt die Vorschau mit bisherigen Plätzen. Ein Statusbereich meldet die Bewegung. Escape beendet die laufende Geste oder die Platzwahl und verwirft sonst den Entwurf. «Abbrechen» verwirft alle Änderungen. Erst «Übernehmen» übergibt die Folge. Bei Rückkehr zur ursprünglichen Reihenfolge entfällt der Auftrag.
4. Nach bestätigtem Speichern ist die letzte Änderung innerhalb der bestehenden Zweiminutenfrist rücknehmbar. Bei unbekanntem Ausgang liest «Stand prüfen» nur erneut. Bei einem konkurrierenden Stand muss die Reise aktualisiert werden.

## Was frei geordnet werden kann

`tagesTimelineAbleiten` bestimmt wie im Tagesplan die Reihenfolge nach lokaler Startzeit, dann `position` und ID. Einträge ohne Uhrzeit sind frei untereinander anordenbar, ebenso geeignete Einträge mit gleicher Startzeit. Unterschiedliche Uhrzeiten bleiben chronologisch. Eine andere Zeitfolge würde im bestehenden Tagesplan nach dem Neuladen verschwinden. Es werden keine Ersatzzeiten eingetragen.

Die Auswahl umfasst nur eindeutige Plätze dieses Tages. Einfügen verschiebt die übrigen freien Einträge, überspringt gesperrte Plätze und erhält die vorhandenen Positionsnummern einschliesslich Lücken. Gebuchte Leistungen, Flüge, Anbieter- und Preisangaben, gesperrte Autofahrten, abweichende Daten oder Etappen und Einträge mit Endpunktzeitzonen bleiben fest. Eine ungültige Reise erhält keine Bearbeitung. Zweideutige Plätze innerhalb einer Startzeit bleiben fest. Es gibt keine Änderung an Tagen, Datumswerten, Buchungen oder anderen Leistungsdaten.

## Änderungsvertrag und spätere Einbindung

- `Tagesreihenfolge` erhält den bestehenden `Trip`, eine Tages-ID, einen Lese- und Schreibzugang und `onBestaetigt`. `reihenfolge.css` verwendet die White-Mint-Variablen im Arbeitsbereich. Nur die Vorschau und die letzte bestätigte Inverse leben im Arbeitsspeicher.
- `auftrag.ts` verwendet die Originalfunktionen aus `lib/reiseaenderung/direct/bestaetigung.ts` für kanonischen Stand, Graphbedeutung, Fingerprint, Mutationskennung und unabhängige Bestätigung. `RUECKNAHME_FRIST_MS` stammt aus dem vorhandenen W2-Vertrag. Eine Bestätigung erfordert Reise-ID, Folgerevision, Mutationskennung und vollständige erwartete Graphbedeutung.
- Der Auftrag enthält IDs, Basisrevision, Prüfsummen, Sitzungskennung und Richtung. `positionenSpeichern` akzeptiert ausschliesslich diese Felder. Im Eigentümerkontext liest die Funktion erneut, prüft den exakten Stand und berechnet die Änderung auf dem dortigen Original. Die Rücknahme muss zusätzlich die letzte Mutationskennung in Gegenrichtung reproduzieren. Die Frist wird beim Empfänger erneut geprüft. Weder Hash noch ID ersetzen eine Berechtigungsprüfung.
- `platzierung` in `PlanAenderung` beschreibt den Wechsel des Tages. Die geschlossenen manuellen Modelloperationen haben keinen Befehl für eine Permutation. Es werden keine anderen Änderungen als Sortierbefehl ausgegeben. Die Tests prüfen die echte `aenderungAlsNutzlast` gegen den erwarteten Positionsdiff. Ein Transaktionsnachweis an einer Datenbank steht aus.
- Vor Aktivierung braucht das Konto einen autorisierten Adapter wie bei `manuelleAenderungUebernehmen` mit dem vorhandenen revisionsgebundenen `reise_aendern`. Nur der Eigentümerkontext darf `positionenSpeichern` und den internen Graphschreiber verbinden. Beim Gast muss die Positionsänderung in den vorhandenen, revisionsgeprüften Gastschreibpfad aufgenommen werden. Keine neue Ablage. Beide Adapter brauchen eine separate Freigabe sowie Konflikt-, Wiederlade- und Rücknahmetests. Diese Version hat ausschliesslich einen flüchtigen Testspeicher.

## Lokaler Nachweis

```sh
node --import ./scripts/server-only-test-register.mjs --import tsx --test --test-concurrency=1 lib/trips/rp06-reihenfolge-prep-1/*.test.ts
node --import ./scripts/server-only-test-register.mjs --import tsx --test --test-concurrency=1 lib/trips/trip-timeline-core-1.test.ts lib/trips/reiseplan.test.ts lib/trips/trip-plan-integrated.test.ts lib/reiseaenderung/direct/rueckgaengig.test.ts
```

Chromium startet über `motorStarten('chromium')`. Der Test verwendet das Projekt-CSS, sperrt Fremdabrufe und simuliert die Ablehnung aller optionalen Zwecke. Er prüft Cookies und Web Storage. `RP06_ORDER_EVIDENCE_DIR` ermöglicht lokale Screenshots. Touch ist in Chromium simuliert. WebKit, natives Safari, Android und TalkBack bleiben `NOT_RUN`. Es gibt keine Aussage zu echter CMP-Auslieferung oder Kontospeicherung.

Kein produktiver Import, keine Migration, keine Aktivierung, kein Push und keine Preview für dieses Paket. CHF 0. Nächster Schritt ist die unabhängige TL-Abnahme vor TB02.
