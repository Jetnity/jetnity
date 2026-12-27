#!/usr/bin/env node
// Synthetisches Beispiel einer mehrtägigen Rundreise.
// SYNC-1: nur getrennte Evidence-Ausgabe. Die historische Datei bleibt unverändert.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const wurzel = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const historisch = resolve(wurzel, 'scripts/workspace-rp02-d0/beispiel-rundreise.json')
const ausgabeDir = resolve(wurzel, 'scripts/workspace-rp02-d0/nachweise/sync-5fac559a')
const ziel = resolve(ausgabeDir, 'beispiel-rundreise.json')

const beispiel = {
  kennzeichnung: 'SYNTHETISCHES BEISPIEL — keine echte Reise, keine Persistenz, keine Koordinatenmutation',
  hinweis: 'Ortsnamen sind Beschriftungen. latitude und longitude bleiben null. Es gibt keine placeId und keinen Katalogabruf.',
  reise: {
    id: 'synth-rp02-d0-rundreise',
    title: 'Synthetische Rundreise Alpenvorland',
    origin: 'Synthetischer Start',
    originPlaceId: null,
    startDate: '2027-06-12',
    endDate: '2027-06-18',
    travellers: 2,
    currency: 'CHF',
    budgetAmount: null,
    status: 'planned',
    dayStageAssignmentMode: 'explicit',
    stages: [
      { id: 'synth-stage-a', position: 1, name: 'Synthetischer Ort A', countryCode: null, arrivalDate: '2027-06-12', departureDate: '2027-06-14', latitude: null, longitude: null, placeId: null },
      { id: 'synth-stage-b', position: 2, name: 'Synthetischer Ort B', countryCode: null, arrivalDate: '2027-06-14', departureDate: '2027-06-17', latitude: null, longitude: null, placeId: null },
      { id: 'synth-stage-c', position: 3, name: 'Synthetischer Ort C', countryCode: null, arrivalDate: '2027-06-17', departureDate: '2027-06-18', latitude: null, longitude: null, placeId: null },
    ],
    days: [
      {
        id: 'synth-day-1', dayIndex: 1, dayDate: '2027-06-12', stageId: 'synth-stage-a', title: null,
        items: [
          { id: 'synth-item-flug-hin', kind: 'flight', title: 'Synthetischer Hinflug', dayId: 'synth-day-1', stageId: 'synth-stage-a', startsOn: '2027-06-12', startsAt: '08:10', endsOn: '2027-06-12', endsAt: '09:05', bookingStatus: 'booked', bookingSource: 'user', bookingConfirmedAt: '2027-05-01T10:00:00.000Z', priceAmount: 180, priceCurrency: 'CHF', provider: null, originName: 'Synthetischer Start', destinationName: 'Synthetischer Ort A' },
          { id: 'synth-item-stay-a', kind: 'stay', title: 'Synthetische Unterkunft A', dayId: 'synth-day-1', stageId: 'synth-stage-a', startsOn: '2027-06-12', startsAt: '15:00', endsOn: '2027-06-14', endsAt: '10:00', bookingStatus: 'booked', bookingSource: 'user', bookingConfirmedAt: '2027-05-02T10:00:00.000Z', priceAmount: 320, priceCurrency: 'CHF', provider: null },
        ],
      },
      {
        id: 'synth-day-2', dayIndex: 2, dayDate: '2027-06-13', stageId: 'synth-stage-a', title: null,
        items: [
          { id: 'synth-item-aktiv-a', kind: 'activity', title: 'Synthetischer Spaziergang A', dayId: 'synth-day-2', stageId: 'synth-stage-a', startsOn: '2027-06-13', startsAt: '10:00', endsOn: '2027-06-13', endsAt: '12:00', bookingStatus: 'unconfirmed', bookingSource: null, bookingConfirmedAt: null, priceAmount: null, priceCurrency: null, provider: null },
        ],
      },
      {
        id: 'synth-day-3', dayIndex: 3, dayDate: '2027-06-14', stageId: 'synth-stage-b', title: null,
        items: [
          { id: 'synth-item-bahn', kind: 'transfer', title: 'Synthetische Bahn A nach B', dayId: 'synth-day-3', stageId: 'synth-stage-a', startsOn: '2027-06-14', startsAt: '11:20', endsOn: '2027-06-14', endsAt: '13:05', bookingStatus: 'unconfirmed', bookingSource: null, bookingConfirmedAt: null, priceAmount: 42, priceCurrency: 'CHF', provider: null, mobilityMode: 'rail', originName: 'Synthetischer Ort A', destinationName: 'Synthetischer Ort B' },
          { id: 'synth-item-stay-b', kind: 'stay', title: 'Synthetische Unterkunft B', dayId: 'synth-day-3', stageId: 'synth-stage-b', startsOn: '2027-06-14', startsAt: '16:00', endsOn: '2027-06-17', endsAt: '10:00', bookingStatus: 'unconfirmed', bookingSource: null, bookingConfirmedAt: null, priceAmount: 410, priceCurrency: 'CHF', provider: null },
        ],
      },
      {
        id: 'synth-day-4', dayIndex: 4, dayDate: '2027-06-15', stageId: 'synth-stage-b', title: null,
        items: [
          { id: 'synth-item-aktiv-b', kind: 'activity', title: 'Synthetische Besichtigung B', dayId: 'synth-day-4', stageId: 'synth-stage-b', startsOn: '2027-06-15', startsAt: null, endsOn: null, endsAt: null, bookingStatus: 'unconfirmed', bookingSource: null, bookingConfirmedAt: null, priceAmount: null, priceCurrency: null, provider: null },
        ],
      },
      { id: 'synth-day-5', dayIndex: 5, dayDate: '2027-06-16', stageId: 'synth-stage-b', title: null, items: [] },
      {
        id: 'synth-day-6', dayIndex: 6, dayDate: '2027-06-17', stageId: 'synth-stage-c', title: null,
        items: [
          { id: 'synth-item-bus', kind: 'transfer', title: 'Synthetischer Bus B nach C', dayId: 'synth-day-6', stageId: 'synth-stage-b', startsOn: '2027-06-17', startsAt: '09:40', endsOn: '2027-06-17', endsAt: '11:15', bookingStatus: 'unconfirmed', bookingSource: null, bookingConfirmedAt: null, priceAmount: 18, priceCurrency: 'CHF', provider: null, mobilityMode: 'bus', originName: 'Synthetischer Ort B', destinationName: 'Synthetischer Ort C' },
        ],
      },
      {
        id: 'synth-day-7', dayIndex: 7, dayDate: '2027-06-18', stageId: 'synth-stage-c', title: null,
        items: [
          { id: 'synth-item-flug-rueck', kind: 'flight', title: 'Synthetischer Rückflug', dayId: 'synth-day-7', stageId: 'synth-stage-c', startsOn: '2027-06-18', startsAt: '17:30', endsOn: '2027-06-18', endsAt: '18:25', bookingStatus: 'booked', bookingSource: 'user', bookingConfirmedAt: '2027-05-01T10:00:00.000Z', priceAmount: 180, priceCurrency: 'CHF', provider: null, originName: 'Synthetischer Ort C', destinationName: 'Synthetischer Start' },
        ],
      },
    ],
    ohneTag: [
      { id: 'synth-item-notiz', kind: 'note', title: 'Synthetische Notiz ohne Tag', dayId: null, stageId: 'synth-stage-b', startsOn: null, startsAt: null, endsOn: null, endsAt: null, bookingStatus: 'unconfirmed', bookingSource: null, bookingConfirmedAt: null, priceAmount: null, priceCurrency: null, provider: null },
    ],
  },
  lesarten: {
    aufenthalt: ['synth-stage-a', 'synth-stage-b', 'synth-stage-c'],
    tagesaktivitaet: ['synth-item-aktiv-a', 'synth-item-aktiv-b'],
    transportabschnitt: ['synth-item-flug-hin', 'synth-item-bahn', 'synth-item-bus', 'synth-item-flug-rueck'],
    bestaetigteBuchungenUnveraenderlich: ['synth-item-flug-hin', 'synth-item-stay-a', 'synth-item-flug-rueck'],
    leererTag: 'synth-day-5',
    ohneTag: 'synth-item-notiz',
  },
}

const koordinaten = JSON.stringify(beispiel).match(/"latitude":\s*(?!null)|"longitude":\s*(?!null)/)
if (koordinaten) {
  throw new Error('Das synthetische Beispiel darf keine Koordinatenwerte tragen.')
}

const historischInhalt = readFileSync(historisch, 'utf8')
const neuInhalt = `${JSON.stringify(beispiel, null, 2)}\n`
if (historischInhalt !== neuInhalt) {
  throw new Error('Das synthetische Beispiel weicht fachlich von der historischen Evidence ab.')
}

mkdirSync(ausgabeDir, { recursive: true })
writeFileSync(ziel, neuInhalt)
console.log(JSON.stringify({
  beispiel: ziel,
  historischeDateiUnveraendert: historisch,
  tage: beispiel.reise.days.length,
  etappen: beispiel.reise.stages.length,
  koordinaten: 'alle null',
}, null, 2))
