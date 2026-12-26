import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createElement, type ComponentType, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import Planungsfortschritt from '@/components/trips/Planungsfortschritt'
import { scrollVerhalten } from '@/lib/formular/sicht'
import {
  PLANEN_IDEE_ZIEL_ID,
  PLANEN_MANUELL_ZIEL_ID,
  PlanenIdeeZiel,
  PlanenManuellZeiger,
  PlanenManuellZiel,
  PlanenWegWahl,
  planenIdeeZielAnsteuern,
  type PlanenWeg,
} from '@/components/trips/PlanenEinstiegNavigation'

const hier = dirname(fileURLToPath(import.meta.url))

function quelle(relativ: string) {
  return readFileSync(join(hier, relativ), 'utf8')
}

function zwischen(text: string, start: string, ende: string) {
  const von = text.indexOf(start)
  const bis = text.indexOf(ende, von + start.length)
  assert.ok(von >= 0, start)
  assert.ok(bis > von, ende)
  return text.slice(von, bis)
}

describe('Planning Entry premium experience 7 – Wegnavigation', () => {
  test('Ideenziel fokussiert zuerst und scrollt danach, ohne den Hash zu wiederholen', () => {
    const aufrufe: unknown[] = []
    const ziel = {
      focus(options?: FocusOptions) {
        aufrufe.push(['focus', options])
      },
      scrollIntoView(init?: ScrollIntoViewOptions) {
        aufrufe.push(['scroll', init])
      },
    }
    const history = {
      location: { hash: '' },
      replaceState(_data: unknown, _unused: string, url?: string | URL | null) {
        aufrufe.push(['hash', url])
        this.location.hash = String(url)
      },
    }

    assert.equal(planenIdeeZielAnsteuern(ziel, history), true)
    assert.deepEqual(aufrufe, [
      ['focus', { preventScroll: true }],
      ['scroll', { block: 'start', inline: 'nearest', behavior: scrollVerhalten() }],
      ['hash', `#${PLANEN_IDEE_ZIEL_ID}`],
    ])
    assert.equal(planenIdeeZielAnsteuern(ziel, history), true)
    assert.equal(aufrufe.filter((eintrag) => Array.isArray(eintrag) && eintrag[0] === 'hash').length, 1)
  })

  test('ohne Ziel geschieht nichts', () => {
    assert.equal(planenIdeeZielAnsteuern(null), false)
    assert.equal(planenIdeeZielAnsteuern(undefined), false)
  })

  type Eigenschaften<T extends (props: never) => unknown> = Omit<Parameters<T>[0], 'children'> & { children?: never }
  const huelle = <T extends (props: never) => unknown>(typ: T, eigenschaften: Eigenschaften<T>, ...kinder: ReactNode[]) =>
    createElement(typ as unknown as ComponentType<object>, eigenschaften, ...kinder)
  const wege = (start: PlanenWeg, stand: { angemeldet?: boolean; pro?: boolean } = {}) => renderToStaticMarkup(
    huelle(
      PlanenWegWahl,
      { start },
      createElement(PlanenManuellZeiger, { angemeldet: stand.angemeldet ?? false, proVerfuegbar: stand.pro ?? true }),
      huelle(PlanenManuellZiel, {}, 'FORMULAR'),
      huelle(PlanenIdeeZiel, { verfuegbar: stand.pro ?? true }, 'BESCHREIBUNG'),
    ),
  )
  const abschnitt = (html: string, id: string) => html.match(new RegExp(`<section id="${id}"[^>]*>`))?.[0] ?? ''

  test('zwei benannte Wege nebeneinander, «Selbst planen» zuerst, genau einer ist sichtbar', () => {
    const html = wege('manuell')
    const manuell = html.indexOf('<strong class="block text-subtitle text-foreground">Selbst planen</strong>')
    const pro = html.indexOf('<strong class="block text-subtitle text-foreground">Jetnity Pro</strong>')
    assert.ok(manuell > 0 && pro > manuell)
    assert.match(html, /<nav aria-label="Wege zur neuen Reise"/)
    assert.match(html, /<a href="#manuell-planen" aria-current="true"/)
    assert.match(html, /<a href="#reise-beschreiben" class=/)
    assert.doesNotMatch(abschnitt(html, PLANEN_MANUELL_ZIEL_ID), / hidden/)
    assert.match(abschnitt(html, PLANEN_MANUELL_ZIEL_ID), /aria-label="Selbst planen"/)
    assert.match(abschnitt(html, PLANEN_IDEE_ZIEL_ID), /aria-label="Jetnity Pro" hidden=""/)

    const gewechselt = wege('idee')
    assert.match(gewechselt, /<a href="#reise-beschreiben" aria-current="true"/)
    assert.match(abschnitt(gewechselt, PLANEN_MANUELL_ZIEL_ID), / hidden/)
    assert.doesNotMatch(abschnitt(gewechselt, PLANEN_IDEE_ZIEL_ID), / hidden/)
    assert.equal(PLANEN_MANUELL_ZIEL_ID, 'manuell-planen')
    assert.equal(PLANEN_IDEE_ZIEL_ID, 'reise-beschreiben')
  })

  test('«ohne Konto» steht nur bei Gästen, und nur beim Weg, für den es immer gilt', () => {
    assert.match(wege('manuell'), /Kostenlos und ohne Konto\./)
    assert.doesNotMatch(wege('manuell', { angemeldet: true }), /ohne Konto/)
    assert.doesNotMatch(wege('manuell').split('Jetnity Pro</strong>')[1]!.split('</nav>')[0]!, /Konto/)
  })

  test('ohne Modell sagt «Jetnity Pro» das ruhig, zeigt kein Eingabefeld und führt zu «Selbst planen»', () => {
    const html = wege('idee', { pro: false })
    assert.match(html, /Gerade nicht möglich\./)
    assert.match(html, /Jetnity Pro ist gerade nicht möglich<\/h2>/)
    assert.match(html, /Du kannst deine Reise wie gewohnt selbst planen\./)
    assert.match(html, /<button type="button"[^>]*>Selbst planen<\/button>/)
    assert.equal(html.includes('BESCHREIBUNG'), false)
    assert.equal(html.includes('FORMULAR'), true)
    assert.equal(wege('idee').includes('BESCHREIBUNG'), true)
    assert.doesNotMatch(html, /role="alert"|\bKI\b/)
  })

  test('der Server entscheidet über Vorgabe und Verfügbarkeit, die Navigation über nichts davon', () => {
    const helfer = quelle('../../components/trips/PlanenEinstiegNavigation.tsx')
    const page = quelle('../../app/(public)/planen/page.tsx')
    assert.match(page, /const proVerfuegbar = modellZustand\(\)\.aktiv/)
    assert.match(page, /const startWeg = proVerfuegbar && vor\.idee && !vor\.destination && vor\.weitereZiele\.length === 0 \? 'idee' : 'manuell'/)
    assert.match(page, /<PlanenWegWahl start=\{startWeg\}>/)
    assert.match(page, /<PlanenIdeeZiel verfuegbar=\{proVerfuegbar\}>/)
    assert.match(helfer, /scrollVerhalten/)
    for (const verboten of ['vorschlagErzeugen', 'reiseAnlegen', 'gastreiseAnlegen', 'gastreiseAblegen', 'fetch(', 'onSubmit', 'localStorage', 'modellZustand']) {
      assert.equal(helfer.includes(verboten), false, verboten)
    }
    assert.equal(page.includes('localStorage'), false)
    assert.equal(page.includes('vorschlagErzeugen'), false)
  })
})

describe('Planning Entry premium experience 7 – Darstellung ohne Vertragsänderung', () => {
  test('manuelle Felder bleiben vollständig: Ziele, Zeitraum, Reisende, dann freiwillig Budget und Wünsche', () => {
    const planner = quelle('../../components/trips/TripPlanner.tsx')
    const route = zwischen(planner, 'titel="Wohin geht es?"', 'titel="Wann reist du?"')
    const zeit = zwischen(planner, 'titel="Wann reist du?"', 'titel="Wer reist mit?"')
    const leute = zwischen(planner, 'titel="Wer reist mit?"', '<details')
    const mehr = zwischen(planner, '<details', '</details>')

    assert.match(route, /'Reiseziel'/)
    assert.match(route, /label="Abreiseort"/)
    assert.match(route, /Weiteres Ziel hinzufügen/)
    assert.match(route, /ziel-reihenfolge-1-runter/)
    assert.match(route, /ziel-reihenfolge-2-hoch/)
    assert.match(zeit, /feld-start/)
    assert.match(zeit, /feld-ende/)
    assert.match(zeit, /zuordnungZiele\.length >= 2 && zuordnungStand\.reisetage > 0 \? \(\s*<TripStageDayAllocation/)
    assert.match(leute, /<PersonenFeld\s+id="feld-reisende"/)
    assert.match(mehr, /feld-budget/)
    assert.match(mehr, /feld-wuensche/)
    assert.equal((planner.match(/type="submit"/g) ?? []).length, 1)
    assert.match(planner, /'Reise erstellen'/)
    assert.equal(planner.includes('vorschlagErzeugen'), false)
    assert.equal(planner.includes('Sparkles'), false)
    assert.equal(planner.includes('onDrag'), false)
    assert.equal(planner.includes('draggable'), false)
  })

  test('zugeklappte Angaben gehen auf, sobald dort ein Fehler oder übernommener Text steht', () => {
    const planner = quelle('../../components/trips/TripPlanner.tsx')
    assert.match(planner, /useState\(Boolean\(initialIdea\)\)/)
    assert.match(planner, /setTravelWish\(uebernahme\.wunsch\)\s*setMehrOffen\(true\)/)
    assert.match(planner, /if \(sichtbar\.fehler\.budget\) setMehrOffen\(true\)/)
    assert.match(planner, /if \(rest\.budget\) setMehrOffen\(true\)/)
  })

  test('kein zweites Formular daneben: eine Spalte, ein Speichersatz', () => {
    const planner = quelle('../../components/trips/TripPlanner.tsx')
    assert.equal(planner.includes('<aside'), false)
    assert.equal((planner.match(/nur auf diesem Gerät gespeichert/g) ?? []).length, 1)
    assert.equal((planner.match(/in deinem Konto gespeichert/g) ?? []).length, 1)
  })

  test('Beschreiben bleibt der ausdrückliche Vorschlagsweg, und gespeichert wird erst beim Übernehmen', () => {
    const idee = quelle('../../components/trips/Reiseidee.tsx')
    assert.match(idee, /'Vorschlag erstellen'/)
    assert.match(idee, /Du siehst den Vorschlag zuerst\. Gespeichert wird erst, wenn du ihn übernimmst\./)
    assert.match(idee, /aria-label="Beispiel einsetzen"/)
    assert.match(idee, /type="button"/)
    assert.match(idee, /onSubmit=\{erzeugen\}/)
    assert.match(idee, /maxLength=\{VORSCHLAG_GRENZEN\.freitextMaximum\}/)
    assert.match(idee, /<VorschlagVorschau/)
    assert.equal(idee.includes('localStorage.'), false)
    assert.equal(idee.includes('window.localStorage'), false)
  })

  test('das Warten behauptet keine Schritte und keine Prozente', () => {
    const warten = renderToStaticMarkup(createElement(Planungsfortschritt))
    assert.match(warten, /role="status" aria-busy="true"/)
    assert.match(warten, /Das dauert meist weniger als zwei Minuten\./)
    assert.doesNotMatch(warten, /<ol|<li|%|erledigt|Schritt/)
  })

  test('Metadata, Canonical und Robots bleiben am Seitenvertrag', () => {
    const page = quelle('../../app/(public)/planen/page.tsx')
    assert.match(page, /planenRobots/)
    assert.match(page, /kanonischeUrl\('\/planen'\)/)
    assert.match(page, /title: 'Reise planen'/)
    assert.match(page, /description: 'Erstelle deine Reise mit Jetnity\.'/)
    assert.equal(page.includes('canonical: kanonischeUrl(`/planen?'), false)
  })
})
