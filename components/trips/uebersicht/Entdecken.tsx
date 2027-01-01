'use client'

import { useMemo, useState } from 'react'
import { ArrowRight, Check } from 'lucide-react'

import Reisefoto from '@/components/trips/organisieren/Reisefoto'
import { StadtbildNachweis } from '@/components/trips/organisieren/Stadtbild'
import { eintragVorgabe } from '@/lib/trips/organisieren/offen'
import { ideenZiele, type IdeenZiel, type Reiseidee } from '@/lib/trips/reiseideen'
import type { EintragVorgabe } from '@/lib/trips/reiseschritte'
import type { Trip, TripItem } from '@/types/trips'
import IdeeSymbol from './IdeeSymbol'
import Klappbereich from './Klappbereich'

const SICHTBAR = 4

/**
 * «Entdecken»: Ideen von Jetnity je Ziel. Was schon in der Reise steht, fällt weg. Für Ziele ohne
 * Ideen steht das da, mit dem Weg zu «Organisieren». Ideen stehen im Code und werden nicht
 * abgerufen; das Bild zeigt den Ort, nicht die Idee.
 */
export default function Entdecken({ reise, ohneTag, tagId, onAktivitaeten, onEintragen }: {
  reise: Trip
  ohneTag: readonly TripItem[]
  /** Der gewählte Reisetag. Liegt er am Ziel der Idee, ist er im Formular vorbelegt. */
  tagId?: string
  onAktivitaeten: (etappeId?: string) => void
  onEintragen: (vorgabe: EintragVorgabe) => void
}) {
  const { ziele, ohne } = useMemo(() => ideenZiele(reise, ohneTag), [reise, ohneTag])
  const offen = ziele.reduce((summe, ziel) => summe + ziel.offen.length, 0)
  const gewaehlt = reise.days.find((tag) => tag.id === tagId)

  const eintragen = (ziel: IdeenZiel, idee: Reiseidee) => {
    const vorgabe = eintragVorgabe(reise, 'aktivitaeten', { etappeId: ziel.etappe.id })
    if (!vorgabe) return
    const amZiel = gewaehlt?.stageId != null && ziel.etappenIds.includes(gewaehlt.stageId)
    onEintragen({ ...vorgabe, ...(amZiel ? { tagId: gewaehlt.id } : {}), titel: idee.name })
  }

  return (
    <Klappbereich bereich="entdecken" titel="Entdecken" zusatz={offen ? `${offen} ${offen === 1 ? 'Idee' : 'Ideen'}` : null}>
      <div className="grid min-w-0 gap-6">
        {ziele.map((ziel) => <Ziel key={ziel.etappe.id} ziel={ziel} eintragbar={reise.days.length > 0} onEintragen={(idee) => eintragen(ziel, idee)} />)}
      </div>
      {reise.stages.length === 0 ? (
        <p className="text-body text-muted-foreground">Sobald deine Reise ein Ziel hat, findest du hier den Weg zu Aktivitäten.</p>
      ) : (
        <div className="mt-2 flex min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-1">
          {ohne.length > 0 ? <p className="min-w-0 flex-1 basis-60 text-body text-muted-foreground [overflow-wrap:anywhere]" data-entdecken-ohne="">Noch keine Ideen von Jetnity für {ohne.join(', ')}.</p> : <span />}
          <button type="button" onClick={() => onAktivitaeten()} className="reise-mehr reise-mehr-weiter">Aktivitäten suchen <ArrowRight className="h-4 w-4" aria-hidden="true" /></button>
        </div>
      )}
    </Klappbereich>
  )
}

function Ziel({ ziel, eintragbar, onEintragen }: { ziel: IdeenZiel; eintragbar: boolean; onEintragen: (idee: Reiseidee) => void }) {
  const [alle, setAlle] = useState(false)
  const { ort, etappe, offen } = ziel
  return (
    <section aria-label={`Ideen für ${ort}`} data-entdecken-ziel={etappe.id} className="min-w-0">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3.5 gap-y-2">
        <div className="entdecken-bild relative shrink-0">
          <span className="relative block h-full w-full overflow-hidden rounded-xl bg-muted [&_img]:h-full [&_img]:w-full [&_img]:object-cover"><Reisefoto ziel={etappe} breite={84} hoehe={84} /></span>
          <StadtbildNachweis ziel={etappe} />
        </div>
        <h3 className="min-w-0 flex-[1_1_8rem] text-subtitle text-foreground [overflow-wrap:anywhere]">{ort}</h3>
      </div>
      {offen.length > 0 ? (
        <ul className="reise-karten mt-3 grid min-w-0 gap-2">
          {(alle ? offen : offen.slice(0, SICHTBAR)).map((idee) => (
            <li key={idee.name} data-entdecken-idee={idee.name} className="flex min-w-0 flex-col rounded-card bg-card p-4">
              <p className="flex min-w-0 items-center gap-2 text-meta text-muted-foreground"><span className="entdecken-symbol" aria-hidden="true"><IdeeSymbol thema={idee.thema} /></span>{idee.thema}</p>
              <h4 className="mt-1 text-subtitle text-foreground [overflow-wrap:anywhere]">{idee.name}</h4>
              <p className="mt-0.5 text-body text-muted-foreground">{idee.text}</p>
              {eintragbar ? (
                <div className="mt-auto pt-2">
                  <button type="button" aria-label={`${idee.name} eintragen`} onClick={() => onEintragen(idee)} className="inline-flex min-h-11 items-center rounded-full bg-muted px-4 text-sm font-semibold text-foreground hover:bg-border">Eintragen</button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p data-entdecken-alle-geplant="" className="mt-2 flex min-w-0 items-start gap-1.5 text-body text-muted-foreground"><Check className="mt-1 h-4 w-4 shrink-0 text-status-ok" strokeWidth={2.5} aria-hidden="true" /><span className="min-w-0">Alle Ideen stehen schon in deiner Reise.</span></p>
      )}
      {offen.length > SICHTBAR ? (
        <button type="button" aria-expanded={alle} onClick={() => setAlle((wert) => !wert)} className="reise-mehr">
          {alle ? 'Weniger anzeigen' : `Alle ${offen.length} Ideen für ${ort} anzeigen`}
        </button>
      ) : null}
    </section>
  )
}
