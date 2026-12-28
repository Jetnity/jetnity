# Abschnittsunterlagen Storage A0

Offline-Prüfpaket zur Architekturvorbereitung. Keine Installation, keine Aktivierung, CHF 0.

```bash
node scripts/abschnittsunterlagen-storage-a0/pruefen.mjs
```

Das Skript prüft die Konsistenz mit dem bestehenden Abschnittsunterlagen-Vertrag, führt die synthetischen Fälle A01–A30 einschliesslich A0-R1 und A0-R2 aus und schreibt SHA-256-gebundene Evidence nach `evidence/` sowie nach `/opt/cursor/artifacts/abschnittsunterlagen-storage-a0`. Die historische Evidence der Heads `c77e27d31`, `988014ed9` und `abc22584e` liegt unverändert unter `evidence/vorher-c77e27d31/`, `evidence/vorher-988014ed9/` und `evidence/vorher-abc22584e/`.
