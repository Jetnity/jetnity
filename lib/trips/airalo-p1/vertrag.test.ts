import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { airaloP1AffiliateUmwandeln, AIRALO_P1_TRAVELPAYOUTS_VORLAGE } from '@/lib/providers/airalo/affiliate'
import { airaloP1FeedLesen, airaloP1Provider } from '@/lib/providers/airalo/port'
import { AIRALO_P1_HINWEIS } from '@/components/trips/organisieren/esim/InternetUnterwegs'
import { AIRALO_P1_EINWILLIGUNGEN, airaloP1EinwilligungErlaubt, airaloP1EinwilligungLesen } from '@/lib/trips/airalo-p1/einwilligung'
import { AIRALO_P1_SYNTHETISCHES_ZIEL, airaloP1SynthetischeAngebote, airaloP1UngueltigeAngebote } from '@/lib/trips/airalo-p1/fixture'
import { airaloP1LandZulaessig, airaloP1ReiseLaender } from '@/lib/trips/airalo-p1/laender'
import { airaloP1PreisText } from '@/lib/trips/airalo-p1/preis'
import {
  AIRALO_P1_ANBIETER,
  AIRALO_P1_WAEHRUNGEN,
  airaloP1AbdeckungTrifft,
  airaloP1AngebotLesen,
  airaloP1AngeboteFuerLand,
  airaloP1AngeboteLesen,
  airaloP1KalenderdatumZulaessig,
  airaloP1WaehrungZulaessig,
} from '@/lib/trips/airalo-p1/vertrag'
import {
  AIRALO_P1_SPAETERE_ZIEL_HOSTS,
  AIRALO_P1_SYNTHETISCHER_HOST,
  AIRALO_P1_SYNTHETISCHER_PFAD,
  airaloP1KaufEntscheiden,
  airaloP1SpaeteresZielZulaessig,
  airaloP1SynthetischesZielZulaessig,
} from '@/lib/trips/airalo-p1/weiterleitung'
import {
  AIRALO_P1_AKTIVIERUNGSENTSCHEID,
  AIRALO_P1_FEED_ANSCHLUSS,
  AIRALO_P1_ZUSTAND,
  airaloP1ProduktPfad,
  airaloP1ProduktSichtbar,
} from '@/lib/trips/airalo-p1/zustand'

describe('AIRALO-P1 Vertrag', () => {
  test('Standardzustand bleibt PREPARED_DISABLED, auch mit Flag und Feed', () => {
    assert.equal(AIRALO_P1_ZUSTAND, 'PREPARED_DISABLED')
    assert.equal(AIRALO_P1_FEED_ANSCHLUSS, false)
    assert.equal(AIRALO_P1_AKTIVIERUNGSENTSCHEID, false)
    assert.equal(AIRALO_P1_ANBIETER, 'Airalo')
    assert.equal(AIRALO_P1_HINWEIS.includes('Airalo'), true)
    assert.deepEqual([...AIRALO_P1_EINWILLIGUNGEN], ['erteilt', 'fehlend', 'verweigert', 'unbekannt', 'widerrufen'])
    assert.equal(AIRALO_P1_SYNTHETISCHES_ZIEL.startsWith('https://airalo-p1.invalid/synthetisch/'), true)
    assert.equal(AIRALO_P1_SYNTHETISCHER_HOST, 'airalo-p1.invalid')
    assert.equal(AIRALO_P1_SYNTHETISCHER_PFAD, '/synthetisch/')
    assert.deepEqual([...AIRALO_P1_SPAETERE_ZIEL_HOSTS], ['airalo.com', 'www.airalo.com', 'tp.media'])
    assert.equal(airaloP1AbdeckungTrifft({ art: 'land', code: 'JP' }, 'JP'), true)
    assert.equal(airaloP1ProduktSichtbar({ flag: true, feedAngeschlossen: true, konfigurationGueltig: true, aktivierungsentscheid: true }), false)
    assert.deepEqual(airaloP1ProduktPfad({ flag: '1', query: '?airalo=1', localStorageWert: 'an' }), {
      sichtbar: false,
      zustand: 'PREPARED_DISABLED',
      feedAnschluss: false,
      aktivierungsentscheid: false,
    })
    assert.deepEqual(airaloP1Provider().angeboteLesen('JP'), { zustand: 'PREPARED_DISABLED', angebote: [], angefragt: false })
    assert.deepEqual(airaloP1FeedLesen(), { zustand: 'PREPARED_DISABLED', feed: null, schema: null })
  })

  test('Länderwahl nimmt kanonische Codes, Dedupliziert und rät nichts', () => {
    assert.deepEqual(airaloP1ReiseLaender([{ countryCode: 'JP' }]).laender, ['JP'])
    assert.deepEqual(airaloP1ReiseLaender([{ countryCode: 'JP' }, { countryCode: 'TH' }, { countryCode: 'JP' }]).laender, ['JP', 'TH'])
    const fehlend = airaloP1ReiseLaender([{ countryCode: null }, { countryCode: '' }, { countryCode: 'xx' }, { countryCode: 'TH/KH' }, { countryCode: 'XK' }])
    assert.deepEqual(fehlend.laender, [])
    assert.equal(fehlend.fehlend, 2)
    assert.deepEqual(fehlend.ungueltig, ['XK'])
    assert.deepEqual(fehlend.mehrdeutig, ['xx', 'TH/KH'])
    assert.equal(airaloP1LandZulaessig('JP'), true)
    assert.equal(airaloP1LandZulaessig('jp'), false)
  })

  test('Tarifvertrag ist fail-closed und erfindet keine Angaben', () => {
    const gut = airaloP1SynthetischeAngebote()[0]
    assert.equal(airaloP1AngebotLesen(gut).ok, true)
    for (const ungueltig of airaloP1UngueltigeAngebote()) {
      assert.equal(airaloP1AngebotLesen(ungueltig).ok, false)
    }
    assert.equal(airaloP1AngeboteLesen([...airaloP1SynthetischeAngebote(), ...airaloP1UngueltigeAngebote()]).length, 5)
    assert.equal(airaloP1AngeboteFuerLand(airaloP1SynthetischeAngebote(), 'JP').some((angebot) => angebot.id === 'synth-th-5gb-30'), false)
  })

  test('Währung, Kalenderdatum und widersprüchliche Duplikate sind fail-closed', () => {
    const gut = { ...airaloP1SynthetischeAngebote()[0]! }
    assert.equal(AIRALO_P1_WAEHRUNGEN.includes('CHF'), true)
    assert.equal(airaloP1WaehrungZulaessig('USD'), true)
    assert.equal(airaloP1WaehrungZulaessig('ZZZ'), false)
    assert.equal(airaloP1AngebotLesen({ ...gut, waehrung: 'ZZZ' }).ok, false)
    assert.equal(airaloP1PreisText({ betrag: 11.5, waehrung: 'ZZZ' }), null)
    assert.equal(airaloP1KalenderdatumZulaessig('2026-12-29'), true)
    assert.equal(airaloP1KalenderdatumZulaessig('2026-02-31'), false)
    assert.equal(airaloP1AngebotLesen({ ...gut, preisstand: '2026-02-31' }).ok, false)
    const konfliktA = { ...gut, id: 'synth-konflikt', betrag: 11.5 }
    const konfliktB = { ...gut, id: 'synth-konflikt', betrag: 19 }
    assert.equal(airaloP1AngeboteLesen([konfliktA, konfliktB]).length, 0)
    assert.equal(airaloP1AngeboteLesen([konfliktA, { ...konfliktA }]).length, 1)
  })

  test('Preis bleibt in der Originalwährung und wird nicht zu CHF', () => {
    const usd = airaloP1PreisText({ betrag: 11.5, waehrung: 'USD' })
    const gbp = airaloP1PreisText({ betrag: 8.25, waehrung: 'GBP' })
    const chf = airaloP1PreisText({ betrag: 8.25, waehrung: 'CHF' })
    assert.equal(usd, 'USD 11.50')
    assert.equal(gbp, 'GBP 8.25')
    assert.equal(chf, 'CHF 8.25')
    assert.equal(usd?.startsWith('CHF'), false)
    assert.equal(gbp?.includes('CHF'), false)
  })

  test('Kauf braucht Harness, Nutzeraktion, erteilte Einwilligung und synthetisches Ziel', () => {
    const ziel = 'https://airalo-p1.invalid/synthetisch/angebot-jp-1'
    assert.deepEqual(airaloP1KaufEntscheiden({ ziel, einwilligung: 'erteilt', aktion: 'nutzer', harness: true }), { weiter: true, href: ziel })
    for (const einwilligung of ['fehlend', 'verweigert', 'unbekannt', 'widerrufen'] as const) {
      assert.equal(airaloP1EinwilligungLesen(einwilligung), einwilligung)
      assert.equal(airaloP1EinwilligungErlaubt(einwilligung), false)
      assert.equal(airaloP1KaufEntscheiden({ ziel, einwilligung, aktion: 'nutzer', harness: true }).weiter, false)
    }
    assert.equal(airaloP1KaufEntscheiden({ ziel, einwilligung: 'erteilt', aktion: 'auto', harness: true }).weiter, false)
    assert.equal(airaloP1KaufEntscheiden({ ziel, einwilligung: 'erteilt', aktion: 'nutzer', harness: false }).weiter, false)
  })

  test('ungültige und fremde Ziele werden verworfen', () => {
    for (const ziel of [
      'http://airalo.com/offer',
      'https://evil.example/offer',
      'https://airalo.com.evil.test/offer',
      'javascript:alert(1)',
      'https://user:pass@airalo.com/offer',
      'https://airalo-p1.invalid/fremd',
      'https://tp.media.evil.test/r',
    ]) {
      assert.equal(airaloP1SynthetischesZielZulaessig(ziel), false)
      if (!ziel.startsWith('https://airalo.com/') && !ziel.startsWith('https://www.airalo.com/') && !ziel.startsWith('https://tp.media/')) {
        assert.equal(airaloP1SpaeteresZielZulaessig(ziel), false)
      }
    }
    assert.equal(airaloP1SpaeteresZielZulaessig('https://www.airalo.com/japan'), true)
    assert.equal(airaloP1SpaeteresZielZulaessig('https://tp.media/r'), true)
    const umwandlung = airaloP1AffiliateUmwandeln('https://www.airalo.com/japan')
    assert.equal(umwandlung.href, null)
    assert.equal(umwandlung.zustand, 'PREPARED_DISABLED')
    assert.equal(AIRALO_P1_TRAVELPAYOUTS_VORLAGE.marker, null)
    assert.equal(AIRALO_P1_TRAVELPAYOUTS_VORLAGE.projectId, null)
  })
})
