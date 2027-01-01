import type { Intervall } from './angebot-server'

export const INTERVALL = { monat: 'Monatlich', jahr: 'Jährlich' } as const
export const STATUS = {
  aktiv: 'Aktiv', gekuendigt: 'Gekündigt', zahlung_offen: 'Zahlung offen',
  beendet: 'Beendet', unklar: 'Unklar', abgelaufen: 'Abgelaufen', geplant: 'Geplant',
} as const
export const ZAHLUNG = { bezahlt: 'Bezahlt', offen: 'Offen', unklar: 'Unklar' } as const

export type AboAnzeige = {
  status: keyof typeof STATUS
  intervall: Intervall | null
  zahlung: keyof typeof ZAHLUNG
  ab: string
  bis: string
  verlaengerung: boolean
  auslaufend: boolean
}

export type KontoAnzeige = {
  abos: AboAnzeige[]
  kontingent: { gesamt: number; uebrig: number }
  portal: boolean
}

export type AdminAnzeige = {
  abos: (AboAnzeige & { konto: string })[]
  fehler: { grund: string; anzahl: number }[]
}

export function datum(iso: string) {
  return new Intl.DateTimeFormat('de-CH', { dateStyle: 'medium', timeZone: 'Europe/Zurich' }).format(new Date(iso))
}
