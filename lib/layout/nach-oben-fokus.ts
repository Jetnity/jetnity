/**
 * Kollision des schwebenden «Nach oben»-Knopfs mit einer fremden Fokuskontur.
 *
 * Nur der Arbeitsbereich. Der Knopf tritt nur bei tatsächlicher Überdeckung
 * zurück, nie pauschal bei fremdem Fokus und nie gegen sich selbst.
 * Die fremde Kontrolle bleibt unverändert; gemessen wird die gerenderte Kontur
 * einschliesslich äusserem Ring.
 */

export type FokusRechteck = {
  left: number
  top: number
  right: number
  bottom: number
}

export type FokusStil = {
  outlineStyle: string
  outlineWidth: string
  outlineOffset: string
  boxShadow: string
}

export type FokusKollisionEingabe = {
  imWorkspace: boolean
  knopfSelbstFokussiert: boolean
  fokusVorhanden: boolean
  messbar: boolean
  schneidet: boolean
}

const PIXEL = /^(-?\d+(?:\.\d+)?)px$/

export function pixelWert(wert: string | null | undefined): number {
  if (!wert) return 0
  const treffer = PIXEL.exec(wert.trim())
  return treffer ? Number(treffer[1]) : 0
}

export function rechteckAusdehnen(rechteck: FokusRechteck, extra: number): FokusRechteck {
  const rand = Number.isFinite(extra) ? Math.max(0, extra) : 0
  return {
    left: rechteck.left - rand,
    top: rechteck.top - rand,
    right: rechteck.right + rand,
    bottom: rechteck.bottom + rand,
  }
}

export function rechteckMessbar(rechteck: FokusRechteck | null | undefined): rechteck is FokusRechteck {
  if (!rechteck) return false
  return rechteck.right > rechteck.left && rechteck.bottom > rechteck.top
}

export function rechteckeSchneiden(a: FokusRechteck, b: FokusRechteck): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
}

function schattenTeile(boxShadow: string): string[] {
  const teile: string[] = []
  let aktuell = ''
  let tiefe = 0
  for (const zeichen of boxShadow) {
    if (zeichen === '(') tiefe += 1
    if (zeichen === ')') tiefe = Math.max(0, tiefe - 1)
    if (zeichen === ',' && tiefe === 0) {
      if (aktuell.trim()) teile.push(aktuell.trim())
      aktuell = ''
      continue
    }
    aktuell += zeichen
  }
  if (aktuell.trim()) teile.push(aktuell.trim())
  return teile
}

/** Äusserer Ringschatten, ohne Inset-Ringe. Fehlende Angabe ergibt 0. */
export function aeussererSchattenZusatz(boxShadow: string | null | undefined): number {
  if (!boxShadow || boxShadow === 'none') return 0
  let extra = 0
  for (const teil of schattenTeile(boxShadow)) {
    if (/\binset\b/.test(teil)) continue
    const pixel = [...teil.matchAll(/(-?\d+(?:\.\d+)?)px/g)].map((m) => Number(m[1]))
    if (pixel.length < 2) continue
    const ox = pixel[0] ?? 0
    const oy = pixel[1] ?? 0
    const blur = pixel[2] ?? 0
    const spread = pixel[3] ?? 0
    extra = Math.max(extra, Math.abs(ox) + blur + spread, Math.abs(oy) + blur + spread)
  }
  return Math.max(0, extra)
}

/**
 * Zusätzlicher Aussenrand der sichtbaren Fokuskontur.
 * Ein negativer Outline-Offset liegt innen und vergrössert die Box nicht.
 */
export function fokusZusatzAusStil(stil: FokusStil): number {
  let extra = 0
  if (stil.outlineStyle && stil.outlineStyle !== 'none' && stil.outlineStyle !== 'hidden') {
    extra = Math.max(extra, pixelWert(stil.outlineWidth) + pixelWert(stil.outlineOffset))
  }
  extra = Math.max(extra, aeussererSchattenZusatz(stil.boxShadow))
  return Math.max(0, extra)
}

export function fokusKollisionAktiv(eingabe: FokusKollisionEingabe): boolean {
  if (!eingabe.imWorkspace) return false
  if (eingabe.knopfSelbstFokussiert) return false
  if (!eingabe.fokusVorhanden) return false
  if (!eingabe.messbar) return false
  return eingabe.schneidet
}

export function fokusIstKnopfSelbst(aktiv: EventTarget | null, knopf: Element | null): boolean {
  if (!knopf || !(aktiv instanceof Node)) return false
  return aktiv === knopf || knopf.contains(aktiv)
}

export function fokusIstFremd(aktiv: Element | null): aktiv is HTMLElement {
  if (!(aktiv instanceof HTMLElement)) return false
  if (aktiv === document.body || aktiv === document.documentElement) return false
  if (!aktiv.isConnected) return false
  return true
}

export function fokusKonturRechteck(element: HTMLElement): FokusRechteck | null {
  const box = element.getBoundingClientRect()
  const rechteck = { left: box.left, top: box.top, right: box.right, bottom: box.bottom }
  if (!rechteckMessbar(rechteck)) return null
  const stil = getComputedStyle(element)
  return rechteckAusdehnen(rechteck, fokusZusatzAusStil({
    outlineStyle: stil.outlineStyle,
    outlineWidth: stil.outlineWidth,
    outlineOffset: stil.outlineOffset,
    boxShadow: stil.boxShadow,
  }))
}

export function knopfRechteckLesen(
  knopf: HTMLElement | null,
  letzteLage: FokusRechteck | null,
): FokusRechteck | null {
  if (knopf) {
    const box = knopf.getBoundingClientRect()
    const rechteck = { left: box.left, top: box.top, right: box.right, bottom: box.bottom }
    if (rechteckMessbar(rechteck)) return rechteck
  }
  return rechteckMessbar(letzteLage) ? letzteLage : null
}
