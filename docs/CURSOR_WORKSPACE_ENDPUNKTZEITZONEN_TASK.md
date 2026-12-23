# Task: Abfahrts- und Ankunftszeitzonen

Stand: 23.12.2026  
Status: Draft zur unabhängigen TL-Abnahme  
Branch: `feat/workspace-endpunktzeitzonen-20261223`  
Basis: `51f469c75bbd4beb7e6f17277862025f6b7bb960`

Verbindlicher Auftrag: deaktiviertes Vorbereitungspaket für optionale Endpunktzeitzonen. Normaler Produktpfad bleibt gesperrt. SQL-Kandidat nicht installiert. Kein Ready, kein Merge, keine Aktivierung.

Fachvertrag: `docs/WORKSPACE_ENDPUNKTZEITZONEN_2026-12-23.md`

CI #5199 auf `b8555418f22cb5bc53703182fcc9ac4be296e196` war rot: Z27 rief PostgreSQL 17 in Core auf, Flight-Callbacks erhielten ein zusätzliches `undefined`, `ManuelleVerbindung` verletzte den Kalender-Hash, die Routenhinweis-Aufklappprüfung war rot, und `docs/ACTIVE_WORK_STATUS.md` wich vom `main`-Pin ab. Die Korrektur bleibt auf demselben Draft. `docs/ACTIVE_WORK_STATUS.md` wird nicht fortgeschrieben, weil die Datei Official-Truth-Pin ist.

CI #5200 auf `28abb20035124f7da1c3b17e963c5ec67b159518`: 11468 Tests, 0 Fehler. `Repository verification` endete nach 30 Minuten während `Running TypeScript ...` des Production-Builds. Die Browsernachweise bleiben vollständig; der Setup-Overhead der neuen Browserdatei wird gesenkt, ohne `ci.yml`, `package.json` oder Official-Truth-Pins zu ändern.
