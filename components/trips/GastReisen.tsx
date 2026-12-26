'use client'

// components/trips/GastReisen.tsx
//
// „Meine Reisen" ohne Konto.
//
// Ein Gast hat genau eine aktive Reise. Diese Liste zeigt sie – und, falls das
// Gerät noch Entwürfe aus der Fassung vor Phase 1.5 trägt, auch diese. Die
// Entwürfe sind nicht bearbeitbar, aber sie sind auch nicht verloren: Der
// nächste Login übernimmt sie vollständig ins Konto
// (`lib/trips/gastspeicher.ts`).
//
// Ein leerer Loader ist nicht automatisch „noch keine Reise“. Unlesbare
// oder ungültige Bytes bleiben ein prüfbarer Lesefehler und schreiben nicht.
// Eine gültige Übernahme darf weiterhin schreiben.

import * as React from 'react'

import { useGeraetekalendertag } from '@/components/account/account-home-export-1/useGeraetekalendertag'
import {
  gastListeBeobachten,
  type GastListeLesung,
} from '@/components/trips/gast-reise-lesezustand'
import {
  GastReiseLesefehler,
  GastReiseLeseWarte,
  GastReiseWarteschlange,
  useGastLeseFokus,
} from '@/components/trips/GastReiseLesefehler'
import GeraeteHinweis from '@/components/trips/GeraeteHinweis'
import Reisekarte from '@/components/trips/Reisekarte'
import ReisenLeer from '@/components/trips/ReisenLeer'
import { gastReisenPrimaerCta } from '@/lib/trips/gast-reisen-cta'
import { tripAlsUebersicht } from '@/lib/trips/reise-orte'

export default function GastReisen({ nurLokal = false }: { nurLokal?: boolean }) {
  const [lese, setLese] = React.useState<GastListeLesung>({ art: 'nicht_beobachtet' })
  const [pruefung, setPruefung] = React.useState(0)
  const fokusVormerken = useGastLeseFokus(lese.art !== 'nicht_beobachtet')
  const heute = useGeraetekalendertag()

  React.useEffect(() => {
    let lebend = true
    const ergebnis = gastListeBeobachten()
    // The compatible loader may migrate a valid legacy draft. That write stays
    // in the effect, after paint, and must not run during render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (lebend) setLese(ergebnis)
    return () => {
      lebend = false
    }
  }, [pruefung])

  const erneut = () => {
    fokusVormerken()
    setLese({ art: 'nicht_beobachtet' })
    setPruefung((wert) => wert + 1)
  }

  if (lese.art === 'nicht_beobachtet') {
    return <GastReiseLeseWarte />
  }

  if (
    lese.art === 'speicher_unlesbar' ||
    lese.art === 'ungueltig' ||
    lese.art === 'abweichend' ||
    lese.art === 'belegt_ohne_kennung'
  ) {
    return (
      <GastReiseLesefehler
        art={lese.art}
        onPruefen={erneut}
        warteschlange={lese.art === 'ungueltig' ? lese.warteschlange : []}
      />
    )
  }

  if (lese.art === 'fehlend' || lese.art === 'nur_warteschlange') {
    return (
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-10">
        <ReisenLeer data-gast-leseart={lese.art}>
          {nurLokal
            ? 'Speichern ist gerade nicht möglich. Das Formular kannst du dir schon ansehen.'
            : 'Kostenlos und ohne Konto. Wähle ein Ziel und deine Daten, alles Weitere ergänzt du danach.'}
        </ReisenLeer>
        {lese.art === 'nur_warteschlange' ? <GastReiseWarteschlange reisen={lese.warteschlange} /> : null}
      </div>
    )
  }

  return (
    <div data-gast-leseart="gueltig" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-10">
      <div className="min-w-0">
        <h2 className="sr-only">Deine Reise</h2>
        <div>
          <Reisekarte reise={tripAlsUebersicht(lese.reise)} heute={heute} breit knopf={gastReisenPrimaerCta(lese.reise).label} />
        </div>
        {nurLokal ? null : <GeraeteHinweis className="mt-4" />}
      </div>
      <GastReiseWarteschlange reisen={lese.warteschlange} />
    </div>
  )
}
