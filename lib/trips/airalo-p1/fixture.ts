// Synthetische AIRALO-P1-Fixtures. Keine echten Feed-, Konto- oder Affiliate-Daten.

import type { AiraloP1Angebot } from '@/lib/trips/airalo-p1/vertrag'

export const AIRALO_P1_SYNTHETISCHES_ZIEL = 'https://airalo-p1.invalid/synthetisch/angebot-jp-1'

export function airaloP1SynthetischeAngebote(): AiraloP1Angebot[] {
  return [
    {
      id: 'synth-jp-3gb-7',
      anbieter: 'Airalo',
      abdeckung: { art: 'land', code: 'JP' },
      daten: { art: 'volumen', wert: 3, einheit: 'GB' },
      gueltigkeitTage: 7,
      betrag: 11.5,
      waehrung: 'USD',
      preisstand: '2026-12-29',
      verfuegbarkeit: 'verfuegbar',
      netzbetreiber: 'Synthetic Mobile JP',
      affiliateZielReferenz: AIRALO_P1_SYNTHETISCHES_ZIEL,
    },
    {
      id: 'synth-jp-unlimited-15',
      anbieter: 'Airalo',
      abdeckung: { art: 'land', code: 'JP' },
      daten: { art: 'unlimited', belegt: true },
      gueltigkeitTage: 15,
      betrag: 27,
      waehrung: 'EUR',
      preisstand: '2026-12-29',
      verfuegbarkeit: 'verfuegbar',
      netzbetreiber: null,
      affiliateZielReferenz: 'https://airalo-p1.invalid/synthetisch/angebot-jp-2',
    },
    {
      id: 'synth-th-5gb-30',
      anbieter: 'Airalo',
      abdeckung: { art: 'land', code: 'TH' },
      daten: { art: 'volumen', wert: 5, einheit: 'GB' },
      gueltigkeitTage: 30,
      betrag: 16,
      waehrung: 'USD',
      preisstand: null,
      verfuegbarkeit: 'verfuegbar',
      netzbetreiber: 'Synthetic Mobile TH',
      affiliateZielReferenz: 'https://airalo-p1.invalid/synthetisch/angebot-th-1',
    },
    {
      id: 'synth-asien-1gb-7',
      anbieter: 'Airalo',
      abdeckung: { art: 'gebiet', name: 'Japan und Thailand', laender: ['JP', 'TH'] },
      daten: { art: 'volumen', wert: 1, einheit: 'GB' },
      gueltigkeitTage: 7,
      betrag: 9,
      waehrung: 'USD',
      preisstand: '2026-12-28',
      verfuegbarkeit: 'verfuegbar',
      netzbetreiber: null,
      affiliateZielReferenz: 'https://airalo-p1.invalid/synthetisch/angebot-asien-1',
    },
    {
      id: 'synth-ch-fremdwaehrung',
      anbieter: 'Airalo',
      abdeckung: { art: 'land', code: 'CH' },
      daten: { art: 'volumen', wert: 2, einheit: 'GB' },
      gueltigkeitTage: 14,
      betrag: 8.25,
      waehrung: 'GBP',
      preisstand: '2026-12-29',
      verfuegbarkeit: 'verfuegbar',
      netzbetreiber: 'Synthetic Mobile CH',
      affiliateZielReferenz: 'https://airalo-p1.invalid/synthetisch/angebot-ch-1',
    },
  ]
}

export function airaloP1UngueltigeAngebote(): unknown[] {
  return [
    { id: 'ohne-pflicht' },
    {
      id: 'erfundenes-land',
      anbieter: 'Airalo',
      abdeckung: { art: 'land', code: 'XX' },
      daten: { art: 'volumen', wert: 1, einheit: 'GB' },
      gueltigkeitTage: 7,
      betrag: 5,
      waehrung: 'USD',
      verfuegbarkeit: 'verfuegbar',
    },
    {
      id: 'unlimited-ohne-beleg',
      anbieter: 'Airalo',
      abdeckung: { art: 'land', code: 'JP' },
      daten: { art: 'unlimited', belegt: false },
      gueltigkeitTage: 7,
      betrag: 5,
      waehrung: 'USD',
      verfuegbarkeit: 'verfuegbar',
    },
    {
      id: 'klein-waehrung',
      anbieter: 'Airalo',
      abdeckung: { art: 'land', code: 'JP' },
      daten: { art: 'volumen', wert: 1, einheit: 'GB' },
      gueltigkeitTage: 7,
      betrag: 5,
      waehrung: 'usd',
      verfuegbarkeit: 'verfuegbar',
    },
  ]
}
