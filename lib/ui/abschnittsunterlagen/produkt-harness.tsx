import { createRoot } from 'react-dom/client'
import PlanpunktEditor from '@/components/trips/PlanpunktEditor'
import FlugBestand from '@/components/trips/FlugBestand'
import { aufenthaltFixture, aufenthaltFlugFixture } from '@/lib/trips/aufenthalt-fixture'
import { n12Punkt } from '@/lib/trips/n12-chronology-1/fixture'

const params = new URLSearchParams(location.search)
if (params.get('font') === '200') document.documentElement.style.fontSize = '200%'
const thema = params.get('theme') === 'dark' ? 'dark' : 'light'
const reise = aufenthaltFixture()
reise.days[2]!.items = [n12Punkt({
  id: 'act-1', kind: 'activity', title: 'TEST Markt', dayId: 'day-3', stageId: 'stage-b',
})]
const aktivitaet = reise.days[2]!.items[0]!
const flugreise = aufenthaltFlugFixture()

createRoot(document.getElementById('root')!).render(
  <div className="workspace-shell" data-workspace-theme={thema}>
    <main className="workspace-content" style={{ padding: 16 }}>
      <h1>Produktpfad ohne Abschnittsunterlagen</h1>
      <FlugBestand reise={flugreise} />
      <PlanpunktEditor
        reise={reise}
        tagId={aktivitaet.dayId!}
        item={aktivitaet}
        generation={1}
        onAnlegen={async () => null}
        onBearbeiten={async () => 'Unterlagen zu diesem Reiseabschnitt können noch nicht sicher gespeichert werden. Dein Entwurf bleibt erhalten.'}
        onFertig={() => undefined}
        onAbbrechen={() => undefined}
        operationBeginnen={() => 1}
        operationAktuell={() => true}
      />
    </main>
  </div>,
)
