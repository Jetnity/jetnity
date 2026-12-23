'use client'

import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import Link from 'next/link'
import { removeSavedOffer, savedOffersList, saveManualOffer } from '@/lib/saved-offers/actions'
import { aktivitaetMerkliste, herzStand, MERKSTAND_ANFANG, type HerzMeldung } from '@/lib/saved-offers/aktivitaet'
import { safeOfferUrl } from '@/lib/saved-offers/contract'
import { cn } from '@/lib/utils'
import Merkherz from './Merkherz'

type Herzen = { ziel: string | null; liste: ReturnType<typeof aktivitaetMerkliste>; anfordern: () => void }

const Kontext = createContext<Herzen | null>(null)

/**
 * Merkstand der Aktivitätskarten in Organisieren. Gelesen wird erst, wenn eine Karte mit Herz
 * erscheint. Ausserhalb dieses Rahmens zeigt `AktivitaetHerz` nichts.
 */
export default function AktivitaetHerzen({ ziel, children }: { ziel: string | null; children: ReactNode }) {
  const [liste] = useState(() => aktivitaetMerkliste({ liste: savedOffersList, merken: saveManualOffer, entfernen: removeSavedOffer }))
  const [gebraucht, setGebraucht] = useState(false)

  useEffect(() => {
    if (!gebraucht) return
    void liste.lesen()
    const sichtbar = () => { if (document.visibilityState === 'visible') void liste.lesen() }
    document.addEventListener('visibilitychange', sichtbar)
    return () => document.removeEventListener('visibilitychange', sichtbar)
  }, [gebraucht, liste])

  const wert = useMemo(() => ({ ziel, liste, anfordern: () => setGebraucht(true) }), [ziel, liste])
  return <Kontext.Provider value={wert}>{children}</Kontext.Provider>
}

/** `hinweisAbstand`: Innenabstand der Meldung. Vorgabe für Karten ohne eigenen Rand; rechts bleibt das Herz frei. */
export function AktivitaetHerz({ url, titel, hinweisAbstand = 'px-4 pt-3 pr-16' }: { url: string; titel: string; hinweisAbstand?: string }) {
  const herzen = useContext(Kontext)
  const sicher = safeOfferUrl(url)
  return herzen && sicher ? <Herz herzen={herzen} url={sicher} titel={titel} hinweisAbstand={hinweisAbstand} /> : null
}

function Herz({ herzen: { ziel, liste, anfordern }, url, titel, hinweisAbstand }: { herzen: Herzen; url: string; titel: string; hinweisAbstand: string }) {
  const alles = useSyncExternalStore(liste.abonnieren, liste.stand, () => MERKSTAND_ANFANG)
  const [meldung, setMeldung] = useState<HerzMeldung | null>(null)
  useEffect(() => { anfordern() }, [anfordern])
  const stand = herzStand(alles, url)

  const umschalten = async () => {
    setMeldung(null)
    const antwort = await liste.umschalten({ url, titel, ziel })
    if (antwort) setMeldung(antwort)
  }

  return <>
    <Merkherz className="absolute right-3 top-3 z-[1]" titel={titel} geschuetzt={stand === 'geschuetzt'}
      gemerkt={stand === 'laedt' || stand === 'unbekannt' ? undefined : stand !== 'frei'}
      beschaeftigt={stand === 'laedt' || alles.laufend.has(url)} onClick={() => void umschalten()} />
    {meldung ? (
      <p role="status" className={cn(hinweisAbstand, 'text-xs leading-5 text-ink-700')}>
        {meldung.text}{' '}
        {meldung.anmeldung
          ? <Link className="underline" href="/login?next=%2Faccount%2Fmerkliste">Zur Anmeldung</Link>
          : <Link className="underline" href="/account/merkliste">Merkliste öffnen</Link>}
      </p>
    ) : null}
  </>
}
