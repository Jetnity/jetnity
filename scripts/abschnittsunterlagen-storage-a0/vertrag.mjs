/**
 * A0-Pins des bestehenden Abschnittsunterlagen-Vertrags.
 * Liest nur vorhandene Dateien. Ändert keinen Produktcode.
 */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export const A0_AUSGANGSBASIS_SHA = 'c9016ecb13e7fce73e254a50da6b67cff2f63bb1'
export const BASIS_SHA = '945ebc84948eae116a6559cbda091bb3bb6a0179'
export const SYNC_AUSGANGS_HEAD = 'abc22584eccebcc6af6bd73c3fd06e9f239e57cf'
export const SYNC1_BASIS_SHA = 'd26f40edd14abfd99707fed3926c7b1e76eb94be'
export const PR_1370_MERGE = '3d156aaf07d013b3caec6369059bf1e23e7cb5a1'

export const GESCHUETZTE_DATEIEN = [
  'lib/trips/abschnittsunterlagen.ts',
  'lib/trips/abschnittsunterlagen.test.ts',
  'lib/trips/abschnittsunterlagen-b01-b05.test.ts',
  'docs/WORKSPACE_ABSCHNITTSUNTERLAGEN_2026-12-23.md',
  'docs/DATENBANK.md',
  'lib/trips/abbildung.ts',
  'lib/account/datenexport.ts',
  'types/trips.ts',
  'supabase/migrations/20260829140000_trip_item_commercial_provenance.sql',
  'docs/ACTIVE_WORK_STATUS.md',
  'DECISIONS.md',
  'package.json',
  '.github/workflows/ci.yml',
]

export const ERLAUBTE_NEUE_PFADE = [
  'docs/WORKSPACE_ABSCHNITTSUNTERLAGEN_STORAGE_A0_2026-12-26.md',
  'scripts/abschnittsunterlagen-storage-a0/',
]

export const IDENTITAETSFELDER = [
  'documentId',
  'tripId',
  'originalItemId',
  'ownerId',
  'displayName',
  'mimeType',
  'byteSize',
  'category',
]

export const ZULAESSIGE_MIME_TYPEN = ['application/pdf', 'image/jpeg', 'image/png']

export const DOKUMENT_KATEGORIEN = [
  'flugticket',
  'hotelbestaetigung',
  'mietwagen',
  'faehrticket',
  'bahnticket',
  'eintritt',
  'aktivitaet',
  'sonstige',
]

export const DOKUMENT_ZUSTAENDE = [
  'ausgewaehlt',
  'speichern_ausstehend',
  'speichern_fehlgeschlagen',
  'gespeichert',
  'loeschen_fehlgeschlagen',
  'planpunkt_geloescht_entscheid_offen',
]

export const VORGESCHLAGENE_MAX_DATEIGROESSE = 10 * 1024 * 1024
export const VORGESCHLAGENE_MAX_DOKUMENTE_JE_PLANPUNKT = 20
export const VORGESCHLAGENE_MAX_ANZEIGENAME = 180

export const PIN_HASHES = {
  'lib/trips/abschnittsunterlagen.ts': '160f4a62e1b2d9de250ee3af7ca3d1f16397b34ff07338ae2351f941f62e348c',
  'docs/WORKSPACE_ABSCHNITTSUNTERLAGEN_2026-12-23.md': 'f86f1e9ecc2a08926dca6c0982d035b9a265d316de056cbe9f62c79def0224ae',
  'docs/DATENBANK.md': '5310ff22afc3d818f281da658d2f491f183a894af3e6a6952c0aca1b5f964c6f',
  'lib/trips/abbildung.ts': 'c90987a1699bcae1a6e400ff76bdbb22f34d84afaf10f450a11945c3735b2509',
  'lib/account/datenexport.ts': '9e02991840edfd09fedc54d71e1268b0396df509772de74f113195a3abd2756d',
  'types/trips.ts': 'cdf7a10fa6060cc732e923c7e7239dafe58f26e1e79cd057e62ea14ebefcf3d4',
}

export function sha256Datei(wurzel, relativ) {
  return createHash('sha256').update(readFileSync(join(wurzel, relativ))).digest('hex')
}

export function dateiLesen(wurzel, relativ) {
  return readFileSync(join(wurzel, relativ), 'utf8')
}

function mussEnthalten(text, nadel, datei) {
  if (!text.includes(nadel)) {
    throw new Error(`Vertragsnadel fehlt in ${datei}: ${nadel}`)
  }
}

function darfNichtEnthalten(text, nadel, datei) {
  if (text.includes(nadel)) {
    throw new Error(`Unerwartete Vertragsnadel in ${datei}: ${nadel}`)
  }
}

export function vertragKonsistenzPruefen(wurzel) {
  const hashes = Object.fromEntries(GESCHUETZTE_DATEIEN.map((datei) => [datei, sha256Datei(wurzel, datei)]))
  for (const [datei, erwartet] of Object.entries(PIN_HASHES)) {
    if (hashes[datei] !== erwartet) {
      throw new Error(`Pin-Hash abweichend: ${datei}`)
    }
  }

  const vertrag = dateiLesen(wurzel, 'lib/trips/abschnittsunterlagen.ts')
  const doku = dateiLesen(wurzel, 'docs/WORKSPACE_ABSCHNITTSUNTERLAGEN_2026-12-23.md')
  const datenbank = dateiLesen(wurzel, 'docs/DATENBANK.md')
  const abbildung = dateiLesen(wurzel, 'lib/trips/abbildung.ts')
  const exportDatei = dateiLesen(wurzel, 'lib/account/datenexport.ts')
  const reiseAnlegen = dateiLesen(wurzel, 'supabase/migrations/20260829140000_trip_item_commercial_provenance.sql')
  const entscheidungen = dateiLesen(wurzel, 'DECISIONS.md')

  for (const feld of IDENTITAETSFELDER) {
    mussEnthalten(vertrag, `${feld}:`, 'lib/trips/abschnittsunterlagen.ts')
  }
  for (const mime of ZULAESSIGE_MIME_TYPEN) {
    mussEnthalten(vertrag, `'${mime}'`, 'lib/trips/abschnittsunterlagen.ts')
  }
  for (const zustand of DOKUMENT_ZUSTAENDE) {
    mussEnthalten(vertrag, `'${zustand}'`, 'lib/trips/abschnittsunterlagen.ts')
  }
  mussEnthalten(vertrag, 'VORGESCHLAGENE_MAX_DATEIGROESSE = 10 * 1024 * 1024', 'lib/trips/abschnittsunterlagen.ts')
  mussEnthalten(vertrag, 'VORGESCHLAGENE_MAX_DOKUMENTE_JE_PLANPUNKT = 20', 'lib/trips/abschnittsunterlagen.ts')
  mussEnthalten(vertrag, 'VORGESCHLAGENE_MAX_ANZEIGENAME = 180', 'lib/trips/abschnittsunterlagen.ts')
  mussEnthalten(vertrag, 'ABSCHNITTSUNTERLAGEN_UEBERNAHME_GESPERRT', 'lib/trips/abschnittsunterlagen.ts')
  mussEnthalten(vertrag, 'planpunkt_geloescht_entscheid_offen', 'lib/trips/abschnittsunterlagen.ts')
  mussEnthalten(doku, 'Keine zweite Reise- oder Planpunktidentität.', 'docs/WORKSPACE_ABSCHNITTSUNTERLAGEN_2026-12-23.md')
  mussEnthalten(doku, 'Die Gastübernahme vergibt für Planpunkte neue Datenbank-UUIDs.', 'docs/WORKSPACE_ABSCHNITTSUNTERLAGEN_2026-12-23.md')
  mussEnthalten(doku, 'storage.buckets` leer, keine Policy', 'docs/WORKSPACE_ABSCHNITTSUNTERLAGEN_2026-12-23.md')
  mussEnthalten(datenbank, 'Storage wird nicht verwendet: `storage.buckets` ist leer, und in `storage` existiert keine Policy.', 'docs/DATENBANK.md')
  mussEnthalten(datenbank, 'beide mit `ON DELETE CASCADE`', 'docs/DATENBANK.md')
  mussEnthalten(entscheidungen, 'ADR-0275', 'DECISIONS.md')
  mussEnthalten(entscheidungen, 'Die Gastübernahme vergibt neue Planpunkt-UUIDs.', 'DECISIONS.md')

  const itemAbbildung = abbildung.slice(abbildung.indexOf('items: tag.items.map'))
  darfNichtEnthalten(itemAbbildung.slice(0, 1800), 'id: punkt.id', 'lib/trips/abbildung.ts')
  mussEnthalten(reiseAnlegen, 'insert into public.trip_items (', 'reise_anlegen')
  darfNichtEnthalten(
    reiseAnlegen.slice(reiseAnlegen.indexOf('insert into public.trip_items ('), reiseAnlegen.indexOf('insert into public.trip_items (') + 400),
    '\n    id,',
    'reise_anlegen',
  )

  mussEnthalten(exportDatei, "KONTO_DATENEXPORT_SCHEMA_VERSION = 'jetnity.account-export.v2'", 'lib/account/datenexport.ts')
  darfNichtEnthalten(exportDatei, 'abschnittsunterlagen', 'lib/account/datenexport.ts')
  darfNichtEnthalten(exportDatei, 'trip_item_documents', 'lib/account/datenexport.ts')

  return {
    hashes,
    identitaet: IDENTITAETSFELDER,
    mimeTypen: ZULAESSIGE_MIME_TYPEN,
    zustaende: DOKUMENT_ZUSTAENDE,
    storageLeer: true,
    gastItemIdsNichtInNutzlast: true,
    reiseAnlegenVergibtNeueItemIds: true,
    exportOhneAbschnittsunterlagen: true,
    adr0275: true,
  }
}
