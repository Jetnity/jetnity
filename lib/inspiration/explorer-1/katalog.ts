import { INSPIRATION_ZIELE } from '@/lib/places/inspiration'
import { zielHref } from '@/lib/places/auswahl'

export const THEMEN = [
  { id: 'alle', label: 'Alle Themen' },
  { id: 'stadt-kultur', label: 'Stadt & Kultur' },
  { id: 'natur', label: 'Natur' },
  { id: 'strand', label: 'Strand' },
  { id: 'erholung', label: 'Erholung' },
] as const

export type Thema = (typeof THEMEN)[number]['id']
type Ziel = (typeof INSPIRATION_ZIELE)[number]
type Redaktion = { beschreibung: string; themen: readonly Exclude<Thema, 'alle'>[] }
export type EntdeckenZiel = Omit<Ziel, 'idea'> & Redaktion & Readonly<{ idea: string; href: string | null }>

// Redaktionelle Vorschläge, keine Anbieter- oder Ortsbestätigung.
const REDAKTION: Record<Ziel['placeId'], Redaktion> = {
  'geonames:1650535': {
    beschreibung: 'Für alle, die Ausflüge ins Grüne und freie Tage am Meer abwechseln möchten. Plane die Fahrten zwischen den Orten grosszügig ein.',
    themen: ['natur', 'strand', 'erholung'],
  },
  'geonames:2267057': {
    beschreibung: 'Eine Stadt für Tage zu Fuss und mit dem Tram. Lass am Nachmittag Luft im Plan, dann bleibt abends Zeit für ein langes Essen.',
    themen: ['stadt-kultur', 'strand'],
  },
  'geonames:2657915': {
    beschreibung: 'Kurz und erholsam: am Morgen in die Berge, danach Ruhe. Das Dorf ist autofrei, die Anreise gelingt am einfachsten mit der Bahn.',
    themen: ['natur', 'erholung'],
  },
  'geonames:2759794': {
    beschreibung: 'Vieles liegt nah beieinander und lässt sich mit dem Velo verbinden. Ein Haus für Regentage gehört in jeden Plan.',
    themen: ['stadt-kultur'],
  },
}

export const ENTDECKEN_ZIELE: readonly EntdeckenZiel[] = INSPIRATION_ZIELE.map((ziel) => ({
  ...ziel,
  ...REDAKTION[ziel.placeId],
  href: zielHref({ id: ziel.zielId, name: ziel.name }, ziel.idea),
}))

export type EntdeckenZustand = { q: string; thema: Thema }
export const SUCHLAENGE = 120

export function suchtext(wert: string): string {
  return wert.slice(0, SUCHLAENGE)
    .replace(/[\uD800-\uDFFF]/gu, '\uFFFD') // Auch an der Längengrenze wohlgeformt für URLSearchParams.
    .replace(/[\u0000-\u001f\u007f]/g, ' ').trim()
}

/** Wiederholte Werte: erster Wert gewinnt. Unbekanntes Thema: alle. */
export function entdeckerParams(params: Record<string, string | string[] | undefined>): EntdeckenZustand {
  const erster = (wert: string | string[] | undefined) => Array.isArray(wert) ? wert[0] : wert
  const thema = erster(params.thema)
  return {
    q: suchtext(erster(params.q) ?? ''),
    thema: THEMEN.find((eintrag) => eintrag.id === thema)?.id ?? 'alle',
  }
}

export function entdeckerHref(zustand: EntdeckenZustand): string {
  const params = new URLSearchParams()
  const q = suchtext(zustand.q)
  if (q) params.set('q', q)
  if (zustand.thema !== 'alle') params.set('thema', zustand.thema)
  return `/entdecken${params.size ? `?${params.toString()}` : ''}`
}

function vergleich(wert: string): string {
  return wert.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('de').replace(/ß/g, 'ss')
}

export function entdeckerTreffer(zustand: EntdeckenZustand, ziele: readonly EntdeckenZiel[] = ENTDECKEN_ZIELE): EntdeckenZiel[] {
  const woerter = vergleich(suchtext(zustand.q)).split(/\s+/).filter(Boolean)
  return ziele.filter((ziel) => {
    if (zustand.thema !== 'alle' && !ziel.themen.includes(zustand.thema)) return false
    const text = vergleich([
      ziel.name, ziel.country, ziel.beschreibung, ziel.idea,
      ...ziel.themen.map((id) => THEMEN.find((thema) => thema.id === id)?.label ?? ''),
    ].join(' '))
    return woerter.every((wort) => text.includes(wort))
  })
}
