import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import TripWorkspacePlan from '@/components/trips/TripWorkspacePlan'
import { gastreiseSpeichern, gastspeicherLaden } from '@/lib/trips/gastspeicher'
import { kontoFolgeLesen } from '@/lib/trips/rp06-reihenfolge-integration-1/konto'
import type { Trip } from '@/types/trips'
import { beispiel } from '@/scripts/workspace-rp06-reihenfolge-prep-1/beispiel'
import { PlanMitReihenfolge } from './PlanMitReihenfolge'

export type Fall = 'standard' | 'tasten' | 'speichern' | 'konflikt'

function Reiseplan({ aktiv, konto }: { aktiv: boolean; konto: Trip | null }) {
  const [reise, setReise] = useState(() => {
    if (konto) return konto
    const alt = gastspeicherLaden().aktiv
    if (alt) return alt
    const start = beispiel()
    Object.assign(start.days[2]!.items[0]!, { kind: 'flight', title: 'Flug nach Split', endsAt: '10:15' })
    return gastreiseSpeichern(start)
  })
  const [tag, setTag] = useState(konto?.days[0]?.id ?? 'day-3')
  const [gebunden, setGebunden] = useState(false)
  const Plan = aktiv ? PlanMitReihenfolge : TripWorkspacePlan
  return (
    <main className="workspace-content mx-auto min-w-0 max-w-3xl p-3" data-gebunden={gebunden}>
      <Plan quelle={konto ? 'account' : 'guest'} reise={reise} ohneTag={reise.ohneTag} onReiseGespeichert={setReise}
        kanonischerTagId={tag} onTagWechseln={setTag} onEditorAktiv={setGebunden}
        onPunktAnlegen={async () => null} onPunktEntfernen={async () => null} onPunktBearbeiten={async () => null} />
    </main>
  )
}

async function pruefen(root: HTMLElement) {
  Object.defineProperty(window, 'PrivacyBee', { value: {
    hasExplicitConsent: () => true, getConsent: (art: string) => ['SECURITY_STORAGE', 'FUNCTIONALITY_STORAGE'].includes(art),
  } })
  const konto = root.dataset.konto ? await kontoFolgeLesen(root.dataset.konto) : null
  if (root.dataset.konto && !konto) throw new Error('Synthetische Kontoreise fehlt')
  createRoot(root).render(<Reiseplan konto={konto} aktiv={root.dataset.fall !== 'standard'} />)
}

if (typeof document !== 'undefined') {
  const root = document.getElementById('root')
  if (root) void pruefen(root)
}
