'use client'

import { useEffect, useRef, useState, type ComponentProps } from 'react'
import { ArrowDownUp } from 'lucide-react'
import TripWorkspacePlan from '@/components/trips/TripWorkspacePlan'
import { TEXTKNOPF } from '@/components/trips/reiseplan/knoepfe'
import { gastReihenfolge } from '@/lib/trips/rp06-reihenfolge-integration-1/gast'
import { kontoFolgeLesen, kontoFolgeSpeichern } from '@/lib/trips/rp06-reihenfolge-integration-1/konto'
import { tagesordnung } from '@/lib/trips/rp06-reihenfolge-integration-1/modell'
import { Tagesreihenfolge } from '@/scripts/workspace-rp06-reihenfolge-prep-1/Tagesreihenfolge'
import '@/scripts/workspace-rp06-reihenfolge-prep-1/reihenfolge.css'
import './dialog.css'

type Plan = ComponentProps<typeof TripWorkspacePlan>
const kontoReihenfolge = { lesen: kontoFolgeLesen, schreiben: kontoFolgeSpeichern }

type Tag = ComponentProps<NonNullable<Plan['Reihenfolge']>>

function Reihenfolge(props: Tag) {
  const plan = tagesordnung(props.reise, props.tagId)
  if (!plan?.reihen.some(p => !p.grund)) return null
  if (props.quelle === 'account' && (props.reise.days.some(tag => tag.items.some(p => p.routeItinerary))
    || props.reise.ohneTag.some(p => p.routeItinerary))) {
    return <p>Zum Schutz der gespeicherten Flugroute lässt sich die Reihenfolge dieser Reise derzeit nicht ändern.</p>
  }
  return <TagDialog {...props} />
}

function TagDialog({ reise, tagId, quelle, onBestaetigt, onOffen }: Tag) {
  const dialog = useRef<HTMLDialogElement>(null)
  const ausloeser = useRef<HTMLButtonElement>(null)
  const [gebunden, setGebunden] = useState(false)
  useEffect(() => () => onOffen(false), [onOffen])
  const zugriff = quelle === 'guest' ? gastReihenfolge : kontoReihenfolge
  return (
    <>
      <button type="button" data-plan-folge="" ref={ausloeser} aria-haspopup="dialog" className={TEXTKNOPF}
        onClick={() => {
          dialog.current?.showModal()
          dialog.current?.querySelector<HTMLButtonElement>('[data-griff]:enabled')?.focus()
          onOffen(true)
        }}>
        <ArrowDownUp size={17} aria-hidden="true" /> Reihenfolge ändern
      </button>
      <dialog data-folge-dialog="" aria-label="Reihenfolge ändern" ref={dialog}
        onCancel={event => { if (gebunden) event.preventDefault() }}
        onClose={() => { onOffen(false); ausloeser.current?.focus() }}>
        <Tagesreihenfolge reise={reise} tagId={tagId} zugriff={zugriff}
          onGebunden={setGebunden} onBestaetigt={onBestaetigt} />
        {!gebunden && <button type="button" className={TEXTKNOPF} onClick={() => dialog.current?.close()}>Schliessen</button>}
      </dialog>
    </>
  )
}

/** Separater Einstieg für die lokale Integration. Kein Schalter im Live-Arbeitsbereich. */
export function PlanMitReihenfolge(props: Omit<Plan, 'Reihenfolge'>) {
  return <TripWorkspacePlan {...props} Reihenfolge={Reihenfolge} />
}
