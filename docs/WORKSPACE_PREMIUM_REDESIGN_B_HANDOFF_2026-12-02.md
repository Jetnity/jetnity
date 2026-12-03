# Workspace Premium Redesign B – Umsetzung und Abnahme

## Stand vor Veröffentlichung

Auftrag: [PR B](WORKSPACE_PREMIUM_REDESIGN_B_TASK_2026-12-02.md). Baseline `0d0bf409f2fa97054ac0d91721f0e9cef144d3f2`; Branch `feat/workspace-premium-redesign-b`. Vor dem ersten Branch-Push wurde der Main-Push-Lauf [46965257945](https://github.com/Jetnity/jetnity/actions/runs/46965257945) live mit 12/12 erfolgreichen Jobs bestätigt. Der Branch wurde zuerst ohne Code auf exakt dieser Basis angelegt und zurückgelesen.

Dieser Stand bereitet einen einzelnen Draft-PR vor. Die späteren CI-, TL- und Work-Ergebnisse müssen am tatsächlichen PR-Head auf GitHub nachgelesen werden. Lokale Prüfungen ersetzen keine dieser Freigaben. **Release 2 bleibt HOLD; kein Merge und kein Production-Deploy.**

## Was sich für Reisende ändert

Die Übersicht gliedert «Als Nächstes», Route, Kosten und den Planungsstand in ruhigere Karten. Der erste bereits abgeleitete nächste Schritt erhält eine sichtbare Priorität. Die Route zeigt weiterhin die gespeicherte Tagesfolge; wiederholte Aufenthalte behalten eigene Lauf-Schlüssel und ihre konkreten Tagesziele. Neutrale Ortsmarker vermeiden eine zweite Nummerierung neben den bestehenden Etappenkennungen.

Die Kostenkarte nutzt ihre verfügbare Breite und kürzere Erläuterungen. Beträge, Währungen, Budgetvergleich, Buchungsmarkierungen und Preisstatus kommen unverändert aus den vorhandenen Lesern. Die Hinweise auf unbekannten Preisstand, fehlende Live-Preise und fehlende Anbieterbestätigung bleiben sichtbar. Lange Beträge können auch in den Tagespunkten umbrechen, ohne gekürzt oder umgerechnet zu werden.

Im Reiseplan erhalten die vorhandenen Etappenbilder, gespeicherten Datumsbereiche und tatsächlichen Tages-/Eintragszahlen mehr Raum. Bildausfall nutzt weiterhin das vorhandene neutrale Motiv. Der Bildnachweis bleibt ein separater Knopf neben der Etappe. Die Verkehrsart stammt ausschliesslich aus der bereits eindeutig zugeordneten Mobilitätskante: Bahn, Bus, Fähre oder Transfer. Fehlende, unbekannte oder mehrdeutige Zuordnungen bleiben «Verbindung». Gleichdatige Flüge werden weiterhin nicht als Routennachweis ausgegeben.

Plan/Karte wechseln anhand der verfügbaren Containerbreite in rem zur bestehenden umschaltbaren Ansicht. Das berücksichtigt auch grosse Schrift auf einem Desktop-Viewport. Tagesauswahl, Notizen, vorhandene Karte, Navigations- und Speicheraktionen bleiben bestehen.

## Technische Begrenzung

Das neue Stylesheet `components/trips/workspace-premium-b.css` wird im vorhandenen Reise-Layout geladen. Seine Regeln sind auf die integrierte Übersicht beziehungsweise den PR-B-Etappenplan begrenzt und verwenden bestehende `--wn-*`-Tokens. Die stärkere Übersicht-Spezifität vermeidet eine Abhängigkeit von der Reihenfolge gegenüber bestehenden Workspace-Regeln.

Keine Änderung an Auth, Login, Datenbank, Migrationen, API-Routen, Preisen, Buchungslogik, Route-/Traveller-/Official-Truth-Daten, Providerkonfiguration oder Abhängigkeiten. Keine neue Bildsuche oder Bildquelle. Kein neuer Hintergrundprozess, keine Überwachung. Für lokale Next-Aufrufe ist Telemetrie ausdrücklich deaktiviert.

#1332 und seine Dateien bleiben unangetastet, insbesondere `PublicChrome.tsx`, `WorkspaceAccountMenu.tsx`, `workspace-surfaces.css`, `DESIGN_SYSTEM.md`, `ACTIVE_WORK_STATUS.md` und die dort bearbeiteten Tests. Reisekopf und globale Navigation aus PR A bleiben erhalten. Organisieren, Vorbereitung, Einreise und PR C/D sind keine Implementierungsaufträge dieses PR.

## Lokale Prüfungen

Alle abschliessenden Befehle laufen unter Node 22.23.5. Die Browser verwenden synthetische Gastreisen; API-Antworten bleiben lokal und alle externen Anfragen sind gesperrt. Eine synthetische Fotoantwort wird lokal abgefangen; kein Unsplash-Aufruf und keine Nutzungsmeldung werden gesendet.

| Prüfung | Tatsächlicher lokaler Stand |
| --- | --- |
| Setup-Prüfung | Erfolgreich über `node --import tsx check-jetnity-setup.ts --ci`; fehlende lokale Umgebungsvariablen als Warnung |
| Next Production-Build | Erfolgreich mit `NEXT_TELEMETRY_DISABLED=1`, Node 22 und 8 GiB Node-Heap |
| TypeScript | Exit 0 unter Node 22.23.5 |
| ESLint | Exit 0; 0 Fehler, 218 bestehende Warnungen; keine Meldung in den geänderten Produktdateien oder im neuen Browsertest |
| W2/W3, Kosten, Buchung, Datum, Timeline, Route | 101/101 Tests bestanden, 0 übersprungen; frisch unter Node 22 |
| u1c Workspace-Browser | 8/8 bestanden nach Verschiebung des CSS-Imports ins Reise-Layout; Navigation/History, Tastatur, Kalender-Escape, Gast-/Konto-Aktionen im isolierten Harness |
| Theme-Platzhalter | Bestehender Browsertest bestanden |
| Neue B-Browsermatrix | 10/10 Testgruppen bestanden, 0 übersprungen, mit tatsächlichem Build-CSS: vollständige Chromium- und WebKit-Matrix plus Funktionsfälle |
| Hygiene | `check:dead`, `check:exports`, `check:deps`, `check:api-schutz`, `check:schema-bezug` jeweils Exit 0 |
| Operating-Mode | Vor Commit nur Basis bestätigt; der tatsächliche neue Head ist nach Commit erneut gegen die Basis zu prüfen |
| Diff | `git diff --check` ohne Befund |

Die neue Browserprüfung liegt in `lib/ui/workspace-premium-b/browser.test.ts`. Standardmässig prüft sie Chromium; `WORKSPACE_PREMIUM_B_WEBKIT=1` ergänzt WebKit. Die Matrix umfasst 320/375/1280 px, Hell/Dunkel und 100/200 % Schrift, die Übersicht mit geschlossener/geöffneter Kostenkarte, Route, Etappendetail und Tagesplan. Dazu kommen wiederholte Etappen-/Ortsnamen, tatsächliche Verkehrsarten, Speichern/erneutes Öffnen und Foto-Fallback/-Nachweis. `WORKSPACE_PREMIUM_B_BUILD_CSS=1` liest nach einem Build die CSS-Dateien in der Reihenfolge des Next-Manifests der Reiseseite. Das bleibt ein lokaler Komponenten-Harness, keine echte Kontositzung und kein Hosted-Nachweis.

```sh
NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS=--max-old-space-size=8192 \
  node --import tsx check-jetnity-setup.ts --ci
NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS=--max-old-space-size=8192 \
  node node_modules/next/dist/bin/next build
NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS=--max-old-space-size=8192 npm run typecheck
WORKSPACE_PREMIUM_B_BUILD_CSS=1 WORKSPACE_PREMIUM_B_WEBKIT=1 \
  node --import ./scripts/server-only-test-register.mjs --import tsx \
  --test --test-concurrency=1 lib/ui/workspace-premium-b/browser.test.ts
```

### Offene Grenzen älterer lokaler Prüfhilfen

Der erste kombinierte Lauf älterer Browserprüfungen war **nicht grün**. Fünf Niveau-Browserfälle scheiterten bereits an ihrer Referenzschrift-Vorbedingung: Die CSS-`data:`-Fontquelle konnte in diesem Runner nicht geladen werden. Es wurde kein PASS für deren Layout-/Kontrastprüfungen behauptet. Der neue B-Test lädt dieselbe lokale Schrift als Buffer, prüft den erfolgreichen Ladevorgang und tatsächlich vorhandene Textrechtecke.

Der ältere n12-Harness bestand 9/10 Tests; 320 px mit 32 px Schrift verletzte seine Overflow-Assertion. Er verwendet nur Globals und nicht den integrierten B-Etappenplan. Ohne bestandene Originalprüfung wird dieser Fall nicht als erledigt ausgegeben. Die vollständige Pflicht-CI auf dem PR-Head bleibt das Gate.

Ein Vorlauf der neuen B-Prüfung erreichte 9/10 Gruppen und meldete in WebKit bei 375 px/200 % ein ResizeObserver-Ereignis. Ein unabhängiger Trace reproduzierte dasselbe einzelne Ereignis in Baseline, Candidate und aktuellem Build beim späten Wechsel auf die Referenzschrift und 200 %. Danach waren Navigation und Geometrie in allen drei Varianten stabil; kein neuer B-Dauerzyklus. Der neue Prüfstand lädt die gewählte Schrift vor React-Mount. Sämtliche Fehler-, Reflow- und Klickassertions bleiben erhalten; der anschliessende vollständige Lauf bestand 10/10 Gruppen. Der ursprüngliche fehlgeschlagene Lauf wird dadurch nicht rückwirkend grün.

Ein neuer direkter CSS-Import in `TripWorkspaceUebersicht` brach zunächst den Node-Import des u1c-Harness. Er wurde ins vorhandene Reise-Layout verschoben. Der anschliessende unveränderte u1c-Browserlauf bestand 8/8 Tests. Es wurden keine Assertions abgeschwächt und keine fehlgeschlagenen Tests übersprungen.

## Unabhängige Reviewarbeit

Writer: ChatGPT `/root`, alleiniger Quellwriter; kein Cursor.

- `/root/pr_b_design_audit`: eigener Diff-/CSS-Review und lokale Foto-Probe. Befunde zum unvollständigen Container-Tabstil und zur Übersicht-Spezifität sind umgesetzt. Die vermutete Foto-Popover-Stacking-Regression wurde durch einen tatsächlichen Hit-Test widerlegt. Kein Work-PASS daraus abgeleitet.
- `/root/pr_b_regression_audit`: eigener Source-/Fixture-Review zu Wahrheit, Wiederholungen, Preisen und Speicherwegen. Die widersprüchliche neue Routennummerierung wurde entfernt. Zusätzlich selbst ausgeführte 101 Node-22-Regressionstests und Hygieneprüfungen.
- `/root/pr_b_browser_runtime`: lokale WebKit-Lauffähigkeit belegt; ältere Browserregressionen mit zusätzlicher Loopback-Sperre ausgeführt und ihre Fehler offen berichtet. Betroffenen u1c-Lauf nach Korrektur erneut mit 8/8 PASS ausgeführt.

Diese Arbeitsstandsreviews sind keine SHA-gebundenen Endfreigaben. Der finale technische Review muss den veröffentlichten Head selbst lesen; jede nachfolgende Änderung entwertet alte Gates.

## Preview, Work und Release 2

Work hatte vor der Branchanlage bestätigt: richtige Dev-Projektzuordnung und anon-Rolle, aber Branch nicht vorhanden; keine Variablen gespeichert, Zugangsschutz unverändert, kein Deploy. Der Branch existiert inzwischen. Für die bereits bestehende kostenlose Vercel-Git-Preview von `jetnity-app` fehlen bis zu einem tatsächlichen Work-Readback weiterhin diese bestätigten branchgebundenen Einstellungen:

- `NEXT_PUBLIC_SUPABASE_URL`: ausschliesslich **Preview**, ausschliesslich `feat/workspace-premium-redesign-b`, bestätigtes Dev-Projekt.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: derselbe Preview-/Branch-Scope, bestätigte anon-Rolle.

Keine Werte in Chat, PR oder Protokoll ausgeben. Keine Production-Variable, kein Service-Role-Key, kein Schutzwechsel, kein zusätzlicher Deploydienst und keine kostenpflichtige Ressource. Der Writer nimmt selbst keine Vercel-Änderung vor.

Offen für Work auf dem tatsächlichen PR-Head: geschützte bestehende Preview, echte Gast-/Kontoreise, Einzelziel/Rundreise/wiederholte Aufenthalte/Leerzustände, Speichern und Neuladen sowie mindestens **16 Live-/Preview-Vergleichsbilder** (2 Ansichten × 2 Breiten × 2 Themes × Live/Preview). Die vorhandenen 16 lokalen Baseline-/Candidate-Aufnahmen ersetzen diese Belege nicht. Chromium/WebKit ersetzen keine behauptete Abnahme auf echten iOS-/Android-Geräten.

**Merge-Gate:** grüne vollständige CI + unabhängiges TL-PASS + Work-PASS, jeweils für denselben tatsächlichen Head. Bis dahin Draft. Kein Merge-SHA vorhanden; keinen vorwegnehmen. `vercel.json` und die bestehende Trennung vom Production-Release bleiben unverändert. Nach einem später zulässigen Merge PR und echten Merge-SHA melden; Production für **Release 2 HOLD** belassen. Keine Migration, kein neuer Anbieter oder kostenpflichtiger Dienst gehört zu diesem Releasepaket.
