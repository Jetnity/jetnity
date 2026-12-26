import type { ReactNode } from 'react'
import Link from 'next/link'
import { Plus } from 'lucide-react'

import MyTripsCollection from '@/components/trips/MyTripsCollection'
import { Seitenkopf } from '@/components/ui/seitenkopf'
import type { SammlungErgebnis } from '@/lib/trips/reisen-sammlung-abfrage'

/** «Meine Reisen» mit Konto. Die Prüfseite zeigt dieselbe Ansicht mit festen Zeilen; `children` steht zwischen Kopf und Liste. */
export default function KontoReisenAnsicht({ ergebnis, children }: { ergebnis: SammlungErgebnis; children?: ReactNode }) {
  // Der Weg zur neuen Reise steht je Ansicht einmal: ab 64 rem in der Kopfzeile, darunter hier, und im leeren
  // Konto im leeren Zustand.
  const leer = !ergebnis.ungueltig && !ergebnis.problem && ergebnis.zeilen.length === 0 && ergebnis.adresse === '/reisen'
  return (
    <>
      <Seitenkopf
        titel="Meine Reisen"
        className="mb-8"
        aktion={leer ? null : (
          <Link href="/planen" className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 sm:w-auto lg:hidden">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Neue Reise
          </Link>
        )}
      >
        In deinem Konto gespeichert, auf allen deinen Geräten da.
      </Seitenkopf>
      {children}
      <MyTripsCollection ergebnis={ergebnis} />
    </>
  )
}
