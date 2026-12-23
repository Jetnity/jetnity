# Task: Flugnummer je Segment

Stand: 23.12.2026  
Status: Draft zur unabhängigen TL-Abnahme  
Branch: `feat/workspace-flugnummer-je-segment-20261223`  
Basis: `f9db5d0e98dee4b6cde697a10eca2483f96c70f7`

Verbindlicher Auftrag: deaktiviertes Vorbereitungspaket für eine optionale Flugnummer je bestehendem Flugsegment. Normaler Produktpfad bleibt gesperrt. SQL-Kandidat nicht installiert. Kein Ready, kein Merge, keine Aktivierung.

Fachvertrag: `docs/WORKSPACE_FLUGNUMMER_JE_SEGMENT_2026-12-23.md`

`docs/ACTIVE_WORK_STATUS.md` bleibt der `main`-Pin und wird in diesem Slice nicht fortgeschrieben.

CI #5206 auf `130b4dc0011a5e3385f051f6887d6c6a45709949`: 0 Testfehler. `Repository verification` endete nach 30 Minuten während `npm run test:core`. Die Browsernachweise bleiben vollständig; der Setup-Overhead der neuen Browserdatei wird gesenkt, ohne `ci.yml`, `package.json` oder Official-Truth-Pins zu ändern.

TL CHANGES REQUIRED auf `efc206979c3ae1e93c35d528e66a7d450f3dfa23`: nur B01–B03. Segmentidentität, SQL-/TypeScript-Parität und Kontobestandsschutz. Gleicher Draft. Kein Ready, kein Merge.

TL-Restauftrag auf `ecc3cbe12aac16e7e051972062bdeaf81d9a3d81`: B02 akzeptiert. B01/B03 Rest: nummerierte Segmente dürfen keine Flugnummer allein über gleiche Position und gleiche Flughäfen behalten, wenn Datum oder Uhrzeit wechseln. Unnummerierte Routen bleiben speicherbar. Gleicher Draft. Kein Ready, kein Merge.
