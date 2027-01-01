import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { Browser, Page } from 'playwright'
import type { Reisezugriff } from '@/lib/trips/rp06-reihenfolge-integration-1/auftrag'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import type { Fall } from './harness'

export async function testseite(konto: boolean) {
  const js = await bundeln(false, 'scripts/workspace-rp06-reihenfolge-integration-1/harness.tsx', [{
    name: 'lokaler-transport',
    setup(build) {
      build.onResolve({ filter: /rp06-reihenfolge-integration-1\/konto$/ }, () => ({ path: 'konto', namespace: 'konto-test' }))
      build.onLoad({ filter: /.*/, namespace: 'konto-test' }, () => ({
        contents: konto ? 'export const kontoFolgeLesen = window.lesen; export const kontoFolgeSpeichern = window.schreiben' :
          'export async function kontoFolgeLesen(){ throw Error("Kontozugriff im Gasttest") } export const kontoFolgeSpeichern = kontoFolgeLesen',
      }))
    },
  }])
  const css = readFileSync('scripts/workspace-rp06-reihenfolge-integration-1/dialog.css', 'utf8') + readFileSync('scripts/workspace-rp06-reihenfolge-prep-1/reihenfolge.css', 'utf8')
  return dokument((await projektCss()) + '\n' + css, js)
}

export async function pruefeTag(browser: Browser, seite: string, fall: Fall | (Reisezugriff & { id: string }), width: number, thema: 'light' | 'dark', ablauf: (page: Page) => Promise<void>) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, locale: 'de-CH',
    colorScheme: thema, reducedMotion: 'reduce', serviceWorkers: 'block', hasTouch: width < 600 })
  const konto = typeof fall !== 'string'
  const attr = konto ? `data-konto="${fall.id}"` : `data-fall="${fall}"`
  const page = await context.newPage()
  if (konto) {
    await page.exposeFunction('lesen', fall.lesen)
    await page.exposeFunction('schreiben', fall.schreiben)
  }
  const fehler: string[] = []
  page.on('pageerror', error => fehler.push(error.message))
  page.setDefaultTimeout(10000)
  const url = 'https://rp06-folge.invalid/'
  await context.route('**/*', route => {
    if (route.request().url() !== url || !route.request().isNavigationRequest()) {
      fehler.push(route.request().url())
      return route.abort()
    }
    return route.fulfill({ contentType: 'text/html', headers: {
      'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'",
    }, body: seite.replace('<html ', `<html data-workspace-theme="${thema}" `)
      .replace('<body>', `<body class="workspace-shell" data-workspace-theme="${thema}">`)
      .replace('id="root"', `id="root" ${attr}`) })
  })
  try {
    await page.goto(url)
    await page.locator('[data-plan-tag-kontext]').waitFor()
    assert.ok(await page.evaluate(() => {
      const cmp = window.PrivacyBee as { hasExplicitConsent(): boolean; getConsent(art: string): boolean }
      return cmp.hasExplicitConsent() && ['ANALYTICS_STORAGE', 'AD_STORAGE', 'AD_USER_DATA', 'AD_PERSONALIZATION', 'PERSONALIZATION_STORAGE']
        .every(art => cmp.getConsent(art) === false)
    }))
    assert.equal(await page.locator('iframe,script[src]').count(), 0)
    await ablauf(page)
    assert.deepEqual(await context.cookies(), [])
    assert.deepEqual(await page.evaluate(() => [Object.keys(localStorage), Object.keys(sessionStorage)]), [konto ? [] : ['jetnity:reise:v3'], []])
    assert.deepEqual(fehler, [])
    console.log(konto ? 'Konto' : fall, width, thema, '· keine Fremdabrufe oder Cookies', konto ? '· kein Speicher' : '· nur bestehende Gastreise')
  } finally {
    if (fehler.length) console.error(fehler)
    await context.close()
  }
}
