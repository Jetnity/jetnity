import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { describe, test } from 'node:test'

import {
  AIRALO_P2_SYNTHETISCHE_VORLAGE,
  AIRALO_P2_TRAVELPAYOUTS_VORLAGE,
  airaloP2AffiliateHref,
  airaloP2DirektHref,
} from '@/lib/providers/airalo-link/affiliate'
import { airaloP2FeedLesen, airaloP2PreisText } from '@/lib/providers/airalo-link/parser'
import { airaloP2PreviewEntscheiden, airaloP2PreviewProduction } from '@/lib/providers/airalo-link/preview-gate'
import {
  AIRALO_P2_ALTE_FEED_FELDER,
  AIRALO_P2_FEED_EMPFOHLEN,
  AIRALO_P2_FEED_FORMAT,
  AIRALO_P2_FEED_HILFE,
  AIRALO_P2_FEED_REDIRECT_HOSTS,
  AIRALO_P2_FEED_START_HOSTS,
  AIRALO_P2_NEUE_FEED_FELDER,
  airaloP2FeedRedirectZulaessig,
  airaloP2FeedStartZulaessig,
  airaloP2FeedZielDiagnoseZulaessig,
  AIRALO_P2_SNAPSHOT_ORDNER,
  AIRALO_P2_SNAPSHOT_PFAD,
} from '@/lib/providers/airalo-link/quelle'
import { aktionszeit } from '@/lib/providers/airalo-link/zeit'
import { mitTestSnapshot, snapshotErstellen, snapshotLesen } from '@/lib/providers/airalo-link/snapshot'
import { AIRALO_P2_CTA, AIRALO_P2_HINWEIS } from '@/components/trips/organisieren/esim-link/InternetUnterwegsLink'
import { AIRALO_P2_EINWILLIGUNGEN, airaloP2EinwilligungErlaubt } from '@/lib/trips/airalo-p2-link/einwilligung'
import { AIRALO_P2_SYNTHETISCHES_XML, AIRALO_P2_SYNTHETISCHES_ZIEL, AIRALO_P2_XXE_XML } from '@/lib/trips/airalo-p2-link/fixture'
import { airaloP2ReiseLaender } from '@/lib/trips/airalo-p2-link/laender'
import { airaloP2WeiterleitungEntscheiden } from '@/lib/trips/airalo-p2-link/weiterleitung'
import {
  AIRALO_P2_SYNTHETISCHER_HOST,
  AIRALO_P2_SYNTHETISCHER_PFAD,
  AIRALO_P2_ZIEL_HOSTS,
  airaloP2EinmalKodieren,
  airaloP2ZielZulaessig,
} from '@/lib/trips/airalo-p2-link/ziel'
import {
  AIRALO_P1_FEED_ZUSTAND,
  AIRALO_P2_LINK_RELEASE,
  AIRALO_P2_LINK_ZUSTAND,
  AIRALO_P2_PREVIEW_STANDARD,
  AIRALO_P2_PREVIEW_ZUSTAND,
  AIRALO_P3_PRICES_ZUSTAND,
  airaloP2LinkProduktPfad,
  airaloP2LinkProduktSichtbar,
} from '@/lib/trips/airalo-p2-link/zustand'
import { airaloP1WaehrungZulaessig } from '@/lib/trips/airalo-p1/vertrag'

describe('AIRALO-P2 Vertrag', () => {
  test('drei Aktivierungszustände bleiben getrennt und geschlossen', () => {
    assert.equal(AIRALO_P1_FEED_ZUSTAND, 'PREPARED_DISABLED')
    assert.equal(AIRALO_P2_PREVIEW_ZUSTAND, 'PREPARED_DISABLED')
    assert.equal(AIRALO_P2_LINK_ZUSTAND, 'PREPARED_DISABLED')
    assert.equal(AIRALO_P3_PRICES_ZUSTAND, 'HOLD')
    assert.equal(AIRALO_P2_LINK_RELEASE, false)
    assert.equal(AIRALO_P2_PREVIEW_STANDARD, false)
    assert.equal(AIRALO_P2_CTA, 'eSIM-Angebote ansehen')
    assert.equal(airaloP2LinkProduktSichtbar({ flag: '1', query: '?airalo=1', localStorageWert: 'an' }), false)
    assert.deepEqual(airaloP2LinkProduktPfad({ clientSchalter: true }), {
      sichtbar: false,
      zustand: 'PREPARED_DISABLED',
      release: false,
    })
  })

  test('Preview-Gate verlangt Umgebung, Flag und Schutz; Production bleibt zu', () => {
    assert.equal(airaloP2PreviewEntscheiden({ VERCEL_ENV: 'preview', AIRALO_P2_PREVIEW: '1', AIRALO_P2_PREVIEW_SCHUTZ: 'vercel-sso' }).offen, true)
    assert.equal(airaloP2PreviewEntscheiden({ VERCEL_ENV: 'preview', AIRALO_P2_PREVIEW: '1' }).grund, 'SCHUTZ')
    assert.equal(airaloP2PreviewEntscheiden({ VERCEL_ENV: 'preview', AIRALO_P2_PREVIEW_SCHUTZ: 'vercel-sso' }).grund, 'FLAG')
    assert.equal(airaloP2PreviewEntscheiden({
      VERCEL_ENV: 'production',
      AIRALO_P2_PREVIEW: '1',
      AIRALO_P2_PREVIEW_SCHUTZ: 'vercel-sso',
    }).grund, 'PRODUCTION')
    assert.equal(airaloP2PreviewEntscheiden({
      VERCEL_ENV: 'production',
      AIRALO_P2_PREVIEW: '1',
      AIRALO_P2_PREVIEW_SCHUTZ: 'vercel-sso',
    }).offen, false)
    assert.equal(airaloP2PreviewProduction({ VERCEL_ENV: 'production' }), true)
  })

  test('offizielle Quelle und Feed-Allowlist sind dokumentiert, private URLs nicht im Startvertrag', () => {
    assert.equal(AIRALO_P2_FEED_HILFE.includes('17131439719826'), true)
    assert.equal(AIRALO_P2_FEED_FORMAT, 'google-merchant-xml')
    assert.equal(AIRALO_P2_FEED_EMPFOHLEN, 'neu-erweitert')
    assert.equal(AIRALO_P2_ALTE_FEED_FELDER.includes('g:price'), true)
    assert.equal(AIRALO_P2_NEUE_FEED_FELDER.includes('g:sale_price'), true)
    assert.deepEqual([...AIRALO_P2_FEED_START_HOSTS], ['www.airalo.com', 'drive.google.com'])
    assert.equal(AIRALO_P2_FEED_REDIRECT_HOSTS.includes('drive.usercontent.google.com'), true)
    assert.equal(AIRALO_P2_SYNTHETISCHER_HOST, 'airalo-p2.invalid')
    assert.equal(AIRALO_P2_SYNTHETISCHER_PFAD, '/synthetisch/')
    assert.deepEqual([...AIRALO_P2_ZIEL_HOSTS], ['airalo.com', 'www.airalo.com'])
    assert.equal(airaloP2FeedStartZulaessig('https://www.airalo.com/products.xml'), true)
    assert.equal(airaloP2FeedStartZulaessig('https://drive.google.com/uc?export=download&id=synth'), true)
    assert.equal(airaloP2FeedStartZulaessig('http://www.airalo.com/products.xml'), false)
    assert.equal(airaloP2FeedStartZulaessig('https://evil.example/feed.xml'), false)
    assert.equal(airaloP2FeedRedirectZulaessig('https://evil.example/next'), false)
  })

  test('Parser übernimmt Originalbeträge, trennt Aktion und bleibt fail-closed', () => {
    const lesung = airaloP2FeedLesen(AIRALO_P2_SYNTHETISCHES_XML, '2026-12-29')
    assert.equal(lesung.diagnose, 'OK')
    assert.equal(lesung.aktualitaet, 'Aktualität nicht bestätigt')
    const usd = lesung.angebote.find((angebot) => angebot.id === 'synth-jp-3gb-7')
    const eur = lesung.angebote.find((angebot) => angebot.id === 'synth-th-5gb-30')
    const abgelaufen = lesung.angebote.find((angebot) => angebot.id === 'synth-expired')
    assert.ok(usd && eur && abgelaufen)
    assert.equal(usd.regulaer.betrag, 11.5)
    assert.equal(usd.regulaer.waehrung, 'USD')
    assert.equal(airaloP2PreisText(usd.regulaer), 'USD 11.50')
    assert.equal(usd.aktion?.betrag, 9.5)
    assert.equal(usd.aktionsendeStatus, 'unbekannt')
    assert.equal(usd.aktionAlsKaufpreis, false)
    assert.equal(eur.regulaer.waehrung, 'EUR')
    assert.equal(airaloP2PreisText(eur.regulaer)?.includes('CHF'), false)
    assert.equal(abgelaufen.aktionsendeStatus, 'abgelaufen')
    assert.equal(abgelaufen.aktionAlsKaufpreis, false)
    assert.equal(lesung.angebote.some((angebot) => angebot.id === 'synth-ungueltig-preis'), false)
    assert.equal(lesung.angebote.some((angebot) => angebot.id === 'synth-konflikt'), false)
    assert.equal(usd.land, null)
    assert.equal(airaloP1WaehrungZulaessig('ZZZ'), false)
    assert.equal(airaloP2FeedLesen(AIRALO_P2_XXE_XML).diagnose, 'XXE')
    assert.equal(airaloP2FeedLesen('<html></html>').diagnose, 'FORMAT')
  })

  test('Reisekontext bleibt lokal und rät keine Länder', () => {
    assert.deepEqual(airaloP2ReiseLaender([{ countryCode: 'JP' }]).laender, ['JP'])
    assert.deepEqual(airaloP2ReiseLaender([{ countryCode: 'JP' }, { countryCode: 'TH' }, { countryCode: 'JP' }]).laender, ['JP', 'TH'])
    const fehlend = airaloP2ReiseLaender([{ countryCode: null }, { countryCode: 'xx' }, { countryCode: 'TH/KH' }])
    assert.deepEqual(fehlend.laender, [])
    assert.equal(fehlend.fehlend, 1)
  })

  test('Affiliate-Vorlage, Zielprüfung und Einwilligung bleiben fail-closed', () => {
    assert.equal(AIRALO_P2_TRAVELPAYOUTS_VORLAGE.marker, '804084')
    assert.equal(AIRALO_P2_TRAVELPAYOUTS_VORLAGE.projectId, '599224')
    assert.equal(AIRALO_P2_TRAVELPAYOUTS_VORLAGE.programm, '8310')
    assert.equal(AIRALO_P2_TRAVELPAYOUTS_VORLAGE.campaignId, '541')
    assert.equal(AIRALO_P2_HINWEIS, 'Partnerangebot · Jetnity kann eine Provision erhalten.')
    assert.deepEqual([...AIRALO_P2_EINWILLIGUNGEN], ['erteilt', 'fehlend', 'verweigert', 'unbekannt', 'widerrufen'])

    const synth = airaloP2AffiliateHref(AIRALO_P2_SYNTHETISCHES_ZIEL, AIRALO_P2_SYNTHETISCHE_VORLAGE)
    assert.equal(synth.ok, true)
    assert.equal(synth.ok && synth.href.includes('synth-marker'), true)
    assert.equal(synth.ok && synth.href.includes('804084'), false)
    assert.equal(airaloP2EinmalKodieren(AIRALO_P2_SYNTHETISCHES_ZIEL), encodeURIComponent(AIRALO_P2_SYNTHETISCHES_ZIEL))
    assert.equal(airaloP2EinmalKodieren(encodeURIComponent(AIRALO_P2_SYNTHETISCHES_ZIEL)), null)

    for (const ziel of [
      'http://www.airalo.com/japan',
      'https://pxf.io/x',
      'https://apps.apple.com/app/airalo',
      'https://play.google.com/store/apps/details?id=com.mobillium.airalo',
      'https://evil.example/x',
      'https://tp.media/r?u=https://www.airalo.com',
    ]) {
      assert.equal(airaloP2ZielZulaessig(ziel), false)
    }
    assert.equal(airaloP2ZielZulaessig('https://www.airalo.com/japan-esim'), true)
    assert.equal(airaloP2DirektHref('https://www.airalo.com/japan-esim').ok, true)

    const erlaubt = airaloP2WeiterleitungEntscheiden({
      ziel: AIRALO_P2_SYNTHETISCHES_ZIEL,
      einwilligung: 'erteilt',
      aktion: 'nutzer',
      harness: true,
      art: 'affiliate',
    })
    assert.equal(erlaubt.weiter, true)
    if (erlaubt.weiter) {
      assert.equal(erlaubt.rel.includes('sponsored'), true)
      assert.equal(erlaubt.referrerPolicy, 'no-referrer')
      assert.equal(erlaubt.href.includes('email'), false)
    }
    for (const einwilligung of ['fehlend', 'verweigert', 'unbekannt', 'widerrufen'] as const) {
      assert.equal(airaloP2EinwilligungErlaubt(einwilligung), false)
      assert.equal(airaloP2WeiterleitungEntscheiden({
        ziel: AIRALO_P2_SYNTHETISCHES_ZIEL,
        einwilligung,
        aktion: 'nutzer',
        harness: true,
        art: 'affiliate',
      }).weiter, false)
    }
    assert.equal(airaloP2WeiterleitungEntscheiden({
      ziel: AIRALO_P2_SYNTHETISCHES_ZIEL,
      einwilligung: 'erteilt',
      aktuelleEinwilligung: 'widerrufen',
      aktion: 'nutzer',
      harness: true,
      art: 'affiliate',
    }).weiter, false)
    assert.equal(airaloP2WeiterleitungEntscheiden({
      ziel: AIRALO_P2_SYNTHETISCHES_ZIEL,
      einwilligung: 'fehlend',
      aktion: 'nutzer',
      harness: true,
      art: 'direkt',
    }).weiter, true)
    assert.equal(airaloP2WeiterleitungEntscheiden({
      ziel: AIRALO_P2_SYNTHETISCHES_ZIEL,
      einwilligung: 'erteilt',
      aktion: 'nutzer',
      harness: false,
      art: 'affiliate',
    }).weiter, false)
  })
})

const jetzt = '2026-12-29T12:00:00Z'
const artikel = AIRALO_P2_SYNTHETISCHES_XML.match(/<item>[\s\S]*?<\/item>/)![0]
function lesen(datum: string, dauer = '') {
  const meta = datum ? '<updated>' + datum + '</updated>' : ''
  const aktion = '<g:sale_price_effective_date>' + dauer + '</g:sale_price_effective_date>'
  return airaloP2FeedLesen('<rss>' + meta + artikel.replace('</item>', aktion + '</item>') + '</rss>', jetzt)
}

test('R202 Alter Feed 05.09.2025, fehlend, ungültig und Zukunft bestätigen keine Aktualität', () => {
  for (const datum of ['2025-09-05', '', '2026-12-30', '2026-12-29T12:01:00Z', '2026-12-29x', '2026-02-30']) {
    const feed = lesen(datum, '2026-12-01/2027-01-01')
    assert.equal(feed.aktualitaet, 'Aktualität nicht bestätigt')
    assert.equal(feed.angebote[0]!.aktionAlsKaufpreis, false)
  }
  assert.equal(airaloP2FeedLesen('<rss>' + artikel.replace('<item>', '<item><updated>2026-12-29</updated>') + '</rss>', jetzt).quelldatum, null)
})

test('R202 Aktionsgrenzen inklusive Zeitzone, ungültige und fehlende Intervalle', () => {
  for (const dauer of ['', '2026-12-31', '2026-12-31/2026-12-01', '2026-02-30/2026-12-30',
    '2026-12-01/2026-12-28', '2026-12-30/2026-12-31', '2026-12-29T13:01:00+01:00/2026-12-31',
    '2026-12-01/2026-12-29T11:59:59Z', '2026-12-01/2026-12-31/extra']) {
    assert.equal(lesen('2026-12-29', dauer).angebote[0]!.aktionAlsKaufpreis, false, dauer)
  }
  assert.equal(lesen('2026-12-29', '2026-12-29/2026-12-29').angebote[0]!.aktionAlsKaufpreis, true)
})

test('R202 Widersprüche mit ungültiger oder abweichender Kopie sperren alle Vorkommen', () => {
  for (const preis of ['12.50', 'defekt']) {
    const feed = airaloP2FeedLesen('<rss>' + artikel + artikel.replace('11.50', preis) + artikel + '</rss>', jetzt)
    assert.equal(feed.angebote.length, 0)
    assert.equal(feed.verworfen, 3)
  }
})

test('R204 Keine Zielparameter, Normalisierung, freien Pfade oder variablen Partnerkennungen', () => {
  const ziel = 'https://www.airalo.com/japan-esim'
  for (const wert of [ziel + '?u=https%3A%2F%2Fexample.org', ziel + '?trip=123', ziel + '#x',
    ziel + '/private', ziel.replace('japan', 'x/../japan'), ziel.replace('japan', 'private')]) {
    assert.equal(airaloP2AffiliateHref(wert).ok, false)
    assert.equal(airaloP2DirektHref(wert).ok, false)
  }
  assert.equal(airaloP2AffiliateHref(ziel, { ...AIRALO_P2_TRAVELPAYOUTS_VORLAGE, marker: 'private' }).ok, false)
})

test('F102 belegtes vergangenes Enddatum ohne Start ist abgelaufen und kein Kaufpreis', () => {
  const zeit = aktionszeit('2026-01-31', '2026-12-29T12:00:00Z', true)
  assert.equal(zeit.aktionsendeStatus, 'abgelaufen')
  assert.equal(zeit.aktionsbeginn, null)
  assert.equal(zeit.aktionsende, '2026-01-31')
  assert.equal(zeit.aktionAlsKaufpreis, false)
  const zukunft = aktionszeit('2026-12-31', '2026-12-29T12:00:00Z', true)
  assert.equal(zukunft.aktionsendeStatus, 'unbekannt')
  assert.equal(zukunft.aktionAlsKaufpreis, false)
  const xml = AIRALO_P2_SYNTHETISCHES_XML.replace(
    '<g:sale_price>9.50 USD</g:sale_price>',
    '<g:sale_price>9.50 USD</g:sale_price><g:sale_price_effective_date>2026-01-31</g:sale_price_effective_date>',
  )
  const feed = airaloP2FeedLesen(xml, '2026-12-29T12:00:00Z')
  const satz = feed.angebote.find((angebot) => angebot.id === 'synth-jp-3gb-7')
  assert.equal(satz?.aktionsendeStatus, 'abgelaufen')
  assert.equal(satz?.aktionAlsKaufpreis, false)
  const snapshot = snapshotErstellen(feed, '2026-12-29T12:00:00.000Z', 'fixture')
  const gespeichert = snapshot.angebote.find((angebot) => angebot.aktionsende === '2026-01-31' && angebot.aktion?.betrag === 9.5)
  assert.ok(gespeichert)
  assert.equal(gespeichert.aktionsbeginn, null)
})

test('F103 Feed-Diagnose bleibt von der Affiliate-Allowlist getrennt', () => {
  assert.equal(airaloP2FeedZielDiagnoseZulaessig('https://www.airalo.com/other-esim'), true)
  assert.equal(airaloP2ZielZulaessig('https://www.airalo.com/other-esim'), false)
  assert.equal(airaloP2AffiliateHref('https://www.airalo.com/other-esim').ok, false)
  const xml = AIRALO_P2_SYNTHETISCHES_XML.replace('https://www.airalo.com/thailand-esim', 'https://www.airalo.com/other-esim')
  const feed = airaloP2FeedLesen(xml, '2026-12-29T12:00:00Z')
  assert.equal(feed.angebote.some((angebot) => angebot.id === 'synth-th-5gb-30'), true)
  const fremd = airaloP2FeedLesen(xml.replace('https://www.airalo.com/japan-esim', 'https://evil.example/x'), '2026-12-29T12:00:00Z')
  assert.equal(fremd.verworfenDetails.some((eintrag) => eintrag.grund === 'ZIEL'), true)
  assert.equal(AIRALO_P2_SNAPSHOT_ORDNER, '/var/tmp/jetnity-airalo-p2')
  assert.equal(AIRALO_P2_SNAPSHOT_PFAD, AIRALO_P2_SNAPSHOT_ORDNER + '/snapshot.json')
  assert.equal(airaloP2FeedRedirectZulaessig('https://www.airalo.com:443/products.xml'), false)
  assert.equal(airaloP2FeedRedirectZulaessig('https://drive.google.com/uc#x'), false)
})

test('F203 Parser und gespeicherter Snapshot bewerten dieselben Aktionsgrenzen gleich', async () => {
  const heute = '2026-12-29'
  const faelle = [
    ['', 'unbekannt'],
    ['/', 'unbekannt'],
    ['2026-01-01/', 'unbekannt'],
    ['2026-12-31/', 'unbekannt'],
    ['2026-01-31', 'abgelaufen'],
    ['/2026-01-31', 'abgelaufen'],
    ['/2026-12-29', 'unbekannt'],
    ['2026-12-31', 'unbekannt'],
    ['2026-12-29/2026-12-29', 'gueltig'],
    ['2026-12-30/2027-01-01', 'geplant'],
    ['2026-01-01/2026-01-31', 'abgelaufen'],
    ['2026-12-29T13:00:00+01:00/2026-12-29T12:00:00Z', 'gueltig'],
    ['2026-12-01/2026-12-29T12:59:59+0100', 'abgelaufen'],
    ['2026-12-31/2026-01-01', 'ungueltig'],
    ['2026-02-30/2026-01-01', 'ungueltig'],
    ['2026-01-01/defekt', 'ungueltig'],
    ['2026-01-01/2026-12-31/extra', 'ungueltig'],
  ] as const
  for (const [dauer, status] of faelle) {
    await mitTestSnapshot(async pfad => {
      const feed = lesen(heute, dauer)
      const original = feed.angebote[0]!
      assert.equal(original.aktionsendeStatus, status, dauer)
      assert.equal(original.aktionAlsKaufpreis, status === 'gueltig', dauer)
      const snapshot = snapshotErstellen(feed, jetzt, 'fixture')
      await mkdir(dirname(pfad), { mode: 0o700 })
      await writeFile(pfad, JSON.stringify(snapshot), { flag: 'wx', mode: 0o600 })
      const geladen = (await snapshotLesen(pfad, jetzt)).lesung.angebote[0]!
      for (const feld of ['aktionsbeginn', 'aktionsende', 'aktionsendeStatus', 'aktionAlsKaufpreis'] as const) {
        assert.equal(geladen[feld], original[feld], dauer + ' ' + feld)
      }
      if (dauer === '2026-12-29/2026-12-29') {
        const spaeter = (await snapshotLesen(pfad, '2026-12-30T00:00:00Z')).lesung.angebote[0]!
        assert.equal(spaeter.aktionsendeStatus, 'abgelaufen')
        assert.equal(spaeter.aktionAlsKaufpreis, false)
      }
    })
  }
})
