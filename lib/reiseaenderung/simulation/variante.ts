import { aufenthalte } from '@/lib/trips/aufenthalt'
import { reiseLesen, reiseSchema } from '@/lib/trips/schema'
import { kostenbild } from '@/lib/trips/kostenbild'
import { tripAuditV1 } from '@/lib/trips/trip-audit-v1/audit'
import { boundedSnapshot, snapshotProblem } from '@/lib/trips/trip-audit-v1/limits'
import type { Zeitpruefung } from '@/lib/trips/trip-timeline-temporal-review-1'
import type { Trip, TripSource } from '@/types/trips'
import { bedeutung, fingerprint, kanonisch } from '../direct/bestaetigung'
import { manuellSchema } from '../direct/entwurf'
import { manuellVorschau } from '../direct/speichern'
import { items, LIMITS, workAllowed } from '../vergleichsgrenzen'
import { befundVergleich } from './befunde'

const eingabeSchema = manuellSchema.omit({ neuerStopp: true }).strict()
const ablehnen = (meldung: string) => ({ ok: false as const, meldung, feld: 'form' })

/** Called only with the active workspace graph. The variant is never supplied by a caller. */
export function simulierbar(reise: Trip) {
  return !boundedSnapshot(reise) && !snapshotProblem(reise, reise.ohneTag) &&
    items(reise).length <= LIMITS.items && workAllowed(reise, reise) &&
    new Set(reise.days.map(d => d.dayIndex)).size === reise.days.length &&
    new Set(reise.stages.map(s => s.position)).size === reise.stages.length
}

function auswerten(reise: Trip) {
  const kosten = kostenbild(reise)
  const messung: { zeit: Zeitpruefung | null } = { zeit: null }
  const audit = tripAuditV1(reise, reise.ohneTag, { kosten, zeitGeprueft: z => { messung.zeit = z } })
  return { reise, kosten, audit, zeit: messung.zeit, besuche: aufenthalte(reise) }
}

function berichtsseite({ kosten, besuche, audit }: ReturnType<typeof auswerten>) {
  const { evaluation, sections, notChecked, limitReasons, omittedFindings } = audit
  return { kosten, besuche, audit: { evaluation, sections, notChecked, limitReasons, omittedFindings } }
}

export async function varianteAusprobieren(basis: Trip, roh: unknown, seed: string, quelle: TripSource) {
  if (boundedSnapshot(roh)) return ablehnen('Die Eingabe ist ungültig oder zu umfangreich.')
  const input = eingabeSchema.safeParse(roh)
  if (!input.success) return ablehnen('Diese Kombination lässt sich hier nicht ausprobieren.')
  if (!simulierbar(basis)) return ablehnen('Diese Reise ist für den Vergleich zu umfangreich oder enthält widersprüchliche Angaben.')
  const result = await manuellVorschau(basis, input.data, seed, quelle)
  if (!result.ok) return result
  const { nachher } = result.vorschau
  if (nachher.id !== basis.id || nachher.revision !== basis.revision || !simulierbar(nachher) || !workAllowed(basis, nachher))
    return ablehnen('Die Variante lässt sich in diesem Umfang nicht zuverlässig prüfen.')
  // A legacy graph can be normalised by the editor. A metadata-only trial
  // must never silently include those incidental changes.
  const { title, travellers, origin, currency, budgetAmount, pace, interests, travelWish, startDate, duration, stages, verteilung } = input.data
  const vergleichsbasis = quelle === 'guest' ? reiseLesen(basis)! : { ...reiseSchema.parse(basis), dayStageAssignmentMode: basis.dayStageAssignmentMode }
  if (!startDate && duration === undefined && !stages?.length && !verteilung &&
    bedeutung({ ...vergleichsbasis, title: title ?? basis.title, travellers: travellers ?? basis.travellers,
      origin: origin ?? basis.origin, currency: currency ?? basis.currency,
      budgetAmount: budgetAmount ?? basis.budgetAmount,
      pace: pace ?? basis.pace, interests: interests ?? basis.interests, travelWish: travelWish ?? basis.travelWish }) !== bedeutung(nachher))
    return ablehnen('Die vorhandene Reise enthält weitere Abweichungen. Diese Eingabe lässt sich nicht einzeln übernehmen.')
  const a = auswerten(basis), b = auswerten(nachher)
  const differenzen = b.kosten.summen.flatMap(sum => {
    const vorher = a.kosten.summen.find(s => s.waehrung === sum.waehrung)
    if (!vorher || vorher.gesamt === sum.gesamt || a.kosten.ungueltig || b.kosten.ungueltig || a.kosten.mehrdeutig || b.kosten.mehrdeutig) return []
    return [{ waehrung: sum.waehrung, betrag: (Math.round(sum.gesamt * 100) - Math.round(vorher.gesamt * 100)) / 100 }]
  })
  const kontext = (t: Trip) => kanonisch([t.startDate, t.endDate,
    t.days.map(d => [d.stageId, d.dayDate]), t.stages.map(s => [s.id, s.arrivalDate, s.departureDate])])
  const budgetVorher = a.kosten.budget, budgetNachher = b.kosten.budget
  const budgetDifferenz = budgetVorher && budgetNachher && budgetVorher.waehrung === budgetNachher.waehrung
    ? (Math.round(budgetNachher.betrag * 100) - Math.round(budgetVorher.betrag * 100)) / 100 : null
  const bericht = { budgetDifferenz, vorher: berichtsseite(a), nachher: berichtsseite(b),
    preisdifferenzen: differenzen, einreiseNeuPruefen: kontext(basis) !== kontext(nachher),
    begrenzt: [a,b].some(s => s.audit.limitReasons.length > 0 || s.audit.sections.some(x => x.coverage === 'error')),
    befunde: befundVergleich(a,b) }
  const vorschau = { ...result.vorschau, anfrage: { ...result.vorschau.anfrage, basisHash: await fingerprint(bedeutung(basis)) } }
  return { ok: true as const, vorschau, bericht }
}
export type VariantenVergleich = Extract<Awaited<ReturnType<typeof varianteAusprobieren>>, {ok:true}>['bericht']
