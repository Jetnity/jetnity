import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

// Premium-Redesign PR A, Work-Nachtest 27.11.2026: Der Filter «Alle» (hell) stand mit 1,82 : 1 auf dunkelgrüner Fläche,
// weil die Themenabbildung der Shell (white-mint.css) `text-ink-700` in der hellen Shell umfärbt und gegen die
// Zustandsvariante `aria-pressed:text-white` gewinnt, während `bg-brand-800` stehen blieb. Diese Tests halten fest:
//   1. Auswahlfelder tragen ihr Farbpaar aus der zentralen Klasse `.jet-wahl`, nicht aus Paletten-Utilities mit Zustandsvariante.
//   2. Die Farbpaare der zentralen Klasse erreichen in beiden Themen 4,5 : 1 (Text) und die Kontur 3 : 1.
//   3. Die Auswahl zeigt mehr als Farbe (Häkchen) und bleibt im Kontrastmodus sichtbar.

const lesen = (pfad: string) => readFileSync(pfad, 'utf8')
const globals = lesen('styles/globals.css')
const weissMint = lesen('styles/white-mint.css')
const flaechen = lesen('components/workspace/workspace-surfaces.css')

type Farbe = readonly [number, number, number]

function hex(wert: string): Farbe {
  const m = wert.trim().match(/^#([0-9a-f]{6})$/i)
  assert.ok(m, `Hex-Farbe erwartet: ${wert}`)
  return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) as unknown as Farbe
}

function kanaele(wert: string): Farbe {
  const m = wert.trim().match(/^(\d+)\s+(\d+)\s+(\d+)$/)
  assert.ok(m, `RGB-Kanäle erwartet: ${wert}`)
  return [Number(m[1]), Number(m[2]), Number(m[3])]
}

function leuchtdichte([r, g, b]: Farbe): number {
  const l = [r, g, b].map((k) => {
    const v = k / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]
}

function kontrast(a: Farbe, b: Farbe): number {
  const la = leuchtdichte(a)
  const lb = leuchtdichte(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

function wertAus(quelle: string, name: string): string {
  const m = quelle.match(new RegExp(`${name}:\\s*([^;]+);`))
  assert.ok(m, `Token ${name} fehlt`)
  return m[1].trim()
}

/** Token der Palette (`--jet-…: r g b`) aus globals.css, auch wenn ein semantisches Token darauf zeigt. */
function palette(name: string): Farbe {
  return kanaele(wertAus(globals, `--jet-${name}`))
}

function semantisch(block: string, name: string): Farbe {
  const wert = wertAus(block, name)
  const verweis = wert.match(/^var\(--jet-([a-z0-9-]+)\)$/)
  return verweis ? palette(verweis[1]) : kanaele(wert)
}

function block(quelle: string, kopf: string): string {
  const start = quelle.indexOf(kopf)
  assert.ok(start >= 0, `Block fehlt: ${kopf}`)
  return quelle.slice(start, quelle.indexOf('}', start))
}

/** Die semantischen Kanäle stehen je Darstellung einmal als `--thema-…` und fliessen in `--card`, `--primary` usw. */
const THEMEN = [
  ['hell', block(weissMint, ':root,\n.at-visitor-preview[data-workspace-theme="light"] {')],
  ['dunkel', block(weissMint, 'html[data-workspace-theme="dark"],\n.workspace-shell[data-workspace-theme="dark"],')],
] as const

for (const [name, werte] of THEMEN) {
  test(`Auswahlfeld ${name}: Farbpaare der Klasse .jet-wahl erreichen 4,5 : 1 und die Kontur 3 : 1`, () => {
    const karte = semantisch(werte, '--thema-card')
    const grund = semantisch(werte, '--thema-canvas')
    const gedaempft = semantisch(werte, '--thema-soft')
    const text = semantisch(werte, '--thema-muted')
    const primaer = semantisch(werte, '--thema-primary')
    const primaerText = semantisch(werte, '--thema-primary-ink')
    const kante = hex(wertAus(werte, '--white-mint-control'))
    assert.ok(kontrast(text, karte) >= 4.5, 'ungewählt auf Karte')
    assert.ok(kontrast(text, gedaempft) >= 4.5, 'ungewählt beim Zeigen')
    assert.ok(kontrast(primaerText, primaer) >= 4.5, 'gewählt')
    assert.ok(kontrast(primaer, karte) >= 3, 'gewählte Fläche gegen Karte (nicht nur Farbe)')
    for (const [ort, flaeche] of [['Karte', karte], ['Grund', grund], ['Weich', gedaempft]] as const) {
      assert.ok(kontrast(kante, flaeche) >= 3, `Kontur gegen ${ort}`)
    }
    assert.deepEqual(semantisch(werte, '--thema-control'), [...kante], 'Eingabekontur nimmt die Steuerkante')
  })
}

test('Beide Darstellungen teilen eine Zuordnung: semantische Namen zeigen auf die Themenwerte', () => {
  for (const [ziel, quelle] of [['--card', '--thema-card'], ['--muted', '--thema-soft'], ['--muted-foreground', '--thema-muted'], ['--primary', '--thema-primary'], ['--primary-foreground', '--thema-primary-ink'], ['--input', '--thema-control']]) {
    assert.ok(weissMint.includes(`${ziel}: var(${quelle});`), `${ziel} ← ${quelle}`)
  }
  assert.match(weissMint, /--steuerkante: var\(--white-mint-control\)/)
})

test('Zentrale Klasse .jet-wahl: semantisches Paar je Zustand, Häkchen, Kontrastmodus, keine Paletten-Utilities', () => {
  const klasse = globals.slice(globals.indexOf('.jet-wahl {')).replace(/\/\*[\s\S]*?\*\//g, '')
  assert.match(klasse, /--wahl-text: rgb\(var\(--muted-foreground\)\)/)
  assert.match(klasse, /--wahl-grund: rgb\(var\(--primary\)\)/)
  assert.match(klasse, /--wahl-text: rgb\(var\(--primary-foreground\)\)/)
  assert.match(klasse, /\[aria-pressed="true"\], \[aria-selected="true"\], \[aria-checked="true"\], \[aria-current\]:not\(\[aria-current="false"\]\)\)::before/)
  assert.match(klasse, /border-left: 0\.14em solid currentColor/)
  assert.match(klasse, /@media \(forced-colors: active\)/)
  assert.match(klasse, /--wahl-grund: Highlight/)
  assert.doesNotMatch(klasse, /text-ink-|text-brand-|bg-brand-|bg-white|!important/, 'Regeln ohne Paletten-Utilities und ohne !important')
})

function dateien(ordner: string): string[] {
  const liste: string[] = []
  for (const name of readdirSync(ordner)) {
    const pfad = join(ordner, name)
    if (statSync(pfad).isDirectory()) liste.push(...dateien(pfad))
    else if (pfad.endsWith('.tsx')) liste.push(pfad)
  }
  return liste
}

test('Zustandsvarianten färben nur mit semantischen Tokens, nie mit Paletten-Utilities der Themenabbildung', () => {
  const verboten = /aria-(?:(?:pressed|selected|checked|current)|\[(?:pressed|selected|checked|current)(?:=[a-z]+)?\]):(?:bg|text|border)-(?:white|black|brand|ink|surface|line|citrus|night|danger|red|green|emerald|amber)(?:-|\b)/g
  const treffer: string[] = []
  for (const datei of [...dateien('components'), ...dateien('app')]) {
    const inhalt = lesen(datei)
    for (const m of inhalt.matchAll(verboten)) treffer.push(`${datei}: ${m[0]}`)
  }
  assert.deepEqual(treffer, [], 'Die helle Shell färbt text-brand-/text-ink- um, die dunkle bg-white/bg-surface-: ein Variantenstil wie aria-pressed:text-white verliert dagegen. Auswahlfelder nutzen jet-wahl.')
})

test('Die Auswahlfelder von Meine Reisen, Einreise, Karte und 12Go nutzen die zentrale Klasse', () => {
  for (const datei of [
    'components/trips/MyTripsCollection.tsx',
    'components/readiness/EinreiseLaenderpruefer.tsx',
    'components/trips/reisekarte/ParisKartenSuche.tsx',
    'components/trips/TwelveGoTimetable.tsx',
  ]) {
    assert.match(lesen(datei), /className="jet-wahl[ "]/, datei)
  }
  const sammlung = lesen('components/trips/MyTripsCollection.tsx')
  assert.match(sammlung, /aria-pressed=\{auswahl === eintrag\.wert\}/, 'programmatische Auswahl bleibt')
  assert.match(sammlung, /min-h-11/, 'Mindestgrösse 44 px bleibt')
})

test('Fokus: zweifarbiger Ring in beiden Darstellungen, Reisekopf-Regeln gewinnen gegen die allgemeine Regel', () => {
  assert.match(weissMint, /\[data-white-mint="home"\] :focus-visible,\n\.workspace-shell :where\(a, button, summary, input, select, textarea, \[tabindex\]\):focus-visible \{\s*outline: 2px solid var\(--white-mint-ink\);\s*outline-offset: 2px;\s*box-shadow: 0 0 0 4px var\(--white-mint-focus-halo\);/)
  assert.match(flaechen, /\.workspace-content \.bildnachweis-knopf:focus-visible \{[^}]*outline: 3px solid #e8fa91/)
  assert.doesNotMatch(flaechen, /^\.bildnachweis-knopf:focus-visible/m)
})

test('Hydration: das Attribut auf html genügt, die dunklen Werte hängen nicht an der Shell', () => {
  const kopfzeile = lesen('components/workspace/workspace.css')
  assert.match(kopfzeile, /\.workspace-header\[data-flow="true"\] \{ position: relative; \}/)
  assert.doesNotMatch(kopfzeile, /\.workspace-header\[data-flow="true"\] \{ position: static; \}/)
  assert.match(weissMint, /^html\[data-workspace-theme="dark"\],\n\.workspace-shell\[data-workspace-theme="dark"\],/m)
  // Keine zweite Regelliste: Ausserhalb der Werte gibt es keine Farbregel nur für Dunkel.
  for (const datei of ['components/workspace/workspace.css', 'components/workspace/workspace-surfaces.css', 'components/workspace/workspace-niveau.css']) {
    assert.doesNotMatch(lesen(datei), /data-workspace-theme="dark"[^{]*\{[^}]*(?:color|background)[^:]*:\s*(?:#|rgb)/, datei)
  }
})
