import { datumSchweiz } from '@/lib/trips/datum-anzeige'
import type { Ort } from '@/lib/providers/omio/katalog'
import { timetableAnfrageSchema, type TimetableAnfrage } from '@/lib/providers/twelve-go/timetable/schema'
import { personenText } from '../suchleiste/Suchpopover'
import TwelveGoLink from './TwelveGoLink'

type Angaben = { datum: string; personen: number }

export function TwelveGoSuche({ anfrage, datum, personen }: Angaben & { anfrage: TimetableAnfrage | null }) {
  const direkt = anfrage?.toPlaceId === 'geonames:1611309' &&
    (anfrage.fromPlaceId === 'geonames:1609350' || anfrage.fromPlaceId === 'geonames:1609348')
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 flex-1 basis-64">
        <p className="text-body text-foreground">
          {direkt ? 'Der Link übergibt die Strecke und CHF.' : 'Strecke bei 12Go neu eingeben und CHF wählen.'}{' '}
          Bitte dort {datumSchweiz(datum) ?? 'das Datum'} und {personenText(personen)} auswählen.
        </p>
        <p className="mt-1 text-meta text-muted-foreground">
          {direkt ? 'Preise und Plätze prüfst du bei 12Go.' : 'Mit deiner Marketing-Einwilligung kann Jetnity eine Provision erhalten.'}
        </p>
      </div>
      <TwelveGoLink bangkokKohChang={direkt} />
    </div>
  )
}

export default function Fahrplan({ von, nach, datum, personen }: Angaben & { von: Ort; nach: Ort }) {
  const anfrage = timetableAnfrageSchema.safeParse({
    country: von.country === nach.country ? von.country : null,
    from: von.name,
    to: nach.name,
    fromPlaceId: von.placeId,
    toPlaceId: nach.placeId,
  })
  if (!anfrage.success) return null
  return (
    <section aria-label="Verbindungen bei 12Go" className="mt-3 min-w-0 rounded-card border border-border bg-card p-4 sm:p-5">
      <h4 className="mb-1 text-subtitle text-foreground">Alternativen bei 12Go</h4>
      <TwelveGoSuche anfrage={anfrage.data} datum={datum} personen={personen} />
    </section>
  )
}
