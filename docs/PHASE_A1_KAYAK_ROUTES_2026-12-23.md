# Phase A1 – KAYAK-Testvorschau entfernen und Google-Routen-API absichern

Stand: 23.12.2026  
Status: Draft, TL-Korrektur B01–B03, unabhängige Exact-Head-Nachabnahme durch «Jetnity Arbeitsplan Update 13»  
Kein Ready, kein Merge, kein Deploy.

## Ziel

Zwei PO-freigegebene Korrekturen aus dem Komplett-Audit vom 23.12.2026, danach die verbindlichen TL-Korrekturen B01–B03.

1. Die alte KAYAK-Testvorschau verschwindet aus dem sichtbaren Kundenweg für Flug und Hotel.
2. `POST /api/reisekarte/weg` darf den kostenpflichtigen Google-Routen-Dienst nicht ungeschützt aufrufen.

## Umsetzung

- `components/trips/FlugSuche.tsx` und `components/trips/HotelBereich.tsx` zeigen direkt die bestehende reguläre Suche.
- Die unreferenzierten Dateien unter `components/trips/kayak/` sind entfernt.
- Die sandbox-API `/api/kayak/preview` bleibt hinter `KAYAK_SANDBOX_ENABLED` und ist nicht im Kundenweg verdrahtet.
- Gast- und Kontoreisen nutzen dieselbe Kartenweg-Aktion. Login ist keine Voraussetzung.
- Die Route prüft Pilot/Origin/`sec-fetch-site`, Sitzung, JSON-Hülle, Koordinaten und die bestehende lokale Rate-Limit-Schicht, bevor Google aufgerufen wird.

## B01 – Kosten- und Zugriffsschutz

Die In-Memory-Schranke bleibt eine lokale Zusatzschranke. Sie ist kein instanzübergreifendes und kein globales Kostenlimit.

## B01-R1 – Kostenfreigabe

Kostenpflichtige Google-Routenaufrufe bleiben deaktiviert, bis ein belastbarer Kostenvertrag gesondert durch TL/PO freigegeben ist. `ROUTES_WEG_KOSTENVERTRAG_FREIGEGEBEN` bleibt `false`. Es gibt keine erfundenen Routenergebnisse.

Gast- und Kontoreiseplanung bleiben erreichbar. «Weg anzeigen» erhält ohne Freigabe keinen berechneten Weg.

Die spätere Aktivierung ist ein eigenes TL-/PO-Gate. Dieser Slice installiert keine Infrastruktur, keine DB-Funktion und keine ENV- oder Provider-Konfiguration.

Ohne freigegebenen Kostenvertrag lösen auch sonst gültige Gast- und Kontoanfragen keinen Google-Aufruf aus.

## B02 – Sitzung

- Klar fehlende Sitzung (`AuthSessionMissingError` oder «Auth session missing»): Gast, Gastreiseplanung bleibt möglich.
- Bestätigte Kontositzung: Konto.
- Ungültige oder abgelaufene Sitzung, auch bei HTTP 401: 401. HTTP 401 allein ist keine Gastfreigabe.
- Auth-Dienstausfall oder sonst unbestätigter Zustand: 503.
- Abgelehnte Anfragen rufen Google nicht auf.

## Grenzen

Keine Startseiten-, DB-, Migrations-, Auth-Config-, RLS-, ENV- oder Production-Änderung. Keine Datei aus #1367, #1368 oder dem Abschnittsunterlagen-Slice. Official Truth bleibt RESEARCH_ONLY.

## Nächster Schritt

Unabhängige Exact-Head-TL-Nachabnahme. STOP im Draft.
