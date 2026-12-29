'use client'

import * as React from 'react'
import { createRoot } from 'react-dom/client'

import Organisieren from '@/components/trips/organisieren/Organisieren'
import { n12Reise } from '@/lib/trips/n12-chronology-1/fixture'
import type { Suchkategorie } from '@/lib/trips/workspace-mode'
import type { Trip } from '@/types/trips'

function synthetischeReise(): Trip {
  const reise = n12Reise()
  reise.id = 'trip-airalo-p1-synth'
  reise.title = 'AIRALO-P1 Synthese'
  reise.stages = [
    { id: 'stage-jp', position: 1, name: 'Tokio', countryCode: 'JP', arrivalDate: '2026-06-02', departureDate: '2026-06-08', latitude: null, longitude: null, placeId: null },
    { id: 'stage-th', position: 2, name: 'Bangkok', countryCode: 'TH', arrivalDate: '2026-06-08', departureDate: '2026-06-14', latitude: null, longitude: null, placeId: null },
  ]
  return reise
}

function Flaeche() {
  const parameter = React.useMemo(() => new URLSearchParams(window.location.search), [])
  const thema = parameter.get('thema') === 'dark' ? 'dark' : 'light'
  const [tab, setTab] = React.useState<Suchkategorie>('fluege')
  const reise = React.useMemo(() => synthetischeReise(), [])

  React.useEffect(() => {
    document.documentElement.setAttribute('data-workspace-theme', thema)
    document.documentElement.classList.toggle('dark', thema === 'dark')
    if (parameter.get('flag') === '1') {
      ;(window as Window & { AIRALO_P1?: unknown }).AIRALO_P1 = true
    }
    if (parameter.get('speicher') === '1') {
      window.localStorage.setItem('airalo-p1', 'an')
    }
  }, [parameter, thema])

  return (
    <div
      className="workspace-shell min-w-0"
      data-workspace-theme={thema}
      data-white-mint="home"
      data-airalo-p1-organisieren=""
      style={{
        minHeight: '100vh',
        background: thema === 'dark' ? '#111514' : '#F2F7F4',
        padding: '1rem',
      }}
    >
      <Organisieren reise={reise} tab={tab} kategorieWaehlen={setTab} />
    </div>
  )
}

export function mountAiraloP1OrganisierenHarness() {
  const wurzel = document.getElementById('root')
  if (!wurzel) return
  createRoot(wurzel).render(<Flaeche />)
}

if (typeof document !== 'undefined' && document.getElementById('root')) {
  mountAiraloP1OrganisierenHarness()
}
