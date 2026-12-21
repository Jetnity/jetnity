/**
 * Gerenderte Fokuskontur gegen den schwebenden «Nach oben»-Knopf.
 * Elementbox oder Mittelpunkt allein reichen nicht: geprüft werden Kanten
 * und Rundungen der sichtbaren Kontur.
 * Die Funktion läuft per page.evaluate im Browser und darf keine äusseren
 * Helfer oder Modulimporte schliessen.
 */

export type KonturMessung = {
  aktivText: string
  aktivTag: string
  pfeilSichtbar: boolean
  pfeilOpacity: number
  pfeilVisibility: string
  pfeilTransition: string
  trefferPfeil: number
  punkteGeprueft: number
  boxUeberdeckt: boolean
  ringNurUeberdeckt: boolean
  extra: number
  aktivUnveraendert?: boolean
}

export function konturGegenPfeilMessen(): KonturMessung {
  const knopf = document.querySelector('[data-back-to-top]')
  const aktiv = document.activeElement
  if (!(knopf instanceof HTMLElement) || !(aktiv instanceof HTMLElement)) {
    return {
      aktivText: '',
      aktivTag: aktiv?.nodeName ?? '',
      pfeilSichtbar: false,
      pfeilOpacity: 0,
      pfeilVisibility: 'missing',
      pfeilTransition: '',
      trefferPfeil: 0,
      punkteGeprueft: 0,
      boxUeberdeckt: false,
      ringNurUeberdeckt: false,
      extra: 0,
    }
  }

  const ks = getComputedStyle(knopf)
  const kr = knopf.getBoundingClientRect()
  const ar = aktiv.getBoundingClientRect()
  const as = getComputedStyle(aktiv)
  let extra = 0
  if (as.outlineStyle && as.outlineStyle !== 'none' && as.outlineStyle !== 'hidden') {
    extra = Math.max(extra, (parseFloat(as.outlineWidth) || 0) + (parseFloat(as.outlineOffset) || 0))
  }
  if (as.boxShadow && as.boxShadow !== 'none') {
    const teile: string[] = []
    let aktuell = ''
    let tiefe = 0
    for (const zeichen of as.boxShadow) {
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
    for (const teil of teile) {
      if (/\binset\b/.test(teil)) continue
      const pixel = [...teil.matchAll(/(-?\d+(?:\.\d+)?)px/g)].map((m) => Number(m[1]))
      if (pixel.length < 2) continue
      const ox = pixel[0] ?? 0
      const oy = pixel[1] ?? 0
      const blur = pixel[2] ?? 0
      const spread = pixel[3] ?? 0
      extra = Math.max(extra, Math.abs(ox) + blur + spread, Math.abs(oy) + blur + spread)
    }
  }
  extra = Math.max(0, extra)

  const left = ar.left - extra
  const top = ar.top - extra
  const right = ar.right + extra
  const bottom = ar.bottom + extra
  const radius = Math.max(
    parseFloat(as.borderTopLeftRadius) || 0,
    parseFloat(as.borderTopRightRadius) || 0,
    parseFloat(as.borderBottomRightRadius) || 0,
    parseFloat(as.borderBottomLeftRadius) || 0,
  ) + extra

  const punkte: Array<[number, number]> = []
  const schritt = 1
  for (let x = left + radius; x <= right - radius; x += schritt) {
    punkte.push([x, top], [x, bottom])
  }
  for (let y = top + radius; y <= bottom - radius; y += schritt) {
    punkte.push([left, y], [right, y])
  }
  const ecken: Array<[number, number, number, number]> = [
    [left + radius, top + radius, Math.PI, 1.5 * Math.PI],
    [right - radius, top + radius, 1.5 * Math.PI, 2 * Math.PI],
    [right - radius, bottom - radius, 0, 0.5 * Math.PI],
    [left + radius, bottom - radius, 0.5 * Math.PI, Math.PI],
  ]
  for (const [cx, cy, a0, a1] of ecken) {
    const umfang = Math.max(8, Math.round((radius * Math.PI) / 2))
    for (let i = 0; i <= umfang; i += 1) {
      const a = a0 + ((a1 - a0) * i) / umfang
      punkte.push([cx + Math.cos(a) * radius, cy + Math.sin(a) * radius])
    }
  }

  let trefferPfeil = 0
  let punkteGeprueft = 0
  for (const [x, y] of punkte) {
    if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) continue
    punkteGeprueft += 1
    const el = document.elementFromPoint(x, y)
    if (el && (el === knopf || knopf.contains(el))) trefferPfeil += 1
  }

  const boxUeberdeckt = !(ar.right < kr.left || ar.left > kr.right || ar.bottom < kr.top || ar.top > kr.bottom)
  const ringUeberdeckt = !(right < kr.left || left > kr.right || bottom < kr.top || top > kr.bottom)
  return {
    aktivText: (aktiv.innerText || aktiv.getAttribute('aria-label') || '').trim().slice(0, 120),
    aktivTag: aktiv.tagName,
    pfeilSichtbar: ks.visibility !== 'hidden' && Number(ks.opacity) > 0.05 && kr.width > 0,
    pfeilOpacity: Number(ks.opacity),
    pfeilVisibility: ks.visibility,
    pfeilTransition: ks.transition,
    trefferPfeil,
    punkteGeprueft,
    boxUeberdeckt,
    ringNurUeberdeckt: ringUeberdeckt && !boxUeberdeckt,
    extra,
  }
}
