#!/usr/bin/env node
// RP-02-D0-SYNC-1: Inventar auf der Zielbasis main 5fac559a.
// Historische inventar.json bleibt unverändert. Neue Ausgabe nur unter nachweise/sync-5fac559a/.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const wurzel = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const BASIS = '5fac559aa4b5518e31669dc6235618b06bfac33a'
const HISTORISCH = 'e14cdfabc550455be0147c3cf0ac73938a8a38d3'
const AUSGABE = resolve(wurzel, 'scripts/workspace-rp02-d0/nachweise/sync-5fac559a')
const lesen = (pfad) => readFileSync(resolve(wurzel, pfad), 'utf8')
const git = (...args) => {
  try {
    return execFileSync('git', args, { cwd: wurzel, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    return ''
  }
}

const dateien = {
  typen: 'types/trips.ts',
  reiseplan: 'lib/trips/reiseplan.ts',
  aufenthalt: 'lib/trips/aufenthalt.ts',
  agenda: 'lib/trips/etappen-tagesagenda.ts',
  navigator: 'lib/trips/trip-plan-premium-experience-4.ts',
  timeline: 'lib/trips/trip-timeline-core-1.ts',
  chronologie: 'lib/trips/n12-chronology-1/laeufe.ts',
  manuell: 'lib/trips/manuelle-reisedaten.ts',
  buchung: 'lib/trips/buchung.ts',
  punktAendern: 'lib/trips/trip-plan-integrated/manual.ts',
  karte: 'lib/maps/trip-map.ts',
  kanten: 'lib/mobility/kanten.ts',
  plan: 'components/trips/TripWorkspacePlan.tsx',
  tagesleiste: 'components/trips/reiseplan/Tagesleiste.tsx',
  tagesansicht: 'components/trips/reiseplan/Tagesansicht.tsx',
  aufenthaltUi: 'components/trips/reiseplan/Aufenthalt.tsx',
  etappenTage: 'components/trips/reiseplan/EtappenTage.tsx',
  route: 'components/trips/reiseplan/Route.tsx',
  strecke: 'components/trips/reiseplan/Strecke.tsx',
  planEintrag: 'components/trips/reiseplan/PlanEintrag.tsx',
  rahmen: 'components/trips/reiseplan/PlanRahmen.tsx',
  css: 'components/trips/reiseplan/etappen.css',
  inDeinerReise: 'components/trips/reiseplan/InDeinerReise.tsx',
  organisieren: 'components/trips/organisieren/Organisieren.tsx',
  shell: 'components/workspace/WorkspaceShell.tsx',
  shellCss: 'components/workspace/workspace.css',
  schema: 'supabase/migrations/20260817120000_reiseschema.sql',
}

for (const pfad of Object.values(dateien)) {
  if (!existsSync(resolve(wurzel, pfad))) throw new Error(`Pflichtdatei fehlt: ${pfad}`)
}

const inhalt = Object.fromEntries(Object.entries(dateien).map(([name, pfad]) => [name, lesen(pfad)]))

const symbole = {
  TripItem: /export type TripItem = \{/.test(inhalt.typen),
  TripDay: /export type TripDay = \{/.test(inhalt.typen),
  TripStageKoordinaten: /export type TripStage = \{[\s\S]*latitude: number \| null[\s\S]*longitude: number \| null/.test(inhalt.typen),
  TripItemOhneKoordinaten: !/export type TripItem = \{[\s\S]*latitude/.test(inhalt.typen.split('export type TripDay')[0]),
  planStrecken: /export function planStrecken/.test(inhalt.reiseplan),
  verschiebeAenderung: /export function verschiebeAenderung/.test(inhalt.reiseplan),
  tageNachAufenthalt: /export function tageNachAufenthalt/.test(inhalt.reiseplan),
  aufenthalte: /export function aufenthalte/.test(inhalt.aufenthalt),
  etappenAgenda: /export function etappenAgenda/.test(inhalt.agenda),
  planTagNavigator: /export function planTagNavigator/.test(inhalt.navigator),
  tagStreifenZiel: /export function tagStreifenZiel/.test(inhalt.navigator),
  tagesTimelineAbleiten: /export function tagesTimelineAbleiten/.test(inhalt.timeline),
  chronologischeLaeufe: /export function chronologischeLaeufe/.test(inhalt.chronologie),
  manuellBearbeitbar: /export function manuellBearbeitbar/.test(inhalt.manuell),
  istGebucht: /export function istGebucht/.test(inhalt.buchung),
  punktAendern: /export function punktAendern/.test(inhalt.punktAendern),
  tripMapStops: /export function tripMapStops/.test(inhalt.karte),
}

const ui = {
  tagesleisteOhneStoppVorschau: !/vorschau|punkt\.title/.test(inhalt.tagesleiste) && /tag\.items\.length > 0/.test(inhalt.tagesleiste),
  tagesleisteNurPunkt: /h-1 w-1 rounded-full/.test(inhalt.tagesleiste),
  tagesansichtHinzufuegen: /Eintrag hinzufügen/.test(inhalt.tagesansicht),
  hinzufuegenDefaultActivity: /kind: 'activity'/.test(inhalt.plan),
  etappenTageVorschau: /tag\.vorschau\.map/.test(inhalt.etappenTage),
  keinDragAndDrop: !/draggable|onDragStart|onDrop/.test(inhalt.plan + inhalt.planEintrag + inhalt.tagesansicht),
  verschiebenPerSelect: /TagWaehlen/.test(inhalt.planEintrag) && /Neuer Tag/.test(inhalt.planEintrag),
  karteNurEtappen: /trip\.stages/.test(inhalt.karte) && !/trip\.days/.test(inhalt.karte),
  schemaStagesKoordinaten: /latitude numeric/.test(inhalt.schema) && /trip_stages/.test(inhalt.schema),
  schemaItemsOhneKoordinaten: !/create table public\.trip_items \([\s\S]*latitude/.test(inhalt.schema),
  sidebarAb64rem: /@media \(min-width: 64rem\)/.test(inhalt.shellCss),
  sidebarInhaltAufSchiene: /margin-left: var\(--workspace-rail-width\)/.test(inhalt.shellCss),
  planKarteAb56rem: /@container reiseplan \(min-width: 56rem\)/.test(inhalt.css),
  planSchmal30rem: /@container reiseplan \(max-width: 30rem\)/.test(inhalt.css),
  planRahmenKante: /data-plan-rahmen/.test(inhalt.rahmen),
  inDeinerReiseImPlan: /<InDeinerReise /.test(inhalt.plan),
  inDeinerReiseBestand: /organisierenBestand/.test(inhalt.inDeinerReise) && /In deiner Reise/.test(inhalt.inDeinerReise),
  organisierenOhneBestand: !/Das hast du schon|OrganisierenBestand/.test(inhalt.organisieren),
}

const tests = [
  'lib/trips/reiseplan.test.ts',
  'lib/trips/etappen-tagesagenda.test.ts',
  'lib/trips/trip-plan-premium-experience-4.test.ts',
  'lib/trips/trip-timeline-core-1.test.ts',
  'lib/trips/n12-chronology-1/laeufe.test.ts',
  'lib/trips/aufenthalt.test.ts',
  'lib/trips/buchung.test.ts',
  'lib/maps/runtime.test.ts',
  'lib/trips/ux-u1b-route-detail-1/browser.test.ts',
  'lib/trips/ux-u1c-route-design-alignment-1/workspace-browser.test.ts',
  'lib/trips/n12-chronology-1/browser.test.ts',
  'lib/trips/reiseplan-rp01.test.ts',
].map((pfad) => ({ pfad, vorhanden: existsSync(resolve(wurzel, pfad)) }))

const referenz = 'origin/integration/workspace-a-d-20261227'
const referenzKopf = git('rev-parse', referenz)
const rp01 = {
  historischeLesereferenz: {
    pr: 1407,
    branch: 'integration/workspace-a-d-20261227',
    erwartet: '1829e74eddb8b9528f9539aec567a73205223869',
    kopf: referenzKopf || null,
    erreichbar: referenzKopf === '1829e74eddb8b9528f9539aec567a73205223869',
    damalsNurLesend: true,
    inDeinerReiseDamalsAufAlterMain: Boolean(git('rev-parse', `${HISTORISCH}:components/trips/reiseplan/InDeinerReise.tsx`)),
  },
  mainBestand: {
    zielbasis: BASIS,
    inDeinerReiseAufMain: existsSync(resolve(wurzel, 'components/trips/reiseplan/InDeinerReise.tsx')),
    blob: git('rev-parse', `${BASIS}:components/trips/reiseplan/InDeinerReise.tsx`) || null,
    rp01Test: existsSync(resolve(wurzel, 'lib/trips/reiseplan-rp01.test.ts')),
    rp01Stand: existsSync(resolve(wurzel, 'scripts/reiseplan-rp01/STAND.md'))
      ? lesen('scripts/reiseplan-rp01/STAND.md').split('\n')[0]
      : null,
  },
}

const fehlendeSymbole = Object.entries(symbole).filter(([, da]) => !da).map(([name]) => name)
const fehlendeUi = Object.entries(ui).filter(([, da]) => !da).map(([name]) => name)
const fehlendeTests = tests.filter((eintrag) => !eintrag.vorhanden).map((eintrag) => eintrag.pfad)
if (!rp01.mainBestand.inDeinerReiseAufMain) fehlendeUi.push('inDeinerReiseAufMain')
if (rp01.historischeLesereferenz.inDeinerReiseDamalsAufAlterMain) fehlendeUi.push('historischeMainOhneInDeinerReise')

const inventar = {
  nachweis: 'workspace-rp02-d0-sync-inventar',
  historischeBasis: HISTORISCH,
  zielbasis: BASIS,
  kopf: git('rev-parse', 'HEAD'),
  dateien,
  symbole,
  ui,
  tests,
  rp01,
  luecken: { symbole: fehlendeSymbole, ui: fehlendeUi, tests: fehlendeTests },
}

mkdirSync(AUSGABE, { recursive: true })
writeFileSync(resolve(AUSGABE, 'inventar.json'), `${JSON.stringify(inventar, null, 2)}\n`)
if (fehlendeSymbole.length || fehlendeUi.length || fehlendeTests.length) {
  console.error(JSON.stringify(inventar.luecken, null, 2))
  process.exit(1)
}
console.log(JSON.stringify({
  nachweis: inventar.nachweis,
  symbole: Object.keys(symbole).length,
  tests: tests.length,
  inDeinerReiseAufMain: rp01.mainBestand.inDeinerReiseAufMain,
}, null, 2))
