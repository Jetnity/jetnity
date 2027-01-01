'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { kalendertagNummer } from '@/lib/trips/datum-anzeige'
import { planpunktFormularSchema, type PlanpunktFormular } from '@/lib/trips/schema'
import type { Trip } from '@/types/trips'

const NICHT_GESPEICHERT = 'Das hat nicht geklappt. Deine Eingabe ist noch da. Bitte versuche es erneut.'

/**
 * «Ort hinzufügen» an einem Reisetag: welcher Tag offen ist, was eingetippt wurde und ob
 * gerade gespeichert wird.
 *
 * Zwei Zusagen gelten hier für jeden Weg, ob eigener Ort oder Idee: Solange ein Vorgang
 * läuft, beginnt kein zweiter, auch nicht durch einen Doppelklick im selben Augenblick. Und
 * was eingetippt ist, bleibt stehen, bis es gespeichert ist. Ein neuer Versuch mit demselben
 * Namen trägt dieselbe Kennung: War der erste doch angekommen, entsteht kein zweiter Eintrag.
 */
export function useOrtHinzufuegen({ reise, anlegen, onGespeichert }: {
  reise: Trip
  /** Der bestehende Speicherweg des Plans. `null` heisst gespeichert. */
  anlegen: (tagId: string, eingabe: PlanpunktFormular) => Promise<string | null>
  onGespeichert: (tagId: string) => void
}) {
  const [stand, setStand] = useState<{ tagId: string; ort: string } | null>(null)
  const [entwuerfe, setEntwuerfe] = useState<Record<string, string>>({})
  const [laeuft, setLaeuft] = useState<string | null>(null)
  const [fehler, setFehler] = useState('')
  const sperre = useRef(false)
  const versuch = useRef<{ schluessel: string; clientRef: string } | null>(null)
  const reiseId = useRef(reise.id)
  useEffect(() => { reiseId.current = reise.id }, [reise.id])

  const oeffnen = (tagId: string, ort: string) => {
    if (sperre.current) return
    setFehler('')
    setStand({ tagId, ort })
  }
  const schliessen = () => {
    if (sperre.current) return
    setFehler('')
    setStand(null)
  }
  const zuruecksetzen = useCallback(() => {
    setStand(null)
    setEntwuerfe({})
    setLaeuft(null)
    setFehler('')
  }, [])
  const setText = (text: string) => {
    if (!stand || sperre.current) return
    setFehler('')
    setEntwuerfe((bisher) => ({ ...bisher, [stand.tagId]: text }))
  }

  /** `idee` heisst: Der Name kommt aus einem Vorschlag, der eigene Text bleibt unberührt. */
  const eintragen = async (titel: string, idee = false) => {
    if (!stand || sperre.current) return
    const { tagId } = stand
    const tag = reise.days.find((kandidat) => kandidat.id === tagId)
    if (!tag) return setFehler('Dieser Tag ist nicht mehr in der Reise.')
    if (!titel.trim()) return setFehler('Gib einen Ort ein.')
    const schluessel = JSON.stringify([reise.id, tagId, titel.trim()])
    if (versuch.current?.schluessel !== schluessel) versuch.current = { schluessel, clientRef: crypto.randomUUID() }
    const geprueft = planpunktFormularSchema.safeParse({
      kind: 'activity', title: titel, startsOn: kalendertagNummer(tag.dayDate) === null ? null : tag.dayDate, endsOn: null, endsAt: null,
      clientRef: versuch.current.clientRef,
    })
    if (!geprueft.success) return setFehler(geprueft.error.issues[0]?.message ?? 'Bitte prüfe deine Eingabe.')
    sperre.current = true
    setLaeuft(titel)
    setFehler('')
    let meldung: string | null
    try {
      meldung = await anlegen(tagId, geprueft.data)
    } catch {
      meldung = NICHT_GESPEICHERT
    }
    sperre.current = false
    if (reiseId.current !== reise.id) return
    setLaeuft(null)
    if (meldung) return setFehler(meldung)
    versuch.current = null
    if (!idee) setEntwuerfe((bisher) => ({ ...bisher, [tagId]: '' }))
    setStand(null)
    onGespeichert(tagId)
  }

  return {
    stand, laeuft, fehler,
    text: stand ? entwuerfe[stand.tagId] ?? '' : '',
    /** Etwas ginge verloren, wenn der Plan jetzt verschwände. */
    offen: laeuft !== null || Object.values(entwuerfe).some((text) => text.trim() !== ''),
    oeffnen, schliessen, zuruecksetzen, setText, eintragen,
  }
}
