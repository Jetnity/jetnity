// Only bundled by release.browser.test.ts. All documents and scripts are fulfilled locally.
import { createRoot, hydrateRoot } from 'react-dom/client'
import Footer from '@/components/layout/Footer'
import { PrivacyBeeCmpClient } from '@/components/privacy/PrivacyBeeCmpClient'
import AktivitaetenWidgetFreigabe from '@/components/trips/AktivitaetenWidgetFreigabe'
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
    <div data-organisieren-suche="aktivitaeten">
      <form onSubmit={e => e.preventDefault()}><button type="submit">Aktivitäten suchen</button></form>
      <AktivitaetenWidgetFreigabe gesperrt={null}>
        <iframe title="Synthetische Aktivität" src="https://activity.example/" />
      </AktivitaetenWidgetFreigabe>
    </div>
  </div>,
)
