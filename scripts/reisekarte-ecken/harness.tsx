import { createRoot } from 'react-dom/client'

import PersoenlicherReiseeinstieg from '@/components/account/PersoenlicherReiseeinstieg'
import KontoReiseArchivAktion from '@/components/trips/KontoReiseArchivAktion'
import Reisekarte from '@/components/trips/Reisekarte'
import type { ArchivSteuerung } from '@/components/trips/useTripArchiveWorkflow'
import type { TripSummary } from '@/types/trips'

const kurz: TripSummary = {
  id: 'reise-ecken',
  title: 'Schnee in Zermatt',
  origin: 'Zürich',
  startDate: '2026-12-01',
  endDate: '2026-12-05',
  travellers: 2,
  currency: 'CHF',
  budgetAmount: null,
  status: 'planned',
  updatedAt: '2026-11-30T00:00:00Z',
  stages: [{ name: 'Zermatt', position: 0, countryCode: 'CH', placeId: 'geonames:2657928' }],
  stageCount: 1,
  dayCount: 4,
  itemCount: 3,
}

const orte = ['Zermatt', 'Innsbruck', 'Klagenfurt am Wörthersee', 'Ljubljana', 'Triest', 'Venedig', 'Friedrichshafen am Bodensee', 'Schaffhausen']

const FAELLE: Record<string, TripSummary> = {
  kurz,
  lang: { ...kurz, title: 'Grosse Familienrundreise durch Südostasien mit Zwischenhalten in Bangkok, Chiang Mai und Luang Prabang im Frühling 2027' },
  orte: { ...kurz, title: 'Rundreise', stages: orte.map((name, position) => ({ ...kurz.stages[0]!, name, position })) },
  archiv: { ...kurz, title: 'Weihnachtsmarktwochenendreiseplanungsversuch', startDate: null, endDate: null, status: 'archived', archivePreviousStatus: 'planned' },
}

const workflow: ArchivSteuerung = {
  collectionId: 'ecken',
  vorgaenge: [],
  ausfuehren: () => {},
}

const parameter = new URLSearchParams(window.location.search)
const reise = FAELLE[parameter.get('fall') ?? 'kurz'] ?? kurz

const wurzel = document.getElementById('root')
if (!wurzel) throw new Error('root fehlt')
createRoot(wurzel).render(
  <div className="workspace-shell">
    <div className="workspace-content bg-surface-75 px-4 py-8">
      {parameter.get('ansicht') === 'einstieg'
        ? <PersoenlicherReiseeinstieg reisen={[reise]} />
        : <div className="max-w-xl"><Reisekarte reise={reise} heute="2026-11-30" optionen={<KontoReiseArchivAktion reise={reise} workflow={workflow} aufBild />} /></div>}
    </div>
  </div>,
)
