# Jetnity Gesamt-Überarbeitung, 25.12.2026

Stand: 25. Dezember 2026. Auftrag: PO-Direktauftrag von Sasa Feirov. Status: Draft, wartet auf die unabhängige TL-Exact-Head-Abnahme.

Dieses Dokument hält Plan, Ergebnis und Restpunkte fest. Die Entscheidung steht in ADR-0281. `DESIGN_SYSTEM.md` ist nachgezogen.

## Plan und Grenzen

- Layout, Informationsarchitektur, Texte und Darstellung durften grundlegend geändert werden, wo Jetnity klarer, ruhiger und hochwertiger wird.
- Fachwahrheit bleibt: keine erfundenen Preise, Buchungen oder Behördenzusagen.
- Unberührt: `.github/workflows/ci.yml`, `vercel.json`, Datenbank, RLS, Auth, 2FA, Admin-Verträge, geschützte Hash-Pins.
- Keine neue Abhängigkeit, keine bezahlte API, CHF 0.
- Zwei neutrale Darstellungen: Hell und Dunkel. Kein grünes Theme.
- Kunden-UI ohne das Label «KI». Schweizer Rechtschreibung mit `ss`.

## Die vier Live-Mängel der Übersicht

1. Leere Spalten: «Als Nächstes», «Deine Route», dann «Kosten» und «Einreise & Reiseziele» als gleich hohes Paar.
2. Defensive Textwände: ein kurzer Satz zur Grundlage des Plans, der volle Bericht erst auf Wunsch.
3. Offene Punkte nur unter «Als Nächstes», jeweils mit direkter Handlung.
4. Länder einmal unter «Einreise & Reiseziele», ohne doppelte Namen und ohne leere Platzhalterkarten.

## Bereiche

- Startseite und öffentliche Seiten: gemeinsames Raster, Hell und Dunkel, Kernaussage «Deine ganze Reise. Intelligent an einem Ort.»
- Planen, Meine Reisen, Konto-Start: ein Weg je Aufgabe, «Selbst planen» und «Jetnity Pro».
- Reiseplan: Route, Aufenthalt, Tag und Strecke in einer Fläche.
- Organisieren: Bestand, Suche und eigenes Eintragen je Kategorie. Offene Strecken folgen derselben Reiseprüfung wie «Als Nächstes». «Selbst eintragen» bei der Unterkunft übernimmt Check-in und Check-out.
- Vorbereitung, Einreise, Anmeldung und Reise ändern: dieselbe ruhige Darstellung. Sichtbare Wörter «Etappe» und «Planpunkt» heissen «Ziel» und «Eintrag».
- Reisebegleiter, Sicherheitshinweise, Reisezeit, Preisangabe und Kartenliste folgen denselben Tokens und derselben Alltagssprache.
- Übersicht: neuer Vertrag für Reiseschritte, Routenkarten, Kosten und Länder.

## Prüfung

Lokal auf dem Feature-Branch, nach den letzten Korrekturen:

- `tsc --noEmit`: PASS
- `npm run lint`: 0 Fehler
- `check:dead`, `check:exports`, `check:deps`, `check:api-schutz`, `check:schema-bezug`, `check:operating-mode`: PASS
- Production-Build: PASS
- Übersicht- und Workspace-Browsertests der berührten Dateien: erster Gesamtlauf 77 von 79, zwei Fälle danach einzeln grün, vollständiger Wiederholungslauf 79 von 79
- Nach dem Merge von `main` `d92f63adf`: Routenhinweis-Browsertests 13 von 13, Workspace-Niveau 5 von 5
- Weitere berührte Unit-Tests, darunter Reiseschritte, Organisieren, Pflichtkorrekturen, Reiseänderung, Begleiterkatalog, Reisegraph und Timeline: PASS

`npm run test:core` lokal nicht als Gesamtgrün gewertet: native PostgreSQL-Nachweise fehlen in dieser Umgebung. Massgebend bleibt die Pflicht-CI.

Nicht gelaufen: natives Safari, echtes Gerät, Production.

## Restpunkte

- Ready, Merge und Deploy bleiben beim Technical Lead.
- Production, Provider, Zahlung und besondere Product-Owner-Gates bleiben unverändert.
- Interne Bezeichner, Servermeldungen und Schema-Texte können noch Fachwörter tragen. Sichtbare Kundenflächen der Reise, des Begleiters und der Übersicht nennen «Ziel» und «Eintrag».
