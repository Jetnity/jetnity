import { z } from 'zod'
import '@/lib/validierung/zod-grundlage'
import type { Trip, TripItem } from '@/types/trips'

/**
 * Prepared section-document contract.
 * Documents bind to Trip.id + TripItem.id. types/trips.ts stays the installed pin.
 * No productive storage, bucket, table, or product-path activation.
 * File-signature checks are a prepared type check, not a malware scan.
 */
export const vorbereiteterAbschnittsunterlagenVertrag = Symbol('Abschnittsunterlagen V1')
export type AbschnittsunterlagenVertrag = typeof vorbereiteterAbschnittsunterlagenVertrag

export const ABSCHNITTSUNTERLAGEN_GESPERRT =
  'Unterlagen zu diesem Reiseabschnitt können noch nicht sicher gespeichert werden. Dein Entwurf bleibt erhalten.'

export const ABSCHNITTSUNTERLAGEN_UEBERNAHME_GESPERRT =
  'Unterlagen können bei der Gastübernahme noch nicht verlustfrei übernommen werden. Der Entwurf bleibt erhalten.'

/** Isolated proposal only. Not a productive quota. */
export const VORGESCHLAGENE_MAX_DATEIGROESSE = 10 * 1024 * 1024
export const VORGESCHLAGENE_MAX_DOKUMENTE_JE_PLANPUNKT = 20
export const VORGESCHLAGENE_MAX_ANZEIGENAME = 180

export const ZULAESSIGE_MIME_TYPEN = ['application/pdf', 'image/jpeg', 'image/png'] as const
export type ZulaessigerMimeTyp = (typeof ZULAESSIGE_MIME_TYPEN)[number]

export const DOKUMENT_KATEGORIEN = [
  'flugticket',
  'hotelbestaetigung',
  'mietwagen',
  'faehrticket',
  'bahnticket',
  'eintritt',
  'aktivitaet',
  'sonstige',
] as const
export type DokumentKategorie = (typeof DOKUMENT_KATEGORIEN)[number]

export const DOKUMENT_ZUSTAENDE = [
  'ausgewaehlt',
  'speichern_ausstehend',
  'speichern_fehlgeschlagen',
  'gespeichert',
  'loeschen_fehlgeschlagen',
  'planpunkt_geloescht_entscheid_offen',
] as const
export type DokumentZustand = (typeof DOKUMENT_ZUSTAENDE)[number]

export type Abschnittsdokument = {
  documentId: string
  tripId: string
  originalItemId: string
  ownerId: string
  displayName: string
  mimeType: ZulaessigerMimeTyp
  byteSize: number
  category: DokumentKategorie | null
  zustand: DokumentZustand
  clientRef: string
  revision: number
}

export type DokumentAuswahl = {
  displayName: string
  mimeType: ZulaessigerMimeTyp
  byteSize: number
  bytes: Uint8Array
}

const kennung = z.string().trim().min(1).max(128).regex(/^[A-Za-z0-9:_-]+$/, 'Ungültige Kennung.')

export const dokumentMetadatenSchema = z.object({
  documentId: kennung,
  tripId: kennung,
  originalItemId: kennung,
  ownerId: kennung,
  displayName: z.string().trim().min(1).max(VORGESCHLAGENE_MAX_ANZEIGENAME),
  mimeType: z.enum(ZULAESSIGE_MIME_TYPEN),
  byteSize: z.number().int().positive().max(VORGESCHLAGENE_MAX_DATEIGROESSE),
  category: z.enum(DOKUMENT_KATEGORIEN).nullable(),
  zustand: z.enum(DOKUMENT_ZUSTAENDE),
  clientRef: kennung,
  revision: z.number().int().nonnegative(),
}).strict()

export const dokumentAuswahlSchema = z.object({
  displayName: z.string().trim().min(1).max(VORGESCHLAGENE_MAX_ANZEIGENAME),
  mimeType: z.enum(ZULAESSIGE_MIME_TYPEN),
  byteSize: z.number().int().positive().max(VORGESCHLAGENE_MAX_DATEIGROESSE),
}).strict()

export function abschnittsunterlagenAktiv(vertrag?: AbschnittsunterlagenVertrag): boolean {
  return vertrag === vorbereiteterAbschnittsunterlagenVertrag
}

export function allePlanpunkte(reise: Trip): TripItem[] {
  return [...reise.days.flatMap((tag) => tag.items), ...reise.ohneTag]
}

export function originalPlanpunkt(reise: Trip, originalItemId: string): TripItem | null {
  const treffer = allePlanpunkte(reise).filter((punkt) => punkt.id === originalItemId)
  if (treffer.length !== 1) return null
  return treffer[0] ?? null
}

export function anzeigenameSicher(roh: string): string {
  const ohnePfad = roh.replace(/\\/g, '/').split('/').pop() ?? ''
  const ohneSteuer = ohnePfad.replace(/[\u0000-\u001f\u007f]/g, '').trim()
  if (!ohneSteuer || ohneSteuer === '.' || ohneSteuer === '..') {
    throw new Error('Der Dateiname ist ungültig.')
  }
  if (ohneSteuer.length > VORGESCHLAGENE_MAX_ANZEIGENAME) {
    return ohneSteuer.slice(0, VORGESCHLAGENE_MAX_ANZEIGENAME)
  }
  return ohneSteuer
}

/** Prepared type check from magic bytes. Not a malware or content scan. */
export function dateisignaturLesen(bytes: Uint8Array): ZulaessigerMimeTyp | null {
  if (bytes.length >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return 'application/pdf'
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg'
  }
  if (
    bytes.length >= 8
    && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
    && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) {
    return 'image/png'
  }
  return null
}

export function dateigroesseVorLesenPruefen(groesse: number): void {
  if (!Number.isInteger(groesse) || groesse <= 0 || groesse > VORGESCHLAGENE_MAX_DATEIGROESSE) {
    throw new Error('Die Dateigrösse ist ungültig.')
  }
}

export function dokumentAuswahlLesen(input: {
  fileName: string
  mimeType: string
  bytes: Uint8Array
}): DokumentAuswahl {
  const displayName = anzeigenameSicher(input.fileName)
  dateigroesseVorLesenPruefen(input.bytes.byteLength)
  const signatur = dateisignaturLesen(input.bytes)
  if (!signatur) throw new Error('Dieser Dateityp ist nicht zulässig.')
  if (!(ZULAESSIGE_MIME_TYPEN as readonly string[]).includes(input.mimeType)) {
    throw new Error('Dieser Dateityp ist nicht zulässig.')
  }
  if (input.mimeType !== signatur) {
    throw new Error('Dateityp und Dateiinhalt stimmen nicht überein.')
  }
  const auswahl = {
    displayName,
    mimeType: signatur,
    byteSize: input.bytes.byteLength,
    bytes: bytesKopie(input.bytes),
  }
  dokumentAuswahlSchema.parse({
    displayName: auswahl.displayName,
    mimeType: auswahl.mimeType,
    byteSize: auswahl.byteSize,
  })
  return auswahl
}

export function dokumentAuswahlBestaetigen(auswahl: DokumentAuswahl): DokumentAuswahl {
  const gelesen = dokumentAuswahlLesen({
    fileName: auswahl.displayName,
    mimeType: auswahl.mimeType,
    bytes: auswahl.bytes,
  })
  if (gelesen.byteSize !== auswahl.byteSize || gelesen.mimeType !== auswahl.mimeType) {
    throw new Error('Dateigrösse und Dateityp stimmen nicht überein.')
  }
  return gelesen
}

export function sicheresDokumentProtokoll(dokument: Pick<Abschnittsdokument, 'documentId' | 'tripId' | 'originalItemId' | 'zustand'>): string {
  return `unterlage ${dokument.documentId} reise ${dokument.tripId} punkt ${dokument.originalItemId} zustand ${dokument.zustand}`
}

export function keineOeffentlicheDokumentUrl(wert: string | null | undefined): boolean {
  if (wert == null || wert === '') return true
  return !/^https?:\/\//i.test(wert) && !wert.includes('storage') && !wert.includes('token=')
}

export function dokumentMetadatenLesen(input: unknown): Abschnittsdokument {
  return dokumentMetadatenSchema.parse(input)
}

export function kanonischerDokumentenbestand(dokumente: readonly Abschnittsdokument[]): string {
  return JSON.stringify(
    [...dokumente]
      .map((dokument) => dokumentMetadatenLesen(dokument))
      .sort((a, b) => a.documentId.localeCompare(b.documentId)),
  )
}

function bytesKopie(bytes: Uint8Array): Uint8Array {
  return new Uint8Array(bytes)
}

function dokumentKopie(dokument: Abschnittsdokument): Abschnittsdokument {
  return dokumentMetadatenLesen({ ...dokument })
}

function bytesGleich(a: Uint8Array, b: Uint8Array): boolean {
  if (a.byteLength !== b.byteLength) return false
  for (let i = 0; i < a.byteLength; i += 1) {
    if (a[i] !== b[i]) return false
  }
  return true
}

function eigentuemerPruefen(ownerId: string, erwartetOwnerId: string): void {
  if (ownerId !== erwartetOwnerId) throw new Error('Fremde Eigentümeridentität.')
}

function gespeicherteBindungPruefen(
  dokument: Abschnittsdokument,
  tripId: string,
  originalItemId: string,
  ownerId: string,
): void {
  if (dokument.ownerId !== ownerId) throw new Error('Fremde Eigentümeridentität.')
  if (dokument.tripId !== tripId) throw new Error('Falsche Reise-ID.')
  if (dokument.originalItemId !== originalItemId) throw new Error('Unbekannte Original-ID.')
}

type SpeicherObjekt = {
  dokument: Abschnittsdokument
  bytes: Uint8Array
}

export type IsolierterAdapterFehler = 'speichern' | 'laden' | 'loeschen' | null

export class IsolierterDokumentenspeicher {
  readonly #objekte = new Map<string, SpeicherObjekt>()
  readonly #nachClientRef = new Map<string, string>()
  #revision = 0
  #naechsteId = 1
  adapterFehler: IsolierterAdapterFehler = null
  letzteProtokollzeile = ''

  revision(): number {
    return this.#revision
  }

  liste(tripId: string, originalItemId: string, ownerId: string, erwartetOwnerId: string): Abschnittsdokument[] {
    eigentuemerPruefen(ownerId, erwartetOwnerId)
    return [...this.#objekte.values()]
      .map((eintrag) => dokumentKopie(eintrag.dokument))
      .filter((dokument) => dokument.tripId === tripId && dokument.originalItemId === originalItemId && dokument.ownerId === ownerId)
      .sort((a, b) => a.documentId.localeCompare(b.documentId))
  }

  alleFuerReise(tripId: string, ownerId: string, erwartetOwnerId: string): Abschnittsdokument[] {
    eigentuemerPruefen(ownerId, erwartetOwnerId)
    return [...this.#objekte.values()]
      .map((eintrag) => dokumentKopie(eintrag.dokument))
      .filter((dokument) => dokument.tripId === tripId && dokument.ownerId === ownerId)
  }

  speichern(input: {
    vertrag?: AbschnittsunterlagenVertrag
    reise: Trip
    originalItemId: string
    ownerId: string
    erwartetOwnerId: string
    clientRef: string
    expectedRevision: number
    auswahl: DokumentAuswahl
    category?: DokumentKategorie | null
  }): Abschnittsdokument {
    if (!abschnittsunterlagenAktiv(input.vertrag)) throw new Error(ABSCHNITTSUNTERLAGEN_GESPERRT)
    eigentuemerPruefen(input.ownerId, input.erwartetOwnerId)
    if (input.reise.id.trim() === '') throw new Error('Falsche Reise-ID.')
    const punkt = originalPlanpunkt(input.reise, input.originalItemId)
    if (!punkt) throw new Error('Unbekannte Original-ID.')
    const auswahl = dokumentAuswahlBestaetigen(input.auswahl)
    const category = input.category ?? null
    if (category !== null && !(DOKUMENT_KATEGORIEN as readonly string[]).includes(category)) {
      throw new Error('Ungültige Dokumentenkategorie.')
    }

    const vorhanden = this.#nachClientRef.get(`${input.ownerId}:${input.reise.id}:${input.clientRef}`)
    if (vorhanden) {
      const bestehend = this.#objekte.get(vorhanden)
      if (!bestehend) throw new Error('Dokumentenreferenz ohne Speicherobjekt.')
      gespeicherteBindungPruefen(bestehend.dokument, input.reise.id, input.originalItemId, input.ownerId)
      const gleicherAuftrag = bestehend.dokument.displayName === auswahl.displayName
        && bestehend.dokument.mimeType === auswahl.mimeType
        && bestehend.dokument.byteSize === auswahl.byteSize
        && bestehend.dokument.category === category
        && bytesGleich(bestehend.bytes, auswahl.bytes)
      if (!gleicherAuftrag) throw new Error('Retry-Konflikt.')
      return dokumentKopie(bestehend.dokument)
    }
    if (input.expectedRevision !== this.#revision) throw new Error('Revisionskonflikt.')

    const amPunkt = this.liste(input.reise.id, input.originalItemId, input.ownerId, input.erwartetOwnerId)
    if (amPunkt.length >= VORGESCHLAGENE_MAX_DOKUMENTE_JE_PLANPUNKT) {
      throw new Error('Die vorgeschlagene Mengengrenze ist erreicht.')
    }

    if (this.adapterFehler === 'speichern') {
      this.adapterFehler = null
      throw new Error('Speichern fehlgeschlagen.')
    }

    const documentId = `doc-${this.#naechsteId}`
    const dokument = dokumentMetadatenLesen({
      documentId,
      tripId: input.reise.id,
      originalItemId: punkt.id,
      ownerId: input.ownerId,
      displayName: auswahl.displayName,
      mimeType: auswahl.mimeType,
      byteSize: auswahl.byteSize,
      category,
      zustand: 'gespeichert',
      clientRef: input.clientRef,
      revision: this.#revision + 1,
    })
    this.#naechsteId += 1
    this.#revision += 1
    this.#objekte.set(documentId, { dokument, bytes: bytesKopie(auswahl.bytes) })
    this.#nachClientRef.set(`${input.ownerId}:${input.reise.id}:${input.clientRef}`, documentId)
    this.letzteProtokollzeile = sicheresDokumentProtokoll(dokument)
    return dokumentKopie(dokument)
  }

  oeffnen(input: {
    vertrag?: AbschnittsunterlagenVertrag
    documentId: string
    tripId: string
    originalItemId: string
    ownerId: string
    erwartetOwnerId: string
  }): { dokument: Abschnittsdokument; bytes: Uint8Array } {
    if (!abschnittsunterlagenAktiv(input.vertrag)) throw new Error(ABSCHNITTSUNTERLAGEN_GESPERRT)
    eigentuemerPruefen(input.ownerId, input.erwartetOwnerId)
    if (this.adapterFehler === 'laden') {
      this.adapterFehler = null
      throw new Error('Öffnen fehlgeschlagen.')
    }
    const eintrag = this.#objekte.get(input.documentId)
    if (!eintrag) throw new Error('Unbekannte Dokument-ID.')
    gespeicherteBindungPruefen(eintrag.dokument, input.tripId, input.originalItemId, input.ownerId)
    if (eintrag.dokument.zustand !== 'gespeichert' && eintrag.dokument.zustand !== 'loeschen_fehlgeschlagen' && eintrag.dokument.zustand !== 'planpunkt_geloescht_entscheid_offen') {
      throw new Error('Dokument ist nicht bestätigt gespeichert.')
    }
    this.letzteProtokollzeile = sicheresDokumentProtokoll(eintrag.dokument)
    return { dokument: dokumentKopie(eintrag.dokument), bytes: bytesKopie(eintrag.bytes) }
  }

  entfernen(input: {
    vertrag?: AbschnittsunterlagenVertrag
    documentId: string
    tripId: string
    originalItemId: string
    ownerId: string
    erwartetOwnerId: string
    expectedRevision: number
  }): void {
    if (!abschnittsunterlagenAktiv(input.vertrag)) throw new Error(ABSCHNITTSUNTERLAGEN_GESPERRT)
    eigentuemerPruefen(input.ownerId, input.erwartetOwnerId)
    const eintrag = this.#objekte.get(input.documentId)
    if (!eintrag) throw new Error('Unbekannte Dokument-ID.')
    gespeicherteBindungPruefen(eintrag.dokument, input.tripId, input.originalItemId, input.ownerId)
    if (input.expectedRevision !== this.#revision) throw new Error('Revisionskonflikt.')
    if (this.adapterFehler === 'loeschen') {
      this.adapterFehler = null
      eintrag.dokument = dokumentMetadatenLesen({ ...eintrag.dokument, zustand: 'loeschen_fehlgeschlagen' })
      this.letzteProtokollzeile = sicheresDokumentProtokoll(eintrag.dokument)
      throw new Error('Entfernen fehlgeschlagen.')
    }
    this.#objekte.delete(input.documentId)
    this.#nachClientRef.delete(`${eintrag.dokument.ownerId}:${eintrag.dokument.tripId}:${eintrag.dokument.clientRef}`)
    this.#revision += 1
    this.letzteProtokollzeile = `unterlage ${input.documentId} entfernt`
  }

  planpunktGeloescht(tripId: string, originalItemId: string, ownerId: string, erwartetOwnerId: string): Abschnittsdokument[] {
    eigentuemerPruefen(ownerId, erwartetOwnerId)
    const betroffen: Abschnittsdokument[] = []
    for (const eintrag of this.#objekte.values()) {
      if (eintrag.dokument.tripId === tripId && eintrag.dokument.originalItemId === originalItemId && eintrag.dokument.ownerId === ownerId) {
        eintrag.dokument = dokumentMetadatenLesen({ ...eintrag.dokument, zustand: 'planpunkt_geloescht_entscheid_offen' })
        betroffen.push(dokumentKopie(eintrag.dokument))
      }
    }
    return betroffen
  }

  verwaisteReferenzen(): string[] {
    const verwaist: string[] = []
    for (const [id, eintrag] of this.#objekte) {
      if (!eintrag.bytes || eintrag.bytes.byteLength !== eintrag.dokument.byteSize) verwaist.push(id)
      try { dokumentMetadatenLesen(eintrag.dokument) } catch { verwaist.push(id) }
    }
    for (const id of this.#nachClientRef.values()) {
      if (!this.#objekte.has(id)) verwaist.push(id)
    }
    return verwaist
  }
}

export function dokumenteBeiVerschiebungErhalten(
  dokumente: readonly Abschnittsdokument[],
  originalItemId: string,
): Abschnittsdokument[] {
  return dokumente.map((dokument) => {
    const kopie = dokumentMetadatenLesen(dokument)
    if (kopie.originalItemId !== originalItemId) return kopie
    return kopie
  })
}

export function neuerPlanpunktUebernimmtKeineDokumente(
  dokumente: readonly Abschnittsdokument[],
  neuerItemId: string,
): Abschnittsdokument[] {
  return dokumente.filter((dokument) => dokument.originalItemId === neuerItemId).map((dokument) => dokumentMetadatenLesen(dokument))
}

export function whatIfDarfDokumenteNichtVeraendern(
  original: readonly Abschnittsdokument[],
  variante: readonly Abschnittsdokument[],
): void {
  if (kanonischerDokumentenbestand(original) !== kanonischerDokumentenbestand(variante)) {
    throw new Error('What-if darf Originalunterlagen nicht verändern.')
  }
}

export function reiseaenderungSchleustKeineDokumenteEin(
  original: readonly Abschnittsdokument[],
  nachAenderung: readonly Abschnittsdokument[],
): void {
  if (kanonischerDokumentenbestand(original) !== kanonischerDokumentenbestand(nachAenderung)) {
    throw new Error('Reiseänderung darf keine Unterlagen einschleusen.')
  }
}

function enthaeltDokumentinhalt(wert: unknown): boolean {
  if (typeof wert === 'string') {
    return /JVBERi0|%PDF|iVBORw0KGgo|\/9j\//.test(wert) || /^data:(application\/pdf|image\/)/.test(wert)
  }
  if (wert instanceof Uint8Array) return wert.byteLength > 0
  if (Array.isArray(wert)) return wert.some(enthaeltDokumentinhalt)
  if (wert && typeof wert === 'object') {
    const eintrag = wert as Record<string, unknown>
    if ('bytes' in eintrag || 'documentId' in eintrag || 'mimeType' in eintrag && 'byteSize' in eintrag) return true
    return Object.values(eintrag).some(enthaeltDokumentinhalt)
  }
  return false
}

export function gastPersistenzOhneDokumentinhalt(roh: string): boolean {
  if (enthaeltDokumentinhalt(roh)) return false
  try {
    return !enthaeltDokumentinhalt(JSON.parse(roh) as unknown)
  } catch {
    return !/"bytes"\s*:/.test(roh)
  }
}

export function reiseJsonOhneDokumentvertrag(reise: Trip): boolean {
  return gastPersistenzOhneDokumentinhalt(JSON.stringify(reise))
}

export function abschnittsunterlagenUebernahmePruefen(
  dokumente: readonly Abschnittsdokument[],
  vertrag?: AbschnittsunterlagenVertrag,
): void {
  if (dokumente.length === 0) return
  if (!abschnittsunterlagenAktiv(vertrag)) throw new Error(ABSCHNITTSUNTERLAGEN_UEBERNAHME_GESPERRT)
  throw new Error(ABSCHNITTSUNTERLAGEN_UEBERNAHME_GESPERRT)
}

export function kommerzielleFelderUnveraendert(vorher: TripItem, nachher: TripItem): boolean {
  return vorher.bookingStatus === nachher.bookingStatus
    && vorher.bookingSource === nachher.bookingSource
    && vorher.bookingConfirmedAt === nachher.bookingConfirmedAt
    && vorher.provider === nachher.provider
    && vorher.externalRef === nachher.externalRef
    && vorher.bookingUrl === nachher.bookingUrl
    && vorher.priceAmount === nachher.priceAmount
    && vorher.priceCurrency === nachher.priceCurrency
    && vorher.connectionRef === nachher.connectionRef
}
