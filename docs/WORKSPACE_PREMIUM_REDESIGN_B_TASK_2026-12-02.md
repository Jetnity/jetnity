# Workspace Premium Redesign – PR B

## Auftrag und Ausgang

PO-Go im laufenden Chat am 2. Dezember 2026: Übersicht und Reiseplan gemäss dem freigegebenen Plan umsetzen. Kein Cursor. Keine Kosten, keine Überwachung. Release 2 bleibt HOLD.

Baseline: `0d0bf409f2fa97054ac0d91721f0e9cef144d3f2`. Main und der eigene Push-CI-Lauf [46965257945](https://github.com/Jetnity/jetnity/actions/runs/46965257945) wurden vor dem ersten Branch-Push live geprüft: 12/12 Jobs erfolgreich. Branch `feat/workspace-premium-redesign-b` wurde zunächst ohne Codeänderung auf genau diesem Commit auf GitHub angelegt und zurückgelesen.

## Zuständigkeit und Parallelität

MULTI_AGENT mit genau einem Writer: ChatGPT `/root` implementiert diesen Branch. ChatGPT-Unteragenten dürfen den bestehenden Code, Tests und später den konkreten Diff unabhängig lesen und prüfen. Keine parallelen Quelländerungen. Ihre tatsächlichen Sessions und Befunde werden im Handoff festgehalten. Kein Cursor-Aufruf, keine Guardian-Identität behaupten.

Parallel ist #1332 offen; weder dessen Branch noch seine Dateien werden in diesem Slice geändert. Insbesondere bleiben `components/workspace/workspace-surfaces.css`, `components/workspace/PublicChrome.tsx`, `components/workspace/WorkspaceAccountMenu.tsx`, `DESIGN_SYSTEM.md`, `docs/ACTIVE_WORK_STATUS.md` und seine Tests unangetastet. Neue Gestaltung nutzt vorhandene `--wn-*`-Tokens und eigenes, auf PR B begrenztes CSS.

## Umfang

- Übersicht: klare Priorität für «Als Nächstes», ruhige Kartenhierarchie, Route auf einen Blick, eine kompakte Kostenkarte, gebündelte Leerzustände und weniger wiederholte Erklärung.
- Reiseplan: chronologische Etappen und vorhandene Ortsbilder, gespeicherte Daten und Tageszahlen, verständliche Verbindungen aus vorhandener Evidenz, übersichtliche Tagesauswahl und Tagespunkte, bestehende Kartenintegration.
- Schweizer Datumsdarstellung, Hell/Dunkel, schmale Ansichten, grosse Schrift, Tastatur und sichtbarer Fokus.
- Reisekopf und globale Navigation aus PR A bleiben erhalten.

Erwartete Quellbereiche: `TripWorkspaceUebersicht`, `TripWorkspaceJetztWichtig`, `WorkspaceRouteOverview`, Darstellung der bestehenden Kostenkarte, `TripWorkspacePlan`, `TripWorkspaceRoute`, `TripIntegratedDay`, `reiseplan/Etappenplan` und `reiseplan/etappen.css`. Nur tatsächlich benötigte Dateien ändern.

## Harte Grenzen

Keine Änderung an Preisen, Rundung, Währungen, Buchungsmarkierungen, Speicherung, Trip-/Route-/Traveller-Wahrheit, Official Truth, Login, Auth, Security, Datenbank oder Supabase. Keine Migration, API oder Abhängigkeit. Keine erfundenen Bilder, Transportarten, Dauer, Angebote oder Bestätigungen. Wiederholte Aufenthalte behalten ihre chronologische Identität. Nichtverfügbarkeit bleibt von einem bestätigten Leerstand getrennt.

Organisieren, Vorbereitung und Einreise sowie PR C/D sind ausserhalb dieses Auftrags. Bestehende W2-/W3-Schutztests, Bild-/Provider-Sperren, die globale Kopfzeile und `vercel.json` bleiben erhalten. Kein Provider-Aufruf zur Gestaltung und keine Aktivierung.

## Preview und externe Vorbereitung

Nur die bestehende kostenlose Git-Preview des Projekts `jetnity-app`. Keine Vercel-Mutation durch diesen Writer. Work meldete: Branch fehlte, Dev-Projekt und anon-Rolle bestätigt, keine Variablen gespeichert, Zugangsschutz unverändert, kein Deploy. Der Branch ist jetzt vorhanden. Der PO hat den Folgeauftrag erhalten, ausschliesslich `NEXT_PUBLIC_SUPABASE_URL` und `NEXT_PUBLIC_SUPABASE_ANON_KEY` in Preview nur für diesen Branch zu setzen und ohne Werte zurückzulesen. Bis zum Rückbericht ist die Konfiguration nicht als fertig bestätigt.

## Prüfplan und Abnahme

- Bestehende relevante Workspace-, Routen-, Kosten-, Navigation-, Bilder- und Buchungsschutztests.
- TypeScript, Lint, Hygiene-Checks und Production-Build lokal; vollständige Pflicht-CI auf dem tatsächlichen PR-Head.
- Tatsächliche Browserprüfung in Chromium und WebKit: Hell/Dunkel bei 1280 und 375 px; zusätzlich 320 px und 200 % Schrift. Gast-/Kontoreise, Einzelziel/Rundreise/wiederholte Aufenthalte, leere Zustände, Navigation, Tageswechsel, Speichern/Neuladen und Bild-Fallback soweit im isolierten Test tatsächlich prüfbar.
- Live/Preview-Vergleich: mindestens 16 Bilder aus zwei Ansichten × zwei Breiten × zwei Themes × Live/Preview. Lokale Baseline ist kein Live-Nachweis. Echte Geräte, Safari und angemeldete Kontoreisen bleiben ausdrücklich offen, solange sie nicht tatsächlich geprüft wurden.
- Unabhängiges Review und TL-Verdict auf exaktem Head; Work-PASS auf demselben Head. Ein geänderter Head entwertet alte Gates.

## STOPP und Lieferung

Ein Draft-PR, Korrekturen im selben PR. Kein Ready und kein Merge ohne grüne CI, TL-PASS und Work-PASS. Unteragenten: **do not mark Ready; do not merge; do not start a follow-up slice**. Kein Production-Deploy. Nach einem später zulässigen Merge: PR, tatsächlichen Merge-SHA und Production-Hinweise für Release 2 (HOLD) liefern. Offene oder blockierte Nachweise werden nicht als PASS ausgegeben.
