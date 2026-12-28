/**
 * Synthetisches Offline-Speichermodell für Abschnittsunterlagen Storage A0.
 * Keine echten Benutzerdokumente, keine externen Aufrufe, keine Installation.
 */
import { createHash } from 'node:crypto'
import {
  DOKUMENT_KATEGORIEN,
  DOKUMENT_ZUSTAENDE,
  VORGESCHLAGENE_MAX_ANZEIGENAME,
  VORGESCHLAGENE_MAX_DATEIGROESSE,
  VORGESCHLAGENE_MAX_DOKUMENTE_JE_PLANPUNKT,
  ZULAESSIGE_MIME_TYPEN,
} from './vertrag.mjs'

export const INTERNE_PHASEN = [
  'reserviert',
  'objekt_geschrieben',
  'bestaetigt',
  'loeschen_objekt',
  'entfernt',
]

export function objektPfad(ownerId, tripId, documentId) {
  for (const teil of [ownerId, tripId, documentId]) {
    if (!/^[A-Za-z0-9:_-]+$/.test(teil)) throw new Error('Objektpfad darf nur technische IDs enthalten.')
  }
  return `${ownerId}/${tripId}/${documentId}`
}

export function inhaltsHash(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

export function dateisignaturLesen(bytes) {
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

export function anzeigenameSicher(roh) {
  const ohnePfad = String(roh).replace(/\\/g, '/').split('/').pop() ?? ''
  const ohneSteuer = ohnePfad.replace(/[\u0000-\u001f\u007f]/g, '').trim()
  if (!ohneSteuer || ohneSteuer === '.' || ohneSteuer === '..') {
    throw new Error('Der Dateiname ist ungültig.')
  }
  return ohneSteuer.length > VORGESCHLAGENE_MAX_ANZEIGENAME
    ? ohneSteuer.slice(0, VORGESCHLAGENE_MAX_ANZEIGENAME)
    : ohneSteuer
}

function speicherBestaetigt(eintrag) {
  return eintrag.phase === 'bestaetigt'
}

function sichtbarerZustand(eintrag) {
  if (eintrag.planpunktGeloescht && speicherBestaetigt(eintrag) && !eintrag.loeschenFehlgeschlagen) {
    return 'planpunkt_geloescht_entscheid_offen'
  }
  if (eintrag.loeschenFehlgeschlagen && speicherBestaetigt(eintrag)) return 'loeschen_fehlgeschlagen'
  if (speicherBestaetigt(eintrag)) return 'gespeichert'
  if (eintrag.speichernFehlgeschlagen) return 'speichern_fehlgeschlagen'
  if (eintrag.phase === 'reserviert' || eintrag.phase === 'objekt_geschrieben' || eintrag.phase === 'loeschen_objekt') {
    return 'speichern_ausstehend'
  }
  return 'ausgewaehlt'
}

export class SynthetischerSpeicher {
  constructor() {
    this.metadaten = new Map()
    this.objekte = new Map()
    this.nachClientRef = new Map()
    this.reisen = new Map()
    this.audit = []
    this.naechsteId = 1
    this.adapterFehler = null
  }

  reiseAnlegen({ tripId, ownerId, itemIds, art = 'konto' }) {
    this.reisen.set(tripId, { tripId, ownerId, itemIds: new Set(itemIds), art, geloescht: false })
  }

  #reise(tripId) {
    const reise = this.reisen.get(tripId)
    if (!reise || reise.geloescht) throw new Error('Falsche Reise-ID.')
    return reise
  }

  #eigentuemer(ownerId, erwartet) {
    if (ownerId !== erwartet) throw new Error('Fremde Eigentümeridentität.')
  }

  #sicht(eintrag) {
    return {
      documentId: eintrag.documentId,
      tripId: eintrag.tripId,
      originalItemId: eintrag.originalItemId,
      ownerId: eintrag.ownerId,
      displayName: eintrag.displayName,
      mimeType: eintrag.mimeType,
      byteSize: eintrag.byteSize,
      category: eintrag.category,
      zustand: sichtbarerZustand(eintrag),
      clientRef: eintrag.clientRef,
      contentSha256: eintrag.contentSha256,
      objektPfad: eintrag.objektPfad,
      phase: eintrag.phase,
      speicherBestaetigt: speicherBestaetigt(eintrag),
      planpunktGeloescht: eintrag.planpunktGeloescht,
      bestandUngeklaert: Boolean(eintrag.bestandUngeklaert),
    }
  }

  #protokoll(eintrag, aktion) {
    this.audit.push({
      aktion,
      documentId: eintrag.documentId,
      tripId: eintrag.tripId,
      originalItemId: eintrag.originalItemId,
      ownerId: eintrag.ownerId,
      zustand: sichtbarerZustand(eintrag),
    })
  }

  speichern(input) {
    if (input.art === 'gast') throw new Error('Gastunterlagen bleiben ohne Speicherobjekt gesperrt.')
    this.#eigentuemer(input.ownerId, input.erwartetOwnerId)
    const reise = this.#reise(input.tripId)
    if (reise.ownerId !== input.ownerId) throw new Error('Fremde Eigentümeridentität.')
    if (reise.art === 'gast') throw new Error('Gastunterlagen bleiben ohne Speicherobjekt gesperrt.')
    if (!reise.itemIds.has(input.originalItemId)) throw new Error('Unbekannte Original-ID.')

    const displayName = anzeigenameSicher(input.fileName)
    if (!Number.isInteger(input.bytes.byteLength) || input.bytes.byteLength <= 0 || input.bytes.byteLength > VORGESCHLAGENE_MAX_DATEIGROESSE) {
      throw new Error('Die Dateigrösse ist ungültig.')
    }
    const signatur = dateisignaturLesen(input.bytes)
    if (!signatur || !ZULAESSIGE_MIME_TYPEN.includes(input.mimeType) || input.mimeType !== signatur) {
      throw new Error('Dieser Dateityp ist nicht zulässig.')
    }
    const category = input.category ?? null
    if (category !== null && !DOKUMENT_KATEGORIEN.includes(category)) {
      throw new Error('Ungültige Dokumentenkategorie.')
    }

    const schluessel = `${input.ownerId}:${input.tripId}:${input.clientRef}`
    const vorhandenId = this.nachClientRef.get(schluessel)
    if (vorhandenId) {
      const bestehend = this.metadaten.get(vorhandenId)
      if (!bestehend) throw new Error('Dokumentenreferenz ohne Speicherobjekt.')
      const gleicherAuftrag = bestehend.originalItemId === input.originalItemId
        && bestehend.displayName === displayName
        && bestehend.mimeType === signatur
        && bestehend.byteSize === input.bytes.byteLength
        && bestehend.category === category
        && bestehend.contentSha256 === inhaltsHash(input.bytes)
      if (!gleicherAuftrag) throw new Error('Retry-Konflikt.')
      if (bestehend.phase === 'bestaetigt') {
        const objekt = this.objekte.get(bestehend.objektPfad)
        if (!objekt || bestehend.bestandUngeklaert) {
          bestehend.bestandUngeklaert = true
          this.#protokoll(bestehend, 'bestaetigter_bestand_ungeklaert')
          throw new Error('Speichern fehlgeschlagen: bestätigter Bestand ungeklärt.')
        }
        return this.#sicht(bestehend)
      }
      return this.#schreibenAbschliessen(bestehend, input.bytes)
    }

    const amPunkt = [...this.metadaten.values()].filter((eintrag) => (
      eintrag.tripId === input.tripId
      && eintrag.originalItemId === input.originalItemId
      && eintrag.phase !== 'entfernt'
    ))
    if (amPunkt.length >= VORGESCHLAGENE_MAX_DOKUMENTE_JE_PLANPUNKT) {
      throw new Error('Die vorgeschlagene Mengengrenze ist erreicht.')
    }

    const documentId = `doc-${this.naechsteId}`
    this.naechsteId += 1
    const eintrag = {
      documentId,
      tripId: input.tripId,
      originalItemId: input.originalItemId,
      ownerId: input.ownerId,
      displayName,
      mimeType: signatur,
      byteSize: input.bytes.byteLength,
      category,
      clientRef: input.clientRef,
      contentSha256: inhaltsHash(input.bytes),
      objektPfad: objektPfad(input.ownerId, input.tripId, documentId),
      phase: 'reserviert',
      planpunktGeloescht: false,
      speichernFehlgeschlagen: false,
      loeschenFehlgeschlagen: false,
      bestandUngeklaert: false,
    }
    this.metadaten.set(documentId, eintrag)
    this.nachClientRef.set(schluessel, documentId)
    this.#protokoll(eintrag, 'reservieren')
    return this.#schreibenAbschliessen(eintrag, input.bytes)
  }

  #schreibenAbschliessen(eintrag, bytes) {
    if (this.adapterFehler === 'nach_reservierung') {
      this.adapterFehler = null
      eintrag.speichernFehlgeschlagen = true
      this.#protokoll(eintrag, 'speichern_fehlgeschlagen')
      throw new Error('Speichern fehlgeschlagen.')
    }
    if (this.adapterFehler === 'objekt_ohne_bestaetigung') {
      this.adapterFehler = null
      this.objekte.set(eintrag.objektPfad, new Uint8Array(bytes))
      eintrag.phase = 'objekt_geschrieben'
      eintrag.speichernFehlgeschlagen = true
      this.#protokoll(eintrag, 'objekt_unbestaetigt')
      throw new Error('Speichern fehlgeschlagen.')
    }
    this.objekte.set(eintrag.objektPfad, new Uint8Array(bytes))
    eintrag.phase = 'objekt_geschrieben'
    if (this.adapterFehler === 'nach_objekt') {
      this.adapterFehler = null
      eintrag.speichernFehlgeschlagen = true
      this.#protokoll(eintrag, 'bestaetigung_verloren')
      throw new Error('Speichern fehlgeschlagen.')
    }
    const objekt = this.objekte.get(eintrag.objektPfad)
    if (!objekt || objekt.byteLength !== eintrag.byteSize || inhaltsHash(objekt) !== eintrag.contentSha256) {
      eintrag.speichernFehlgeschlagen = true
      throw new Error('Speichern fehlgeschlagen.')
    }
    eintrag.phase = 'bestaetigt'
    eintrag.speichernFehlgeschlagen = false
    this.#protokoll(eintrag, 'gespeichert')
    return this.#sicht(eintrag)
  }

  oeffnen(input) {
    this.#eigentuemer(input.ownerId, input.erwartetOwnerId)
    const eintrag = this.metadaten.get(input.documentId)
    if (!eintrag || eintrag.phase === 'entfernt') throw new Error('Unbekannte Dokument-ID.')
    if (eintrag.ownerId !== input.ownerId) throw new Error('Fremde Eigentümeridentität.')
    if (eintrag.tripId !== input.tripId) throw new Error('Falsche Reise-ID.')
    if (eintrag.originalItemId !== input.originalItemId) throw new Error('Unbekannte Original-ID.')
    if (!speicherBestaetigt(eintrag)) {
      throw new Error('Dokument ist nicht bestätigt gespeichert.')
    }
    const objekt = this.objekte.get(eintrag.objektPfad)
    if (!objekt) throw new Error('Dokumentenreferenz ohne Speicherobjekt.')
    this.#protokoll(eintrag, 'oeffnen')
    return { dokument: this.#sicht(eintrag), bytes: new Uint8Array(objekt) }
  }

  entfernen(input) {
    this.#eigentuemer(input.ownerId, input.erwartetOwnerId)
    const eintrag = this.metadaten.get(input.documentId)
    if (!eintrag || eintrag.phase === 'entfernt') throw new Error('Unbekannte Dokument-ID.')
    if (eintrag.ownerId !== input.ownerId || eintrag.tripId !== input.tripId || eintrag.originalItemId !== input.originalItemId) {
      throw new Error('Fremde Eigentümeridentität.')
    }
    const vorherigePhase = eintrag.phase
    eintrag.phase = 'loeschen_objekt'
    if (this.adapterFehler === 'loeschen') {
      this.adapterFehler = null
      eintrag.phase = vorherigePhase
      if (vorherigePhase === 'bestaetigt') eintrag.loeschenFehlgeschlagen = true
      this.#protokoll(eintrag, 'loeschen_fehlgeschlagen')
      throw new Error('Entfernen fehlgeschlagen.')
    }
    this.objekte.delete(eintrag.objektPfad)
    if (this.objekte.has(eintrag.objektPfad)) throw new Error('Entfernen fehlgeschlagen.')
    this.nachClientRef.delete(`${eintrag.ownerId}:${eintrag.tripId}:${eintrag.clientRef}`)
    eintrag.phase = 'entfernt'
    eintrag.loeschenFehlgeschlagen = false
    this.metadaten.delete(eintrag.documentId)
    this.#protokoll(eintrag, 'entfernt')
  }

  planpunktGeloescht(tripId, originalItemId, ownerId, erwartetOwnerId) {
    this.#eigentuemer(ownerId, erwartetOwnerId)
    const reise = this.#reise(tripId)
    if (reise.ownerId !== ownerId) throw new Error('Fremde Eigentümeridentität.')
    reise.itemIds.delete(originalItemId)
    const betroffen = []
    for (const eintrag of this.metadaten.values()) {
      if (eintrag.tripId === tripId && eintrag.originalItemId === originalItemId && eintrag.ownerId === ownerId) {
        eintrag.planpunktGeloescht = true
        betroffen.push(this.#sicht(eintrag))
        this.#protokoll(eintrag, 'planpunkt_geloescht_entscheid_offen')
      }
    }
    return betroffen
  }

  entscheidPlanpunktUnterlagen(input) {
    this.#eigentuemer(input.ownerId, input.erwartetOwnerId)
    const betroffen = [...this.metadaten.values()].filter((eintrag) => (
      eintrag.tripId === input.tripId
      && eintrag.originalItemId === input.originalItemId
      && eintrag.ownerId === input.ownerId
      && eintrag.planpunktGeloescht
    ))
    if (input.entscheid === 'behalten_an_reise') {
      for (const eintrag of betroffen) this.#protokoll(eintrag, 'behalten_an_reise')
      return betroffen.map((eintrag) => this.#sicht(eintrag))
    }
    if (input.entscheid !== 'loeschen') throw new Error('Ohne ausdrücklichen Entscheid keine irreversible Löschung.')
    for (const eintrag of betroffen) {
      this.entfernen({
        documentId: eintrag.documentId,
        tripId: eintrag.tripId,
        originalItemId: eintrag.originalItemId,
        ownerId: eintrag.ownerId,
        erwartetOwnerId: input.erwartetOwnerId,
      })
    }
    return []
  }

  reiseLoeschen(tripId, ownerId, erwartetOwnerId) {
    this.#eigentuemer(ownerId, erwartetOwnerId)
    const reise = this.#reise(tripId)
    if (reise.ownerId !== ownerId) throw new Error('Fremde Eigentümeridentität.')
    const dokumente = [...this.metadaten.values()].filter((eintrag) => eintrag.tripId === tripId && eintrag.ownerId === ownerId)
    for (const eintrag of dokumente) {
      this.entfernen({
        documentId: eintrag.documentId,
        tripId,
        originalItemId: eintrag.originalItemId,
        ownerId,
        erwartetOwnerId,
      })
    }
    const restObjekt = [...this.objekte.keys()].some((pfad) => pfad.startsWith(`${ownerId}/${tripId}/`))
    if (restObjekt) throw new Error('Reiselöschung ohne bestätigte Objektlöschung.')
    reise.geloescht = true
    this.audit.push({ aktion: 'reise_geloescht', tripId, ownerId })
  }

  kontoLoeschen(ownerId, erwartetOwnerId) {
    this.#eigentuemer(ownerId, erwartetOwnerId)
    const reisen = [...this.reisen.values()].filter((reise) => reise.ownerId === ownerId && !reise.geloescht)
    for (const reise of reisen) this.reiseLoeschen(reise.tripId, ownerId, erwartetOwnerId)
    const rest = [...this.metadaten.values()].some((eintrag) => eintrag.ownerId === ownerId)
      || [...this.objekte.keys()].some((pfad) => pfad.startsWith(`${ownerId}/`))
    if (rest) throw new Error('Kontolöschung ohne bestätigte Objektlöschung.')
    this.audit.push({ aktion: 'konto_geloescht', ownerId })
  }

  #bestandUngeklaertFuer(ownerId) {
    return [...this.metadaten.values()].filter((eintrag) => (
      eintrag.ownerId === ownerId
      && speicherBestaetigt(eintrag)
      && !this.objekte.has(eintrag.objektPfad)
    ))
  }

  anzeige(ownerId, erwartetOwnerId) {
    this.#eigentuemer(ownerId, erwartetOwnerId)
    const ungeklaert = this.#bestandUngeklaertFuer(ownerId)
    return {
      vollstaendig: ungeklaert.length === 0,
      ungeklaerteFaelle: ungeklaert.map((eintrag) => eintrag.documentId),
      dokumente: [...this.metadaten.values()]
        .filter((eintrag) => eintrag.ownerId === ownerId)
        .map((eintrag) => this.#sicht(eintrag)),
    }
  }

  exportieren(ownerId, erwartetOwnerId) {
    this.#eigentuemer(ownerId, erwartetOwnerId)
    if (this.#bestandUngeklaertFuer(ownerId).length) {
      throw new Error('Export unvollständig: Referenz ohne Speicherobjekt.')
    }
    const dokumente = [...this.metadaten.values()]
      .filter((eintrag) => eintrag.ownerId === ownerId && speicherBestaetigt(eintrag))
      .map((eintrag) => {
        const objekt = this.objekte.get(eintrag.objektPfad)
        if (!objekt) throw new Error('Export unvollständig: Referenz ohne Speicherobjekt.')
        return {
          dokument: this.#sicht(eintrag),
          bytes: new Uint8Array(objekt),
        }
      })
    return {
      schema: 'jetnity.account-export.documents.a0-proposal',
      oeffentlicheUrl: null,
      vollstaendig: true,
      dokumente,
    }
  }

  verwaisteFinden() {
    const ohneObjekt = []
    const unbestaetigt = []
    const ohneMetadaten = []
    for (const eintrag of this.metadaten.values()) {
      if (speicherBestaetigt(eintrag) && !this.objekte.has(eintrag.objektPfad)) {
        ohneObjekt.push(eintrag.documentId)
      }
      if (eintrag.phase === 'reserviert' || eintrag.phase === 'objekt_geschrieben') {
        unbestaetigt.push(eintrag.documentId)
      }
    }
    for (const pfad of this.objekte.keys()) {
      const documentId = pfad.split('/')[2]
      const eintrag = this.metadaten.get(documentId)
      if (!eintrag || eintrag.objektPfad !== pfad) ohneMetadaten.push(pfad)
    }
    return { ohneObjekt, unbestaetigt, ohneMetadaten }
  }

  verwaisteBereinigen() {
    const fund = this.verwaisteFinden()
    for (const documentId of fund.ohneObjekt) {
      const eintrag = this.metadaten.get(documentId)
      if (!eintrag) continue
      eintrag.bestandUngeklaert = true
      this.#protokoll(eintrag, 'bestaetigter_bestand_ungeklaert')
    }
    for (const pfad of fund.ohneMetadaten) {
      this.objekte.delete(pfad)
      this.audit.push({ aktion: 'verwaistes_objekt_entfernt', objektPfad: pfad })
    }
    for (const eintrag of [...this.metadaten.values()]) {
      if (speicherBestaetigt(eintrag)) continue
      if (eintrag.phase === 'reserviert' || eintrag.phase === 'objekt_geschrieben') {
        if (eintrag.phase === 'objekt_geschrieben') this.objekte.delete(eintrag.objektPfad)
        this.nachClientRef.delete(`${eintrag.ownerId}:${eintrag.tripId}:${eintrag.clientRef}`)
        this.metadaten.delete(eintrag.documentId)
        this.audit.push({ aktion: 'unbestaetigte_reservierung_bereinigt', documentId: eintrag.documentId })
      }
    }
    return this.verwaisteFinden()
  }

  gastUebernahme(input) {
    if (input.dokumente?.length) {
      if (!input.zuordnung) {
        throw new Error('Unterlagen können bei der Gastübernahme noch nicht verlustfrei übernommen werden. Der Entwurf bleibt erhalten.')
      }
    } else {
      return { tripId: input.neueTripId, umgebunden: [] }
    }
    const umgebunden = []
    for (const dokument of input.dokumente) {
      const neu = input.zuordnung[dokument.originalItemId]
      if (!neu) throw new Error('Gastübernahme ohne stabile Planpunktzuordnung.')
      if (input.verboteneZuordnung === 'titel') {
        throw new Error('Keine Zuordnung über Titel, Position oder Datum.')
      }
      umgebunden.push({
        documentId: dokument.documentId,
        originalItemId: neu,
        ownerId: input.kontoOwnerId,
        tripId: input.neueTripId,
      })
    }
    return { tripId: input.neueTripId, umgebunden }
  }

  bestand() {
    return [...this.metadaten.values()].map((eintrag) => this.#sicht(eintrag))
  }
}

export function veroeffentlichteZustaende() {
  return [...DOKUMENT_ZUSTAENDE]
}
