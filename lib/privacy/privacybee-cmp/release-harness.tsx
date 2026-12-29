// Only bundled by release.browser.test.ts. All documents and scripts are fulfilled locally.
import { useContext } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import Footer from '@/components/layout/Footer'
import { PrivacyBeeCmpClient } from '@/components/privacy/PrivacyBeeCmpClient'
import AktivitaetenBereich from '@/components/trips/AktivitaetenBereich'
import Aktivitaeten from '@/components/trips/organisieren/Aktivitaeten'
import AktivitaetenWidgetFreigabe, { AktivitaetenSuchkontext } from '@/components/trips/AktivitaetenWidgetFreigabe'
import Flugsuche from '@/components/trips/organisieren/Flugsuche'
import { airaloP1Provider } from '@/lib/providers/airalo/port'
import { discoverCarsWidgetFreigegeben } from '@/lib/providers/discovercars/widget/renderer'
import { stay22Rahmen } from '@/lib/providers/stay22/rahmen'
import { offenInReise } from '@/lib/trips/organisieren/offen'
import type { Trip } from '@/types/trips'
import { requestProductionExecution } from './produktion'

export type Probe = {
  reise: Trip
  remount: () => void
  realActivities: boolean
  unmountActivity: () => void
  renderActivity: (mode: 'render' | 'partner' | 'remount' | 'standalone' | 'other-trip' | 'other-stage') => void
  stay: () => void
  permissions: () => boolean[]
}

declare global {
  interface Window { cmpProbe: Probe }
}

const client = document.getElementById('client')!
const root = hydrateRoot(client, <PrivacyBeeCmpClient />)
const reise = window.cmpProbe.reise
const host = document.getElementById('stay')!
let stop: (() => void) | undefined
let generation = 0

window.cmpProbe.remount = () => {
  history.pushState(null, '', '/navigation')
  root.render(<PrivacyBeeCmpClient key={++generation} />)
}
window.cmpProbe.stay = () => {
  stop?.()
  stop = stay22Rahmen(host, 'https://www.stay22.com/embed/gm?aid=jetnity', phase => { host.dataset.phase = phase })
}
window.cmpProbe.permissions = () => [
  !!requestProductionExecution('twelvego', 'cmp-probe'),
  !!requestProductionExecution('discovercars', 'cmp-probe'),
  discoverCarsWidgetFreigegeben(),
  airaloP1Provider().angeboteLesen('CH').angefragt,
]

createRoot(document.getElementById('root')!).render(
  <div className="workspace-shell">
    <main className="workspace-content org-workspace mx-auto grid max-w-6xl gap-6 px-4 py-8">
      <Flugsuche reise={reise} offen={offenInReise(reise, [])} origin="https://flight.example" />
    </main>
    <div data-white-mint="home"><Footer /></div>
  </div>,
)

const bangkok = {
  id: 'geonames:1609350', name: 'Bangkok', typ: 'city', countryCode: 'TH', country: 'Thailand',
  source: 'geonames', sourceId: '1609350', region: null, lat: null, lon: null, iata: null, keywords: null,
} as const
const orte = new Map([[bangkok.id, bangkok]])
const trip = { ...reise, stages: [{ ...reise.stages[0]!, placeId: bangkok.id }] }
const activities = document.getElementById('activities')!
let activityRoot = createRoot(activities)
let revision = 0
let formKey = 0
let partnerKey = 0

function Partner({ version, organisierenEtappe, sichtbar }: {
  version: number
  organisierenEtappe?: string
  sichtbar?: boolean
}) {
  const suche = useContext(AktivitaetenSuchkontext)
  if (!suche) throw new Error('Fehlende Suchabsicht')
  return window.cmpProbe.realActivities
    ? <AktivitaetenBereich key={version} sichtbar={sichtbar} reise={trip} organisierenEtappe={organisierenEtappe} bestaetigteOrte={orte} />
    : <AktivitaetenWidgetFreigabe suche={suche} gesperrt={null}>
        <iframe title="Synthetische Aktivität" src="https://activity.example/" />
      </AktivitaetenWidgetFreigabe>
}

window.cmpProbe.unmountActivity = () => {
  activityRoot.unmount()
  activityRoot = createRoot(activities)
}

window.cmpProbe.renderActivity = mode => {
  if (mode === 'standalone' || mode === 'other-trip' || mode === 'other-stage') {
    const stage = trip.stages[0]!
    const independent = {
      ...trip, days: [], id: mode === 'other-trip' ? 'second-trip' : trip.id,
      stages: [mode === 'other-stage' ? { ...stage, id: 'second-stage' } : stage],
    }
    activityRoot.render(
      <div data-view={mode} data-revision={++revision}>
        <AktivitaetenBereich reise={independent} bestaetigteOrte={orte} />
      </div>,
    )
    return
  }
  if (mode === 'remount') formKey++
  if (mode === 'partner') partnerKey++
  activityRoot.render(
    <div data-organisieren-suche="aktivitaeten" data-revision={++revision}>
      <Aktivitaeten key={formKey} reise={trip} startId={trip.stages[0]!.id} partner={<Partner version={partnerKey} />} />
    </div>,
  )
}
window.cmpProbe.renderActivity('render')
