'use client'

import * as React from 'react'
import { createRoot } from 'react-dom/client'

import { FeedPreviewAnsicht, FeedPreviewGeschlossen } from '@/components/trips/organisieren/esim-link/FeedPreview'
import { airaloP2FeedLesen } from '@/lib/providers/airalo-link/parser'
import { AIRALO_P2_SYNTHETISCHES_XML } from '@/lib/trips/airalo-p2-link/fixture'

function Flaeche() {
  const parameter = React.useMemo(() => new URLSearchParams(window.location.search), [])
  const thema = parameter.get('thema') === 'dark' ? 'dark' : 'light'
  const geschlossen = parameter.get('geschlossen') === '1'
  const lesung = React.useMemo(() => airaloP2FeedLesen(AIRALO_P2_SYNTHETISCHES_XML, '2026-12-29'), [])

  React.useEffect(() => {
    document.documentElement.setAttribute('data-workspace-theme', thema)
    document.documentElement.classList.toggle('dark', thema === 'dark')
  }, [thema])

  return (
    <div
      data-workspace-theme={thema}
      data-white-mint="home"
      data-airalo-p2-preview-harness={geschlossen ? 'geschlossen' : 'fixture'}
      style={{ minHeight: '100vh', background: thema === 'dark' ? '#111514' : '#F2F7F4' }}
    >
      {geschlossen ? <FeedPreviewGeschlossen grund="SCHUTZ" /> : <FeedPreviewAnsicht lesung={lesung} status="FIXTURE" abrufzeit={null} />}
    </div>
  )
}

export function mountAiraloP2PreviewHarness() {
  const wurzel = document.getElementById('root')
  if (!wurzel) return
  createRoot(wurzel).render(<Flaeche />)
}

if (typeof document !== 'undefined' && document.getElementById('root')) {
  mountAiraloP2PreviewHarness()
}
