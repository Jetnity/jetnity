'use client'

import { useId, useState } from 'react'
import { Wahlchip, Wahlreihe } from '@/components/ui/wahlchip'
import { datumSchweiz } from '@/lib/trips/datum-anzeige'
import { eintragVorgabe } from '@/lib/trips/organisieren/offen'
import { abschnittOrt, type ReiseAbschnitt } from '@/lib/providers/omio/reise'
import type { Trip } from '@/types/trips'
import OmioSuche from './omio/OmioSuche'
import Fahrplan from './omio/Fahrplan'
import SelbstEintragen from './SelbstEintragen'

/**
 * Verbindungen, solange kein Anbieter antwortet: die Strecken der Reise, jede mit dem Weg, sie selbst
 * einzutragen. Eine leere Suchmaske würde nur zu einer Absage führen.
 */
export default function StreckenOhneSuche({ reise, abschnitte, satz, kanteId, erneut }: {
  reise: Trip
  abschnitte: readonly (ReiseAbschnitt & { offen: boolean })[]
  satz?: string | null
  kanteId?: string
  erneut: () => void
}) {
  const titelId = useId()
  const [wahl, setWahl] = useState(kanteId)
  const strecke = abschnitte.find(s => s.kanteId === wahl) ?? abschnitte.find(s => s.offen) ?? abschnitte[0]
  const vorgabe = strecke && {
    datum: strecke.datum,
    von: { ...strecke.von, anzeige: abschnittOrt(strecke.von), placeId: strecke.von.placeId ?? null },
    nach: { ...strecke.nach, anzeige: abschnittOrt(strecke.nach), placeId: strecke.nach.placeId ?? null },
  }

  return (
    <section aria-labelledby={titelId} className="min-w-0" data-verbindungen-ohne-suche="">
      <h3 id={titelId} className="text-title text-foreground">Verbindungen planen</h3>
      {satz && <p className="mt-1 text-body text-muted-foreground" data-organisieren-stand="">{satz}</p>}
      <div className="my-3 grid min-w-0 grid-cols-1 gap-2 rounded-card border border-border bg-card p-4 sm:p-6">
        <p role="status" className="text-body text-muted-foreground">
          Omio-Katalog vorübergehend nicht verfügbar.{' '}
          <button type="button" className="inline-flex min-h-11 items-center font-semibold text-foreground underline underline-offset-4" onClick={erneut}>Erneut laden</button>
        </p>
        {strecke && <>
          <Wahlreihe label="Strecken deiner Reise" umbrechen>
            {abschnitte.map(s => (
              <Wahlchip key={s.kanteId} gewaehlt={strecke === s} onClick={() => setWahl(s.kanteId)}>
                {abschnittOrt(s.von)} → {abschnittOrt(s.nach)}{s.datum ? ' · ' + datumSchweiz(s.datum) : ''}
              </Wahlchip>
            ))}
          </Wahlreihe>
          <p className="text-body text-muted-foreground">{strecke.datum ? datumSchweiz(strecke.datum) : 'Datum noch offen'}</p>
          <OmioSuche abschnitt={strecke} personen={reise.travellers} />
          <Fahrplan key={strecke.kanteId} von={strecke.von} nach={strecke.nach} datum={strecke.datum} personen={reise.travellers} />
        </>}
      </div>
      <SelbstEintragen kategorie="verbindungen" vorgabe={eintragVorgabe(reise, 'verbindungen', vorgabe)} />
    </section>
  )
}
