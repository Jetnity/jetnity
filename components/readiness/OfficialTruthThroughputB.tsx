'use client'

// Durchstich B auf der bestehenden Einreiseseite. Die Klasse at-visitor-preview
// kommt mit der bestehenden Einreiseseite, die dasselbe Stylesheet laedt.
// Der oeffentliche Aufruf
// bleibt aus. Der vorhandene Besucher-Controller haelt Abbruch und Reihenfolge.
// Forschungsanzeigen akzeptiert nur der isolierte Pruefstand, und auch dort
// nicht als aktuelle Auskunft.

import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  THROUGHPUT_HINWEIS, THROUGHPUT_UNAVAILABLE, closedVisitorView, publicThroughputLoad, throughputResultFocus, visibleThroughputPanel,
  type ThroughputPanelView, type ThroughputSlotView,
} from '@/lib/readiness/official-truth-throughput-b-ui/view'
import { createV3VisitorController, type V3VisitorLoad, type V3VisitorUiState } from '@/lib/readiness/official-truth-product-v3/visitor/controller'

const PASSE = [
  { code: 'CH', label: 'Schweiz' },
  { code: 'DE', label: 'Deutschland' },
  { code: 'AT', label: 'Österreich' },
  { code: 'FR', label: 'Frankreich (zurückgestellt)' },
] as const
type PassCode = (typeof PASSE)[number]['code']
function istPass(wert: string): wert is PassCode {
  return PASSE.some((eintrag) => eintrag.code === wert)
}

const sekundär = 'inline-flex min-h-11 items-center justify-center rounded-full border border-line-200 px-4 text-sm font-semibold text-brand-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-600/15'
const fokusAbstand = 'scroll-mt-[calc(var(--jet-header-h)+env(safe-area-inset-top)+1rem)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-600/15'

function SlotZeile({ slot }: { slot: ThroughputSlotView }) {
  return (
    <li className="min-w-0 text-sm leading-6 [overflow-wrap:anywhere]" data-throughput-slot={slot.id} data-throughput-tier={slot.tier} data-throughput-answer="unavailable" data-throughput-research="hidden" data-throughput-current>
      <span aria-hidden="true">– </span>
      <span className="sr-only">Fehlender Nachweis. </span>
      {slot.label}. {slot.answer}.
      {slot.note ? <span> {slot.note}</span> : null}
    </li>
  )
}

function Quellen({ panel }: { panel: ThroughputPanelView }) {
  const zeilen = panel.passports.flatMap((group) => group.slots.map((slot) => ({ group, slot })))
  const belegt = zeilen.filter(({ slot }) => slot.researchQuote && slot.sourceUrl)
  return (
    <section className="grid gap-2" data-throughput-sources aria-label="Quellen">
      <h3 className="font-semibold">Quellen</h3>
      {belegt.length === 0 ? (
        <p data-throughput-reviewed="missing">Prüfdatum: {THROUGHPUT_UNAVAILABLE}. Es liegt noch keine freigegebene Prüfung vor.</p>
      ) : null}
      <ul className="grid gap-1">
        {zeilen.map(({ group, slot }) => {
          const gezeigt = Boolean(slot.researchQuote && slot.sourceUrl)
          return (
            <li key={`${group.passport}-${slot.id}`} className="min-w-0 text-sm leading-6 [overflow-wrap:anywhere]" data-throughput-source={slot.id} data-throughput-passport={group.passport} data-throughput-source-state={gezeigt ? 'shown' : 'missing'} data-throughput-research={gezeigt ? 'shown' : undefined} data-throughput-regime={gezeigt ? slot.regimeLabel : undefined}>
              {gezeigt ? (
                <>
                  {group.passportLabel}, {slot.label}. Forschungsanzeige, nicht die aktuelle Auskunft: {slot.researchQuote}
                  {' '}Bedingung: {slot.condition} Abrufdatum: {slot.retrievedAtText}. Prüfdatum: {slot.reviewedAtText}.
                  {' '}<a className={`underline [overflow-wrap:anywhere] ${fokusAbstand}`} href={slot.sourceUrl ?? undefined} rel="noreferrer">Quelle</a>
                  {slot.supportingQuote && slot.supportingSourceUrl ? <span> Weiterer Beleg, nicht mit der Pflicht vermischt: {slot.supportingQuote}. Abrufdatum des weiteren Belegs: {slot.supportingRetrievedAtText}. <a className={`underline [overflow-wrap:anywhere] ${fokusAbstand}`} href={slot.supportingSourceUrl} rel="noreferrer">Weitere Quelle</a></span> : null}
                </>
              ) : (
                <>{group.passportLabel}, {slot.label}. Quelle: {THROUGHPUT_UNAVAILABLE}. Prüfdatum: {THROUGHPUT_UNAVAILABLE}.</>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function Themen({ panel }: { panel: ThroughputPanelView }) {
  return (
    <div className="grid gap-6" data-throughput-groups>
      {panel.passports.map((group) => (
        <section key={`${group.passport}-${group.passportLabel}`} className="grid min-w-0 gap-3" data-throughput-passport={group.passport} data-throughput-scope={`${group.passport || 'offen'}-AT`} aria-label={`Pass ${group.passportLabel}`}>
          <h3 className="text-lg font-semibold [overflow-wrap:anywhere]">Pass: {group.passportLabel}</h3>
          {group.hold === 'fr' ? <p data-throughput-hold="fr">Frankreich bleibt zurückgestellt.</p> : null}
          {group.scopeNote ? <p data-throughput-scope-note="own-state">{group.scopeNote}</p> : null}
          <div className="grid gap-2">
            <h4 className="font-semibold">Pflichtthemen</h4>
            <p className="max-w-prose text-sm leading-6 text-ink-800">Ob etwas Pflicht ist, ist hier nicht entschieden.</p>
            <ul className="grid gap-1">
              {group.slots.filter((slot) => slot.tier === 'core').map((slot) => <SlotZeile key={slot.id} slot={slot} />)}
            </ul>
          </div>
          <details className="grid gap-2" data-throughput-optional>
            <summary className={`block min-h-11 cursor-pointer py-2 font-semibold ${fokusAbstand}`}>Zusätzliche Hinweise</summary>
            <p className="max-w-prose text-sm leading-6 text-ink-800">{THROUGHPUT_HINWEIS}</p>
            <ul className="grid gap-1">
              {group.slots.filter((slot) => slot.tier === 'optional').map((slot) => <SlotZeile key={slot.id} slot={slot} />)}
            </ul>
          </details>
        </section>
      ))}
      <Quellen panel={panel} />
    </div>
  )
}

export function ThroughputErgebnis({ view, surface, includeHeading = true }: {
  view: Parameters<typeof visibleThroughputPanel>[0]
  surface: 'public' | 'dev-harness'
  includeHeading?: boolean
}) {
  const sichtbar = visibleThroughputPanel(view, surface)
  const forschung = surface === 'dev-harness' && sichtbar.surface === 'dev-harness'
    && sichtbar.passports.some((group) => group.slots.some((slot) => slot.researchQuote !== null))
  return (
    <div className="grid gap-4" data-throughput-view={sichtbar.surface}>
      {includeHeading ? <h2 tabIndex={-1} className="text-title outline-none">Themenstand für Österreich</h2> : null}
      <p className="rounded-xl border border-line-200 bg-white px-3 py-3 text-sm font-semibold" data-throughput-productive={THROUGHPUT_UNAVAILABLE}>Aktuelle Auskunft: {sichtbar.productiveAnswer}</p>
      {forschung && sichtbar.synthetic ? (
        <p className="rounded-xl border border-border bg-card px-3 py-3 text-sm font-semibold text-foreground" data-throughput-banner="synthetic">Synthetische Testdaten · Keine echte Einreiseauskunft</p>
      ) : null}
      {forschung && !sichtbar.synthetic ? (
        <p className="rounded-xl border border-line-200 px-3 py-3 text-sm font-semibold" data-throughput-banner="research">Forschungsanzeige aus dem Leseadapter. Keine freigegebene aktuelle Einreiseauskunft.</p>
      ) : null}
      <Themen panel={sichtbar} />
      <p role="note" className="max-w-prose text-sm leading-6 text-ink-800" data-throughput-disclaimer>{sichtbar.disclaimer}</p>
    </div>
  )
}

export default function OfficialTruthThroughputB({
  query,
  surface = 'public',
}: {
  query?: V3VisitorLoad
  surface?: 'public' | 'dev-harness'
} = {}) {
  const id = useId()
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [paesse, setPaesse] = useState<string[]>([''])
  const [stand, setStand] = useState<V3VisitorUiState>({ phase: 'idle', view: null, message: null })
  const ergebnisTitel = useRef<HTMLHeadingElement>(null)
  const load = surface === 'dev-harness' && query ? query : publicThroughputLoad
  const controller = useMemo(() => createV3VisitorController(load, setStand), [load])
  useEffect(() => () => controller.dispose(), [controller])
  useEffect(() => {
    if (throughputResultFocus(stand)) ergebnisTitel.current?.focus()
  }, [stand])

  const gewaehlt = useMemo(() => {
    const gesehen = new Set<PassCode>()
    const auswahl: PassCode[] = []
    for (const pass of paesse) {
      if (!istPass(pass) || gesehen.has(pass)) continue
      gesehen.add(pass)
      auswahl.push(pass)
    }
    return auswahl
  }, [paesse])
  const bereit = gewaehlt.length > 0 && paesse.every((pass) => PASSE.some((eintrag) => eintrag.code === pass))

  function zuruecksetzen(action: () => void) {
    controller.invalidate()
    action()
  }

  async function senden(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!bereit) return
    await controller.submit({ destinationCountryCode: 'AT', citizenshipCountryCodes: gewaehlt })
  }

  return (
    <div className="at-visitor-preview workspace-shell mx-auto mt-10 min-w-0 max-w-3xl rounded-panel border border-border p-2 sm:p-5" data-workspace-theme={theme} data-throughput-b data-throughput-surface={surface} data-throughput-flag={surface === 'public' ? 'off' : 'harness'}>
      <section className="workspace-content grid min-w-0 gap-6 [overflow-wrap:anywhere]" aria-labelledby={`${id}-titel`}>
        <header className="grid gap-2">
          <p className="text-kicker uppercase text-brand-600">Österreich · Themen</p>
          <h2 id={`${id}-titel`} className="text-title">Sechs Kernthemen und vier Hinweise</h2>
          <p className="max-w-prose text-body text-ink-900">Wähle den Pass. Schweiz, Deutschland und Österreich werden getrennt gelesen. Die aktuelle Auskunft bleibt «{THROUGHPUT_UNAVAILABLE}».</p>
        </header>
        <div role="group" aria-label="Darstellung" className="flex flex-wrap gap-2">
          {(['light', 'dark'] as const).map((mode) => (
            <button key={mode} type="button" aria-pressed={theme === mode} onClick={() => setTheme(mode)} className="jet-wahl jet-wahl-kante min-h-11 px-4 text-sm font-semibold">
              {mode === 'light' ? 'Hell' : 'Dunkel'}
            </button>
          ))}
        </div>
        <form onSubmit={senden} noValidate className="grid gap-5 rounded-3xl border border-line-200 bg-white px-4 py-5 sm:px-6">
          <p className="text-sm font-semibold">Zielland: Österreich</p>
          <fieldset className="grid gap-3">
            <legend className="mb-2 text-base font-semibold">Pass / Staatsangehörigkeit</legend>
            <p className="text-xs leading-5 text-ink-800">Mehrere Pässe bleiben getrennte Abfragen. Kein Pass wird stellvertretend für einen anderen gelesen.</p>
            {paesse.map((pass, index) => (
              <div key={index} className={paesse.length > 1 ? 'grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end' : 'grid gap-2'}>
                <label className="grid gap-1 text-sm font-semibold" htmlFor={`${id}-pass-${index}`}>
                  Pass {index + 1}
                  <select id={`${id}-pass-${index}`} value={pass} className="min-h-11 w-full min-w-0 rounded-xl border border-input bg-card px-3 text-base font-normal" onChange={(event) => zuruecksetzen(() => setPaesse((liste) => liste.map((eintrag, stelle) => stelle === index ? event.target.value : eintrag)))}>
                    <option value="">Bitte wählen</option>
                    {PASSE.map((eintrag) => <option key={eintrag.code} value={eintrag.code}>{eintrag.label}</option>)}
                  </select>
                </label>
                {paesse.length > 1 ? (
                  <button type="button" className={sekundär} aria-label={`Pass ${index + 1} entfernen`} onClick={() => zuruecksetzen(() => setPaesse((liste) => liste.filter((_, stelle) => stelle !== index)))}>
                    Entfernen
                  </button>
                ) : null}
              </div>
            ))}
            {paesse.length < PASSE.length ? (
              <button type="button" className={`${sekundär} justify-self-start`} onClick={() => zuruecksetzen(() => setPaesse((liste) => [...liste, '']))}>
                Weiteren Pass hinzufügen
              </button>
            ) : null}
          </fieldset>
          <button type="submit" disabled={!bereit || stand.phase === 'loading'} className="min-h-11 rounded-full border border-transparent bg-brand-800 px-5 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-600/15 disabled:cursor-not-allowed disabled:border-dashed disabled:border-muted-foreground disabled:bg-muted disabled:text-muted-foreground">
            {stand.phase === 'loading' ? 'Angaben werden geladen' : 'Themen anzeigen'}
          </button>
        </form>
        {stand.phase === 'error' ? <p role="alert" className="max-w-prose text-sm leading-6">{stand.message}</p> : null}
        <div className="grid gap-4">
          <h2 ref={ergebnisTitel} tabIndex={-1} className="text-title outline-none">Themenstand für Österreich</h2>
          {stand.phase === 'loading' ? <p role="status">Angaben werden geladen.</p> : null}
          {stand.phase === 'ready'
            ? <ThroughputErgebnis view={stand.view} surface={surface} includeHeading={false} />
            : <ThroughputErgebnis view={closedVisitorView(gewaehlt.length > 0 ? gewaehlt : [''])} surface="public" includeHeading={false} />}
        </div>
        <p className="sr-only" role="status" aria-live="polite">{stand.phase === 'loading' ? 'Themen werden geladen.' : stand.phase === 'error' ? stand.message : stand.phase === 'ready' ? 'Themenstand geladen.' : ''}</p>
      </section>
    </div>
  )
}
