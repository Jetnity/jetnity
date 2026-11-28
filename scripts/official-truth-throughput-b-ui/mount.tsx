// Isolierter lokaler Pruefstand. Wird von der Next-App nicht importiert.
import { StrictMode, useCallback, useId, useState } from 'react'
import { createRoot } from 'react-dom/client'
import OfficialTruthThroughputB from '@/components/readiness/OfficialTruthThroughputB'
import type { Ladung } from '@/lib/admin/ladezustand'
import type { V3VisitorLoad } from '@/lib/readiness/official-truth-product-v3/visitor/controller'
import type { V3VisitorView } from '@/lib/readiness/official-truth-product-v3/visitor/presentation'

function Harness() {
  const scenarioId = useId()
  const [scenario, setScenario] = useState('off')
  const query: V3VisitorLoad = useCallback(async (input, signal) => {
    const response = await fetch('/query', {
      method: 'POST', signal,
      headers: { 'content-type': 'application/json', 'x-jetnity-synthetic-test': 'B' },
      body: JSON.stringify({ scenario, input }),
    })
    if (!response.ok) return { daten: null, fehler: { meldung: 'Synthetischer Transportfehler', wiederholbar: true } }
    return await response.json() as Ladung<V3VisitorView>
  }, [scenario])
  return <main className="min-h-screen bg-background px-2 py-4 text-foreground">
    <aside className="mx-auto mb-4 grid w-full min-w-0 max-w-3xl gap-2 rounded-2xl border border-border bg-citrus-300 px-3 py-3" aria-label="Isolierte Testumgebung">
      <p className="font-semibold">Synthetische Testdaten · Keine echte Einreiseauskunft</p>
      <label htmlFor={scenarioId} className="text-sm font-semibold">Testfall</label>
      <select id={scenarioId} value={scenario} onChange={(event) => setScenario(event.target.value)} className="min-h-11 rounded-xl border border-border bg-card px-3">
        <option value="off">Schalter aus</option>
        <option value="ch">Synthetisch Schweiz</option>
        <option value="de">Synthetisch Deutschland</option>
        <option value="at">Synthetisch Österreich</option>
        <option value="both">Schweiz und Deutschland</option>
        <option value="expired">Abgelaufener Beleg</option>
        <option value="contradict">Widerspruch</option>
        <option value="bad-url">Fremde Adresse</option>
        <option value="null-regime">Regime leer</option>
        <option value="race">Langsame Schweiz, schnelles Deutschland</option>
        <option value="transport-error">Transportfehler</option>
      </select>
    </aside>
    <OfficialTruthThroughputB key={scenario} surface="dev-harness" query={query} />
  </main>
}

const root = document.getElementById('root')
if (!root) throw new Error('Pruefstand ohne Wurzel')
createRoot(root).render(<StrictMode><Harness /></StrictMode>)
