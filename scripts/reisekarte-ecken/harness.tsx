import { createRoot } from 'react-dom/client'

import KontoReiseEintrag from '@/components/trips/KontoReiseEintrag'
import type { TripSummary } from '@/types/trips'

const reise: TripSummary = {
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

const wurzel = document.getElementById('root')
if (!wurzel) throw new Error('root fehlt')
createRoot(wurzel).render(
  <div className="bg-surface-75 px-4 py-8">
    <KontoReiseEintrag reise={reise} />
  </div>,
)
