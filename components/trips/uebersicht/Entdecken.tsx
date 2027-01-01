'use client'

import { useMemo, useState } from 'react'
import { ArrowRight, Check } from 'lucide-react'

import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import { etappenZiel } from '@/lib/trips/organisieren/katalog'
import { eintragVorgabe } from '@/lib/trips/organisieren/offen'
import type { EintragVorgabe } from '@/lib/trips/reiseschritte'
import type { Trip, TripItem } from '@/types/trips'
import Klappbereich from './Klappbereich'

const SICHTBAR = 4

/**
 * «Entdecken»: die redaktionellen Ideen, die auch unter «Organisieren» stehen. Für Orte ohne
 * solche Ideen steht das da, mit dem Weg zur Suche. Hier wird nichts abgerufen.
 */
export default function Entdecken({ reise, ohneTag, onAktivitaeten, onEintragen }: {
  reise: Trip
  ohneTag: readonly TripItem[]
  onAktivitaeten: (etappeId?: string) => void
  onEintragen: (vorgabe: EintragVorgabe) => void
}) {
  const [alle, setAlle] = useState(false)
  const { ideen, ohne } = useMemo(() => {
    const etappen = [...reise.stages].sort((a, b) => a.position - b.position)
    const geplant = new Set([...reise.days.flatMap((tag) => tag.items), ...ohneTag].map((punkt) => punkt.title))
    const gesehen = new Set<string>()
    const ideen = etappen.flatMap((etappe) => (etappenZiel(etappe)?.aktivitaeten ?? []).flatMap((idee) => {
      if (gesehen.has(idee.name)) return []
      gesehen.add(idee.name)
      const vorgabe = eintragVorgabe(reise, 'aktivitaeten', { etappeId: etappe.id })
      return [{ ...idee, ort: gespeicherteEtappeAnzeigen(etappe), geplant: geplant.has(idee.name), vorgabe: vorgabe && { ...vorgabe, titel: idee.name } }]
    }))
    return { ideen, ohne: [...new Set(etappen.filter((etappe) => !etappenZiel(etappe)).map(gespeicherteEtappeAnzeigen))] }
  }, [reise, ohneTag])

  return (
    <Klappbereich bereich="entdecken" titel="Entdecken" zusatz={ideen.length ? `${ideen.length} Ideen` : null}>
      {ideen.length > 0 ? (
        <ul className="reise-karten grid min-w-0 gap-2">
          {(alle ? ideen : ideen.slice(0, SICHTBAR)).map((idee) => (
            <li key={idee.name} className="flex min-w-0 flex-col rounded-card bg-card p-4">
              <p className="text-meta text-muted-foreground">{idee.ort} · {idee.thema}</p>
              <h3 className="mt-0.5 text-subtitle text-foreground">{idee.name}</h3>
              <p className="mt-0.5 text-body text-muted-foreground">{idee.text}</p>
              <div className="mt-auto pt-2">
                {idee.geplant ? (
                  <p className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-foreground"><Check className="h-4 w-4 text-status-ok" strokeWidth={2.5} aria-hidden="true" />In deiner Reise</p>
                ) : idee.vorgabe ? (
                  <button type="button" aria-label={`${idee.name} eintragen`} onClick={() => onEintragen(idee.vorgabe!)} className="inline-flex min-h-11 items-center rounded-full bg-muted px-4 text-sm font-semibold text-foreground hover:bg-border">Eintragen</button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {ideen.length > SICHTBAR ? (
        <button type="button" aria-expanded={alle} onClick={() => setAlle((wert) => !wert)} className="reise-mehr">
          {alle ? 'Weniger anzeigen' : `Alle ${ideen.length} Ideen anzeigen`}
        </button>
      ) : null}
      {reise.stages.length === 0 ? (
        <p className="text-body text-muted-foreground">Sobald deine Reise ein Ziel hat, findest du hier den Weg zu Aktivitäten.</p>
      ) : (
        <div className="mt-2 flex min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-1">
          {ohne.length > 0 ? <p className="min-w-0 flex-1 basis-60 text-body text-muted-foreground" data-entdecken-ohne="">Noch keine Ideen von Jetnity für {ohne.join(', ')}.</p> : <span />}
          <button type="button" onClick={() => onAktivitaeten()} className="reise-mehr reise-mehr-weiter">Aktivitäten suchen <ArrowRight className="h-4 w-4" aria-hidden="true" /></button>
        </div>
      )}
    </Klappbereich>
  )
}
