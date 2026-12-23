# Official Truth Österreich V2 – versionierter Umsetzungsauftrag

Stand: 23.12.2026  
Zielchat: Grok Build  
Unabhängige Abnahme: Jetnity Hauptplan 112  
Status: Draft-Vorbereitung, RESEARCH_ONLY

## Ausgangsbasis

- PR #1366 Official Truth Österreich V1 regulär gemergt.
- `main` `6ad673ce9df08c262633e7117b5a3de60f749e7b`.
- TL-PASS für ATV1-F1 bis ATV1-F3.

## Ziel

Fachliche Requalifikation der drei Dezember-Quellenpins und Vorbereitung eines tatsächlich freigabefähigen Österreich-Besucherpakets über den bestehenden Owner+AAL2-Pfad.

Scope: Schweizer Staatsangehörigkeit, Schweizer Reisepass, touristischer Kurzaufenthalt bis drei Monate, direkte Einreise nach Österreich.

## Grenzen

- CHF 0, keine neuen Dienste, keine Installation, keine Migration.
- Keine DB-, Supabase-, Auth-, RLS-, ENV- oder Production-Änderung.
- Keine Produktaktivierung, keine künstliche Owner-Freigabe, keine Guard-Abschwächung.
- Kein Ready, kein Merge, kein Deploy, kein Work 3, keine E-Mails.
- F6-C/K5-03 und Q1.1 bleiben abgelöst.
- Official Truth bleibt RESEARCH_ONLY.
- Historische Belege unverändert. Keine stillschweigende Pin-Ersetzung.
- Methodenfreigabe und Produktfreigabe nicht gleichsetzen.
- Positive Ausspielung nur isoliert synthetisch.

## Umsetzung

1. BMI Grenzkontrolle, BMI Visamatrix und BMEIA Bern erneut abrufen.
2. Originalbytes, SHA-256, Abrufzeit, Rechtsstand und relevante Passagen nachweisen.
3. November- und Dezember-Quellen fachlich vergleichen.
4. Versionierten Nachfolger der bisherigen Österreich-Methode vorbereiten.
5. Besucherpaket mit Aussage, Quelle, Prüfdatum und Geltungshinweis vorbereiten.
6. Bestehenden Owner+AAL2-Pfad verwenden. Keine neue Freigabeplattform.
7. Kleinstmöglichen späteren Aktivierungspfad dokumentieren.
8. Pflichtregressionen, Draft-PR, STOP zur unabhängigen Exact-Head-TL-Abnahme.
