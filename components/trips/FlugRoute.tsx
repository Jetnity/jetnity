'use client'

import React from 'react'
import { ChevronDown } from 'lucide-react'

// components/trips/FlugRoute.tsx
//
// Ruhige, progressive Route-Darstellung. Direktflug bleibt bewusst einfach.

import type { RouteAnzeige } from '@/lib/route/anzeige'
import type { RouteFacts, RouteSegment } from '@/lib/route/domain'
import { flugnummerAnzeige, segmentFlugnummer } from '@/lib/trips/flugnummer-segment'
import { punktLesbar, routeAnzeigeAusFacts } from '@/lib/route/anzeige'
import { verbindungNachSegment } from '@/lib/route/verbindung'
import { dauerLesbar } from '@/lib/flights/zeit'
import { datumMitWochentag } from '@/lib/trips/datum-anzeige'
import { cn } from '@/lib/utils'

export default function FlugRoute({
  facts,
  anzeige,
  klasse,
}: {
  facts?: RouteFacts | null
  anzeige?: RouteAnzeige | null
  klasse?: string
}) {
  const sichtbar = anzeige ?? (facts ? routeAnzeigeAusFacts(facts) : null)
  if (!sichtbar) return null
  const umstiege = facts?.connections ?? []
  const segmente = facts?.segments ?? []

  return (
    <div className={cn('min-w-0', klasse)}>
      <p className="text-body font-semibold text-foreground break-words">
        <span className="sr-only">Route </span>
        {sichtbar.kompakt}
      </p>
      {sichtbar.sekundaer ? (
        <p className="mt-1 text-meta text-muted-foreground">{sichtbar.sekundaer}</p>
      ) : null}
      {sichtbar.flughafenwechsel ? (
        <p className="mt-1 text-meta text-muted-foreground">Flughafenwechsel erforderlich</p>
      ) : null}
      {sichtbar.direkt && segmente.length === 1 ? (
        <p className="mt-1 text-meta text-muted-foreground break-words">
          {segmentZeit(segmente[0]!)}
          {flugnummerAnzeige(segmentFlugnummer(segmente[0]!))
            ? ` · ${flugnummerAnzeige(segmentFlugnummer(segmente[0]!))}`
            : ''}
        </p>
      ) : null}
      {!sichtbar.direkt && segmente.length > 0 ? (
        <details className="group mt-1">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-foreground [&::-webkit-details-marker]:hidden">
            Verbindung im Detail<ChevronDown className="h-4 w-4 group-open:rotate-180" aria-hidden="true" />
          </summary>
          <ol className="mb-2 mt-1 grid gap-3" aria-label="Einzelne Flüge">
            {segmente.map((segment, index) => {
              const umstieg = verbindungNachSegment(umstiege, index)
              return (
                <li key={`${segment.origin.airportCode}-${segment.destination.airportCode}-${index}`}>
                  <p className="text-body font-medium text-foreground">
                    Flug {index + 1}: {punktLesbar(segment.origin)} → {punktLesbar(segment.destination)}
                  </p>
                  <p className="text-meta text-muted-foreground">{segmentZeit(segment)}</p>
                  {flugnummerAnzeige(segmentFlugnummer(segment)) ? (
                    <p className="text-meta text-muted-foreground break-words">{flugnummerAnzeige(segmentFlugnummer(segment))}</p>
                  ) : null}
                  {umstieg ? (
                    <p className="mt-1 text-meta text-muted-foreground">
                      Umstieg
                      {umstieg.city || umstieg.airportCode
                        ? ` in ${umstieg.city || umstieg.airportCode}`
                        : ''}
                      {umstieg.durationMinutes !== null
                        ? ` · ${dauerLesbar(umstieg.durationMinutes)}`
                        : ''}
                      {umstieg.airportChange ? ' · Flughafenwechsel' : ''}
                    </p>
                  ) : null}
                </li>
              )
            })}
          </ol>
        </details>
      ) : null}
    </div>
  )
}

function segmentZeit(segment: RouteSegment): string {
  const start = [datumMitWochentag(segment.departureDate), segment.departureTime].filter(Boolean).join(' ')
  const ende = [datumMitWochentag(segment.arrivalDate), segment.arrivalTime].filter(Boolean).join(' ')
  if (start && ende) return `${start} → ${ende}`
  return start || ende || 'Zeiten unbekannt'
}
