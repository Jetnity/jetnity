'use client'

import * as React from 'react'
import { createRoot } from 'react-dom/client'

import { AiraloP1Einbindung } from '@/components/trips/organisieren/esim/AiraloP1Einbindung'
import { InternetUnterwegs } from '@/components/trips/organisieren/esim/InternetUnterwegs'
import { airaloP1EinwilligungLesen } from '@/lib/trips/airalo-p1/einwilligung'
import { airaloP1SynthetischeAngebote, airaloP1UngueltigeAngebote } from '@/lib/trips/airalo-p1/fixture'

function aufenthalteFuer(fall: string | null) {
  if (fall === 'mehr') {
    return [
      { countryCode: 'JP' },
      { countryCode: 'TH' },
      { countryCode: 'JP' },
    ]
  }
  if (fall === 'duplikat') return [{ countryCode: 'JP' }, { countryCode: 'JP' }]
  if (fall === 'fehlend') return [{ countryCode: null }, { countryCode: 'xx' }, { countryCode: 'TH/KH' }]
  if (fall === 'ch') return [{ countryCode: 'CH' }]
  return [{ countryCode: 'JP' }]
}

function Flaeche() {
  const parameter = React.useMemo(() => new URLSearchParams(window.location.search), [])
  const thema = parameter.get('thema') === 'dark' ? 'dark' : 'light'
  const modus = parameter.get('modus') === 'produkt' ? 'produkt' : 'harness'
  const fall = parameter.get('fall')
  const einwilligung = airaloP1EinwilligungLesen(parameter.get('einwilligung') ?? 'erteilt')
  const angebote = parameter.get('ungueltig') === '1'
    ? [...airaloP1SynthetischeAngebote(), ...airaloP1UngueltigeAngebote()]
    : airaloP1SynthetischeAngebote()

  React.useEffect(() => {
    document.documentElement.setAttribute('data-workspace-theme', thema)
    document.documentElement.classList.toggle('dark', thema === 'dark')
  }, [thema])

  return (
    <div
      className="workspace-shell min-w-0"
      data-workspace-theme={thema}
      data-white-mint="home"
      data-airalo-p1-harness={modus}
      style={{
        minHeight: '100vh',
        background: thema === 'dark' ? '#111514' : '#F2F7F4',
        padding: '1rem',
      }}
    >
      {modus === 'produkt' ? (
        <main data-airalo-p1-produkt="">
          <p>Organisieren bleibt unverändert.</p>
          <AiraloP1Einbindung />
        </main>
      ) : (
        <main>
          <InternetUnterwegs
            aufenthalte={aufenthalteFuer(fall)}
            angebote={angebote}
            einwilligung={einwilligung}
            harness
          />
        </main>
      )}
    </div>
  )
}

export function mountAiraloP1Harness() {
  const wurzel = document.getElementById('root')
  if (!wurzel) return
  createRoot(wurzel).render(<Flaeche />)
}

if (typeof document !== 'undefined' && document.getElementById('root')) {
  mountAiraloP1Harness()
}
