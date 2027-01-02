// lib/reiseaenderung/aktionen.ts
//
// Die beiden Vorgänge, die der Browser auslösen darf.
//
//   · `aenderungErzeugen()` – kostet Geld, speichert nichts.
//   · `aenderungUebernehmen()` – speichert, kostet nichts.
//
// Für Gäste erzeugt nur der erste Vorgang serverseitig; das Speichern liegt
// im Browser. Für Konten lädt Erzeugen die Reise aus der Datenbank – der
// Client schickt keine Reise als Wahrheit mit.

'use server'

import { revalidatePath } from 'next/cache'
import { manuellSchema } from '@/lib/reiseaenderung/direct/entwurf'
import { manuellVorschau, manuellSpeichern } from '@/lib/reiseaenderung/direct/speichern'
import { rueckgaengigSpeichern } from '@/lib/reiseaenderung/direct/rueckgaengig'
import { KONFLIKT, UNGEWISS, bedeutung, mutationskennung, type SpeicherErgebnis } from '@/lib/reiseaenderung/direct/bestaetigung'
import { z } from 'zod'

import { modellAufrufen } from '@/lib/modell/aufruf'
import { modellZustand } from '@/lib/modell/konfiguration'
import { kontingentBeanspruchen, nutzungAbschliessen } from '@/lib/modell/kontingent'
import { operationenAnwenden, type KennungFn } from '@/lib/reiseaenderung/anwenden'
import { reiseaenderungErzeugen, type Aenderungsergebnis } from '@/lib/reiseaenderung/erzeugen'
import { kiGraphSicherheit } from '@/lib/reiseaenderung/ki-schutz'
import { aenderungAlsNutzlast } from '@/lib/reiseaenderung/nutzlast'
import { modellFuerReiseaenderung } from '@/lib/reiseaenderung/routing'
import { reiseaenderungSchema } from '@/lib/reiseaenderung/schema'
import { reiseMitKanonischenOrten } from '@/lib/places/kanon'
import { reiseOrteKanonisieren } from '@/lib/places/lesen'
import { NICHT_ANGEMELDET, konto, type Aktionsergebnis } from '@/lib/trips/anlegen'
import { reiseLaden } from '@/lib/trips/daten'
import { reisegraphBegrenzen } from '@/lib/trips/input-resource-bounds'
import { ersteMeldung, reiseSchema } from '@/lib/trips/schema'
import { tageEtappenZuordnen } from '@/lib/trips/zuordnung'
import type { Reisegraph } from '@/types/trips'

function heute(): string {
  return new Date().toISOString().slice(0, 10)
}

function kontoKennung(): string {
  return crypto.randomUUID()
}

function gastKennung(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`
}

const erzeugenKontoSchema = z.object({
  tripId: z.string().guid(),
  text: z.string(),
})

const erzeugenGastSchema = z.object({
  reise: z.unknown().optional(),
  text: z.string(),
})

const uebernahmeSchema = z.object({
  tripId: z.string().guid(),
  mutationId: z.string().min(1).max(64),
  basisRevision: z.number().int().min(1),
  aenderung: reiseaenderungSchema,
})

async function mitModell(
  text: string,
  reise: Reisegraph,
  kennung: KennungFn,
): Promise<Aenderungsergebnis> {
  const zustand = modellZustand()
  const modell = zustand.aktiv
    ? modellFuerReiseaenderung(text, reise, process.env.JETNITY_MODELL_NAME)
    : null

  return reiseaenderungErzeugen(text, reise, {
    zustand: zustand.aktiv && modell ? { ...zustand, modell } : zustand,
    beanspruchen: (gewaehlt) =>
      zustand.aktiv
        ? kontingentBeanspruchen('reiseaenderung', gewaehlt, [text.trim(), reise.id, reise.revision])
        : Promise.resolve({
            ok: false as const,
            meldung: 'Die intelligente Planung ist abgeschaltet.',
          }),
    abschliessen: nutzungAbschliessen,
    aufrufen: modellAufrufen,
    heute: heute(),
    kennung,
    mutationId: crypto.randomUUID(),
  })
}

/**
 * Erzeugt einen Änderungsvorschlag für eine Reise im Konto.
 *
 * Die Reise kommt aus der Datenbank, nicht aus dem Browser.
 */
export async function aenderungErzeugen(eingabe: unknown): Promise<Aenderungsergebnis> {
  const geprueft = erzeugenKontoSchema.safeParse(eingabe)
  if (!geprueft.success) {
    return { ok: false, klasse: 'eingabe', meldung: 'Diese Reise ist unbekannt.' }
  }

  const { supabase, benutzerId } = await konto()
  if (!benutzerId) return { ok: false, klasse: 'eingabe', meldung: NICHT_ANGEMELDET }
  void supabase

  const geladen = await reiseLaden(geprueft.data.tripId)
  if (geladen.problem) {
    return {
      ok: false,
      klasse: 'gesperrt',
      meldung:
        geladen.problem.status === 503
          ? 'Die Reise konnte gerade nicht geladen werden. Bitte versuche es in einem Moment erneut.'
          : 'Die Reise konnte nicht geladen werden.',
    }
  }

  const graph = geladen.zeilen[0]
  if (!graph) return { ok: false, klasse: 'eingabe', meldung: 'Diese Reise ist unbekannt.' }

  return mitModell(geprueft.data.text, tageEtappenZuordnen(graph), kontoKennung)
}

/**
 * Erzeugt einen Änderungsvorschlag für eine Gastreise.
 *
 * Die Reise liegt nur im Browser. Sie wird hier vollständig geprüft, bevor sie
 * das Modell zu sehen bekommt.
 */
export async function aenderungErzeugenGast(eingabe: unknown): Promise<Aenderungsergebnis> {
  const geprueft = erzeugenGastSchema.safeParse(eingabe)
  if (!geprueft.success) {
    return { ok: false, klasse: 'eingabe', meldung: 'Diese Reise ist unbekannt.' }
  }

  const grenze = reisegraphBegrenzen(geprueft.data.reise)
  const reise = grenze.ok ? reiseSchema.safeParse(geprueft.data.reise) : null
  if (!reise?.success) {
    return { ok: false, klasse: 'eingabe', meldung: 'Diese Reise ist auf diesem Gerät nicht mehr gültig.' }
  }

  const graph: Reisegraph = tageEtappenZuordnen(reise.data)
  return mitModell(geprueft.data.text, graph, gastKennung)
}

/** Löst Modellorte einer geänderten Reise. Konto und Gast teilen dieselbe Regel. */
export async function aenderungOrteAufloesen(eingabe: unknown) {
  const grenze = reisegraphBegrenzen(eingabe)
  const reise = grenze.ok ? reiseSchema.safeParse(eingabe) : null
  if (!reise?.success) {
    return { ok: false as const, meldung: 'Diese Reise ist nicht mehr gültig.' }
  }
  return reiseOrteKanonisieren(tageEtappenZuordnen(reise.data))
}

/**
 * Übernimmt eine bestätigte Änderung in das Konto.
 *
 * Operationen werden serverseitig erneut auf die aktuelle Reise angewendet.
 * Eine veraltete Fassung oder ein Retry derselben Mutation endet in der
 * Datenbank, nicht in einer stillen Doppelanwendung.
 */
export async function aenderungUebernehmen(eingabe: unknown): Promise<Aktionsergebnis<{ revision: number; reise: Reisegraph }>> {
  const geprueft = uebernahmeSchema.safeParse(eingabe)
  if (!geprueft.success) return { ok: false, meldung: ersteMeldung(geprueft.error) }

  const { supabase, benutzerId } = await konto()
  if (!benutzerId) return { ok: false, meldung: NICHT_ANGEMELDET }

  const geladen = await reiseLaden(geprueft.data.tripId)
  if (geladen.problem) {
    return {
      ok: false,
      meldung:
        geladen.problem.status === 503
          ? 'Die Reise konnte gerade nicht gespeichert werden. Die Vorschau bleibt stehen.'
          : 'Die Änderung konnte nicht gespeichert werden. Die Vorschau bleibt stehen.',
    }
  }

  const aktuell = geladen.zeilen[0]
  const mutationId = await mutationskennung(geprueft.data.mutationId, geprueft.data.tripId, geprueft.data.basisRevision, geprueft.data.aenderung)
  if (!aktuell) return { ok: false, meldung: 'Diese Reise ist unbekannt.' }

  if (aktuell.lastMutationId === mutationId) {
    if (aktuell.revision !== geprueft.data.basisRevision + 1) return { ok: false, meldung: KONFLIKT }
    return { ok: true, wert: { revision: aktuell.revision, reise: aktuell } }
  }

  if (aktuell.revision !== geprueft.data.basisRevision) {
    return {
      ok: false,
      meldung:
        'Diese Reise hat sich inzwischen geändert. Bitte prüfe die Änderung am aktuellen Stand erneut.',
    }
  }

  const angewandt = operationenAnwenden(
    tageEtappenZuordnen(aktuell),
    geprueft.data.aenderung.operationen,
    kontoKennung,
  )
  if (!angewandt.ok) return { ok: false, meldung: angewandt.fehler.meldung }

  // Recheck against the current server-loaded trip, never trusting the
  // browser's prior preview or a replayed collection of model operations.
  const sicher = kiGraphSicherheit(tageEtappenZuordnen(aktuell), angewandt.reise)
  if (!sicher.ok) return { ok: false, meldung: sicher.meldung }

  const orte = await reiseOrteKanonisieren(angewandt.reise)
  if (!orte.ok) return orte
  const kanonisch = { ...reiseMitKanonischenOrten(angewandt.reise, orte.orte), dayStageAssignmentMode: aktuell.dayStageAssignmentMode }

  let konflikt = false
  try {
    const { error } = await supabase.rpc('reise_aendern', {
      _aenderung: aenderungAlsNutzlast(kanonisch, mutationId, geprueft.data.basisRevision),
    })
    konflikt = error?.code === 'P0001'
  } catch { /* An acknowledgement can be lost after commit; read independently. */ }
  let fresh: Reisegraph | undefined
  try {
    const read = await reiseLaden(geprueft.data.tripId)
    if (!read.problem) fresh = read.zeilen[0]
  } catch { /* Keep the accepted proposal for a safe retry. */ }
  if (!fresh || fresh.id !== aktuell.id || fresh.lastMutationId !== mutationId ||
      fresh.revision !== geprueft.data.basisRevision + 1 || bedeutung(fresh) !== bedeutung(kanonisch))
    return { ok: false, meldung: konflikt || (fresh && fresh.revision !== geprueft.data.basisRevision && fresh.lastMutationId !== mutationId) ? KONFLIKT : UNGEWISS }
  revalidatePath('/reisen')
  return { ok: true, wert: { revision: fresh.revision, reise: fresh } }
}

/** Model-free preview from the owner-visible authoritative trip. */
export async function manuelleAenderungVorschau(roh: unknown) {
  const parsed = z.object({ tripId: z.string().guid(), basisRevision: z.number().int().min(1), seed: z.string().guid(), eingabe: manuellSchema }).strict().safeParse(roh)
  if (!parsed.success) return { ok: false as const, meldung: 'Bitte die Eingaben prüfen.', feld: 'form' }
  const { benutzerId } = await konto()
  if (!benutzerId) return { ok: false as const, meldung: NICHT_ANGEMELDET, feld: 'form' }
  const read = await reiseLaden(parsed.data.tripId)
  if (read.problem || !read.zeilen[0]) return { ok: false as const, meldung: 'Die Reise kann gerade nicht gelesen werden.', feld: 'form' }
  if (read.zeilen[0].revision !== parsed.data.basisRevision) return { ok: false as const, meldung: KONFLIKT, feld: 'form' }
  return manuellVorschau(read.zeilen[0], parsed.data.eingabe, parsed.data.seed, 'account')
}

/** Strict manual subset; never accepts a replacement graph or location authority. */
export async function manuelleAenderungUebernehmen(roh: unknown): Promise<SpeicherErgebnis> {
  const { supabase, benutzerId } = await konto()
  if (!benutzerId) return { ok: false, art: 'sitzung', meldung: NICHT_ANGEMELDET }
  return manuellSpeichern(roh, {
    quelle: 'account',
    lesen: async id => {
      if (!z.string().guid().safeParse(id).success) return null
      const read = await reiseLaden(id)
      if (read.problem) throw new Error('read unavailable')
      return read.zeilen[0] ?? null
    },
    schreiben: async (trip, mutationId, revision) => {
      // No places lookup: this subset cannot change location and uses server-loaded facts.
      const { error } = await supabase.rpc('reise_aendern', { _aenderung: aenderungAlsNutzlast(trip, mutationId, revision) })
      return { konflikt: error?.code === 'P0001' }
    },
  })
}


/**
 * Owner-only W2 undo for a recently confirmed manual/AI trip edit.
 * No new RPC, bypass, history table, booking write or background mutation.
 * The original inverse is recomputed against a fresh RLS-owned graph and
 * must restore exactly the previous meaning; ambiguous edits fail closed.
 */
export async function manuelleAenderungRueckgaengig(roh: unknown): Promise<SpeicherErgebnis> {
  const { supabase, benutzerId } = await konto()
  if (!benutzerId) return { ok: false, art: 'sitzung', meldung: NICHT_ANGEMELDET }
  return rueckgaengigSpeichern(roh, {
    quelle: 'account',
    lesen: async tripId => {
      if (!z.string().guid().safeParse(tripId).success) return null
      const read = await reiseLaden(tripId)
      if (read.problem) throw new Error('account trip read unavailable')
      return read.zeilen[0] ?? null
    },
    schreiben: async (trip, mutationId, revision) => {
      const { error } = await supabase.rpc('reise_aendern', {
        _aenderung: aenderungAlsNutzlast(trip, mutationId, revision),
      })
      return { konflikt: error?.code === 'P0001' }
    },
  })
}
