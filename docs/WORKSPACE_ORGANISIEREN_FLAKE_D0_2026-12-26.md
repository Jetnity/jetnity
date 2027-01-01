# ORGANISIEREN-FLAKE-D0 — Diagnosebericht

Stand: 26.12.2026  
Auftrag: TL-Diagnoseauftrag ORGANISIEREN-FLAKE-D0 aus «Jetnity Arbeitsplan Update 14»  
Basis: `main` `7dc3279fc2476d8f7c03f60fc3eac7406bdf8815`  
Branch: `diagnose/organisieren-flake-d0-20261226`  
Schreibkorridor: `scripts/organisieren-flake-d0/**`, dieses Dokument  
Unverändert: `lib/trips/organisieren/bedienung.browser.test.ts` (Blob `970ad8f1b69595064c0a21e53a35f674057ef437`), `components/trips/organisieren/suchleiste/Suchpopover.tsx` (Blob `21d0598b0f9220b9ce8a56f9b536df1f1017d909`), gesamter Produktcode  
Kein Ready, kein Merge, kein Deploy, CHF 0.

## Befund

**Klassifikation: A — Test-Zustellung des zweiten Playwright-Klicks.**

Der Originaltest verliert intermittierend genau einen Zählerschritt. Die Stay22-Adresse übernimmt den tatsächlich erreichten Stand. In der instrumentierten Spur kam der fehlende Schritt nicht als zweites `pointerdown`/`pointerup`/`click` an der Taste «Kinder hinzufügen» an. Die Produktoberfläche hat den empfangenen einen Klick korrekt gezählt.

Das ist nicht derselbe Mechanismus wie der echte UI-Bug in PR #1387. Dort lasen zwei angekommene Klicks denselben alten Zählerstand. Hier fehlt das zweite Klickereignis an der Taste.

Empfehlung an den Technical Lead: enger Test-Fix F1, Originalzusicherungen unverändert. STOP vor Ready/Merge.

## CI-Ausgangslage, korrigiert

Beide genannten PRs scheiterten in demselben Testfall, aber nicht an derselben Zusicherung.

| PR | Head | Lauf | Stelle | Erwartet | Erhalten |
| --- | --- | --- | --- | --- | --- |
| #1399 | `c1f21fe79c1afa708d8ca2306a6fda6b31166abb` | CI 51996346783 Versuch 1, 19:43:12Z | `bedienung.browser.test.ts:321` | `['3','0','2']` | `['3','1','2']` |
| #1401 | `289cde8c2e0f732cdd26f9a76f4d926d8d0c9d4d` | CI 52002206040, 20:35:32Z | `bedienung.browser.test.ts:318` | `['3','2','2']` | `['2','2','2']` |

#1399: nach zweimal «Kinder verringern» blieb Kinder `1` statt `0`.  
#1401: nach zweimal «Erwachsene hinzufügen» blieb Erwachsene `2` statt `3`. Der Auftragstext nannte für beide PRs die Null-Zusicherung; das Log von #1401 zeigt die frühere Zusicherung auf `['3','2','2']`.

Beide Bilder sind ein verlorener Schritt in `druecken(..., 2)`:

```149:150:lib/trips/organisieren/bedienung.browser.test.ts
const druecken = async (fenster: Locator, name: string, mal = 1) => { for (let i = 0; i < mal; i += 1) await taste(fenster, name).click({ force: true }) }
const stand = (fenster: Locator) => fenster.locator('output').allInnerTexts()
```

`force: true` umgeht die Playwright-Aktionsprüfung. Zwischen den zwei Klicks liest der Test den Zähler nicht.

## Reproduktion auf der unveränderten Basis

Umgebung: Node `v22.24.0`, Playwright `1.55.0`, Chromium, 4 Kerne. Originaltest unverändert, nur der Fall «chromium: Unterkunft trennt offen, null und Anzahl bis zur Stay22-Adresse».

### Isolierte Originalläufe

Pflicht: mindestens 20. Ausgeführt: 40.

| Serie | Datei | Fehlgeschlagen | Bestanden |
| --- | --- | --- | --- |
| 1 | `scripts/organisieren-flake-d0/ergebnisse/isoliert-20.json` | 2/20 | 18/20 |
| 2 | `scripts/organisieren-flake-d0/ergebnisse/isoliert-20b.json` | 5/20 | 15/20 |
| Summe | | **7/40** | 33/40 |

Alle 7 Fehlschläge lokal: Zeile 318, erwartet `['3','2','2']`, erhalten `['3','1','2']`. Ein Kinder-Plus-Schritt fehlte. Fehlgeschlagene Läufe endeten nach etwa 12 s, bestandene nach etwa 17 s, weil der Rest des Falls nicht mehr lief.

### Läufe unter Parallellast

Pflicht: mindestens 8. Last: 4 CPU-Schleifen plus ein dauernd wiederholter paralleler Originallauf desselben Falls.

Datei: `scripts/organisieren-flake-d0/ergebnisse/last-8.json`  
Ergebnis: **2/8 fehlgeschlagen**, 6/8 bestanden.

Beide Fehlschläge: Zeile 318, erwartet `['3','2','2']`, erhalten `['2','2','2']`. Ein Erwachsenen-Plus-Schritt fehlte. Das ist dasselbe Bild wie CI #1401.

Ein früherer Lastversuch ohne gehaltene Browser-Parallellast ist nicht Teil dieser Quote.

## Spur: Timing, DOM, Ereignis

Skript: `scripts/organisieren-flake-d0/spur.ts`  
Es wiederholt dieselbe Sequenz wie der Originaltest, lässt Produktcode und Originaltest unverändert und zählt `pointerdown`, `pointerup` und `click` per Capture-Listener.

### Native Doppelklicks

`HTMLElement.click()` zweimal synchron, Erwachsene plus und Kinder minus: in den gültigen Spuren ohne Schrittverlust. Der Zähler selbst kann zwei unmittelbar folgende Klicks abbilden. Das passt zum Ref-Schutz in `Zaehler` nach #1387.

### Playwright-Kette wie `druecken`

`scripts/organisieren-flake-d0/ergebnisse/spur-pointer-40.json`: 40 Läufe, **1 Fehlschlag**.

Lauf 27:

- Zähler nach der Plus-Kette: `['3','1','2']` statt `['3','2','2']`
- Stay22-Adresse: `children=1`
- «Erwachsene hinzufügen»: 2 Klickereignisse, Stand 3
- «Kinder hinzufügen»: **`pointerdown=1`, `pointerup=1`, `click=1`**
- Zielspur: `…`, `Kinder hinzufügen`, `Zimmer hinzufügen` — der zweite Kinder-Plus-Klick fehlt
- Native Kontrolle im selben Lauf: 2/2

`scripts/organisieren-flake-d0/ergebnisse/spur-originalkette-40.json`: ebenfalls 1/40, wieder `Kinder hinzufügen` mit nur einem Klickereignis und Adresse `['3','1','2']`.

Der Zähler und die Suche zeigen denselben Stand. Es gibt keine Abweichung zwischen sichtbarer Zahl und Stay22-Parameter. Ein stale Iframe der vorherigen Suche `['1','0','1']` erklärt `['3','1','2']` nicht: Erwachsene und Zimmer sind bereits die neuen Werte.

## Produktcode, gelesen nicht geändert

`Zaehler` merkt den Stand in einem Ref, damit zwei rasche Klicks nicht denselben alten Wert lesen:

```96:115:components/trips/organisieren/suchleiste/Suchpopover.tsx
  const aktuell = useRef(wert)
  useLayoutEffect(() => { aktuell.current = wert }, [wert])
  const nullWaehlbar = wert === null && min === 0
  const weniger = nullWaehlbar || (wert !== null && wert > min)
  const mehr = wert === null || wert < max
  // Zwei rasche Klicks dürfen nicht denselben alten Stand lesen. Sonst zählt der zweite Klick nicht.
  const schritt = (richtung: 1 | -1) => {
    const jetzt = aktuell.current
    if (richtung < 0) {
      if (!(jetzt === null && min === 0) && !(jetzt !== null && jetzt > min)) return
      const next = jetzt === null ? 0 : jetzt - 1
      aktuell.current = next
      setzen(next)
      return
    }
    if (!(jetzt === null || jetzt < max)) return
    const next = jetzt === null ? Math.max(1, min) : jetzt + 1
    aktuell.current = next
    setzen(next)
  }
```

`Hotelsuche.belegungAendern` schreibt den vom Zähler gelieferten Absolutwert. Ein angekommener zweiter Klick mit Wert `2` bzw. `0` ginge nicht verloren, nur weil der Elternstand noch alt ist.

#1387 hatte den Stale-State-Fehler. Der jetzige Fehlschlag tritt auf, obwohl dieser Schutz im Baum ist, und die Spur zeigt ein fehlendes zweites DOM-Ereignis.

## Abgrenzung A / B / C

| Klasse | Urteil | Begründung |
| --- | --- | --- |
| A Test-Zustellung | **gewählt** | Originaltest reproduziert lokal 7/40 isoliert und 2/8 unter Last. Die Spur sieht bei Fehlschlag nur ein Pointer/Click-Ereignis an der Taste. Native Doppelklicks und Läufe mit zwei angekommenen Klicks zählen korrekt. |
| B UI-/State-Bug | nicht gewählt | Kein Beleg, dass zwei angekommene Klicks nur einen Schritt erzeugen. Suche und sichtbarer Zähler stimmen überein. |
| C unklar | nicht gewählt | Mechanismus und Stelle sind belegt. Offen bleibt nur, auf welches unbeschriftete Ziel der zweite Playwright-Klick in Lauf 27 fiel; die Taste selbst hat ihn nicht erhalten. |

Ein enger F1-Fix gehört in den Originaltest: nach dem ersten `druecken`-Klick den Zähler-Output auf den Zwischenstand lesen, danach den zweiten Klick. Die Zusicherungen `['3','2','2']` und `['3','0','2']` bleiben. Keine Extra-Sleeps, keine Mehrfachakzeptanz.

Ob rasche echte Doppelklicks die Taste ebenfalls verfehlen können, ist mit dieser Diagnose nicht als Nutzerfehler belegt. Native `click()`-Paare waren stabil. Eine Produktänderung braucht einen eigenen Nachweis und TL-Freigabe.

## Unverändert gelassen

- Originaltest und Produktcode
- CI, `package.json`, `docs/ACTIVE_WORK_STATUS.md` (ausserhalb des Schreibkorridors)
- PR #487, Production, Provider, Secrets

## Reproduktion

Siehe `scripts/organisieren-flake-d0/README.md`.

## STOP

Diagnose abgeschlossen. Kein Test-Fix, kein Produkt-Fix. Nächster Schritt: Technical-Lead-Entscheid über F1 oder HOLD.
