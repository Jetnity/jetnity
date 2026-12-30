import { useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'

import FlughafenSuche from '@/components/airports/FlughafenSuche'
import type { FlughafenAuswahl } from './auswahl'

export type Messung = { iata: string | null; name: string | null; text: string }

const panama = { iata: 'PTY', name: 'Panama City (PTY)' }
const cusco = { iata: 'CUZ', name: 'Cusco (CUZ)' }

function Formular() {
  const [wert, setzen] = useState<FlughafenAuswahl | null>(location.search === '?leer' ? null : panama)
  const feld = useRef<HTMLInputElement>(null)
  const protokoll = useRef<HTMLOutputElement>(null)

  // Den DOM-Wert des ersten Commits festhalten, bevor ein passiver Effekt ihn korrigieren könnte.
  useLayoutEffect(() => {
    const messung: Messung = { iata: wert?.iata ?? null, name: wert?.name ?? null, text: feld.current!.value }
    protokoll.current!.append(JSON.stringify(messung) + '\n')
  }, [wert])

  return (
    <>
      <label htmlFor="rueckflug">Rückflug ab</label>
      <FlughafenSuche inputId="rueckflug" inputRef={feld} value={wert} onChange={setzen} kompakt />
      <button onClick={() => setzen(panama)}>Panama</button>
      <button onClick={() => setzen(cusco)}>Cusco</button>
      <output ref={protokoll} hidden />
    </>
  )
}

createRoot(document.getElementById('root')!).render(<Formular />)
