import { z } from 'zod'
import { istOrtId, ortPasstZurRolle, type Ort } from '@/lib/places/domain'
import { operationenAnwenden, type KennungFn } from '@/lib/reiseaenderung/anwenden'
import { AENDERUNG_GRENZEN, type Modelloperation } from '@/lib/reiseaenderung/schema'
import { GRENZEN } from '@/lib/trips/schema'
import { TRIP_INTERESTS, TRIP_PACES, type Trip } from '@/types/trips'
import { tageVerteilen } from './verteilung'
import { istManuelleReiseWaehrung, MANUELLE_REISE_WAEHRUNGEN } from './waehrung'

const text = (max: number, mehrzeilig = false) => z.string().min(1, 'Bitte einen Wert eingeben.').max(max)
  .refine(s => s === s.trim() && !(mehrzeilig ? /[\u0000-\u0008\u000b-\u001f\u007f]/ : /[\u0000-\u001f\u007f]/).test(s), 'Bitte Text ohne Rand-Leerzeichen oder Steuerzeichen eingeben.')
const datum = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Bitte ein gültiges Kalenderdatum eingeben.')
  .refine(s => { const d = new Date(`${s}T00:00:00Z`); return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === s }, 'Dieses Datum gibt es nicht.')
const id = z.string().min(1).max(80)
const etappe = z.union([
  z.object({ id, days: z.number().int().min(1).max(GRENZEN.reisetageJeReise) }).strict(),
  z.object({ id, remove: z.literal(true) }).strict(),
])
const stoppRahmen = z.object({
  nachEtappeId: id.nullable(),
  tage: z.number().int().min(1).max(AENDERUNG_GRENZEN.neueEtappenTage),
})
const waehrung = z.enum(MANUELLE_REISE_WAEHRUNGEN, {
  errorMap: () => ({ message: 'Bitte eine der angebotenen Währungen wählen: CHF, EUR, USD oder GBP.' }),
})

export const manuellSchema = z.object({
  title: text(GRENZEN.titel).optional(),
  travellers: z.number().int().min(1, 'Bitte mindestens eine reisende Person angeben.').max(GRENZEN.reisende).optional(),
  origin: text(GRENZEN.ort).optional(),
  currency: waehrung.optional(),
  budgetAmount: z.number().finite().min(0).max(1_000_000)
    .refine(n => Number(n.toFixed(2)) === n, 'Das Budgetziel erlaubt höchstens zwei Nachkommastellen.').optional(),
  pace: z.enum(TRIP_PACES).optional(),
  interests: z.array(z.enum(TRIP_INTERESTS)).max(TRIP_INTERESTS.length)
    .refine(a => new Set(a).size === a.length, 'Interessen dürfen nicht doppelt vorkommen.').optional(),
  travelWish: text(GRENZEN.reisewunsch, true).optional(),
  startDate: datum.optional(),
  duration: z.number().int().min(1, 'Bitte gib mindestens 1 Reisetag ein.').max(GRENZEN.reisetageJeReise).optional(),
  neuerStopp: z.union([
    stoppRahmen.extend({
      name: text(GRENZEN.ort),
      position: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).strict().nullable(),
    }).strict(),
    stoppRahmen.extend({ ortId: z.string().max(80).refine(istOrtId) }).strict(),
  ]).optional(),
  stages: z.array(etappe).max(GRENZEN.etappenJeReise).optional(),
  verteilung: z.array(z.object({ id, days: z.number().int().min(0).max(GRENZEN.reisetageJeReise) }).strict())
    .min(1).max(GRENZEN.etappenJeReise).optional(),
}).strict()
export type ManuellerEntwurf = z.infer<typeof manuellSchema>
export type EntwurfErgebnis =
  | { ok: true; eingabe: ManuellerEntwurf; operationen: Modelloperation[]; nachher: Trip }
  | { ok: false; meldung: string; feld: string }

function operation(art: Modelloperation['art'], felder: Partial<Modelloperation> = {}): Modelloperation {
  return { art, etappeId: null, tagId: null, punktId: null, nachEtappeId: null, nachTagId: null,
    name: null, laendercode: null, titel: null, notiz: null, beginn: null, punktArt: null,
    tageDelta: null, tage: null, reisende: null, budgetziel: null, tempo: null, interessen: null,
    reisewunsch: null, abreiseort: null, startdatum: null, ...felder }
}
const gleich = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const fehler = (meldung: string, feld = 'form'): EntwurfErgebnis => ({ ok: false, meldung, feld })

/**
 * Closed manual subset. Currency is applied only here — never via the KI
 * Modelloperation / JSON schema. No FX; item prices keep their own currencies.
 */
export function manuellerEntwurf(vorher: Trip, roh: unknown, kennung: KennungFn, quelle: 'guest' | 'account' = 'guest', bestaetigterOrt?: Ort): EntwurfErgebnis {
  const parsed = manuellSchema.safeParse(roh)
  if (!parsed.success) return fehler(parsed.error.issues[0]?.message ?? 'Bitte Eingaben prüfen.', String(parsed.error.issues[0]?.path[0] ?? 'form'))
  const v = parsed.data
  const items = [...vorher.days.flatMap(d => d.items), ...vorher.ohneTag]
  if ([vorher.stages, vorher.days, items].some(a => new Set(a.map(x => x.id)).size !== a.length))
    return fehler('Einträge dieser Reise lassen sich nicht eindeutig zuordnen. Bitte lade die Reise neu.')

  const waehrungZiel = v.currency !== undefined && v.currency !== vorher.currency ? v.currency : undefined
  if (waehrungZiel !== undefined) {
    if (!istManuelleReiseWaehrung(waehrungZiel)) {
      return fehler('Bitte eine der angebotenen Währungen wählen: CHF, EUR, USD oder GBP.', 'currency')
    }
    if (vorher.budgetAmount != null && v.budgetAmount === undefined) {
      return fehler(
        'Bei einer Währungsänderung mit bestehendem Budgetziel bitte das Budgetziel unter der neuen Währung ausdrücklich bestätigen. Es wird nicht umgerechnet; Einzelpreise bleiben unverändert.',
        'budgetAmount',
      )
    }
  }

  const ops: Modelloperation[] = [], basic = operation('stammdaten')
  if (v.title !== undefined && v.title !== vorher.title) basic.titel = v.title
  if (v.travellers !== undefined && v.travellers !== vorher.travellers) basic.reisende = v.travellers
  if (v.origin !== undefined && v.origin !== vorher.origin) basic.abreiseort = v.origin
  if (v.budgetAmount !== undefined && v.budgetAmount !== vorher.budgetAmount) basic.budgetziel = v.budgetAmount
  if (v.pace !== undefined && v.pace !== vorher.pace) basic.tempo = v.pace
  if (v.interests !== undefined && !gleich([...v.interests].sort(), [...vorher.interests].sort())) basic.interessen = v.interests
  if (v.travelWish !== undefined && v.travelWish !== vorher.travelWish) basic.reisewunsch = v.travelWish
  if (v.startDate !== undefined && v.startDate !== vorher.startDate) basic.startdatum = v.startDate
  if (Object.entries(basic).some(([key, value]) => key !== 'art' && value !== null)) ops.push(basic)
  if (v.verteilung) {
    if (v.stages?.length || v.neuerStopp || (v.duration !== undefined && v.duration !== vorher.days.length))
      return fehler('Verteile die Tage bitte in einem eigenen Schritt, ohne gleichzeitig die Dauer oder die Ziele zu ändern.', 'verteilung')
    const verteilt = tageVerteilen(vorher, v.verteilung)
    if (!verteilt.ok) return fehler(verteilt.meldung, 'verteilung')
    for (const block of verteilt.bloecke) ops.push(operation('tage_zuordnen', block))
  }
  const stages = v.stages ?? []
  if (new Set(stages.map(s => s.id)).size !== stages.length) return fehler('Eine Etappe wurde mehrfach angegeben.', 'stages')
  if (stages.some(s => !vorher.stages.some(t => t.id === s.id))) return fehler('Eine gewählte Etappe gehört nicht mehr zu dieser Reise.', 'stages')
  if (stages.filter(s => 'remove' in s).length >= vorher.stages.length && stages.length)
    return fehler('Die letzte Etappe lässt sich nicht entfernen.', 'stages')
  let total = vorher.days.length
  // Order comes from the actual graph, never a same-named city or client ordering.
  for (const stage of vorher.stages) {
    const change = stages.find(s => s.id === stage.id)
    if (!change) continue
    const days = vorher.days.filter(d => d.stageId === stage.id).length
    if ('remove' in change) {
      total -= days
      ops.push(operation('etappe_entfernen', { etappeId: stage.id }))
    } else {
      const delta = change.days - days
      if (Math.abs(delta) > AENDERUNG_GRENZEN.tageDelta) return fehler('Eine Etappe kann je Änderung um höchstens 30 Tage verlängert oder verkürzt werden.', 'stages')
      if (delta) { total += delta; ops.push(operation('etappe_dauer', { etappeId: stage.id, tageDelta: delta })) }
    }
  }
  if (v.neuerStopp) {
    const stopp = v.neuerStopp
    if (vorher.stages.length >= GRENZEN.etappenJeReise || total + stopp.tage > GRENZEN.reisetageJeReise)
      return fehler('Die neue Etappe überschreitet die maximale Reiselänge.', 'neuerStopp')
    if (stopp.nachEtappeId && !vorher.stages.some(s => s.id === stopp.nachEtappeId))
      return fehler('Die gewählte vorherige Etappe gehört nicht mehr zur Reise.', 'neuerStopp')
    const felder = { tage: stopp.tage, nachEtappeId: stopp.nachEtappeId }
    if ('ortId' in stopp) {
      if (!bestaetigterOrt || bestaetigterOrt.id !== stopp.ortId || !ortPasstZurRolle(bestaetigterOrt, 'ziel'))
        return fehler('Dieser Ort konnte nicht als Reiseziel bestätigt werden.', 'neuerStopp')
      ops.push(operation('etappe_hinzufuegen', { ...felder, name: bestaetigterOrt.name, katalogOrt: bestaetigterOrt }))
    } else {
      ops.push(operation('etappe_hinzufuegen', { ...felder, name: stopp.name, manuellePosition: stopp.position }))
    }
    total += stopp.tage
  }
  const struktur = !!v.neuerStopp || ops.some(op => op.art === 'etappe_dauer' || op.art === 'etappe_entfernen')
  if (struktur && v.duration !== undefined && v.duration !== total)
    return fehler(`Die Etappen ergeben ${total} ${total === 1 ? 'Tag' : 'Tage'}. Bitte Gesamtdauer und Etappen auf denselben Wert bringen.`, 'duration')
  if (!struktur && v.duration !== undefined && v.duration !== vorher.days.length) {
    const delta = v.duration - vorher.days.length
    if (Math.abs(delta) > AENDERUNG_GRENZEN.tageDelta) return fehler('Die Gesamtdauer kann je Änderung um höchstens 30 Tage verlängert oder verkürzt werden.', 'duration')
    ops.push(operation('dauer_aendern', { tageDelta: delta }))
  }
  if (!ops.length && waehrungZiel === undefined) return fehler('Es gibt noch keine Änderung.')
  if (ops.length > AENDERUNG_GRENZEN.operationen) return fehler('Diese Änderung überschreitet die Grenze von 20 Operationen.')
  const angewandt = ops.length
    ? operationenAnwenden(vorher, ops, kennung)
    : { ok: true as const, reise: vorher }
  if (!angewandt.ok) return fehler(angewandt.fehler.meldung + (vorher.readinessItems?.some(t => t.tripItemId) ? ' Bitte prüfe auch verknüpfte Vorbereitungen; ihre Bezüge werden nicht automatisch entfernt.' : ''))
  // Currency is a manual-only post-pass: never a KI Modelloperation field.
  const nachher = waehrungZiel !== undefined
    ? { ...angewandt.reise, currency: waehrungZiel }
    : angewandt.reise
  const afterItems = [...nachher.days.flatMap(d => d.items), ...nachher.ohneTag]
  if ([nachher.stages, nachher.days, afterItems].some(a => new Set(a.map(x => x.id)).size !== a.length))
    return fehler('Einträge lassen sich nach der Änderung nicht eindeutig zuordnen. Bitte erstelle eine neue Vorschau.')
  // Item prices and their currencies stay untouched; budget number is never FX-converted.
  return {
    ok: true,
    eingabe: v,
    operationen: ops,
    nachher: quelle === 'account' ? { ...nachher, dayStageAssignmentMode: vorher.dayStageAssignmentMode } : nachher,
  }
}

/** Preview and commit create the same IDs. Seed is a validated fresh UUID per proposal. */
export function vorschauKennungen(seed: string): KennungFn {
  let n = 0
  return () => `${seed.slice(0, 24)}${(++n).toString(16).padStart(12, '0')}`
}
