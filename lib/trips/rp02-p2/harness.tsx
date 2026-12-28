'use client'

import * as React from 'react'
import { createRoot } from 'react-dom/client'

import TripWorkspacePlan from '@/components/trips/TripWorkspacePlan'
import { rp02Rundreise, rp02UngueltigeTageskennung } from '@/lib/trips/rp02-tagesnavigation-1/fixture'
import type { Trip, TripItem } from '@/types/trips'

function restPunkt(id: string, title: string, dayId: string, position: number): TripItem {
  const vorlage = rp02Rundreise().days[0]?.items[0]
  if (!vorlage) throw new Error('RP-02-P1-Fixture fehlt')
  return { ...vorlage, id, title, dayId, position, kind: 'activity', bookingStatus: 'unconfirmed', priceAmount: null, startsAt: null }
}

function restReise(): Trip {
  const reise = rp02Rundreise()
  const zwei = reise.days.find((tag) => tag.id === 'rp02-day-2')
  const drei = reise.days.find((tag) => tag.id === 'rp02-day-4')
  if (zwei) zwei.items = [restPunkt('rp02-rest-2a', 'Stopp Zwei A', zwei.id, 1), restPunkt('rp02-rest-2b', 'Stopp Zwei B', zwei.id, 2)]
  if (drei) drei.items = [restPunkt('rp02-rest-3a', 'Stopp Drei A', drei.id, 1), restPunkt('rp02-rest-3b', 'Stopp Drei B', drei.id, 2), restPunkt('rp02-rest-3c', 'Stopp Drei C', drei.id, 3)]
  return reise
}

function Flaeche() {
  const suche = window.location.search
  const parameter = React.useMemo(() => new URLSearchParams(suche), [suche])
  const ungueltig = parameter.get('chronologie') === 'ungueltig'
  const startTag = parameter.get('tag')
  const thema = parameter.get('thema') === 'dark' ? 'dark' : 'light'
  const restFaelle = parameter.get('rest') === '1'
  const reise = React.useMemo(() => (ungueltig ? rp02UngueltigeTageskennung() : restFaelle ? restReise() : rp02Rundreise()), [ungueltig, restFaelle])
  const [tag, setTag] = React.useState(startTag ?? '')
  const [breite, setBreite] = React.useState(() => window.innerWidth)

  React.useEffect(() => {
    document.documentElement.setAttribute('data-workspace-theme', thema)
    document.documentElement.style.fontSize = parameter.get('schrift') === '32' ? '32px' : ''
  }, [parameter, thema])
  React.useEffect(() => {
    const lesen = () => setBreite(window.innerWidth)
    window.addEventListener('resize', lesen)
    return () => window.removeEventListener('resize', lesen)
  }, [])

  const schiene = breite >= 1024
  return (
    <div
      className="workspace-shell workspace-content"
      data-workspace-theme={thema}
      data-rp02-p2-harness=""
      data-rp02-schiene={schiene ? 'an' : 'aus'}
      style={{
        minHeight: '1800px',
        background: thema === 'dark' ? '#111514' : '#F2F7F4',
        paddingLeft: schiene ? '4.5rem' : 0,
      }}
    >
      <main className="min-w-0 p-3">
        <h1 className="text-xl font-semibold">{reise.title}</h1>
        <TripWorkspacePlan
          reise={reise}
          ohneTag={reise.ohneTag}
          kanonischerTagId={tag || null}
          onTagWechseln={setTag}
          onPunktAnlegen={async () => null}
          onPunktEntfernen={async () => null}
          onZurRoute={() => setTag('')}
        />
      </main>
    </div>
  )
}

export function mountRp02P2Harness() {
  const wurzel = document.getElementById('root')
  if (!wurzel) return
  createRoot(wurzel).render(<Flaeche />)
}

if (typeof document !== 'undefined' && document.getElementById('root')) {
  mountRp02P2Harness()
}
