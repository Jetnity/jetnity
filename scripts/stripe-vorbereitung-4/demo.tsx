// Nur im isolierten Playwright-Dokument. Ausschliesslich die echten Anzeigedaten
// und der gewählte Bedienvorgang passieren die Grenze zum lokalen Testprozess.
import { createRoot } from 'react-dom/client'
import Preiskarten from '@/components/abo/Preiskarten'
import KontoAbo from '@/components/abo/KontoAbo'
import AdminAbos from '@/components/abo/AdminAbos'
import type { ComponentProps } from 'react'

export type Ansicht =
  | { seite: 'preise'; angebot: ComponentProps<typeof Preiskarten>['angebot'] }
  | { seite: 'konto'; stand: ComponentProps<typeof KontoAbo>['stand'] }
  | { seite: 'admin'; stand: ComponentProps<typeof AdminAbos>['stand'] }

declare global {
  interface Window {
    anzeigen(ansicht: Ansicht): void
    auswahl(wert: string): Promise<void>
  }
}

const root = createRoot(document.getElementById('demo')!)
window.anzeigen = a => {
  root.render(a.seite === 'preise' ? <Preiskarten angebot={a.angebot} buchenAction={window.auswahl} />
    : a.seite === 'konto' ? <KontoAbo stand={a.stand} portalAction={window.auswahl} />
      : <AdminAbos stand={a.stand} />)
}
