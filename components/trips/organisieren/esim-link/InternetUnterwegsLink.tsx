'use client'

import { useMemo, useState } from 'react'

import { landName } from '@/lib/country/darstellung'
import { airaloP2EinwilligungLesen, type AiraloP2Einwilligung } from '@/lib/trips/airalo-p2-link/einwilligung'
import { airaloP2ReiseLaender, type AiraloP2Aufenthalt } from '@/lib/trips/airalo-p2-link/laender'
import { AIRALO_P2_SYNTHETISCHES_ZIEL } from '@/lib/trips/airalo-p2-link/ziel'
import { airaloP2WeiterleitungEntscheiden } from '@/lib/trips/airalo-p2-link/weiterleitung'

export const AIRALO_P2_HINWEIS = 'Partnerangebot · Jetnity kann eine Provision erhalten.'
export const AIRALO_P2_CTA = 'eSIM-Angebote ansehen'

export function InternetUnterwegsLink(props: Parameters<typeof LinkAnsicht>[0]) {
  const { einwilligung, aktuelleEinwilligung, harness, art } = props
  const aktuell = aktuelleEinwilligung === undefined ? einwilligung : aktuelleEinwilligung
  // Bei Zustandswechsel auch die letzte synthetische Navigation verwerfen.
  const key = [art, harness, airaloP2EinwilligungLesen(einwilligung), airaloP2EinwilligungLesen(aktuell)].join('/')
  return <LinkAnsicht key={key} {...props} />
}

function LinkAnsicht({
  aufenthalte,
  einwilligung,
  aktuelleEinwilligung,
  harness = false,
  art = 'affiliate',
}: {
  aufenthalte: readonly AiraloP2Aufenthalt[]
  einwilligung: AiraloP2Einwilligung | unknown
  aktuelleEinwilligung?: AiraloP2Einwilligung | unknown
  harness?: boolean
  art?: 'affiliate' | 'direkt'
}) {
  const lage = useMemo(() => airaloP2ReiseLaender(aufenthalte), [aufenthalte])
  const [wahl, setWahl] = useState<string | null>(lage.laender.length === 1 ? lage.laender[0]! : null)
  const [letzteNavigation, setLetzteNavigation] = useState<string | null>(null)
  const [blockiert, setBlockiert] = useState<string | null>(null)
  const zustand = airaloP2EinwilligungLesen(einwilligung)
  const aktuell = airaloP2EinwilligungLesen(aktuelleEinwilligung === undefined ? einwilligung : aktuelleEinwilligung)
  const land = wahl && lage.laender.includes(wahl as (typeof lage.laender)[number]) ? wahl : null
  const affiliateSichtbar = harness && art === 'affiliate' && zustand === 'erteilt' && aktuell === 'erteilt'

  const sperreText = blockiert === 'EINWILLIGUNG'
    ? 'Weiterleitung nicht möglich. Die Einwilligung fehlt, ist verweigert, unbekannt oder widerrufen.'
    : blockiert === 'ZIEL'
      ? 'Weiterleitung nicht möglich. Das hinterlegte Ziel ist ungültig.'
      : blockiert === 'AKTION'
        ? 'Weiterleitung nicht möglich. Es fehlt die ausdrückliche Nutzeraktion.'
        : blockiert
          ? 'Weiterleitung nicht möglich.'
          : null

  function oeffnen() {
    const entscheid = airaloP2WeiterleitungEntscheiden({
      ziel: AIRALO_P2_SYNTHETISCHES_ZIEL,
      einwilligung: zustand,
      aktuelleEinwilligung: aktuell,
      aktion: 'nutzer',
      harness,
      art,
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
      className="airalo-p2 grid min-w-0 gap-4"
      data-airalo-p2=""
      data-airalo-p2-einwilligung={zustand}
      data-airalo-p2-aktuell={aktuell}
      data-airalo-p2-navigation={letzteNavigation ?? ''}
      data-airalo-p2-blockiert={blockiert ?? ''}
      data-airalo-p2-art={art}
      aria-labelledby="airalo-p2-titel"
    >
      <div className="grid gap-1">
        <h2 id="airalo-p2-titel" className="text-xl font-semibold">Internet unterwegs</h2>
        <p className="airalo-p2-meta">Anbieter Airalo. Kauf und Aktivierung erfolgen beim Anbieter.</p>
      </div>
      {lage.laender.length === 0 ? (
        <p className="airalo-p2-meta" data-airalo-p2-ohne-land="">Kein belegtes Reiseland. Es wird kein Land geraten.</p>
      ) : null}
      {lage.fehlend + lage.ungueltig.length + lage.mehrdeutig.length > 0 && lage.laender.length > 0 ? (
        <p className="airalo-p2-meta" data-airalo-p2-unbekannt="">Einzelne Reiseziele sind unbelegt und werden nicht ergänzt.</p>
      ) : null}
      {lage.laender.length > 1 ? (
        <div className="airalo-p2-wahl" role="group" aria-label="Reiseland für Internet unterwegs">
          {lage.laender.map((code) => (
            <button
              key={code}
              type="button"
              aria-pressed={wahl === code}
              data-airalo-p2-land={code}
              onClick={() => setWahl(code)}
            >
              {landName(code, 'de')}
            </button>
          ))}
        </div>
      ) : null}
      {lage.laender.length === 1 ? (
        <p className="airalo-p2-meta" data-airalo-p2-land={lage.laender[0]}>{landName(lage.laender[0]!, 'de')}</p>
      ) : null}
      {land ? (
        <p className="airalo-p2-meta" data-airalo-p2-kontext={land}>Lokale Zuordnung für {landName(land, 'de')}. Die Reise wird nicht an den Anbieter gesendet.</p>
      ) : null}
      {sperreText ? (
        <p className="airalo-p2-meta" role="status" data-airalo-p2-sperre="">{sperreText}</p>
      ) : null}
      <div className="airalo-p2-karte grid gap-3">
        <p className="font-semibold">Airalo</p>
        {affiliateSichtbar ? (
          <a
            className="airalo-p2-cta inline-flex items-center justify-center"
            data-airalo-p2-cta=""
            href="#airalo-p2-synthetisch"
            rel="noopener noreferrer sponsored"
            referrerPolicy="no-referrer"
            onClick={(event) => {
              event.preventDefault()
              oeffnen()
            }}
          >
            {AIRALO_P2_CTA}
          </a>
        ) : (
          <button type="button" className="airalo-p2-cta" data-airalo-p2-cta="" onClick={oeffnen}>
            {AIRALO_P2_CTA}
          </button>
        )}
        {affiliateSichtbar ? (
          <p className="airalo-p2-meta" data-airalo-p2-hinweis="">{AIRALO_P2_HINWEIS}</p>
        ) : null}
        {art === 'direkt' ? (
          <p className="airalo-p2-meta" data-airalo-p2-direkt="">Nicht monetarisierte Direktverlinkung, nur im Test-Harness.</p>
        ) : null}
      </div>
    </section>
  )
}
