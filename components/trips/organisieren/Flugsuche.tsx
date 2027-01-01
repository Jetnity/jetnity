'use client'

import { useRef, useState } from 'react'
import { flugKontext, flugWidgetOrigin } from '@/lib/providers/travelpayouts/suche'
import { eintragVorgabe, flugstrecken, flugVorauswahl, type OffenInReise } from '@/lib/trips/organisieren/offen'
import type { Trip } from '@/types/trips'
import Flugergebnisse, { type FlugSuchauftrag } from './fluege/Flugergebnisse'
import { Streckenwahl } from './fluege/Flugfelder'
import Flugvergleich, { type VergleichAngaben } from './fluege/Flugvergleich'
import { formularLesen, type Formularstand } from './fluege/formularstand'
import { useFlughafenwahl } from './fluege/useFlugfelder'
import SelbstEintragen from './SelbstEintragen'
import Suchabschnitt from './Suchabschnitt'

export default function Flugsuche(props: {
  reise: Trip
  offen: OffenInReise
  satz?: string | null
  /** Nur für die Vorschau ausserhalb der Reise; sonst gilt die Umgebung. */
  origin?: string
}) {
  return <Flugstreckensuche key={flugKontext(props.reise)} {...props} />
}

function Flugstreckensuche({ reise, offen, satz, origin = process.env.NEXT_PUBLIC_TRAVELPAYOUTS_FRAME_ORIGIN }: {
  reise: Trip
  offen: OffenInReise
  satz?: string | null
  origin?: string
}) {
  const strecken = flugstrecken(reise, offen)
  const [entwurf, setEntwurf] = useState<Formularstand | null>(() => formularLesen(reise.id, strecken))
  const [gewaehlt, setGewaehlt] = useState(() => entwurf?.strecke ?? flugVorauswahl(reise, offen))
  const strecke = strecken.find((s) => s.id === gewaehlt) ?? strecken[0]!
  const wahl = useFlughafenwahl()
  const [vergleich, setVergleich] = useState<VergleichAngaben>(entwurf?.angaben ?? { personen: { erwachsene: Math.max(1, reise.travellers), kinder: 0, babys: 0 }, kabine: 'economy' })
  const [suche, setSuche] = useState<{ auftrag: FlugSuchauftrag; lauf: number } | null>(null)
  const ergebnis = useRef<HTMLDivElement>(null)
  const sicherung = useRef<(() => boolean) | null>(null)
  const rahmen = flugWidgetOrigin(origin)
  return <>
    <Suchabschnitt titel="Flug suchen" satz={satz}>
      <Streckenwahl strecken={strecken} gewaehlt={strecke.id} waehlen={id => { if (id !== gewaehlt) setEntwurf(null); setGewaehlt(id) }} />
      <Flugvergleich key={strecke.id} entwurf={entwurf} reise={reise} origin={rahmen ?? ''} strecke={strecke} wahl={wahl} angaben={vergleich} setAngaben={setVergleich}
        sicherung={sicherung} aktuelleUrl={suche?.auftrag.url ?? null}
        onSuche={(auftrag) => {
          setSuche((alt) => ({ auftrag, lauf: (alt?.lauf ?? 0) + 1 }))
          requestAnimationFrame(() => {
            ergebnis.current?.scrollIntoView({
              behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
              block: 'start',
            })
            ergebnis.current?.focus({ preventScroll: true })
          })
        }} />
    </Suchabschnitt>
    {rahmen && suche ? (
      <div ref={ergebnis} className="min-w-0 max-w-full scroll-mt-24 overflow-x-clip outline-none" tabIndex={-1}>
        <Flugergebnisse key={`${suche.auftrag.url}:${suche.lauf}`} suche={suche.auftrag}
          formularSichern={() => sicherung.current?.() ?? false} />
      </div>
    ) : null}
    <SelbstEintragen kategorie="fluege" vorgabe={eintragVorgabe(reise, 'fluege', { datum: strecke.hin, von: strecke.von, nach: strecke.nach })} />
  </>
}
