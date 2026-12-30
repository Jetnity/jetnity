'use client'

import { BANNERZWECK_BELEGT } from '@/lib/privacy/privacybee-cmp/bannerbeleg'
import { Fragment, createContext, useContext, type ReactNode } from 'react'
import DatenschutzHinweis from '@/components/privacy/DatenschutzHinweis'
import { useReiseDienst } from '@/lib/privacy/privacybee-cmp/reise'

const WetterAktiv = createContext(false)

/** Service configuration only. No local consent state. */
export function WetterZustimmung({ aktiv, children }: { aktiv: boolean; children: ReactNode }) {
  return <WetterAktiv.Provider value={aktiv}>{children}</WetterAktiv.Provider>
}

/** No location resolution, timer or request until both checks pass. */
export function WetterSchutz({ children }: { children: ReactNode }) {
  const aktiv = useContext(WetterAktiv)
  const erlaubt = useReiseDienst('openWeather', aktiv)
  if (!aktiv) return null
  if (!erlaubt) return <section aria-label="Reisewetter" className="my-3 rounded-card border border-border bg-card p-3">
    <DatenschutzHinweis>{BANNERZWECK_BELEGT.openWeather
      ? 'Das Reisewetter benötigt Personalisierung sowie eine Anmeldung. Jetnity fragt OpenWeather mit gerundeten Ortskoordinaten ab.'
      : 'Das Reisewetter ist zurzeit gesperrt. Du kannst deinen Tag weiter planen.'}</DatenschutzHinweis>
  </section>
  return <Fragment key={erlaubt}>{children}</Fragment>
}
