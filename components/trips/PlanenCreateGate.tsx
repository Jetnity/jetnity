'use client'

// components/trips/PlanenCreateGate.tsx
//
// TW-6: /planen bleibt der eine Create-Ort. Hat ein Gast bereits seine eine
// Reise, ist ein zweites Formular eine Lüge – nicht ein alternativer Weg.
// Ein belegter, aber unlesbarer aktiver Schlüssel ist ebenfalls kein freier
// Slot. Vor der ersten Beobachtung darf Create nicht so tun, als läge nichts.

import * as React from 'react'
import type { Route } from 'next'
import Link from 'next/link'
import { Luggage, TriangleAlert } from 'lucide-react'

import PlanenKopf from '@/components/trips/planen/PlanenKopf'
import { Ladeplatzhalter } from '@/components/ui/ladeplatzhalter'
import { Statuskarte, statusAktionHaupt, statusAktionNeben, statusFussLink } from '@/components/ui/statuskarte'
import {
  GAST_CREATE_ERHALTUNG_TEXTE,
  gastCreateBelegungLesen,
  planenCreateGateSicht,
  type GastCreateBelegung,
} from '@/lib/trips/create-entry'

type PlanenCreateGateProps = {
  nurLokal?: boolean
  angemeldet: boolean
  children: React.ReactNode
}

export default function PlanenCreateGate({ angemeldet, nurLokal = false, children }: PlanenCreateGateProps) {
  const [beobachtet, setBeobachtet] = React.useState(angemeldet)
  const [belegung, setBelegung] = React.useState<GastCreateBelegung | null>(
    angemeldet ? { art: 'fehlend' } : null,
  )
  const [aktivTitel, setAktivTitel] = React.useState<string | null>(null)

  const beobachten = React.useCallback(() => {
    if (angemeldet) {
      setBelegung({ art: 'fehlend' })
      setAktivTitel(null)
      setBeobachtet(true)
      return
    }
    const naechste = gastCreateBelegungLesen()
    setBelegung(naechste)
    setAktivTitel(
      naechste.art === 'gueltig' || naechste.art === 'belegt_ohne_kennung'
        ? naechste.titel?.trim() || null
        : null,
    )
    setBeobachtet(true)
  }, [angemeldet])

  React.useEffect(() => {
    beobachten()
  }, [beobachten])

  const sicht = planenCreateGateSicht({
    angemeldet,
    beobachtet,
    belegung,
    aktivTitel,
  })

  if (sicht.art === 'kinder') return children

  if (sicht.art === 'warte') {
    return (
      <>
        <PlanenKopf />
        <Ladeplatzhalter status={GAST_CREATE_ERHALTUNG_TEXTE.wartetHaupt} zeilen={5} data-planen-warte="" />
      </>
    )
  }

  if (sicht.art === 'besteht' || sicht.art === 'belegt_ohne_kennung') {
    return (
      <Statuskarte
        symbol={Luggage}
        titel="Du hast schon eine Reise begonnen"
        data-planen-gate={sicht.art}
        aktionen={
          <>
            {/* «Meine Reisen» bringt eine Reise aus einer früheren Fassung in die heutige Form; erst dort bekommt sie eine Adresse. */}
            <Link href={(sicht.art === 'besteht' ? `/reisen/${sicht.bestehendeId}` : '/reisen') as Route} className={statusAktionHaupt}>
              Reise fortsetzen
            </Link>
            {nurLokal ? null : <Link href="/register" className={statusAktionNeben}>Konto erstellen</Link>}
          </>
        }
        fuss={nurLokal ? null : <Link href="/login" className={statusFussLink}>Ich habe schon ein Konto</Link>}
      >
        <p>
          {sicht.titel ? `«${sicht.titel}» liegt auf diesem Gerät.` : 'Sie liegt auf diesem Gerät.'}
          {nurLokal ? '' : ' Ohne Konto kannst du eine Reise planen, mit einem Konto mehrere.'}
        </p>
      </Statuskarte>
    )
  }

  return (
    <div role="alert">
      <Statuskarte
        symbol={TriangleAlert}
        ton="fehler"
        titel={sicht.art === 'ungueltig' ? GAST_CREATE_ERHALTUNG_TEXTE.ungueltigHaupt : GAST_CREATE_ERHALTUNG_TEXTE.unlesbarHaupt}
        data-planen-gate={sicht.art}
        aktionen={
          <>
            <button type="button" onClick={beobachten} className={statusAktionHaupt}>
              {GAST_CREATE_ERHALTUNG_TEXTE.erneut}
            </button>
            {nurLokal ? null : <Link href="/register" className={statusAktionNeben}>Konto erstellen</Link>}
          </>
        }
        fuss={nurLokal ? null : <Link href="/login" className={statusFussLink}>Ich habe schon ein Konto</Link>}
      >
        <p>{sicht.neben}</p>
      </Statuskarte>
    </div>
  )
}
