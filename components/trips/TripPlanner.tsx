'use client'

// components/trips/TripPlanner.tsx
//
// Das Formular, aus dem eine Reise entsteht.
//
// Es hat zwei Ausgänge, und der Unterschied ist die Ablage, nicht das Formular:
//
//   · Ohne Konto entsteht die Reise im `localStorage`. Genau eine – die
//     Produktregel steht in `lib/trips/gastspeicher.ts` und wird dort
//     durchgesetzt, nicht hier.
//   · Mit Konto entsteht sie in der Datenbank, über `public.reise_anlegen()`.
//
// Beide Wege schicken dieselbe geprüfte Eingabe. Die Prüfung selbst liegt in
// `lib/trips/schema.ts`: Dieselben Bedingungen gelten im Browser, in der Server
// Action und in der Datenbank, und formuliert sind sie einmal.
//
// `clientRef` entsteht beim ersten Absenden und bleibt, bis das Formular
// verlassen wird. Dadurch ist ein zweiter Anlauf nach einem Netzwerkabbruch
// derselbe Vorgang und keine zweite Reise. Ein abgelehnter Aufruf ersetzt
// die Kennung nicht.
//
// Solange der Versuch läuft, bleibt der abgeschickte Entwurf stehen. Ein
// schon an das Konto gesendeter Aufruf wird nicht als abgebrochen behandelt.

import * as React from 'react'
import type { Route } from 'next'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, ChevronDown, ChevronUp, Plus, X } from 'lucide-react'

import './planen/planen.css'

import OrtSuche from '@/components/places/OrtSuche'
import Suchkalender from '@/components/trips/organisieren/auswahl/Suchkalender'
import PersonenFeld from '@/components/trips/planen/PersonenFeld'
import { Feld, FELD_EINGABE, FeldFehler, FormularZusammenfassung } from '@/components/ui/feld'
import {
  FORMULAR_ZUSAMMENFASSUNG,
  REISE_FORMULAR_FELDER,
  erstesFehlerfeld,
  feldFehlerId,
  feldfehlerLoeschen,
  reiseFormularPruefen,
  zusaetzlicheZielePruefen,
  zusaetzlichesZielFeld,
  type Feldfehler,
  type ReiseFormularFeld,
} from '@/lib/formular/feldfehler'
import { feldInSichtNehmen } from '@/lib/formular/sicht'
import { reiseorteBestaetigen } from '@/lib/places/aktionen'
import { type OrtAuswahl } from '@/lib/places/auswahl'
import { ORT_MELDUNG } from '@/lib/places/pruefen'
import {
  tripPlannerPrimaerMitWeiteremTauschen,
  tripPlannerRouteVorbelegen,
} from '@/lib/places/route-einstieg'
import TripStageDayAllocation, {
  type TageszuordnungAnspruch,
} from '@/components/trips/TripStageDayAllocation'
import { reiseAnlegen, reiseCreateSitzungsstandLesen } from '@/lib/trips/aktionen'
import { createDayPositions, tageszuordnungAngleichen } from '@/lib/trips/create-day-assignment'
import { ZEITRAUM_ZU_LANG, REISEDAUER_MAXIMUM, reisetageBauen, zeitraumIstZuLang } from '@/lib/trips/tage'
import {
  CREATE_PERSISTENZ_INTERESSEN,
  CREATE_PERSISTENZ_TEMPO,
  gastCreateGateMeldung,
  gastCreateJetztPruefen,
  reiseCreateSchreibziel,
  REISE_CREATE_SITZUNG_UNKLAR,
  wunschAusIdee,
  wunschHinweise,
} from '@/lib/trips/create-entry'
import {
  GastreiseBelegtOhneKennungFehler,
  GastreiseBestehtFehler,
  GastreiseUnbrauchbarFehler,
  GastspeicherUnlesbarFehler,
  SpeicherFehler,
  gastreiseAnlegen,
  kennungErzeugen,
} from '@/lib/trips/gastspeicher'
import { GRENZEN, neueReiseSchema } from '@/lib/trips/schema'
import { usePlanningCreationLifecycle } from '@/components/trips/usePlanningCreationLifecycle'
import { usePlanenMitnahme } from '@/components/trips/PlanenEinstiegNavigation'

const TRANSPORT =
  'Die Reise konnte gerade nicht erstellt werden. Deine Angaben bleiben hier. Bitte versuche es erneut.'

/** Auch ein unterbrochener Server-Action-Transport ist unbekannt, nie Gast. */
async function frischeCreateSitzungLesen() {
  try {
    return await reiseCreateSitzungsstandLesen()
  } catch {
    return 'unbekannt' as const
  }
}

type ZusaetzlichesZiel = {
  key: string
  ort: OrtAuswahl | null
  text: string
}

type TripPlannerProps = {
  nurLokal?: boolean
  /** Kommt aus der Server-Komponente: `auth.getUser()` auf dem Server, nicht geraten. */
  angemeldet: boolean
  initialDestination?: string
  initialDestinationId?: string
  initialDestinationDescription?: string
  initialDestinationAnzeige?: string
  initialIdea?: string
  initialWeitereZiele?: OrtAuswahl[]
}

const MELDUNG_LINK = 'inline-flex min-h-11 items-center font-semibold underline decoration-border decoration-2 underline-offset-4'

const ZIEL_AKTION =
  'inline-flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30'

function Planungsgruppe({
  id,
  titel,
  children,
}: {
  id: string
  titel: string
  children: React.ReactNode
}) {
  return (
    <section aria-labelledby={id} className="grid min-w-0 max-w-full gap-4 p-5 sm:grid-cols-[9.5rem_minmax(0,1fr)] sm:gap-5 sm:px-5 sm:py-4">
      <h2 id={id} className="min-w-0 text-subtitle text-foreground">
        {titel}
      </h2>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4">{children}</div>
    </section>
  )
}

/** Der Ortsname, wie ihn die Person im Feld liest; gespeichert wird weiterhin der Katalogname. */
const ortSichtbar = (ort: OrtAuswahl | null, text: string, ersatz = 'Reiseziel') => ort?.anzeige?.trim() || ort?.name || text || ersatz

function heuteIso() {
  const jetzt = new Date()
  const lokal = new Date(jetzt.getTime() - jetzt.getTimezoneOffset() * 60_000)
  return lokal.toISOString().slice(0, 10)
}

export default function TripPlanner({
  nurLokal = false,
  angemeldet,
  initialDestination = '',
  initialDestinationId = '',
  initialDestinationDescription,
  initialDestinationAnzeige,
  initialIdea = '',
  initialWeitereZiele = [],
}: TripPlannerProps) {
  const router = useRouter()
  const lifecycle = usePlanningCreationLifecycle()
  const { laeuft } = lifecycle
  const handoff = tripPlannerRouteVorbelegen({
    destinationId: initialDestinationId,
    destination: initialDestination,
    destinationAnzeige: initialDestinationAnzeige,
    weitereZiele: initialWeitereZiele,
  })
  const [primaerKey, setPrimaerKey] = React.useState(handoff.primaerKey)
  const [destination, setDestination] = React.useState(handoff.primaer?.name ?? initialDestination)
  const [destinationOrt, setDestinationOrt] = React.useState<OrtAuswahl | null>(handoff.primaer ? { ...handoff.primaer, description: initialDestinationDescription } : null)
  const [zusaetzlicheZiele, setZusaetzlicheZiele] = React.useState<ZusaetzlichesZiel[]>(
    handoff.weitere.map((ziel) => ({ key: ziel.key, ort: ziel.ort, text: ziel.text })),
  )
  const [origin, setOrigin] = React.useState('')
  const [originOrt, setOriginOrt] = React.useState<OrtAuswahl | null>(null)
  const [startDate, setStartDate] = React.useState('')
  const [endDate, setEndDate] = React.useState('')
  const [travellers, setTravellers] = React.useState<number | ''>(2)
  const [budget, setBudget] = React.useState('')
  const [travelWish, setTravelWish] = React.useState(initialIdea)
  const [mehrOffen, setMehrOffen] = React.useState(Boolean(initialIdea))
  const mitnahme = usePlanenMitnahme()
  const [mitnahmeStand, setMitnahmeStand] = React.useState<{ nr: number; text: string | null; gekuerzt: boolean }>({
    nr: 0,
    text: null,
    gekuerzt: false,
  })
  if (mitnahme && mitnahme.nr !== mitnahmeStand.nr) {
    const uebernahme = laeuft
      ? null
      : wunschAusIdee({
          wunsch: travelWish,
          zuletztUebernommen: mitnahmeStand.text,
          idee: mitnahme.text,
          maximum: GRENZEN.reisewunsch,
        })
    setMitnahmeStand(
      uebernahme
        ? { nr: mitnahme.nr, text: uebernahme.wunsch, gekuerzt: uebernahme.gekuerzt }
        : { ...mitnahmeStand, nr: mitnahme.nr },
    )
    if (uebernahme) {
      setTravelWish(uebernahme.wunsch)
      setMehrOffen(true)
    }
  }
  const wunschAusIdeeHinweis =
    mitnahmeStand.text !== null && travelWish === mitnahmeStand.text
      ? `${mitnahmeStand.gekuerzt ? `Die ersten ${GRENZEN.reisewunsch} Zeichen deines Textes` : 'Dein Text'} aus «Jetnity Pro» ${mitnahmeStand.gekuerzt ? 'stehen' : 'steht'} jetzt unter «Wünsche». Ziele, Daten und Reisende trägst du hier selbst ein.`
      : ''
  const hinweise = wunschHinweise(travelWish)
  const [zuordnungAktiv, setZuordnungAktiv] = React.useState(false)
  const [zuordnung, setZuordnung] = React.useState<TageszuordnungAnspruch[]>([])
  const [zuordnungHinweis, setZuordnungHinweis] = React.useState('')
  const [meldung, setMeldung] = React.useState('')
  const [feldfehler, setFeldfehler] = React.useState<Feldfehler<string>>({})
  const [bestehendeReise, setBestehendeReise] = React.useState('')
  const felder = React.useRef<Partial<Record<ReiseFormularFeld, HTMLInputElement | HTMLButtonElement | null>>>({})
  const zusaetzlicheFelder = React.useRef<Record<string, HTMLInputElement | null>>({})
  const anvisiert = React.useRef<string | null>(null)
  const naechsterExtraKey = React.useRef(handoff.weitere.length + 1)
  const fokusNachTausch = React.useRef<'primaer-runter' | 'extra-hoch' | null>(null)
  const primaerRunter = React.useRef<HTMLButtonElement>(null)
  const extraHoch = React.useRef<HTMLButtonElement>(null)

  // Bleibt über einen erneuten Anlauf hinweg gleich. Das ist der ganze Zweck:
  // dieselbe Kennung, dieselbe Reise.
  const clientRef = React.useRef('')

  const zuordnungZiele = React.useMemo(() => {
    const liste: { key: string; position: number; label: string }[] = []
    if (destinationOrt) liste.push({ key: primaerKey, position: 1, label: ortSichtbar(destinationOrt, '') })
    for (const ziel of zusaetzlicheZiele) {
      if (!ziel.ort) continue
      liste.push({ key: ziel.key, position: liste.length + 1, label: ortSichtbar(ziel.ort, '') })
    }
    return liste
  }, [destinationOrt, primaerKey, zusaetzlicheZiele])
  const zuordnungSchluessel = zuordnungZiele.map((ziel) => ziel.key).join('\u0000')
  const abgleichSignatur = `${zuordnungSchluessel}\u0001${startDate}\u0001${endDate}`
  const [geseheneSignatur, setGeseheneSignatur] = React.useState(abgleichSignatur)
  if (geseheneSignatur !== abgleichSignatur) {
    setGeseheneSignatur(abgleichSignatur)
    if (zuordnungZiele.length < 2) {
      if (zuordnung.length > 0) setZuordnung([])
      if (zuordnungAktiv) setZuordnungAktiv(false)
      if (zuordnungHinweis) setZuordnungHinweis('')
    } else {
      const angeglichen = tageszuordnungAngleichen({
        claims: zuordnung,
        occurrenceKeys: zuordnungZiele.map((ziel) => ziel.key),
        startDate,
        endDate,
      })
      if (angeglichen.hinweis) setZuordnungHinweis(angeglichen.hinweis)
      if (JSON.stringify(angeglichen.claims) !== JSON.stringify(zuordnung)) {
        setZuordnung(angeglichen.claims)
      }
    }
  }

  const zeitraumZuLang = Boolean(startDate && endDate && startDate <= endDate && zeitraumIstZuLang(startDate, endDate))

  const zuordnungStand = React.useMemo(() => {
    const tage =
      startDate && endDate && startDate <= endDate && !zeitraumIstZuLang(startDate, endDate)
        ? reisetageBauen(startDate, endDate)
        : []
    const leer = {
      zugeordnet: 0,
      ohneZiel: tage.length,
      reisetage: tage.length,
      fehler: '',
      focusId: null as string | null,
      claims: null as { occurrence: number; startDate: string; endDate: string }[] | null,
    }
    // Ein noch nicht ausgefüllter Reisekalender zeigt keinen vorzeitigen
    // Zuordnungsfehler. Beim Speichern prüft das strenge Reiseschema separat.
    if (!zuordnungAktiv || zuordnungZiele.length < 2 || tage.length === 0) return leer
    const unvollstaendig = zuordnung.find((eintrag) => (eintrag.startDate === '') !== (eintrag.endDate === ''))
    if (unvollstaendig) {
      return {
        ...leer,
        fehler: 'Bitte gib für die Tageszuordnung beide Daten an.',
        focusId: `zuordnung-${unvollstaendig.occurrenceKey}-${unvollstaendig.startDate === '' ? 'von' : 'bis'}`,
      }
    }
    const claims = zuordnung.flatMap((eintrag) => {
      if (!eintrag.startDate || !eintrag.endDate) return []
      const ziel = zuordnungZiele.find((kandidat) => kandidat.key === eintrag.occurrenceKey)
      return ziel ? [{ occurrence: ziel.position, startDate: eintrag.startDate, endDate: eintrag.endDate }] : []
    })
    const pruefung = createDayPositions({
      stageCount: zuordnungZiele.length,
      startDate,
      endDate,
      allocation: { claims },
    })
    if (!pruefung.ok) {
      const ziel = zuordnungZiele.find((eintrag) => eintrag.position === pruefung.focusOccurrence)
      return {
        ...leer,
        fehler: pruefung.message,
        focusId: ziel ? `zuordnung-${ziel.key}-von` : 'zuordnung-aktiv',
      }
    }
    return {
      zugeordnet: pruefung.assigned,
      ohneZiel: pruefung.unassigned,
      reisetage: tage.length,
      fehler: '',
      focusId: null,
      claims,
    }
  }, [zuordnungAktiv, zuordnung, zuordnungZiele, startDate, endDate])

  React.useEffect(() => {
    if (!anvisiert.current) return
    const feld = anvisiert.current
    anvisiert.current = null
    if (feld.startsWith('zuordnung-')) {
      const knoten = document.getElementById(feld)
      if (knoten instanceof HTMLElement) feldInSichtNehmen(knoten)
      return
    }
    if (feld.startsWith('zusaetzlichesZiel-')) {
      feldInSichtNehmen(zusaetzlicheFelder.current[feld])
      return
    }
    feldInSichtNehmen(felder.current[feld as ReiseFormularFeld])
  }, [feldfehler])

  React.useLayoutEffect(() => {
    const ziel = fokusNachTausch.current
    if (!ziel) return
    fokusNachTausch.current = null
    if (ziel === 'primaer-runter') feldInSichtNehmen(primaerRunter.current)
    if (ziel === 'extra-hoch') feldInSichtNehmen(extraHoch.current)
  }, [primaerKey, destination, destinationOrt, zusaetzlicheZiele])

  const feldKorrigieren = (feld: string) => {
    setFeldfehler((bisher) => feldfehlerLoeschen(bisher, feld))
  }

  const extraHinzufuegen = () => {
    if (lifecycle.gesperrt()) return
    // Ein zweites Ziel ohne erstes gibt es nicht: Der Knopf führt zum leeren ersten Feld.
    if (!destinationOrt) {
      anvisiert.current = 'destination'
      setFeldfehler((bisher) => ({ ...bisher, destination: ORT_MELDUNG.zielFehlt }))
      return
    }
    if (zusaetzlicheZiele.length >= GRENZEN.etappenJeReise - 1) return
    const key = String(naechsterExtraKey.current)
    naechsterExtraKey.current += 1
    setZusaetzlicheZiele((bisher) => [...bisher, { key, ort: null, text: '' }])
  }

  const extraEntfernen = (key: string) => {
    if (lifecycle.gesperrt()) return
    setZusaetzlicheZiele((bisher) => bisher.filter((ziel) => ziel.key !== key))
    setFeldfehler((bisher) => feldfehlerLoeschen(bisher, zusaetzlichesZielFeld(key)))
    delete zusaetzlicheFelder.current[zusaetzlichesZielFeld(key)]
  }

  const extraNachOben = (index: number, fokus: 'mitgenommen' | 'zurueckgelassen' = 'mitgenommen') => {
    if (lifecycle.gesperrt()) return
    if (index === 0) {
      const extra = zusaetzlicheZiele[0]
      if (!extra) return
      const stand = tripPlannerPrimaerMitWeiteremTauschen(
        {
          primaerKey,
          primaerOrt: destinationOrt,
          primaerText: destination,
          weitere: zusaetzlicheZiele,
        },
        0,
      )
      setPrimaerKey(stand.primaerKey)
      setDestinationOrt(stand.primaerOrt)
      setDestination(stand.primaerText)
      setZusaetzlicheZiele(stand.weitere)
      setFeldfehler((bisher) => {
        const extraFeld = zusaetzlichesZielFeld(extra.key)
        const neuesExtra = stand.weitere[0]
        const naechste: Feldfehler<string> = { ...bisher }
        const destFehler = naechste.destination
        const extraFehler = naechste[extraFeld]
        delete naechste.destination
        delete naechste[extraFeld]
        if (extraFehler && !stand.primaerOrt) naechste.destination = extraFehler
        if (destFehler && neuesExtra) naechste[zusaetzlichesZielFeld(neuesExtra.key)] = destFehler
        if (stand.primaerOrt) delete naechste.destination
        return naechste
      })
      fokusNachTausch.current = fokus === 'mitgenommen' ? 'primaer-runter' : 'extra-hoch'
      return
    }
    setZusaetzlicheZiele((bisher) => {
      const naechste = [...bisher]
      const aktuell = naechste[index]
      naechste[index] = naechste[index - 1]
      naechste[index - 1] = aktuell
      return naechste
    })
  }

  const extraNachUnten = (index: number) => {
    if (lifecycle.gesperrt()) return
    if (index < 0 || index >= zusaetzlicheZiele.length - 1) return
    setZusaetzlicheZiele((bisher) => {
      const naechste = [...bisher]
      const aktuell = naechste[index]
      naechste[index] = naechste[index + 1]
      naechste[index + 1] = aktuell
      return naechste
    })
  }

  const primaerNachUnten = () => {
    extraNachOben(0, 'zurueckgelassen')
  }

  /** Das nächste Ziel rückt an die erste Stelle; das bisherige fällt weg. */
  const primaerEntfernen = () => {
    if (lifecycle.gesperrt()) return
    const naechstes = zusaetzlicheZiele[0]
    if (!naechstes) return
    setPrimaerKey(naechstes.key)
    setDestinationOrt(naechstes.ort)
    setDestination(naechstes.text)
    setZusaetzlicheZiele((bisher) => bisher.slice(1))
    setFeldfehler((bisher) => {
      const feld = zusaetzlichesZielFeld(naechstes.key)
      const fehler = bisher[feld]
      const ohne = feldfehlerLoeschen(feldfehlerLoeschen(bisher, feld), 'destination')
      return fehler ? { ...ohne, destination: fehler } : ohne
    })
  }

  const absenden = async (ereignis: React.FormEvent<HTMLFormElement>) => {
    ereignis.preventDefault()
    if (nurLokal || lifecycle.gesperrt()) return

    const gate = gastCreateJetztPruefen(angemeldet)
    if (!gate.erlaubt) {
      // Der Render kann noch Gast zeigen, obwohl die Anmeldung inzwischen
      // auf einem anderen Tab abgeschlossen wurde. Nur die frische Server-
      // Sitzung darf ein bestehendes Gast-Gate für ein Konto übergehen.
      const schreibziel = reiseCreateSchreibziel(angemeldet, await frischeCreateSitzungLesen())
      if (schreibziel !== 'konto') {
        setBestehendeReise(schreibziel === 'gast' && gate.grund === 'besteht' ? gate.bestehendeId : '')
        setMeldung(schreibziel === 'blockiert' ? REISE_CREATE_SITZUNG_UNKLAR : gastCreateGateMeldung(gate))
        return
      }
    }

    setMeldung('')
    setBestehendeReise('')

    if (!clientRef.current) clientRef.current = kennungErzeugen('trip')

    const sichtbar = reiseFormularPruefen({
      destination,
      destinationPlaceId: destinationOrt?.id,
      origin,
      originPlaceId: originOrt?.id,
      startDate,
      endDate,
      travellers,
      budget,
    })
    const extraFehler = zusaetzlicheZielePruefen(
      zusaetzlicheZiele.map((ziel) => ({
        key: ziel.key,
        text: ziel.text,
        placeId: ziel.ort?.id,
      })),
    )
    const sichtbarFehler: Feldfehler<string> = { ...sichtbar.fehler, ...extraFehler }
    const erstesExtra = zusaetzlicheZiele.find((ziel) => extraFehler[zusaetzlichesZielFeld(ziel.key)])
    // Reihenfolge der Felder auf der Seite: weitere Ziele stehen vor dem Abreiseort.
    const erstes = sichtbar.erstes === 'destination' || !erstesExtra
      ? sichtbar.erstes
      : zusaetzlichesZielFeld(erstesExtra.key)
    if (erstes) {
      anvisiert.current = erstes
      if (sichtbar.fehler.budget) setMehrOffen(true)
      setFeldfehler(sichtbarFehler)
      return
    }
    if (zeitraumZuLang) {
      anvisiert.current = 'endDate'
      setFeldfehler({ endDate: ZEITRAUM_ZU_LANG })
      return
    }
    if (zuordnungAktiv && zuordnungStand.fehler) {
      anvisiert.current = zuordnungStand.focusId
      setFeldfehler({ dayAllocation: zuordnungStand.fehler })
      return
    }
    setFeldfehler({})

    const geprueft = neueReiseSchema.safeParse({
      clientRef: clientRef.current,
      title: destinationOrt?.name ?? destination,
      destination: destinationOrt?.name ?? destination,
      destinationPlaceId: destinationOrt?.id,
      weitereDestinationPlaceIds: zusaetzlicheZiele.map((ziel) => ziel.ort?.id).filter((id): id is string => Boolean(id)),
      origin: originOrt?.name ?? origin,
      originPlaceId: originOrt?.id,
      startDate,
      endDate,
      travellers: typeof travellers === 'number' ? travellers : 1,
      currency: 'CHF',
      budgetAmount: budget === '' ? null : Number(budget),
      pace: CREATE_PERSISTENZ_TEMPO,
      interests: CREATE_PERSISTENZ_INTERESSEN,
      travelWish,
      ...(zuordnungAktiv && zuordnungStand.claims && zuordnungStand.claims.length > 0
        ? { dayAllocation: { claims: zuordnungStand.claims } }
        : {}),
    })

    if (!geprueft.success) {
      const rest: Feldfehler<string> = {}
      for (const issue of geprueft.error.issues) {
        const pfad = issue.path[0]
        if (pfad === 'startDate' || pfad === 'endDate' || pfad === 'travellers') rest[String(pfad)] = issue.message
        if (pfad === 'budgetAmount') rest.budget = issue.message
        if (pfad === 'destinationPlaceId' || pfad === 'destination') rest.destination = issue.message
        if (pfad === 'originPlaceId' || pfad === 'origin') rest.origin = issue.message
        if (pfad === 'weitereDestinationPlaceIds') {
          const index = typeof issue.path[1] === 'number' ? issue.path[1] : 0
          const extra = zusaetzlicheZiele[index]
          if (extra) rest[zusaetzlichesZielFeld(extra.key)] = issue.message
        }
        if (pfad === 'dayAllocation') rest.dayAllocation = issue.message
      }
      const extraKey = zusaetzlicheZiele
        .map((ziel) => zusaetzlichesZielFeld(ziel.key))
        .find((feld) => rest[feld])
      anvisiert.current =
        (rest.dayAllocation ? zuordnungStand.focusId ?? 'zuordnung-aktiv' : null) ??
        erstesFehlerfeld(rest, REISE_FORMULAR_FELDER) ??
        extraKey ??
        null
      if (rest.budget) setMehrOffen(true)
      setFeldfehler(rest)
      return
    }

    const vorNetz = gastCreateJetztPruefen(angemeldet)
    if (!vorNetz.erlaubt) {
      const schreibziel = reiseCreateSchreibziel(angemeldet, await frischeCreateSitzungLesen())
      if (schreibziel !== 'konto') {
        setBestehendeReise(schreibziel === 'gast' && vorNetz.grund === 'besteht' ? vorNetz.bestehendeId : '')
        setMeldung(schreibziel === 'blockiert' ? REISE_CREATE_SITZUNG_UNKLAR : gastCreateGateMeldung(vorNetz))
        return
      }
    }

    const lauf = lifecycle.beginnen()
    if (lauf === null) return
    const entwurf = geprueft.data

    try {
      const orte = await reiseorteBestaetigen({
        zielId: entwurf.destinationPlaceId,
        abreiseId: entwurf.originPlaceId,
        weitereZielIds: entwurf.weitereDestinationPlaceIds,
      })
      if (!lifecycle.aktuell(lauf)) return
      if (!orte.ok) {
        const extra =
          orte.feld === 'destination' && typeof orte.zielIndex === 'number' && orte.zielIndex > 0
            ? zusaetzlicheZiele[orte.zielIndex - 1]
            : null
        const amFeld: Feldfehler<string> = extra
          ? { [zusaetzlichesZielFeld(extra.key)]: orte.meldung }
          : orte.feld === 'origin' ||
              orte.meldung === ORT_MELDUNG.abreiseFehlt ||
              orte.meldung === ORT_MELDUNG.abreiseUnbekannt
            ? { origin: orte.meldung }
            : orte.feld === 'destination' ||
                orte.meldung === ORT_MELDUNG.zielFehlt ||
                orte.meldung === ORT_MELDUNG.zielUnbekannt
              ? { destination: orte.meldung }
              : {}
        if (Object.keys(amFeld).length > 0) {
          anvisiert.current = extra
            ? zusaetzlichesZielFeld(extra.key)
            : erstesFehlerfeld(amFeld, REISE_FORMULAR_FELDER)
          setFeldfehler(amFeld)
        } else {
          setMeldung(orte.meldung)
        }
        lifecycle.beenden(lauf)
        return
      }

      // Der beim ersten Render geprüfte Status ist nur eine Momentaufnahme.
      // Direkt vor JEDEM Write entscheidet die aktuelle Server-Session neu:
      // Konto gewinnt bei späterem Login; Auth-Fehler/Logout werden nicht
      // automatisch zum lokalen Gast-Write herabgestuft.
      const schreibziel = reiseCreateSchreibziel(angemeldet, await frischeCreateSitzungLesen())
      if (!lifecycle.aktuell(lauf)) return
      if (schreibziel === 'blockiert') {
        setMeldung(REISE_CREATE_SITZUNG_UNKLAR)
        lifecycle.beenden(lauf)
        return
      }
      if (schreibziel === 'gast') {
        const aktuell = gastCreateJetztPruefen(false)
        if (!aktuell.erlaubt) {
          setBestehendeReise(aktuell.grund === 'besteht' ? aktuell.bestehendeId : '')
          setMeldung(gastCreateGateMeldung(aktuell))
          lifecycle.beenden(lauf)
          return
        }
      }

      if (schreibziel === 'konto') {
        const ergebnis = await reiseAnlegen({
          ...entwurf,
          title: orte.ziel.name,
          destination: orte.ziel.name,
          destinationPlaceId: orte.ziel.id,
          weitereDestinationPlaceIds: orte.weitereZiele.map((ziel) => ziel.id),
          origin: orte.abreise.name,
          originPlaceId: orte.abreise.id,
        })
        // Der Konto-Aufruf ist bereits unterwegs. Diese Oberfläche kann ihn
        // nicht zurücknehmen; sie wendet nur noch ein lebendes Ergebnis an.
        if (!lifecycle.aktuell(lauf)) return
        if (!ergebnis.ok) {
          setMeldung(ergebnis.meldung)
          lifecycle.beenden(lauf)
          return
        }
        router.push(`/reisen/${ergebnis.wert}` as Route)
        return
      }

      if (!lifecycle.aktuell(lauf)) return
      try {
        const reise = gastreiseAnlegen(entwurf, orte)
        if (!lifecycle.aktuell(lauf)) return
        router.push(`/reisen/${reise.id}` as Route)
      } catch (fehler) {
        if (!lifecycle.aktuell(lauf)) return
        lifecycle.beenden(lauf)
        if (fehler instanceof GastreiseBestehtFehler) {
          setBestehendeReise(fehler.bestehendeId)
          setMeldung(fehler.message)
          return
        }
        if (
          fehler instanceof GastreiseUnbrauchbarFehler ||
          fehler instanceof GastspeicherUnlesbarFehler ||
          fehler instanceof GastreiseBelegtOhneKennungFehler
        ) {
          setBestehendeReise('')
          setMeldung(fehler.message)
          return
        }

        // Auch der Speicherfehler bleibt hier stehen: Kein `router.push` in einen
        // Arbeitsbereich, dessen Reise nirgends liegt.
        if (fehler instanceof Error && fehler.message === ZEITRAUM_ZU_LANG) {
          anvisiert.current = 'endDate'
          setFeldfehler({ endDate: fehler.message })
          return
        }
        setMeldung(
          fehler instanceof SpeicherFehler
            ? fehler.message
            : 'Die Reise konnte auf diesem Gerät nicht gespeichert werden. Bitte prüfe den Browserspeicher.',
        )
      }
    } catch {
      if (!lifecycle.aktuell(lauf)) return
      setMeldung(TRANSPORT)
      lifecycle.beenden(lauf)
    }
  }

  const mehrereZiele = zusaetzlicheZiele.length > 0
  const mehrStand = [budget.trim() ? `CHF ${budget.trim()}` : null, travelWish.trim() ? 'Wünsche notiert' : null].filter(Boolean).join(' · ')

  return (
    <form
      noValidate
      aria-busy={laeuft}
      onSubmit={absenden}
      className="planen-formular min-w-0 max-w-full rounded-card border border-border bg-card"
    >
      {/* Der Live-Bereich bleibt im Formular. `sr-only` darf kein Kind von `divide-y` sein,
          sonst zeichnet die Abschnittstrennung einen Strich über «Wohin geht es?». */}
      <p role="status" data-wunsch-aus-idee={wunschAusIdeeHinweis ? 'true' : undefined} className={wunschAusIdeeHinweis ? 'border-b border-border p-5 text-body text-foreground sm:px-5 sm:py-4' : 'sr-only'}>
        {wunschAusIdeeHinweis}
      </p>

      <div className="divide-y divide-border">
      <Planungsgruppe id="planen-gruppe-route" titel="Wohin geht es?">
        <Feld
          id="feld-ziel"
          label={mehrereZiele ? '1. Reiseziel' : 'Reiseziel'}
          fehler={feldfehler.destination}
          aktionen={mehrereZiele ? (
            <>
              <button
                type="button"
                ref={primaerRunter}
                id="ziel-reihenfolge-1-runter"
                onClick={primaerNachUnten}
                disabled={laeuft}
                aria-label={`${ortSichtbar(destinationOrt, destination)}, Ziel 1, nach unten`}
                className={ZIEL_AKTION}
              >
                <ChevronDown className="h-5 w-5" aria-hidden="true" />
              </button>
              <button type="button" onClick={primaerEntfernen} disabled={laeuft} aria-label={`${ortSichtbar(destinationOrt, destination)}, Ziel 1, entfernen`} className={ZIEL_AKTION}>
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </>
          ) : null}
        >
          <OrtSuche
            key={primaerKey}
            rolle="ziel"
            variante="field"
            value={destinationOrt}
            initialText={destination}
            inputId="feld-ziel"
            disabled={laeuft || nurLokal}
            ungueltig={Boolean(feldfehler.destination)}
            describedBy={feldfehler.destination ? feldFehlerId('feld-ziel') : undefined}
            inputRef={(el) => {
              felder.current.destination = el
            }}
            onChange={(wert, roh) => {
              if (lifecycle.gesperrt()) return
              setDestinationOrt(wert)
              setDestination(wert?.name ?? roh)
              if (wert) feldKorrigieren('destination')
            }}
            placeholder="z. B. Japan"
            inputClassName={`${FELD_EINGABE} pr-10`}
          />
        </Feld>

        {zusaetzlicheZiele.map((ziel, index) => {
          const feld = zusaetzlichesZielFeld(ziel.key)
          const nummer = index + 2
          const name = ortSichtbar(ziel.ort, ziel.text)
          const fehler = feldfehler[feld]
          return (
            <Feld
              key={ziel.key}
              id={`feld-ziel-${ziel.key}`}
              label={`${nummer}. Reiseziel`}
              fehler={fehler}
              aktionen={
                <>
                  <button
                    type="button"
                    ref={index === 0 ? extraHoch : undefined}
                    id={index === 0 ? 'ziel-reihenfolge-2-hoch' : undefined}
                    onClick={() => extraNachOben(index)}
                    disabled={laeuft}
                    aria-label={`${name}, Ziel ${nummer}, nach oben`}
                    className={ZIEL_AKTION}
                  >
                    <ChevronUp className="h-5 w-5" aria-hidden="true" />
                  </button>
                  {index < zusaetzlicheZiele.length - 1 ? (
                    <button type="button" onClick={() => extraNachUnten(index)} disabled={laeuft} aria-label={`${name}, Ziel ${nummer}, nach unten`} className={ZIEL_AKTION}>
                      <ChevronDown className="h-5 w-5" aria-hidden="true" />
                    </button>
                  ) : null}
                  <button type="button" onClick={() => extraEntfernen(ziel.key)} disabled={laeuft} aria-label={`${name}, Ziel ${nummer}, entfernen`} className={ZIEL_AKTION}>
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                </>
              }
            >
              <OrtSuche
                key={ziel.key}
                rolle="ziel"
                variante="field"
                value={ziel.ort}
                initialText={ziel.text}
                inputId={`feld-ziel-${ziel.key}`}
                disabled={laeuft || nurLokal}
                ungueltig={Boolean(fehler)}
                describedBy={fehler ? feldFehlerId(`feld-ziel-${ziel.key}`) : undefined}
                inputRef={(el) => {
                  zusaetzlicheFelder.current[feld] = el
                }}
                onChange={(wert, roh) => {
                  if (lifecycle.gesperrt()) return
                  setZusaetzlicheZiele((bisher) =>
                    bisher.map((eintrag) =>
                      eintrag.key === ziel.key
                        ? { ...eintrag, ort: wert, text: wert?.name ?? roh }
                        : eintrag,
                    ),
                  )
                  if (wert) feldKorrigieren(feld)
                }}
                placeholder="z. B. Rom"
                inputClassName={`${FELD_EINGABE} pr-10`}
              />
            </Feld>
          )
        })}

        {zusaetzlicheZiele.length < GRENZEN.etappenJeReise - 1 ? (
          <button
            type="button"
            onClick={extraHinzufuegen}
            disabled={laeuft || nurLokal}
            className="-mt-1 inline-flex min-h-11 w-fit max-w-full items-center gap-2 rounded-full border border-input bg-card px-4 text-sm font-semibold text-foreground hover:bg-muted disabled:pointer-events-none disabled:opacity-50"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            Weiteres Ziel hinzufügen
          </button>
        ) : null}

        <Feld id="feld-abreiseort" label="Abreiseort" fehler={feldfehler.origin}>
          <OrtSuche
            rolle="abreise"
            variante="field"
            value={originOrt}
            inputId="feld-abreiseort"
            disabled={laeuft || nurLokal}
            ungueltig={Boolean(feldfehler.origin)}
            describedBy={feldfehler.origin ? feldFehlerId('feld-abreiseort') : undefined}
            inputRef={(el) => {
              felder.current.origin = el
            }}
            onChange={(wert, roh) => {
              if (lifecycle.gesperrt()) return
              setOriginOrt(wert)
              setOrigin(wert?.name ?? roh)
              if (wert) feldKorrigieren('origin')
            }}
            placeholder="z. B. Zürich"
            inputClassName={`${FELD_EINGABE} pr-10`}
          />
        </Feld>
      </Planungsgruppe>

      <Planungsgruppe id="planen-gruppe-zeitraum" titel="Wann reist du?">
        <div className="grid min-w-0 gap-2">
          <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,8.75rem),1fr))] gap-3 sm:gap-4">
            <Suchkalender start={startDate} ende={endDate} startLabel="Abreise" endeLabel="Rückreise"
              kontext="Deine Reise" min={heuteIso()} max="9999-12-31" minTage={0} maxTage={REISEDAUER_MAXIMUM}
              disabled={laeuft} startId="feld-start" endeId="feld-ende"
              startRef={el => { felder.current.startDate = el }} endeRef={el => { felder.current.endDate = el }}
              startFehler={Boolean(feldfehler.startDate)} endeFehler={Boolean(feldfehler.endDate || zeitraumZuLang)}
              startBeschrieben={feldfehler.startDate ? feldFehlerId('feld-start') : undefined}
              endeBeschrieben={feldfehler.endDate || zeitraumZuLang ? feldFehlerId('feld-ende') : undefined}
              setzen={(start, ende) => {
                if (lifecycle.gesperrt()) return
                setStartDate(start)
                setEndDate(ende)
                feldKorrigieren('startDate')
                feldKorrigieren('endDate')
              }} />
          </div>
          {feldfehler.startDate ? <FeldFehler id={feldFehlerId('feld-start')}>{feldfehler.startDate}</FeldFehler> : null}
          {feldfehler.endDate || zeitraumZuLang ? <FeldFehler id={feldFehlerId('feld-ende')}>{feldfehler.endDate || ZEITRAUM_ZU_LANG}</FeldFehler> : null}
          <p aria-live="polite" className={zuordnungStand.reisetage > 0 ? 'text-meta text-muted-foreground' : 'sr-only'}>
            {zuordnungStand.reisetage > 0 ? `${zuordnungStand.reisetage} ${zuordnungStand.reisetage === 1 ? 'Reisetag' : 'Reisetage'}` : ''}
          </p>
        </div>

        {zuordnungZiele.length >= 2 && zuordnungStand.reisetage > 0 ? (
          <TripStageDayAllocation
            ziele={zuordnungZiele}
            startDate={startDate}
            endDate={endDate}
            aktiv={zuordnungAktiv}
            ansprueche={zuordnung}
            zugeordnet={zuordnungStand.zugeordnet}
            ohneZiel={zuordnungStand.ohneZiel}
            reisetage={zuordnungStand.reisetage}
            fehler={feldfehler.dayAllocation || zuordnungStand.fehler}
            hinweis={zuordnungHinweis}
            disabled={laeuft}
            onAktiv={(wert) => {
              if (lifecycle.gesperrt()) return
              setZuordnungAktiv(wert)
              setFeldfehler((bisher) => feldfehlerLoeschen(bisher, 'dayAllocation'))
            }}
            onAnspruch={(key, teil) => {
              if (lifecycle.gesperrt()) return
              setZuordnung((bisher) => {
                const vorhanden = bisher.find((eintrag) => eintrag.occurrenceKey === key)
                const naechster = {
                  occurrenceKey: key,
                  startDate: teil.startDate ?? vorhanden?.startDate ?? '',
                  endDate: teil.endDate ?? vorhanden?.endDate ?? '',
                }
                const ohne = bisher.filter((eintrag) => eintrag.occurrenceKey !== key)
                if (!naechster.startDate && !naechster.endDate) return ohne
                return [...ohne, naechster]
              })
              setZuordnungHinweis('')
              setFeldfehler((bisher) => feldfehlerLoeschen(bisher, 'dayAllocation'))
            }}
            onZuruecksetzen={() => {
              if (lifecycle.gesperrt()) return
              setZuordnungAktiv(false)
              setZuordnung([])
              setZuordnungHinweis('')
              setFeldfehler((bisher) => feldfehlerLoeschen(bisher, 'dayAllocation'))
            }}
          />
        ) : null}
      </Planungsgruppe>

      <Planungsgruppe id="planen-gruppe-reisende" titel="Wer reist mit?">
        <PersonenFeld
          id="feld-reisende"
          wert={travellers}
          maximum={GRENZEN.reisende}
          fehler={feldfehler.travellers}
          disabled={laeuft}
          inputRef={(el) => {
            felder.current.travellers = el
          }}
          onChange={(wert) => {
            if (lifecycle.gesperrt()) return
            setTravellers(wert)
            if (wert !== '') feldKorrigieren('travellers')
          }}
        />
      </Planungsgruppe>

      <details open={mehrOffen} onToggle={(ereignis) => setMehrOffen(ereignis.currentTarget.open)} className="group min-w-0">
        <summary className="grid min-h-11 cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 rounded-card p-5 sm:px-5 sm:py-4 [&::-webkit-details-marker]:hidden">
          <h2 id="planen-gruppe-wuensche" className="text-subtitle text-foreground">Budget und Wünsche</h2>
          <ChevronDown className="row-span-2 h-5 w-5 text-muted-foreground group-open:rotate-180 motion-safe:transition-transform" aria-hidden="true" />
          <span className="text-meta text-muted-foreground [overflow-wrap:anywhere]">{mehrStand || 'Freiwillig'}</span>
        </summary>
        <div role="group" aria-labelledby="planen-gruppe-wuensche" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 px-5 pb-5 sm:pb-4 sm:pl-[12.5rem] sm:pr-5">
          <Feld id="feld-budget" label="Budget für die ganze Reise in CHF" fehler={feldfehler.budget} optional>
            <input
              id="feld-budget"
              ref={(el) => {
                felder.current.budget = el
              }}
              type="number"
              min={0}
              step={100}
              inputMode="numeric"
              value={budget}
              aria-invalid={Boolean(feldfehler.budget) || undefined}
              aria-describedby={feldfehler.budget ? feldFehlerId('feld-budget') : undefined}
              disabled={laeuft}
              onChange={(ereignis) => {
                if (lifecycle.gesperrt()) return
                setBudget(ereignis.target.value)
                feldKorrigieren('budget')
              }}
              placeholder="z. B. 3000"
              className={FELD_EINGABE}
            />
          </Feld>

          <div className="grid min-w-0 gap-2">
            <label htmlFor="feld-wuensche" className="text-sm font-medium text-foreground">
              Was ist dir wichtig? <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <textarea
              id="feld-wuensche"
              value={travelWish}
              disabled={laeuft}
              onChange={(ereignis) => {
                if (lifecycle.gesperrt()) return
                setTravelWish(ereignis.target.value)
              }}
              rows={3}
              maxLength={GRENZEN.reisewunsch}
              placeholder="Zum Beispiel: gutes Essen, wenig Hotelwechsel und zwei ruhige Tage am Meer"
              aria-describedby="wunsch-hinweis"
              className="block w-full min-w-0 max-w-full resize-y rounded-control border border-input bg-card px-3.5 py-3 text-base leading-6 text-foreground placeholder:text-muted-foreground disabled:opacity-60"
            />
            <p id="wunsch-hinweis" className="text-meta text-muted-foreground">Steht danach in deiner Reiseübersicht.</p>
            <div aria-live="polite" className="min-w-0">
              {hinweise.kinder || hinweise.paesse ? (
                <div data-wunsch-hinweise className="mt-1 grid min-w-0 gap-2 rounded-control bg-muted px-4 py-3 text-sm leading-6 text-foreground">
                  {hinweise.kinder ? (
                    <p data-wunsch-hinweis="kinder">
                      Kinder zählst du oben bei «Reisende» mit{travellers === 1 ? '; dort steht im Moment 1 Person' : ''}. Ihr Alter gibst du später bei der Suche an.
                    </p>
                  ) : null}
                  {hinweise.paesse ? (
                    <p data-wunsch-hinweis="paesse">
                      Pässe und Staatsangehörigkeiten trägst du nach dem Erstellen unter «Vorbereitung» für jede Person ein.
                    </p>
                  ) : null}
                  <p className="text-meta text-muted-foreground">Jetnity liest deinen Wunschtext dafür nicht automatisch aus.</p>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </details>

      <div className="grid min-w-0 gap-4 p-5 sm:px-5 sm:py-4">
        <FormularZusammenfassung
          sichtbar={Object.keys(feldfehler).length > 0}
          text={FORMULAR_ZUSAMMENFASSUNG}
          extra={
            meldung || bestehendeReise ? (
              <>
                {meldung ? <p>{meldung}</p> : null}
                {bestehendeReise ? (
                  <p className="flex flex-wrap gap-x-5">
                    <Link href={`/reisen/${bestehendeReise}` as Route} className={MELDUNG_LINK}>Reise öffnen</Link>
                    <Link href="/register" className={MELDUNG_LINK}>Konto erstellen</Link>
                  </p>
                ) : null}
              </>
            ) : null
          }
        />
        <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="min-w-0 text-meta text-muted-foreground">
            {nurLokal
              ? 'Speichern ist gerade nicht möglich.'
              : angemeldet
                ? 'Die Reise wird in deinem Konto gespeichert.'
                : 'Die Reise wird nur auf diesem Gerät gespeichert.'}
          </p>
          <button
            type="submit"
            disabled={laeuft || nurLokal}
            className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-60"
          >
            {laeuft ? 'Reise wird erstellt …' : 'Reise erstellen'}
            {!laeuft && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </div>
      </div>
    </form>
  )
}
