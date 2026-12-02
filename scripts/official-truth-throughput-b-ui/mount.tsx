// Isolierter lokaler Pruefstand. Wird von der Next-App nicht importiert.
import { StrictMode, useCallback, useId, useState } from 'react'
import { createRoot } from 'react-dom/client'
import EinreiseLaenderpruefer from '@/components/readiness/EinreiseLaenderpruefer'
import OfficialTruthThroughputB from '@/components/readiness/OfficialTruthThroughputB'
import type { Ladung } from '@/lib/admin/ladezustand'
import type { V3VisitorLoad } from '@/lib/readiness/official-truth-product-v3/visitor/controller'
import type { V3VisitorView } from '@/lib/readiness/official-truth-product-v3/visitor/presentation'

function Harness() {
  const scenarioId = useId()
  const [scenario, setScenario] = useState('off')
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const query: V3VisitorLoad = useCallback(async (input, signal) => {
    const response = await fetch('/query', {
      method: 'POST', signal,
      headers: { 'content-type': 'application/json', 'x-jetnity-synthetic-test': 'B' },
      body: JSON.stringify({ scenario, input }),
    })
    if (!response.ok) return { daten: null, fehler: { meldung: 'Synthetischer Transportfehler', wiederholbar: true } }
    return await response.json() as Ladung<V3VisitorView>
  }, [scenario])
  return <main className="min-h-screen bg-background text-foreground">
    <header data-test-header="public" className="sticky top-0 z-50 border-b border-black/5 bg-surface-75/95">
      <div className="mx-auto flex h-[73px] w-full max-w-7xl items-center px-4">
        <a href="#einreise-probe" className="text-sm font-semibold text-brand-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-600/15">Zum Inhalt</a>
      </div>
    </header>
    <div id="darstellung" role="group" aria-label="Darstellung" className="mx-auto mb-4 flex w-full max-w-3xl flex-wrap gap-2 px-2 pt-4">
      {(['light', 'dark'] as const).map((mode) => (
        <button key={mode} type="button" aria-pressed={theme === mode} onClick={() => setTheme(mode)} className="jet-wahl jet-wahl-kante min-h-11 px-4 text-sm font-semibold">
          {mode === 'light' ? 'Hell' : 'Dunkel'}
        </button>
      ))}
    </div>
    <div data-white-mint="home">
      <div id="einreise-probe" className="at-visitor-preview workspace-shell mx-auto min-w-0 max-w-4xl" data-workspace-theme={theme}>
        <div className="workspace-content">
          <EinreiseLaenderpruefer />
        </div>
      </div>
    </div>
    <details id="throughput-harness" className="mx-auto mt-8 w-full min-w-0 max-w-3xl rounded-2xl border border-border bg-card px-3 py-3 text-foreground">
      <summary className="min-h-11 cursor-pointer font-semibold">Isolierter Leser-Prüfstand, synthetisch</summary>
      <p className="py-2 text-sm leading-6">Synthetische Testdaten. Keine echte Einreiseauskunft.</p>
      <label htmlFor={scenarioId} className="text-sm font-semibold">Testfall</label>
      <select id={scenarioId} value={scenario} onChange={(event) => setScenario(event.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-border bg-card px-3">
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
      <OfficialTruthThroughputB key={scenario} surface="dev-harness" query={query} />
    </details>
  </main>
}

const root = document.getElementById('root')
if (!root) throw new Error('Pruefstand ohne Wurzel')
createRoot(root).render(<StrictMode><Harness /></StrictMode>)
