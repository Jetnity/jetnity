import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import PlanpunktEditor from '@/components/trips/PlanpunktEditor'
import FlugBestand from '@/components/trips/FlugBestand'
import { GespeicherterPreisstand } from '@/components/trips/LeistungsStatus'
import TripWorkspaceKosten from '@/components/trips/TripWorkspaceKosten'
import { kostenbild } from '@/lib/trips/kostenbild'
import { vorbereiteterWeitereNutzerpreiseVertrag } from '@/lib/trips/weitere-nutzerpreise'
import { vorbereiteterPreiszeitpunktvertrag } from '@/lib/trips/preiszeitpunkt-herkunft'
import { aufenthaltFixture, aufenthaltFlugFixture } from '@/lib/trips/aufenthalt-fixture'
import { n12Punkt } from '@/lib/trips/n12-chronology-1/fixture'
import type { Trip } from '@/types/trips'

const params = new URLSearchParams(location.search)
if (params.get('font') === '200') document.documentElement.style.fontSize = '200%'

function reise(): Trip {
  const basis = aufenthaltFixture()
  basis.budgetAmount = 800
  basis.days[2]!.items = [n12Punkt({
    id: 'act-1', kind: 'activity', title: 'TEST Markt', dayId: 'day-3', stageId: 'stage-b',
    startsOn: '2026-12-11', priceAmount: 40, priceCurrency: 'USD',
  })]
  const flug = aufenthaltFlugFixture().days[0]!.items[0]!
  basis.days[0]!.items = [...basis.days[0]!.items, { ...flug, dayId: 'day-1', stageId: 'stage-a' }]
  return basis
}

function Isolated() {
  const [aktuell, setAktuell] = useState(reise)
  const [offen, setOffen] = useState(false)
  const thema = params.get('theme') === 'dark' ? 'dark' : 'light'
  const aktivitaet = aktuell.days[2]!.items[0]!
  return (
    <div className="workspace-shell" data-workspace-theme={thema}>
      <main style={{ padding: 16 }}>
        <h1>Isolierte weitere Nutzerpreise</h1>
        <section data-fall="flug">
          <h2>Manueller Flug</h2>
          <FlugBestand
            reise={aktuell}
            weitereNutzerpreiseVertrag={vorbereiteterWeitereNutzerpreiseVertrag}
            preiszeitpunktvertrag={vorbereiteterPreiszeitpunktvertrag}
            onFlugPreisManuell={async (itemId, preis) => {
              setAktuell((bisher) => ({
                ...bisher,
                days: bisher.days.map((tag) => ({
                  ...tag,
                  items: tag.items.map((item) => item.id !== itemId ? item : { ...item, ...preis }),
                })),
              }))
              return null
            }}
          />
        </section>
        <section data-fall="aktivitaet">
          <h2>Aktivität</h2>
          <GespeicherterPreisstand punkt={aktivitaet} />
          <button type="button" className="min-h-11 min-w-11 rounded-full border px-4" onClick={() => setOffen(true)}>Aktivität bearbeiten</button>
        </section>
        <section data-fall="fehlend">
          <h2>Fehlender Preis</h2>
          <GespeicherterPreisstand punkt={{ ...aktivitaet, id: 'act-offen', priceAmount: null, priceCurrency: null }} />
        </section>
        <TripWorkspaceKosten bild={kostenbild(aktuell)} onItem={() => undefined} />
        {offen && <PlanpunktEditor
          reise={aktuell}
          tagId={aktivitaet.dayId!}
          item={aktivitaet}
          generation={1}
          weitereNutzerpreiseVertrag={vorbereiteterWeitereNutzerpreiseVertrag}
          preiszeitpunktvertrag={vorbereiteterPreiszeitpunktvertrag}
          onAnlegen={async () => null}
          onBearbeiten={async (_original, change) => {
            if (change.art !== 'inhalt' || !change.inhalt.nutzerpreis) return 'Bitte prüfe Betrag und Währung.'
            const preis = change.inhalt.nutzerpreis
            if ((preis.priceAmount === null) !== (preis.priceCurrency === null)) return 'Betrag und Währung gehören zusammen.'
            setAktuell((bisher) => ({
              ...bisher,
              days: bisher.days.map((tag) => ({
                ...tag,
                items: tag.items.map((item) => item.id !== aktivitaet.id ? item : { ...item, ...preis }),
              })),
            }))
            setOffen(false)
            return null
          }}
          onFertig={() => setOffen(false)}
          onAbbrechen={() => setOffen(false)}
          operationBeginnen={() => 1}
          operationAktuell={() => true}
        />}
      </main>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<Isolated />)
