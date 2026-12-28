# MERKLISTE-M1A-KABINEN-KOMPATIBILITÄT

Stand: 28. Dezember 2026  
Auftrag: «Jetnity Arbeitsplan Update 15», MERKLISTE-M1A-KABINEN-KOMPATIBILITÄT  
Zustand: `PREPARED_DISABLED`  
Branch: `feat/merkliste-m1a-kabinen-kompatibilitaet-20261228`  
Basis: `21b3c8406ab2b9062063d4e6a90218d9454ee7e8` (Merge von PR #1418, FLUG-INLINE-P1)  
Basis-Tree: `a58634bbe0dd83984b46e580f361ef30523c97f0`  
Basis-Parent: `f74efefcbf091e57f75b03d714c4f80aa3806815`  
Kosten: CHF 0  
Ready/Merge/Deploy: nein

`docs/ACTIVE_WORK_STATUS.md`, `ROADMAP.md` und `DECISIONS.md` bleiben unverändert, weil der Schreibkorridor nur die drei unten genannten Dateien erlaubt. Dieser Bericht ist der persistierte Arbeitsstand dieses Slices.

Grundlage: [MERKLISTE-M1A](WORKSPACE_MERKLISTE_M1A_2026-12-27.md). FLUG-INLINE-P1 hat Travelpayouts bereits auf alle vier kanonischen Kabinen erweitert. Der isolierte Merkliste-Vertrag hat Travelpayouts bisher nur Economy und Business akzeptiert und First Class in `R205` abgelehnt. Dieser Slice korrigiert ausschliesslich diesen Vertrag.

## Ziel

Travelpayouts-Flugsuchen in der Merkliste speichern dieselben kanonischen Kabinen wie die bereits importierte Flugdomäne `FLUG_KABINEN`:

| Kabine | Kanonischer Merkliste-Wert | Travelpayouts-Code |
| --- | --- | --- |
| Economy | `economy` | leer (`""`) |
| Premium Economy | `premium_economy` | `w` |
| Business | `business` | `c` |
| First Class | `first` | `f` |

Die Merkliste speichert nur die kanonischen Werte. Die Provider-Kodierung bleibt im unveränderten Adapter `lib/providers/travelpayouts/suche.ts`. Es gibt keine zweite unabhängige Kabinenliste.

Kein produktiver Verbraucher. Keine UI-Aktivierung. Keine neuen Merkherzen. Keine Kontopersistenz. Keine Änderung produktiver `saved_offers`-Verträge.

## Schreibkorridor

Gegenüber `21b3c8406ab2b9062063d4e6a90218d9454ee7e8` dürfen nur diese Dateien geändert oder angelegt werden:

1. `lib/saved-offers/merkliste-m1-1/vertrag.ts`
2. `lib/saved-offers/merkliste-m1-1/vertrag.test.ts`
3. `docs/WORKSPACE_MERKLISTE_M1A_KABINEN_KOMPATIBILITAET_2026-12-28.md`

Alle übrigen Dateien bleiben unverändert, darunter Fixture, Zustand, Dauerprüfung, historische Hash-Pins, Travelpayouts-Adapter, Booking.com, Stay22, Omio, 12Go und `saved_offers`.

## Vertragskorrektur

`TravelpayoutsKabine` ist jetzt `FlugKabine`. `flugsucheLesen()` prüft Travelpayouts-Kabinen mit derselben `FLUG_KABINEN`-Liste wie Booking.com.

- Kanonische Werte `economy`, `premium_economy`, `business` und `first` werden unverändert übernommen.
- Unbekannte, leere und fehlende Werte sowie rohe Provider-Codes `""`, `"w"`, `"c"`, `"f"` und abweichende Schreibweisen werden abgelehnt.
- Es gibt keine stille Rückstufung auf Economy.
- Booking.com und Travelpayouts bleiben getrennte Suchverträge.
- Identität und Duplikatregel bleiben SHA-256 über die bisherigen kanonischen Felder, inklusive `kabine`.
- `PREPARED_DISABLED` und `kontoPersistenz().geschrieben === false` bleiben bestehen.

## Hash-Nachweis gegen die Ausgangsbasis

Ausgangsbasis `21b3c8406ab2b9062063d4e6a90218d9454ee7e8`, Tree `a58634bbe0dd83984b46e580f361ef30523c97f0`.

### Geänderte Bestandsdateien

| Datei | Basis-Blob | Basis-SHA-256 | Neuer Blob | Neue SHA-256 |
| --- | --- | --- | --- | --- |
| `lib/saved-offers/merkliste-m1-1/vertrag.ts` | `4c7bfdd05e10a433346904e9e7b21c45a5b40eda` | `19f1c57d71b980924213a52641e368da2714ea992fcdcfb14a5d8aa2536c2101` | `8c89848f2a59d8330f9e3f7a71d65f60d88968a3` | `9c442ce3445d8a33b59e8084d15aa1907ed2843b07202f869212314a54718c06` |
| `lib/saved-offers/merkliste-m1-1/vertrag.test.ts` | `7d3262b1d4425d83e714b8ff1902f64456778cfb` | `a2c36526e47afcb399faa437805289226eaf16698bbd858da501d61938d896bc` | `65f5e76d9e2a39b879aa2eed67b4c9fe73e81564` | `bd6e36b2bc53a8f94499d5b7df4959f2bb719557e052fcfbf1d82dafedf1d5ae` |

### Unverändert gegenüber der Ausgangsbasis

| Datei | Blob | SHA-256 |
| --- | --- | --- |
| `lib/saved-offers/merkliste-m1-1/fixture.ts` | `1d006858bdae3badab4d16f35a433119a9b58f0b` | `9b4b5c8a3a1cd294ae484ff456018c4a3ec0b4d0527ba5abe24d8beb860f4edf` |
| `lib/saved-offers/merkliste-m1-1/zustand.ts` | `26bd38d09e29de8f17af32b90d89112174f31415` | `272a32697c0a1f253a8b91deb4b8cf75315a994b45d85b2550de933b0d802338` |
| `lib/flights/domain.ts` | `4e0ef5379664d8c00123fbc461e33b401e38deab` | `7a4c5a3347a2788956aa020d5f49c2f323de2e8eb76779ca044b9302de4084a2` |
| `lib/providers/travelpayouts/suche.ts` | `b1a2a95e3f493c183d67474a584fafcab9f55936` | `087abd27803c67e352ab4ba27eeb37cbf14fe6aec7240be42a1a3cc3a0710da1` |
| `lib/providers/travelpayouts/suche.test.ts` | `990d7db84f2fe849c28f671cc902d1eff8cf6c52` | `cfc5f70fd285ae56c00e876b9a70f4935efc41f23d02880ef5068dd1ed55202f` |
| `lib/trips/organisieren/booking-flug.ts` | `1c26e221df06782a8a82e9bc026cd914911b5340` | `b3adec5331557b66ca430289daf2e11c75cd9839e78937faae35913491d52a81` |
| `lib/trips/organisieren/booking-flug.test.ts` | `7fa9bb23e6ff5b740e7e282e8d681cd286fac26c` | `de46764369093e2d9463cc63885d70f5af90074b929ab8fb5d008184af9f85ac` |
| `components/trips/organisieren/Flugsuche.tsx` | `01454879ab94c8afaffdcefa83e179ce6c4bbcec` | `86ad55a00c8c01e0db59a15010e35e3357656ba1f8ef9e37fbdaf4247c8463f6` |
| `components/trips/organisieren/fluege/Flugergebnisse.tsx` | `2b1212cf37dc2ed0dafc02102f5337af12ee2d4f` | `c807da1d226a01939daf026c33a285b02eda3dd3fe9bea514e2ce8cad0a60322` |
| `scripts/workspace-merkliste-m1a/pruefen.mjs` | `58edf21775afb0c24a71af4a769fd70477fa36c7` | `75961c604175b66aabd7ac76ebbeaa063f96526dd4fd96df077ccea8c8d04e4b` |
| `scripts/workspace-merkliste-m1a/geschuetzte-hashes.json` | `896ebcadee1a07b872765cbb559eb6cbfb101c2c` | `f83d722ba0018d577122b79502359d656a249854806f5ae7db8ed253e0dd0f79` |
| `scripts/workspace-merkliste-m1a/nachweis.json` | `adbcc34e8ad81d72801c375d61e44bb63cdcff4a` | `22e151c4c1f9d26a2aa79a98ef432d6072d378572b2f4cf9476374cd8e6286ab` |
| `docs/WORKSPACE_MERKLISTE_M1A_2026-12-27.md` | `5c3ae2ac6dc0ecd968db1157b7597ba70e713f80` | `20e0af11d2f3d79175f90704f238814f926104777be421d3a8a242b76a4ee443` |
| `lib/saved-offers/contract.ts` | `e08d4217440b24b8637adb0b176813d72f217854` | `066146106c6ab47385c6bfea7f2964bdca69a7f760c144f51707afaae16c3b8d` |
| `lib/saved-offers/actions.ts` | `3436f7f85a7f8f5cd57919a10d8abb304fc1a83c` | `ce951fe645364d425205921962950e115e5933673710a7d78d929b4c7733f5ff` |
| `supabase/migrations/20261113173644_saved_offers.sql` | `667766f5455ff2460f4eb56f04c7a62c84ca9e05` | `280df6e68260d28604963fa196427128a23519bc6d5fb74b0cd9c5e4bdbc6b7d` |

Bestehende Economy- und Business-Identitäten der Fixture `flugsucheZrhBkk`:

- Economy: `2dd52165adfc790f747bdbf8aca6b0c5dd4ec669528ec7763afe9c18a8b6390c`
- Business: `668369f33866563f800b6a3843cbc99bf89b5152636c9dfdd739bba2688e6b58`
- Booking.com Economy: `a40054bf7cdc96e6e6c007b406f8b7d6c3d9396b4ad911b4d09ac221b1f08d75`

## Historische M1A-Pins

Die historische Exact-Head-Prüfung bleibt an die M1A-Basis `5fcda9250def68e5a564f7a0d7e50504d60576ec` gebunden. Drei der 25 historischen Pins unterscheiden sich auf der aktuellen `main` legitim durch den bereits gemergten FLUG-INLINE-P1:

| Datei | Historischer Blob | Aktueller Blob auf der Ausgangsbasis | Historische SHA-256 | Aktuelle SHA-256 |
| --- | --- | --- | --- | --- |
| `lib/providers/travelpayouts/suche.ts` | `e5b970503ad296d244774f4c7ad5da3ea18f99de` | `b1a2a95e3f493c183d67474a584fafcab9f55936` | `498d7d1c83dec060a2f6beacf46fb263f244922888c9e166bc278866325c88ef` | `087abd27803c67e352ab4ba27eeb37cbf14fe6aec7240be42a1a3cc3a0710da1` |
| `components/trips/organisieren/Flugsuche.tsx` | `4b7845721414377aebdb55fdac4691db7acf4b4d` | `01454879ab94c8afaffdcefa83e179ce6c4bbcec` | `73e0c1316fc40ed159d43753402706f31a5604a1fc42b80a476bb45fcd0361aa` | `86ad55a00c8c01e0db59a15010e35e3357656ba1f8ef9e37fbdaf4247c8463f6` |
| `components/trips/organisieren/fluege/Flugergebnisse.tsx` | `4ce293461d642a9db89ee6dd60713f5c0d15f4b2` | `2b1212cf37dc2ed0dafc02102f5337af12ee2d4f` | `d9d4defd47202e9f78fcd3edefc41466d72fdf79fde3808624031706eb62e7a7` | `c807da1d226a01939daf026c33a285b02eda3dd3fe9bea514e2ce8cad0a60322` |

Diese drei Dateien, die historischen Pins, `pruefen.mjs`, `nachweis.json` und die alte Evidence bleiben unverändert. Die Dauerprüfung verlangt keine Pin-Identität und bleibt der reguläre Nachweis.

`node scripts/workspace-merkliste-m1a/pruefen.mjs --historisch` gegen den aktuellen Checkout ist deshalb kein Abnahmekriterium dieses Slices. Zusätzlich zu den drei FLUG-INLINE-P1-Pins meldet der historische Lauf alle späteren Main-Änderungen seit `5fcda9250`, weil M1A bereits gemergt ist.

## Tests

Lokal vor dem Commit, Arbeitsbaum nur mit den zwei Vertragsdateien geändert:

```
node --import tsx --test lib/saved-offers/merkliste-m1-1/vertrag.test.ts
node scripts/workspace-merkliste-m1a/pruefen.mjs
node --import tsx --test lib/providers/travelpayouts/suche.test.ts
node --import tsx --test lib/trips/organisieren/booking-flug.test.ts
node --import ./scripts/server-only-test-register.mjs --import tsx --test lib/saved-offers/contract.test.ts lib/saved-offers/actions.test.ts lib/saved-offers/evidence.test.ts lib/saved-offers/aktivitaet.test.ts lib/saved-offers/plan-actions.test.ts
```

Ergebnis:

- Vertragstests 46/46, davon die bisherigen 36 erhalten
- `R205` akzeptiert First Class und hält Booking.com getrennt
- neue Fälle `K401`–`K410` für Positiv-, Negativ-, Duplikat-, Identitäts- und Re-Validierung
- Dauerprüfung PASS, 0 produktive Verbraucher, `PREPARED_DISABLED`
- Travelpayouts 10/10, Booking.com 4/4, bestehende saved-offers-Unit-Tests 35/35

## Nicht-Ziele

- keine UI, kein Herz, keine Merkliste-Seite
- keine Kontopersistenz, keine Migration, kein RLS
- keine Änderung von `saved_offers`
- keine Provider-Aufrufe
- kein Eingriff in Travelpayouts, Booking.com, Stay22, Omio oder 12Go
- keine Änderung der historischen Hash-Pins oder der alten M1A-Evidence
- kein Ready, kein Merge, kein Deploy

## Offene Punkte

- Kontopersistenz der Merkarten bleibt ein späterer Slice.
- `docs/ACTIVE_WORK_STATUS.md` konnte wegen des Schreibkorridors nicht nachgeführt werden.
- Exact-Head-CI und das SHA-gebundene Evidence-ZIP folgen nach dem Push.

## Nächster Schritt

STOP zur unabhängigen Exact-Head-TL-Abnahme durch «Jetnity Arbeitsplan Update 15».
