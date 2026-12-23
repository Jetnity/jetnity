import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import FlugBestand from '@/components/trips/FlugBestand'
import { vorbereiteterFlugnummernvertrag } from '@/lib/trips/flugnummer-segment'
import { n12Punkt, n12Reise } from '@/lib/trips/n12-chronology-1/fixture'
import type { RoutePunkt } from '@/lib/route/domain'
import type { Trip } from '@/types/trips'

const zrh: RoutePunkt = { airportCode: 'ZRH', city: 'Zürich', countryCode: 'CH', country: 'Schweiz' }
const dxb: RoutePunkt = { airportCode: 'DOH', city: 'Doha', countryCode: 'QA', country: 'Katar' }
const bkk: RoutePunkt = { airportCode: 'BKK', city: 'Bangkok', countryCode: 'TH', country: 'Thailand' }
const params = new URLSearchParams(location.search)
if (params.get('font') === '200') document.documentElement.style.fontSize = '200%'

function reise(): Trip {
  const basis = n12Reise()
  return {
    ...basis,
    id: 'trip-flugnummer',
    days: [{
      id: 'day-1', dayIndex: 1, stageId: null, dayDate: '2027-01-10', title: null,
      items: [n12Punkt({
        id: 'flug-1', kind: 'flight', title: 'Zürich → Bangkok', dayId: 'day-1',
        startsOn: '2027-01-10', startsAt: '09:00', endsOn: '2027-01-11', endsAt: '07:00',
        routeItinerary: {
          v: 1, type: 'flight_route_itinerary',
          legs: [{ segments: [
            { origin: zrh, destination: dxb, departureDate: '2027-01-10', departureTime: '09:00', arrivalDate: '2027-01-10', arrivalTime: '18:00', flightNumber: 'EK 88' } as never,
            { origin: dxb, destination: bkk, departureDate: '2027-01-10', departureTime: '20:00', arrivalDate: '2027-01-11', arrivalTime: '07:00' },
          ] }],
        },
      })],
    }],
    ohneTag: [],
  }
}

function Isolated() {
  const [aktuell, setAktuell] = useState(reise)
  const thema = params.get('theme') === 'dark' ? 'dark' : 'light'
  return (
    <div className="workspace-shell" data-workspace-theme={thema}>
    <main style={{ padding: 16 }}>
      <h1>Isolierte Flugnummer je Segment</h1>
      <FlugBestand
        reise={aktuell}
        flugnummernvertrag={vorbereiteterFlugnummernvertrag}
        onFlugRouteManuell={async (_itemId, segments) => {
          setAktuell((bisher) => ({
            ...bisher,
            days: bisher.days.map((tag) => ({
              ...tag,
              items: tag.items.map((item) => item.id !== 'flug-1' ? item : {
                ...item,
                routeItinerary: {
                  v: 1, type: 'flight_route_itinerary',
                  legs: [{ segments: segments.map((eintrag, index) => ({
                    origin: index === 0 ? zrh : dxb,
                    destination: index === 0 ? dxb : bkk,
                    departureDate: eintrag.departureDate,
                    departureTime: eintrag.departureTime,
                    arrivalDate: eintrag.arrivalDate,
                    arrivalTime: eintrag.arrivalTime,
                    ...(eintrag.flightNumber ? { flightNumber: eintrag.flightNumber } : {}),
                  })) }],
                },
              }),
            })),
          }))
          return null
        }}
      />
    </main>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<Isolated />)
