'use client'

import { cloneElement, isValidElement, useState, type ReactNode } from 'react'
import { ArrowUpRight, Search } from 'lucide-react'
import AktivitaetHerzen, { AktivitaetHerz } from '@/components/saved-offers/AktivitaetHerzen'
import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import { etappenAuswahlName } from '@/lib/trips/hotel-suchbelegung'
import { etappenZiel } from '@/lib/trips/organisieren/katalog'
import { eintragVorgabe } from '@/lib/trips/organisieren/offen'
import type { Trip } from '@/types/trips'
import SelbstEintragen from './SelbstEintragen'
import Suchabschnitt from './Suchabschnitt'
import { DestinationChipBar } from '../TripControls'
import { Feld } from './Suchfelder'
import Suchleiste from './suchleiste/Suchleiste'

export default function Aktivitaeten({ reise, satz, partner, startId }: { reise: Trip; satz?: string | null; partner?: ReactNode; startId?: string }) {
  const etappen = [...reise.stages].sort((a, b) => a.position - b.position)
  const [id, setId] = useState(startId ?? etappen[0]?.id ?? '')
  const [thema, setThema] = useState('')
  // Anbieterflächen laden erst nach einer Suche. Ein ausdrücklicher Einstieg (`startId`) ist eine.
  const [gesucht, setGesucht] = useState(Boolean(startId))
  const stage = etappen.find((s) => s.id === id)
  if (!stage) {
    return (
      <section className="min-w-0">
        <h2 className="trip-page-title text-foreground">Aktivitäten entdecken</h2>
        {satz && <p className="mt-1 text-meta text-muted-foreground" data-organisieren-stand="">{satz}</p>}
        <p className="mt-1 max-w-prose text-body text-muted-foreground">Sobald deine Reise ein Ziel hat, findest du hier Aktivitäten dafür.</p>
      </section>
    )
  }
  const ort = gespeicherteEtappeAnzeigen(stage)
  const ideen = (etappenZiel(stage)?.aktivitaeten ?? []).filter((idee) => !thema || idee.thema === thema)
  return (
    <AktivitaetHerzen ziel={stage.name}>
      <Suchabschnitt titel="Aktivitäten entdecken" satz={satz}>
        <form className="org-form" onSubmit={(e) => { e.preventDefault(); setGesucht(true) }}>
          <Suchleiste zweizeilig anzahlOrte={1} orte={
            <DestinationChipBar label="Reiseziel" value={id} options={etappen.map(s => ({ id: s.id, label: etappenAuswahlName(reise, s) }))}
              onChange={value => { setId(value); setGesucht(false) }} />
          }>
            <Feld label="Interesse">
              <select value={thema} onChange={(e) => setThema(e.target.value)}>
                <option value="">Alle Interessen</option>
                {['Kultur', 'Natur', 'Wasser'].map((wert) => (
                  <option key={wert}>{wert}</option>
                ))}
              </select>
            </Feld>
            <button className="org-go" type="submit"><Search aria-hidden="true" /> Suchen</button>
          </Suchleiste>
        </form>
      </Suchabschnitt>
      <SelbstEintragen kategorie="aktivitaeten" vorgabe={eintragVorgabe(reise, 'aktivitaeten', { etappeId: stage.id })} />
      {ideen.length > 0 ? (
        <section aria-label={`Ideen für ${ort}`} className="min-w-0">
          <h3 className="text-title text-foreground">Ideen für {ort}</h3>
          <div className="org-actgrid mt-4 grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ideen.map((idee) => (
              <article key={idee.name} className="relative flex min-w-0 flex-col rounded-card border border-border bg-card p-5">
                {idee.tour ? <AktivitaetHerz url={idee.tour} titel={idee.name} hinweisAbstand="pb-3 pr-12" /> : null}
                <h4 className={`text-subtitle text-foreground${idee.tour ? ' pr-12' : ''}`}>{idee.name}</h4>
                <p className={`mt-1 text-body text-muted-foreground${idee.tour ? ' pr-12' : ''}`}>{idee.text}</p>
                {idee.tour ? (
                  <a href={idee.tour} target="_blank" rel="noopener noreferrer" className="mt-auto inline-flex min-h-11 items-center gap-1.5 pt-2 text-sm font-semibold text-foreground underline decoration-border decoration-2 underline-offset-4 hover:decoration-foreground">
                    Tour bei GetYourGuide <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="sr-only">, neuer Tab</span>
                  </a>
                ) : null}
              </article>
            ))}
          </div>
        </section>
      ) : null}
      {gesucht && isValidElement<{ organisierenEtappe?: string }>(partner)
        ? cloneElement(partner, { key: id, organisierenEtappe: id })
        : null}
    </AktivitaetHerzen>
  )
}
