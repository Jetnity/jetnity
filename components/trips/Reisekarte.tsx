// components/trips/Reisekarte.tsx
//
// Eine Reise in «Meine Reisen»: Bild oder Motiv, darunter Titel, Zeitraum, Weg und
// Stand. Gastreise und Reise im Konto benutzen dieselbe Karte. Es gibt genau einen
// Link, und er spannt sich über die ganze Karte; das ⓘ des Fotos und die Optionen
// liegen als Geschwister darüber, nie darin.
//
// Der Stand auf dem Bild braucht den Kalendertag des Geräts. Solange `heute` fehlt,
// steht dort nichts, statt etwas zu behaupten.

import type { ReactNode } from 'react'
import type { Route } from 'next'
import Link from 'next/link'

import Reisefoto from '@/components/trips/organisieren/Reisefoto'
import { StadtbildNachweis } from '@/components/trips/organisieren/Stadtbild'
import { reisezeitraumAnzeigen } from '@/lib/trips/datum-anzeige'
import { reiseStand } from '@/lib/trips/my-trips-premium-hub-ux-1'
import { reiseWeg } from '@/lib/trips/reise-orte'
import { reiseTitelAnzeigen } from '@/lib/trips/reisetitel'
import { motivVariante } from '@/lib/ui/motiv-variante'
import { cn } from '@/lib/utils'
import type { TripSummary } from '@/types/trips'

export default function Reisekarte({
  reise,
  heute,
  breit = false,
  knopf,
  optionen,
}: {
  reise: TripSummary
  heute: string | null
  /** Eine einzelne Reise nimmt die ganze Breite: Bild links, Text rechts. */
  breit?: boolean
  /** Beschriftung der Hauptaktion. Dann trägt der Knopf den Link und nicht der Titel. */
  knopf?: string
  /** Aktionen zur Reise, über dem Bild oben rechts. */
  optionen?: ReactNode
}) {
  const titel = reiseTitelAnzeigen(reise)
  const href = `/reisen/${reise.id}` as Route
  const ziel = [...reise.stages].sort((a, b) => a.position - b.position)[0]
  const stand = reiseStand(reise, heute)
  const weg = reiseWeg(reise, titel)
  const eintraege = reise.itemCount === 0 ? 'noch nichts geplant' : `${reise.itemCount} ${reise.itemCount === 1 ? 'Eintrag' : 'Einträge'} im Plan`

  return (
    <article
      data-motiv={motivVariante(reise.id)}
      data-reisekarte={breit ? 'breit' : 'hoch'}
      className={cn(
        'reisekarte relative flex h-full min-w-0 flex-col rounded-card border border-border bg-card hover:border-input',
        breit && 'sm:flex-row',
      )}
    >
      <div data-reisekarte-bild="" className={cn('relative min-h-[7rem] w-full shrink-0', breit ? 'aspect-[16/9] sm:aspect-auto sm:min-h-72 sm:w-1/2' : 'aspect-[16/10]')}>
        <span className={cn(
          'absolute inset-0 overflow-hidden rounded-t-[1.1875rem] bg-muted [&>img]:h-full [&>img]:w-full [&>img]:object-cover',
          breit && 'sm:rounded-l-[1.1875rem] sm:rounded-tr-none',
        )}>
          <Reisefoto ziel={ziel} breite={breit ? 960 : 720} hoehe={breit ? 600 : 450} groesse={breit ? 'gross' : 'klein'} />
        </span>
        {stand ? (
          <span className="absolute left-3 top-3 max-w-[calc(100%-4.5rem)] rounded-full bg-card px-3 py-1 text-xs font-semibold text-foreground shadow-card">{stand}</span>
        ) : null}
        <StadtbildNachweis ziel={ziel} ecke="unten-rechts" richtung="oben" groesse={breit ? 'gross' : 'klein'} />
      </div>
      <div className={cn('flex min-w-0 flex-1 flex-col gap-0.5 p-4 sm:p-5', breit && 'justify-center sm:p-8')}>
        <h3 className={cn('min-w-0 text-foreground [overflow-wrap:anywhere]', breit ? 'text-title' : 'text-subtitle')}>
          {knopf ? titel : <Link href={href} data-reisekarte-link className="after:absolute after:inset-0 after:z-[1] after:rounded-card">{titel}</Link>}
        </h3>
        <p className="text-meta text-muted-foreground">{reisezeitraumAnzeigen(reise.startDate, reise.endDate) ?? 'Zeitraum noch offen'}</p>
        {weg ? <p className="text-meta text-muted-foreground [overflow-wrap:anywhere]">{weg}</p> : null}
        <p className="text-meta text-muted-foreground">{reise.travellers} {reise.travellers === 1 ? 'Person' : 'Personen'} · {eintraege}</p>
        {knopf ? (
          <Link
            href={href}
            data-reisekarte-link
            data-gast-fokus="weiter"
            className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground after:absolute after:inset-0 after:z-[1] after:rounded-card hover:bg-primary/90 sm:w-fit"
          >
            {knopf}
          </Link>
        ) : null}
      </div>
      {optionen}
    </article>
  )
}
