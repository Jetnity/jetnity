'use client'

// components/trips/MeineReisenHubAudit.tsx
//
// Prüfansicht für «Meine Reisen»: die echte Ansicht mit festen Zeilen statt einer
// Kontoabfrage. Keine Produktdaten; die Archivaktion läuft ohne Anmeldung ins Leere.

import AccountNavigation from '@/components/account/AccountNavigation'
import KontoReisenAnsicht from '@/components/trips/KontoReisenAnsicht'
import { MEINE_REISEN_HAUPT, MEINE_REISEN_INNEN } from '@/lib/trips/my-trips-premium-hub-ux-1'
import { REISEN_SAMMLUNG_SEITENGROESSE } from '@/lib/trips/reisen-sammlung-abfrage'
import type { TripSummary } from '@/types/trips'

export type MeineReisenHubAuditZustand =
  | 'po'
  | 'gemischt'
  | 'archiv'
  | 'leer'
  | 'fehler'
  | 'grenze'
  | 'sammlung'

function plusTage(iso: string, tage: number) {
  const [jahr, monat, tag] = iso.split('-').map(Number)
  const datum = new Date(Date.UTC(jahr, monat - 1, tag))
  datum.setUTCDate(datum.getUTCDate() + tage)
  return datum.toISOString().slice(0, 10)
}

function reise(teil: Partial<TripSummary> & Pick<TripSummary, 'id' | 'title'>): TripSummary {
  return {
    origin: 'Zürich',
    startDate: null,
    endDate: null,
    travellers: 2,
    currency: 'CHF',
    budgetAmount: null,
    status: 'planned',
    updatedAt: '2026-09-20T10:00:00.000Z',
    stages: [{ name: 'Lissabon', position: 1, countryCode: 'PT' }],
    stageCount: 1,
    dayCount: 7,
    itemCount: 4,
    ...teil,
  }
}

function fixtures(zustand: MeineReisenHubAuditZustand, heute: string): TripSummary[] {
  if (zustand === 'leer' || zustand === 'fehler') return []
  if (zustand === 'grenze') {
    return Array.from({ length: REISEN_SAMMLUNG_SEITENGROESSE }, (_, index) =>
      reise({
        id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
        title: `Reise ${index + 1}`,
        startDate: plusTage(heute, 10 + index),
        endDate: plusTage(heute, 16 + index),
        updatedAt: `2026-09-20T10:${String(index % 60).padStart(2, '0')}:00.000Z`,
      }),
    )
  }

  const lissabon = reise({
    id: '00000000-0000-4000-8000-000000000001',
    title: 'Lissabon im Oktober',
    startDate: plusTage(heute, 21),
    endDate: plusTage(heute, 28),
    stages: [
      { name: 'Lissabon', position: 1, countryCode: 'PT' },
      { name: 'Sintra', position: 2, countryCode: 'PT' },
    ],
    stageCount: 2,
    dayCount: 8,
    itemCount: 6,
    status: 'planned',
  })
  const kyoto = reise({
    id: '00000000-0000-4000-8000-000000000002',
    title: 'Kyoto im November',
    origin: 'Genf',
    startDate: plusTage(heute, 48),
    endDate: plusTage(heute, 58),
    stages: [{ name: 'Kyoto', position: 1, countryCode: 'JP' }],
    stageCount: 1,
    dayCount: 11,
    itemCount: 9,
    travellers: 1,
    status: 'booked',
    updatedAt: '2026-09-18T08:00:00.000Z',
  })

  if (zustand === 'po') return [lissabon, kyoto]

  const aktiv = reise({
    id: '00000000-0000-4000-8000-000000000003',
    title: 'Porto jetzt',
    startDate: plusTage(heute, -2),
    endDate: plusTage(heute, 4),
    stages: [{ name: 'Porto', position: 1, countryCode: 'PT' }],
    status: 'booked',
    dayCount: 7,
    itemCount: 5,
  })
  const vergangen = reise({
    id: '00000000-0000-4000-8000-000000000004',
    title: 'Rom im Frühling',
    startDate: plusTage(heute, -40),
    endDate: plusTage(heute, -33),
    stages: [{ name: 'Rom', position: 1, countryCode: 'IT' }],
    status: 'planned',
    dayCount: 8,
    itemCount: 3,
  })
  const offen = reise({
    id: '00000000-0000-4000-8000-000000000005',
    title: 'Noch ohne Datum',
    origin: null,
    stages: [],
    stageCount: 0,
    dayCount: 0,
    itemCount: 0,
    status: 'draft',
    travellers: 1,
  })

  if (zustand === 'gemischt') return [aktiv, lissabon, vergangen, offen]
  if (zustand === 'sammlung') {
    return [
      lissabon,
      kyoto,
      aktiv,
      vergangen,
      offen,
      reise({
        id: '00000000-0000-4000-8000-000000000009',
        title: 'Wanderwoche rund um den Triglav mit der ganzen Familie und den Grosseltern',
        startDate: plusTage(heute, 90),
        endDate: plusTage(heute, 97),
        stages: [{ name: 'Bohinj', position: 1, countryCode: 'SI' }],
        travellers: 6,
      }),
      reise({
        id: '00000000-0000-4000-8000-000000000010',
        title: 'Archivierte Bali-Reise',
        status: 'archived',
        archivePreviousStatus: 'planned',
        startDate: plusTage(heute, -80),
        endDate: plusTage(heute, -70),
        stages: [{ name: 'Ubud', position: 1, countryCode: 'ID' }],
      }),
    ]
  }

  return [
    lissabon,
    reise({
      id: '00000000-0000-4000-8000-000000000006',
      title: 'Archivierte Bali-Reise',
      status: 'archived',
      archivePreviousStatus: 'planned',
      startDate: plusTage(heute, -80),
      endDate: plusTage(heute, -70),
      stages: [{ name: 'Ubud', position: 1, countryCode: 'ID' }],
    }),
    reise({
      id: '00000000-0000-4000-8000-000000000007',
      title: 'Archiv ohne Provenienz',
      status: 'archived',
      archivePreviousStatus: null,
      startDate: plusTage(heute, -20),
      endDate: plusTage(heute, -12),
      stages: [{ name: 'Wien', position: 1 }],
    }),
  ]
}

export default function MeineReisenHubAudit({
  zustand,
  heute,
}: {
  zustand: MeineReisenHubAuditZustand
  heute: string
}) {
  const zeilen = fixtures(zustand, heute)
  return (
    <>
      <AccountNavigation />
      <main data-reisen-audit={zustand} className={MEINE_REISEN_HAUPT}>
        <div className={MEINE_REISEN_INNEN}>
          <KontoReisenAnsicht
            ergebnis={{
              ungueltig: false,
              zeilen,
              problem: zustand === 'fehler' ? { status: 503, message: 'Prüfzustand' } : null,
              hatWeiter: zustand === 'grenze',
              naechsterCursor: zustand === 'grenze' ? 'naechste' : null,
              q: '',
              archiv: 'alle',
              cursor: null,
              adresse: '/reisen',
            }}
          />
        </div>
      </main>
    </>
  )
}
