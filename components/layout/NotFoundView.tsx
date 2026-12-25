import Link from 'next/link'
import { Compass } from 'lucide-react'

import { SEITENBREITE } from '@/lib/ui/seitenbreite'
import GastCreateLink from '@/components/trips/GastCreateLink'
import { Statuskarte, statusAktionHaupt, statusAktionNeben } from '@/components/ui/statuskarte'

/** Gemeinsame 404-Ansicht. Zwei Wege weiter: zur Reise (geplant oder angefangen) und zur Startseite. */
export default function NotFoundView() {
  return (
    <main className={`${SEITENBREITE} py-12 sm:py-20`}>
      <Statuskarte
        symbol={Compass}
        titel="Diese Seite gibt es nicht"
        aktionen={
          <>
            <GastCreateLink createHref="/planen" createLabel="Reise planen" className={statusAktionHaupt} />
            <Link href="/" className={statusAktionNeben}>Zur Startseite</Link>
          </>
        }
      >
        <p>Die Adresse stimmt nicht oder die Seite wurde verschoben.</p>
      </Statuskarte>
    </main>
  )
}
