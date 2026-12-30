'use client'

import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react'

import LandFeld from '@/components/country/LandFeld'
import EinreiseKundenanzeige from '@/components/readiness/EinreiseKundenanzeige'
import AtVisitorPreview from '@/components/readiness/AtVisitorPreview'
import type { AtApprovedVisitorCopy } from '@/lib/readiness/official-truth-at-method-v1/at-visitor-release'
import FollowupOfficialGuidance from '@/components/readiness/FollowupOfficialGuidance'
import NextEightOfficialGuidance from '@/components/readiness/NextEightOfficialGuidance'
import ReiseLaenderwahl from './ReiseLaenderwahl'
import { istKatalogLand, type Iso3166Alpha2 } from '@/lib/country/katalog'
import { einreisePrueferLaden, einreisePrueferSicht } from '@/lib/readiness/einreise-laenderpruefer'
import { EINREISE_PRUEFER_MAX_PAESSE, reisendeJeLand, type EinreisePrueferVorbelegung } from '@/lib/readiness/einreise-pruefer-vorbelegung'
import { loadChDeVisa } from '@/lib/readiness/official-truth-product-v3/visitor/ch-de-http'
import { loadAtVisa } from '@/lib/readiness/official-truth-at-method-v1/at-visa-http'
import { createV3VisitorController, type V3VisitorUiState } from '@/lib/readiness/official-truth-product-v3/visitor/controller'
import { ThroughputErgebnis } from '@/components/readiness/OfficialTruthThroughputB'
import { closedVisitorView } from '@/lib/readiness/official-truth-throughput-b-ui/view'

const sekundär = 'wde-aktion-sekundaer inline-flex min-h-11 items-center justify-center rounded-full border border-input px-4 text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-600/15'

/**
 * Öffentlicher Länderprüfer. Nur die freigegebene CH→DE-Abfrage geht an den bestehenden Controller.
 * Jede andere Kombination bleibt „Noch nicht bestätigt“.
 *
 * `eingebettet`: im Workspace steht die `h1` schon im Reisekopf; der Prüfer beginnt dann mit `h2`.
 * `vorbelegung` füllt nur die Felder vor; abgefragt wird erst nach «Einreise anzeigen».
 */
export default function EinreiseLaenderpruefer({
  eingebettet = false,
  vorbelegung = null,
  onAngabenErgaenzen,
  atVisitorPreview = false,
  atApprovedCopy = null,
}: {
  eingebettet?: boolean
  vorbelegung?: EinreisePrueferVorbelegung | null
  onAngabenErgaenzen?: () => void
  atVisitorPreview?: boolean
  atApprovedCopy?: AtApprovedVisitorCopy | null
} = {}) {
  const id = useId()
  const [ziel, setZiel] = useState<string>(vorbelegung?.ziele[0] ?? '')
  const [paesse, setPaesse] = useState<string[]>(vorbelegung?.paesse.length ? [...vorbelegung.paesse] : eingebettet ? [] : [''])
  const vorausgefuellt = Boolean(vorbelegung && (vorbelegung.ziele.length > 0 || vorbelegung.paesse.length > 0))
  const [stand, setStand] = useState<V3VisitorUiState>({ phase: 'idle', view: null, message: null })
  const ergebnisTitel = useRef<HTMLHeadingElement>(null)
  const controller = useMemo(
    () => createV3VisitorController(einreisePrueferLaden(loadChDeVisa, loadAtVisa), setStand),
    [],
  )
  useEffect(() => () => controller.dispose(), [controller])
  // Never restore an old Production result from a suspended or cached tab.
  // Clearing the local result makes no additional HTTP request.
  useEffect(() => {
    if (!atApprovedCopy) return
    const clear = () => { if (document.visibilityState !== 'visible') controller.invalidate() }
    const pageHide = () => controller.invalidate()
    document.addEventListener('visibilitychange', clear)
    window.addEventListener('pagehide', pageHide)
    return () => { document.removeEventListener('visibilitychange', clear); window.removeEventListener('pagehide', pageHide) }
  }, [atApprovedCopy, controller])
  const gewaehlt = useMemo(() => {
    const gesehen = new Set<string>()
    const auswahl: Iso3166Alpha2[] = []
    for (const pass of paesse) {
      if (!istKatalogLand(pass) || gesehen.has(pass)) continue
      gesehen.add(pass)
      auswahl.push(pass)
    }
    return auswahl
  }, [paesse])
  const bereit = istKatalogLand(ziel) && gewaehlt.length > 0 && paesse.every(istKatalogLand) && paesse.length <= EINREISE_PRUEFER_MAX_PAESSE
  const personen = vorbelegung?.personen ?? []
  const reisendeJePass = reisendeJeLand(personen)
  const sicht = einreisePrueferSicht(stand, reisendeJePass)
  const zuruecksetzen = (action: () => void) => {
    controller.invalidate()
    action()
  }

  useEffect(() => {
    if ((stand.phase === 'ready' || stand.phase === 'error') && stand.focusResult) ergebnisTitel.current?.focus()
  }, [stand])

  async function senden(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!bereit || !istKatalogLand(ziel)) return
    await controller.submit({ destinationCountryCode: ziel, citizenshipCountryCodes: gewaehlt })
  }

  return (
    <section className="wde-pruefer mx-auto grid w-full min-w-0 max-w-3xl gap-6 text-foreground" aria-labelledby={`${id}-titel`}>
      <header className="wde-intro grid gap-2">
        {eingebettet ? (
          <h2 id={`${id}-titel`} className="wde-titel text-title">
            Einreise und Visum prüfen
          </h2>
        ) : (
          <h1 id={`${id}-titel`} className="text-display [overflow-wrap:anywhere]">
            Einreise und Visum prüfen
          </h1>
        )}
        <p className="wde-einleitung max-w-prose text-body text-muted-foreground">
          {vorausgefuellt
            ? 'Verfügbare Angaben sind aus deiner Reise vorausgefüllt. Änderungen gelten nur für diese Prüfung. «Einreise anzeigen» zeigt die Auskunft für jeden Pass getrennt.'
            : 'Wähle das Zielland und den Pass. Die Auskunft erscheint hier, für jeden Pass getrennt.'}
        </p>
      </header>
      <form onSubmit={senden} noValidate className="wde-form grid gap-5 rounded-card border border-border bg-card px-4 py-5 sm:px-6">
        {eingebettet ? (
          <ReiseLaenderwahl vorbelegung={vorbelegung} ziel={ziel} paesse={paesse}
            zielSetzen={code => zuruecksetzen(() => setZiel(code))}
            paesseSetzen={codes => zuruecksetzen(() => setPaesse(codes))}
            onAngabenErgaenzen={onAngabenErgaenzen} />
        ) : <>
          <div className="wde-ziel grid gap-3">
            <LandFeld id={`${id}-ziel`} label="Zielland" value={ziel} optional={false} searchable onChange={(land) => zuruecksetzen(() => setZiel(land))} />
          </div>
          <fieldset className="wde-paesse grid gap-3">
            <legend className="wde-legende mb-2 text-base font-semibold">Pass / Staatsangehörigkeit</legend>
            {paesse.map((pass, index) => (
              <div key={index} className={paesse.length > 1 ? 'wde-passzeile grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end' : 'wde-passzeile grid gap-2'}>
                <LandFeld
                  id={`${id}-pass-${index}`}
                  label={`Pass ${index + 1}`}
                  value={pass}
                  optional={false}
                  searchable
                  onChange={(wert) => zuruecksetzen(() => setPaesse((liste) => liste.map((eintrag, stelle) => stelle === index ? wert : eintrag)))}
                />
                {paesse.length > 1 ? (
                  <button
                    type="button"
                    className={sekundär}
                    aria-label={`Pass ${index + 1} entfernen`}
                    onClick={() => zuruecksetzen(() => setPaesse((liste) => liste.filter((_, stelle) => stelle !== index)))}
                  >
                    Entfernen
                  </button>
                ) : null}
              </div>
            ))}
            {paesse.length < EINREISE_PRUEFER_MAX_PAESSE ? (
              <button type="button" className={`${sekundär} justify-self-start`} onClick={() => zuruecksetzen(() => setPaesse((liste) => [...liste, '']))}>
                Weiteren Pass hinzufügen
              </button>
            ) : null}
          </fieldset>
        </>}
        <button
          type="submit"
          disabled={!bereit || stand.phase === 'loading'}
          className="wde-submit min-h-11 rounded-full border border-transparent bg-primary px-5 text-sm font-semibold text-primary-foreground focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-600/15 disabled:cursor-not-allowed disabled:border-dashed disabled:border-muted-foreground disabled:bg-muted disabled:text-muted-foreground"
        >
          {stand.phase === 'loading' ? 'Angaben werden geladen' : 'Einreise anzeigen'}
        </button>
      </form>
      {stand.phase === 'error' ? <p role="alert" className="wde-fehler max-w-prose text-sm leading-6 text-foreground">{stand.message}</p> : null}
      {sicht ? (
        <div className="wde-ergebnis grid gap-3">
          <h2 ref={ergebnisTitel} tabIndex={-1} className="wde-ergebnis-titel text-title outline-none">
            Einreise nach {sicht.zielLabel}
          </h2>
          {sicht.synthetisch ? (
            <p className="wde-testhinweis rounded-xl border border-border bg-status-achtung-soft px-3 py-3 text-sm font-semibold text-status-achtung">
              Synthetische Testdaten · Keine echte Einreiseauskunft
            </p>
          ) : null}
          {sicht.hinweis ? <p role="status" className="wde-ergebnis-hinweis max-w-prose text-sm leading-6 text-foreground">{sicht.hinweis}</p> : null}
          {sicht.zielCode === 'AT' && !atVisitorPreview && !atApprovedCopy ? (
            <div className="wde-geschlossen rounded-card border border-border px-4 py-4" data-throughput-separated="closed">
              <ThroughputErgebnis surface="public" view={closedVisitorView(sicht.citizenshipCodes)} />
            </div>
          ) : (atVisitorPreview && sicht.zielCode === 'AT') || (atApprovedCopy && sicht.zielCode === 'AT') ? (
            <AtVisitorPreview anzeige={sicht.anzeige} synthetisch={sicht.synthetisch} approvedCopy={atApprovedCopy} />
          ) : (
            <EinreiseKundenanzeige anzeige={sicht.anzeige} />
          )}
          {['IT','FR','ES','PT'].includes(sicht.zielCode) ? <FollowupOfficialGuidance country={sicht.zielCode} /> : null}
          {['GR','HR','NL','GB','US','TR','TH','AE'].includes(sicht.zielCode) ? <NextEightOfficialGuidance country={sicht.zielCode} /> : null}
        </div>
      ) : null}
    </section>
  )
}
