'use client'

import { useState } from 'react'
import { twelveGoKantenFuerReise } from '@/lib/providers/twelve-go/affiliate/kanten'
import { timetableAnfrageFuerKante } from '@/lib/providers/twelve-go/timetable/schema'
import { Wahlchip, Wahlreihe } from '@/components/ui/wahlchip'
import { ORGANISIEREN_FLAECHE_KLASSE } from '@/lib/trips/organize-premium-experience-6'
import type { Trip } from '@/types/trips'
import { TwelveGoSuche } from './organisieren/omio/Fahrplan'

export default function TwelveGoTimetable({ reise }: { reise: Trip }) {
  const edges = twelveGoKantenFuerReise(reise)
  const [selected, setSelected] = useState<string | null>(null)
  const edge = edges.find((item) => item.id === selected) ?? edges[0]
  if (!edge) return null
  return <section aria-label="12Go-Streckeninformationen" data-organisieren-flaeche="twelve-go" data-twelve-go-timetable="1" className={ORGANISIEREN_FLAECHE_KLASSE}>
    <h2 className="text-title text-foreground">Verbindungen bei 12Go</h2>
    {edges.length > 1 ? (
      <Wahlreihe label="Strecke auswählen" className="mt-2.5">
        {edges.map((item) => <Wahlchip key={item.id} gewaehlt={item.id === edge.id} className="jet-wahl jet-wahl-kante" onClick={() => setSelected(item.id)}>{item.vonName} → {item.nachName}</Wahlchip>)}
      </Wahlreihe>
    ) : null}
    <div className="mt-3" data-twelve-go-kante={edge.id}>
      <h3 className="break-words text-subtitle text-foreground">{edge.vonName} → {edge.nachName}</h3>
      <TwelveGoSuche anfrage={timetableAnfrageFuerKante(edge)} datum={edge.geplantesDatum ?? ''} personen={reise.travellers} />
    </div>
  </section>
}
