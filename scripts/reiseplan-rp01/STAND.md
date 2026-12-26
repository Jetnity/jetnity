# RP-01 Planrahmen und Bestandsintegration

Stand: 26.12.2026. Draft auf `feat/reiseplan-rp01-bestand-20261226`. Ausgangsbasis `c9016ecb13e7fce73e254a50da6b67cff2f63bb1`. Kein Ready, kein Merge, kein Deploy. CHF 0.

## Umgesetzt

1. `.et-panel` («Deine Route») hat wieder denselben Rahmen wie die Reisekarte: `1px` Kante, Radius `1.25rem`. Innenabstand `0.75rem` erst ab einer breiten Planfläche, damit 320 px / 200 % die Tageszeilen nicht abschneidet.
2. «Das hast du schon» und die Zwischenzeile «… Einträge in deiner Reise» sind aus Organisieren entfernt. Die Suche steht direkt nach der Kategorienavigation.
3. Im Reiseplan steht der kompakte, zugeklappte Block «In deiner Reise». Er gruppiert Flüge, Unterkünfte, Aktivitäten, Mietwagen und Verbindungen über `organisierenBestand`, `LeistungsStatus` und die gespeicherte Preislogik. Eine Zeile öffnet den vorhandenen Eintrag. Der Inhalt bleibt im DOM und ist zugeklappt wirklich unsichtbar.

## Dateikorridor

Geändert bzw. neu: `TripWorkspacePlan.tsx`, `PlanRahmen.tsx`, `etappen.css`, `InDeinerReise.tsx`, `Organisieren.tsx`, `OrganisierenBestand.tsx`, betroffene Regressionstests einschliesslich `lib/trips/trip-timeline-core-1.test.ts`, dieser Nachweis.

Nicht geändert: `docs/ACTIVE_WORK_STATUS.md`, Design-Tokens, CI, Startseite, `components/workspace/**`, Planen, Reise-Übersicht, Konto.

## Offener Dokumentationspunkt

`DESIGN_SYSTEM.md` 6.15 und ADR-0277 beschreiben noch den Bestand in Organisieren. Der Dateikorridor dieses Slices lässt diese Dateien unverändert. Die Anpassung gehört in einen eigenen Dokumentationsschritt nach der TL-Abnahme.

## Prüfung

Siehe den Draft-PR und `node scripts/reiseplan-rp01/nachweis.mjs`.
