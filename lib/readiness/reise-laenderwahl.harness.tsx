import { useState } from 'react'
import { createRoot } from 'react-dom/client'

import ReiseLaenderwahl from '@/components/readiness/ReiseLaenderwahl'

function Formular() {
  const [ziel, zielSetzen] = useState('PE')
  const [paesse, paesseSetzen] = useState(['CH', 'HR'])
  return <>
    <ReiseLaenderwahl
      vorbelegung={{ ziele: ['PA', 'CO', 'PE'], paesse: ['CH', 'HR'], personen: [], nichtUebernommen: [] }}
      ziel={ziel} zielSetzen={zielSetzen} paesse={paesse} paesseSetzen={paesseSetzen}
    />
    <button id="weiter">Weiter</button>
  </>
}

createRoot(document.getElementById('root')!).render(<Formular />)
