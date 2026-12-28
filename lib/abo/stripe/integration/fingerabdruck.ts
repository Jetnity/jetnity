// Typisierter Fingerabdruck der tatsächlichen Verarbeitungseingaben.
// NULL und die leere Zeichenkette bleiben unterscheidbar.

import { createHash } from 'node:crypto'

export type FingerEingabe = {
  ereignisId: string | null
  ereignisTyp: string | null
  kunde: string | null
  abo: string | null
  status: string | null
  gueltigAb: string | null
  gueltigBis: string | null
  anbieterStand: string | null
}

function feld(name: string, typ: 'text' | 'timestamptz', wert: string | null) {
  return {
    feld: name,
    typ,
    wert: wert === null ? null : wert,
  }
}

function zeitNormalisieren(wert: string | null): string | null {
  if (wert === null) return null
  const ms = Date.parse(wert)
  if (!Number.isFinite(ms)) return wert
  return new Date(ms).toISOString()
}

/** Isolierter Abdruck für den lokalen Nachweis. Die dauerhafte Prüfung bleibt im SQL-Paket. */
export function fingerabdruckLokalBilden(eingabe: FingerEingabe): string {
  const nutzlast = [
    feld('ereignis_id', 'text', eingabe.ereignisId),
    feld('ereignis_typ', 'text', eingabe.ereignisTyp),
    feld('kunde', 'text', eingabe.kunde),
    feld('abo', 'text', eingabe.abo),
    feld('status', 'text', eingabe.status),
    feld('gueltig_ab', 'timestamptz', zeitNormalisieren(eingabe.gueltigAb)),
    feld('gueltig_bis', 'timestamptz', zeitNormalisieren(eingabe.gueltigBis)),
    feld('anbieter_stand', 'timestamptz', zeitNormalisieren(eingabe.anbieterStand)),
  ]
  return createHash('sha256').update(JSON.stringify(nutzlast)).digest('hex')
}
