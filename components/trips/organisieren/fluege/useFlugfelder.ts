'use client'

import { useId, useState } from 'react'
import type { FlughafenAuswahl } from '@/lib/airports/auswahl'
import type { Flugart } from '@/lib/trips/organisieren/booking-flug'
import { vorgeschlagenerFlughafen } from '@/lib/trips/organisieren/katalog'
import type { Flugende, Flugstrecke } from '@/lib/trips/organisieren/offen'
import { landDesFlugendes } from './landesflughaefen'
import { useFlughafenVorschlag } from './useFlughafenVorschlag'

/** Selbst gewählte Flughäfen je Ort der Reise. Bleiben beim Wechsel der Strecke erhalten. */
export type Flughafenwahl = { lesen: (ende: Flugende) => FlughafenAuswahl | undefined; merken: (ende: Flugende, wert: FlughafenAuswahl | null) => void }

const schluessel = (ende: Flugende) => ende.placeId ?? ende.name ?? ''

export function useFlughafenwahl(): Flughafenwahl {
  const [eigene, setEigene] = useState<Record<string, FlughafenAuswahl>>({})
  return {
    lesen: (ende) => schluessel(ende) ? eigene[schluessel(ende)] : undefined,
    merken: (ende, wert) => { if (wert && schluessel(ende)) setEigene((alt) => ({ ...alt, [schluessel(ende)]: wert })) },
  }
}

function useFlugende(ende: Flugende, wahl: Flughafenwahl) {
  const land = landDesFlugendes(ende)
  const [wert, setzen, hinweis, optionen] = useFlughafenVorschlag(
    wahl.lesen(ende) ?? (land ? null : vorgeschlagenerFlughafen(ende.placeId, ende.name, ende.etappe)),
    { placeId: ende.placeId, name: ende.anzeige, land },
  )
  return { wert, hinweis, setzen, optionen }
}

/**
 * Orte und Termine einer Flugstrecke, vorbelegt aus der Reise. Das Formular hängt mit `key` an der Strecke: Wer eine
 * andere wählt, beginnt mit deren Orten und Daten; Reisende und Klasse gehören der Suche und bleiben stehen.
 */
export function useFlugfelder(strecke: Flugstrecke, wahl: Flughafenwahl, geaendert: () => void) {
  const id = useId()
  const von = useFlugende(strecke.von, wahl)
  const nach = useFlugende(strecke.nach, wahl)
  const rueckflugAb = useFlugende(strecke.rueckflugAb, wahl)
  const [art, setArt] = useState<Flugart>(strecke.art)
  const [termine, setTermine] = useState({ hin: strecke.hin, rueck: strecke.rueck })
  const feld = (name: 'von' | 'nach' | 'rueckflugAb', label: string, ende: Flugende, stand: ReturnType<typeof useFlugende>) => ({
    id: `${id}-${name}`, label, wert: stand.wert, optionen: stand.optionen, hinweis: stand.hinweis,
    setzen: (wert: FlughafenAuswahl | null) => { stand.setzen(wert); wahl.merken(ende, wert); geaendert() },
  })
  return {
    art,
    ...termine,
    von: von.wert,
    nach: nach.wert,
    rueckflugAb: rueckflugAb.wert,
    felder: [
      feld('von', 'Von', strecke.von, von),
      feld('nach', 'Nach', strecke.nach, nach),
      ...(art === 'gabel' ? [feld('rueckflugAb', 'Rückflug ab', strecke.rueckflugAb, rueckflugAb)] : []),
    ],
    tauschen: () => { von.setzen(nach.wert); nach.setzen(von.wert); geaendert() },
    termineSetzen: (hin: string, rueck: string) => { setTermine({ hin, rueck }); geaendert() },
    /** Nur beim Hin- und Rückflug: Der Rückflug kann an einem anderen Ort starten. */
    andererRueckort: strecke.art === 'einfach' ? null : art === 'gabel',
    andererRueckortSetzen: (anders: boolean) => { setArt(anders ? 'gabel' : 'retour'); geaendert() },
  }
}

export type Flugfelder = ReturnType<typeof useFlugfelder>
