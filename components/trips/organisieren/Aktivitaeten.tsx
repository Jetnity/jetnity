'use client'

import { cloneElement, isValidElement, useState, type ReactNode } from 'react'
import { ArrowUpRight, Search } from 'lucide-react'
import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import { etappenZiel } from '@/lib/trips/organisieren/katalog'
import type { Trip } from '@/types/trips'
import AktivitaetHerzen, { AktivitaetHerz } from '@/components/saved-offers/AktivitaetHerzen'
import { Feld } from './Suchfelder'
import Suchleiste from './suchleiste/Suchleiste'

export default function Aktivitaeten({ reise, partner, startId }: { reise: Trip; partner?: ReactNode; startId?: string }) {
  const [id, setId] = useState(startId ?? reise.stages[0]?.id ?? '')
  const [thema, setThema] = useState('')
  // Anbieterflächen laden erst nach einer Suche. Ein ausdrücklicher Einstieg (`startId`) ist eine.
  const [gesucht, setGesucht] = useState(Boolean(startId))
  const stage = reise.stages.find((s) => s.id === id)
  const ideen = (etappenZiel(stage)?.aktivitaeten ?? []).filter((a) => !thema || a.thema === thema)
  return (
    <>
      <form className="org-form" onSubmit={e => { e.preventDefault(); setGesucht(true) }}>
        <div className="org-formtop"><h2>Aktivitäten entdecken</h2></div>
        <Suchleiste anzahlOrte={1} orte={
          <Feld label="Reiseetappe">
            <select value={id} onChange={(e) => { setId(e.target.value); setGesucht(false) }}>
              {reise.stages.map((s) => (
                <option key={s.id} value={s.id}>
                  {gespeicherteEtappeAnzeigen(s)}
                </option>
              ))}
            </select>
          </Feld>
        }>
          <Feld label="Interesse">
            <select value={thema} onChange={(e) => setThema(e.target.value)}>
              <option value="">Alle Interessen</option>
              {['Kultur', 'Natur', 'Wasser'].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Feld>
          <button className="org-go" type="submit" disabled={!stage}><Search aria-hidden="true" /> Suchen</button>
        </Suchleiste>
      </form>
      <AktivitaetHerzen ziel={stage?.name ?? null}>
      <section className="org-results">
        <h2>{stage ? 'Aktivitäten in ' + gespeicherteEtappeAnzeigen(stage) : 'Aktivitäten'}</h2>
        {ideen.length > 0 ? (
          <div className="org-actgrid">
            {ideen.map((a) => (
              <article key={a.name}>
                {a.tour ? <AktivitaetHerz url={a.tour} titel={a.name} /> : null}
                <div>
                  <span className="org-pill">{a.thema}</span>
                  <h3>{a.name}</h3>
                  <p>{a.text}</p>
                  {a.tour && (
                    <a href={a.tour} target="_blank" rel="noopener noreferrer">
                      Tour bei GetYourGuide <ArrowUpRight size={14} />
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p>
            {stage
              ? 'Für diese Auswahl sind noch keine redaktionellen Ideen hinterlegt.'
              : 'Füge eine Etappe hinzu, um Aktivitäten zu entdecken.'}
          </p>
        )}
        {stage && isValidElement<{ organisierenEtappe?: string }>(partner) ? (gesucht ? <>
          {thema ? <p role="status">Der Interessensfilter gilt für die Ideen von Jetnity, nicht für die Angebote der Anbieter.</p> : null}
          {cloneElement(partner, { key: id, organisierenEtappe: id })}
        </> : <p role="status">Mit «Suchen» öffnest du die Angebote der Anbieter für {gespeicherteEtappeAnzeigen(stage)}.</p>) : null}
      </section>
      </AktivitaetHerzen>
    </>
  )
}
