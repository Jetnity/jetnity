'use client'
import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { TimetableDetails } from '@/components/trips/TwelveGoTimetable'
import type { Ort } from '@/lib/providers/omio/katalog'
import { timetableAnfrageSchema } from '@/lib/providers/twelve-go/timetable/schema'

/** Allgemeiner 12Go-Fahrplan einer Strecke. Lädt erst beim Aufklappen und erscheint nur, wo 12Go die Strecke führt. */
export default function Fahrplan({ von, nach }: { von: Ort; nach: Ort }) {
  const [offen, setOffen] = useState(false)
  const anfrage = timetableAnfrageSchema.safeParse({
    country: von.country === nach.country ? von.country : null,
    from: von.name,
    to: nach.name,
    fromPlaceId: von.placeId,
    toPlaceId: nach.placeId,
  })
  if (!anfrage.success) return null
  return (
    <details className="ov-bestehend group min-w-0" onToggle={(event) => setOffen(event.currentTarget.open)}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-foreground [&::-webkit-details-marker]:hidden">
        Fahrplan bei 12Go ansehen
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none" aria-hidden="true" />
      </summary>
      {offen ? (
        <div className="grid min-w-0 gap-3 pb-2 pt-1">
          <p className="max-w-prose text-meta text-muted-foreground">Allgemeine Angaben zur Strecke. Datum, Plätze und Preis prüfst du bei 12Go.</p>
          <TimetableDetails request={anfrage.data} />
        </div>
      ) : null}
    </details>
  )
}
