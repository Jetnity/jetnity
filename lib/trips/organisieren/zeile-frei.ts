// Wie weit die erste gespeicherte Zeile über der fixierten Handy-Leiste liegen muss.
// Dieselbe Bedingung wie in WorkspaceTripChrome: unter 360 px, unter 500 px Höhe,
// grosse Schrift oder offene Tastatur steht die Leiste im Fluss und deckt nichts.
// Die Leiste ist dieselbe Menge wie in der Browser-Abnahme: fixierte
// `.workspace-bottom-nav` und `.workspace-cost-bar`.

const ORGANISIEREN_ZEILE_LUFT_PX = 8
const ORGANISIEREN_DOCK = '.workspace-bottom-nav, .workspace-cost-bar'

export type OrganisierenZeileKasten = { readonly top: number; readonly bottom: number }

export function organisierenDockFest(messung: {
  breite: number
  hoehe: number
  schriftPx: number
  tastatur: boolean
}): boolean {
  const fluss = messung.schriftPx >= 24 || messung.breite < 360 || messung.hoehe < 500 || messung.tastatur
  return !fluss && messung.breite < 1024
}

/** Scroll nach unten, damit die Zeile über der Leiste endet. 0, wenn sie schon frei liegt. */
export function organisierenZeileScroll(
  zeile: OrganisierenZeileKasten,
  dockOben: number | null,
  viewportHoehe: number,
): number {
  if (dockOben == null || viewportHoehe <= 0) return 0
  if (zeile.bottom <= 0) return 0
  const ziel = dockOben - ORGANISIEREN_ZEILE_LUFT_PX
  if (zeile.bottom <= ziel && zeile.top < viewportHoehe) return 0
  const hoehe = zeile.bottom - zeile.top
  if (hoehe <= 0) return 0
  if (hoehe > ziel) return Math.max(0, zeile.top - ORGANISIEREN_ZEILE_LUFT_PX)
  return Math.max(0, zeile.bottom - ziel)
}

function dockOben(): number | null {
  const fest = [...document.querySelectorAll(ORGANISIEREN_DOCK)].filter((el) => {
    const kasten = el.getBoundingClientRect()
    return getComputedStyle(el).position === 'fixed' && kasten.height > 0 && kasten.width > 0
  })
  if (fest.length === 0) return null
  return Math.min(...fest.map((el) => el.getBoundingClientRect().top))
}

/**
 * Misst die laufende Leiste und schiebt nur die anfangs verdeckte erste Zeile frei.
 * Die Korrektur endet nach dem ersten Layout, einschliesslich der zwei folgenden
 * Frames. Danach bleibt manuelles Scrollen stehen, auch wenn die Zeile dabei
 * wieder unter die Leiste rutscht.
 */
export function organisierenZeileBeobachten(tab: string): () => void {
  const gesehen = new Set<Element>()
  let zielScroll = -1
  let rahmen = 0
  let anfang = true
  const beobachter = new ResizeObserver(() => { freigeben() })
  const andocken = () => {
    const zeile = document.querySelector(`[data-organisieren-bestand="${tab}"] button.org-bestand-zeile`)
    const bestand = document.querySelector(`[data-organisieren-bestand="${tab}"]`)
    for (const el of [zeile, bestand, document.documentElement, ...document.querySelectorAll(ORGANISIEREN_DOCK)]) {
      if (!(el instanceof Element) || gesehen.has(el)) continue
      gesehen.add(el)
      beobachter.observe(el)
    }
  }
  const freigeben = () => {
    if (!anfang) return
    andocken()
    const schriftPx = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
    const sicht = window.visualViewport
    const tastatur = Boolean(sicht && sicht.height < window.innerHeight * 0.75)
    if (!organisierenDockFest({ breite: window.innerWidth, hoehe: window.innerHeight, schriftPx, tastatur })) return
    const zeile = document.querySelector(`[data-organisieren-bestand="${tab}"] button.org-bestand-zeile`)
    if (!(zeile instanceof HTMLElement)) return
    const kante = dockOben()
    if (kante == null) return
    const kasten = zeile.getBoundingClientRect()
    const delta = organisierenZeileScroll({ top: kasten.top, bottom: kasten.bottom }, kante, window.innerHeight)
    if (delta <= 0) return
    zielScroll = window.scrollY + delta
    window.scrollTo({ top: zielScroll, behavior: 'instant' })
  }
  const nachScroll = () => {
    if (!anfang) return
    if (zielScroll >= 0 && Math.abs(window.scrollY - zielScroll) <= 0.5) return
    freigeben()
  }
  const nachAenderung = () => { freigeben() }
  freigeben()
  const mutation = new MutationObserver(nachAenderung)
  if (document.body) mutation.observe(document.body, { childList: true, subtree: true })
  window.addEventListener('scroll', nachScroll, { passive: true })
  window.addEventListener('resize', nachAenderung)
  window.visualViewport?.addEventListener('resize', nachAenderung)
  const rahmen1 = window.requestAnimationFrame(() => {
    freigeben()
    rahmen = window.requestAnimationFrame(() => {
      freigeben()
      anfang = false
    })
  })
  return () => {
    beobachter.disconnect()
    mutation.disconnect()
    window.removeEventListener('scroll', nachScroll)
    window.removeEventListener('resize', nachAenderung)
    window.visualViewport?.removeEventListener('resize', nachAenderung)
    window.cancelAnimationFrame(rahmen1)
    window.cancelAnimationFrame(rahmen)
  }
}
