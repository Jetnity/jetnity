import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { chromium, webkit, type Browser } from 'playwright'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import { kontrast } from '@/lib/ui/white-mint-home-workspace-1/kontrast-audit'
import { aufenthaltFixture } from '@/lib/trips/aufenthalt-fixture'

const origin = 'http://127.0.0.1:3486'
const key = 'jetnity:reise:v3'
const ziel = '/reisen/trip-white-mint?ansicht=uebersicht'
const reise = JSON.parse(JSON.stringify(aufenthaltFixture()).replaceAll('2026-12-', '2027-12-')) as ReturnType<typeof aufenthaltFixture>
reise.days[1]!.items[0]!.stageId = reise.stages[2]!.id
const belege = process.env.TRIP_AUDIT_EVIDENCE_DIR
const browser = new Map<string, Browser>()
let html: string
before(async () => {
  const [css, js] = await Promise.all([projektCss(), bundeln(false)])
  html = dokument(css, 'var __name=(fn)=>fn;' + js)
  try {
    browser.set('chromium', await chromium.launch())
  } catch (error) {
    if (!(error instanceof Error) || !error.message.includes("Executable doesn't exist")) throw error
    browser.set('chromium', await chromium.launch({ channel: 'chrome' }))
  }
  if (process.env.TRIP_AUDIT_WEBKIT === '1') browser.set('webkit', await webkit.launch())
}, { timeout: 90_000 })
after(async () => { for (const b of browser.values()) await b.close() })

test('A19/A20: echter Gast-Workspace, beide Themes, Textgrösse, Fokus, Kontrast und unveränderter Speicher', { timeout: 240_000 }, async () => {
  for (const [engine, b] of browser) for (const width of [320,390,430,1280]) for (const theme of ['light','dark']) {
    const context = await b.newContext({ viewport:{ width, height:900 }, locale:'de-CH', colorScheme: theme === 'dark' ? 'dark' : 'light' })
    try {
      const extern: string[] = [], writes: string[] = [], errors: string[] = [], api: string[] = []
      await context.route('**/*', async route => {
        const req = route.request(), url = new URL(req.url())
        if (url.origin !== origin) { extern.push(url.origin); return route.abort() }
        if (req.method() !== 'GET') writes.push(req.method())
        if (url.pathname.startsWith('/api/')) {
          api.push(url.pathname)
          return route.fulfill({ json:{ photo:null, grund:'kein-foto' } })
        }
        if (req.resourceType() === 'image') {
          if (!/^\/(images|brand)\/[\w/.%-]+$/.test(url.pathname)) return route.abort()
          return route.fulfill({ path:join(process.cwd(), 'public', decodeURIComponent(url.pathname)) })
        }
        return route.fulfill({ contentType:'text/html', body:html })
      })
      await context.addInitScript(({ reise, key, theme }) => {
        localStorage.setItem(key, JSON.stringify(reise))
        localStorage.setItem('jetnity:workspace-theme:v1', theme)
      }, { reise, key, theme })
      const page = await context.newPage()
      page.on('pageerror', e => errors.push(e.message))
      await page.goto(origin + ziel)
      const karte = page.getByRole('region', { name:'Noch zu erledigen', exact:true })
      const panel = page.getByRole('region', { name:'Reise prüfen', exact:true })
      const trigger = panel.getByRole('button', { name:'Reise prüfen', exact:true })
      await trigger.waitFor()
      const bestand = await page.evaluate(k => localStorage.getItem(k),key)
      assert.match(await karte.locator('[data-reiseschritt]').first().innerText(),/Ort und Reisetag/)
      const vor = api.length
      for (const font of [100,200]) {
        await page.evaluate(n => document.documentElement.style.setProperty('font-size', n+'%', 'important'),font)
        await trigger.focus(); await page.keyboard.press('Enter')
        const close = panel.getByRole('button', { name:'Prüfung schliessen' })
        assert.equal(await close.getAttribute('aria-expanded'),'true')
        assert.equal(await close.evaluate(e => e === document.activeElement),true)
        assert.ok(await close.evaluate(e => parseFloat(getComputedStyle(e).outlineWidth) >= 2))
        await panel.getByText('Ort und Reisetag passen nicht zusammen', { exact:true }).waitFor()
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),0,`${engine} ${width} ${theme} ${font}%`)
        for (const el of await panel.getByRole('button').all()) {
          const box = await el.boundingBox()
          assert.ok(box && box.width >= 44 && box.height >= 44, 'Tippfläche ' + await el.innerText())
        }
        const paare = await page.evaluate(() => window.__whiteMintPaareSammeln!('[data-workspace-audit], [data-workspace-attention]'))
        const werte = paare.filter(p => p.kind === 'text' && p.background).map(p => kontrast(p.color,p.background!))
        assert.ok(werte.length > 0 && Math.min(...werte) >= 4.5,`Textkontrast ${Math.min(...werte)} · ${engine}/${theme}`)
        console.log(JSON.stringify({ engine,width,theme,font,kontrast:Math.min(...werte),ueberlauf:0 }))
        if (belege && width === 390 && engine === 'chromium' && font === 100) {
          await karte.screenshot({ path:join(belege,`nachher-empfehlungen-${theme}.png`) })
          await panel.screenshot({ path:join(belege,`nachher-reisepruefung-${theme}.png`) })
        }
        await close.focus(); await page.keyboard.press('Space')
        assert.equal(await trigger.evaluate(e => document.activeElement === e),true)
        assert.equal(await trigger.getAttribute('aria-expanded'),'false')
      }
      assert.deepEqual(api.slice(vor), [], 'Prüfung ohne Datenabfragen')
      await karte.locator('[data-reiseschritt]').first().getByRole('button', { name:'Eintrag ansehen' }).click()
      await page.waitForURL(url => url.searchParams.get('punkt') === 'stay' || url.searchParams.get('item') === 'stay')
      await page.goBack()
      const erster = karte.locator('[data-reiseschritt]').first().getByRole('button', { name:'Eintrag ansehen' })
      await erster.waitFor()
      await page.waitForFunction(() => document.activeElement?.getAttribute('data-attention-punkt') != null)
      // Return to the specific finding, including the disclosure that contained it.
      await trigger.click()
      const konflikt = panel.locator('[data-audit-fund]').filter({ hasText:'Ort und Reisetag passen nicht zusammen' }).getByRole('button', { name:'Eintrag ansehen' })
      await konflikt.click()
      await page.waitForURL(url => url.searchParams.get('punkt') === 'stay' || url.searchParams.get('item') === 'stay')
      await page.goBack()
      await konflikt.waitFor()
      assert.equal(await konflikt.evaluate(e => e === document.activeElement),true)
      assert.equal(await page.evaluate(k => localStorage.getItem(k),key),bestand)
      assert.deepEqual(writes,[]); assert.deepEqual(extern,[]); assert.deepEqual(errors,[])
    } finally { await context.close() }
  }
})
