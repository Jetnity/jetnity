# PO-CANVAS-R1 – Nachweis

Heller Kunden-Seitengrund `#F2F7F4` (`RGB 242, 247, 244`).

## Tokenprüfung

```bash
node scripts/po-canvas-r1/token-pruefung.mjs
```

Die Prüfung hält `--white-mint-canvas`, `--thema-canvas`, die Palette, die Root-Fehlerseite, die SSR-Themenfarbe, den PWA-Hintergrund und die Browserleiste auf `#F2F7F4`. PWA `theme_color` bleibt `#153a33`. Dunkelmodus bleibt `#111514`.

## Gerenderter Hintergrund

Gegen einen lokalen Next-Server:

```bash
node --import tsx scripts/po-canvas-r1/nachweis.mjs --base http://127.0.0.1:3471 --out scripts/po-canvas-r1/nachweise
```

Das Skript setzt eine synthetische Gastreise und die Darstellung Hell/Dunkel im Browser. Es misst Startseite, öffentliche Seiten, Planen, Meine Reisen, Reiseübersicht, Reiseplan, Organisieren, Vorbereitung, Einreise, Konto und Merkliste.
