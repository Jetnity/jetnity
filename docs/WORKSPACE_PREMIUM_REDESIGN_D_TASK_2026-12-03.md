# Workspace Premium Redesign D — Vorbereitung / Einreise

## Verbindlicher Auftrag und Basis

PO-Bau-Go von Sasa am 03.12.2026. Branch
`feat/workspace-premium-redesign-d`, genau ein Draft-PR; alle Korrekturen darin.
Basis: `9b1d9d36d4c6db698900b1822b971d75bb880df7`. Main-CI
[#5084](https://github.com/Jetnity/jetnity/actions/runs/47154763184) vor Beginn
erneut live bestätigt: 12/12 `completed/success`; Main unverändert.
Maschinenmodus NORMAL. Umsetzung durch ChatGPT, kein Cursor.

## Ziel und Umfang

Nur Darstellung innerhalb des Reise-Workspace, ausschliesslich Hell/Dunkel,
bestehende Typografie und Tokens; Qualitätsmassstab #1264/#1278, keine
Regression gegenüber Live. Vier bestehende Vorbereitungsbereiche bleiben
Anker und kontrollierte Aufklappbereiche:

1. Einreise & Visum: Übersicht, Länder, Personenunterschiede, Hinweise/Quellen.
2. Reisende & Dokumente: Übersicht, fehlende Angaben, vorhandene Editoren.
3. Tickets & Buchungsbestätigungen: persönliche Zustände und Aktionen.
4. Eigene Vorbereitung: vorhandene Suche/Filter, Listen und Bearbeitungszustände.

Fünfte Gestaltungsfläche ist der bestehende eingebettete Einreiseprüfer.
Reisezeit-/Sicherheitshinweise im Vorbereitungsmodus werden auf Umbruch und
Einordnung geprüft. Öffentliche Route `/einreise` ist unveränderte Kontrolle.
Die Darstellung wird am tatsächlichen Reise-Workspace isoliert; die gemeinsame
Klasse `.workspace-shell` allein ist keine ausreichende Grenze, da auch die
öffentliche Einreiseseite sie verwendet.

## Grenzen und unveränderte Verträge

- Persönliches Häkchen ist keine amtliche Bestätigung. Fehlende, veraltete und
  nicht verfügbare Angaben sowie Quellen/Stand bleiben sichtbar.
- Strengere oder abweichende Einzelergebnisse niemals in einer positiven
  Länderzusammenfassung verstecken. Unbekannt bleibt unbekannt.
- Reisendenentwürfe blockieren weiterhin die vorgesehene amtliche Auswertung.
- IDs, `clientRef`, Kontext-Epoch, Zuordnungen, vorhandene Schreibabsichten,
  Speicher-/Konflikt-/Lösch-/Wiederholungsverträge bleiben unverändert.
- Fokusziele, `data-preparation-section`, `data-preparation-traveller`,
  `data-preparation-heading`, kontrollierte Offen-Zustände, Direktlinks und
  Rückkehr zum auslösenden Element erhalten.
- Kein automatischer Prüflauf durch Vorbelegung; bestehende Ergebnisinvalidierung
  und alle amtlichen Freigabe-/Research-/Lifecycle-Grenzen erhalten.
- Keine neue Suche, Anbieter, Unsplash, Bilder, Bibliotheken, Schriften oder Themes.
- Keine API-, Auth-, Datenbank-, Schema-, RLS-, Provider- oder Fachlogikänderung.
- Keine Änderungen an #1332, öffentlicher Kopfzeile, globaler Navigation,
  Reisekopf oder Theme-System; insbesondere `PublicChrome.tsx`,
  `WorkspaceAccountMenu.tsx`, `workspace-surfaces.css`, `DESIGN_SYSTEM.md`
  und `docs/ACTIVE_WORK_STATUS.md` bleiben unangetastet.
- Kein Cursor, kein Ready, kein Merge, kein Deploy. Release 2 HOLD.
- Keine neuen Kosten, keine Überwachung/Automationen oder laufende Beobachtung.

## Umsetzung und Verantwortung

Root ist einziger Writer des Branches. Parallelaufträge liefern nur lesende
Analyse oder Patchvorschläge ausserhalb des Repositorys. Root prüft und integriert.
Nach dem Codeabschluss erfolgt ein unabhängiger Review durch einen nicht an der
Implementierung beteiligten Reviewer auf dem vollständigen Exact-Head.

Naheliegende Flächen: `Reisevorbereitung.tsx`, `EigeneReisevorbereitung.tsx`,
`EinreiseLaenderpruefer.tsx`, `EinreiseKundenanzeige.tsx`, eng begrenzte D-Styles
und ein Darstellungsmarker/Import in `TripWorkspace.tsx`. Fachmodule bleiben
unverändert. API-/DB-/Security-Auswirkungen und neue Kosten: keine vorgesehen.
Wesentliche Risiken sind CSS-Auswirkung auf die öffentliche Einreiseseite,
Umbruch bei grosser Schrift, native Disclosure-/Fokuswege und verdeckte
fachliche Unterschiede. Diese Risiken bestimmen die gezielten Prüfungen.

## Technische Gates

- Bestehende fachliche Tests, Typecheck, Lint, Build und Hygieneprüfungen grün.
  Bestehende Wahrheitsprüfungen nicht für Gestaltung abschwächen.
- Gezielte lokale Browserprüfung mit gebautem CSS: Isolation, Umbruch, Fokus,
  bedienbare Flächen; lokale synthetische Fixtures ehrlich ausweisen.
- Pflicht-CI vollständig grün und unabhängiger TL-PASS auf demselben Head.
- Danach Work auf READY-Preview mit genau diesem Head.
- Separater PO-Merge-Go bleibt erforderlich. Jeder neue Head wird neu gegatet.

## Preview und Work-Gates

Nur bestehende kostenlose Vercel-Preview. Fehlende beide Dev-Variablen werden
ausschliesslich als paste-fertiger Work-Auftrag vorbereitet: nur Preview, nur
D-Branch, Readback ohne Werte, Zugangsschutz unverändert. Keine eigene
Vercel-Konfiguration. `vercel.json` bleibt unverändert, Main-Deploy aus.

### Hauptmatrix

Fünf obige Flächen × Hell/Dunkel × Mobil/Desktop = 20 Live-/Preview-Paare,
40 Hauptbilder. Gleiche synthetische Daten und Bedienzustände je Paar.
Mobil 375×900 WebKit, Desktop 1280×900 Chromium. Ergänzend 320/390 px,
Chromium mobil, WebKit Desktop, geöffnete Editoren und Ergebnisdetails.

### Zusatzfälle

- Tatsächliche 200-%-Schrift (berechnete Schriftgrössen und numerische
  Zeilenhöhen verdoppeln, neue Fehlertexte einschliessen), kein horizontaler
  Seiten-/Dialogüberlauf und kein Abschneiden relevanter Inhalte.
- Effektive Trefferflächen mindestens 44×44 px, auch Desktop/Labels/Links;
  am Rand tatsächlich bedienen. Textkontrast mindestens 4,5:1, Bedienkanten
  und Fokus mindestens 3:1; Fokus sichtbar.
- Tab, Shift+Tab, Enter/Space, Pointer→Tab, Fehler, Speichern/Abbrechen,
  Direktlinks, Reload, Zurück/Vorwärts und Rückkehrfokus.
- Leer/gefüllt, keine Treffer, fehlende Angaben, mehrere Reisende/Pässe,
  lange Texte, unterschiedliche eigene Zustände und bestehende Fehlerpfade.
- Öffentliche `/einreise` und angrenzende A/B/C-Flächen als Kontrollen.
- Tatsächlich erreichbare Preview-Inhalte von klar synthetischen lokalen
  Komponenten-Fixtures trennen. Keine amtliche Freigabe zum Testen aktivieren.

C-Ausnahme gilt nicht für D. Rohstatus PASS/FAIL/BLOCKED/NOT_RUN erhalten.
Native Mac-WebKit-Kontrolle im selben Prozess vorab dokumentieren; keine
stille Präferenzänderung oder erzwungene Refokussierung. Fehler nach
Schriftänderung phasenbezogen mit kurzem festem Nachlauf erfassen.
Zugriffskontrollmeldungen nur anhand tatsächlich erfasster Request-Art,
bereinigtem Pfad, Status/Redirect und zugehörigem Klick klassifizieren.
Ohne diesen Nachweis kein behaupteter Prefetch-/Hintergrundfehler.

Android/TalkBack = NOT_RUN, kein Blocker gemäss PO.
Nicht aktive Unsplash-Ortsfotos = NOT_RUN. Emulation belegt keine echten Geräte.

### Begrenzter Dev-Speichernachweis (durch Work)

PO erlaubt genau eine neue eigene synthetische Dev-Identität mit einer
Testreise. Über Produkt-UI eigenen Vorbereitungspunkt anlegen/bearbeiten,
Status ändern; Reload und unabhängiger Server-Readback über normale eigene
Sitzung. Bei gestalterisch verändertem Reisenden-/Dokumenteditor zusätzlich
synthetische Zuordnung speichern/zurücklesen. Keine echten Personendaten,
keine Kontoübernahme, keine bestehenden Reisen öffnen oder verändern.
Alle eigenen Punkte, Reise/Kinddatensätze, Sitzungen und Testidentität
bereinigen und Abwesenheit belegen. Keine Production-Schreibaktionen,
kein behaupteter Gesamtbestandsabgleich ohne Nachweis.

## Abschluss / STOP

PR-Nummer, Exact-Head, tatsächlichen CI-Status und unabhängiges Review melden.
Work-Auftrag enthält Preview-Voraussetzungen, komplette Matrix, Dev-Probe und
Cleanup. Work-PASS nicht vorwegnehmen. Kein Ready/Merge ohne separates PO-Go,
kein Deploy, kein Folgeslice. Release 2 bleibt HOLD.
