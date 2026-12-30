// Ausschliesslich flüchtige Prüfdaten. Kein Eingabeformat für Trip oder für einen Schreibweg.
import { z } from 'zod'
import { istPosition } from '@/lib/maps/reisekarte'
import { istOrtId } from '@/lib/places/domain'
import { GRENZEN } from '@/lib/trips/schema'

const id = z.string().min(1).max(80).refine(s => s === s.trim() && !/[\u0000-\u001f]/u.test(s))
const ort = id.refine(istOrtId).nullable()
const bezug = z.object({
  quelle: z.enum(['guest', 'account']),
  reiseId: id,
  revision: z.number().int().positive().safe(),
  updatedAt: z.string().datetime({ offset: true }),
  art: z.enum(['stage', 'stay', 'activity', 'note', 'transfer', 'rental_car']),
  id,
  rolle: z.enum(['ort', 'start', 'ziel']),
  tagId: id.nullable(),
  etappeId: id.nullable(),
  etappenOrtId: ort,
  placeId: ort,
  rowVersion: z.string().datetime({ offset: true }).nullable(),
}).strict().refine(b => {
  if (b.art === 'stage') return b.rolle === 'ort' && b.id === b.etappeId &&
    b.tagId === null && b.placeId === b.etappenOrtId && b.rowVersion === null
  if (b.art === 'transfer' || b.art === 'rental_car') return b.rolle !== 'ort'
  return b.rolle === 'ort' && b.placeId === null
})

export type Bezug = z.infer<typeof bezug>

// Die Folge zählt nur für genau diesen Ort innerhalb genau einer Reise.
// Entfernen enthält absichtlich keine alte Position.
const kopf = { format: z.literal(1), bezug, folge: z.number().int().positive().safe() }
const beleg = z.discriminatedUnion('aktion', [
  z.object({ ...kopf, aktion: z.literal('bestaetigt'),
    position: z.object({ lat: z.number(), lng: z.number() }).strict().refine(istPosition),
  }).strict(),
  z.object({ ...kopf, aktion: z.literal('entfernt') }).strict(),
])
export type Beleg = z.infer<typeof beleg>
type Letzter = { beleg: Beleg; konflikt: boolean }

// Kein Schlüssel aus Namen, Index, Datum, Platzierung oder geografischer Nähe.
// Etappe und Eintrag sind verschiedene Namensräume. Ein Typwechsel am Eintrag
// muss die alte Bindung entwerten und darf sie nicht in einem neuen Fach verstecken.
export function schluessel(b: Bezug) {
  return JSON.stringify([b.quelle, b.reiseId, b.art === 'stage' ? 'stage' : 'item', b.id, b.rolle])
}

export function gleicherStand(a: Bezug, b: Bezug) {
  return a.quelle === b.quelle && a.reiseId === b.reiseId && a.art === b.art && a.id === b.id &&
    a.rolle === b.rolle && a.revision === b.revision && a.updatedAt === b.updatedAt && a.tagId === b.tagId &&
    a.etappeId === b.etappeId && a.etappenOrtId === b.etappenOrtId &&
    a.placeId === b.placeId && a.rowVersion === b.rowVersion
}

// Ein vollständiger Prüfsatz je Lesung. Bei einem kaputten Datensatz darf
// insbesondere keine frühere Bestätigung hinter einer Löschung wieder erscheinen.
export function letzteBelege(roh: unknown) {
  const grenze = 4 * (GRENZEN.etappenJeReise + 2 * GRENZEN.punkteJeReise)
  if (!Array.isArray(roh) || roh.length > grenze) return null
  const letzte = new Map<string, Letzter>()
  for (const wert of roh) {
    const gelesen = beleg.safeParse(wert)
    if (!gelesen.success) return null
    const neu = gelesen.data
    const key = schluessel(neu.bezug)
    const alt = letzte.get(key)
    if (!alt || neu.folge > alt.beleg.folge) {
      letzte.set(key, { beleg: neu, konflikt: false })
    } else if (neu.folge === alt.beleg.folge) {
      const a = alt.beleg
      if (!gleicherStand(a.bezug, neu.bezug) || a.aktion !== neu.aktion ||
        (a.aktion === 'bestaetigt' && neu.aktion === 'bestaetigt' &&
          (a.position.lat !== neu.position.lat || a.position.lng !== neu.position.lng))) {
        alt.konflikt = true
      }
    }
  }
  return letzte
}
