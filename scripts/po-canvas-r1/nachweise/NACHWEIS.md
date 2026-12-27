# PO-CANVAS-R1 Nachweisprotokoll

Stand: 26.12.2026  
Basis: `c9016ecb13e7fce73e254a50da6b67cff2f63bb1` (`main` zum Slice-Start)  
Branch: `feat/po-canvas-r1-20261226`  
Server: `next build` + `next start` auf `http://127.0.0.1:3471` mit `JETNITY_UI_AUDIT=1`

## Token und gekoppelte Flächen

- `--white-mint-canvas`: `#f2f7f4`
- `--thema-canvas`: `242 247 244`
- Palette `WHITE_MINT.canvas`: `#F2F7F4`
- Root-Fehlerseite `grund`: `#f2f7f4`
- SSR-Themenfarbe `app/layout.tsx`: `#f2f7f4`
- PWA `background_color`: `#f2f7f4`
- PWA `theme_color`: `#153a33` unverändert
- Browserleiste: Hell `#f2f7f4`, Dunkel `#111514`
- Dunkelmodus unverändert: `#111514` / `17 21 20`

`node scripts/po-canvas-r1/token-pruefung.mjs`: PASS  
Kontrast auf neuem Grund: Tinte 14,71; Nebentext 5,87; Steuerrahmen 3,40.

Gerenderte Startseite nach Production-Build:

- SSR `theme-color`: `#f2f7f4`
- nach Hydration Hell: `#f2f7f4`
- nach Hydration Dunkel: `#111514`
- `/manifest.webmanifest`: `background_color` `#f2f7f4`, `theme_color` `#153a33`

## Gerenderter Hintergrund

`node --import tsx scripts/po-canvas-r1/nachweis.mjs --base http://127.0.0.1:3471 --out /tmp/po-canvas-r1/prod`

58/58 Ansichten PASS, Hell und Dunkel. Kompakte Messwerte: `scripts/po-canvas-r1/nachweise/messwerte.json`.

Hell: `html` und Kundenhülle `rgb(242, 247, 244)`. Header und Karten bleiben `rgb(255, 255, 255)`.  
Dunkel: `html` und Kundenhülle `rgb(17, 21, 20)`.

Gemessen: Startseite, Planen, Meine Reisen, Entdecken, Einreise, Datenquellen, Login, Register, Impressum, Datenschutz, AGB, Reiseübersicht, Reiseplan, Organisieren, Vorbereitung, Reise-Einreise, Konto-Auditflächen, Merklisten-Loginweg, Admin-Login.

Ohne Sitzung leiten `/account/**` auf `/login?next=…` um. Die Login-Fläche trägt denselben hellen Canvas. Die angemeldete Konto-Chrome ist über die lokalen Audit-Seiten `/ui-audit/account`, `/ui-audit/account-settings-security`, `/ui-audit/account-travellers` und `/ui-audit/meine-reisen` gemessen.

Seitenwechsel Start → Meine Reisen/Reise und Übersicht → Organisieren behalten denselben Canvas. Nach dem Laden weicht keine der 24 Hintergrundproben vom Sollwert ab.

## Weitere lokale Checks

- `lint`: 0 errors
- `typecheck`: PASS
- `build`: PASS
- `check:dead`, `check:exports`, `check:deps`, `check:api-schutz`, `check:schema-bezug`, `check:operating-mode`: PASS
- `lib/ui/fehlerseite-stil.test.ts`: PASS, Testdatei unverändert
- `lib/pwa/installierbarkeit.test.ts`: PASS
- `lib/ui/white-mint-home-workspace-1/palette.test.ts`: PASS
- `lib/ui/white-mint-home-workspace-1/browser.test.ts`: 15/15 PASS
- `lib/ui/auswahlfeld-kontrast.test.ts`: PASS
- `lib/trips/ux-u1c-route-design-alignment-1/workspace-browser.test.ts`: PASS

## DESIGN_SYSTEM.md und `lib/home/beispielreise.ts`

Die optionale Bereinigung der Referenz auf `lib/home/beispielreise.ts` wurde nicht vorgenommen. Auf diesem Branch existiert die Datei noch und wird von der Startseite, `components/home/HomeReiseBeispiel.tsx` und `lib/seo/final-homepage.test.ts` verwendet. PR #1396 ist nicht gemerged.

Kein Ready, kein Merge, kein Deploy, keine DB-Änderung, CHF 0.
