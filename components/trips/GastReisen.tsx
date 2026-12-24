'use client'

// components/trips/GastReisen.tsx
//
// „Meine Reisen" ohne Konto.
//
// Ein Gast hat genau eine aktive Reise. Diese Liste zeigt sie – und, falls das
// Gerät noch Entwürfe aus der Fassung vor Phase 1.5 trägt, deren Anzahl. Die
// Entwürfe sind nicht bearbeitbar, aber sie sind auch nicht verloren: Der
// nächste Login übernimmt sie vollständig ins Konto
// (`lib/trips/gastspeicher.ts`).
//
// Ein leerer Loader ist nicht automatisch „noch keine Reise“. Unlesbare
// oder ungültige Bytes bleiben ein prüfbarer Lesefehler und schreiben nicht.
// Eine gültige Übernahme darf weiterhin schreiben.

import * as React from 'react'
import type { Route } from 'next'
import Link from 'next/link'
import { Plus } from 'lucide-react'

import { gastReisenPrimaerCta } from '@/lib/trips/gast-reisen-cta'
import {
  gastListeBeobachten,
  gastListeDarfErstellen,
  type GastListeLesung,
} from '@/components/trips/gast-reise-lesezustand'
import {
  GastReiseLesefehler,
  GastReiseLeseWarte,
  GastReiseWarteschlange,
  useGastLeseFokus,
} from '@/components/trips/GastReiseLesefehler'
import { tripAlsUebersicht } from '@/lib/trips/reise-orte'
import Reisekarte from '@/components/trips/Reisekarte'
import { Ortsmotiv } from '@/components/ui/Ortsmotiv'
import { Leerzustand } from '@/components/ui/leerzustand'

const primaerKlasse =
  'inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-center text-sm font-semibold text-primary-foreground transition hover:-translate-y-0.5 hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:w-auto'

export default function GastReisen({ nurLokal = false }: { nurLokal?: boolean }) {
  const [lese, setLese] = React.useState<GastListeLesung>({ art: 'nicht_beobachtet' })
  const [pruefung, setPruefung] = React.useState(0)
  const fokusVormerken = useGastLeseFokus(lese.art !== 'nicht_beobachtet')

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

  const aktiv = lese.art === 'gueltig' ? lese.reise : null
  const warteschlange = lese.art === 'fehlend' ? [] : lese.warteschlange
  const primaer = gastReisenPrimaerCta(aktiv)
  const erstellen = gastListeDarfErstellen(lese)

  if (lese.art === 'fehlend') {
    return (
      <Leerzustand
        data-gast-leseart="fehlend"
        bild={
          <div className="relative h-44 overflow-hidden rounded-t-[27px] sm:h-64">
            <Ortsmotiv />
          </div>
        }
        titel={nurLokal ? 'Auf diesem Gerät ist noch keine Reise gespeichert.' : 'Deine erste Reise beginnt hier.'}
        aktion={
          <Link href={primaer.href as Route} data-gast-fokus="weiter" className={primaerKlasse}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {nurLokal ? 'Manuell planen' : primaer.label}
          </Link>
        }
      >
        {nurLokal ? 'Du kannst das Planungsformular öffnen und deine Reise vorbereiten.' :
          'Erstelle kostenlos einen privaten Entwurf. Er bleibt zunächst auf diesem Gerät gespeichert und wandert bei einer Anmeldung in dein Konto.'}
      </Leerzustand>
    )
  }

  return (
    <div data-gast-leseart={lese.art} className="min-w-0 max-w-full space-y-6">
      {erstellen ? (
        <Link href={primaer.href as Route} data-gast-fokus="weiter" className={primaerKlasse}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {primaer.label}
        </Link>
      ) : null}
      {aktiv ? (
        <div className="space-y-4">
          <div className="flex min-w-0 flex-col gap-3 sm:flex-row">
            <Link href={primaer.href as Route} data-gast-fokus="weiter" className={primaerKlasse}>
              {primaer.label}
            </Link>
          </div>
          <div className="sm:max-w-xl">
            <Reisekarte reise={tripAlsUebersicht(aktiv)} href={`/reisen/${aktiv.id}` as Route} quelle="guest" />
          </div>
        </div>
      ) : null}
      <GastReiseWarteschlange reisen={warteschlange} />
    </div>
  )
}
