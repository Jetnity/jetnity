import { createRoot } from 'react-dom/client'
import ReisedatenFelder from '@/components/trips/ReisedatenFelder'
import { reisedatenLesen } from '@/lib/trips/manuelle-reisedaten'
import { vorbereiteterAutofahrtvertrag } from '@/lib/trips/eigene-autofahrt'
import { useState } from 'react'
import { MOBILITY_MODE_BEZEICHNUNG } from '@/lib/mobility/domain'

function Isolated() {
  const [value, setValue] = useState(reisedatenLesen())
  return (
    <main style={{ padding: 16 }}>
      <h1>Isolierte eigene Autofahrt</h1>
      <ReisedatenFelder
        teil="haupt"
        kind="transfer"
        value={value}
        onChange={setValue}
        disabled={false}
        autofahrtvertrag={vorbereiteterAutofahrtvertrag}
      />
      <p data-mode={value.mobilityMode ?? ''}>{value.mobilityMode ? MOBILITY_MODE_BEZEICHNUNG[value.mobilityMode] : 'Noch offen'}</p>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<Isolated />)
