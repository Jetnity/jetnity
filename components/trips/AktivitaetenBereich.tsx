'use client'

// components/trips/AktivitaetenBereich.tsx
//
// Aktivitäten nach bestätigtem Reiseziel. Die Fläche lädt das sichtbare Ziel
// von selbst. Ein Reisetag ist eine spätere Einordnung, keine Voraussetzung.
// Die Übernahme schreibt nur auf einen Tag dieser Etappe.

import * as React from 'react'

import type { ActivityOptionSichtbar, ActivitySucheAntwort } from '@/lib/activities/client-sicht'
import { gespeicherteEtappeAnzeigen } from '@/lib/places/titel-name'
import { activitySucheFehlerAntwort, activitySucheVomClient } from '@/lib/activities/client-anfrage'
import { ACTIVITY_ABDECKUNGSHINWEIS } from '@/lib/activities/domain'
import { activitySucheEingabeAusReise } from '@/lib/activities/tageskontext'
import {
  activitySuchKontextSchluessel,
  leeresUebernahmeRegister,
  activityOptionFuerUebernahme,
  optionInhaltSchluessel,
  optionSchreibIdentitaet,
  suchAntwortAnwenden,
  suchDispatch,
  suchKontextWechseln,
  suchLaufStart,
  uebernahmeAbschliessen,
  uebernahmeBeanspruchen,
  uebernahmeDarfSenden,
  uebernahmeErgebnisLesen,
  uebernahmeHinweisBezeichnung,
  uebernahmeHinweisSetzen,
  uebernahmeHinweisText,
  uebernahmeHinweisTexte,
  uebernahmeOperationSchluessel,
  uebernahmeUnbestaetigtFreigeben,
  type SuchLauf,
  type UebernahmeErfassung,
  type UebernahmeRegister,
} from '@/lib/activities/suchlebenszyklus'
import { aktivitaetsZieleWaehlen, type AktivitaetsTagEntscheidung, type AktivitaetsZielStatus } from '@/lib/activities/zielauswahl'
import AktivitaetKarte from '@/components/trips/AktivitaetKarte'
import Tageswetter from '@/components/trips/wetter/Tageswetter'
import ViatorPruefung from '@/components/trips/ViatorPruefung'
import GetYourGuideAktivitaeten from '@/components/trips/GetYourGuideAktivitaeten'
import { ExterneAngeboteHinweis } from '@/components/trips/LeistungsStatus'
import AktivitaetenWidgetFreigabe, { useAktivitaetenSuche } from '@/components/trips/AktivitaetenWidgetFreigabe'
import ViatorWidgetAktivitaeten from '@/components/trips/ViatorWidgetAktivitaeten'
import { istOrtId, type Ort } from '@/lib/places/domain'
import { ortBestaetigen } from '@/lib/places/aktionen'
import { ORGANISIEREN_EINGABE_KLASSE, ORGANISIEREN_FLAECHE_KLASSE, ORGANISIEREN_PRIMAR_KLASSE, ORGANISIEREN_SEKUNDAER_KLASSE } from '@/lib/trips/organize-premium-experience-6'
import { cn } from '@/lib/utils'
import type { Trip, TripDay, TripStage } from '@/types/trips'
import { Ladeplatzhalter } from '@/components/ui/ladeplatzhalter'

const kurzesDatum = new Intl.DateTimeFormat('de-CH', {
  day: '2-digit',
  month: 'short',
  timeZone: 'UTC',
})

const NETZ_MELDUNG = 'Die Aktivitätsanfrage ist gerade nicht erreichbar.'

export function nativeAktivitaetsAnzeige(status: string | null, hatTag = true): { label: string; abdeckung: boolean } {
  if (status === null) return { label: hatTag ? 'Für diesen Tag suchen' : 'Für dieses Ziel suchen', abdeckung: false }
  if (status === 'unavailable') return { label: 'Suche erneut prüfen', abdeckung: false }
  return { label: 'Erneut suchen', abdeckung: true }
}

const MELDUNG = 'mt-3 rounded-control bg-muted px-4 py-3 text-body text-foreground'

/** Ein Satz je Zustand des Ziels. «bereit» braucht keinen. */
const ZIEL_SATZ: Partial<Record<AktivitaetsZielStatus, (ort: string, mitKennung: boolean) => string>> = {
  land: (ort) => `${ort} ist ein Land. Du siehst deshalb Ideen für das ganze Land.`,
  ausstehend: () => 'Dein Ziel wird geprüft …',
  // Ein Ort mit Kennung, der sich gerade nicht bestätigen lässt, ist ein Ausfall und keine Aufgabe für die Person.
  unbestaetigt: (ort, mitKennung) => mitKennung
    ? `Für ${ort} sind hier gerade keine Angebote verfügbar.`
    : 'Wähle dieses Ziel unter «Reise ändern» aus den Ortsvorschlägen, dann erscheinen hier Angebote.',
  widerspruch: () => 'Die Ortsangaben zu diesem Ziel passen nicht zusammen. Deshalb gibt es hier keine Angebote.',
  nicht_unterstuetzt: (ort) => `Für ${ort} kann Jetnity keine Angebote zeigen. Bei den Anbietern selbst kann es trotzdem welche geben.`,
}

function alsDatum(wert: string) {
  return new Date(`${wert}T00:00:00Z`)
}

function tagTitel(tag: TripDay): string {
  if (tag.title) return tag.title
  if (tag.dayDate) return kurzesDatum.format(alsDatum(tag.dayDate))
  return `Tag ${tag.dayIndex}`
}

function besuchsLabel(name: string, tage: readonly { dayDate: string | null }[]): string {
  const daten = tage.flatMap((tag) => (tag.dayDate ? [kurzesDatum.format(alsDatum(tag.dayDate))] : []))
  if (daten.length === 0) return name
  if (daten.length === 1) return `${name} · ${daten[0]}`
  return `${name} · ${daten[0]}–${daten[daten.length - 1]}`
}

function istAbbruch(fehler: unknown): boolean {
  return (
    (fehler instanceof DOMException && fehler.name === 'AbortError') ||
    (fehler instanceof Error && fehler.name === 'AbortError')
  )
}

function ortIdsAus(reise: Trip): string[] {
  const ids: string[] = []
  const gesehen = new Set<string>()
  const folge = [...reise.stages].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
  for (const etappe of folge) {
    if (!etappe.placeId || !istOrtId(etappe.placeId) || gesehen.has(etappe.placeId)) continue
    gesehen.add(etappe.placeId)
    ids.push(etappe.placeId)
  }
  return ids
}

function BeobachteteKarte({
  reise, option,
  verweis,
  laeuft,
  onUebernehmen,
  onPruefen,
  onUebernahmeBeobachten,
}: {
  reise: Trip
  option: ActivityOptionSichtbar
  verweis?: { productUrl: string } | null
  laeuft: boolean
  onUebernehmen?: () => void
  onPruefen?: () => void
  onUebernahmeBeobachten?: (aufnahme: { id: string; ausloesen: () => void }) => void
}) {
  React.useEffect(() => {
    if (!onUebernehmen || !onUebernahmeBeobachten) return
    onUebernahmeBeobachten({ id: option.id, ausloesen: onUebernehmen })
  })
  return <AktivitaetKarte reise={reise} option={option} verweis={verweis} laeuft={laeuft} onUebernehmen={onUebernehmen} onPruefen={onPruefen} />
}

type Lokal = {
  etappeId: string | null
  tag: AktivitaetsTagEntscheidung
}

export default function AktivitaetenBereich({
  reise,
  organisierenEtappe,
  tagId: gesteuerteTagId,
  onTagWechseln,
  onUebernehmen,
  onUebernahmeBeobachten,
  sichtbar = true,
  bestaetigteOrte,
}: {
  reise: Trip
  organisierenEtappe?: string
  /** Gemeinsame Tagesauswahl mit dem Plan, wenn der Arbeitsbereich sie setzt. */
  tagId?: string
  onTagWechseln?: (id: string) => void
  onUebernehmen?: (
    etappe: TripStage,
    tag: TripDay,
    option: ActivityOptionSichtbar,
  ) => Promise<string | null>
  /** Nur der Audit merkt sich daraus eine bereits gerenderte Aktion. */
  onUebernahmeBeobachten?: (aufnahme: { id: string; ausloesen: () => void }) => void
  /** Die Fläche ist eingeblendet. Eine verdeckte Fläche lädt nichts. */
  sichtbar?: boolean
  /**
   * Abgeschlossene kanonische Orte. Fehlt das Prop, liest die Fläche sie selbst.
   * null heisst: die Lesung läuft noch.
   */
  bestaetigteOrte?: ReadonlyMap<string, Ort | null> | null
}) {
  const ortSchluessel = ortIdsAus(reise).join('|')
  const [geladeneOrte, setGeladeneOrte] = React.useState<ReadonlyMap<string, Ort | null> | null>(null)
  const orte = bestaetigteOrte !== undefined ? bestaetigteOrte : geladeneOrte

  React.useEffect(() => {
    if (bestaetigteOrte !== undefined) return
    const ids = ortSchluessel ? ortSchluessel.split('|') : []
    if (ids.length === 0) {
      setGeladeneOrte(new Map())
      return
    }
    let lebend = true
    setGeladeneOrte(null)
    void (async () => {
      const map = new Map<string, Ort | null>()
      for (const id of ids) {
        if (!lebend) return
        try {
          const ergebnis = await ortBestaetigen(id, 'ziel')
          map.set(id, ergebnis.ok && ergebnis.wert.id === id ? ergebnis.wert : null)
        } catch {
          map.set(id, null)
        }
        if (!lebend) return
      }
      if (lebend) setGeladeneOrte(map)
    })()
    return () => {
      lebend = false
    }
  }, [bestaetigteOrte, ortSchluessel])

  const [eigeneTagId, setEigeneTagId] = React.useState(reise.days[0]?.id ?? '')
  const [lokal, setLokal] = React.useState<Lokal | null>(null)
  const [reiseStand, setReiseStand] = React.useState(reise.id)
  if (reiseStand !== reise.id) {
    setReiseStand(reise.id)
    setLokal(null)
    setEigeneTagId(reise.days[0]?.id ?? '')
  }

  React.useEffect(() => {
    setLokal((bisher) => {
      if (!bisher || bisher.tag.art !== 'tag') return bisher
      if (gesteuerteTagId && bisher.tag.tagId !== gesteuerteTagId) return null
      return bisher
    })
  }, [gesteuerteTagId])

  const wirksamerTagId = gesteuerteTagId ?? eigeneTagId
  const wahl = aktivitaetsZieleWaehlen({
    etappen: reise.stages,
    tage: reise.days,
    tagId: wirksamerTagId || null,
    gewaehlteEtappeId: organisierenEtappe ?? lokal?.etappeId ?? null,
    tagEntscheidung: lokal?.tag ?? { art: 'automatisch' },
    orte,
  })
  const gewaehlt = wahl.gewaehlt
  const etappe = gewaehlt ? reise.stages.find((eintrag) => eintrag.id === gewaehlt.stageId) ?? null : null
  const adoptTag = wahl.tagFilter
    ? reise.days.find((eintrag) => eintrag.id === wahl.tagFilter?.id && eintrag.stageId === gewaehlt?.stageId) ?? null
    : null

  const eingabe = (() => {
    if (!etappe || !gewaehlt || gewaehlt.status !== 'bereit' || !gewaehlt.kanonischerName) return null
    return activitySucheEingabeAusReise(
      reise,
      {
        ...etappe,
        name: gewaehlt.kanonischerName,
        placeId: gewaehlt.placeId,
        countryCode: gewaehlt.countryCode,
      },
      adoptTag,
    )
  })()
  const anfrageSchluessel = eingabe ? JSON.stringify(eingabe) : ''
  const kontext = activitySuchKontextSchluessel({
    tripId: reise.id,
    stageId: etappe?.id ?? null,
    dayId: adoptTag?.id ?? null,
    anfrageSchluessel,
  })

  const [lauf, setLauf] = React.useState<SuchLauf>(() => suchLaufStart(kontext))
  const angezeigt = lauf.kontext === kontext ? lauf : suchKontextWechseln(lauf, kontext)
  if (lauf.kontext !== kontext) setLauf(angezeigt)

  const laufRef = React.useRef(angezeigt)
  const abortRef = React.useRef<AbortController | null>(null)
  React.useLayoutEffect(() => {
    laufRef.current = angezeigt
  }, [angezeigt])

  const [viatorWahl, setViatorWahl] = React.useState<{ kontext: string; code: string } | null>(null)
  const viatorCode = viatorWahl?.kontext === kontext ? viatorWahl.code : null
  const [register, setRegister] = React.useState<UebernahmeRegister>(leeresUebernahmeRegister)
  const registerRef = React.useRef(register)
  const seqRef = React.useRef(0)
  const [hinweise, setHinweise] = React.useState<
    Record<string, { text: string; bezeichnung: string; seq: number; tripId: string; stageId: string; dayId: string }>
  >({})

  const antwortSetzen = (erwartet: { epoche: number; generation: number }, antwort: ActivitySucheAntwort) => {
    setLauf((stand) => {
      const next = suchAntwortAnwenden(stand, erwartet, antwort)
      laufRef.current = next
      return next
    })
  }

  const starten = React.useCallback(() => {
    if (!eingabe || !etappe) return
    const entscheid = suchDispatch(laufRef.current)
    if (!entscheid.angenommen) return
    setViatorWahl(null)
    laufRef.current = entscheid.lauf
    setLauf(entscheid.lauf)
    abortRef.current?.abort()
    const steuerung = new AbortController()
    abortRef.current = steuerung
    const erwartet = { epoche: entscheid.epoche, generation: entscheid.generation }
    void activitySucheVomClient(eingabe, { signal: steuerung.signal })
      .then((json) => {
        if (abortRef.current !== steuerung) return
        antwortSetzen(erwartet, json)
      })
      .catch((fehler: unknown) => {
        if (istAbbruch(fehler) || abortRef.current !== steuerung) return
        antwortSetzen(erwartet, activitySucheFehlerAntwort(NETZ_MELDUNG))
      })
  }, [eingabe, etappe])

  React.useEffect(() => {
    return () => {
      abortRef.current?.abort()
      abortRef.current = null
    }
  }, [])

  const uebernehmen = (option: ActivityOptionSichtbar, erfasst: UebernahmeErfassung) => {
    if (!onUebernehmen || !etappe || !adoptTag) return
    const stand = laufRef.current
    const inhalte =
      stand.phase === 'fertig' && stand.antwort
        ? stand.antwort.options.map((eintrag) => optionInhaltSchluessel(eintrag))
        : []
    if (
      !uebernahmeDarfSenden(erfasst, {
        epoche: stand.epoche,
        generation: stand.generation,
        inhalte,
      })
    ) {
      return
    }
    const schluessel = uebernahmeOperationSchluessel(erfasst)
    const anspruch = uebernahmeBeanspruchen(registerRef.current, schluessel)
    if (!anspruch.ok) return
    registerRef.current = anspruch.register
    setRegister(anspruch.register)
    const seq = ++seqRef.current
    const etappeFest = etappe
    const tagFest = adoptTag
    void (async () => {
      let wert: unknown = undefined
      try {
        wert = await onUebernehmen(etappeFest, tagFest, activityOptionFuerUebernahme(option))
      } catch {
        wert = undefined
      } finally {
        const ausgang = uebernahmeErgebnisLesen(wert)
        const frei = uebernahmeAbschliessen(
          registerRef.current,
          schluessel,
          ausgang.art === 'gemeldet' ? 'angenommen' : 'unbestaetigt',
        )
        registerRef.current = frei
        setRegister(frei)
      }
      const text = uebernahmeHinweisText(uebernahmeErgebnisLesen(wert))
      setHinweise((bisher) =>
        uebernahmeHinweisSetzen(bisher, schluessel, {
          text,
          bezeichnung: uebernahmeHinweisBezeichnung(option),
          seq,
          tripId: erfasst.tripId,
          stageId: erfasst.stageId,
          dayId: erfasst.dayId,
        }),
      )
    })()
  }

  const uebernahmeFreigeben = (schluessel: string) => {
    const frei = uebernahmeUnbestaetigtFreigeben(registerRef.current, schluessel)
    if (frei === registerRef.current) return
    registerRef.current = frei
    setRegister(frei)
  }

  const zielSetzen = (stageId: string) => {
    setLokal({ etappeId: stageId, tag: { art: 'kein-datum' } })
    setViatorWahl(null)
  }

  const tagSetzen = (tagId: string) => {
    if (!tagId) {
      setLokal({ etappeId: gewaehlt?.stageId ?? null, tag: { art: 'kein-datum' } })
      return
    }
    const tag = reise.days.find((eintrag) => eintrag.id === tagId) ?? null
    const etappeId =
      tag?.stageId && reise.stages.some((eintrag) => eintrag.id === tag.stageId)
        ? tag.stageId
        : gewaehlt?.stageId ?? null
    setLokal({ etappeId, tag: { art: 'tag', tagId } })
    if (tag?.stageId && etappeId === tag.stageId) {
      if (onTagWechseln) onTagWechseln(tagId)
      else setEigeneTagId(tagId)
    }
    setViatorWahl(null)
  }

  const organisieren = organisierenEtappe !== undefined
  const { suche, erlaubt: widgetsErlaubt, neu } = useAktivitaetenSuche(reise.id, gewaehlt?.stageId)
  const antwort = angezeigt.phase === 'fertig' ? angezeigt.antwort : null
  const suchLaeuft = angezeigt.phase === 'loading'
  const zustand = antwort?.status
  const kartenSichtbar = zustand === 'ok' || zustand === 'partial'
  const anzeige = nativeAktivitaetsAnzeige(antwort ? (zustand ?? null) : null, Boolean(adoptTag))
  const kannSuchen = Boolean(eingabe && etappe && gewaehlt?.status === 'bereit')

  // In «Organisieren» hat «Suchen» diese Fläche geöffnet. Ein zweiter Knopf für dieselbe Suche wäre ein leerer Schritt.
  const sofortSuchen = organisieren && sichtbar && kannSuchen && angezeigt.phase === 'idle'
  React.useEffect(() => {
    if (sofortSuchen) starten()
  }, [sofortSuchen, starten])

  const selectTag =
    lokal?.tag.art === 'kein-datum' ? '' : lokal?.tag.art === 'tag' ? lokal.tag.tagId : wahl.tagFilter?.id ?? ''
  const kartenSchluessel =
    suchLaeuft || antwort
      ? kartenSichtbar
        ? (antwort?.options ?? []).map((option) =>
            uebernahmeOperationSchluessel({
              tripId: reise.id,
              stageId: etappe?.id ?? '',
              dayId: adoptTag?.id ?? '',
              schreibIdentitaet: optionSchreibIdentitaet(option, adoptTag?.dayDate ?? null),
            }),
          )
        : []
      : null
  const hinweisSicht =
    etappe && adoptTag
      ? uebernahmeHinweisTexte(hinweise, {
          tripId: reise.id,
          stageId: etappe.id,
          dayId: adoptTag.id,
          karten: kartenSchluessel,
        })
      : { allgemein: [], jeKarte: {} }
  const tageDerEtappe = gewaehlt ? reise.days.filter((tag) => tag.stageId === gewaehlt.stageId) : []
  const ort = gewaehlt ? gespeicherteEtappeAnzeigen(gewaehlt) : null
  const zielSatz = gewaehlt ? ZIEL_SATZ[gewaehlt.status]?.(ort ?? 'dieses Ziel', Boolean(etappe?.placeId)) : 'Diese Reise hat noch kein Ziel.'
  // Weder eingebettete Anbieter noch die eigene Suche liefern etwas: ein Satz statt mehrerer leerer Blöcke.
  const nichtsVerfuegbar = organisieren && !widgetsErlaubt && zustand === 'unavailable'
  const eigeneSuche = organisieren ? suchLaeuft || Boolean(antwort && zustand !== 'unavailable') : kannSuchen || suchLaeuft || Boolean(antwort)
  const Titel = organisieren ? 'h3' : 'h2'
  const Untertitel = organisieren ? 'h4' : 'h3'
  const tagesfeld = (id: string, tage: readonly TripDay[]) => (
    <label className="grid min-w-0 content-start gap-1.5 text-sm font-semibold text-foreground" htmlFor={id}>
      Reisetag
      <select id={id} value={selectTag} onChange={(event) => tagSetzen(event.target.value)} className={ORGANISIEREN_EINGABE_KLASSE}>
        <option value="">Datum später wählen</option>
        {tage.map((eintrag) => <option key={eintrag.id} value={eintrag.id}>{tagTitel(eintrag)}</option>)}
      </select>
    </label>
  )

  return (
    <section
      aria-label="Aktivitäten"
      data-organisieren-flaeche="suche"
      data-aktivitaet-ziel={gewaehlt?.stageId ?? ''}
      data-aktivitaet-ziel-status={gewaehlt?.status ?? 'keine'}
      data-aktivitaet-ziel-name={gewaehlt?.name ?? ''}
      data-aktivitaet-tag={wahl.tagFilter?.id ?? ''}
      data-aktivitaet-suche={sichtbar ? angezeigt.phase : 'verdeckt'}
      className={organisieren ? 'min-w-0 max-w-full' : `${ORGANISIEREN_FLAECHE_KLASSE} min-w-0 max-w-full`}
    >
      <Titel className="text-title text-foreground [overflow-wrap:anywhere]">
        {ort ? `Aktivitäten in ${ort}` : 'Aktivitäten'}
      </Titel>
      {!organisieren && wahl.datumOffen && ort ? (
        <p className="mt-1 text-body text-muted-foreground">Ideen für {ort} · Datum später wählen</p>
      ) : null}
      {zielSatz ? <p aria-busy={gewaehlt?.status === 'ausstehend' || undefined} className="mt-1 max-w-prose text-body text-muted-foreground">{zielSatz}</p> : null}
      {nichtsVerfuegbar ? (
        <p role="status" className="mt-1 max-w-prose text-body text-muted-foreground">Für {ort} sind hier gerade keine Angebote verfügbar.</p>
      ) : null}

      {!organisieren && wahl.ziele.length > 0 ? (
        <div className="mt-5 grid min-w-0 gap-4 sm:grid-cols-2">
          <label className="grid min-w-0 content-start gap-1.5 text-sm font-semibold text-foreground" htmlFor="activity-destination-select">
            Ziel
            <select id="activity-destination-select" value={gewaehlt?.stageId ?? ''} onChange={(event) => zielSetzen(event.target.value)} className={ORGANISIEREN_EINGABE_KLASSE}>
              {wahl.ziele.map((ziel) => (
                <option key={ziel.stageId} value={ziel.stageId}>
                  {besuchsLabel(gespeicherteEtappeAnzeigen(ziel), ziel.tage)}
                </option>
              ))}
            </select>
          </label>
          {reise.days.length > 0 ? tagesfeld('activity-day-select', reise.days) : null}
        </div>
      ) : null}
      {!organisieren && (widgetsErlaubt || kartenSichtbar) ? <div className="mt-5"><ExterneAngeboteHinweis provision /></div> : null}
      {sichtbar && etappe && gewaehlt?.status === 'bereit' && <Tageswetter ort={etappe} datum={adoptTag?.dayDate ?? null} />}

      {gewaehlt?.status === 'bereit' || gewaehlt?.status === 'land' ? (
        <AktivitaetenWidgetFreigabe suche={suche} gesperrt={organisieren ? null : (
          <p className="mt-5 max-w-prose text-body text-muted-foreground">Die Angebote von GetYourGuide und Viator sind hier gerade nicht verfügbar.</p>
        )}>
          <div className={cn('mt-4 min-w-0 divide-y divide-border', organisieren && 'rounded-card border border-border bg-card px-4 sm:px-6')}>
            <ViatorWidgetAktivitaeten
              name={gewaehlt.kanonischerName}
              gesperrt={[reise.id, ...reise.stages.map((etappe) => etappe.id), ...reise.days.map((tag) => tag.id)]}
              sichtbar={sichtbar}
              ebene={Untertitel}
            />
            <GetYourGuideAktivitaeten
              key={reise.id}
              reise={reise}
              angeforderteTagId={null}
              etappeId={gewaehlt.stageId}
              orte={orte}
              sichtbar={sichtbar}
              ebene={Untertitel}
            />
          </div>
        </AktivitaetenWidgetFreigabe>
      ) : null}

      {eigeneSuche ? (
        <div className="mt-8 min-w-0">
          <Untertitel className="text-subtitle text-foreground">Direkt in deinen Reiseplan</Untertitel>
          {!antwort && !suchLaeuft ? <p className="mt-1 max-w-prose text-body text-muted-foreground">Diese Aktivitäten kannst du mit einem Klick einplanen.</p> : null}
          {organisieren && kartenSichtbar && tageDerEtappe.length > 0 ? <div className="mt-4 max-w-xs">{tagesfeld('activity-plan-day', tageDerEtappe)}</div> : null}
          {kannSuchen && (!organisieren || (antwort && !kartenSichtbar)) ? (
            <button type="button" onClick={event => {
              if (!organisieren && event.isTrusted) neu()
              starten()
            }} disabled={suchLaeuft} className={`${organisieren ? ORGANISIEREN_SEKUNDAER_KLASSE : ORGANISIEREN_PRIMAR_KLASSE} mt-4`}>
              {anzeige.label}
            </button>
          ) : null}

          <div className="mt-4 min-w-0" aria-live="polite">
            {suchLaeuft && <Ladeplatzhalter sichtbar status={`Aktivitäten für ${ort ?? 'dieses Ziel'} werden geladen.`} />}
            {!suchLaeuft && antwort && (
              <div className="grid min-w-0 gap-4">
                {zustand !== 'ok' ? <p role="status" className="max-w-prose text-body text-foreground">{antwort.message}</p> : null}
                {kartenSichtbar && antwort.options.length > 0 && !adoptTag ? (
                  <p className="max-w-prose text-body text-muted-foreground">
                    {tageDerEtappe.length > 0
                      ? 'Wähle einen Reisetag in diesem Aufenthalt, dann kannst du einen Vorschlag einplanen.'
                      : 'Dieser Aufenthalt hat noch keine Reisetage. Verteile zuerst deine Tage, dann kannst du Vorschläge einplanen.'}
                  </p>
                ) : null}

                {kartenSichtbar && antwort.options.length > 0 && (
                  <ol className="grid min-w-0 gap-4 md:grid-cols-2">
                    {antwort.options.map((option) => {
                      const inhalt = optionInhaltSchluessel(option)
                      const erfasst: UebernahmeErfassung = {
                        tripId: reise.id,
                        stageId: etappe?.id ?? '',
                        dayId: adoptTag?.id ?? '',
                        epoche: angezeigt.epoche,
                        generation: angezeigt.generation ?? 0,
                        optionInhalt: inhalt,
                        schreibIdentitaet: optionSchreibIdentitaet(option, adoptTag?.dayDate ?? null),
                      }
                      const schluessel = uebernahmeOperationSchluessel(erfasst)
                      const gesperrt =
                        register.laufend.includes(schluessel) ||
                        register.angenommen.includes(schluessel) ||
                        register.unbestaetigt.includes(schluessel)
                      const ausloesen =
                        onUebernehmen && etappe && adoptTag ? () => uebernehmen(option, erfasst) : undefined
                      return (
                        <li key={`${angezeigt.generation ?? 0}:${inhalt}:${etappe?.id ?? ''}`} className="flex min-w-0 flex-col">
                          <BeobachteteKarte reise={reise}
                            option={option}
                            verweis={antwort.viatorVerweise?.find((eintrag) => eintrag.externalRef === option.externalRef) ?? null}
                            laeuft={gesperrt}
                            onUebernehmen={ausloesen}
                            onPruefen={
                              option.provider === 'viator'
                                ? () => setViatorWahl({ kontext, code: option.externalRef })
                                : undefined
                            }
                            onUebernahmeBeobachten={onUebernahmeBeobachten}
                          />
                          {hinweisSicht.jeKarte[schluessel] ? (
                            <p role="status" className={MELDUNG}>{hinweisSicht.jeKarte[schluessel]}</p>
                          ) : null}
                          {register.unbestaetigt.includes(schluessel) ? (
                            <button type="button" onClick={() => uebernahmeFreigeben(schluessel)} className={`${ORGANISIEREN_SEKUNDAER_KLASSE} mt-3`}>
                              Erneut anbieten
                            </button>
                          ) : null}
                        </li>
                      )
                    })}
                  </ol>
                )}

                {viatorCode ? (
                  <ViatorPruefung
                    key={`${kontext}:${viatorCode}`}
                    productCode={viatorCode}
                    dayDate={adoptTag?.dayDate ?? null}
                    gewuenschteWaehrung={reise.currency}
                  />
                ) : null}

                {anzeige.abdeckung ? (
                  <p className="max-w-prose text-meta text-muted-foreground">{antwort.coverageNote || ACTIVITY_ABDECKUNGSHINWEIS}</p>
                ) : null}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {hinweisSicht.allgemein.map((text) => (
        <p key={text} role="status" className={MELDUNG}>{text}</p>
      ))}
    </section>
  )
}
