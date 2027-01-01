import { isolierteAnbieter } from '@/scripts/privacybee-cmp-widget-consent-s2/anbieter-browser'
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import type { Browser, Locator, Page } from 'playwright'

import { PrivacyBeeCmpBoundary } from '@/components/privacy/PrivacyBeeCmpBoundary'
import { kuenftigeReise, MOTOREN, motorStarten } from '@/lib/trips/organisieren/browser-werkbank'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import { buildBootstrapSource, productionBootstrapSource } from './bootstrap'
import type { Probe } from './release-harness'
import { CMP_BANNER_SRC, CMP_LICENSE_HOST, CMP_OPTIONAL_CATEGORIES, CMP_WEBSITE_ID } from './vertrag'

const out = process.env.CMP_RELEASE_EVIDENCE_DIR
const sizes = [[1440, 900], [1280, 800], [768, 1024], [390, 844], [375, 812]] as const
const entry = 'lib/privacy/privacybee-cmp/release-harness.tsx'
const client = renderToString(createElement(PrivacyBeeCmpBoundary, { harnessRelease: { purpose: 's2-test-release' } }))
const stay = 'https://www.stay22.com'
const activities = 'https://activity.example'
const embeds = ['/embed/viator', '/embed/getyourguide']
const activitySubmit = '[data-organisieren-suche="aktivitaeten"] button.org-go'
const flights = 'https://flight.example'
const footer = 'footer [data-cmp-preferences="footer"]'
const surface = '[data-cmp-preferences="surface"]'
const status = '[data-flug-phase="datenschutz"]'
const stopp = 'Der Flugvergleich wurde aus Datenschutzgründen gestoppt. Lade die Seite neu, damit deine aktuelle Auswahl berücksichtigt wird.'

// Simulates the documented reads, signals and delegated preference control only.
// This fixture cannot attest to the real account settings or actual banner UI.
const fixture = `(() => {
  const optional = ${JSON.stringify(CMP_OPTIONAL_CATEGORIES)};
  const panel = () => document.querySelector('#mock');
  const set = (choice, restored = false) => {
    const values = { SECURITY_STORAGE: true, FUNCTIONALITY_STORAGE: true };
    for (const key of optional) values[key] = choice === 'all' || (choice === 'partial' && key === 'ANALYTICS_STORAGE');
    window.PrivacyBee = {
      hasExplicitConsent: () => choice !== 'pending',
      getAllConsents: () => { if (choice === 'error') throw Error('mock'); return values },
      getConsent: key => values[key]
    };
    if (choice === 'missing') delete window.PrivacyBee;
    document.dispatchEvent(new CustomEvent('privacybee:consent-changed', { detail: { explicitConsent: !restored, consents: values } }));
  };
  window.mockChoice = set;
  set('pending', true);
  const show = () => { panel().hidden = false };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show, { once: true });
  else show();
  document.addEventListener('click', event => {
    if (event.target.closest('a.privacybee-display-preferences[href="#"]')) {
      event.preventDefault();
      panel().dataset.opens = String(Number(panel().dataset.opens) + 1);
      show();
    }
    if (event.target.id === 'deny') set('deny');
    if (event.target.closest('#mock button')) panel().hidden = true;
  });
  document.dispatchEvent(new Event('privacybee:ready'));
})() `

type Choice = 'missing' | 'error' | 'partial' | 'deny' | 'all'
declare global {
  interface Window { mockChoice: (choice: Choice) => void; consentListeners: () => number }
}

function html(css: string, js: string, source: string, theme: string, realActivities: boolean) {
  const reise: Probe['reise'] = kuenftigeReise()
  return dokument(css, js).replace('<html lang="de">', `<html lang="de" data-workspace-theme="${theme}">`)
    .replace('<head>', source ? `<head><script id="jetnity-cmp-bootstrap">${source}</script>` : '<head>')
    .replace('<body>', `<body class="bg-background text-foreground">
      <section id="mock" hidden aria-label="CMP-Test" data-opens="0">
        <button id="deny">Alle ablehnen</button><button id="close">Schliessen</button>
      </section>
      <div id="client">${client}</div><div id="stay"></div><div id="activities"></div>
      <script>window.cmpProbe={realActivities:${realActivities},reise:${JSON.stringify(reise)}};</script>`)
}

async function bannerScripts(page: Page, expected: boolean) {
  const scripts = await page.locator(`script[data-jetnity-cmp],script[src="${CMP_BANNER_SRC}"]`).evaluateAll(nodes =>
    nodes.map(el => ({
      inHead: el.parentElement === document.head,
      async: (el as HTMLScriptElement).async,
      attributes: Object.fromEntries(Array.from(el.attributes, attr => [attr.name, attr.value])),
    })))
  assert.deepEqual(scripts, expected ? [{
    inHead: true, async: false,
    attributes: { src: CMP_BANNER_SRC, 'data-website-id': CMP_WEBSITE_ID, 'data-jetnity-cmp': 'banner' },
  }] : [])
  return scripts
}

async function focusProof(target: Locator) {
  await target.scrollIntoViewIfNeeded()
  const proof = await target.evaluate(el => {
    const r = el.getBoundingClientRect()
    const style = getComputedStyle(el)
    return {
      keyboard: el === document.activeElement && el.matches(':focus-visible'),
      outline: style.outline, offset: style.outlineOffset, width: parseFloat(style.outlineWidth),
      contained: r.left >= 0 && r.right <= innerWidth && r.height >= 44 && document.documentElement.scrollWidth <= innerWidth,
      reachable: el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)),
    }
  })
  assert.ok(proof.keyboard && proof.contained && proof.reachable && proof.width >= 2, JSON.stringify(proof))
  return proof
}

async function shot(page: Page, name: string) {
  if (out) await page.screenshot({ path: join(out, name + '.png'), animations: 'disabled' })
}

let css: string, normal: string, positive: string
before(async () => {
  if (out) mkdirSync(out, { recursive: true })
  ;[css, normal, positive] = await Promise.all([projektCss(), bundeln(true, entry), bundeln(true, entry, [isolierteAnbieter])])
})

for (const motor of MOTOREN) describe('CMP-RELEASE-1 ' + motor, () => {
  let browser: Browser
  before(async () => { browser = await motorStarten(motor) })
  after(async () => { await browser?.close() })

  async function scenario(name: string, exercise: (page: Page, checkpoint: (step: string, expected: string[], extra?: unknown) => number) => Promise<void>,
    { host = CMP_LICENSE_HOST as string, width = 1280, height = 800, theme = 'light' as 'light' | 'dark',
      kill = false, failure = false, shipped = false, silent = false,
      bannerRelease = true, providerRelease = false, noBootstrap = false, realActivities = false } = {}) {
    // Playwright's injected worker blocker reads navigator.serviceWorker in opaque
    // sandbox frames. Use worker-src on every synthetic document in those cases.
    const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme,
      reducedMotion: 'reduce', serviceWorkers: realActivities ? 'allow' : 'block' })
    const headers = { 'Content-Security-Policy': "worker-src 'none'" }
    if (realActivities) await context.addInitScript(() => {
      const listeners = new Set<EventListenerOrEventListenerObject>()
      const add = document.addEventListener.bind(document)
      const remove = document.removeEventListener.bind(document)
      document.addEventListener = (type: string, fn: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions) => {
        if (type === 'privacybee:consent-changed') listeners.add(fn)
        add(type, fn, options)
      }
      document.removeEventListener = (type: string, fn: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions) => {
        if (type === 'privacybee:consent-changed') listeners.delete(fn)
        remove(type, fn, options)
      }
      window.consentListeners = () => listeners.size
    })
    const page = await context.newPage()
    const requests: { url: string; type: string; method: string }[] = []
    const errors: string[] = []
    const steps: unknown[] = []
    const source = noBootstrap ? '' : shipped ? productionBootstrapSource(kill ? 'aus' : '') : buildBootstrapSource({ bannerRelease, providerRelease, killDenied: kill })
    const body = html(css, providerRelease && !shipped ? positive : normal, source, theme, realActivities)
    const origin = 'https://' + host
    const banner = !noBootstrap && bannerRelease && !kill && host === CMP_LICENSE_HOST
    page.on('pageerror', e => errors.push(e.message))
    await context.route('**/*', route => {
      const req = route.request()
      const url = new URL(req.url())
      requests.push({ url: url.href, type: req.resourceType(), method: req.method() })
      if (url.origin === origin && ['/', '/navigation'].includes(url.pathname)) return route.fulfill({ headers, contentType: 'text/html', body })
      if (url.origin === origin && url.pathname === '/brand/jetnity-logo.png') {
        return route.fulfill({ contentType: 'image/png', body: readFileSync('public/brand/jetnity-logo.png') })
      }
      if (url.href === CMP_BANNER_SRC) {
        if (failure) return route.abort()
        return route.fulfill({ contentType: 'text/javascript', body: silent ? '' : fixture })
      }
      if (realActivities && url.origin === origin && url.pathname === '/api/activities/search') {
        return route.fulfill({ json: { status: 'empty', message: 'Keine Testangebote', options: [] } })
      }
      if ([stay, activities, flights].includes(url.origin) || (realActivities && url.origin === origin && embeds.includes(url.pathname))) {
        return route.fulfill({ headers, contentType: 'text/html', body: '<!doctype html><title>Synthetischer Rahmen</title><p>Testinhalt geladen</p>' })
      }
      return route.abort()
    })
    const checkpoint = (step: string, expected: string[], extra?: unknown) => {
      const external = requests.filter(r => {
        const url = new URL(r.url)
        return url.origin === origin ? embeds.includes(url.pathname) : r.url !== CMP_BANNER_SRC
      })
      const searches = requests.filter(r => new URL(r.url).pathname === '/api/activities/search').length
      steps.push({ step, requestCount: requests.length, external, searches, extra })
      assert.deepEqual(external.map(r => {
        const url = new URL(r.url)
        return url.origin === origin ? url.pathname : url.origin
      }).sort(), [...expected].sort(), step)
      assert.deepEqual(errors, [])
      return searches
    }
    try {
      await page.goto(origin + '/')
      await page.locator('main button.org-go').waitFor()
      assert.equal(requests.filter(r => r.url === CMP_BANNER_SRC).length, Number(banner))
      const scripts = await bannerScripts(page, banner)
      const background = await page.locator('.workspace-shell').evaluate(el => getComputedStyle(el).backgroundColor)
      assert.equal(background, theme === 'dark' ? 'rgb(17, 21, 20)' : 'rgb(242, 247, 244)')
      checkpoint('first visit', [], { background, scripts })
      await exercise(page, checkpoint)
      await bannerScripts(page, banner)
      assert.deepEqual(errors, [])
      const documents = requests.filter(r => r.type === 'document' && new URL(r.url).origin === origin && !embeds.includes(new URL(r.url).pathname))
      assert.equal(requests.filter(r => r.url === CMP_BANNER_SRC).length, banner ? documents.length : 0)
      const paths = ['/', '/navigation', '/brand/jetnity-logo.png']
      if (realActivities) paths.push(...embeds, '/api/activities/search')
      assert.ok(requests.filter(r => new URL(r.url).origin === origin).every(r => paths.includes(new URL(r.url).pathname)))
    } finally {
      await context.close()
      if (out) writeFileSync(join(out, motor + '-' + name + '.json'), JSON.stringify({ motor, version: browser.version(), realActivities, host, width, height, theme, kill, failure, shipped, silent, bannerRelease, providerRelease, isolatedVendors: providerRelease && !shipped, noBootstrap, steps, requests, errors }, null, 2))
    }
  }

  for (const [width, height] of sizes) for (const theme of ['light', 'dark'] as const) {
    const name = width + '-' + theme
    test(name + ' refusal, keyboard, preferences, native flight controls', async () => {
      await scenario(name, async (page, checkpoint) => {
        await page.keyboard.press('Tab')
        assert.equal(await page.evaluate(() => document.activeElement?.id), 'deny')
        await page.keyboard.press('Enter')
        await page.locator('#mock').waitFor({ state: 'hidden' })
        await page.locator('main button.org-go').focus()
        await page.keyboard.press('Enter')
        await page.locator(status).waitFor()
        assert.match(await page.locator(status).innerText(), /gültige Einwilligung nötig\. Starte die Suche danach erneut\./)
        assert.equal(await page.locator('iframe,dialog[open],[role=dialog],.flug-frame-rahmen:visible').count(), 0)
        await page.waitForFunction(() => document.activeElement?.firstElementChild?.hasAttribute('data-flug-ergebnisse') === true)
        await page.keyboard.press('Tab')
        checkpoint('explicit recheck', [], await focusProof(page.getByRole('button', { name: 'Flugangebote erneut laden' })))
        await page.keyboard.press('Tab')
        checkpoint('refused flight', [], await focusProof(page.locator(surface)))
        await page.locator(surface).evaluate(el => el.scrollIntoView({ block: 'center' }))
        await shot(page, motor + '-' + name + '-flight')
        await page.keyboard.press('Space')
        await page.locator('#mock').waitFor()
        await page.locator('#close').click()
        assert.equal(await page.locator('[data-flug-ergebnisse] summary, form[action], [name=sid], [name=url]').count(), 0)
        assert.doesNotMatch(await page.locator('main, [href], [src], [action], [formaction]').evaluateAll(nodes =>
          nodes.map(node => node.outerHTML).join('\n')), /booking\.com|anrdoezrs|dpbolvw|101919996/i)
        assert.equal(await page.locator('link[rel=prefetch],link[rel=preconnect]').count(), 0)
        await page.locator(surface).focus()
        await page.keyboard.press('Shift+Tab')
        checkpoint('native retry', [], await focusProof(page.getByRole('button', { name: 'Flugangebote erneut laden' })))
        await page.locator('footer a[href="/datenquellen"]').focus()
        await page.keyboard.press('Tab')
        checkpoint('footer', [], await focusProof(page.locator(footer)))
        await shot(page, motor + '-' + name + '-footer')
        await page.keyboard.press('Enter')
        await page.locator('#mock').waitFor()
        await page.locator('#deny').click()
        await page.evaluate(() => { window.cmpProbe.stay(); window.cmpProbe.remount() })
        await page.addScriptTag({ content: buildBootstrapSource({ bannerRelease: true, providerRelease: false, killDenied: false }) })
        await page.locator('[data-cmp-phase=ready]').waitFor({ state: 'attached' })
        assert.equal(await page.locator('script[data-jetnity-cmp]').count(), 1)
        assert.equal(await page.locator('iframe').count(), 0)
        checkpoint('navigation and remount', [])
      }, { width, height, theme, shipped: true, providerRelease: true })
    })
  }

  test('D0R103/107: one delegated click per mouse, Enter or Space activation on both links', async () => {
    await scenario('reopen', async (page, checkpoint) => {
      const panel = page.locator('#mock')
      await page.locator('#deny').click()
      await page.locator('main button.org-go').click()
      await page.locator(status).waitFor()
      const url = page.url()
      let opens = 0
      for (const selector of [surface, footer]) {
        const link = page.locator(selector).and(page.getByRole('link', { name: selector === footer ? 'Datenschutz-Einstellungen' : 'Datenschutzeinstellungen öffnen', exact: true }))
        await link.waitFor()
        assert.equal(await link.evaluate(el => el.matches('a.privacybee-display-preferences[href="#"]')), true)
        for (const input of ['click', 'Enter', 'Space'] as const) {
          await panel.waitFor({ state: 'hidden' })
          if (input === 'click') await link.click()
          else {
            await link.focus()
            await page.keyboard.down(input)
            await page.keyboard.down(input) // auto-repeat must not reopen the panel
            await page.keyboard.up(input)
          }
          await panel.waitFor()
          assert.equal(await panel.getAttribute('data-opens'), String(++opens))
          assert.equal(page.url(), url)
          assert.equal(await page.locator('iframe').count(), 0)
          checkpoint(selector + ' ' + input, [], { opens })
          await page.locator('#close').click()
        }
      }
    })
  })

  test('unlicensed hosts, shipped kill switch, kill, script failure and missing ready block even a stale API', async () => {
    for (const [name, options] of Object.entries({
      absent: { noBootstrap: true }, providerOnly: { bannerRelease: false },
      shippedKill: { shipped: true, kill: true }, kill: { kill: true }, failed: { failure: true }, silent: { silent: true },
      local: { host: 'localhost' }, preview: { host: 'jetnity-preview.vercel.app' }, foreign: { host: 'jetnity.com.example' },
    })) {
      await scenario(name, async (page, checkpoint) => {
        await page.evaluate(keys => {
          const values = Object.fromEntries(['SECURITY_STORAGE', 'FUNCTIONALITY_STORAGE', ...keys].map(k => [k, true]))
          window.PrivacyBee = { getAllConsents: () => values, hasExplicitConsent: () => true, getConsent: (k: string) => values[k] }
          document.dispatchEvent(new Event('privacybee:consent-changed'))
          window.cmpProbe.stay()
        }, CMP_OPTIONAL_CATEGORIES)
        await page.locator('main button.org-go').click()
        await page.locator(status).waitFor()
        assert.equal(await page.locator('[data-cmp-preferences],iframe').count(), 0)
        assert.deepEqual(await page.evaluate(() => window.cmpProbe.permissions()), [false, false, false, false])
        checkpoint(name, [])
      }, { providerRelease: true, ...options })
    }
  })

  test('Auslieferung: nur der Flug nach vollständiger Zustimmung und Suchauftrag', async () => {
    await scenario('coordinated-release', async (page, checkpoint) => {
      await page.locator('#deny').click()
      const search = page.locator('main button.org-go')
      for (const choice of ['deny', 'missing', 'partial', 'error'] as const) {
        await page.evaluate(c => window.mockChoice(c), choice)
        await search.click()
        await page.locator(status).waitFor()
        assert.equal(await page.locator('iframe').count(), 0)
        checkpoint(choice, [])
      }
      await page.evaluate(() => { window.mockChoice('all'); window.cmpProbe.stay() })
      assert.deepEqual(await page.evaluate(() => window.cmpProbe.permissions()), [false, false, false, false])
      assert.equal(await page.locator('iframe').count(), 0)
      checkpoint('no implicit load', [])
      await search.click()
      await page.frameLocator('iframe.flug-frame').getByText('Testinhalt geladen').waitFor()
      assert.equal(await page.locator('iframe').count(), 1)
      checkpoint('flight only', [flights])
      await page.evaluate(() => window.mockChoice('deny'))
      await page.locator('iframe').waitFor({ state: 'detached' })
      await page.locator(status).waitFor()
      assert.equal(await page.getByText(stopp, { exact: true }).count(), 1)
      await page.evaluate(() => { window.mockChoice('all'); window.dispatchEvent(new Event('pageshow')) })
      assert.equal(await page.locator('iframe').count(), 0)
      checkpoint('withdrawal, then regrant without action', [flights])
      await search.click()
      await page.frameLocator('iframe.flug-frame').getByText('Testinhalt geladen').waitFor()
      await page.locator('script[data-jetnity-cmp]').dispatchEvent('error')
      await page.locator('iframe').waitFor({ state: 'detached' })
      await search.click()
      await page.locator(status).waitFor()
      checkpoint('script error blocks reload', [flights, flights])
    }, { shipped: true, providerRelease: true })
  })

  test('pending, API loss and error, selective consent, refusal, reload and banner-only', async () => {
    await scenario('states', async (page, checkpoint) => {
      await page.locator('#close').click()
      await page.evaluate(() => { window.cmpProbe.remount(); window.cmpProbe.stay() })
      await page.locator('main button.org-go').click()
      await page.locator(status).waitFor()
      checkpoint('close, navigation and search', [])
      for (const choice of ['missing', 'error', 'partial', 'deny'] as const) {
        await page.evaluate(c => { window.mockChoice(c); window.cmpProbe.stay() }, choice)
        for (const selector of [footer, surface]) {
          await page.locator(selector).waitFor({ state: choice === 'missing' || choice === 'error' ? 'detached' : 'visible' })
        }
        assert.equal(await page.locator('iframe').count(), 0)
        assert.deepEqual(await page.evaluate(() => window.cmpProbe.permissions()), [false, false, false, false])
        checkpoint(choice, [])
      }
      await page.reload()
      await page.locator('main button.org-go').waitFor()
      assert.equal(await page.locator('iframe').count(), 0)
      assert.equal(await page.locator('script[data-jetnity-cmp]').count(), 1)
      assert.equal(await page.locator('[data-flug-ergebnisse]').count(), 0)
      await page.locator(footer).waitFor()
      checkpoint('reload without consent', [])
      await page.evaluate(() => window.mockChoice('all'))
      await page.evaluate(() => window.cmpProbe.stay())
      await page.locator('main button.org-go').click()
      await page.locator(status).waitFor()
      assert.equal(await page.locator('iframe').count(), 0)
      assert.deepEqual(await page.evaluate(() => window.cmpProbe.permissions()), [false, false, false, false])
      checkpoint('banner only, all categories granted', [])
    })
  })

  test('banner alone cannot activate a widget even with a separate flight release', async () => {
    await scenario('banner-only', async (page, checkpoint) => {
      await page.evaluate(() => { window.mockChoice('all'); window.cmpProbe.stay() })
      await page.locator(footer).waitFor()
      await page.locator('main button.org-go').click()
      await page.locator(status).waitFor()
      assert.equal(await page.locator('iframe').count(), 0)
      assert.deepEqual(await page.evaluate(() => window.cmpProbe.permissions()), [false, false, false, false])
      checkpoint('no provider release', [])
    })
  })

  for (const mode of ['render', 'partner', 'remount'] as const) {
    test('CMP-R105-F1 activity withdrawal survives ' + mode, async () => {
      await scenario('activity-' + mode, async (page, checkpoint) => {
        const frame = (title: string) => page.frameLocator(`iframe[title="${title}"]`).getByText('Testinhalt geladen')
        const loaded = async () => {
          await frame('Viator').waitFor()
          await frame('GetYourGuide').waitFor()
          await page.locator('[data-aktivitaet-suche="fertig"]').waitFor()
        }
        const blocked = async (step: string, expected: string[], searches = 1) => {
          await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
          const state = await page.locator('#activities').evaluate(el => ({
            frames: el.querySelectorAll('iframe').length,
            blocked: !!el.querySelector('[data-activity-widget-blocked]'),
            stage: el.querySelector('[data-aktivitaet-ziel]')?.getAttribute('data-aktivitaet-ziel'),
            revision: el.firstElementChild?.getAttribute('data-revision'),
          }))
          assert.equal(checkpoint(step, expected, state), searches, step)
          assert.equal(state.stage, 'stage-bkk')
          assert.equal(state.frames, 0, step)
          assert.ok(state.blocked, step)
        }

        await page.evaluate(() => window.mockChoice('all'))
        await loaded()
        assert.equal(checkpoint('first grant for existing entry', embeds), 1)
        await page.evaluate(() => {
          const sources = Array.from(document.querySelectorAll('iframe'), el => el.contentWindow)
          window.mockChoice('deny')
          for (const [i, source] of sources.entries()) {
            window.dispatchEvent(new MessageEvent('message', { source, origin: 'null',
              data: { quelle: i ? 'jetnity-gyg-rahmen' : 'jetnity-viator-rahmen', art: 'hoehe', px: 900 } }))
          }
        })
        await page.locator('iframe').waitFor({ state: 'detached' })
        await blocked('withdrawal and late frame messages', embeds)
        await page.evaluate(() => window.mockChoice('all'))
        await blocked('regrant outside callback', embeds)
        await page.evaluate(m => window.cmpProbe.renderActivity(m), mode)
        await page.locator('#activities [data-revision="2"]').waitFor({ state: 'attached' })
        await blocked('independent ' + mode, embeds)
        await page.evaluate(() => {
          for (let i = 0; i < 2; i++) {
            window.mockChoice('all')
            document.dispatchEvent(new Event('privacybee:ready'))
            document.dispatchEvent(new Event('jetnity:cmp-script'))
            window.dispatchEvent(new Event('focus'))
            window.dispatchEvent(new Event('pageshow'))
          }
        })
        await blocked('repeated signals', embeds)
        await page.locator('#activities form.org-form').dispatchEvent('submit')
        await blocked('untrusted submit', embeds)
        await page.locator(activitySubmit).click()
        await loaded()
        const twice = [...embeds, ...embeds]
        const searches = checkpoint('fresh search for the same destination', twice)
        assert.equal(searches, mode === 'render' ? 1 : 2)
        await page.evaluate(() => { window.mockChoice('deny'); window.mockChoice('all') })
        await blocked('synchronous withdrawal and regrant of fresh search', twice, searches)
        await page.evaluate(() => window.cmpProbe.renderActivity('partner'))
        await page.locator('#activities [data-revision="3"]').waitFor({ state: 'attached' })
        await blocked('remount of submitted search', twice, searches)
        await page.evaluate(() => window.mockChoice('deny'))
        await blocked('denial alone cannot repeat the native search', twice, searches)
        await page.locator(activitySubmit).click()
        await page.locator('[data-aktivitaet-suche="fertig"]').waitFor()
        await blocked('F206 deliberate native search while denied', twice, searches + 1)
        await page.evaluate(() => window.mockChoice('all'))
        await blocked('submission while denied cannot revive a retired entry', twice, searches + 1)
      }, { providerRelease: true, realActivities: true })
    })
  }

  async function activityState(page: Page) {
    return page.locator('#activities').evaluate(async el => {
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
      return {
        children: el.childElementCount, listeners: window.consentListeners(),
        stage: el.querySelector('[data-aktivitaet-ziel]')?.getAttribute('data-aktivitaet-ziel'),
        native: el.querySelector('[data-aktivitaet-suche]')?.getAttribute('data-aktivitaet-suche'),
        frames: el.querySelectorAll('iframe').length, blocked: !!el.querySelector('[data-activity-widget-blocked]'),
      }
    })
  }

  async function loadedActivities(page: Page) {
    for (const title of ['Viator', 'GetYourGuide']) {
      await page.frameLocator(`iframe[title="${title}"]`).getByText('Testinhalt geladen').waitFor()
    }
  }

  for (const deniedOnReturn of [false, true]) {
    const name = deniedOnReturn ? 'F203' : 'F202'
    test('CMP-R105-F2 ' + name + ' withdrawal without a mounted activity tree', async () => {
      await scenario(name, async (page, checkpoint) => {
        await page.evaluate(() => window.mockChoice('all'))
        await loadedActivities(page)
        await page.locator('[data-aktivitaet-suche="fertig"]').waitFor()
        const active = await activityState(page)
        assert.equal(checkpoint('active', embeds, active), 1)
        await page.evaluate(() => window.cmpProbe.unmountActivity())
        const gone = await activityState(page)
        assert.equal(checkpoint('root.unmount completed', embeds, gone), 1)
        assert.equal(gone.children, 0)
        assert.equal(gone.frames, 0)
        assert.equal(active.listeners - gone.listeners, 3, 'form, area and widget gate unsubscribed')
        await page.evaluate(() => window.mockChoice('deny'))
        const absent = await activityState(page)
        assert.equal(checkpoint('withdrawal during absence', embeds, absent), 1)
        assert.equal(absent.children, 0)
        if (!deniedOnReturn) await page.evaluate(() => window.mockChoice('all'))
        await page.evaluate(() => window.cmpProbe.renderActivity('render'))
        await page.locator('[data-aktivitaet-ziel="stage-bkk"]').waitFor()
        const blocked = async (label: string, expected: string[], searches: number) => {
          const state = await activityState(page)
          assert.equal(checkpoint(label, expected, state), searches, label)
          assert.equal(state.frames, 0)
          assert.ok(state.blocked)
          assert.equal(state.stage, 'stage-bkk')
          assert.equal(state.native, 'verdeckt')
        }
        await blocked('automatic return', embeds, 1)
        await page.evaluate(() => {
          window.mockChoice('all')
          window.dispatchEvent(new Event('focus'))
          window.dispatchEvent(new Event('pageshow'))
          document.dispatchEvent(new Event('privacybee:ready'))
        })
        await blocked('regrant and late signals', embeds, 1)
        assert.equal(gone.listeners - absent.listeners, 1, 'document observer released on withdrawal')
        await page.locator(activitySubmit).click()
        await loadedActivities(page)
        await page.locator('[data-aktivitaet-suche="fertig"]').waitFor()
        const twice = [...embeds, ...embeds]
        assert.equal(checkpoint('F205 trusted same stage', twice, await activityState(page)), 2)
        await page.evaluate(() => window.cmpProbe.renderActivity('render'))
        await page.locator('[data-revision="3"]').waitFor()
        assert.equal(checkpoint('fresh rerender', twice, await activityState(page)), 2)
        await page.evaluate(() => window.cmpProbe.renderActivity('partner'))
        await page.locator('[data-revision="4"]').waitFor()
        await loadedActivities(page)
        await page.locator('[data-aktivitaet-suche="fertig"]').waitFor()
        const three = [...twice, ...embeds]
        assert.equal(checkpoint('fresh partner remount', three, await activityState(page)), 3)
        await page.evaluate(() => window.cmpProbe.renderActivity('remount'))
        await page.locator('[data-revision="5"]').waitFor()
        await blocked('old entry still retired after fresh search', three, 3)
      }, { providerRelease: true, realActivities: true })
    })
  }

  test('CMP-R105-F2 F206 a native form submission survives a prior widget withdrawal', async () => {
    await scenario('F206', async (page, checkpoint) => {
      await page.evaluate(() => window.mockChoice('all'))
      await loadedActivities(page)
      await page.locator('[data-aktivitaet-suche="fertig"]').waitFor()
      await page.evaluate(() => window.mockChoice('deny'))
      await page.locator('iframe').waitFor({ state: 'detached' })
      assert.equal(checkpoint('withdrawal without remount', embeds, await activityState(page)), 1)
      await Promise.all([page.waitForResponse(r => r.url().endsWith('/api/activities/search')), page.locator(activitySubmit).click()])
      await page.locator('[data-aktivitaet-suche="fertig"]').waitFor()
      assert.equal(checkpoint('new native search', embeds, await activityState(page)), 2)
      await page.evaluate(() => window.mockChoice('all'))
      const state = await activityState(page)
      assert.equal(checkpoint('no implicit widget grant', embeds, state), 2)
      assert.equal(state.frames, 0)
      assert.ok(state.blocked)
      assert.equal(state.native, 'fertig')
    }, { providerRelease: true, realActivities: true })
  })

  for (const mode of ['standalone', 'other-trip', 'other-stage'] as const) {
    test('CMP-R105-F2 F204 independent standalone ' + mode, async () => {
      await scenario('F204-' + mode, async (page, checkpoint) => {
        await page.locator('[data-aktivitaet-suche="fertig"]').waitFor()
        await page.evaluate(() => window.cmpProbe.renderActivity('standalone'))
        await page.locator('#activity-destination-select').waitFor()
        await page.evaluate(() => window.mockChoice('all'))
        await loadedActivities(page)
        assert.equal(checkpoint('first grant standalone', embeds, await activityState(page)), 1)
        await page.evaluate(() => window.mockChoice('deny'))
        await page.locator('iframe').waitFor({ state: 'detached' })
        const search = page.locator('#activities').getByRole('button', { name: /Für dieses Ziel suchen|Erneut suchen/ })
        await search.click()
        await page.locator('[data-aktivitaet-suche="fertig"]').waitFor()
        assert.equal(checkpoint('F206 native only while denied', embeds, await activityState(page)), 2)
        await page.evaluate(() => window.mockChoice('all'))
        const old = await activityState(page)
        assert.equal(checkpoint('old standalone entry', embeds, old), 2)
        assert.ok(old.blocked)
        assert.equal(old.frames, 0)
        if (mode === 'standalone') {
          await Promise.all([page.waitForResponse(r => r.url().endsWith('/api/activities/search')), search.click()])
          await page.locator('[data-aktivitaet-suche="fertig"]').waitFor()
        } else {
          await page.evaluate(m => window.cmpProbe.renderActivity(m), mode)
          await page.locator(`[data-view="${mode}"]`).waitFor()
        }
        const current = await activityState(page)
        if (current.blocked) assert.fail(JSON.stringify({ mode, current, searches: checkpoint('blocked independent ' + mode, embeds, current) }))
        await loadedActivities(page)
        const twice = [...embeds, ...embeds]
        const count = mode === 'standalone' ? 3 : 2
        assert.equal(checkpoint('new authorized frames', twice, await activityState(page)), count)
        await page.evaluate(() => {
          window.cmpProbe.unmountActivity()
          window.cmpProbe.renderActivity('standalone')
        })
        await page.locator('#activity-destination-select').waitFor()
        const restored = await activityState(page)
        assert.equal(checkpoint('old standalone remount', twice, restored), count)
        assert.ok(restored.blocked)
        assert.equal(restored.frames, 0)
      }, { providerRelease: true, realActivities: true })
    })
  }

  test('a late banner error retires live frames despite an affirmative API', async () => {
    await scenario('script-error', async (page, checkpoint) => {
      await page.evaluate(() => { window.mockChoice('all'); window.cmpProbe.stay() })
      await page.locator('main button.org-go').click()
      for (const selector of ['iframe.flug-frame', 'iframe.stay22-frame', 'iframe[title="Synthetische Aktivität"]']) {
        await page.frameLocator(selector).getByText('Testinhalt geladen').waitFor()
      }
      const expected = [activities, stay, flights]
      checkpoint('three active frames', expected)
      await page.locator('script[data-jetnity-cmp]').dispatchEvent('error')
      await page.locator('iframe').waitFor({ state: 'detached' })
      await page.locator(status).waitFor()
      await page.evaluate(() => { window.mockChoice('all'); window.cmpProbe.stay() })
      await page.locator('main button.org-go').click()
      await page.locator(status).waitFor()
      assert.equal(await page.locator('[data-cmp-preferences],iframe').count(), 0)
      assert.deepEqual(await page.evaluate(() => window.cmpProbe.permissions()), [false, false, false, false])
      checkpoint('no restart after script failure', expected)
    }, { providerRelease: true })
  })

  test('Widerspruch, unlesbarer Speicher und verlorene Signale geben keine Suche frei', async () => {
    await scenario('widerspruch', async (page, checkpoint) => {
      await page.evaluate(() => {
        window.mockChoice('all')
        const api = window.PrivacyBee as { getAllConsents(): Record<string, boolean> }
        document.dispatchEvent(new CustomEvent('privacybee:consent-changed', {
          detail: { explicitConsent: true, consents: { ...api.getAllConsents(), AD_STORAGE: false } },
        }))
      })
      await page.locator('main button.org-go').click()
      await page.locator(status).waitFor()
      await page.evaluate(() => {
        window.mockChoice('all')
        document.dispatchEvent(new Event('privacybee:consent-changed'))
      })
      await page.locator('main button.org-go').click()
      await page.locator(status).waitFor()
      await page.evaluate(() => {
        window.mockChoice('all')
        const suchen = document.querySelector<HTMLButtonElement>('main button.org-go')!
        suchen.click()
        window.mockChoice('deny')
        window.mockChoice('all')
        // Synchronous check even if the storage event has yet to arrive.
        localStorage.removeItem('jetnity:cmp:revision:1')
        suchen.click()
      })
      await page.locator(status).waitFor()
      await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw Error('blockiert') } }))
      await page.reload()
      await page.locator('main button.org-go').waitFor()
      await page.evaluate(() => window.mockChoice('all'))
      await page.locator('main button.org-go').click()
      await page.locator(status).waitFor()
      assert.equal(await page.locator('iframe').count(), 0)
      checkpoint('Auch bei positiver API gesperrt', [])
    }, { shipped: true })
  })

  test('Formulardaten bleiben bei CMP-Wechsel und Reload im selben Tab erhalten', async () => {
    await scenario('formular', async (page, checkpoint) => {
      page.setDefaultTimeout(5000)
      const form = page.locator('main .org-form').first()
      const daten = () => form.evaluate(el => ({
        orte: Array.from(el.querySelectorAll<HTMLInputElement>('.org-air-input'), e => e.value),
        termine: Array.from(el.querySelectorAll('.reise-datum-trigger'), e => e.getAttribute('aria-label')),
        klasse: el.querySelector('.sl-ausloeser')?.textContent,
      }))
      await page.locator('#deny').click()
      const vorher = await daten()
      await form.getByRole('checkbox').uncheck()
      await form.getByRole('button', { name: 'Abflug und Ziel tauschen' }).click()
      await form.locator('.reise-datum-trigger').first().press('Enter')
      const tage = page.locator('dialog [data-datum]:visible:enabled')
      await tage.nth(3).click()
      await tage.nth(7).click()
      await page.locator('dialog .reise-uebernehmen').click()
      await form.locator('.sl-ausloeser').press('Enter')
      await page.getByRole('button', { name: 'Kinder hinzufügen' }).click()
      await page.getByRole('button', { name: 'Business', exact: true }).press('Enter')
      await page.locator('.sl-flaeche').getByRole('button', { name: 'Übernehmen' }).click()
      const wahl = await daten()
      assert.notDeepEqual(wahl.orte, vorher.orte)
      assert.notDeepEqual(wahl.termine, vorher.termine)
      assert.match(wahl.klasse ?? '', /Business/)
      await form.locator('button.org-go').click()
      await page.locator(surface).click()
      await page.evaluate(() => window.mockChoice('all'))
      assert.deepEqual(await daten(), wahl)
      checkpoint('Zustimmung allein startet keine Suche', [])
      await page.reload()
      await form.locator('.sl-ausloeser').waitFor()
      await page.waitForLoadState('networkidle')
      const ergebnis = await daten()
      console.info('Formular vor und nach Reload', { wahl, ergebnis })
      assert.deepEqual(ergebnis, wahl)
      assert.equal(await page.locator('[data-flug-ergebnisse]').count(), 0)
      await page.evaluate(() => window.mockChoice('all'))
      checkpoint('Kein gespeicherter Suchauftrag', [])
      await form.evaluate(el => el.scrollIntoView({ block: 'center' }))
      await shot(page, 'formular-nach-reload')
      await form.locator('button.org-go').click()
      await page.frameLocator('iframe.flug-frame').getByText('Testinhalt geladen').waitFor()
      checkpoint('Erst nach erneutem Klick', [flights])
    }, { shipped: true, width: 390, height: 844 })
  })

  test('Gestoppter Vergleich: manuelles Neuladen schützt auch spätere Eingaben und verweigerten Sitzungsspeicher', async () => {
    await scenario('stopp-mobil', async (page, checkpoint) => {
      const form = page.locator('main .org-form').first()
      const suche = form.locator('button.org-go')
      const neu = page.getByRole('button', { name: 'Seite neu laden', exact: true })
      await page.locator('#deny').click()
      await suche.click()
      await page.locator(status).waitFor()
      assert.equal(await neu.count(), 0)
      await page.evaluate(() => window.mockChoice('all'))
      await suche.click()
      await page.frameLocator('iframe.flug-frame').getByText('Testinhalt geladen').waitFor()
      await page.evaluate(() => {
        localStorage.removeItem('jetnity:cmp:revision:1')
        // Bereits vorhandener Wiederholungsknopf vor jedem Storage-Ereignis.
        document.querySelector<HTMLButtonElement>('[aria-label="Flugangebote erneut laden"]')!.click()
      })
      await page.locator(status).waitFor()
      assert.equal(await page.getByText(stopp, { exact: true }).count(), 1)
      await form.getByRole('button', { name: 'Abflug und Ziel tauschen' }).click()
      await form.locator('.sl-ausloeser').press('Enter')
      await page.getByRole('button', { name: 'Kinder hinzufügen' }).click()
      await page.getByRole('button', { name: 'Business', exact: true }).press('Enter')
      await page.locator('.sl-flaeche').getByRole('button', { name: 'Übernehmen' }).click()
      const stand = () => form.evaluate(el => ({
        orte: Array.from(el.querySelectorAll<HTMLInputElement>('.org-air-input'), e => e.value),
        termine: Array.from(el.querySelectorAll('.reise-datum-trigger'), e => e.getAttribute('aria-label')),
        klasse: el.querySelector('.sl-ausloeser')?.textContent,
      }))
      const vorher = await stand()
      assert.match(vorher.klasse ?? '', /Business/)
      await neu.evaluate(el => el.scrollIntoView({ block: 'center' }))
      await shot(page, motor + '-stopp-mobil')
      const speicher = await page.evaluateHandle(() => Object.getOwnPropertyDescriptor(window, 'sessionStorage')!)
      await page.evaluate(() => {
        const zeit = Date.now
        Date.now = () => zeit() - 121000
        document.dispatchEvent(new Event('jetnity:cmp-invalidated'))
        Date.now = zeit
        Object.defineProperty(window, 'sessionStorage', { configurable: true, get() { throw Error('gesperrt') } })
      })
      await neu.click()
      await page.getByText(/Deine Eingaben konnten nicht gesichert werden/).waitFor()
      assert.deepEqual(await stand(), vorher)
      checkpoint('Kein Datenverlust bei blockiertem Speicher', [flights])
      await shot(page, motor + '-speicher-gesperrt')
      await page.evaluate(original => { Object.defineProperty(window, 'sessionStorage', original) }, speicher)
      await speicher.dispose()
      await Promise.all([page.waitForEvent('load'), neu.click()])
      await suche.waitFor()
      assert.deepEqual(await stand(), vorher)
      assert.equal(await page.locator('[data-flug-ergebnisse],iframe').count(), 0)
      await page.evaluate(() => window.mockChoice('all'))
      assert.equal(await page.locator('iframe').count(), 0)
      checkpoint('Auch nach Reload und neuer Bannerwahl kein weiterer Abruf', [flights])
    }, { shipped: true, width: 390, height: 844 })
  })

  test('Zwei Tabs sperren Aktualisieren, Navigation und verspätete Signale nach Widerruf', async () => {
    await scenario('tab-widerruf', async (page, checkpoint) => {
      const context = page.context()
      const netz: string[] = []
      await context.route(flights + '/**', route => {
        const path = new URL(route.request().url()).pathname
        netz.push(path)
        if (path !== '/') return route.fulfill({ body: 'synthetisch' })
        return route.fulfill({ contentType: 'text/html', body: '<img src="/tickets"><img src="/tracking"><p>Testflug</p>' })
      })
      await page.evaluate(() => window.mockChoice('all'))
      await page.locator('main button.org-go').click()
      await page.frameLocator('iframe.flug-frame').getByText('Testflug').waitFor()
      await page.waitForLoadState('networkidle')
      assert.deepEqual([...netz].sort(), ['/', '/tickets', '/tracking'])
      const widerruf = await context.newPage()
      await widerruf.goto(page.url())
      await widerruf.bringToFront()
      await page.evaluate(() => {
        Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })
        document.dispatchEvent(new Event('visibilitychange'))
      })
      assert.equal(await page.locator('iframe.flug-frame').count(), 1)
      await widerruf.locator('#deny').click()
      // The old document still returns all true. Never copy grants between tabs.
      const automatischEntfernt = await page.locator('iframe.flug-frame').waitFor({ state: 'detached', timeout: 2000 })
        .then(() => true, () => false)
      await page.bringToFront()
      await page.locator(status).waitFor()
      assert.equal(await page.getByText(stopp, { exact: true }).count(), 1)
      assert.equal(await page.getByRole('button', { name: 'Flugangebote erneut laden' }).count(), 0)
      await page.evaluate(() => {
        Reflect.deleteProperty(document, 'visibilityState')
        window.cmpProbe.remount()
        document.dispatchEvent(new Event('visibilitychange'))
        window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))
        window.dispatchEvent(new Event('popstate'))
        document.dispatchEvent(new Event('privacybee:ready'))
        window.mockChoice('all')
        document.querySelector<HTMLButtonElement>('main button.org-go')!.click()
        if (document.querySelector('[aria-label="Flugangebote erneut laden"]')) throw Error('Wiederholung nach Widerruf angeboten')
      })
      await page.locator('main button.org-go').click()
      await page.waitForLoadState('networkidle')
      const nachher = netz.slice(3)
      console.info('Widerruf im zweiten Tab', { automatischEntfernt, nachher })
      assert.deepEqual({ automatischEntfernt, nachher }, { automatischEntfernt: true, nachher: [] })
      await page.locator(status).waitFor()
      assert.equal(await page.getByText(stopp, { exact: true }).count(), 1)
      const neu = page.getByRole('button', { name: 'Seite neu laden', exact: true })
      const orte = page.locator('main .org-air-input')
      await page.getByRole('button', { name: 'Abflug und Ziel tauschen' }).click()
      const eingabe = await orte.evaluateAll(nodes => nodes.map(el => (el as HTMLInputElement).value))
      await neu.focus()
      await page.keyboard.press('Shift+Tab')
      await page.keyboard.press('Tab')
      await focusProof(neu)
      await shot(page, motor + '-tab-stopp')
      await Promise.all([page.waitForEvent('load'), neu.press('Enter')])
      await page.locator('main button.org-go').waitFor()
      assert.deepEqual(await orte.evaluateAll(nodes => nodes.map(el => (el as HTMLInputElement).value)), eingabe)
      assert.equal(await page.locator('[data-flug-ergebnisse],iframe').count(), 0)
      assert.equal(await page.evaluate(() => sessionStorage.getItem('jetnity:flugformular:1')), null)
      assert.equal(netz.length, 3)
      await page.locator('main button.org-go').click()
      await page.locator(status).waitFor()
      await page.evaluate(() => window.mockChoice('all'))
      assert.equal(await page.locator('iframe').count(), 0)
      assert.equal(netz.length, 3)
      await page.locator('main button.org-go').click()
      await page.frameLocator('iframe.flug-frame').getByText('Testflug').waitFor()
      await page.waitForLoadState('networkidle')
      assert.deepEqual(netz.slice(3).sort(), ['/', '/tickets', '/tracking'])
      checkpoint('Neue Zustimmung und neue Suche', [], { automatischEntfernt, nachher, netz })
      await page.evaluate(() => window.dispatchEvent(new Event('freeze')))
      await page.locator('iframe.flug-frame').waitFor({ state: 'detached' })
      await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))
      await page.locator('main button.org-go').click()
      await page.locator(status).waitFor()
      assert.equal(netz.length, 6)
    }, { shipped: true })
  })

  test('isolated flight grant requires fresh action, withdrawal retires every frame', async () => {
    await scenario('withdrawal', async (page, checkpoint) => {
      await page.locator('#deny').click()
      await page.locator('main button.org-go').click()
      await page.locator(status).waitFor()
      for (const choice of ['missing', 'error', 'partial', 'deny'] as const) {
        await page.evaluate(c => window.mockChoice(c), choice)
        await page.locator('main button.org-go').click()
        await page.locator(status).waitFor()
        assert.equal(await page.locator('iframe').count(), 0)
        checkpoint('isolated positive release, blocked: ' + choice, [])
      }
      await page.locator(surface).click()
      await page.locator('#mock').waitFor()
      await page.locator('#close').click()
      await page.evaluate(() => window.mockChoice('all'))
      await page.locator('iframe[title="Synthetische Aktivität"]').waitFor()
      assert.equal(await page.locator('iframe.flug-frame').count(), 0)
      checkpoint('consent without resubmission', [activities])
      await page.locator('main button.org-go').click()
      await page.evaluate(() => window.cmpProbe.stay())
      await page.locator('#stay[data-phase=rahmen]').waitFor({ state: 'attached' })
      await page.locator('iframe.flug-frame').waitFor()
      // Wait for actual content in each intercepted document. Global network
      // idleness can be reported late or missed when frames are replaced.
      for (const selector of ['iframe.flug-frame', 'iframe.stay22-frame', 'iframe[title="Synthetische Aktivität"]']) {
        await page.frameLocator(selector).getByText('Testinhalt geladen').waitFor()
      }
      const expected = [activities, stay, flights]
      checkpoint('explicit submission', expected)
      await page.evaluate(() => {
        const source = document.querySelector<HTMLIFrameElement>('iframe.flug-frame')!.contentWindow
        window.mockChoice('deny')
        for (const status of ['bereit', 'hoehe', 'fehler']) {
          window.dispatchEvent(new MessageEvent('message', { source, origin: 'https://flight.example',
            data: { type: 'jetnity-flight-widget', status, ...(status === 'hoehe' && { seq: 9, hoehe: 999 }) } }))
        }
      })
      await page.locator(status).waitFor()
      await page.locator('iframe').waitFor({ state: 'detached' })
      await page.locator(footer).click()
      await page.locator('#mock').waitFor()
      checkpoint('withdrawal and late messages', expected)
      await page.evaluate(() => {
        window.mockChoice('all')
        document.dispatchEvent(new Event('privacybee:ready'))
        window.dispatchEvent(new Event('focus'))
        window.dispatchEvent(new Event('pageshow'))
      })
      await page.locator('#close').click()
      assert.equal(await page.locator('iframe').count(), 0)
      checkpoint('regrant and late signals without submission', expected)
      await page.locator('main button.org-go').click()
      await page.frameLocator('iframe.flug-frame').getByText('Testinhalt geladen').waitFor()
      await page.evaluate(() => window.dispatchEvent(new Event('focus')))
      assert.equal(await page.locator('iframe').count(), 1)
      checkpoint('new flight search only', [...expected, flights])
      await page.locator(activitySubmit).click()
      await page.frameLocator('iframe[title="Synthetische Aktivität"]').getByText('Testinhalt geladen').waitFor()
      const restarted = [...expected, flights, activities]
      checkpoint('fresh search after regrant', restarted)
      await page.evaluate(() => window.mockChoice('error'))
      await page.locator('iframe').waitFor({ state: 'detached' })
      assert.equal(await page.locator('[data-cmp-preferences]').count(), 0)
      checkpoint('API failure after new submission', restarted)
    }, { providerRelease: true })
  })
})
