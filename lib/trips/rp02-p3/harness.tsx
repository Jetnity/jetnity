'use client'

import * as React from 'react'
import { createRoot } from 'react-dom/client'

import TripWorkspacePlan from '@/components/trips/TripWorkspacePlan'
import { rp02P3Reise } from '@/lib/trips/rp02-p3/fixture'
import type { PlanpunktFormular } from '@/lib/trips/schema'
import type { Trip } from '@/types/trips'

type Schreibversuch = { tagId: string; kind: string; title: string }

declare global {
  interface Window {
    __rp02p3?: { writes: Schreibversuch[]; graph: () => string }
  }
}

function Flaeche() {
  const suche = window.location.search
  const parameter = React.useMemo(() => new URLSearchParams(suche), [suche])
  const startTag = parameter.get('tag') ?? 'rp02-p3-day-2'
  const thema = parameter.get('thema') === 'dark' ? 'dark' : 'light'
  const [reise] = React.useState<Trip>(() => rp02P3Reise())
  const [tag, setTag] = React.useState(startTag)
  const writes = React.useRef<Schreibversuch[]>([])

  React.useEffect(() => {
    document.documentElement.setAttribute('data-workspace-theme', thema)
    document.documentElement.style.fontSize = parameter.get('schrift') === '32' ? '32px' : ''
  }, [parameter, thema])
  React.useEffect(() => {
    window.__rp02p3 = {
      writes: writes.current,
      graph: () => JSON.stringify(reise),
    }
  }, [reise])

  return (
    <div
      className="workspace-shell workspace-content"
      data-workspace-theme={thema}
      data-rp02-p3-harness=""
      style={{
        minHeight: '1400px',
        background: thema === 'dark' ? '#111514' : '#F2F7F4',
      }}
    >
      <main className="min-w-0 p-3">
        <h1 className="text-xl font-semibold">{reise.title}</h1>
        <TripWorkspacePlan
          reise={reise}
          ohneTag={reise.ohneTag}
          kanonischerTagId={tag || null}
          onTagWechseln={setTag}
          onPunktAnlegen={async (tagId: string, eingabe: PlanpunktFormular) => {
            writes.current.push({ tagId, kind: eingabe.kind, title: eingabe.title })
            return null
          }}
          onPunktEntfernen={async () => null}
          onZurRoute={() => setTag('')}
        />
      </main>
    </div>
  )
}

export function mountRp02P3Harness() {
  const wurzel = document.getElementById('root')
  if (!wurzel) return
  createRoot(wurzel).render(<Flaeche />)
}

if (typeof document !== 'undefined' && document.getElementById('root')) {
  mountRp02P3Harness()
}
