// Nur diese isolierte Projektion liest kanonische Abo-Stände. Sie entscheidet nie über Zugriff.
import 'server-only'
import { z } from 'zod'
import { aboStandSchema } from '@/lib/abo/abo-stand'
import type { AboAnzeige } from '@/lib/jetnity-pro/ansicht'

const eintrag = z.object({
  stand: aboStandSchema,
  // Optionale Anzeigezusätze müssen zum selben Anbieterstand gehören.
  details: z.object({
    intervall: z.enum(['monat', 'jahr']),
    zahlung: z.enum(['bezahlt', 'offen', 'unklar']),
    verlaengerung: z.boolean(),
    anbieterStand: z.string().datetime({ offset: true }),
    anbieterRef: z.string(),
  }).nullable(),
})
const bestand = z.object({
  konto: z.string().uuid(),
  gesamt: z.number().int().min(0).max(100),
  verbraucht: z.number().int().nonnegative().safe(),
  portal: z.boolean(),
  abos: z.array(eintrag),
})
const uebersicht = z.object({
  abos: z.array(eintrag),
  fehler: z.array(z.object({
    grund: z.enum(['HERKUNFT', 'EREIGNIS', 'EVIDENZ', 'ZUORDNUNG', 'WIDERSPRUCH', 'PERSISTENZ']),
    anzahl: z.number().int().positive(),
  })),
})

function anzeigen({ stand, details }: z.infer<typeof eintrag>, jetzt: number): AboAnzeige {
  const aktuell = details?.anbieterRef === stand.anbieterRef &&
    Date.parse(details.anbieterStand) === Date.parse(stand.anbieterStand) ? details : null
  const ab = Date.parse(stand.gueltigAb)
  const bis = Date.parse(stand.gueltigBis)
  const laeuft = stand.status === 'aktiv' || stand.status === 'gekuendigt'
  const status = laeuft && bis <= jetzt ? 'abgelaufen'
    : laeuft && ab > jetzt ? 'geplant' : stand.status
  return {
    status, ab: stand.gueltigAb, bis: stand.gueltigBis,
    intervall: aktuell?.intervall ?? null,
    zahlung: stand.status === 'zahlung_offen' ? 'offen' : aktuell?.zahlung ?? 'unklar',
    verlaengerung: status === 'aktiv' && aktuell?.verlaengerung === true,
    auslaufend: status === 'gekuendigt' || (status === 'aktiv' && aktuell?.verlaengerung === false),
  }
}

export function kontoDaten(roh: unknown, konto: string) {
  const daten = bestand.parse(roh)
  if (daten.konto !== konto || daten.abos.some(a => a.stand.konto !== konto)) throw new Error()
  const jetzt = Date.now()
  return {
    konto, abos: daten.abos.map(a => anzeigen(a, jetzt)),
    kontingent: { gesamt: daten.gesamt, uebrig: Math.max(0, daten.gesamt - daten.verbraucht) },
    portal: daten.portal,
  }
}

export function adminDaten(roh: unknown) {
  const daten = uebersicht.parse(roh)
  const jetzt = Date.now()
  return {
    abos: daten.abos.map(a => ({ ...anzeigen(a, jetzt), konto: a.stand.konto })),
    fehler: daten.fehler,
  }
}
