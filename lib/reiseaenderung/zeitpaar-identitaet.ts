import type { Zeitpruefung } from '@/lib/trips/trip-timeline-temporal-review-1'

/** Segmentpositionen sind nur innerhalb eines Reisebestands stabil. */
export function zeitpaarIdentitaet(result: Zeitpruefung) {
  const counts = new Map<string, number>()
  for (const e of result.events) counts.set(e.itemId, (counts.get(e.itemId) ?? 0) + 1)
  const unsafe = new Set(result.events.filter(e => e.subevent !== null || counts.get(e.itemId) !== 1).map(e => e.itemId))
  const grouped = new Map<string, Zeitpruefung['pairs']>()
  for (const pair of result.pairs) {
    const key = JSON.stringify([...pair.itemIds].sort())
    const group = grouped.get(key) ?? []; group.push(pair); grouped.set(key, group)
  }
  return { grouped, unsafe }
}
