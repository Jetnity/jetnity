'use client'

// components/trips/HotelBereich.tsx
//
// Hotel- und Quartierbereich im Reise-Arbeitsbereich. Kein Demo, keine Fake-Hotels.

import * as React from 'react'

import type { HotelOptionSichtbar, HotelSucheAntwort } from '@/lib/hotels/client-sicht'
import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import { HOTEL_ABDECKUNGSHINWEIS } from '@/lib/hotels/domain'
import { HOTELZEITRAUM_OFFEN, hotelSucheEingabeAusReise, naechteZwischen } from '@/lib/hotels/quartier-kontext'
import { hotelZeitraumAusEtappe } from '@/lib/hotels/reisegraph'
import HotelKarte from '@/components/trips/HotelKarte'
import { ExterneAngeboteHinweis } from '@/components/trips/LeistungsStatus'
import { Ladeplatzhalter } from '@/components/ui/ladeplatzhalter'
import { ORGANISIEREN_FLAECHE_KLASSE } from '@/lib/trips/organize-premium-experience-6'
import type { Trip, TripStage } from '@/types/trips'

const kurzesDatum = new Intl.DateTimeFormat('de-CH', {
  day: '2-digit',
  month: 'short',
  timeZone: 'UTC',
})

function alsDatum(wert: string) {
  return new Date(`${wert}T00:00:00Z`)
}

function zeitraumText(anreise: string | null, abreise: string | null) {
  if (!anreise || !abreise) return 'Zeitraum noch offen'
  return `${kurzesDatum.format(alsDatum(anreise))} – ${kurzesDatum.format(alsDatum(abreise))}`
}

function checkInTagId(reise: Trip, etappe: TripStage, checkIn: string | null): string | null {
  if (checkIn) {
    const passend = reise.days.find((tag) => tag.stageId === etappe.id && tag.dayDate === checkIn)
    if (passend) return passend.id
  }
  return reise.days.find((tag) => tag.stageId === etappe.id)?.id ?? null
}

export default function HotelBereich({
  reise,
  onUebernehmen,
}: {
  reise: Trip
  onUebernehmen?: (
    etappe: TripStage,
    option: HotelOptionSichtbar,
    zeitraum: { checkIn: string; checkOut: string },
    dayId: string | null,
  ) => Promise<string | null>
}) {
  if (reise.stages.length === 0) {
    return (
      <section
        aria-label="Unterkunft"
        data-organisieren-flaeche="suche"
        className={ORGANISIEREN_FLAECHE_KLASSE}
      >
        <h2 className="text-title text-foreground">Unterkunft suchen</h2>
        <p className="mt-1 max-w-prose text-body text-muted-foreground">Sobald deine Reise ein Ziel hat, findest du hier Unterkünfte dafür.</p>
      </section>
    )
  }

  return (
    <div className="grid gap-6">
      {reise.stages.map((etappe) => (
        <HotelEtappe key={etappe.id} reise={reise} etappe={etappe} onUebernehmen={onUebernehmen} />
      ))}
    </div>
  )
}

function HotelEtappe({
  reise,
  etappe,
  onUebernehmen,
}: {
  reise: Trip
  etappe: TripStage
  onUebernehmen?: (
    etappe: TripStage,
    option: HotelOptionSichtbar,
    zeitraum: { checkIn: string; checkOut: string },
    dayId: string | null,
  ) => Promise<string | null>
}) {
  const [laeuft, setLaeuft] = React.useState(() => hotelZeitraumAusEtappe(reise, etappe) !== null)
  const [uebernimmt, setUebernimmt] = React.useState(false)
  const [antwort, setAntwort] = React.useState<HotelSucheAntwort | null>(null)
  const [meldung, setMeldung] = React.useState('')

  const eingabe = React.useMemo(() => hotelSucheEingabeAusReise(reise, etappe), [reise, etappe])
  const zeitraum = hotelZeitraumAusEtappe(reise, etappe)
  const checkIn = zeitraum?.checkIn ?? null
  const checkOut = zeitraum?.checkOut ?? null
  const naechte = naechteZwischen(checkIn, checkOut)

  const sucheAktiv = Boolean(checkIn && checkOut)

  React.useEffect(() => {
    if (!checkIn || !checkOut) return

    let aktiv = true
    setLaeuft(true)
    setAntwort(null)
    setMeldung('')

    void fetch('/api/hotels/search', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(eingabe),
    })
      .then(async (res) => {
        const json = (await res.json()) as HotelSucheAntwort
        if (!aktiv) return
        setAntwort(json)
        if (!res.ok && !json.message) setMeldung('Die Hotelanfrage ist fehlgeschlagen.')
      })
      .catch(() => {
        if (!aktiv) return
        setAntwort({
          status: 'error',
          message: 'Die Hotelanfrage ist gerade nicht erreichbar.',
          coverageNote: HOTEL_ABDECKUNGSHINWEIS,
          quartier: null,
          evidenz: {
            hatOrt: false,
            hatKoordinaten: false,
            hatZeitraum: false,
            hatReiseanker: false,
            hatWegezeiten: false,
            hatTransferzeiten: false,
            hatPraeferenzprofil: false,
          },
          options: [],
        })
      })
      .finally(() => {
        if (aktiv) setLaeuft(false)
      })

    return () => {
      aktiv = false
    }
  }, [eingabe, checkIn, checkOut])

  const uebernehmen = async (option: HotelOptionSichtbar) => {
    if (!onUebernehmen || !checkIn || !checkOut || uebernimmt) return
    if (!antwort?.options.some((sichtbar) => sichtbar.id === option.id)) {
      setMeldung('Diese Hoteloption stammt nicht aus der aktuellen Suche.')
      return
    }
    setUebernimmt(true)
    setMeldung('')
    const fehler = await onUebernehmen(
      etappe,
      option,
      { checkIn, checkOut },
      checkInTagId(reise, etappe, checkIn),
    )
    setUebernimmt(false)
    if (fehler) setMeldung(fehler)
  }

  const hotelZustand = antwort?.status
  const quartierSichtbar = Boolean(antwort?.quartier && antwort.evidenz.hatOrt && antwort.evidenz.hatKoordinaten)

  return (
    <section
      aria-label={`Unterkunft ${gespeicherteEtappeAnzeigen(etappe)}`}
      data-organisieren-flaeche="suche"
      className={ORGANISIEREN_FLAECHE_KLASSE}
    >
      <h2 className="text-title text-foreground">Unterkunft in {gespeicherteEtappeAnzeigen(etappe)}</h2>
      <p className="mt-1 max-w-prose text-body text-muted-foreground">
        {checkIn && checkOut
          ? `${zeitraumText(checkIn, checkOut)}${naechte ? ` · ${naechte} ${naechte === 1 ? 'Nacht' : 'Nächte'}` : ''}`
          : HOTELZEITRAUM_OFFEN}
      </p>

      {sucheAktiv && laeuft && (
        <Ladeplatzhalter sichtbar zeilen={2} status="Unterkünfte werden gesucht …" className="mt-5" />
      )}

      {sucheAktiv && !laeuft && antwort && (
        <div className="mt-5 grid gap-4">
          {quartierSichtbar && antwort.quartier && antwort.options.length > 0 && (
            <div className="rounded-control bg-muted px-4 py-3">
              <p className="text-body font-semibold text-foreground">
                {antwort.quartier.herkunft === 'quartiervorschlag'
                  ? `Unser Vorschlag: in oder nahe ${antwort.quartier.name}`
                  : `Gesucht wird in ${antwort.quartier.name}`}
              </p>
              {antwort.quartier.reasons.length > 0 && (
                <ul className="mt-1 grid gap-1 text-body text-muted-foreground">
                  {antwort.quartier.reasons.map((grund) => <li key={grund}>{grund}</li>)}
                </ul>
              )}
            </div>
          )}

          {hotelZustand !== 'ok' ? <p role="status" className="max-w-prose text-body text-foreground">{antwort.message}</p> : null}

          {antwort.options.length > 0 && <>
            <ExterneAngeboteHinweis />
            <ol className="grid gap-4 md:grid-cols-2">
              {antwort.options.map((option) => (
                <li key={option.id} className="min-w-0">
                  <HotelKarte
                    option={option}
                    laeuft={uebernimmt}
                    onUebernehmen={
                      onUebernehmen && checkIn && checkOut ? () => void uebernehmen(option) : undefined
                    }
                  />
                </li>
              ))}
            </ol>
            <p className="max-w-prose text-meta text-muted-foreground">{antwort.coverageNote || HOTEL_ABDECKUNGSHINWEIS}</p>
          </>}
        </div>
      )}

      {meldung && <p role="alert" className="mt-4 text-body text-destructive">{meldung}</p>}
    </section>
  )
}
