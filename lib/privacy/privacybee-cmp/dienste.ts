import type { CmpRead } from './schnappschuss'
import { CMP_OPTIONAL_CATEGORIES, type CmpOptionalCategory } from './vertrag'

// Technical minima only. A purpose never replaces an independent release.
// Work CMP-DIENSTVERZEICHNIS-FINAL-1-R1/R2/R3. Directory labels are never
// sufficient permission. Existing, stricter widget contracts still apply.
export const VERZEICHNIS = Object.freeze({
  vercel: 'notwendig',
  supabase: 'notwendig',
  privacyBee: 'notwendig',
  travelpayouts: 'Marketing',
  googleMaps: 'Marketing / Media',
  openWeather: 'Serverseitiges Reisewetter',
  openStreetMap: 'Externe Inhalte',
  unsplash: 'Externe Inhalte',
  stay22: 'Marketing',
  getYourGuide: 'Marketing',
  integrationAnalyzer: 'Statistik zusätzlich zu GetYourGuide',
  viator: 'Marketing',
  discoverCars: 'Marketing',
  twelveGoAffiliate: 'Marketing',
})

function required(...categories: [CmpOptionalCategory, ...CmpOptionalCategory[]]) {
  return Object.freeze(categories)
}
const all = required(...CMP_OPTIONAL_CATEGORIES)
const marketing = required('AD_STORAGE', 'AD_USER_DATA', 'AD_PERSONALIZATION')

export const DIENSTE = Object.freeze({
  travelpayouts: all,
  // PO exception (19:36 CET). No CMP permission, even for all categories.
  // Both surfaces require their own in-memory grant until a distinct
  // functional choice is documented. PERSONALIZATION_STORAGE tracks ads.
  googleMaps: null,
  openWeather: null,
  openStreetMap: all,
  unsplash: null,
  stay22: all,
  getYourGuide: all,
  integrationAnalyzer: required('ANALYTICS_STORAGE'), // additional, never standalone
  viator: all,
  discoverCars: marketing,
  twelveGoAffiliate: required('AD_STORAGE', 'AD_USER_DATA'),
  twelveGoWidget: required('ANALYTICS_STORAGE'),
})

// No verified server-side consent path for these two services. Assigning
// categories later must not by itself enable SSR, API requests or callbacks.
const serverHold = Object.freeze({ unsplash: true, discoverCars: true })
export function ohneServerfreigabe(dienst: keyof typeof serverHold): boolean {
  return DIENSTE[dienst] === null || serverHold[dienst]
}

export function zweckErfuellt(dienst: keyof typeof DIENSTE, read: CmpRead): boolean {
  if (dienst === 'integrationAnalyzer' && !zweckErfuellt('getYourGuide', read)) return false
  const keys = DIENSTE[dienst]
  return read.status === 'explicit' && Array.isArray(keys) && keys.length > 0
    && keys.every((key: CmpOptionalCategory) => read.consents[key] === true)
}
