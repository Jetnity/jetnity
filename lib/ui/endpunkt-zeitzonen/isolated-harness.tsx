import { createRoot } from 'react-dom/client'
import EndpunktZeitzonenFelder from '@/components/trips/EndpunktZeitzonenFelder'
import { useState } from 'react'

function Isolated() {
  const [departureTimeZone, setDepartureTimeZone] = useState<string | null>('Europe/Zurich')
  const [arrivalTimeZone, setArrivalTimeZone] = useState<string | null>('Asia/Bangkok')
  return (
    <main style={{ padding: 16 }}>
      <h1>Isolierte Endpunktzeitzonen</h1>
      <EndpunktZeitzonenFelder
        departureTimeZone={departureTimeZone}
        arrivalTimeZone={arrivalTimeZone}
        disabled={false}
        punkt={{ kind: 'transfer', startsOn: '2027-01-10', startsAt: '18:00', endsOn: '2027-01-11', endsAt: '10:00' }}
        onChange={(next) => { setDepartureTimeZone(next.departureTimeZone); setArrivalTimeZone(next.arrivalTimeZone) }}
      />
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<Isolated />)
