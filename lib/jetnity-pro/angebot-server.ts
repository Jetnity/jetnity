import 'server-only'

import { z } from 'zod'
import '@/lib/validierung/zod-textlaengen'

// Der Betrag ist der Endpreis pro Intervall in der kleinsten Währungseinheit.
// Ein rabattierter Preis hat seine eigene Preiskennung. Keine Rechnung im Browser.
const preis = z.object({
  preisKennung: z.string().regex(/^price_[a-zA-Z0-9_]{1,180}$/),
  betrag: z.number().int().positive().safe(),
  vergleichsbetrag: z.number().int().positive().safe().nullable(),
  waehrung: z.string().regex(/^[A-Z]{3}$/).refine(w => Intl.supportedValuesOf('currency').includes(w)),
  steuer: z.enum(['inklusive', 'zuzueglich']),
  konditionen: z.string().trim().min(1).max(400).refine(text => !/\bKI\b/i.test(text)),
}).strict().refine(p => p.vergleichsbetrag === null || p.vergleichsbetrag > p.betrag)

export const preisliste = z.object({ monat: preis, jahr: preis }).strict()
  .refine(p => p.monat.preisKennung !== p.jahr.preisKennung)

export type Preisliste = z.infer<typeof preisliste>
export type Intervall = keyof Preisliste

function beschreiben(p: Preisliste[Intervall]) {
  const format = new Intl.NumberFormat('de-CH', { style: 'currency', currency: p.waehrung })
  const faktor = 10 ** (format.resolvedOptions().maximumFractionDigits ?? 0)
  return {
    preis: format.format(p.betrag / faktor),
    rabatt: p.vergleichsbetrag === null ? null : format.format((p.vergleichsbetrag - p.betrag) / faktor),
    steuer: p.steuer === 'inklusive' ? 'Inklusive Steuern' : 'Zuzüglich Steuern',
    konditionen: p.konditionen,
  }
}

// Ausschliesslich Anzeigetexte. Ohne Freigabe gibt es keine Preisliste.
export function preisAnzeige(konfiguration: unknown = null) {
  const liste = preisliste.safeParse(konfiguration)
  if (!liste.success) return null
  return { monat: beschreiben(liste.data.monat), jahr: beschreiben(liste.data.jahr) }
}
