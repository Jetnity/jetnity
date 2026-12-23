# Official Truth Österreich V1 – versionierter Umsetzungsauftrag

Stand: 23.12.2026  
Zielchat: Grok Build  
Unabhängige Abnahme: Jetnity Hauptplan 112  
Status: Draft-Vorbereitung, RESEARCH_ONLY

## PO-Entscheid

Die bisherige lokale Mac-Signierarchitektur F6-C/K5-03 ist abgelöst. Kein Xcode. Keine lokale Signier-App. Keine weitere Q1.1-Ausführung nach bisherigem Vertrag.

## Ziel

Ersten realen, fachlich geprüften Österreich-Produktdurchstich auf Grundlage des vorhandenen Official-Truth-Kerns vorbereiten.

Scope: Schweizer Staatsangehörigkeit, Schweizer Reisepass, touristischer Kurzaufenthalt.

## Grenzen

- CHF 0, keine neuen Dienste, keine Installation, keine neuen Schlüssel.
- Keine Production-, DB-, Supabase-, Auth-, RLS- oder ENV-Änderung.
- Keine Migration, keine Produktaktivierung, kein Deploy.
- Kein Ready, kein Merge, kein Work 3, keine E-Mails.
- Keine Workspace-Dateien. PR #1365 bleibt getrennt.
- Official Truth bleibt RESEARCH_ONLY bis zur gesonderten Produktfreigabe.
- Bestehende Owner+AAL2-Freigabe verwenden. Keine neue Freigabeplattform.
- Keine Fake-Regeln, keine erfundenen Prüfzeitpunkte, keine automatische rechtliche Freigabe, keine Guard-Umgehung.

## Umsetzung

1. Bestehende Österreich-Komponenten, Importpfad und Ausspielung lesen.
2. Vorhandene Regeln gegen aktuelle staatliche Primärquellen prüfen.
3. Kleinstmögliche Code- und Evidenzänderungen.
4. Quelle, tatsächliches Prüfdatum und Geltungshinweis binden.
5. Fail-closed für fehlende, abgelaufene, widersprüchliche oder nicht freigegebene Evidenz nachweisen.
6. Reguläre CI und isolierte synthetische Produktregressionen.
7. Draft-PR gegen `main`, STOP zur unabhängigen Exact-Head-TL-Abnahme.
