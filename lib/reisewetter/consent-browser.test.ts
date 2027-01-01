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
const personal = ['PERSONALIZATION_STORAGE']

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
document.dispatchEvent(new Event('privacybee:ready'))`

for (const theme of ['light', 'dark']) test(
  'Independent opt-ins in the real trip surfaces, including revocation and provider errors — ' + theme,
  { timeout: 90000 }, async () => {
  const folder = out && (out + '/' + theme)
  const css = await projektCss() + readFileSync('components/trips/reisekarte/reisekarte.css', 'utf8')
  const result = await build({
    stdin: { contents: `
      import {createRoot} from 'react-dom/client'
      import Tageswetter, {WetterRahmen} from './components/trips/wetter/Tageswetter'
      import ReisekartenRahmen,{Kartenknopf} from './components/trips/reisekarte/Reisekarte'
      import PlanKartenplatz from './components/trips/reisekarte/PlanKartenplatz'
      import {referenzReise} from './lib/trips/ux-u1c-route-design-alignment-1/fixture'
      const trip={...referenzReise(),id:'paris-beispiel'}
      const root = createRoot(document.getElementById('root'))
      window.renderTrip = (active, expiresAt = null, delayed = false, inline = false) => root.render(<>
        <WetterRahmen aktiv={active}><Tageswetter ort={delayed ? {name:'Paris',placeId:'local-test'} :
          {name:'Paris',latitude:48.8567,longitude:2.3456}} datum={null}/></WetterRahmen>
        <ReisekartenRahmen enabled={active} expiresAt={expiresAt}>
          <Kartenknopf reise={trip}>Karte öffnen</Kartenknopf>
          {inline && <PlanKartenplatz reise={trip} route={[]} setzen={false}
            onAuswahl={()=>{}} onPosition={()=>{}}>{null}</PlanKartenplatz>}
        </ReisekartenRahmen>
        <input aria-label="Eigene Notiz"/>
      </>)
      window.renderTrip(true)`, resolveDir: process.cwd(), loader: 'tsx' },
    bundle: true, write: false, platform: 'browser', format: 'iife', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"test"' }, logLevel: 'silent',
    plugins: [{ name: 'owned-place-fixture', setup(builder) {
      // Local place resolution only. No replacement of the consent code.
      builder.onResolve({ filter: /^@\/lib\/places\/aktionen$/ }, () => ({ path: 'places', namespace: 'fixture' }))
      builder.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({ contents: `
        export function ortBestaetigen(id) {
          return new Promise(resolve => {
            document.body.dataset.resolving = 'true'
            window.finishPlace = () => resolve({ok:true,wert:{id,typ:'city',lat:48.8567,lon:2.3456}})
          })
        }` }))
    } }],
  })
  const html = '<!doctype html><html lang="de" data-workspace-theme="' + theme + '"><head><style>' + css + '</style><script>' + productionBootstrapSource('') +
    '</script></head><body><main class="workspace-shell" id="root"></main><script>' +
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
      let maps = 0, forecasts = 0, response: number = 401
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
        if (url === origin + '/brand/openweather.png') return route.fulfill({ status: 204 })
        if (url === origin + '/embed/trip-map') {
          maps++
          return route.fulfill({ contentType: 'text/html', body: '<p>Lokale Karte</p>' })
        }
        if (url === origin + '/api/reisewetter?lat=48.86&lon=2.35' && request.headers()['x-jetnity-weather-consent'] === 'v1') {
          forecasts++
          if (response === 0) return // Leave this fixture pending until the consumer aborts.
          if (response === 200) {
            return route.fulfill({ json: { sonnenuntergang: null, zeiten: [{
              zeit: '2026-12-30T12:00', temperatur: 8, regen: 5, wind: 12, sicht: null, beschreibung: 'Test',
            }] } })
          }
          return route.fulfill({ status: response, json: {} })
        }
        unexpected.push(url)
        return route.abort()
      })
      const check = async (label: string, m: number, w: number) => {
        await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
        steps.push({ label, maps, forecasts })
        assert.deepEqual([maps, forecasts, errors, unexpected], [m, w, [], []], label)
        assert.equal(await page.locator('[data-cmp-preferences]').count(), 0)
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      }
      try {
        await page.goto(origin)
        const button = (name: string) => page.getByRole('button', { name, exact: true })
        const open = button('Karte öffnen')
        const load = button('Karte laden')
        const revoke = button('Kartenzustimmung widerrufen')
        const weather = button('Wetter laden')
        const stop = button('Wetterzustimmung widerrufen')
        const frame = page.locator('iframe[title="Interaktive Google-Reisekarte"]')
        const note = page.getByLabel('Eigene Notiz')
        const shot = async (name: string) => {
          if (!folder) return
          mkdirSync(folder, { recursive: true })
          await page.screenshot({ path: folder + '/' + width + '-' + name + '.png' })
        }
        const render = (active: boolean, expiry: number | null = null, delayed = false, inline = false) =>
          page.evaluate(args => (window as unknown as {
            renderTrip(active: boolean, expiry: number | null, delayed: boolean, inline: boolean): void
          }).renderTrip(args.active, args.expiry, args.delayed, args.inline), { active, expiry, delayed, inline })
        const close = async () => {
          await page.keyboard.press('Escape')
          await page.locator('dialog[open]').waitFor({ state: 'detached' })
          await frame.waitFor({ state: 'detached' })
        }
        const messages = async (type: string) => frame.contentFrame().locator('p').evaluate((_, type) => {
          parent.postMessage({ source: 'jetnity-trip-map', type }, '*')
        }, type)
        const modes = ['pending', 'error', 'inconsistent', 'missing', 'explicit']
        await note.fill('Manuelle Planung')
        await weather.waitFor()
        await check('first visit', 0, 0)
        await shot('wetter')
        await open.click()
        await load.waitFor()
        assert.ok((await load.boundingBox())!.height >= 44)
        assert.match(await page.locator('dialog').innerText(), /IP-Adresse, Browserdaten und den Kartenausschnitt/)
        await shot('karte')
        for (const keys of [[], ['ANALYTICS_STORAGE'], [...marketing, ...personal], CMP_OPTIONAL_CATEGORIES, marketing, personal]) {
          await choose(keys)
          await check('banner only ' + keys.join(','), 0, 0)
        }
        for (const mode of modes) {
          await choose(CMP_OPTIONAL_CATEGORIES, mode)
          await check('no opt-in, ' + mode, 0, 0)
        }
        await choose([])
        await load.press('Enter')
        await frame.waitFor()
        await messages('ready')
        await page.getByText('Die Karte wird geladen …').waitFor({ state: 'detached' })
        assert.ok(await revoke.evaluate(el => document.activeElement === el))
        assert.equal(await button('Weg anzeigen').isDisabled(), true)
        await check('map only after denial', 1, 0)
        await shot('karte-aktiv')
        await choose(CMP_OPTIONAL_CATEGORIES)
        await choose([])
        await check('banner does not revoke map', 1, 0)
        assert.equal(await frame.count(), 1)
        await revoke.press('Space')
        await frame.waitFor({ state: 'detached' })
        assert.ok(await load.evaluate(el => document.activeElement === el))
        await choose(CMP_OPTIONAL_CATEGORIES)
        await check('withdraw map, banner cannot restore', 1, 0)
        await close()
        assert.ok((await weather.boundingBox())!.height >= 44)
        await choose([])
        await weather.press('Space')
        const status = page.locator('[role=status]')
        await status.filter({ hasText: 'Bitte melde dich' }).waitFor()
        await check('weather only, authentication retained', 1, 1)
        response = 429
        await button('Erneut laden').click()
        await status.filter({ hasText: 'ausgeschöpft' }).waitFor()
        await check('quota error', 1, 2)
        response = 200
        await button('Erneut laden').click()
        const forecast = page.getByText('8 °C', { exact: false }).first()
        await forecast.waitFor()
        await shot('wetter-aktiv')
        await open.click()
        await check('weather cannot grant map', 1, 3)
        await load.click()
        await frame.waitFor()
        for (const mode of modes) {
          await choose(CMP_OPTIONAL_CATEGORIES, mode)
          await check('both opt-ins survive ' + mode, 2, 3)
          assert.equal(await frame.count(), 1)
          assert.equal(await forecast.count(), 1)
        }
        await choose([])
        await check('both opt-ins survive denial', 2, 3)
        await messages('error')
        await frame.waitFor({ state: 'detached' })
        await page.locator('dialog[open]').getByRole('button', { name: 'Erneut laden' }).waitFor()
        await revoke.click()
        await load.waitFor()
        await check('revoke after map error', 2, 3)
        await shot('karte-widerrufen')
        await load.click()
        await frame.waitFor()
        await check('fresh map opt-in after error', 3, 3)
        await close()
        assert.ok(await forecast.isVisible())
        await stop.click()
        await forecast.waitFor({ state: 'detached' })
        await open.click()
        await load.waitFor()
        await page.evaluate(keys => {
          const dialog = document.querySelector('dialog[open]') as HTMLDialogElement
          dialog.close()
          if (dialog.open) throw Error('Dialog still open')
          const { choose } = window as unknown as { choose(keys: readonly string[]): void }
          choose(keys)
        }, CMP_OPTIONAL_CATEGORIES)
        await check('no background map or weather on close', 3, 3)
        response = 0
        await choose([], 'missing')
        const pending = page.waitForRequest('**/api/reisewetter?*')
        await weather.click()
        const request = await pending
        const failed = page.waitForEvent('requestfailed', r => r === request)
        await stop.click()
        await failed
        assert.equal(await page.locator('html').getAttribute('data-aborted'), '4')
        await check('pending weather request aborted', 3, 4)
        await render(true, null, true)
        await weather.waitFor()
        assert.equal(await page.locator('body').getAttribute('data-resolving'), null)
        await weather.click()
        await page.locator('body[data-resolving]').waitFor({ state: 'attached' })
        await stop.click()
        await page.evaluate(() => (window as unknown as { finishPlace(): void }).finishPlace())
        await check('no weather after revoked place lookup', 3, 4)
        await render(true)
        await open.click()
        await load.click()
        await frame.waitFor()
        await render(true, 1)
        await frame.waitFor({ state: 'detached' })
        await page.getByText('Das Vorschaufenster ist beendet.').waitFor()
        await check('pilot expired', 4, 4)
        await close()
        await render(false)
        await weather.waitFor({ state: 'detached' })
        await choose(CMP_OPTIONAL_CATEGORIES)
        await open.click()
        await check('technical controls off', 4, 4)
        assert.equal(await load.count(), 0)
        await close()
        assert.equal(await note.inputValue(), 'Manuelle Planung')
        await page.reload()
        await weather.waitFor()
        await open.click()
        await load.waitFor()
        await check('reload has no stored decisions', 4, 4)
        await close()
        await render(true, null, false, true)
        await page.locator('.rk-inline').waitFor()
        await load.waitFor()
        await check('inline map also needs a local opt-in', 4, 4)
        await load.click()
        await frame.waitFor()
        await check('inline map only', 5, 4)
        await revoke.click()
        await frame.waitFor({ state: 'detached' })
        await check('inline withdrawal', 5, 4)
        await choose([])
        await load.press('Enter')
        await frame.contentFrame().getByText('Lokale Karte').waitFor()
        await frame.evaluate(el => el.replaceWith(document.createTextNode('Synthetische Sperre')))
        await page.getByText('Die Karte wurde blockiert. Du kannst ohne Karte weiterplanen.').waitFor({ timeout: 3000 })
        await choose(CMP_OPTIONAL_CATEGORIES)
        assert.equal(await frame.count(), 0)
        await check('no bypass or automatic restart after external block', 6, 4)
        await shot('karte-blockiert')
        await revoke.press('Enter')
        await load.waitFor()
        await check('withdraw even while blocked', 6, 4)
      } finally {
        if (folder) writeFileSync(folder + '/' + width + '.json', JSON.stringify({ requests, steps, errors, unexpected }, null, 2))
        await page.close()
      }
    }
  } finally { await browser.close() }
})
