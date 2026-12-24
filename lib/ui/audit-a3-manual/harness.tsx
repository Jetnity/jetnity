import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import ReiseAenderungManuell from '@/components/trips/ReiseAenderungManuell'
import PlanpunktEditor from '@/components/trips/PlanpunktEditor'
import FlugBestand from '@/components/trips/FlugBestand'
import GlobalError from '@/app/global-error'
import { fixture } from '@/scripts/direct-trip-editing-1/fixture'
import { gastspeicherLaden, gastreiseSpeichern } from '@/lib/trips/gastspeicher'
import { vorbereiteterWeitereNutzerpreiseVertrag } from '@/lib/trips/weitere-nutzerpreise'
import { vorbereiteterPreiszeitpunktvertrag } from '@/lib/trips/preiszeitpunkt-herkunft'
import { vorbereiteterPreisvertrag } from '@/lib/trips/unterkunft-nutzerpreis'
import { aufenthaltFixture, aufenthaltFlugFixture } from '@/lib/trips/aufenthalt-fixture'
import { n12Punkt } from '@/lib/trips/n12-chronology-1/fixture'
import type { Trip } from '@/types/trips'

/** Seed the single active guest trip so confirm/undo roundtrips use real storage. */
function gastBasis(): Trip {
  const basis = fixture()
  const aktiv = gastspeicherLaden().aktiv
  if (aktiv?.id === basis.id) return aktiv
  try {
    return gastreiseSpeichern(basis)
  } catch {
    // Replace a leftover active trip from a previous harness visit.
    localStorage.removeItem('jetnity:reise:v3')
    return gastreiseSpeichern(basis)
  }
}

const params = new URLSearchParams(location.search)
if (params.get('font') === '200') document.documentElement.style.fontSize = '200%'
const thema = params.get('theme') === 'dark' ? 'dark' : 'light'
const fall = params.get('fall') ?? 'stammdaten'

function preisReise(): Trip {
  const basis = aufenthaltFixture()
  basis.budgetAmount = 800
  basis.days[2]!.items = [n12Punkt({
    id: 'act-1', kind: 'activity', title: 'TEST Markt', dayId: 'day-3', stageId: 'stage-b',
    startsOn: '2026-12-11', priceAmount: 40, priceCurrency: 'USD',
  })]
  const flug = aufenthaltFlugFixture().days[0]!.items[0]!
  basis.days[0]!.items = [...basis.days[0]!.items, { ...flug, dayId: 'day-1', stageId: 'stage-a' }]
  const stay = basis.days.flatMap((d) => d.items).find((i) => i.kind === 'stay')
  if (stay) {
    Object.assign(stay, {
      userStayPrice: { amountMinor: 12000, currency: 'CHF' },
    })
  }
  return basis
}

function Stammdaten() {
  const [reise, setReise] = useState(() => gastBasis())
  return (
    <div className="workspace-shell" data-workspace-theme={thema} data-fall="stammdaten">
      <main style={{ padding: 16 }}>
        <h1>Manuelle Stammdaten</h1>
        <ReiseAenderungManuell
          reise={reise}
          quelle="guest"
          onGespeichert={(trip) => { if (trip) setReise(trip) }}
          onSperre={() => undefined}
          onNeu={() => setReise(gastBasis())}
        />
      </main>
    </div>
  )
}

function Preise({ vertrag }: { vertrag: boolean }) {
  const [aktuell, setAktuell] = useState(preisReise)
  const [ziel, setZiel] = useState<'activity' | 'stay' | null>('activity')
  const aktivitaet = aktuell.days[2]!.items[0]!
  const stay = aktuell.days.flatMap((d) => d.items).find((i) => i.kind === 'stay')!
  const item = ziel === 'stay' ? stay : aktivitaet
  return (
    <div className="workspace-shell" data-workspace-theme={thema} data-fall={vertrag ? 'preise-isoliert' : 'preise-produkt'}>
      <main style={{ padding: 16 }}>
        <h1>{vertrag ? 'Isolierte Preise' : 'Produktpfad Preise'}</h1>
        <section data-fall="flug">
          <h2>Flug</h2>
          <FlugBestand
            reise={aktuell}
            weitereNutzerpreiseVertrag={vertrag ? vorbereiteterWeitereNutzerpreiseVertrag : undefined}
            preiszeitpunktvertrag={vertrag ? vorbereiteterPreiszeitpunktvertrag : undefined}
            // Product path never wires flight-price save; only the isolated PREPARED contract does.
            onFlugPreisManuell={vertrag ? async (itemId, preis) => {
              setAktuell((bisher) => ({
                ...bisher,
                days: bisher.days.map((tag) => ({
                  ...tag,
                  items: tag.items.map((punkt) => punkt.id !== itemId ? punkt : { ...punkt, ...preis }),
                })),
              }))
              return null
            } : undefined}
          />
        </section>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="min-h-11 rounded-full border px-4" onClick={() => setZiel('activity')}>Aktivität öffnen</button>
          <button type="button" className="min-h-11 rounded-full border px-4" onClick={() => setZiel('stay')}>Aufenthalt öffnen</button>
          <button type="button" className="min-h-11 rounded-full border px-4" onClick={() => setZiel(null)}>Schliessen</button>
        </div>
        {ziel && item && <PlanpunktEditor
          reise={aktuell}
          tagId={item.dayId!}
          item={item}
          generation={1}
          preisvertrag={vertrag && item.kind === 'stay' ? vorbereiteterPreisvertrag : undefined}
          weitereNutzerpreiseVertrag={vertrag ? vorbereiteterWeitereNutzerpreiseVertrag : undefined}
          preiszeitpunktvertrag={vertrag ? vorbereiteterPreiszeitpunktvertrag : undefined}
          onAnlegen={async () => null}
          onBearbeiten={async () => null}
          onFertig={() => setZiel(null)}
          onAbbrechen={() => setZiel(null)}
          operationBeginnen={() => 1}
          operationAktuell={() => true}
        />}
      </main>
    </div>
  )
}

function Fehlergrenze() {
  return (
    <GlobalError
      error={Object.assign(new Error('INTERNER_STACKTRACE_DARF_NICHT_SICHTBAR'), { digest: 'audit-a3-digest' })}
      reset={() => undefined}
    />
  )
}

if (fall === 'global-error') {
  // GlobalError replaces the root layout and owns <html>/<body>.
  document.open()
  document.write('<div id="global-error-root" data-fall="global-error"></div>')
  document.close()
  createRoot(document.getElementById('global-error-root')!).render(<Fehlergrenze />)
} else {
  const root = document.getElementById('root')!
  if (fall === 'preise-isoliert') createRoot(root).render(<Preise vertrag />)
  else if (fall === 'preise-produkt') createRoot(root).render(<Preise vertrag={false} />)
  else createRoot(root).render(<Stammdaten />)
}
