import assert from 'node:assert/strict'
import { test } from 'node:test'
import { build } from 'esbuild'
import { chromium, webkit, type Locator } from 'playwright'

import { unsplashFotoAus } from './unsplash'
import { anzeige, bezug, treffer } from './unsplash-testhilfen'

// Echte Komponenten und der reine Fotoparser, ausschliesslich synthetische Daten.
// Keine Bild-, Anbieter-, Datenbank- oder Budgetanfragen; alle Browseranfragen
// werden lokal beantwortet oder gesperrt. WebKit lokal zusätzlich einschaltbar.
const browserNamen = process.env.UNSPLASH_LINKS_WEBKIT === '1' ? ['chromium', 'webkit'] as const : ['chromium'] as const

async function linkPruefen(link: Locator, pfad: string) {
  assert.equal(await link.count(), 1)
  assert.equal(await link.isVisible(), true)
  const adresse = await link.getAttribute('href')
  assert.ok(adresse)
  const url = new URL(adresse)
  assert.equal(url.origin, 'https://unsplash.com')
  assert.equal(url.pathname, pfad)
  assert.deepEqual(url.searchParams.getAll('utm_source'), ['jetnity'])
  assert.deepEqual(url.searchParams.getAll('utm_medium'), ['referral'])
}

for (const browserName of browserNamen) {
  test(`${browserName}: alle fünf sichtbaren Unsplash-Links haben richtige Ziele und eindeutige UTM-Parameter`, { timeout: 30_000 }, async () => {
    const foto = unsplashFotoAus(treffer({ user: { name: 'Erika Testbild', username: 'erikatestbild' } }), bezug, anzeige)
    assert.ok(foto)
    const bundle = await build({
      stdin: {
        contents: `import { createRoot } from 'react-dom/client';
          import { BildnachweisKnopf } from '@/components/ui/bildnachweis';
          import DatenquellenPage from '@/app/(public)/datenquellen/page';
          createRoot(document.getElementById('root')).render(
            location.pathname === '/datenquellen'
              ? <DatenquellenPage />
              : <BildnachweisKnopf foto={${JSON.stringify(foto)}} />
          );`,
        loader: 'tsx',
        resolveDir: process.cwd(),
      },
      bundle: true,
      write: false,
      platform: 'browser',
      format: 'iife',
      jsx: 'automatic',
      alias: { '@': process.cwd() },
    })
    const js = bundle.outputFiles[0]?.text
    assert.ok(js)
    let browser
    if (browserName === 'webkit') browser = await webkit.launch()
    else {
      try { browser = await chromium.launch() }
      catch (fehler) {
        if (!(fehler instanceof Error) || !fehler.message.includes("Executable doesn't exist")) throw fehler
        browser = await chromium.launch({ channel: 'chrome' })
      }
    }
    try {
      const context = await browser.newContext({ serviceWorkers: 'block' })
      const fremdanfragen: string[] = []
      const seitenfehler: string[] = []
      await context.route('**/*', async route => {
        const url = new URL(route.request().url())
        if (url.origin !== 'http://127.0.0.1:3479' || !['/bildnachweis', '/datenquellen'].includes(url.pathname)) {
          fremdanfragen.push(url.origin + url.pathname)
          await route.abort()
          return
        }
        await route.fulfill({ contentType: 'text/html', body: `<!doctype html><html lang="de"><body>
          <div id="root"></div><script>${js.replaceAll('</script', '<\\/script')}</script></body></html>` })
      })
      const page = await context.newPage()
      page.on('pageerror', error => seitenfehler.push(error.message))
      await page.goto('http://127.0.0.1:3479/bildnachweis')
      const knopf = page.getByRole('button', { name: 'Bildnachweis zum Foto' })
      await knopf.click()
      const nachweis = page.getByRole('group', { name: 'Bildnachweis' })
      await linkPruefen(nachweis.getByRole('link', { name: `${foto.fotograf} (öffnet in neuem Tab)`, exact: true }), new URL(foto.fotografUrl).pathname)
      await linkPruefen(nachweis.getByRole('link', { name: 'Unsplash (öffnet in neuem Tab)', exact: true }), '/')
      await linkPruefen(nachweis.getByRole('link', { name: 'Unsplash-Lizenz (öffnet in neuem Tab)', exact: true }), '/license')
      assert.equal(await nachweis.getByRole('link').count(), 3)
      await knopf.click()
      await page.locator('button[aria-label="Bildnachweis zum Foto"][aria-expanded="false"]').waitFor()
      assert.equal(await knopf.getAttribute('aria-expanded'), 'false')

      await page.goto('http://127.0.0.1:3479/datenquellen')
      const quellen = page.getByRole('region', { name: 'Fotos von Unsplash' })
      await quellen.waitFor()
      await linkPruefen(quellen.getByRole('link', { name: 'Unsplash', exact: true }), '/')
      await linkPruefen(quellen.getByRole('link', { name: 'Unsplash-Lizenz', exact: true }), '/license')
      assert.equal(await quellen.getByRole('link').count(), 2)
      assert.deepEqual(fremdanfragen, [])
      assert.deepEqual(seitenfehler, [])
    } finally {
      await browser.close()
    }
  })
}
