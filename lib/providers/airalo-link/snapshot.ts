import 'server-only'
import { AsyncLocalStorage } from 'node:async_hooks'
import { constants, type Stats } from 'node:fs'
import { lstat, mkdtemp, open, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { z } from 'zod'

import { airaloP1WaehrungZulaessig } from '@/lib/trips/airalo-p1/vertrag'
import type { AiraloP2FeedLesung } from './parser'
import { AIRALO_P2_SNAPSHOT_PFAD } from './quelle'
import { aktionszeit, aktionszeitraum, aktualitaet, zeitpunkt } from './zeit'

// Nur der aktuelle Test kennt seinen frisch erzeugten Pfad. Keine Pfadwahl über Flags.
const testpfad = new AsyncLocalStorage<string>()

export async function mitTestSnapshot<T>(test: (pfad: string) => Promise<T>) {
  if (!process.env.NODE_TEST_CONTEXT) throw new Error('GESCHLOSSEN')
  const basis = await mkdtemp(join(tmpdir(), 'airalo-p2-test-'))
  try {
    const pfad = join(await realpath(basis), 'privat', 'snapshot.json')
    return await testpfad.run(pfad, () => test(pfad))
  } finally {
    await rm(basis, { recursive: true })
  }
}

export function snapshotTestpfad() {
  return testpfad.getStore()
}

export async function snapshotOrdnerPruefen(pfad: string) {
  const ordner = dirname(pfad)
  const info = await lstat(ordner)
  if (!info.isDirectory() || info.uid !== process.geteuid?.() || (info.mode & 0o7777) !== 0o700
    || await realpath(ordner) !== ordner) throw new Error('ORDNER')
}

export function snapshotDateiPruefen(info: Stats) {
  if (!info.isFile() || info.uid !== process.geteuid?.() || (info.mode & 0o7777) !== 0o600
    || info.nlink !== 1) throw new Error('DATEI')
}

async function snapshotInhalt(pfad: string) {
  if (pfad !== (snapshotTestpfad() ?? AIRALO_P2_SNAPSHOT_PFAD)) throw new Error('PFAD')
  await snapshotOrdnerPruefen(pfad)
  const vorher = await lstat(pfad)
  snapshotDateiPruefen(vorher)
  const datei = await open(pfad, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    const info = await datei.stat()
    snapshotDateiPruefen(info)
    if (info.dev !== vorher.dev || info.ino !== vorher.ino) throw new Error('DATEI')
    return await datei.readFile('utf8')
  } finally {
    await datei.close()
  }
}

const datum = z.string().refine(wert => Number.isFinite(zeitpunkt(wert)))
const preis = z.object({
  betrag: z.number().finite().nonnegative(),
  waehrung: z.string().refine(airaloP1WaehrungZulaessig),
})
const schema = z.object({
  ursprung: z.enum(['live', 'fixture']),
  abrufzeit: z.string().datetime(),
  quelldatum: datum.nullable(),
  verworfen: z.number().int().nonnegative(),
  verworfenDetails: z.array(z.object({
    grund: z.enum(['ID', 'KONFLIKT', 'FELDER', 'ZIEL', 'PREIS']),
    anzahl: z.number().int().positive(),
  })).optional(),
  angebote: z.array(z.object({
    regulaer: preis,
    aktion: preis.nullable(),
    aktionsbeginn: datum.nullable(),
    aktionsende: datum.nullable(),
    ungueltig: z.boolean(),
    verfuegbarkeit: z.enum(['verfuegbar', 'nicht_verfuegbar', 'unbekannt']),
    gueltigkeitTage: z.number().int().positive().nullable(),
    daten: z.discriminatedUnion('art', [
      z.object({ art: z.literal('volumen'), wert: z.number().finite().positive(), einheit: z.enum(['GB', 'MB']) }),
      z.object({ art: z.literal('unlimited'), belegt: z.literal(true) }),
      z.object({ art: z.literal('unbekannt') }),
    ]),
  }).refine(a => !a.aktion || a.aktion.waehrung === a.regulaer.waehrung)).nonempty(),
})

// Explizite Projektion durch Zod. Keine Freitexte, Original-IDs, Rohpreise oder Links.
export function snapshotErstellen(feed: AiraloP2FeedLesung, abrufzeit: string, ursprung: 'live' | 'fixture') {
  return schema.parse({
    ursprung, abrufzeit, quelldatum: feed.quelldatum, verworfen: feed.verworfen,
    verworfenDetails: feed.verworfenDetails,
    angebote: feed.angebote.map(a => ({ ...a, ungueltig: a.aktionsendeStatus === 'ungueltig' })),
  })
}

export async function snapshotLesen(pfad: string, jetzt = new Date().toISOString()) {
  const daten = schema.parse(JSON.parse(await snapshotInhalt(pfad)))
  if (snapshotTestpfad() && daten.ursprung !== 'fixture') throw new Error('PFAD')
  const frische = aktualitaet(daten.quelldatum, jetzt, daten.abrufzeit)
  const lesung = {
    diagnose: 'OK' as const,
    quelldatum: daten.quelldatum,
    aktualitaet: frische,
    verworfen: daten.verworfen,
    verworfenDetails: daten.verworfenDetails ?? [],
    angebote: daten.angebote.map((a, index) => {
      const zeit = aktionszeit(aktionszeitraum(a.aktionsbeginn, a.aktionsende), jetzt, frische === 'bestaetigt')
      return {
        ...a, ...zeit,
        aktionsbeginn: a.aktionsbeginn,
        aktionsende: a.aktionsende,
        aktionsendeStatus: a.ungueltig ? 'ungueltig' as const : zeit.aktionsendeStatus,
        aktionAlsKaufpreis: !a.ungueltig && !!a.aktion && zeit.aktionAlsKaufpreis,
        id: String(index + 1), titel: 'Airalo eSIM ' + (index + 1), marke: 'Airalo', netzbetreiber: null,
      }
    }),
  }
  return { lesung, abrufzeit: daten.abrufzeit, synthetisch: daten.ursprung === 'fixture' }
}
