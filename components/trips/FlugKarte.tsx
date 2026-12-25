'use client'

// components/trips/FlugKarte.tsx
//
// Eine Flugoption: Airline, Route, Zeiten, Dauer, Stopps, Preis, Jetnity-Gründe.
// Dass noch nichts gebucht ist, sagt der eine Hinweis über der Liste.

import { PreisstandHinweis } from '@/components/trips/LeistungsStatus'

import FlugRoute from '@/components/trips/FlugRoute'
import type { FlugOptionSichtbar } from '@/lib/flights/client-sicht'
import { stoppKurztext } from '@/lib/flights/uebernahme'
import { dauerLesbar } from '@/lib/flights/zeit'
import { routeAnzeigeAusOption } from '@/lib/route/anzeige'
import type { FlughafenReferenzKarte } from '@/lib/route/domain'
import { routeFactsAusItinerary } from '@/lib/route/ableitung'
import { itineraryAusFlugOption } from '@/lib/route/itinerary'
import { betragLesbar } from '@/lib/trips/bezeichnungen'
import { datumMitWochentag } from '@/lib/trips/datum-anzeige'
import { ORGANISIEREN_SEKUNDAER_KLASSE } from '@/lib/trips/organize-premium-experience-6'

const MARKE: Record<string, string> = {
  jetnity: 'Jetnity empfiehlt',
  cheapest: 'Günstigste',
  fastest: 'Schnellste',
}

function beinRoute(option: FlugOptionSichtbar, index: number) {
  const bein = option.legs[index]
  const start = bein?.segments[0]
  const ende = bein?.segments[bein.segments.length - 1]
  if (!start || !ende) return null
  return { start, ende, bein }
}

export default function FlugKarte({
  option,
  refs,
  laeuft,
  onUebernehmen,
}: {
  option: FlugOptionSichtbar
  refs?: FlughafenReferenzKarte
  laeuft: boolean
  onUebernehmen?: () => void
}) {
  const anzeige = routeAnzeigeAusOption(option, refs)
  const itinerary = itineraryAusFlugOption(option, refs)
  const facts = itinerary ? routeFactsAusItinerary(itinerary, option.id) : null

  return (
    <article className="min-w-0 rounded-card border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-1 text-subtitle text-foreground">{option.airlineName}</h3>
        {option.labels.map((marke) => (
          <span key={marke} className="rounded-full bg-muted px-2.5 py-1 text-meta font-semibold text-foreground">{MARKE[marke]}</span>
        ))}
      </div>

      {anzeige ? (
        <div className="mt-4">
          <FlugRoute facts={facts} anzeige={anzeige} />
        </div>
      ) : null}

      <div className="mt-4 grid gap-4">
        {option.legs.map((_, index) => {
          const gelesen = beinRoute(option, index)
          if (!gelesen) return null
          return (
            <div key={`${option.id}-${index}`} className="min-w-0">
              {option.legs.length > 1 && (
                <p className="text-meta font-semibold text-muted-foreground">
                  {index === 0 ? 'Hinflug' : index === 1 ? 'Rückflug' : `Teil ${index + 1}`}
                </p>
              )}
              <div className="mt-1 flex min-w-0 flex-wrap items-baseline justify-between gap-x-3">
                <strong className="text-subtitle text-foreground">
                  {gelesen.start.departureTime}
                  <span className="mx-1 text-body font-normal text-muted-foreground">
                    {gelesen.start.origin}
                  </span>
                </strong>
                <span className="text-meta text-muted-foreground">
                  {dauerLesbar(gelesen.bein.durationMinutes)} · {stoppKurztext({ ...option, stops: gelesen.bein.stops })}
                </span>
                <strong className="text-subtitle text-foreground">
                  {gelesen.ende.arrivalTime}
                  <span className="ml-1 text-body font-normal text-muted-foreground">{gelesen.ende.destination}</span>
                </strong>
              </div>
              <p className="mt-0.5 text-meta text-muted-foreground">
                {datumMitWochentag(gelesen.start.departureDate) ?? 'Abflugdatum noch offen'}
                {gelesen.ende.arrivalDate !== gelesen.start.departureDate
                  ? ` → ${datumMitWochentag(gelesen.ende.arrivalDate) ?? 'Ankunftsdatum noch offen'}`
                  : ''}
              </p>
            </div>
          )
        })}
      </div>

      {option.reasons.length > 0 && (
        <ul className="mt-4 grid gap-1 text-meta text-muted-foreground">
          {option.reasons.map((grund) => <li key={grund}>{grund}</li>)}
        </ul>
      )}

      <div className="mt-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-t border-border pt-4">
        <div className="min-w-0">
          <p className="text-subtitle text-foreground">{betragLesbar(option.priceAmount, option.priceCurrency)}</p>
          <PreisstandHinweis />
        </div>
        {onUebernehmen && (
          <button type="button" onClick={onUebernehmen} disabled={laeuft} className={ORGANISIEREN_SEKUNDAER_KLASSE}>
            In die Reise
          </button>
        )}
      </div>
    </article>
  )
}
