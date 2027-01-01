# RP-03-NATIVE-PREP-1 · Wege im Reiseplan

Stand 30. Dezember 2026 · PREPARED_DISABLED · LOCAL_ONLY · CHF 0

Die Basis ist `81f80c9de5efaace17088344490628f30c9067b9` auf dem lokalen Zweig `feat/rp-03-native-prep-1-20261230`. RP-WEG-P2 bleibt HOLD. Es gibt keinen produktiven Einstieg, keine Route, keinen Schalter zur Aktivierung und keine Änderung an bestehenden Komponenten.

## Lesemodell und Darstellung

Die isolierten Quellen liegen unter `scripts/workspace-rp-03-native-prep-1/`. Nur die beiden neuen Tests unter `lib/trips/rp-03-native-prep-1/` verwenden diesen Bereich. Der Browsertest bündelt den Harness im Speicher. Die bestehende Import-Erlaubnisliste und die historischen Prüfungen von RP-WEG-P1 bleiben unverändert.

- `modell.ts` liest die Reise mit `wegKandidatenLesen`. Die Reihenfolge stammt aus der kanonischen Chronologie und der Agenda von P1. `planStrecken` liefert die ursprünglichen Einträge und `streckeVorgabe` den eindeutigen Tagesbezug für Aufenthalte. Es gibt keinen zweiten Reisegraphen.
- Eine Zuordnung gilt nur mit gültiger Referenz, positivem Beleg und eindeutigem Original als eingetragen. Ein passendes Datum oder eine Buchung allein reicht nicht. Ein belegter Eintrag mit ungeklärter Ortsidentität behält seinen Hinweis. Ein über Nacht reichender Eintrag erscheint einmal.
- Zwei aufeinanderfolgende Aktivitäten liefern Kontext, aber keine erfundenen Ortsnamen. Bei zwei Fahrten zählen das Ziel der ersten und der Start der zweiten. Eine vorhandene Fahrt zwischen Aktivitäten erzeugt keine zusätzlichen Vorschläge für vermeintliche Zu- und Abgänge. Notizen sind keine Haltestellen.
- Bei unsicheren Namen bleiben die Ortsfelder leer. Manuelle Eingabe ist an einen eindeutigen Reisetag gebunden. Gleichnamige mehrdeutige Orte, widersprüchliche Referenzen, gleiche Ortsidentitäten, ungültige Chronologie und fehlende Tagesbindung erzeugen keinen neuen Auftrag.
- Bei mehr als drei Tagespunkten liefert P1 keine vollständige Reihenfolge. Die Oberfläche erklärt diese Grenze. Es gibt weder eine Ersatzsortierung noch eine Hochrechnung aus der Vorschau.
- `Verbindungen.tsx` zeigt eingetragene Fahrten, noch offene Wege und Prüffälle. Suche und Filter arbeiten lokal im vorliegenden Plan. Es gibt keine Fahrplanauskunft, Anbieterabfrage oder Buchungsaktion. Strukturierte Flugzeiten stammen aus `routeFactsFuerPunkt`. Ortszeiten begründen keine berechnete Dauer. Beträge verwenden `preisLesen` und `betragLesbar`. Fehlende Preise bleiben offen.

## Manueller Übergabevertrag

1. Erst die bewusste Aktion «Planen» öffnet den unveränderten `PlanpunktEditor` mit einer `EintragVorgabe` vom Typ `transfer`. Der Auftrag bindet Reise-ID, Revision, P1-Abschnitt, Datum und Tag. Die Endpunkte werden nur als editierbare Namensvorschläge übergeben. Die Wahl eines Verkehrsmittels bleibt der Person überlassen.
2. Das bestehende Formular verarbeitet Abfahrt, Ankunft und die eigenen Kosten unter «Weitere Angaben». Der Editor schlägt bei einem neuen Transfer den Reisetag vor. Er berechnet keine Uhrzeiten oder Preise. Der Testverbraucher akzeptiert ausschliesslich manuelle Verbindungen.
3. `uebergabe.ts` prüft bei `onAnlegen` die aktuelle Reise und die eindeutige offene Zuordnung erneut. Der Rückweg verwendet die bestehenden Formular-, Reiseangaben-, Ortsbindungs- und Freigaberegeln. Der bestehende Editor erlaubt die Wahl anderer Eintragsarten. Die isolierte Übergabe lehnt sie ab. Start und Ziel müssen angegeben sein. Keine Übernahme von Anbieter-, Buchungs-, fremden Orts- oder zusätzlichen Freigabefeldern.
4. «Speichern» im Originaleditor legt ausschliesslich eine als Entwurf gekennzeichnete Vorschau im lokalen React-Zustand an. Verwerfen, Neuladen oder ein Wechsel der Reise beziehungsweise Revision entfernt sie. Der Graph bleibt unverändert. Es gibt keine Speicherung in Cookies, Browserablage oder Datenbank.

## Lokaler Nachweis

Die beiden Tests gehören durch `lib/**/*.test.ts` zum bestehenden Testmuster. Mit installierten Abhängigkeiten und lokalem Chromium lassen sie sich in einer netzgesperrten Umgebung einzeln ausführen.

```bash
node --import ./scripts/server-only-test-register.mjs --import tsx --test --test-concurrency=1 lib/trips/rp-03-native-prep-1/*.test.ts
node scripts/workspace-rp-weg-p1/pruefen.mjs
npm run typecheck
npm run lint
```

`RP03_EVIDENCE_DIR` kann für lokale Bildschirmbelege auf ein Verzeichnis ausserhalb des Checkouts zeigen. Die synthetischen Reisen stammen aus P1 und einer lokalen Variante mit zwei Aktivitäten. Chromium prüft 320, 390, 768 und 1280 Pixel, helle und dunkle Ansichten, Tastatur und Fokus, Eingabefehler, eigene Kosten, Nachtfahrt, strukturierte Flugzeiten und die Zuordnung zur richtigen Etappe. Die simulierte Entscheidung lehnt alle optionalen Zwecke ab. Der Test kontrolliert Graph, Cookies, Local Storage, Session Storage, Browserfehler und Fremdabrufe.

Keine echte CMP-Prüfung, keine Anbieter- oder Geräteabnahme. Keine Änderung an DB, Auth, RLS, CMP, Produktfreigaben oder Infrastruktur. Eine produktive Einbindung und das Schreiben in den Reiseplan benötigen einen eigenen Entscheid. Vor TB02 und Push bleibt die unabhängige Exact-Head-Abnahme offen.
