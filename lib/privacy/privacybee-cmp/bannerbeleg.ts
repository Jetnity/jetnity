import type { CmpOptionalCategory } from './vertrag'

// Work R2/R3: the current banner couples personalization to advertising.
// Bind only a documented, independently selectable purpose. Neither a
// directory label nor an ad bit can serve as the map or weather contract.
// PERSONALIZATION_STORAGE is a candidate for an optional function only
// after the text, isolated choice and withdrawal have all been verified.
type Funktionszweck = readonly [Extract<CmpOptionalCategory, 'PERSONALIZATION_STORAGE'>] | null

export const BANNERZWECK_BELEGT: Readonly<{
  googleMaps: Funktionszweck
  openWeather: Funktionszweck
}> = Object.freeze({
  googleMaps: null,
  openWeather: null,
})
