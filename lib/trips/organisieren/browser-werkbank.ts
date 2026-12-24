import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'

import type { Plugin } from 'esbuild'
import { chromium, webkit, type Browser } from 'playwright'

import { referenzReise } from '@/lib/trips/ux-u1c-route-design-alignment-1/fixture'
import type { Trip } from '@/types/trips'

/**
 * Gemeinsame Werkbank der Browsertests für Organisieren: synthetische Reise, Kontoattrappe und
 * lokale Antworten. Nichts davon erreicht ein Konto, einen Anbieter oder Production.
 */
export const SPEICHER = 'jetnity:reise:v3'
export const KONTO = 'test:merkliste'
/** Nächste Schreibaktion stören: `absage`, `abbruch-vorher`, `abbruch-nachher`. */
export const STOERUNG = 'test:merkliste:stoerung'
/** Solange gesetzt, wartet die genannte Aktion (`merken`, `liste` oder `entfernen`). In `sessionStorage` nur in diesem Fenster. */
export const TOR = 'test:merkliste:tor'
export const SCHREIBRUFE = 'test:merkliste:rufe'
export const LOESCHRUFE = 'test:merkliste:loeschrufe'

export const kontoAttrappe: Plugin = {
  name: 'merkliste-attrappe',
  setup(build) {
    build.onResolve({ filter: /^@\/lib\/saved-offers\/actions$/ }, () => ({ path: 'merkliste', namespace: 'merkliste-attrappe' }))
    build.onLoad({ filter: /.*/, namespace: 'merkliste-attrappe' }, () => ({
      loader: 'ts',
      resolveDir: process.cwd(),
      contents: `
        import { offerInput } from '@/lib/saved-offers/contract'
        const lesen = () => JSON.parse(localStorage.getItem(${JSON.stringify(KONTO)}) ?? 'null')
        const schreiben = (liste) => localStorage.setItem(${JSON.stringify(KONTO)}, JSON.stringify(liste))
        const GAST = { ok: false, message: 'Bitte melde dich an, um Angebote in deinem Konto zu merken.', anmeldung: true }
        const tor = async (aktion) => { while ([localStorage, sessionStorage].some(s => s.getItem(${JSON.stringify(TOR)}) === aktion)) await new Promise(r => setTimeout(r, 10)) }
        // Wie der eindeutige Schlüssel der Datenbank: Quelle, Angebot, Termin. Ein Konflikt liefert die vorhandene Zeile.
        const kennung = (z) => JSON.stringify([z.source, z.ref ?? z.url, z.starts_on, z.ends_on, z.starts_at, z.ends_at])
        const zaehlen = (key) => localStorage.setItem(key, String(Number(localStorage.getItem(key) ?? 0) + 1))
        const aendern = async (aktion, tun) => {
          zaehlen(${JSON.stringify(SCHREIBRUFE)})
          const stoerung = localStorage.getItem(${JSON.stringify(STOERUNG)})
          localStorage.removeItem(${JSON.stringify(STOERUNG)})
          await tor(aktion)
          if (stoerung === 'absage') return { ok: false, message: 'Die Merkliste konnte nicht gespeichert werden. Bitte versuche es erneut.' }
          if (stoerung === 'abbruch-vorher') throw new Error('Verbindung unterbrochen')
          const antwort = tun()
          if (stoerung === 'abbruch-nachher') throw new Error('Verbindung unterbrochen')
          return antwort
        }
        const einfuegen = (zeile) => {
          const l = lesen(); if (!l) return GAST
          const vorhanden = l.find(z => kennung(z) === kennung(zeile))
          if (vorhanden) return { ok: true, value: vorhanden }
          const neu = { ...zeile, id: crypto.randomUUID() }
          schreiben([...l, neu]); return { ok: true, value: neu }
        }
        export async function savedOffersList() { const l = lesen(); await tor('liste'); return l ? { ok: true, value: l } : GAST }
        export async function saveManualOffer(input) {
          const geprueft = offerInput.safeParse(input)
          if (!geprueft.success) return { ok: false, message: geprueft.error.issues[0].message }
          return aendern('merken', () => einfuegen({ ...geprueft.data, source: 'manual' }))
        }
        export async function saveRentalOffer({ token, context }) {
          return aendern('merken', () => einfuegen({ ...context, source: 'discovercars', category: 'rental_car', ref: token.slice(6), token }))
        }
        export async function savedRentalOfferStates({ offers }) {
          const l = lesen(); await tor('liste'); if (!l) return GAST
          return { ok: true, value: Object.fromEntries(l.filter(z => z.token && offers.includes(z.ref)).map(z => [z.ref, z.id])) }
        }
        export async function removeSavedOffer(id) {
          zaehlen(${JSON.stringify(LOESCHRUFE)})
          return aendern('entfernen', () => { const l = lesen(); if (!l) return GAST; schreiben(l.filter(z => z.id !== id)); return { ok: true, value: null } })
        }
      `,
    }))
  },
}

/** Suchen brauchen künftige Tage; die Beispielreise liegt sonst irgendwann in der Vergangenheit. */
export function kuenftigeReise(): Trip {
  const reise = referenzReise()
  const versatz = Math.ceil((Date.now() - Date.parse(`${reise.startDate}T00:00:00Z`)) / 86_400_000) + 60
  const tag = (wert: string | null) => (wert ? new Date(Date.parse(`${wert}T00:00:00Z`) + versatz * 86_400_000).toISOString().slice(0, 10) : wert)
  return {
    ...reise, id: 'trip-white-mint', clientRef: 'trip-white-mint', startDate: tag(reise.startDate), endDate: tag(reise.endDate),
    stages: reise.stages.map((s, i) => (i === 0 ? { ...s, arrivalDate: tag(reise.days[1]!.dayDate), departureDate: tag(reise.days[4]!.dayDate) } : s)),
    days: reise.days.map(d => ({ ...d, dayDate: tag(d.dayDate) })),
  }
}

const STATION = { id: 101, name: 'Phuket Flughafen', region: 'Phuket', country: 'Thailand', type: 'airport' }
const wagen = (id: string, name: string, total: number) => ({
  offer_id: id, token: `token-${id}`, car: { name, category: 'small', transmission: 'automatic', seats: 4, bags: 2, image: null, fuel: 'full_to_full' },
  supplier: { name: 'Testvermieter', rating: 8.4, review_count: 120 }, price: { total, currency: 'CHF' },
  url: { web: null, rental_conditions: null }, guaranteed_model: false, mileage: { unlimited: true },
})
const OMIO = {
  date: '2026-12-03', publisher: '8110171', places: [
    { id: '1001', name: 'Bangkok', country: 'TH', lat: 13.75, lng: 100.5, weight: 8 },
    { id: '1003', name: 'Ko Chang', country: 'TH', lat: 12.05, lng: 102.3, weight: 6 },
    { id: '1002', name: 'Phuket', country: 'TH', lat: 7.88, lng: 98.39, weight: 7 },
  ],
}

/** `anfragen` hält fest, was die Oberfläche an Jetnitys eigene Suchrouten übergibt. */
export async function werkbankServer(html: (url: URL) => string) {
  const anfragen: { pfad: string; koerper: Record<string, unknown> }[] = []
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    const json = (daten: unknown, status = 200) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(daten)) }
    if (url.pathname === '/api/mobility/omio') {
      return json(url.search ? { date: OMIO.date, options: [{ mode: 'train', preis: 4900, minuten: 900 }, { mode: 'flight', preis: 5900, minuten: 85 }] } : OMIO)
    }
    if (req.method === 'POST') {
      let roh = ''
      req.on('data', (teil: Buffer) => { roh += teil.toString() })
      req.on('end', () => {
        const koerper = JSON.parse(roh || '{}') as Record<string, unknown>
        anfragen.push({ pfad: url.pathname, koerper })
        if (url.pathname !== '/api/rental-cars/discovercars') return json({ status: 'leer', message: 'Keine Testangebote.', options: [] })
        if (koerper.action === 'locations') return json({ status: 'ok', kind: 'locations', locations: [STATION] })
        json({ status: 'ok', kind: 'search', result: { offers: [wagen('a1', 'Toyota Yaris', 210), wagen('b2', 'Honda City', 240)], expiresAt: Date.now() + 600_000, searchedAt: Date.now(), omitted: 0 } })
      })
      return
    }
    if (url.pathname.startsWith('/api/')) return json({}, 503)
    if (/^\/(images|brand)\//.test(url.pathname)) {
      try { res.end(readFileSync(join(process.cwd(), 'public', decodeURIComponent(url.pathname)))) }
      catch { res.writeHead(404); res.end() }
      return
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    res.end(html(url))
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  return {
    anfragen,
    origin: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    schliessen: () => new Promise<void>(resolve => server.close(() => resolve())),
  }
}

/** Die CI hat nur Chrome. `ORGANISIEREN_WEBKIT=1` nimmt Playwright-WebKit dazu; das ist kein natives Safari. */
export type Motor = 'chromium' | 'webkit'
export const MOTOREN: readonly Motor[] = process.env.ORGANISIEREN_WEBKIT === '1' ? ['chromium', 'webkit'] : ['chromium']

export async function motorStarten(name: Motor): Promise<Browser> {
  if (name === 'webkit') return webkit.launch()
  const args = ['--no-sandbox', '--disable-dev-shm-usage']
  try { return await chromium.launch({ args }) }
  catch (fehler) {
    if (!(fehler instanceof Error) || !fehler.message.includes("Executable doesn't exist")) throw fehler
    return chromium.launch({ channel: 'chrome', args })
  }
}
