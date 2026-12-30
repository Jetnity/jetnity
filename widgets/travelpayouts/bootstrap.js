// Public, independent widget document. No Jetnity session, storage or trip graph.
import { jetnityParentOrigin } from './einbettung.js'

const hint = document.getElementById('widget-status')
const query = new URLSearchParams(location.search)
const search = query.get('flightSearch') || ''
const allowed = new Set([
  'flightSearch',
  'origin_airports',
  'destination_airports',
])
const valid =
  /^[A-Z]{3}\d{4}[A-Z]{3}(?:\d{4}|-[A-Z]{3}\d{4})?[wcf]?[1-9][0-9]{0,2}$/.test(
    search,
  ) &&
  query.size === allowed.size &&
  [...query.keys()].every((key) => allowed.has(key)) &&
  ['origin_airports', 'destination_airports'].every((key) =>
    /^(0|0,1)$/.test(query.get(key) || ''),
  )
const parentOrigin = jetnityParentOrigin()
function report(status) {
  if (parentOrigin && window.parent !== window)
    window.parent.postMessage(
      { type: 'jetnity-flight-widget', status },
      parentOrigin,
    )
}

const HOEHE_MIN = 80
const HOEHE_MAX = 20000
let seq = 0
let letzteHoehe = 0
let geplant = 0
let beendet = false
const beobachter = []

function sichtbarUnten(el) {
  const stil = getComputedStyle(el)
  if (stil.position === 'fixed' || stil.display === 'none' || stil.visibility === 'hidden')
    return 0
  const rect = el.getBoundingClientRect()
  if (rect.height <= 0 && rect.width <= 0) return 0
  return rect.bottom + (window.scrollY || 0)
}

function inhaltHoehe() {
  let max = 0
  const merken = (wert) => {
    if (Number.isFinite(wert) && wert > max) max = wert
  }
  const laufen = (wurzel) => {
    if (!wurzel || !wurzel.querySelectorAll) return
    for (const el of wurzel.querySelectorAll('*')) {
      merken(sichtbarUnten(el))
      if (el.shadowRoot) laufen(el.shadowRoot)
    }
  }
  if (document.body) merken(sichtbarUnten(document.body))
  laufen(document)
  const hoehe = Math.ceil(max)
  if (hoehe < HOEHE_MIN) return HOEHE_MIN
  return hoehe
}

function hoeheMelden() {
  if (beendet || !parentOrigin || window.parent === window) return
  const hoehe = inhaltHoehe()
  if (hoehe > HOEHE_MAX) {
    report('fehler')
    stoppen()
    return
  }
  if (hoehe === letzteHoehe) return
  letzteHoehe = hoehe
  seq += 1
  window.parent.postMessage(
    { type: 'jetnity-flight-widget', status: 'hoehe', hoehe, seq },
    parentOrigin,
  )
}

function planen() {
  if (beendet || geplant) return
  geplant = window.setTimeout(() => {
    geplant = 0
    hoeheMelden()
  }, 50)
}

const beobachtet = new WeakSet()

function beobachten(ziel) {
  if (!ziel || ziel.nodeType !== 1 || beobachtet.has(ziel) || typeof ResizeObserver !== 'function')
    return
  const beobachterEintrag = new ResizeObserver(() => planen())
  beobachterEintrag.observe(ziel)
  beobachtet.add(ziel)
  beobachter.push(beobachterEintrag)
}

function schattenBeobachten() {
  const tickets = document.getElementById('tpwl-tickets')
  if (!tickets) return
  beobachten(tickets)
  if (!tickets.shadowRoot) return
  if (!tickets.shadowRoot.__jetnityBeobachtet) {
    const mutation = new MutationObserver(() => {
      schattenBeobachten()
      planen()
    })
    mutation.observe(tickets.shadowRoot, { childList: true, subtree: true, attributes: true })
    tickets.shadowRoot.__jetnityBeobachtet = true
    beobachter.push(mutation)
  }
  for (const el of tickets.shadowRoot.querySelectorAll('*')) beobachten(el)
}

function starten() {
  beobachten(document.documentElement)
  if (document.body) beobachten(document.body)
  schattenBeobachten()
  const mutation = new MutationObserver(() => {
    schattenBeobachten()
    planen()
  })
  mutation.observe(document.documentElement, { childList: true, subtree: true, attributes: true })
  beobachter.push(mutation)
  window.addEventListener('resize', planen)
  window.addEventListener('load', planen)
  planen()
}

function stoppen() {
  if (beendet) return
  beendet = true
  if (geplant) window.clearTimeout(geplant)
  geplant = 0
  for (const eintrag of beobachter) eintrag.disconnect()
  beobachter.length = 0
  window.removeEventListener('resize', planen)
  window.removeEventListener('load', planen)
  window.removeEventListener('pagehide', stoppen)
}

if (!parentOrigin || !valid) {
  hint.textContent = 'Bitte starte eine neue Flugsuche in Jetnity.'
  report('fehler')
} else {
  window.TPWL_CONFIGURATION = { resultsURL: location.origin + '/' }
  const script = document.createElement('script')
  script.type = 'module'
  script.src = 'https://tpwgts.com/wl_web/main.js?wl_id=24468'
  script.addEventListener('load', () => {
    hint.remove()
    report('bereit')
    planen()
  })
  script.addEventListener('error', () => {
    hint.textContent = 'Die Flugsuche konnte nicht geladen werden.'
    report('fehler')
  })
  document.head.append(script)
  window.addEventListener('pagehide', stoppen)
  starten()
}
