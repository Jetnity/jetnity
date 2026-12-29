'use client'

import { useMemo, useState } from 'react'

import { landName } from '@/lib/country/darstellung'
import { airaloP1EinwilligungLesen, type AiraloP1Einwilligung } from '@/lib/trips/airalo-p1/einwilligung'
import { airaloP1ReiseLaender, type AiraloP1Aufenthalt } from '@/lib/trips/airalo-p1/laender'
import { airaloP1DatenText, airaloP1GueltigkeitText, airaloP1PreisText } from '@/lib/trips/airalo-p1/preis'
import { airaloP1AngeboteFuerLand, airaloP1AngeboteLesen, type AiraloP1Angebot } from '@/lib/trips/airalo-p1/vertrag'
import { airaloP1KaufEntscheiden } from '@/lib/trips/airalo-p1/weiterleitung'

export const AIRALO_P1_HINWEIS = 'Kauf und Aktivierung bei Airalo. Jetnity kann eine Provision erhalten.'

function abdeckungText(angebot: AiraloP1Angebot): string {
  if (angebot.abdeckung.art === 'land') return landName(angebot.abdeckung.code, 'de')
  return angebot.abdeckung.name
}

export function InternetUnterwegs({
  aufenthalte,
  angebote,
  einwilligung,
  harness = false,
}: {
  aufenthalte: readonly AiraloP1Aufenthalt[]
  angebote: readonly unknown[]
  einwilligung: AiraloP1Einwilligung | unknown
  harness?: boolean
}) {
  const lage = useMemo(() => airaloP1ReiseLaender(aufenthalte), [aufenthalte])
  const gelesen = useMemo(() => airaloP1AngeboteLesen(angebote), [angebote])
  const [wahl, setWahl] = useState<string | null>(lage.laender.length === 1 ? lage.laender[0]! : null)
  const [letzteNavigation, setLetzteNavigation] = useState<string | null>(null)
  const [blockiert, setBlockiert] = useState<string | null>(null)
  const zustand = airaloP1EinwilligungLesen(einwilligung)
  const land = wahl && lage.laender.includes(wahl as (typeof lage.laender)[number]) ? wahl : null
  const sichtbar = land ? airaloP1AngeboteFuerLand(gelesen, land as (typeof lage.laender)[number]) : []

  const sperreText = blockiert === 'EINWILLIGUNG'
    ? 'Kauf nicht möglich. Die Einwilligung fehlt, ist verweigert, unbekannt oder widerrufen.'
    : blockiert === 'ZIEL'
      ? 'Kauf nicht möglich. Das hinterlegte Ziel ist ungültig.'
      : blockiert === 'AKTION'
        ? 'Kauf nicht möglich. Es fehlt die ausdrückliche Nutzeraktion.'
        : blockiert
          ? 'Kauf nicht möglich.'
          : null

  function kaufen(angebot: AiraloP1Angebot) {
    const entscheid = airaloP1KaufEntscheiden({
      ziel: angebot.affiliateZielReferenz,
      einwilligung: zustand,
      aktion: 'nutzer',
      harness,
    })
    if (!entscheid.weiter) {
      setLetzteNavigation(null)
      setBlockiert(entscheid.grund)
      return
    }
    setBlockiert(null)
    setLetzteNavigation(entscheid.href)
  }

  return (
    <section
      className="airalo-p1 grid min-w-0 gap-4"
      data-airalo-p1=""
      data-airalo-p1-einwilligung={zustand}
      data-airalo-p1-navigation={letzteNavigation ?? ''}
      data-airalo-p1-blockiert={blockiert ?? ''}
      aria-labelledby="airalo-p1-titel"
    >
      <div className="grid gap-1">
        <h2 id="airalo-p1-titel" className="text-xl font-semibold">Internet unterwegs</h2>
        <p className="airalo-p1-meta">eSIM-Tarife für belegte Reiseländer. Kauf und Aktivierung erfolgen bei Airalo.</p>
      </div>
      {lage.laender.length === 0 ? (
        <p className="airalo-p1-meta" data-airalo-p1-ohne-land="">Kein belegtes Reiseland. Es wird kein Land geraten.</p>
      ) : null}
      {lage.laender.length > 1 ? (
        <div className="airalo-p1-wahl" role="group" aria-label="Reiseland für Internet unterwegs">
          {lage.laender.map((code) => (
            <button
              key={code}
              type="button"
              aria-pressed={wahl === code}
              data-airalo-p1-land={code}
              onClick={() => setWahl(code)}
            >
              {landName(code, 'de')}
            </button>
          ))}
        </div>
      ) : null}
      {lage.laender.length === 1 ? (
        <p className="airalo-p1-meta" data-airalo-p1-land={lage.laender[0]}>{landName(lage.laender[0]!, 'de')}</p>
      ) : null}
      {land && sichtbar.length === 0 ? (
        <p className="airalo-p1-meta">Für dieses Land liegt kein gültiger synthetischer Tarif vor.</p>
      ) : null}
      {sperreText ? (
        <p className="airalo-p1-meta" role="status" data-airalo-p1-sperre="">{sperreText}</p>
      ) : null}
      <div className="airalo-p1-liste">
        {sichtbar.map((angebot) => {
          const preis = airaloP1PreisText(angebot)
          if (!preis) return null
          return (
            <article key={angebot.id} className="airalo-p1-karte grid gap-2" data-airalo-p1-angebot={angebot.id}>
              <h3 className="text-base font-semibold">{abdeckungText(angebot)}</h3>
              <p data-airalo-p1-daten="">{airaloP1DatenText(angebot.daten)}</p>
              <p data-airalo-p1-dauer="">{airaloP1GueltigkeitText(angebot.gueltigkeitTage)}</p>
              <p data-airalo-p1-preis="" data-airalo-p1-waehrung={angebot.waehrung}>{preis}</p>
              {angebot.netzbetreiber ? <p data-airalo-p1-netz="">{angebot.netzbetreiber}</p> : null}
              <button type="button" className="airalo-p1-kauf" data-airalo-p1-kauf="" onClick={() => kaufen(angebot)}>
                Bei Airalo kaufen
              </button>
              <p className="airalo-p1-meta" data-airalo-p1-hinweis="">{AIRALO_P1_HINWEIS}</p>
            </article>
          )
        })}
      </div>
    </section>
  )
}
