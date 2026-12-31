'use client'

import { useState } from 'react'
import { KABINEN_HINWEIS } from '@/lib/providers/travelpayouts/suche'
import Suchpopover, { Auswahlreihe, personenText, Zaehler } from '../suchleiste/Suchpopover'

export interface FluggaesteWert {
  erwachsene: number
  kinder: number
  babys: number
}

const PLAETZE_MAX = 9

export default function Fluggaeste<K extends string>({ wert, setzen, kabine, setKabine, kabinen, nurErwachsene = false }: {
  wert: FluggaesteWert
  setzen: (wert: FluggaesteWert) => void
  kabine: K
  setKabine: (kabine: K) => void
  kabinen: readonly { wert: K; text: string }[]
  /** Der Anbieterlink überträgt keine Kinder; dann wird auch keine Auswahl dafür angeboten. */
  nurErwachsene?: boolean
}) {
  const [offen, setOffen] = useState(false)
  const summe = wert.erwachsene + wert.kinder + wert.babys
  const frei = PLAETZE_MAX - summe
  const klasse = kabinen.find(k => k.wert === kabine)?.text ?? ''
  return (
    <Suchpopover label="Reisende und Klasse" wert={`${personenText(summe)}, ${klasse}`} offen={offen} setOffen={setOffen}>
      <Auswahlreihe label="Reiseklasse" wert={kabine} optionen={kabinen} setzen={setKabine} />
      <p className="text-meta text-muted-foreground">{KABINEN_HINWEIS}</p>
      <Zaehler label="Erwachsene" hinweis={nurErwachsene ? undefined : 'Ab 12 Jahren'} wert={wert.erwachsene}
        min={Math.max(1, wert.babys)} max={wert.erwachsene + frei} setzen={erwachsene => setzen({ ...wert, erwachsene })} />
      {nurErwachsene ? null : <>
        <Zaehler label="Kinder" hinweis="2–11 Jahre" wert={wert.kinder}
          min={0} max={wert.kinder + frei} setzen={kinder => setzen({ ...wert, kinder })} />
        <Zaehler label="Babys" hinweis="Unter 2 Jahren · auf dem Schoss" wert={wert.babys}
          min={0} max={Math.min(wert.erwachsene, wert.babys + frei)} setzen={babys => setzen({ ...wert, babys })} />
      </>}
    </Suchpopover>
  )
}
