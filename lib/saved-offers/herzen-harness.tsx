import { createRoot } from 'react-dom/client'

import AktivitaetKarte from '@/components/trips/AktivitaetKarte'
import AktivitaetHerzen from '@/components/saved-offers/AktivitaetHerzen'
import type { ActivityOptionSichtbar } from '@/lib/activities/client-sicht'

/** Zwei echte Karten mit derselben Angebotsadresse und eine dritte, alle unter einem Merkstand. */
const GLEICH = 'https://www.viator.com/tours/Bangkok/Tempel/d343-1001'
export type KartenId = 'a' | 'b' | 'c'
const KARTEN: { id: KartenId; title: string; url: string }[] = [
  { id: 'a', title: 'Tempel und Kanäle', url: GLEICH },
  { id: 'b', title: 'Tempel und Kanäle am Nachmittag mit einem sehr langen Angebotstitel', url: GLEICH },
  { id: 'c', title: 'Nachtmarkt', url: 'https://www.viator.com/tours/Bangkok/Nachtmarkt/d343-1002' },
]

function option(id: string, title: string): ActivityOptionSichtbar {
  return {
    id, title, provider: 'viator', externalRef: id, description: null, locationName: 'Bangkok', punkt: null, dauerMinuten: 180, timeslot: null,
    preis: 45, preisWaehrung: 'CHF', bewertung: 4.6, bewertungenAnzahl: 12, stornierbar: true, kategorien: [], tags: [],
    labels: [], reasons: [], konflikt: 'unbekannt',
  }
}

// Farben kommen aus dem Rahmen des Arbeitsbereichs. Ohne ihn wäre die Seite auch bei «dark» hell.
const thema = localStorage.getItem('jetnity:workspace-theme:v1') === 'dark' ? 'dark' : 'light'

createRoot(document.getElementById('root')!).render(
  <div className="workspace-shell" data-workspace-theme={thema} style={{ display: 'block' }}>
    <main className="workspace-content" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 16, margin: 0, padding: 16 }}>
      <AktivitaetHerzen ziel="Bangkok">
        {KARTEN.map(karte => (
          <div key={karte.id} data-karte={karte.id}>
            <AktivitaetKarte option={option(karte.id, karte.title)} verweis={{ productUrl: karte.url }} laeuft={false} />
          </div>
        ))}
      </AktivitaetHerzen>
    </main>
  </div>,
)
