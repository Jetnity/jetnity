'use client'
import { useEffect, useMemo, useState } from 'react'
import type { Trip } from '@/types/trips'
import type { OffenInReise } from '@/lib/trips/organisieren/offen'
import { reiseAbschnitte } from '@/lib/providers/omio/reise'
import type { Register } from '@/lib/providers/omio/katalog'
import StreckenOhneSuche from '../StreckenOhneSuche'
import OmioVergleich from './OmioVergleich'

const LEERES_REGISTER: Register = { date: '', publisher: '', places: [] }

/** Verbindungen zwischen den Zielen. Ohne Ortskatalog gibt es keine Suchmaske, sondern die offenen Strecken zum Eintragen. */
export default function OmioImReiseplan({ reise, offen, satz, kanteId }: { reise: Trip; offen: OffenInReise; satz?: string | null; kanteId?: string }) {
  const [register, setRegister] = useState<Register | null>(null),
    [fehler, setFehler] = useState(false),
    [versuch, setVersuch] = useState(0)
  useEffect(() => {
    const request = new AbortController()
    fetch('/api/mobility/omio', { signal: request.signal })
      .then(async (res) => {
        if (!res.ok) throw Error()
        const data: Register = await res.json()
        if (!request.signal.aborted) setRegister(data)
      })
      .catch(() => {
        if (!request.signal.aborted) setFehler(true)
      })
    return () => request.abort()
  }, [versuch])
  const abschnitte = useMemo(() => {
    const offeneIds = new Set(offen.strecken.map((kante) => kante.id))
    return reiseAbschnitte(reise)
      .sort((a, b) => (a.datum || '9999-12-31').localeCompare(b.datum || '9999-12-31')
        || Number(b.kanteId.startsWith('outbound:')) - Number(a.kanteId.startsWith('outbound:')))
      .map((abschnitt) => ({ ...abschnitt, offen: offeneIds.has(abschnitt.kanteId) }))
  }, [reise, offen])
  const gewaehlt = kanteId ? abschnitte.findIndex((s) => s.kanteId === kanteId) : abschnitte.findIndex((s) => s.offen)
  const abschnittFehlt = Boolean(kanteId && gewaehlt < 0)
  if (fehler) {
    return <>
      <p className="text-body text-foreground" role="status">
        Omio-Katalog vorübergehend nicht verfügbar.{' '}
        <button type="button" className="inline-flex min-h-11 items-center font-semibold underline decoration-border decoration-2 underline-offset-4" onClick={() => {
          setFehler(false)
          setVersuch((v) => v + 1)
        }}>Erneut laden</button>
      </p>
      <StreckenOhneSuche reise={reise} abschnitte={abschnitte} satz={satz} kanteId={kanteId} erneut={() => {
        setFehler(false)
        setVersuch((v) => v + 1)
      }} />
    </>
  }
  return (
    <OmioVergleich
      key={reise.id + (register ? '' : ':laedt')}
      laedt={!register}
      sofort={Boolean(register && kanteId)}
      startIndex={abschnittFehlt ? -1 : Math.max(0, gewaehlt)}
      abschnittFehlt={abschnittFehlt}
      katalog={register ?? LEERES_REGISTER}
      abschnitte={abschnitte}
      reise={reise}
      satz={satz}
    />
  )
}
