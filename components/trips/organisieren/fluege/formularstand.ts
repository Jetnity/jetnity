import { useImperativeHandle, useLayoutEffect, useRef, type RefObject } from 'react'
import type { FlughafenAuswahl } from '@/lib/airports/auswahl'
import type { Flugstrecke } from '@/lib/trips/organisieren/offen'
import type { VergleichAngaben } from './Flugvergleich'
import type { Flugfelder } from './useFlugfelder'

export type Formularstand = Pick<Flugstrecke, 'art' | 'hin' | 'rueck'> & {
  von: FlughafenAuswahl | null
  nach: FlughafenAuswahl | null
  rueckflugAb: FlughafenAuswahl | null
  strecke: string
  angaben: VergleichAngaben
  texte: string[]
}

const key = 'jetnity:flugformular:1'
const frist = 120_000

function gueltig(daten: Formularstand, strecken: Flugstrecke[]) {
  const strecke = strecken.find(s => s.id === daten.strecke)
  const ort = (wert: FlughafenAuswahl | null) => wert === null || (
    typeof wert.iata === 'string' && /^[A-Z]{3}$/.test(wert.iata)
    && typeof wert.name === 'string' && wert.name.length <= 256)
  const datum = (wert: string) => typeof wert === 'string' && /^(?:\d{4}-\d{2}-\d{2})?$/.test(wert)
  const { kabine, personen } = daten.angaben
  const { erwachsene, kinder, babys } = personen
  return strecke && (strecke.art === 'einfach' ? daten.art === 'einfach' : ['retour', 'gabel'].includes(daten.art))
    && ort(daten.von) && ort(daten.nach) && ort(daten.rueckflugAb)
    && Array.isArray(daten.texte) && daten.texte.length <= 3
    && daten.texte.every(text => typeof text === 'string' && text.length <= 256)
    && datum(daten.hin) && datum(daten.rueck) && (kabine === 'economy' || kabine === 'business')
    && [erwachsene, kinder, babys].every(n => Number.isInteger(n) && n >= 0)
    && erwachsene > 0 && babys <= erwachsene && erwachsene + kinder + babys <= 9
}

// One tab, one reload, no search URL, result, permission or automatic submission.
export function formularLesen(reise: string, strecken: Flugstrecke[]): Formularstand | null {
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw || raw.length > 8192) return null
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
    if (navigation?.type !== 'reload') return null
    const { id, pfad, zeit, daten } = JSON.parse(raw)
    const alter = Date.now() - zeit
    return id === reise && pfad === location.pathname && Number.isSafeInteger(zeit)
      && alter >= 0 && alter <= frist && gueltig(daten, strecken) ? daten : null
  } catch {
    return null
  }
}

export type FormularSicherung = RefObject<(() => boolean) | null>

export function useFormularstand(id: string, strecke: Flugstrecke, felder: Flugfelder, angaben: VergleichAngaben, sicherung: FormularSicherung) {
  const form = useRef<HTMLFormElement>(null)
  const wechsel = useRef(0)
  // Ein ausdrückliches Neuladen sichert den aktuellen Entwurf auch lange nach dem Widerruf.
  useImperativeHandle(sicherung, () => () => {
    if (!form.current) return false
    const { von, nach, rueckflugAb, art, hin, rueck } = felder
    const texte = Array.from(form.current.querySelectorAll<HTMLInputElement>('.org-air-input'), e => e.value)
    const daten: Formularstand = { strecke: strecke.id, von, nach, rueckflugAb, art, hin, rueck, angaben, texte }
    try {
      const raw = JSON.stringify({ id, pfad: location.pathname, zeit: Date.now(), daten })
      if (raw.length > 8192 || !gueltig(daten, [strecke])) return false
      sessionStorage.setItem(key, raw)
      return sessionStorage.getItem(key) === raw
    } catch { return false }
  }, [id, strecke, felder, angaben])

  useLayoutEffect(() => {
    try { sessionStorage.removeItem(key) } catch { /* Eingabe bleibt benutzbar. */ }
    const merken = () => { wechsel.current = Date.now() }
    const einstellungen = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest('[data-cmp-preferences]')) merken()
    }
    const verlassen = (event: PageTransitionEvent) => {
      if (!event.persisted && Date.now() - wechsel.current <= frist) sicherung.current?.()
    }
    window.addEventListener('pagehide', verlassen, true)
    document.addEventListener('privacybee:consent-changed', merken)
    document.addEventListener('jetnity:cmp-invalidated', merken)
    document.addEventListener('click', einstellungen, true)
    return () => {
      document.removeEventListener('privacybee:consent-changed', merken)
      document.removeEventListener('jetnity:cmp-invalidated', merken)
      document.removeEventListener('click', einstellungen, true)
      window.removeEventListener('pagehide', verlassen, true)
    }
  }, [sicherung])
  return form
}
