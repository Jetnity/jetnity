// Separate Regression der bestehenden Gastplanung. Keine RP-07-Daten.
import { useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import PlanpunktEditor from '@/components/trips/PlanpunktEditor'
import {
  gastPlanpunktAnlegen, gastPlanpunktEntfernen, gastreiseLadenNach, gastreiseSpeichern,
} from '@/lib/trips/gastspeicher'
import { beispielreise } from '@/lib/reiseaenderung/fixtures/reise'

function Gastplanung() {
  const [reise, setzen] = useState(() => {
    const r = beispielreise()
    r.days[0].items = []
    return gastreiseLadenNach(r.id) ?? gastreiseSpeichern(r)
  })
  const [neu, editor] = useState(false)
  const operation = useRef(0)
  return <main className="mx-auto max-w-xl space-y-4 p-4">
    <h1 className="text-title">{reise.title}</h1>
    {neu ? <PlanpunktEditor reise={reise} tagId={reise.days[0].id} generation={1}
      operationBeginnen={() => ++operation.current} operationAktuell={id => id === operation.current}
      onFertig={() => editor(false)} onAbbrechen={() => editor(false)}
      onAnlegen={async (dayId, daten) => {
        setzen(gastPlanpunktAnlegen(reise, { ...daten, dayId }))
        return null
      }} /> : <>
      <button className="min-h-11 rounded-control bg-primary px-4 font-semibold text-primary-foreground"
        onClick={() => editor(true)}>Eintrag hinzufügen</button>
      {reise.days.map(tag => <section key={tag.id}>
        <h2 className="text-subtitle">Tag {tag.dayIndex}</h2>
        {tag.items.map(item => <div className="flex items-center justify-between gap-3" key={item.id}>
          <span>{item.title}</span>
          <button className="min-h-11" aria-label={item.title + ' entfernen'}
            onClick={() => setzen(gastPlanpunktEntfernen(reise, item.id))}>Entfernen</button>
        </div>)}
      </section>)}
    </>}
  </main>
}

createRoot(document.getElementById('root')!).render(<Gastplanung />)
