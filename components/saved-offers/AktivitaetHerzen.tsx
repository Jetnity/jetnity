'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { removeSavedOffer, savedOffersList, saveManualOffer } from '@/lib/saved-offers/actions'
import { gemerkteAktivitaeten } from '@/lib/saved-offers/aktivitaet'
import { safeOfferUrl } from '@/lib/saved-offers/contract'
import Merkherz from './Merkherz'

type Fehler = { text: string; anmeldung: boolean }
type Stand = { laedt: boolean; ids: Readonly<Record<string, string>>; fehler: Fehler | null }
type Herzen = Stand & {
  ziel: string | null
  anfordern: () => void
  setzen: (url: string, id: string | null) => void
}

const Kontext = createContext<Herzen | null>(null)

/**
 * Merkstand der Aktivitätskarten in Organisieren. Gelesen wird erst, wenn eine Karte mit Herz
 * erscheint. Ausserhalb dieses Rahmens zeigt `AktivitaetHerz` nichts.
 */
export default function AktivitaetHerzen({ ziel, children }: { ziel: string | null; children: ReactNode }) {
  const [stand, setStand] = useState<Stand>({ laedt: true, ids: {}, fehler: null })
  const [gebraucht, setGebraucht] = useState(false)
  const lauf = useRef(0)
  const anfordern = useCallback(() => setGebraucht(true), [])
  const setzen = useCallback((url: string, id: string | null) => {
    // Eine noch laufende Lesung kennt diese Änderung nicht und darf sie nicht überschreiben.
    lauf.current += 1
    setStand(bisher => {
      const ids = { ...bisher.ids }
      if (id) ids[url] = id
      else delete ids[url]
      return { laedt: false, ids, fehler: null }
    })
  }, [])

  useEffect(() => {
    if (!gebraucht) return
    const lesen = async () => {
      const diese = ++lauf.current
      let neu: Stand
      try {
        const ergebnis = await savedOffersList()
        neu = ergebnis.ok
          ? { laedt: false, ids: gemerkteAktivitaeten(ergebnis.value), fehler: null }
          : { laedt: false, ids: {}, fehler: { text: ergebnis.message, anmeldung: Boolean(ergebnis.anmeldung) } }
      } catch {
        neu = { laedt: false, ids: {}, fehler: { text: 'Der Merkstand konnte nicht geladen werden.', anmeldung: false } }
      }
      if (diese === lauf.current) setStand(neu)
    }
    void lesen()
    const sichtbar = () => { if (document.visibilityState === 'visible') void lesen() }
    document.addEventListener('visibilitychange', sichtbar)
    return () => {
      lauf.current += 1
      document.removeEventListener('visibilitychange', sichtbar)
    }
  }, [gebraucht])

  const wert = useMemo(() => ({ ...stand, ziel, anfordern, setzen }), [stand, ziel, anfordern, setzen])
  return <Kontext.Provider value={wert}>{children}</Kontext.Provider>
}

export function AktivitaetHerz({ url, titel }: { url: string; titel: string }) {
  const herzen = useContext(Kontext)
  const sicher = safeOfferUrl(url)
  const [beschaeftigt, setBeschaeftigt] = useState(false)
  const [meldung, setMeldung] = useState<Fehler | null>(null)
  const anfordern = sicher ? herzen?.anfordern : undefined
  useEffect(() => { anfordern?.() }, [anfordern])
  if (!herzen || !sicher) return null
  const id = herzen.ids[sicher]

  const umschalten = async () => {
    if (herzen.fehler) {
      setMeldung(herzen.fehler)
      return
    }
    setBeschaeftigt(true)
    setMeldung(null)
    try {
      if (id) {
        const ergebnis = await removeSavedOffer(id)
        if (ergebnis.ok) herzen.setzen(sicher, null)
        setMeldung({ text: ergebnis.ok ? 'Aus deiner Merkliste entfernt.' : ergebnis.message, anmeldung: false })
      } else {
        const ergebnis = await saveManualOffer({
          category: 'activity', title: titel.trim().slice(0, 200), url: sicher, destination: herzen.ziel,
          starts_on: null, ends_on: null, starts_at: null, ends_at: null, start_timezone: null, end_timezone: null,
        })
        if (ergebnis.ok) herzen.setzen(sicher, ergebnis.value.id)
        setMeldung({ text: ergebnis.ok ? 'In deinem Konto gemerkt.' : ergebnis.message, anmeldung: false })
      }
    } catch {
      setMeldung({ text: 'Speichern konnte nicht bestätigt werden. Bitte prüfe deine Merkliste und versuche es bei Bedarf erneut.', anmeldung: false })
    } finally {
      setBeschaeftigt(false)
    }
  }

  return <>
    <Merkherz className="absolute right-3 top-3 z-[1]" titel={titel} gemerkt={herzen.laedt || herzen.fehler ? undefined : Boolean(id)}
      beschaeftigt={beschaeftigt || herzen.laedt} onClick={() => void umschalten()} />
    {meldung ? (
      <p role="status" className="px-4 pt-3 pr-16 text-xs leading-5 text-ink-700">
        {meldung.text}{' '}
        {meldung.anmeldung
          ? <Link className="underline" href="/login?next=%2Faccount%2Fmerkliste">Zur Anmeldung</Link>
          : <Link className="underline" href="/account/merkliste">Merkliste öffnen</Link>}
      </p>
    ) : null}
  </>
}
