import { ArrowRight, ChevronDown } from 'lucide-react'
import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import { datumMitWochentag, etappenZeitraumAnzeigen } from '@/lib/trips/datum-anzeige'
import { tageText } from '@/lib/trips/reiseplan'
import type { ManuelleVorschau } from '@/lib/reiseaenderung/direct/speichern'
import type { Trip, TripStage } from '@/types/trips'

function aufenthalt(stage: TripStage, trip: Trip) {
  const tage = trip.days.filter((d) => d.stageId === stage.id).sort((a, b) => a.dayIndex - b.dayIndex)
  const start = tage[0],
    ende = tage.at(-1)
  return (
    etappenZeitraumAnzeigen(start?.dayDate, ende?.dayDate) ||
    (start && ende
      ? start.id === ende.id
        ? 'Tag ' + start.dayIndex
        : 'Tag ' + start.dayIndex + ' – ' + ende.dayIndex
      : 'Zeitraum offen')
  )
}

export default function StoppVorschau({ vorschau }: { vorschau: ManuelleVorschau }) {
  const { vorher, nachher } = vorschau
  const neu = nachher.stages.find((s) => !vorher.stages.some((alt) => s.id === alt.id))
  if (!neu) return null

  const tage = new Map(nachher.days.map((tag) => [tag.id, tag]))
  const verschobeneTage = vorher.days.filter((tag) => {
    const neu = tage.get(tag.id)
    return neu && (tag.dayDate !== neu.dayDate || tag.dayIndex !== neu.dayIndex)
  })
  const festeEintraege = verschobeneTage
    .flatMap((tag) => tag.items)
    .filter((item) => item.startsOn || item.endsOn)
  const verschobeneEtappen = vorher.stages.flatMap((alt) => {
    const stage = nachher.stages.find((s) => s.id === alt.id)
    if (!stage) return []
    const von = aufenthalt(alt, vorher),
      zu = aufenthalt(stage, nachher)
    return von === zu ? [] : [{ id: stage.id, name: gespeicherteEtappeAnzeigen(stage), von, zu }]
  })
  const ende = (trip: Trip) => trip.endDate ? datumMitWochentag(trip.endDate) : 'Datum offen'
  return (
    <section className="min-w-0 divide-y divide-border rounded-card border border-border bg-card" aria-label="Das ändert sich">
      <div className="p-5">
        <p className="text-meta text-muted-foreground">Neues Ziel</p>
        <p className="text-subtitle text-foreground [overflow-wrap:anywhere]">{gespeicherteEtappeAnzeigen(neu)}</p>
        <p className="mt-0.5 text-body text-foreground">{aufenthalt(neu, nachher)}</p>
      </div>
      {vorher.endDate !== nachher.endDate || vorher.days.length !== nachher.days.length ? (
        <div className="p-5">
          <p className="text-meta text-muted-foreground">Reiseende</p>
          <p className="text-body text-foreground">
            {vorher.endDate !== nachher.endDate ? <><span className="text-muted-foreground">{ende(vorher)}</span> <ArrowRight className="inline h-3.5 w-3.5" aria-label="wird zu" /> <strong className="font-semibold">{ende(nachher)}</strong></> : ende(nachher)}
          </p>
          <p className="text-meta text-muted-foreground">{tageText(nachher.days.length)} statt {vorher.days.length}</p>
        </div>
      ) : null}
      {verschobeneTage.length > 0 ? (
        <details className="group">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 p-5 text-body font-semibold text-foreground [&::-webkit-details-marker]:hidden">
            {verschobeneTage.length === 1 ? 'Ein Tag verschiebt sich' : `${verschobeneTage.length} Tage verschieben sich`}
            <ChevronDown className="h-4 w-4 shrink-0 group-open:rotate-180" aria-hidden="true" />
          </summary>
          <ul className="grid gap-2 px-5 pb-5 text-body text-foreground">
            {verschobeneEtappen.map((s) => <li key={s.id}><strong className="font-semibold">{s.name}</strong>: <span className="text-muted-foreground">{s.von}</span> → {s.zu}</li>)}
            {verschobeneEtappen.length === 0 ? verschobeneTage.map((tag) => <li key={tag.id}>Tag {tag.dayIndex} → Tag {tage.get(tag.id)?.dayIndex}</li>) : null}
          </ul>
        </details>
      ) : null}
      {festeEintraege.length > 0 ? (
        <p className="p-5 text-body text-status-achtung">{festeEintraege.length === 1 ? 'Ein Eintrag behält' : `${festeEintraege.length} Einträge behalten`} das bisherige Datum. Pass es danach im Tag an.</p>
      ) : null}
    </section>
  )
}
