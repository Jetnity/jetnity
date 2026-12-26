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

CI auf Head `1c8f21431`: 81 Fehlschläge. CI auf Head `827cf188e`: 11 Fehlschläge. CI auf Head `17a56654c`: 5 Fehlschläge. CI auf Head `cee693fc2`: 1 Fehlschlag, die Viator-Aktivitätssuche. Die Korrektur stellt die verlorenen Verträge wieder her, ohne den geschützten Kontingent-Hash zu ändern.

Lokal nach der vierten CI-Korrektur:

- Einreise- und Ziel-Unit-Tests: PASS
- Organisieren-Routing: 2/2, auch mit DejaVu Sans
- Routenhinweise, Workspace-Browser und White-Mint: PASS, auch mit DejaVu Sans
- Viator-Harness: 5/5 in Chromium und 5/5 in Chrome
- Übersicht bei 320 px, 200 % Schrift und DejaVu: kein horizontaler Überlauf; «Reisehinweise des EDA» bricht an der Wortgrenze

`tsc`, Lint, Hygiene-Checks und Production-Build wurden in diesem Korrekturschritt nicht erneut als Gesamtstand gewertet. Der vorherige Head hatte sie lokal bestanden.

`npm run test:core` lokal nicht als Gesamtgrün gewertet: native PostgreSQL-Nachweise fehlen in dieser Umgebung. Massgebend bleibt die Pflicht-CI.

Nicht gelaufen: natives Safari, echtes Gerät, Production.

Nach dem TL-Entscheid CHANGES REQUIRED: `main` `5d2f89c8` ist per Merge enthalten. Die Regressionsparität steht in [JETNITY_AIRBNB_REGRESSIONSPARITAET_2026-12-25.md](JETNITY_AIRBNB_REGRESSIONSPARITAET_2026-12-25.md).

Restauftrag R3: Die Startseite beschreibt Jetnity als intelligente Reiseplattform. Der TL-Satz wurde gegen den Funktionsumfang geprüft. «erkenne» wurde zu «sieh», weil Jetnity fehlende Punkte zeigt und keine äussere Änderung selbst feststellt. Einreise bleibt an bestätigte amtliche Angaben gebunden. Unbestätigtes bleibt offen.

## Restpunkte

- Ready, Merge und Deploy bleiben beim Technical Lead.
- Production, Provider, Zahlung und besondere Product-Owner-Gates bleiben unverändert.
- Interne Bezeichner, Servermeldungen und Schema-Texte können noch Fachwörter tragen. Sichtbare Kundenflächen der Reise, des Begleiters und der Übersicht nennen «Ziel» und «Eintrag».
