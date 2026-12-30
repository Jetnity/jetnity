import { z } from 'zod'
import {
  bedeutung, bestaetigteReise, fingerprint, kanonisch, KONFLIKT, mutationskennung, UNGEWISS, type SpeicherErgebnis,
} from '@/lib/reiseaenderung/direct/bestaetigung'
import { RUECKNAHME_FRIST_MS } from '@/lib/reiseaenderung/direct/rueckgaengig'
import type { manuellSpeichern } from '@/lib/reiseaenderung/direct/speichern'
import type { Trip } from '@/types/trips'
import { neuOrdnen, tagesordnung } from './modell'

const id = z.string().min(1).max(80)
const hashwert = z.string().regex(/^[a-f0-9]{64}$/)
const anfrage = z.object({
  tripId: id, tagId: id, ids: z.array(id).min(2).max(1000),
  basisRevision: z.number().int().min(1).lt(1_000_000_000),
  seed: z.string().uuid(), zurueck: z.boolean(),
  standHash: hashwert, vorher: hashwert, nachher: hashwert,
}).strict()
type Anfrage = z.infer<typeof anfrage>
type Leser = Pick<Parameters<typeof manuellSpeichern>[1], 'lesen'>
type Schreibantwort = { konflikt: boolean; bestandGesperrt?: boolean }
type Speicher = Leser & {
  schreiben: (graph: Trip, mutation: string, revision: number) => Promise<Schreibantwort>
  jetzt?: () => number
}

export type Reisezugriff = Leser & {
  schreiben: (wunsch: Anfrage) => Promise<Schreibantwort>
  jetzt?: () => number
}

type Ergebnis = SpeicherErgebnis & { ruecknahme?: Auftrag }
export type Auftrag = {
  bis: number | null
  passt: (reise: Trip) => boolean
  ausfuehren: (zugriff: Reisezugriff) => Promise<Ergebnis>
}

const konflikt: Ergebnis = { ok: false, art: 'konflikt', meldung: KONFLIKT }
const ungewiss: Ergebnis = { ok: false, art: 'ungewiss', meldung: UNGEWISS }

function kennung(a: Anfrage, original = false) {
  // Beide Richtungen binden die vollständige Bedeutung beider Graphen.
  return mutationskennung(a.seed, a.tripId, a.basisRevision - (original ? 1 : 0), {
    art: a.zurueck && !original ? 'tagesfolge-zurueck' : 'tagesfolge',
    tagId: a.tagId,
    vorher: original ? a.nachher : a.vorher,
    nachher: original ? a.vorher : a.nachher,
  })
}

function fristGueltig(bis: number, jetzt: number) {
  return Number.isFinite(jetzt) && jetzt <= bis && jetzt >= bis - RUECKNAHME_FRIST_MS - 5000
}

/** Im Eigentümerkontext auszuführen. Nie einen Graphen vom Aufrufer übernehmen. */
export async function positionenSpeichern(roh: unknown, speicher: Speicher) {
  const abgelehnt = { konflikt: true }
  const parsed = anfrage.safeParse(roh)
  if (!parsed.success) return abgelehnt
  const a = parsed.data
  const basis = await speicher.lesen(a.tripId)
  if (!basis || basis.id !== a.tripId || basis.revision !== a.basisRevision
    || await fingerprint(kanonisch(basis)) !== a.standHash || await fingerprint(bedeutung(basis)) !== a.vorher) return abgelehnt
  const geplant = neuOrdnen(basis, a.tagId, a.ids)
  if (!geplant || await fingerprint(bedeutung(geplant)) !== a.nachher) return abgelehnt
  const mutationId = await kennung(a)
  if (a.zurueck) {
    const bis = Date.parse(basis.updatedAt) + RUECKNAHME_FRIST_MS
    if (await kennung(a, true) !== basis.lastMutationId || !fristGueltig(bis, speicher.jetzt?.() ?? Date.now())) return abgelehnt
  }
  return speicher.schreiben(geplant, mutationId, a.basisRevision)
}

/** Die Inverse entsteht ausschliesslich nach bestätigtem Readback. */
function vorbereiten(basis: Trip, tagId: string, folge: readonly string[], seed: string, zurueck: boolean): Auftrag | null {
  if (!Array.isArray(folge)) return null
  const ids = [...folge]
  const vorschau = neuOrdnen(basis, tagId, ids)
  if (!vorschau) return null
  const vorherigeIds = tagesordnung(basis, tagId)!.ids
  const { id: tripId, revision: basisRevision } = basis
  const stand = kanonisch(basis)
  const passt = (reise: Trip) => kanonisch(reise) === stand
  const bis = zurueck ? Date.parse(basis.updatedAt) + RUECKNAHME_FRIST_MS : null
  if (bis !== null && !Number.isFinite(bis)) return null
  const ursprung = bedeutung(basis)
  const ziel = bedeutung(vorschau)
  let versucht = false

  let laufend: Promise<Ergebnis> | null = null
  function ausfuehren(zugriff: Reisezugriff): Promise<Ergebnis> {
    // Vor dem ersten asynchronen Hash binden. Zwei Klicks erhalten dasselbe
    // bestätigte Resultat, auch wenn die Hashes in anderer Reihenfolge enden.
    laufend ??= pruefenUndSchreiben(zugriff).finally(() => { laufend = null })
    return laufend
  }

  async function pruefenUndSchreiben(zugriff: Reisezugriff): Promise<Ergebnis> {
    const [standHash, vorher, nachher] = await Promise.all([stand, ursprung, ziel].map(fingerprint))
    const wunsch = { tripId, tagId, ids: [...ids], basisRevision, seed, zurueck, standHash, vorher, nachher }
    const mutationId = await kennung(wunsch)
    const erwartet = { tripId, basisRevision, hash: nachher, mutationId }

    async function bestaetigen(aktuell: Trip | null): Promise<Ergebnis> {
      if (!aktuell) return ungewiss
      if (await bestaetigteReise(aktuell, erwartet)) {
        const ruecknahme = zurueck ? null : vorbereiten(aktuell, tagId, vorherigeIds, seed, true)
        return { ok: true, reise: aktuell, ruecknahme: ruecknahme ?? undefined }
      }
      return passt(aktuell) ? ungewiss : konflikt
    }

    try {
      const aktuell = await zugriff.lesen(tripId)
      // Auch bei verlorener Antwort und Doppelklick bleibt jeder weitere Versuch rein lesend.
      if (versucht || aktuell?.lastMutationId === mutationId) return await bestaetigen(aktuell)
      if (!aktuell || !passt(aktuell)) return konflikt
      if (bis !== null && !fristGueltig(bis, zugriff.jetzt?.() ?? Date.now())) {
        return { ok: false, art: 'eingabe', meldung: 'Die Frist zum Rückgängigmachen ist abgelaufen.' }
      }

      versucht = true
      let antwort: Schreibantwort | undefined
      try {
        antwort = await zugriff.schreiben(wunsch)
      } catch { /* Nur die unabhängige Lesung entscheidet über eine verlorene Bestätigung. */ }
      const resultat = await bestaetigen(await zugriff.lesen(tripId))
      if (!resultat.ok && antwort?.bestandGesperrt && resultat.art === 'ungewiss') {
        return { ok: false, art: 'konflikt', meldung: 'Die gespeicherten Reisedaten lassen sich beim Sortieren nicht sicher erhalten. Die Reihenfolge bleibt unverändert.' }
      }
      return antwort?.konflikt && !resultat.ok ? konflikt : resultat
    } catch {
      return versucht ? ungewiss : { ok: false, art: 'unverfuegbar', meldung: 'Die Reise lässt sich gerade nicht prüfen. Versuche es erneut.' }
    }
  }

  return { bis, passt, ausfuehren }
}

export function ordnungsauftrag(basis: Trip, tagId: string, ids: readonly string[]) {
  return vorbereiten(basis, tagId, ids, crypto.randomUUID(), false)
}
