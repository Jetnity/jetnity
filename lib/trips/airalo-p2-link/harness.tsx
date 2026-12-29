'use client'

import * as React from 'react'
import { createRoot } from 'react-dom/client'

import { AiraloP2Einbindung } from '@/components/trips/organisieren/esim-link/AiraloP2Einbindung'
import { InternetUnterwegsLink } from '@/components/trips/organisieren/esim-link/InternetUnterwegsLink'
import { airaloP2EinwilligungLesen } from '@/lib/trips/airalo-p2-link/einwilligung'

function aufenthalteFuer(fall: string | null) {
  if (fall === 'mehr') return [{ countryCode: 'JP' }, { countryCode: 'TH' }, { countryCode: 'JP' }]
  if (fall === 'fehlend') return [{ countryCode: null }, { countryCode: 'xx' }, { countryCode: 'TH/KH' }]
  if (fall === 'gemischt') return [{ countryCode: 'JP' }, { countryCode: null }, { countryCode: 'TH/KH' }]
  return [{ countryCode: 'JP' }]
}

function Flaeche() {
  const parameter = React.useMemo(() => new URLSearchParams(window.location.search), [])
  const thema = parameter.get('thema') === 'dark' ? 'dark' : 'light'
  const modus = parameter.get('modus') === 'produkt' ? 'produkt' : 'harness'
  const fall = parameter.get('fall')
  const art = parameter.get('art') === 'direkt' ? 'direkt' : 'affiliate'
  const einwilligung = airaloP2EinwilligungLesen(parameter.get('einwilligung') ?? 'erteilt')
  const aktuell = parameter.get('widerruf') === '1' ? 'widerrufen' : einwilligung

  React.useEffect(() => {
    document.documentElement.setAttribute('data-workspace-theme', thema)
    document.documentElement.classList.toggle('dark', thema === 'dark')
    if (parameter.get('flag') === '1') {
      window.localStorage.setItem('airalo-p2', 'an')
    }
  }, [parameter, thema])

  return (
    <div
      className="workspace-shell min-w-0"
      data-workspace-theme={thema}
      data-white-mint="home"
      data-airalo-p2-harness={modus}
      style={{
        minHeight: '100vh',
        background: thema === 'dark' ? '#111514' : '#F2F7F4',
        padding: '1rem',
      }}
    >
      {modus === 'produkt' ? (
        <main data-airalo-p2-produkt="">
          <p>Organisieren bleibt unverändert.</p>
          <AiraloP2Einbindung />
        </main>
      ) : (
        <main>
          <InternetUnterwegsLink
            aufenthalte={aufenthalteFuer(fall)}
            einwilligung={einwilligung}
            aktuelleEinwilligung={aktuell}
            harness
            art={art}
          />
        </main>
      )}
    </div>
  )
}

export function mountAiraloP2Harness() {
  const wurzel = document.getElementById('root')
  if (!wurzel) return
  createRoot(wurzel).render(<Flaeche />)
}

if (typeof document !== 'undefined' && document.getElementById('root')) {
  mountAiraloP2Harness()
}
