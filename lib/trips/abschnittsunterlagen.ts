import { z } from 'zod'
import type { Trip, TripItem } from '@/types/trips'

/**
 * Prepared section-document contract.
 * Documents bind to Trip.id + TripItem.id. types/trips.ts stays the installed pin.
 * No productive storage, bucket, table, or product-path activation.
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

export function dokumentAuswahlLesen(input: {
  fileName: string
  mimeType: string
  bytes: Uint8Array
}): DokumentAuswahl {
  const displayName = anzeigenameSicher(input.fileName)
  if (input.bytes.byteLength <= 0 || input.bytes.byteLength > VORGESCHLAGENE_MAX_DATEIGROESSE) {
    throw new Error('Die Dateigrösse ist ungültig.')
  }
  const signatur = dateisignaturLesen(input.bytes)
  if (!signatur) throw new Error('Dieser Dateityp ist nicht zulässig.')
  if (!(ZULAESSIGE_MIME_TYPEN as readonly string[]).includes(input.mimeType)) {
    throw new Error('Dieser Dateityp ist nicht zulässig.')
  }
  if (input.mimeType !== signatur) {
    throw new Error('Dateityp und Dateiinhalt stimmen nicht überein.')
  }
  return {
    displayName,
    mimeType: signatur,
    byteSize: input.bytes.byteLength,
    bytes: input.bytes,
  }
}

export function sicheresDokumentProtokoll(dokument: Pick<Abschnittsdokument, 'documentId' | 'tripId' | 'originalItemId' | 'zustand'>): string {
  return `unterlage ${dokument.documentId} reise ${dokument.tripId} punkt ${dokument.originalItemId} zustand ${dokument.zustand}`
}

export function keineOeffentlicheDokumentUrl(wert: string | null | undefined): boolean {
  if (wert == null || wert === '') return true
  return !/^https?:\/\//i.test(wert) && !wert.includes('storage') && !wert.includes('token=')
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

  liste(tripId: string, originalItemId: string, ownerId: string): Abschnittsdokument[] {
    return [...this.#objekte.values()]
      .map((eintrag) => eintrag.dokument)
      .filter((dokument) => dokument.tripId === tripId && dokument.originalItemId === originalItemId && dokument.ownerId === ownerId)
      .sort((a, b) => a.documentId.localeCompare(b.documentId))
  }

  alleFuerReise(tripId: string, ownerId: string): Abschnittsdokument[] {
    return [...this.#objekte.values()]
      .map((eintrag) => eintrag.dokument)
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
    if (input.ownerId !== input.erwartetOwnerId) throw new Error('Fremde Eigentümeridentität.')
    if (input.reise.id.trim() === '') throw new Error('Falsche Reise-ID.')
    const punkt = originalPlanpunkt(input.reise, input.originalItemId)
    if (!punkt) throw new Error('Unbekannte Original-ID.')
    const vorhanden = this.#nachClientRef.get(`${input.ownerId}:${input.reise.id}:${input.clientRef}`)
    if (vorhanden) {
      const bestehend = this.#objekte.get(vorhanden)
      if (!bestehend) throw new Error('Dokumentenreferenz ohne Speicherobjekt.')
      if (bestehend.dokument.originalItemId !== input.originalItemId) {
        throw new Error('Retry darf die Originalbindung nicht ändern.')
      }
      return bestehend.dokument
    }
    if (input.expectedRevision !== this.#revision) throw new Error('Revisionskonflikt.')

    const amPunkt = this.liste(input.reise.id, input.originalItemId, input.ownerId)
    if (amPunkt.length >= VORGESCHLAGENE_MAX_DOKUMENTE_JE_PLANPUNKT) {
      throw new Error('Die vorgeschlagene Mengengrenze ist erreicht.')
    }

    if (this.adapterFehler === 'speichern') {
      this.adapterFehler = null
      throw new Error('Speichern fehlgeschlagen.')
    }

    const documentId = `doc-${this.#naechsteId}`
    this.#naechsteId += 1
    this.#revision += 1
    const dokument: Abschnittsdokument = {
      documentId,
      tripId: input.reise.id,
      originalItemId: punkt.id,
      ownerId: input.ownerId,
      displayName: input.auswahl.displayName,
      mimeType: input.auswahl.mimeType,
      byteSize: input.auswahl.byteSize,
      category: input.category ?? null,
      zustand: 'gespeichert',
      clientRef: input.clientRef,
      revision: this.#revision,
    }
    this.#objekte.set(documentId, { dokument, bytes: input.auswahl.bytes })
    this.#nachClientRef.set(`${input.ownerId}:${input.reise.id}:${input.clientRef}`, documentId)
    this.letzteProtokollzeile = sicheresDokumentProtokoll(dokument)
    return dokument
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
    if (input.ownerId !== input.erwartetOwnerId) throw new Error('Fremde Eigentümeridentität.')
    if (this.adapterFehler === 'laden') {
      this.adapterFehler = null
      throw new Error('Öffnen fehlgeschlagen.')
    }
    const eintrag = this.#objekte.get(input.documentId)
    if (!eintrag) throw new Error('Unbekannte Dokument-ID.')
    const dokument = eintrag.dokument
    if (dokument.tripId !== input.tripId) throw new Error('Falsche Reise-ID.')
    if (dokument.originalItemId !== input.originalItemId) throw new Error('Unbekannte Original-ID.')
    if (dokument.ownerId !== input.ownerId) throw new Error('Fremde Eigentümeridentität.')
    if (dokument.zustand !== 'gespeichert' && dokument.zustand !== 'loeschen_fehlgeschlagen' && dokument.zustand !== 'planpunkt_geloescht_entscheid_offen') {
      throw new Error('Dokument ist nicht bestätigt gespeichert.')
    }
    this.letzteProtokollzeile = sicheresDokumentProtokoll(dokument)
    return { dokument, bytes: eintrag.bytes }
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
    if (input.ownerId !== input.erwartetOwnerId) throw new Error('Fremde Eigentümeridentität.')
    if (input.expectedRevision !== this.#revision) throw new Error('Revisionskonflikt.')
    const eintrag = this.#objekte.get(input.documentId)
    if (!eintrag) throw new Error('Unbekannte Dokument-ID.')
    if (eintrag.dokument.tripId !== input.tripId) throw new Error('Falsche Reise-ID.')
    if (eintrag.dokument.originalItemId !== input.originalItemId) throw new Error('Unbekannte Original-ID.')
    if (this.adapterFehler === 'loeschen') {
      this.adapterFehler = null
      eintrag.dokument = { ...eintrag.dokument, zustand: 'loeschen_fehlgeschlagen' }
      this.letzteProtokollzeile = sicheresDokumentProtokoll(eintrag.dokument)
      throw new Error('Entfernen fehlgeschlagen.')
    }
    this.#objekte.delete(input.documentId)
    this.#nachClientRef.delete(`${eintrag.dokument.ownerId}:${eintrag.dokument.tripId}:${eintrag.dokument.clientRef}`)
    this.#revision += 1
    this.letzteProtokollzeile = `unterlage ${input.documentId} entfernt`
  }

  planpunktGeloescht(tripId: string, originalItemId: string, ownerId: string): Abschnittsdokument[] {
    const betroffen: Abschnittsdokument[] = []
    for (const eintrag of this.#objekte.values()) {
      if (eintrag.dokument.tripId === tripId && eintrag.dokument.originalItemId === originalItemId && eintrag.dokument.ownerId === ownerId) {
        eintrag.dokument = { ...eintrag.dokument, zustand: 'planpunkt_geloescht_entscheid_offen' }
        betroffen.push(eintrag.dokument)
      }
    }
    return betroffen
  }

  verwaisteReferenzen(): string[] {
    const verwaist: string[] = []
    for (const [id, eintrag] of this.#objekte) {
      if (!eintrag.bytes || eintrag.bytes.byteLength !== eintrag.dokument.byteSize) verwaist.push(id)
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
    if (dokument.originalItemId !== originalItemId) return dokument
    return { ...dokument }
  })
}

export function neuerPlanpunktUebernimmtKeineDokumente(
  dokumente: readonly Abschnittsdokument[],
  neuerItemId: string,
): Abschnittsdokument[] {
  return dokumente.filter((dokument) => dokument.originalItemId === neuerItemId)
}

export function whatIfDarfDokumenteNichtVeraendern(
  original: readonly Abschnittsdokument[],
  variante: readonly Abschnittsdokument[],
): void {
  const originalIds = original.map((dokument) => `${dokument.documentId}:${dokument.originalItemId}:${dokument.tripId}`).sort()
  const varianteIds = variante.map((dokument) => `${dokument.documentId}:${dokument.originalItemId}:${dokument.tripId}`).sort()
  if (originalIds.join('|') !== varianteIds.join('|')) {
    throw new Error('What-if darf Originalunterlagen nicht verändern.')
  }
}

export function reiseaenderungSchleustKeineDokumenteEin(
  original: readonly Abschnittsdokument[],
  nachAenderung: readonly Abschnittsdokument[],
): void {
  const bekannt = new Set(original.map((dokument) => dokument.documentId))
  for (const dokument of nachAenderung) {
    if (!bekannt.has(dokument.documentId)) {
      throw new Error('Reiseänderung darf keine Unterlagen einschleusen.')
    }
  }
}

export function gastPersistenzOhneDokumentinhalt(roh: string): boolean {
  if (/JVBERi0|%PDF|iVBORw0KGgo|\/9j\//.test(roh)) return false
  if (/"bytes"\s*:/.test(roh) || /data:application\/pdf|data:image\//.test(roh)) return false
  return true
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
