# Archivreferenzen der Slice-3-Evidence

Historische Evidence-Dateien bleiben inhaltlich unverändert.

## `vorher-2d47fe7e/`

Unverändertes R6-Exact-Head-Paket von `2d47fe7e21f4b16b81fba33d8f114cc098168a82`. Die Top-Level-Evidence dieses Slices beschreibt den R7-Stand.

## `vorher-72771b42/`

Unverändertes R5-Exact-Head-Paket von `72771b422c2c6aa68dc12134f6d6372e85f91bb7`.

## `vorher-fce8c1be/SHA256SUMS`

Das historische Manifest enthält 16 Hash-Zeilen. Acht davon nennen relative Pfade `vorher-10072a34/...`. Diese Pfade sind relativ zu `vorher-fce8c1be/SHA256SUMS` gemeint, lagen aber ursprünglich nur als Geschwisterordner `evidence/vorher-10072a34/`.

Klärung ohne Änderung der historischen Dateien:

- Die acht Originaldateien liegen unverändert unter `evidence/vorher-10072a34/`.
- Dieselben Originalbytes liegen zusätzlich unter `evidence/vorher-fce8c1be/vorher-10072a34/`, damit `sha256sum -c SHA256SUMS` im Ordner `vorher-fce8c1be/` alle 16 relativen Pfade auflöst.
- `vorher-fce8c1be/SHA256SUMS` selbst bleibt byte-identisch.

Prüfung:

```bash
( cd scripts/stripe-vorbereitung-3/evidence/vorher-fce8c1be && sha256sum -c SHA256SUMS )
( cd scripts/stripe-vorbereitung-3/evidence/vorher-10072a34 && sha256sum -c SHA256SUMS )
```

## Top-Level-`SHA256SUMS`

Nur echte Hash-Zeilen zählen. Kommentarzeilen und Leerzeilen zählen nicht.
