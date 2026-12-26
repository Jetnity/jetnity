import type { Metadata } from 'next'
import Link from 'next/link'
import { Check } from 'lucide-react'

import { SEITENBREITE } from '@/lib/ui/seitenbreite'
import { Statuskarte, statusAktionHaupt } from '@/components/ui/statuskarte'

export const metadata: Metadata = {
  title: 'Konto gelöscht',
  description: 'Dieses Jetnity-Konto und die dazu gespeicherten Reisedaten wurden gelöscht.',
  robots: { index: false, follow: false },
}

export default function KontoGeloeschtSeite() {
  return (
    <main className={`${SEITENBREITE} py-12 sm:py-20`}>
      <Statuskarte
        symbol={Check}
        titel="Konto gelöscht"
        aktionen={<Link href="/" className={statusAktionHaupt}>Zur Startseite</Link>}
      >
        <p>
          Dein Jetnity-Konto ist entfernt, zusammen mit den dazu gespeicherten Reisen, Reisenden und Besuchen.
          Eine Wiederherstellung ist nicht vorgesehen.
        </p>
      </Statuskarte>
    </main>
  )
}
