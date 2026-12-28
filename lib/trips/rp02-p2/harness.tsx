'use client'

import * as React from 'react'
import { createRoot } from 'react-dom/client'

import TripWorkspacePlan from '@/components/trips/TripWorkspacePlan'
import { rp02Rundreise, rp02UngueltigeTageskennung } from '@/lib/trips/rp02-tagesnavigation-1/fixture'

function Flaeche() {
  const suche = window.location.search
  const parameter = React.useMemo(() => new URLSearchParams(suche), [suche])
  const ungueltig = parameter.get('chronologie') === 'ungueltig'
  const startTag = parameter.get('tag')
  const thema = parameter.get('thema') === 'dark' ? 'dark' : 'light'
  const reise = React.useMemo(() => (ungueltig ? rp02UngueltigeTageskennung() : rp02Rundreise()), [ungueltig])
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
