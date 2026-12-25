'use client'

// components/trips/GetYourGuideAktivitaeten.tsx
//
// GetYourGuide im bestehenden Aktivitätsbereich.
// Die Anwendung bestätigt den Ort und lädt das manuelle Widget erst auf Wunsch.
// Jede Ladung besitzt einen eigenen, abtrennbaren Knoten.

import * as React from 'react'
import { useActivityWidgetAusgeblendet } from '@/lib/activities/widget-ausblenden'

import {
  gygAufloesungAbschluss,
  gygAufloesungBeginnen,
  gygAufloesungStart,
  gygAufloesungWechseln,
  type GygAufloesung,
} from '@/lib/activities/getyourguide/aufloesung'
import {
  gygEtappenAnfrage,
  gygOrtAnfrage,
  gygPlanen,
  gygReiseAusTrip,
  gygZielPlanen,
  type GygPlan,
} from '@/lib/activities/getyourguide/kontext'
import {
  gygAbschluss,
  gygAnfordern,
  gygEntfernen,
  gygKontextWechseln,
  gygLaufStart,
  type GygLauf,
} from '@/lib/activities/getyourguide/lebenszyklus'
import { anwendungsRenderer } from '@/lib/activities/getyourguide/renderer'
import {
  GYG_ANZAHL_ERWEITERT,
  GYG_ANZAHL_STANDARD,
  GYG_DATENSCHUTZ_HREF,
  suchkonfigurationIstGueltig,
  type GygAnzahl,
} from '@/lib/activities/getyourguide/suche'
import {
  ANWENDUNGS_NAHT,
  gygLadenErlaubt,
  type GetYourGuideNaht,
  type GygKanonBestaetigen,
  type GygLadeErgebnis,
  type GygRenderer,
} from '@/lib/activities/getyourguide/widget'
import { ortBestaetigen } from '@/lib/places/aktionen'
import { ORGANISIEREN_PRIMAR_KLASSE, ORGANISIEREN_SEKUNDAER_KLASSE } from '@/lib/trips/organize-premium-experience-6'
import type { Ort } from '@/lib/places/domain'
import type { Trip } from '@/types/trips'
import { Ladeflaeche } from '@/components/ui/ladeplatzhalter'

const TEXTKNOPF = 'min-h-11 text-sm font-semibold text-foreground underline decoration-border decoration-2 underline-offset-4 hover:decoration-foreground'

type Props = {
  reise: Trip
  angeforderteTagId: string | null
  /** Gesetztes Prop schaltet auf die Zielfläche. null ist noch kein Ziel. */
  etappeId?: string | null
  /** null: die kanonische Ortslesung läuft noch. */
  orte?: ReadonlyMap<string, Ort | null> | null
  /** Nur eine sichtbare Fläche darf laden. */
  sichtbar?: boolean
  ebene?: 'h3' | 'h4'
}

type Betrieb = {
  epoche: number
  generation: number
  renderer: GygRenderer
  knoten: HTMLElement
  steuerung: AbortController
}

type OrtBuch = { stand: GygAufloesung; versuch: number; quelle: GygKanonBestaetigen }

async function anwendungsOrtBestaetigen(id: string, signal: AbortSignal): Promise<Ort | null> {
  if (signal.aborted) return null
  const ergebnis = await ortBestaetigen(id, 'ziel')
  if (signal.aborted || !ergebnis.ok || ergebnis.wert.id !== id) return null
  return ergebnis.wert
}

function anwendungsNaht(): GetYourGuideNaht {
  return {
    ...ANWENDUNGS_NAHT,
    kanonBestaetigen: anwendungsOrtBestaetigen,
    renderer: anwendungsRenderer,
  }
}

function betriebBeenden(betrieb: Betrieb | null) {
  if (!betrieb) return
  betrieb.steuerung.abort()
  betrieb.knoten.remove()
  try {
    betrieb.renderer.entsorgen(betrieb.knoten)
  } catch {
    // Der Knoten ist bereits aus dem Dokument. Ein Entsorgungsfehler hängt ihn nicht wieder ein.
  }
  betrieb.knoten.remove()
}

function zielSatz(plan: Extract<GygPlan, { art: 'bereit' | 'nicht_unterstuetzt' | 'kein_tagesziel' }>): string | null {
  if (!plan.name) return null
  if (plan.art === 'kein_tagesziel') return plan.name
  if (plan.art === 'nicht_unterstuetzt' || plan.art === 'bereit') {
    if (plan.zielArt === 'stadt') return `die Stadt ${plan.name}`
    if (plan.zielArt === 'region') return `die Region ${plan.name}`
    if (plan.zielArt === 'insel') return `die Insel ${plan.name}`
    if (plan.zielArt === 'land') return plan.name
  }
  return plan.name
}

function laenderVon(plan: GygPlan) {
  if (plan.art === 'land_auswahl') return plan.laender
  if ((plan.art === 'bereit' || plan.art === 'nicht_unterstuetzt') && plan.laender && plan.laender.length > 0) {
    return plan.laender
  }
  return []
}

function Flaeche({
  reise,
  angeforderteTagId,
  naht,
  etappeId,
  orte = undefined,
  sichtbar = true,
  ebene: Titel = 'h3',
}: Props & { naht: GetYourGuideNaht }) {
  const zielModus = etappeId !== undefined
  const [ausgeblendet, setAusgeblendet] = useActivityWidgetAusgeblendet('getyourguide')
  const instanz = React.useId()
  const ohneTage = reise.days.length === 0
  const [umfangState, setUmfangState] = React.useState<'tag' | 'land'>(ohneTage ? 'land' : 'tag')
  const [landWahl, setLandWahl] = React.useState<string | null>(null)
  const [ortVersuch, setOrtVersuch] = React.useState(0)
  const umfang = ohneTage ? 'land' : umfangState
  const bestaetigen: GygKanonBestaetigen | null =
    naht.herkunft === 'pruefung' ? naht.kanonBestaetigen : anwendungsOrtBestaetigen
  const syncLesen = naht.herkunft === 'pruefung' && !bestaetigen ? naht.orteLesen : null
  const reiseKern = React.useMemo(() => gygReiseAusTrip(reise), [reise])
  const anfrage =
    !zielModus && bestaetigen && naht.freigabe.status === 'bereit'
      ? gygOrtAnfrage(reiseKern, umfang, ohneTage ? null : angeforderteTagId)
      : null
  const anfrageText = anfrage?.anfrage ?? ''
  const [buch, setBuch] = React.useState<OrtBuch | null>(null)
  const buchSichtbar = React.useMemo<OrtBuch | null>(() => {
    if (!anfrage || !bestaetigen) return null
    const anfrageStand = gygAufloesungWechseln(buch?.stand ?? gygAufloesungStart(anfrage.anfrage), anfrage.anfrage)
    if (buch && buch.stand === anfrageStand) return buch
    return { stand: anfrageStand, versuch: buch?.versuch ?? ortVersuch, quelle: buch?.quelle ?? bestaetigen }
  }, [anfrage, bestaetigen, buch, ortVersuch])
  if ((buch?.stand.anfrage ?? null) !== (buchSichtbar?.stand.anfrage ?? null)) setBuch(buchSichtbar)

  const buchRef = React.useRef<OrtBuch | null>(buchSichtbar)
  const anfrageRef = React.useRef(anfrage)
  const bestaetigenRef = React.useRef(bestaetigen)
  React.useLayoutEffect(() => {
    buchRef.current = buchSichtbar
    anfrageRef.current = anfrage
    bestaetigenRef.current = bestaetigen
  }, [anfrage, bestaetigen, buchSichtbar])

  React.useEffect(() => {
    const leser = bestaetigenRef.current
    const angefragt = anfrageRef.current
    if (!leser || !angefragt || naht.freigabe.status !== 'bereit' || angefragt.ids.length === 0) return
    const bisher = buchRef.current
    if (
      bisher &&
      bisher.quelle === leser &&
      bisher.stand.anfrage === angefragt.anfrage &&
      bisher.versuch === ortVersuch &&
      (bisher.stand.phase === 'fertig' || bisher.stand.phase === 'fehler')
    ) {
      return
    }
    const basis = gygAufloesungWechseln(bisher?.stand ?? gygAufloesungStart(angefragt.anfrage), angefragt.anfrage)
    const ausgang = basis.phase === 'ruhend' ? basis : { ...basis, phase: 'ruhend' as const, orte: {}, fehler: null }
    const next = gygAufloesungBeginnen(ausgang)
    const erwartet = { epoche: next.epoche, generation: next.generation, anfrage: next.anfrage }
    const laufend: OrtBuch = { stand: next, versuch: ortVersuch, quelle: leser }
    buchRef.current = laufend
    setBuch(laufend)
    const steuerung = new AbortController()
    let lebend = true
    void (async () => {
      const orte: Record<string, Ort | null> = {}
      try {
        for (const id of angefragt.ids) {
          if (!lebend) return
          const ort = await leser(id, steuerung.signal)
          if (!lebend) return
          orte[id] = ort && ort.id === id ? ort : null
        }
        if (!lebend) return
        setBuch((aktuell) => {
          const fertig = gygAufloesungAbschluss(aktuell?.stand ?? next, erwartet, { art: 'orte', orte })
          const folge: OrtBuch = { stand: fertig, versuch: ortVersuch, quelle: leser }
          buchRef.current = folge
          return folge
        })
      } catch {
        if (!lebend) return
        setBuch((aktuell) => {
          const fehler = gygAufloesungAbschluss(aktuell?.stand ?? next, erwartet, { art: 'abgelehnt' })
          const folge: OrtBuch = { stand: fehler, versuch: ortVersuch, quelle: leser }
          buchRef.current = folge
          return folge
        })
      }
    })()
    return () => {
      lebend = false
      steuerung.abort()
    }
  }, [bestaetigen, anfrageText, naht.freigabe.status, ortVersuch])

  const plan = React.useMemo(() => {
    if (zielModus) {
      if (!etappeId) return { art: 'etappe_fehlt' as const, schluessel: gygEtappenAnfrage(reiseKern, null).anfrage }
      if (orte == null) return { art: 'ort_ausstehend' as const, schluessel: gygEtappenAnfrage(reiseKern, etappeId).anfrage }
      return gygZielPlanen({
        reise: reiseKern,
        etappeId,
        freigabe: naht.freigabe,
        orteLesen: (id) => {
          const ort = orte.get(id)
          return ort && ort.id === id ? ort : null
        },
      })
    }
    if (bestaetigen && naht.freigabe.status === 'bereit' && anfrage && anfrage.ids.length > 0) {
      const stand = buchSichtbar?.stand
      const bestaetigt =
        Boolean(stand) && buchSichtbar?.quelle === bestaetigen && stand?.anfrage === anfrage.anfrage
      if (!bestaetigt || !stand || stand.phase === 'ruhend' || stand.phase === 'laeuft') {
        return { art: 'ort_ausstehend' as const, schluessel: anfrage.anfrage }
      }
      if (stand.phase === 'fehler') {
        return { art: 'ort_ausstehend' as const, schluessel: `${anfrage.anfrage}:fehler` }
      }
      return gygPlanen({
        reise: reiseKern,
        angeforderteTagId: ohneTage ? null : angeforderteTagId,
        umfang,
        landWahl,
        freigabe: naht.freigabe,
        orteLesen: (id) => {
          const ort = stand.orte[id]
          return ort && ort.id === id ? ort : null
        },
      })
    }
    return gygPlanen({
      reise: reiseKern,
      angeforderteTagId: ohneTage ? null : angeforderteTagId,
      umfang,
      landWahl,
      freigabe: naht.freigabe,
      orteLesen: syncLesen,
    })
  }, [anfrage, angeforderteTagId, bestaetigen, buchSichtbar, etappeId, landWahl, naht.freigabe, ohneTage, orte, reiseKern, syncLesen, umfang, zielModus])

  const [anzahlBuch, setAnzahlBuch] = React.useState<{ kontext: string; anzahl: GygAnzahl }>(() => ({
    kontext: plan.schluessel,
    anzahl: GYG_ANZAHL_STANDARD,
  }))
  const anzahlRef = React.useRef<GygAnzahl>(GYG_ANZAHL_STANDARD)
  const [lauf, setLauf] = React.useState<GygLauf>(() => gygLaufStart(plan.schluessel))
  const angepasst = lauf.kontext === plan.schluessel ? lauf : gygKontextWechseln(lauf, plan.schluessel)
  if (angepasst !== lauf) setLauf(angepasst)
  const anzahl = anzahlBuch.kontext === angepasst.kontext ? anzahlBuch.anzahl : GYG_ANZAHL_STANDARD
  if (anzahlBuch.kontext !== angepasst.kontext) {
    setAnzahlBuch({ kontext: angepasst.kontext, anzahl: GYG_ANZAHL_STANDARD })
  }

  const erlaubterRenderer = naht.herkunft === 'pruefung' ? naht.renderer : anwendungsRenderer
  const laufRef = React.useRef(angepasst)
  const planRef = React.useRef(plan)
  const betriebRef = React.useRef<Betrieb | null>(null)
  const hostRef = React.useRef<HTMLDivElement>(null)
  const rendererRef = React.useRef(erlaubterRenderer)
  React.useLayoutEffect(() => {
    laufRef.current = angepasst
    planRef.current = plan
    rendererRef.current = erlaubterRenderer
    anzahlRef.current = anzahl
  }, [angepasst, plan, erlaubterRenderer, anzahl])
  React.useEffect(() => {
    const host = hostRef.current
    return () => {
      betriebBeenden(betriebRef.current)
      betriebRef.current = null
      host?.replaceChildren()
    }
  }, [angepasst.kontext])

  const anzeigen = (gewuenscht: GygAnzahl = anzahlRef.current) => {
    if (gewuenscht !== GYG_ANZAHL_STANDARD && gewuenscht !== GYG_ANZAHL_ERWEITERT) return
    const aktuell = planRef.current
    if (!gygLadenErlaubt(aktuell.art, 'aktion') || aktuell.art !== 'bereit') return
    if (!suchkonfigurationIstGueltig(aktuell.suche)) return
    const entscheid = gygAnfordern(laufRef.current, aktuell.suche)
    if (!entscheid.angenommen) return
    const renderer = rendererRef.current
    const host = hostRef.current
    betriebBeenden(betriebRef.current)
    betriebRef.current = null
    if (!renderer || !host) {
      const next = gygAbschluss(entscheid.lauf, entscheid, { art: 'abgelehnt', meldung: '' })
      laufRef.current = next
      setLauf(next)
      return
    }
    anzahlRef.current = gewuenscht
    setAnzahlBuch({ kontext: entscheid.lauf.kontext, anzahl: gewuenscht })
    const knoten = document.createElement('div')
    knoten.dataset.gygBetrieb = String(entscheid.generation)
    host.replaceChildren(knoten)
    const steuerung = new AbortController()
    const betrieb: Betrieb = {
      epoche: entscheid.epoche,
      generation: entscheid.generation,
      renderer,
      knoten,
      steuerung,
    }
    betriebRef.current = betrieb
    laufRef.current = entscheid.lauf
    setLauf(entscheid.lauf)
    let ausstehend: Promise<GygLadeErgebnis>
    try {
      ausstehend = Promise.resolve(renderer.laden(entscheid.suche, knoten, steuerung.signal, gewuenscht))
    } catch {
      betriebBeenden(betrieb)
      if (betriebRef.current === betrieb) betriebRef.current = null
      const next = gygAbschluss(entscheid.lauf, entscheid, { art: 'abgelehnt', meldung: '' })
      laufRef.current = next
      setLauf(next)
      return
    }
    void ausstehend.then(
      (ergebnis) => {
        if (betriebRef.current !== betrieb) return
        if (ergebnis.art === 'abgelehnt') {
          betriebBeenden(betrieb)
          if (betriebRef.current === betrieb) betriebRef.current = null
          setLauf((stand) => {
            const next = gygAbschluss(stand, entscheid, { art: 'abgelehnt', meldung: '' })
            laufRef.current = next
            return next
          })
          return
        }
        setLauf((stand) => {
          const next = gygAbschluss(stand, entscheid, ergebnis)
          laufRef.current = next
          return next
        })
      },
      () => {
        if (betriebRef.current !== betrieb) return
        betriebBeenden(betrieb)
        betriebRef.current = null
        setLauf((stand) => {
          const next = gygAbschluss(stand, entscheid, { art: 'abgelehnt', meldung: '' })
          laufRef.current = next
          return next
        })
      },
    )
  }

  const entfernen = () => {
    betriebBeenden(betriebRef.current)
    betriebRef.current = null
    hostRef.current?.replaceChildren()
    anzahlRef.current = GYG_ANZAHL_STANDARD
    setAnzahlBuch((buch) => ({ kontext: buch.kontext, anzahl: GYG_ANZAHL_STANDARD }))
    const next = gygEntfernen(laufRef.current)
    laufRef.current = next
    setLauf(next)
  }

  React.useEffect(() => {
    if (!zielModus) return
    if (!sichtbar || ausgeblendet) {
      betriebBeenden(betriebRef.current)
      betriebRef.current = null
      hostRef.current?.replaceChildren()
      const laufJetzt = laufRef.current
      if (laufJetzt.phase !== 'ruhend' || laufJetzt.suche) {
        const next = gygEntfernen(laufJetzt)
        laufRef.current = next
        setLauf(next)
      }
      return
    }
    const aktuell = planRef.current
    if (!gygLadenErlaubt(aktuell.art, 'sichtbar') || aktuell.art !== 'bereit') return
    if (laufRef.current.phase !== 'ruhend') return
    anzeigen()
  }, [angepasst.kontext, ausgeblendet, sichtbar, zielModus])

  const montageSichtbar = angepasst.phase === 'laeuft' || angepasst.phase === 'anzeige'
  const ladenSichtbar =
    plan.art === 'bereit' &&
    angepasst.phase !== 'laeuft' &&
    (!zielModus || angepasst.phase === 'fehler' || angepasst.phase === 'anzeige')
  const entfernenSichtbar = angepasst.phase === 'laeuft' || angepasst.phase === 'anzeige'
  const satz = plan.art === 'bereit' || plan.art === 'nicht_unterstuetzt' || plan.art === 'kein_tagesziel' ? zielSatz(plan) : null
  const laender = laenderVon(plan)
  const bestaetigungFehler = Boolean(
    buchSichtbar && buchSichtbar.stand.phase === 'fehler' && plan.art === 'ort_ausstehend' && plan.schluessel.endsWith(':fehler'),
  )

  const zustandsSatz = bestaetigungFehler ? buchSichtbar?.stand.fehler
    : plan.art === 'geschlossen' ? 'GetYourGuide ist hier gerade nicht verfügbar.'
      : plan.art === 'tag_ungueltig' ? 'Dieser Tag gehört nicht zu deiner Reise. Bitte wähle einen anderen.'
        : plan.art === 'etappe_fehlt' ? 'Dieser Tag hat noch kein Ziel. Wähle zuerst eines, dann erscheinen hier Angebote.'
          : plan.art === 'ort_unbestaetigt' ? 'Dieses Ziel ist noch nicht eindeutig. Wähle es unter «Reise ändern» aus den Ortsvorschlägen.'
            : plan.art === 'ort_widerspruch' ? 'Die Ortsangaben zu diesem Ziel passen nicht zusammen. Deshalb gibt es hier keine Angebote.'
              : plan.art === 'kein_tagesziel' ? `${satz ?? 'Dieses Ziel'} ist ein Land, kein Ort für einen einzelnen Tag.`
                : plan.art === 'land_auswahl' ? 'Wähle ein Land, für das du Ideen sehen möchtest.'
                  : plan.art === 'nicht_unterstuetzt' ? `Für ${satz ?? 'dieses Ziel'} gibt es hier keine Angebote. Bei GetYourGuide selbst kann es trotzdem welche geben.`
                    : plan.art === 'ort_ausstehend' ? 'Dein Ziel wird geprüft …'
                      : angepasst.phase === 'laeuft' ? 'GetYourGuide wird geladen …'
                        : angepasst.phase === 'fehler' ? angepasst.fehler
                          : zielModus && ausgeblendet ? 'Du hast GetYourGuide ausgeblendet.'
                            : null
  const wartet = angepasst.phase === 'laeuft' || (plan.art === 'ort_ausstehend' && !bestaetigungFehler)

  return (
    <section
      aria-label="GetYourGuide"
      data-gyg-zustand={plan.art}
      data-gyg-phase={angepasst.phase}
      data-gyg-anzahl={String(anzahl)}
      data-gyg-instanz={instanz}
      data-gyg-auto={zielModus ? 'ja' : 'nein'}
      data-gyg-ausgeblendet={ausgeblendet ? 'ja' : 'nein'}
      className="min-w-0 py-5"
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Titel className="min-w-0 max-w-full text-subtitle text-foreground [overflow-wrap:anywhere]">GetYourGuide</Titel>
        {zielModus && ausgeblendet && plan.art === 'bereit' ? (
          <button type="button" onClick={() => setAusgeblendet(false)} className={ORGANISIEREN_SEKUNDAER_KLASSE}>
            Erneut anzeigen
          </button>
        ) : null}
        {entfernenSichtbar ? (
          <button
            type="button"
            onClick={() => {
              if (zielModus) setAusgeblendet(true)
              entfernen()
            }}
            className={TEXTKNOPF}
          >
            {zielModus ? 'Ausblenden' : 'Entfernen'}
          </button>
        ) : null}
      </div>

      <div className="min-w-0 text-body text-muted-foreground" aria-live="polite">
        {zustandsSatz ? <p aria-busy={wartet || undefined} className="mt-1 max-w-prose">{zustandsSatz}</p> : null}
      </div>

      {laender.length > 0 ? (
        <fieldset className="mt-4 min-w-0">
          <legend className="text-sm font-semibold text-foreground">Land</legend>
          <div className="mt-2 grid gap-2">
            {laender.map((land) => (
              <label key={land.countryCode} className="flex min-h-11 min-w-0 items-center gap-3 rounded-control bg-muted px-4 text-body text-foreground">
                <input
                  type="radio"
                  name={`gyg-land-${instanz}`}
                  value={land.countryCode}
                  checked={landWahl === land.countryCode}
                  onChange={() => setLandWahl(land.countryCode)}
                  className="h-4 w-4 shrink-0 accent-primary"
                />
                <span className="min-w-0 break-words [overflow-wrap:anywhere]">{land.name}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}

      <div className="flex min-w-0 flex-wrap gap-x-4 gap-y-2 empty:hidden [&:not(:empty)]:mt-4">
        {!zielModus && plan.art === 'kein_tagesziel' ? (
          <button type="button" onClick={() => setUmfangState('land')} className={ORGANISIEREN_SEKUNDAER_KLASSE}>
            Ideen für dieses Land
          </button>
        ) : null}
        {bestaetigungFehler ? (
          <button type="button" onClick={() => setOrtVersuch((wert) => wert + 1)} className={ORGANISIEREN_SEKUNDAER_KLASSE}>
            Ziel erneut bestätigen
          </button>
        ) : null}
        {ladenSichtbar && !(zielModus && angepasst.phase === 'anzeige') ? (
          <button type="button" onClick={() => anzeigen()} aria-describedby={`${instanz}-hinweis`} className={zielModus ? ORGANISIEREN_SEKUNDAER_KLASSE : ORGANISIEREN_PRIMAR_KLASSE}>
            {angepasst.phase === 'fehler' ? 'Erneut versuchen' : angepasst.phase === 'anzeige' ? 'Erneut laden' : 'Bei GetYourGuide anzeigen'}
          </button>
        ) : null}
        {!zielModus && !ohneTage && umfang === 'tag' && plan.art !== 'kein_tagesziel' ? (
          <button type="button" onClick={() => setUmfangState('land')} className={ORGANISIEREN_SEKUNDAER_KLASSE}>
            Ideen für ein bestätigtes Land
          </button>
        ) : null}
        {!zielModus && !ohneTage && umfang === 'land' ? (
          <button
            type="button"
            onClick={() => {
              setUmfangState('tag')
              setLandWahl(null)
            }}
            className={ORGANISIEREN_SEKUNDAER_KLASSE}
          >
            Zurück zum Reisetag
          </button>
        ) : null}
      </div>

      {angepasst.phase === 'laeuft' ? <Ladeflaeche className="mt-4 h-48 rounded-control" /> : null}
      <div
        ref={hostRef}
        data-gyg-montage={montageSichtbar ? 'sichtbar' : 'leer'}
        hidden={!montageSichtbar}
        className="mt-4 min-w-0"
      />
      {angepasst.phase === 'anzeige' ? (
        <button type="button" onClick={() => anzeigen(anzahl === GYG_ANZAHL_STANDARD ? GYG_ANZAHL_ERWEITERT : GYG_ANZAHL_STANDARD)} className={`${ORGANISIEREN_SEKUNDAER_KLASSE} mt-4`}>
          {anzahl === GYG_ANZAHL_STANDARD ? 'Mehr Aktivitäten anzeigen' : 'Weniger anzeigen'}
        </button>
      ) : null}
      {(zielModus && plan.art === 'bereit') || ladenSichtbar || entfernenSichtbar ? (
        <p id={`${instanz}-hinweis`} className="mt-3 max-w-prose text-meta text-muted-foreground">
          GetYourGuide lädt diese Angebote direkt und wertet dabei die Nutzung der Einbindung aus. Auch die Buchung läuft dort.{' '}
          <a href={GYG_DATENSCHUTZ_HREF} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-foreground">
            Datenschutz von GetYourGuide
          </a>
        </p>
      ) : null}
    </section>
  )
}

export default function GetYourGuideAktivitaeten({ reise, angeforderteTagId, etappeId, orte, sichtbar, ebene }: Props) {
  return (
    <Flaeche
      reise={reise}
      angeforderteTagId={angeforderteTagId}
      etappeId={etappeId}
      orte={orte}
      sichtbar={sichtbar}
      ebene={ebene}
      naht={anwendungsNaht()}
    />
  )
}

export function GetYourGuidePruefFlaeche({
  reise,
  angeforderteTagId,
  naht,
  etappeId,
  orte,
  sichtbar,
}: Props & { naht: GetYourGuideNaht }) {
  const wirksam = naht.herkunft === 'pruefung' ? naht : anwendungsNaht()
  return (
    <Flaeche
      reise={reise}
      angeforderteTagId={angeforderteTagId}
      etappeId={etappeId}
      orte={orte}
      sichtbar={sichtbar}
      naht={wirksam}
    />
  )
}
