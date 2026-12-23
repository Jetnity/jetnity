import { createRoot } from 'react-dom/client'
import PlanpunktEditor from '@/components/trips/PlanpunktEditor'
import { GespeicherterPreisstand } from '@/components/trips/LeistungsStatus'
import { aufenthaltFixture } from '@/lib/trips/aufenthalt-fixture'

const params = new URLSearchParams(location.search)
if (params.get('font') === '200') document.documentElement.style.fontSize = '200%'
const thema = params.get('theme') === 'dark' ? 'dark' : 'light'
const reise = aufenthaltFixture()
const ferry = reise.days[0]!.items[0]!

createRoot(document.getElementById('root')!).render(
  <div className="workspace-shell" data-workspace-theme={thema}>
    <main style={{ padding: 16 }}>
      <h1>Produktpfad ohne Preiszeitpunktfelder</h1>
      <GespeicherterPreisstand punkt={ferry} />
      <PlanpunktEditor
        reise={reise}
        tagId={ferry.dayId!}
        item={ferry}
        generation={1}
        onAnlegen={async () => null}
        onBearbeiten={async () => 'Preiszeitpunkt und Herkunft können noch nicht sicher gespeichert werden. Dein Entwurf bleibt erhalten.'}
        onFertig={() => undefined}
        onAbbrechen={() => undefined}
        operationBeginnen={() => 1}
        operationAktuell={() => true}
      />
    </main>
  </div>,
)
