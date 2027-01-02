// lib/abo/abo-stand.ts
//
// Der Stand eines Abos, wie ihn jeder Zahlungsanbieter melden muss. Kein Anbieter ist
// angebunden, und dieser Vertrag kennt keinen: Er trägt keinen Betrag, keinen Tarif und
// keine Zahlungsdaten. Eine spätere Anbindung prüft die Meldung ihres Anbieters,
// übersetzt sie hierher und gibt sie an `public.abo_stand_uebernehmen()`.
//
// Übersetzung der Stripe-Zustände: docs/ABOSYSTEM_SLICE_1_2026-12-24.md.

import { z } from 'zod'
import '@/lib/validierung/zod-grundlage'

/** Dieselben Werte wie die Prüfbedingung in `scripts/db/abo-ki-kontingent-1/install.sql`. */
export const ABO_STATUS = ['aktiv', 'gekuendigt', 'zahlung_offen', 'beendet', 'unklar'] as const

const zeitpunkt = z.string().datetime({ offset: true })

export const aboStandSchema = z
  .object({
    anbieter: z.string().regex(/^[a-z][a-z0-9-]{1,29}$/),
    /** Kennung des Abos beim Anbieter, nicht der Rechnung oder des Kunden. */
    anbieterRef: z.string().min(1).max(200),
    konto: z.string().uuid(),
    /** `gekuendigt` gilt bis zum Ende des bezahlten Zeitraums. Ein unbekannter Zustand ist `unklar`. */
    status: z.enum(ABO_STATUS),
    gueltigAb: zeitpunkt,
    gueltigBis: zeitpunkt,
    /** Wann der Anbieter diesen Stand gemeldet hat. Ordnet verspätete Meldungen ein. */
    anbieterStand: zeitpunkt,
  })
  .strict()
  .refine((stand) => Date.parse(stand.gueltigBis) > Date.parse(stand.gueltigAb), {
    message: 'Der Zeitraum endet, bevor er beginnt.',
    path: ['gueltigBis'],
  })

export type AboStand = z.infer<typeof aboStandSchema>
