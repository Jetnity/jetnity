import { ArrowUpRight, ChevronRight } from 'lucide-react'

import { TRIPCOM_SUCHLINKS, tripComAufenthalte } from '@/lib/providers/tripcom/suche'
import { etappenZeitraumAnzeigen } from '@/lib/trips/datum-anzeige'
import { ORGANISIEREN_FLAECHE_KLASSE, ORGANISIEREN_SEKUNDAER_KLASSE } from '@/lib/trips/organize-premium-experience-6'
import type { Trip } from '@/types/trips'

function zeitraumMitJahr(start: string | null, ende: string | null): string {
  const ankunft = etappenZeitraumAnzeigen(start, start) || 'noch offen'
  const abreise = etappenZeitraumAnzeigen(ende, ende) || 'noch offen'
  return `${ankunft} – ${abreise}`
}

/** Reiner externer Sucheinstieg, ohne Provider-Ressourcen oder Seiteneffekte. */
export default function TripComSuche({ reise, art }: { reise: Trip; art: keyof typeof TRIPCOM_SUCHLINKS }) {
  const hotels = art === 'hotels'
  const aufenthalte = tripComAufenthalte(reise)

  return (
    <section aria-label={hotels ? 'Hotels bei Trip.com suchen' : 'Flüge bei Trip.com suchen'} data-tripcom-suche={art} className={ORGANISIEREN_FLAECHE_KLASSE}>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 flex-1 basis-72">
          <h2 className="text-title text-foreground">{hotels ? 'Hotels bei Trip.com' : 'Flüge bei Trip.com'}</h2>
          <p className="mt-1 max-w-prose text-body text-muted-foreground">Trip.com öffnet sich in einem neuen Tab. {hotels ? 'Ziel, Daten und Gäste' : 'Strecke, Daten und Reisende'} gibst du dort ein.</p>
        </div>
        <a href={TRIPCOM_SUCHLINKS[art]} target="_blank" rel="noopener noreferrer sponsored" referrerPolicy="no-referrer" className={ORGANISIEREN_SEKUNDAER_KLASSE}>
          {hotels ? 'Hotels bei Trip.com suchen' : 'Flüge bei Trip.com suchen'}
          <ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span className="sr-only"> (öffnet einen neuen Tab)</span>
        </a>
      </div>
      <details className="group mt-4 min-w-0 border-t border-border pt-2">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-foreground [&::-webkit-details-marker]:hidden">
          Deine Reisedaten zur Hand
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none" aria-hidden="true" />
        </summary>
        <dl className="grid min-w-0 gap-3 pb-1 pt-2 text-body text-foreground [overflow-wrap:anywhere] sm:grid-cols-2">
          {hotels ? (
            aufenthalte.length === 0 ? <div><dt className="text-meta text-muted-foreground">Reiseziele</dt><dd>noch offen</dd></div> : aufenthalte.map((aufenthalt) => (
              <div key={aufenthalt.id}>
                <dt className="text-meta text-muted-foreground">{aufenthalt.ort}</dt>
                <dd>{aufenthalt.zeitraum ? zeitraumMitJahr(aufenthalt.zeitraum.checkIn, aufenthalt.zeitraum.checkOut) : 'Zeitraum noch offen'}</dd>
              </div>
            ))
          ) : (
            <>
              <div><dt className="text-meta text-muted-foreground">Abreiseort</dt><dd>{reise.origin || 'noch offen'}</dd></div>
              <div><dt className="text-meta text-muted-foreground">Reiseziele</dt><dd>{aufenthalte.map((aufenthalt) => aufenthalt.ort).join(' → ') || 'noch offen'}</dd></div>
              <div><dt className="text-meta text-muted-foreground">Reisezeitraum</dt><dd>{zeitraumMitJahr(reise.startDate, reise.endDate)}</dd></div>
            </>
          )}
          <div><dt className="text-meta text-muted-foreground">Reisende</dt><dd>{reise.travellers}</dd></div>
        </dl>
      </details>
      <p className="mt-3 max-w-prose text-meta text-muted-foreground">Preise und Verfügbarkeit kommen von Trip.com. Bei einer Buchung kann Jetnity eine Provision erhalten.</p>
    </section>
  )
}
