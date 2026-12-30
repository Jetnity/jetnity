import assert from 'node:assert/strict'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import test from 'node:test'
import { build } from 'esbuild'
import { productionBootstrapSource } from '@/lib/privacy/privacybee-cmp/bootstrap'
import { CMP_BANNER_SRC, CMP_OPTIONAL_CATEGORIES } from '@/lib/privacy/privacybee-cmp/vertrag'
import { motorStarten } from '@/lib/trips/organisieren/browser-werkbank'
import { projektCss } from '@/lib/ui/workspace-niveau-1/bundle'

const out = process.env.REISE_CMP_EVIDENCE_DIR
const origin = 'https://jetnity.com'
const marketing = ['AD_STORAGE', 'AD_USER_DATA', 'AD_PERSONALIZATION']
const weather = ['PERSONALIZATION_STORAGE']

// The official script URL is intercepted, including on the synthetic license host.
const banner = `window.choose = (keys, mode) => {
  const values = { SECURITY_STORAGE: true, FUNCTIONALITY_STORAGE: true }
  for (const key of ${JSON.stringify(CMP_OPTIONAL_CATEGORIES)}) values[key] = keys.includes(key)
  window.PrivacyBee = {
    hasExplicitConsent: () => mode !== 'pending',
    getAllConsents: () => { if (mode === 'error') throw Error('fixture'); return values },
    getConsent: key => mode === 'inconsistent' && key === 'AD_STORAGE' ? !values[key] : values[key],
  }
  if (mode === 'missing') delete window.PrivacyBee
  document.dispatchEvent(new CustomEvent('privacybee:consent-changed', { detail: { granted: true } }))
}
window.choose([], 'pending')
document.addEventListener('click', event => {
  if (event.target.closest('a.privacybee-display-preferences[href="#"]')) {
    event.preventDefault()
    document.querySelector('#preferences').hidden = false
  }
})
document.dispatchEvent(new Event('privacybee:ready'))`

for (const verified of [false, true]) test(verified
  ? 'Synthetic documented purposes — scoped automatic map and weather, revocation and cancellation'
  : 'Release build policy — no map or weather without a verified banner purpose', { timeout: 90000 }, async () => {
  const folder = out && (out + (verified ? '/synthetic' : '/candidate'))
  const css = await projektCss() + readFileSync('components/trips/reisekarte/reisekarte.css', 'utf8')
  const result = await build({
    stdin: { contents: `
      import {createRoot} from 'react-dom/client'
      import Tageswetter, {WetterRahmen} from './components/trips/wetter/Tageswetter'
      import ReisekartenRahmen,{Kartenknopf} from './components/trips/reisekarte/Reisekarte'
      import {referenzReise} from './lib/trips/ux-u1c-route-design-alignment-1/fixture'
      const trip={...referenzReise(),id:'paris-beispiel'}
      const root = createRoot(document.getElementById('root'))
      window.renderTrip = (active, expiresAt = null) => root.render(<>
        <WetterRahmen aktiv={active}><Tageswetter ort={{name:'Paris',latitude:48.8567,longitude:2.3456}} datum={null}/></WetterRahmen>
        <ReisekartenRahmen enabled={active} expiresAt={expiresAt}>
          <Kartenknopf reise={trip}>Karte öffnen</Kartenknopf>
        </ReisekartenRahmen>
        <input aria-label="Eigene Notiz"/>
      </>)
      window.renderTrip(true)`, resolveDir: process.cwd(), loader: 'tsx' },
    bundle: true, write: false, platform: 'browser', format: 'iife', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"test"' }, logLevel: 'silent',
    plugins: [{ name: 'owned-place-fixture', setup(builder) {
      // Only replace static evidence for the positive test build. The real
      // API adapter, purpose checks, subscriptions and components run unchanged.
      if (verified) builder.onLoad({ filter: /privacybee-cmp\/bannerbeleg\.ts$/ }, () => ({
        contents: 'export const BANNERZWECK_BELEGT = Object.freeze({googleMaps:true,openWeather:true})',
      }))
      builder.onResolve({ filter: /^@\/lib\/places\/aktionen$/ }, () => ({ path: 'places', namespace: 'fixture' }))
      builder.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({ contents: 'export async function ortBestaetigen(){return {ok:false}}' }))
    } }],
  })
  const html = '<!doctype html><html lang="de"><head><style>' + css + '</style><script>' + productionBootstrapSource('') +
    '</script></head><body><button id="preferences" hidden>PrivacyBee Test</button><main id="root"></main><script>' +
    result.outputFiles[0]!.text.replaceAll('</script', '<\\/script') + '</script></body></html>'
  const browser = await motorStarten('chromium')
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 900 } })
      const requests: string[] = [], unexpected: string[] = [], errors: string[] = []
      const steps: unknown[] = []
      const choose = (keys: readonly string[], mode = 'explicit') => page.evaluate(({ keys, mode }) => {
        (window as unknown as { choose(keys: readonly string[], mode: string): void }).choose(keys, mode)
      }, { keys, mode })
      page.on('pageerror', e => errors.push(e.message))
      let maps = 0, forecasts = 0, hold = false
      await page.addInitScript(() => {
        const fetch = window.fetch.bind(window)
        window.fetch = (input, init) => {
          if (String(input).startsWith('/api/reisewetter?')) {
            init?.signal?.addEventListener('abort', () => {
              const data = document.documentElement.dataset
              data.aborted = String(Number(data.aborted || 0) + 1)
            })
          }
          return fetch(input, init)
        }
      })
      await page.route('**/*', async route => {
        const request = route.request()
        const url = request.url()
        requests.push(url)
        if (url === origin + '/') return route.fulfill({ contentType: 'text/html', body: html })
        if (url === CMP_BANNER_SRC) return route.fulfill({ contentType: 'text/javascript', body: banner })
        if (url === origin + '/embed/trip-map') {
          maps++
          return route.fulfill({ contentType: 'text/html', body: '<p>Lokale Karte</p>' })
        }
        if (url === origin + '/api/reisewetter?lat=48.86&lon=2.35' && request.headers()['x-jetnity-weather-consent'] === 'v1') {
          forecasts++
          if (hold) return // Leave this fixture pending until the consumer aborts.
          return route.fulfill({ status: 401, json: {} })
        }
        unexpected.push(url)
        return route.abort()
      })
      const check = async (label: string, m: number, w: number) => {
        await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
        steps.push({ label, maps, forecasts })
        assert.deepEqual([maps, forecasts, errors, unexpected], [m, w, [], []], label)
        assert.equal(await page.locator('button').filter({ hasText: /Zustimmen|zustimmung widerrufen/i }).count(), 0)
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      }
      try {
        await page.goto(origin)
        const link = page.getByRole('link', { name: 'Datenschutzeinstellungen öffnen' })
        const open = page.getByRole('button', { name: 'Karte öffnen', exact: true })
        const frame = page.locator('iframe[title="Interaktive Google-Reisekarte"]')
        const login = page.locator('[role=status]').filter({ hasText: 'Bitte melde dich für den Wetterabruf an.' })
        const note = page.getByLabel('Eigene Notiz')
        await note.fill('Manuelle Planung')
        await link.waitFor()
        await check('first visit', 0, 0)
        await choose([])
        await open.click()
        const settings = page.locator('dialog[open] a.privacybee-display-preferences')
        await settings.waitFor()
        await check('denied inside map', 0, 0)
        if (folder) {
          mkdirSync(folder, { recursive: true })
          await page.screenshot({ path: folder + '/' + width + '-map.png' })
        }
        await settings.press('Enter')
        await page.locator('#preferences:visible').waitFor()
        await page.locator('dialog[open]').waitFor({ state: 'detached' })
        await page.locator('#preferences').evaluate(el => { el.setAttribute('hidden', '') })
        await link.press('Space')
        await page.locator('#preferences:visible').waitFor()
        if (folder) await page.screenshot({ path: folder + '/' + width + '-weather.png' })
        if (!verified) {
          await open.click()
          // Work R2 account preview: statistics alone, marketing (including
          // personalization), all, deny. Also test independent API subsets.
          for (const keys of [['ANALYTICS_STORAGE'], [...marketing, ...weather], CMP_OPTIONAL_CATEGORIES, marketing, weather, []]) {
            await choose(keys)
            await check('unverified purposes ' + keys.join(','), 0, 0)
            assert.equal(await frame.count(), 0)
          }
          await page.keyboard.press('Escape')
          assert.equal(await note.inputValue(), 'Manuelle Planung')
          continue
        }
        await choose(marketing)
        await check('no background map', 0, 0)
        await open.click()
        await frame.waitFor()
        await check('marketing only', 1, 0)
        await choose(['ANALYTICS_STORAGE'])
        await frame.waitFor({ state: 'detached' })
        await check('analytics alone', 1, 0)
        await choose(weather)
        await login.waitFor({ state: 'attached' })
        await check('weather only, authentication retained', 1, 1)
        await choose(CMP_OPTIONAL_CATEGORIES)
        await frame.waitFor()
        await check('both services, no duplicate weather', 2, 1)
        let m = 2, w = 1
        for (const mode of ['inconsistent', 'error', 'missing']) {
          await choose(CMP_OPTIONAL_CATEGORIES, mode)
          await frame.waitFor({ state: 'detached' })
          await login.waitFor({ state: 'detached' })
          await check(mode, m, w)
          await choose(CMP_OPTIONAL_CATEGORIES)
          await frame.waitFor()
          await login.waitFor({ state: 'attached' })
          await check('restored after ' + mode, ++m, ++w)
        }
        await page.keyboard.press('Escape')
        await frame.waitFor({ state: 'detached' })
        await check('area closed', m, w)
        await open.click()
        await frame.waitFor()
        await check('reopened', ++m, w)
        hold = true
        const pending = page.waitForRequest('**/api/reisewetter?*')
        await page.evaluate(keys => {
          const { choose } = window as unknown as { choose(keys: readonly string[]): void }
          choose([])
          choose(keys)
        }, CMP_OPTIONAL_CATEGORIES)
        const request = await pending
        await frame.waitFor()
        await check('same task revoke and regrant', ++m, ++w)
        const failed = page.waitForEvent('requestfailed', r => r === request)
        await choose([])
        await failed
        await frame.waitFor({ state: 'detached' })
        await page.keyboard.press('Escape')
        assert.equal(await note.inputValue(), 'Manuelle Planung')
        assert.equal(await page.locator('html').getAttribute('data-aborted'), String(w))
        await check('revoked, pending weather request aborted', m, w)
        await page.evaluate(() => (window as unknown as { renderTrip(active: boolean): void }).renderTrip(false))
        await link.waitFor({ state: 'detached' })
        await choose(CMP_OPTIONAL_CATEGORIES)
        await check('technical controls off', m, w)
      } finally {
        if (folder) writeFileSync(folder + '/' + width + '.json', JSON.stringify({ requests, steps, errors, unexpected }, null, 2))
        await page.close()
      }
    }
  } finally { await browser.close() }
})
