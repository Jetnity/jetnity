import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import test from 'node:test'
import { build } from 'esbuild'
import { productionBootstrapSource } from '@/lib/privacy/privacybee-cmp/bootstrap'
import { CMP_BANNER_SRC, CMP_OPTIONAL_CATEGORIES } from '@/lib/privacy/privacybee-cmp/vertrag'
import { motorStarten } from '@/lib/trips/organisieren/browser-werkbank'
import { tripMapFrameResponse } from './frame'

const origin = 'https://jetnity.com'
const adresse = origin + '/embed/trip-map'
const ausgabe = process.env.MAPS_EVIDENCE_DIR
const config = {
  VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_REF: 'main', JETNITY_MAPS_ENABLED: 'true',
  JETNITY_MAPS_ALLOWED_ORIGIN: origin, GOOGLE_MAPS_MAP_ID: '12345678abcdef00', GOOGLE_MAPS_BROWSER_KEY: 'synthetic-map-test-key',
}

// Modell des Work-Befunds: Domainerkennung am rohen src, ohne Basis-URL.
// Die Kontrollsperre erfasst auch eine korrekt adressierte Karte.
const banner = `
  window.entscheiden = marketing => {
    const values = { SECURITY_STORAGE: true, FUNCTIONALITY_STORAGE: true }
    for (const key of ${JSON.stringify(CMP_OPTIONAL_CATEGORIES)}) values[key] = marketing && key !== 'ANALYTICS_STORAGE'
    window.PrivacyBee = { hasExplicitConsent: () => true, getAllConsents: () => values, getConsent: key => values[key] }
    document.dispatchEvent(new CustomEvent('privacybee:consent-changed', {detail: {explicitConsent: true, consents: values}}))
  }
  new MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) {
      if (!(node instanceof Element)) continue
      for (const frame of node.matches('iframe') ? [node] : node.querySelectorAll('iframe')) {
        const raw = frame.getAttribute('src')
        document.body.dataset.geprueft = raw
        let intern = false
        try { intern = new URL(raw).origin === location.origin } catch {}
        if ((!intern && !window.PrivacyBee.getConsent('AD_STORAGE')) || document.body.dataset.sperre) {
          frame.replaceWith(document.createTextNode('Synthetische Mediensperre'))
        }
      }
    }
  }).observe(document, {childList: true, subtree: true})
  window.entscheiden(false)
  document.dispatchEvent(new Event('privacybee:ready'))
`

// Nur das externe SDK ist simuliert. CSP, Nonce, Sandbox und Kartenprotokoll kommen aus der App.
const sdk = `
  window.google = { maps: {
    Map: class { fitBounds() {} setCenter() {} setZoom() {} getZoom() { return 10 } addListener() {} },
    LatLngBounds: class { extend() {} }, Polyline: class { addListener() {} setMap() {} },
    marker: { AdvancedMarkerElement: class { addListener() {} } },
    event: { clearInstanceListeners() {}, addListenerOnce(_, name, fn) {
      if (name === 'tilesloaded') { document.querySelector('#map').textContent = 'Lokale Kartenkacheln'; fn() }
    } }
  } }
  window.__jetnityTripMapsReady()
`

test('Reisekarte: absolute eigene Adresse, Mediensperre, Widerruf und geschützter Direktaufruf', async () => {
  const buildResult = await build({
    stdin: { contents: `
      import {createRoot} from 'react-dom/client'
      import Rahmen, {Kartenknopf} from './components/trips/reisekarte/Reisekarte'
      import {referenzReise} from './lib/trips/ux-u1c-route-design-alignment-1/fixture'
      const reise = {...referenzReise(), id:'paris-beispiel'}
      createRoot(document.getElementById('root')).render(<Rahmen enabled expiresAt={null}>
        <Kartenknopf reise={reise}>Karte öffnen</Kartenknopf>
      </Rahmen>)`, resolveDir: process.cwd(), loader: 'tsx' },
    bundle: true, write: false, platform: 'browser', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"test"' },
    plugins: [{ name: 'lokale-orte', setup(b) {
      b.onResolve({ filter: /^@\/lib\/places\/aktionen$/ }, () => ({ path: 'orte', namespace: 'fixture' }))
      b.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({ contents: 'export function ortBestaetigen(){throw Error("Unerwartete Ortssuche")}' }))
    } }],
  })
  const css = readFileSync('components/trips/reisekarte/reisekarte.css', 'utf8')
  const html = `<!doctype html><html lang="de"><head><style>${css}</style><script>${productionBootstrapSource('')}</script></head>
    <body><div id="root"></div><script>${buildResult.outputFiles[0]!.text.replaceAll('</script', '<\\/script')}</script></body></html>`
  const browser = await motorStarten('chromium')
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const netz: string[] = [], fehler: string[] = []
  const schritte: { name: string; sdk: number; rahmen: number }[] = []
  if (ausgabe) mkdirSync(ausgabe, { recursive: true })
  let abrufe = 0, rahmen = 0
  let injizierteAdresse: string | null = null
  const abgefangen: string[] = []
  page.on('pageerror', error => fehler.push(error.message))
  await page.route('**/*', async route => {
    const request = route.request()
    const url = new URL(request.url())
    netz.push(url.origin + url.pathname)
    // Eine von der Probe selbst gesetzte Adresse kann schon vor dem Observer
    // eine Navigation starten. Ausschliesslich diesen Versuch lokal abbrechen.
    if (request.isNavigationRequest() && url.href === injizierteAdresse && request.frame() !== page.mainFrame()) {
      abgefangen.push(url.href)
      return route.abort()
    }
    if (url.href === origin + '/') return route.fulfill({ contentType: 'text/html', body: html })
    if (url.href === CMP_BANNER_SRC) return route.fulfill({ contentType: 'text/javascript', body: banner })
    if (url.href === adresse) {
      const direkt = request.frame() === page.mainFrame()
      if (!direkt) rahmen++
      const headers = { 'sec-fetch-dest': direkt ? 'document' : 'iframe', 'sec-fetch-site': direkt ? 'none' : 'same-origin', 'sec-fetch-mode': 'navigate' }
      const response = tripMapFrameResponse(new Request(adresse, { headers }), config)
      return route.fulfill({ headers: Object.fromEntries(response.headers), body: await response.text() })
    }
    if (url.href === origin + '/maps/trip-map.js' || url.href === origin + '/maps/trip-map.css') {
      return route.fulfill({ path: 'public' + url.pathname })
    }
    if (url.origin === 'https://maps.googleapis.com' && url.pathname === '/maps/api/js') {
      abrufe++
      return route.fulfill({ contentType: 'text/javascript', body: sdk })
    }
    fehler.push('Unerwartete Anfrage ' + url.href)
    return route.abort()
  })
  const pruefen = async (name: string, erwartet: number) => {
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
    schritte.push({ name, sdk: abrufe, rahmen })
    assert.deepEqual([abrufe, fehler], [erwartet, []], name)
  }
  const entscheid = (wert: boolean) => page.evaluate(wert => (window as unknown as { entscheiden(wert: boolean): void }).entscheiden(wert), wert)
  const laden = page.getByRole('button', { name: 'Karte laden', exact: true })
  const widerrufen = page.getByRole('button', { name: 'Kartenzustimmung widerrufen' })
  const frame = page.locator('iframe[title="Interaktive Google-Reisekarte"]')
  const gesperrt = page.getByText('Die Karte wurde blockiert. Du kannst ohne Karte weiterplanen.', { exact: true })
  try {
    await page.goto(origin)
    await page.getByRole('button', { name: 'Karte öffnen' }).click()
    await laden.waitFor()
    await pruefen('Ohne Kartenzustimmung', 0)
    assert.equal(rahmen, 0)
    await entscheid(true)
    await pruefen('Marketing allein', 0)
    assert.equal(rahmen, 0)
    await entscheid(false)
    await laden.click()
    await page.locator('body[data-geprueft]').waitFor({ state: 'attached' })
    assert.equal(await page.locator('body').getAttribute('data-geprueft'), adresse)
    assert.equal(await frame.getAttribute('src'), adresse)
    assert.equal(await frame.getAttribute('sandbox'), 'allow-scripts allow-popups allow-popups-to-escape-sandbox')
    await frame.contentFrame().getByText('Lokale Kartenkacheln').waitFor()
    await page.getByText('Die Karte wird geladen …').waitFor({ state: 'detached' })
    assert.equal(rahmen, 1)
    await pruefen('Ablehnung und eigene Kartenzustimmung', 1)
    if (ausgabe) await page.screenshot({ path: ausgabe + '/karte.png' })
    await widerrufen.click()
    await frame.waitFor({ state: 'detached' })
    await pruefen('Kartenzustimmung widerrufen', 1)
    await entscheid(true)
    await pruefen('Widerruf und spätere Marketingwahl', 1)

    await entscheid(false)
    await page.evaluate(() => { document.body.dataset.sperre = 'ja' })
    await laden.click()
    await gesperrt.waitFor()
    const versuche = rahmen
    await entscheid(true)
    await entscheid(false)
    await pruefen('Externe Sperre bleibt wirksam', 1)
    assert.equal(rahmen, versuche)
    assert.equal(await frame.count(), 0)
    assert.equal(await page.getByRole('button', { name: 'Erneut laden' }).count(), 0)
    if (ausgabe) await page.screenshot({ path: ausgabe + '/blockiert.png' })
    await widerrufen.click()
    await page.evaluate(() => { delete document.body.dataset.sperre })

    for (const src of ['/embed/trip-map', adresse + '?extra', adresse + '#fragment', origin + '/embed/anders',
      'https://jetnity.com.example/embed/trip-map', 'https://jetnity.com:444/embed/trip-map', 'srcdoc', 'hidden', 'sandbox', 'zurueckgesetzt']) {
      await laden.click()
      await frame.contentFrame().getByText('Lokale Kartenkacheln').waitFor()
      const vorher = abrufe
      injizierteAdresse = src.startsWith('https://') ? src.split('#')[0]! : null
      await frame.evaluate((el, wert) => {
        if (wert === 'zurueckgesetzt') {
          const alt = el.getAttribute('src')!
          el.setAttribute('src', 'about:blank')
          el.setAttribute('src', alt)
        } else if (wert === 'srcdoc' || wert === 'hidden' || wert === 'sandbox') el.setAttribute(wert, '')
        else el.setAttribute('src', wert)
      }, src)
      await gesperrt.waitFor()
      await frame.waitFor({ state: 'detached' })
      injizierteAdresse = null
      await pruefen('Manipulation ' + src, vorher)
      assert.equal(await page.getByRole('button', { name: 'Erneut laden' }).count(), 0)
      await widerrufen.click()
    }
    await laden.click()
    await frame.contentFrame().getByText('Lokale Kartenkacheln').waitFor()
    const vorher = abrufe
    await frame.contentFrame().locator('#map').evaluate(() => {
      parent.postMessage({ source: 'jetnity-trip-map', type: 'blocked' }, '*')
      parent.postMessage({ source: 'jetnity-trip-map', type: 'error' }, '*')
    })
    await gesperrt.waitFor()
    assert.equal(await page.getByRole('button', { name: 'Erneut laden' }).count(), 0)
    await pruefen('Blockiert bleibt auch bei verspäteter Fehlermeldung gesperrt', vorher)
    await page.goto(adresse)
    assert.equal(await page.locator('#map-config').textContent(), 'null')
    await pruefen('Direktaufruf', vorher)
  } finally {
    if (ausgabe) writeFileSync(ausgabe + '/ablauf.json', JSON.stringify({ netz, abgefangen, schritte, fehler }, null, 2))
    await browser.close()
  }
})
