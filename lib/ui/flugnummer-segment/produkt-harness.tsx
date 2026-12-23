import { createRoot } from 'react-dom/client'
import FlugBestand from '@/components/trips/FlugBestand'
import { n12Punkt, n12Reise } from '@/lib/trips/n12-chronology-1/fixture'
import type { RoutePunkt } from '@/lib/route/domain'
import type { Trip } from '@/types/trips'

const zrh: RoutePunkt = { airportCode: 'ZRH', city: 'Zürich', countryCode: 'CH', country: 'Schweiz' }
const doh: RoutePunkt = { airportCode: 'DOH', city: 'Doha', countryCode: 'QA', country: 'Katar' }
const bkk: RoutePunkt = { airportCode: 'BKK', city: 'Bangkok', countryCode: 'TH', country: 'Thailand' }

function reise(): Trip {
  const basis = n12Reise()
  return {
    ...basis,
    id: 'trip-flugnummer-produkt',
    days: [{
      id: 'day-1', dayIndex: 1, stageId: null, dayDate: '2027-01-10', title: null,
      items: [n12Punkt({
        id: 'flug-1', kind: 'flight', title: 'Zürich → Bangkok', dayId: 'day-1',
        startsOn: '2027-01-10', startsAt: '09:00', endsOn: '2027-01-11', endsAt: '07:00',
        routeItinerary: {
          v: 1, type: 'flight_route_itinerary',
          legs: [{ segments: [
            { origin: zrh, destination: doh, departureDate: '2027-01-10', departureTime: '09:00', arrivalDate: '2027-01-10', arrivalTime: '18:00' },
            { origin: doh, destination: bkk, departureDate: '2027-01-10', departureTime: '20:00', arrivalDate: '2027-01-11', arrivalTime: '07:00' },
          ] }],
        },
      })],
    }],
    ohneTag: [],
  }
}

const thema = new URLSearchParams(location.search).get('theme') === 'dark' ? 'dark' : 'light'
createRoot(document.getElementById('root')!).render(
  <div className="workspace-shell" data-workspace-theme={thema}>
    <main style={{ padding: 16 }}>
      <h1>Produktpfad ohne Flugnummernfeld</h1>
      <FlugBestand
        reise={reise()}
        onFlugRouteManuell={async () => 'Die Flugroute kann hier nicht gespeichert werden.'}
      />
    </main>
  </div>,
)
