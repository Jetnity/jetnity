'use client'

import { useState } from 'react'
import { Search } from 'lucide-react'
import { FlughafenKartenknopf } from '@/components/trips/reisekarte/Reisekarte'
import { heutigesDatum } from '@/lib/account/naechste-reise'
import { flugStart } from '@/lib/providers/travelpayouts/rahmen'
import { flugVergleichUrl, type FlugVergleichEingabe } from '@/lib/providers/travelpayouts/suche'
import { datumMitJahr } from '@/lib/trips/datum-anzeige'
import type { Flugstrecke } from '@/lib/trips/organisieren/offen'
import { datumVerschieben } from '@/lib/trips/suchkalender'
import type { Trip } from '@/types/trips'
import Suchkalender from '../auswahl/Suchkalender'
import Suchleiste from '../suchleiste/Suchleiste'
import Fluggaeste, { type FluggaesteWert } from './Fluggaeste'
import { AndererRueckort, Flughafenhinweise, Flugorte } from './Flugfelder'
import type { FlugSuchauftrag } from './Flugergebnisse'
import { useFormularstand, type FormularSicherung, type Formularstand } from './formularstand'
import { useFlugfelder, type Flughafenwahl } from './useFlugfelder'

export type VergleichAngaben = { personen: FluggaesteWert; kabine: FlugVergleichEingabe['kabine'] }

const KABINEN = [
  { wert: 'economy', text: 'Economy' },
  { wert: 'business', text: 'Business' },
] as const satisfies readonly { wert: FlugVergleichEingabe['kabine']; text: string }[]

function kabineText(kabine: FlugVergleichEingabe['kabine']) {
  return KABINEN.find((eintrag) => eintrag.wert === kabine)?.text ?? ''
}

/** Flugsuche mit eigenem Anbieterrahmen: Die Angebote erscheinen unter dem Formular. */
export default function Flugvergleich({ entwurf, sicherung, reise, origin, strecke, wahl, angaben, setAngaben, onSuche, aktuelleUrl }: {
  entwurf: Formularstand | null
  sicherung: FormularSicherung
  reise: Trip
  origin: string
  strecke: Flugstrecke
  wahl: Flughafenwahl
  angaben: VergleichAngaben
  setAngaben: (angaben: VergleichAngaben) => void
  onSuche: (auftrag: FlugSuchauftrag) => void
  /** Adresse der gezeigten Angebote; `null`, solange es keine gibt. */
  aktuelleUrl: string | null
}) {
  const [fehler, setFehler] = useState('')
  const zuruecksetzen = () => setFehler('')
  const felder = useFlugfelder(strecke, wahl, zuruecksetzen, entwurf)
  const formular = useFormularstand(reise.id, strecke, felder, angaben, sicherung)
  const heute = heutigesDatum()
  const { personen, kabine } = angaben
  const summe = personen.erwachsene + personen.kinder + personen.babys
  const aktuell = flugVergleichUrl({
    art: felder.art,
    von: felder.von?.iata,
    nach: felder.nach?.iata,
    rueckflugAb: felder.rueckflugAb?.iata,
    hin: felder.hin,
    rueck: felder.rueck,
    erwachsene: personen.erwachsene,
    kinder: personen.kinder,
    babys: personen.babys,
    kabine,
  }, origin, heute)
  const geaendert = aktuelleUrl !== null && ('fehler' in aktuell || aktuell.url !== aktuelleUrl)
  return (
    <form
      ref={formular}
      className="org-form"
      onChange={zuruecksetzen}
      onSubmit={(event) => {
        event.preventDefault()
        if ('fehler' in aktuell) {
          setFehler(aktuell.fehler)
          return
        }
        setFehler('')
        onSuche({
          revision: flugStart(),
          url: aktuell.url,
          hin: `${felder.von?.iata} → ${felder.nach?.iata}`,
          rueck: felder.art === 'einfach' ? null : `${felder.art === 'gabel' ? felder.rueckflugAb?.iata : felder.nach?.iata} → ${felder.von?.iata}`,
          zeitraum: [datumMitJahr(felder.hin), felder.art === 'einfach' ? null : datumMitJahr(felder.rueck)].filter(Boolean).join(' – '),
          gaeste: `${summe} ${summe === 1 ? 'Person' : 'Personen'}`,
          kabine: kabineText(kabine),
        })
      }}
    >
      <Suchleiste
        anzahlOrte={felder.art === 'gabel' ? 3 : 2}
        tausch={{ label: 'Abflug und Ziel tauschen', onClick: felder.tauschen }}
        orte={<Flugorte felder={felder} texte={entwurf?.texte} />}
      >
        <Suchkalender start={felder.hin} ende={felder.rueck} startLabel={felder.art === 'einfach' ? 'Flugdatum' : 'Hinflug'} endeLabel="Rückflug"
          min={heute} max={datumVerschieben(heute, 330)} minTage={0} einzeln={felder.art === 'einfach'}
          setzen={felder.termineSetzen} />
        <Fluggaeste wert={personen} setzen={(v) => { setAngaben({ ...angaben, personen: v }); zuruecksetzen() }}
          kabine={kabine} setKabine={(v) => { setAngaben({ ...angaben, kabine: v }); zuruecksetzen() }}
          kabinen={KABINEN} />
        <button className="org-go" type="submit"><Search aria-hidden="true" /> {aktuelleUrl ? 'Aktualisieren' : 'Suchen'}</button>
      </Suchleiste>
      {felder.andererRueckort !== null ? <div className="org-sub"><AndererRueckort felder={felder} /></div> : null}
      <Flughafenhinweise felder={felder} />
      <FlughafenKartenknopf reise={reise} iata={felder.nach?.iata} />
      {geaendert ? <p role="status" className="mt-4 text-body text-foreground">Du hast die Suche geändert. Mit «Aktualisieren» lädst du passende Angebote.</p> : null}
      {fehler && <p role="alert">{fehler}</p>}
    </form>
  )
}
