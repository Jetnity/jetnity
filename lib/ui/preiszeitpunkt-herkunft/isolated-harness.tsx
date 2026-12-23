import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import PlanpunktEditor from '@/components/trips/PlanpunktEditor'
import { GespeicherterPreisstand } from '@/components/trips/LeistungsStatus'
import TripWorkspaceKosten from '@/components/trips/TripWorkspaceKosten'
import { kostenbild } from '@/lib/trips/kostenbild'
import { vorbereiteterPreiszeitpunktvertrag, type PlanpunktMitPreisnachweis } from '@/lib/trips/preiszeitpunkt-herkunft'
import { aufenthaltFixture } from '@/lib/trips/aufenthalt-fixture'
import type { CommercialProvenance } from '@/lib/commercial-provenance/domain'
import type { Trip } from '@/types/trips'

const params = new URLSearchParams(location.search)
if (params.get('font') === '200') document.documentElement.style.fontSize = '200%'

const provenance: CommercialProvenance = {
  domain: 'hotels',
  quelle: { providerId: 'fixture', providerBelegt: true, sourceKind: 'persisted_snapshot', sourceLabel: 'Fixture' },
  referenz: { externalRef: 'stay-1', providerOfferId: 'stay-1', referenzIstKeinTrust: true },
  zeit: { retrievedAt: '2026-12-20T09:15:00Z', observedAt: '2026-12-20T09:15:00Z', freshUntil: null },
  waehrung: { requestedCurrency: 'CHF', quotedCurrency: 'CHF' },
  preis: { amount: 300, amountStatus: 'quoted' },
  persistenz: 'snapshot',
  affiliate: { status: 'absent', partnerId: null, clickId: null, attributionRef: null },
  availabilityStatus: 'unknown',
  vergleichsschluessel: null,
}

function reise(): Trip {
  const basis = aufenthaltFixture()
  basis.budgetAmount = 800
  basis.days[0]!.items[0] = { ...basis.days[0]!.items[0]!, priceOrigin: 'user_intake', priceAsOf: '2026-12-23' } as PlanpunktMitPreisnachweis
  basis.days[4]!.items[0] = { ...basis.days[4]!.items[0]!, priceOrigin: 'user_intake' } as PlanpunktMitPreisnachweis
  return basis
}

function Isolated() {
  const [aktuell, setAktuell] = useState(reise)
  const [offen, setOffen] = useState(false)
  const thema = params.get('theme') === 'dark' ? 'dark' : 'light'
  const ferry = aktuell.days[0]!.items[0]!
  const train = aktuell.days[4]!.items[0]!
  const stay = { ...aktuell.days[1]!.items[0]!, provider: 'fixture', externalRef: 'stay-1' }
  return (
    <div className="workspace-shell" data-workspace-theme={thema}>
      <main style={{ padding: 16 }}>
        <h1>Isolierter Preiszeitpunkt und Herkunft</h1>
        <section data-fall="nutzer-mit-stand">
          <h2>Nachtfähre</h2>
          <GespeicherterPreisstand punkt={ferry} />
        </section>
        <section data-fall="nutzer-ohne-stand">
          <h2>Zug</h2>
          <GespeicherterPreisstand punkt={train} />
        </section>
        <section data-fall="unbekannt">
          <h2>Unterkunft ohne Nachweis</h2>
          <GespeicherterPreisstand punkt={{ ...stay, priceOrigin: null, priceAsOf: null }} />
        </section>
        <section data-fall="anbieter">
          <h2>Synthetischer geschützter Anbieterpreis</h2>
          <GespeicherterPreisstand punkt={stay} provenance={provenance} />
        </section>
        <TripWorkspaceKosten bild={kostenbild(aktuell)} onItem={() => undefined} />
        <button type="button" className="min-h-11 min-w-11 rounded-full border px-4" onClick={() => setOffen(true)}>Fähre bearbeiten</button>
        {offen && <PlanpunktEditor
          reise={aktuell}
          tagId={ferry.dayId!}
          item={ferry}
          generation={1}
          preiszeitpunktvertrag={vorbereiteterPreiszeitpunktvertrag}
          onAnlegen={async () => null}
          onBearbeiten={async (_original, change) => {
            if (change.art !== 'inhalt') return null
            const stand = change.inhalt.priceAsOf
            if (stand && !/^\d{4}-\d{2}-\d{2}$/.test(stand)) return 'Bitte prüfe Herkunft und Preisstand. Ein Datum bleibt ein Datum; eine Uhrzeit wird nicht ergänzt.'
            setAktuell((bisher) => ({
              ...bisher,
              days: bisher.days.map((tag) => ({
                ...tag,
                items: tag.items.map((item) => item.id !== ferry.id ? item : { ...item, priceAsOf: stand ?? null }),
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
