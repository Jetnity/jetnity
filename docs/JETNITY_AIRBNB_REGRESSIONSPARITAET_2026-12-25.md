# Regressionsparität der Gesamt-Überarbeitung

Stand: 25.12.2026. Draft-PR #1387. Kein Ready, kein Merge, kein Deploy.

Vergleichsbasis: `1eddf4f3e44349ae4c8aeb20d58f8d3c605f619c`.
Geprüfter TL-Head vor dieser Nacharbeit: `1ee47dd303083c2c85eb55264bb7b51a43b30a8c`, Tree `c2f2b1314868fda98ef0edb96d5b19dcc585bbf9`.

## Main-Sync

Regulärer Merge von `origin/main` `5d2f89c8acd36c77fdd47b27c2e75d01b085ba20` in den Branch. Kein Rebase, kein Squash, kein Force-Push.

- Vorheriger Head: `1ee47dd303083c2c85eb55264bb7b51a43b30a8c`
- Merge-Commit: `a1aa2501c771c81601a5824abd7c1a3832cab630`
- Parents: `1ee47dd303083c2c85eb55264bb7b51a43b30a8c` und `5d2f89c8acd36c77fdd47b27c2e75d01b085ba20`
- Tree nach dem Merge: `1faead2d5d6a996903da7f56ed8b01f107b80a7a`
- Überschneidung der Dateien seit der gemeinsamen Basis: keine

Byte-identisch mit `main`:

| Datei | SHA-256 |
| --- | --- |
| `lib/auth/wiederherstellung-native.test.ts` | `01a3f2af39f92ad8b67ba6ae8cccd13e8311f63c869324f1ef7d057120d04727` |
| `scripts/db/mfa-wiederherstellung-1/install.sql` | `71f1616da1d8dc8ad55405557ce47bfe49ff19d09faad6300332a60f6062a001` |
| `docs/MFA_WIEDERHERSTELLUNG_PARALLELITAET_2026-12-25.md` | `550e538ee457aa9958cea0fb9f923eee6747c3246ac60413069d9ff790eb30a1` |

## Entfernte Testverträge

| Früherer Vertrag | Bisherige Garantie | Stand | Neue Implementierung | Neue Regression | Ergebnis |
| --- | --- | --- | --- | --- | --- |
| `scripts/reisekarte-ecken/*` | Bildnachweis unten rechts, Menü oben rechts, 44 px, Text vollständig, kein Überlauf, Fokus, Fotoausfall ohne Nachweis, persönlicher Einstieg | Weiter gültig | `Reisekarte` und `KontoReiseArchivAktion` | Harness wiederhergestellt und an die heutige Karte angepasst | Chromium und Playwright WebKit: 1431 PASS |
| `scripts/ux-u3b-country-empty-1/mounted-render.ts` | Land einmal, unbestätigte Einreise nicht als erledigt, Quelle und Tastatur, kein Überlauf | Fachlich gültig, alte Dichte-Marker ersetzt | `EinreiseUndZiele` | `mounted-render.ts` prüft die neue Fläche | Chromium und WebKit PASS |
| `lib/reisevorschlag/fortschritt.test.ts` | Warten nennt keine Prozente und keine Providerdaten | Alte Phasentexte durch ADR-0281 ersetzt | `Planungsfortschritt` | `planning-entry-premium-experience-7.test.ts` | PASS im Paritätslauf |
| `lib/trips/plan-navigator-insight.test.ts` | Fehlende oder unklare Verbindung nie als bestätigt | Weiter gültig | `planStrecken`, Reiseplan, Prüfbericht | `route.test.ts`, `reiseplan.test.ts`, `route-hinweise.test.ts` | PASS im Paritätslauf |

## Reduzierte Assertions

Rein visuelle Marker der alten Flächen dürfen entfallen: Dichte-Attribute, alte Spaltenbreiten, feste RGB-Werte des früheren dunklen Planen-Formulars, `bg-brand-800` der Reiseliste.

Weiter geprüft und im Paritätslauf grün:

- Reiseplan: Tagesfolge, Verschieben, Zeitüberschneidung nur bei gleichem belegtem Zeitbezug.
- Destination Essentials und Einreise: jedes Land einmal, Panama ohne Land bleibt ohne Land, Quellen einmal, kein All-clear.
- Route: unklare oder mehrdeutige Strecke bleibt unklar, eigene Buchung erfindet keine Dauer.
- Planen: Textkontrast mindestens 4,5 : 1, Kontur mindestens 3 : 1, hell und dunkel.
- Meine Reisen: Suche, Archivieren, Wiederherstellen, Karte mit einem Link.
- Zeitprüfung: nicht prüfbare Vergleiche bleiben im Bericht, nicht als Schritt und nicht als erledigt.

## Fachwahrheit der entfernten Module

| Entferntes Modul | Frühere Aufrufer | Heutige Garantie |
| --- | --- | --- |
| `attention-presentation.ts` | Übersicht «Jetzt wichtig» | `reiseschritteAbleiten` und `Reiseschritte`. Nicht Prüfbares ist kein Schritt. |
| `trip-audit-v1/naechste-schritte.ts` | `TripWorkspaceUebersicht` | Dieselbe Ableitung. Offene Punkte stehen einmal unter «Als Nächstes». |
| `trip-plan-integrated/live.ts` | `TripIntegratedDay` | Tagesplan und Zeitprüfung in `reiseplan.ts` und `tripZeitpruefung`. |
| `plan-navigator-insight.ts` | alter Plan-Navigator | Route und Prüfbericht. Unklare Verbindung bleibt unklar. |
| `mobility/client-anfrage.ts` | Mobilitätssuche im Client | Keine Oberfläche ruft `/api/mobility/search` auf. `nachweis.test.ts`. |
| `mobility/suche-ausloeser.ts` | automatischer Suchstart | Suche startet nicht von selbst. Omio bleibt eine bewusste Suche. |

Der vollständige Prüfbericht bleibt über die Übersicht erreichbar. Es gibt keine neue Provider-Verbindung.

## Nacharbeit an der Reisekarte

Die wiederhergestellte Abnahme hat drei gültige Mängel gezeigt und sie sind behoben:

- Bei 320 px und 200 % Schrift überlappten Optionsmenü und Bildnachweis. Das Bildfeld ist mindestens `7rem` hoch.
- Das geöffnete Menü lag bei grosser Schrift über dem Bildnachweis. Es rückt dann unter das Bild und bleibt in der Kartenbreite.
- Das geöffnete Nachweisfeld verdeckte bei 320 px das Menü. Es rückt darunter.

## Startseite nach R3

Hero und JSON-LD verwenden denselben Entity-Satz. Die H1 ist unverändert. Die Meta-Beschreibung bleibt unter 160 Zeichen. Canonical, OpenGraph, Twitter, Organization, WebSite, SoftwareApplication und das Indexierungs-Gate sind unverändert. Die FAQ beantwortet die geforderten Fragen. Bestehende Antworten zu Kosten, Konto, Buchung, Flugänderung und Verbindlichkeit bleiben.

## Prüfgrenzen

- Playwright WebKit ist nicht natives Safari.
- Keine Production-Prüfung, kein echtes Gerät.
- `/ui-audit/account` antwortet im Production-Build mit 404. Ohne Anmeldung führt `/account` zur Anmeldung. Die Konto-Screenshots zeigen deshalb die Anmeldeseite.
- `test:core` mit nativer PostgreSQL ist in dieser Umgebung nicht der Gesamtstand. Massgebend bleibt die Pflicht-CI auf dem abschliessenden Head.
- Interne Bezeichner wie `stage` und `Etappe` bleiben. Sichtbare Kundenflächen sagen «Ziel» und «Eintrag».
