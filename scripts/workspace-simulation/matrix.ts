import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium, webkit, type Browser, type Locator } from 'playwright'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import { kontrast } from '@/lib/ui/white-mint-home-workspace-1/kontrast-audit'
import { aufenthaltFixture } from '@/lib/trips/aufenthalt-fixture'

const origin = 'http://127.0.0.1:3486'
const key = 'jetnity:reise:v3'
const trip = aufenthaltFixture()
const out = process.argv[2]
if (!out) throw new Error('Zielordner für die Bildbelege angeben.')

async function matrix(browser: Browser, engine: string, html: string) {
  for (const width of [320,390,430,1280]) for (const theme of ['light','dark'] as const) for (const font of [100,200]) {
    const ctx = await browser.newContext({ viewport: { width, height:900 }, locale:'de-CH', colorScheme:theme })
    try {
      const requests: string[] = []
      await ctx.route('**/*', async route => {
        const req = route.request(), url = new URL(req.url())
        if (url.origin !== origin || req.method() !== 'GET') { requests.push('unerwartete Anfrage'); return route.abort() }
        if (url.pathname.startsWith('/api/')) { requests.push(url.pathname); return route.fulfill({json:{photo:null,grund:'kein-foto'}}) }
        if (url.pathname === '/white-mint-provider-frame.html') return route.fulfill({body:'<!doctype html><title>Test</title>',contentType:'text/html'})
        if (req.resourceType() === 'image') {
          if (!/^\/(images|brand)\/[\w/.%-]+$/.test(url.pathname)) return route.abort()
          return route.fulfill({path:join(process.cwd(),'public',decodeURIComponent(url.pathname))})
        }
        return route.fulfill({body:html,contentType:'text/html'})
      })
      await ctx.addInitScript(({trip,key,theme}) => {
        if (top !== window) return
        localStorage.setItem(key,JSON.stringify(trip))
        localStorage.setItem('jetnity:workspace-theme:v1',theme)
      }, {trip,key,theme})
      const page = await ctx.newPage()
      const errors: string[] = []
      page.on('pageerror', e => errors.push(e.message))
      await page.goto(origin+'/reisen/'+trip.id+'?ansicht=uebersicht')
      const original = await page.evaluate(k => localStorage.getItem(k),key)
      await page.evaluate(n => document.documentElement.style.setProperty('font-size',n+'%','important'),font)
      const trigger = page.getByRole('button',{name:'Reise ändern',exact:true})
      await trigger.focus()
      await page.keyboard.press('Enter')
      const dialog = page.getByRole('dialog')
      await dialog.getByRole('button',{name:'Änderung ausprobieren',exact:true}).click()
      await dialog.getByRole('heading',{name:'Änderung ausprobieren'}).waitFor()
      const api = requests.length
      await page.evaluate(() => {
        for (const m of ['setItem','removeItem','clear'] as const) Storage.prototype[m] = () => { throw new Error('Speicherung während Simulation') }
      })
      const bild = async (name:string, el:Locator) => {
        if (engine === 'chromium' && [390,1280].includes(width) && font === 100) {
          await el.scrollIntoViewIfNeeded()
          await page.screenshot({path:join(out,`${width}-${theme}-${name}.png`)})
        }
      }
      await dialog.getByRole('button',{name:'2. Zeitraum'}).click()
      const dauer = dialog.getByLabel(/^Gesamtdauer in Tagen/)
      await dauer.fill('3')
      await bild('eingabe',dauer)
      await dialog.getByRole('button',{name:'Auswirkungen ansehen'}).click()
      const vergleich = dialog.getByRole('region',{name:'Vergleich der Reisevarianten'})
      await vergleich.waitFor()
      await bild('vergleich',vergleich.getByRole('heading',{name:'Dein aktueller Reiseplan'}))
      const neu = vergleich.locator('details').filter({has:page.locator('summary').filter({hasText:'Neu entstanden'})})
      await neu.first().waitFor()
      await bild('konflikt',neu.first().locator('li').first())
      const offen = vergleich.locator('summary').filter({hasText:'Nicht zuverlässig vergleichbar'})
      await offen.click()
      await bild('offen',offen)
      assert.equal(await dialog.evaluate(el => el.scrollWidth-el.clientWidth),0)
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth-innerWidth),0)
      const controls = dialog.locator('button:visible, summary:visible')
      for (const el of await controls.all()) {
        const box = await el.boundingBox()
        assert(box && box.width >= 44 && box.height >= 44, 'Tippfläche '+await el.textContent())
      }
      const farben = await page.evaluate(() => window.__whiteMintPaareSammeln!('[data-variantenvergleich]'))
      const werte = farben.filter(p => p.kind === 'text' && p.background).map(p => kontrast(p.color,p.background!))
      assert(werte.length && Math.min(...werte) >= 4.5)
      const weiter = dialog.getByRole('button',{name:'Weiter ausprobieren'})
      await weiter.focus()
      await page.keyboard.press('Shift+Tab')
      await page.keyboard.press('Tab')
      const zurueck = await weiter.evaluate(el => el === document.activeElement)
      if (!zurueck) {
        // A fresh document with native controls isolates the browser preference.
        const kontrolle = await ctx.newPage()
        await kontrolle.setContent('<input autofocus><button>Kontrolle</button><input>')
        await kontrolle.locator('input').first().focus()
        await kontrolle.keyboard.press('Tab')
        const buttonErreichbar = await kontrolle.getByRole('button').evaluate(el => el === document.activeElement)
        await kontrolle.close()
        assert(!buttonErreichbar, 'Fokusreihenfolge im Simulator')
        console.log(JSON.stringify({engine,width,theme,font,tastatur:'Native Schaltflächen werden übersprungen'}))
        await weiter.click()
      } else {
        const fokus = await weiter.evaluate(el => {
          const stil = getComputedStyle(el)
          return parseFloat(stil.outlineWidth) >= 2 || stil.boxShadow !== 'none'
        })
        assert(fokus,'Sichtbarer Tastaturfokus')
        await page.keyboard.press('Enter')
      }
      assert.equal(await dauer.inputValue(),'3')
      await dialog.getByRole('button',{name:'Variante zurücksetzen'}).click()
      await dialog.getByRole('button',{name:'2. Zeitraum'}).click()
      assert.equal(await dauer.inputValue(),'6')
      await dialog.getByRole('button',{name:'Verwerfen',exact:true}).click()
      await dialog.waitFor({state:'hidden'})
      assert.equal(await trigger.evaluate(el => el === document.activeElement),true)
      assert.equal(await page.evaluate(k => localStorage.getItem(k),key),original)
      assert.deepEqual(requests.slice(api),[])
      assert.deepEqual(errors,[])
      console.log(JSON.stringify({engine,width,theme,font,kontrast:Math.min(...werte),ueberlauf:0}))
    } finally { await ctx.close() }
  }
}
async function main() {
  await mkdir(out,{recursive:true})
  const html = dokument(await projektCss(),'var __name=(fn)=>fn;'+await bundeln(false))
  const failures: string[] = []
  for (const [engine, type] of Object.entries({chromium,webkit})) {
    try {
      const browser = await type.launch()
      try { await matrix(browser,engine,html) } finally { await browser.close() }
    } catch (e) { failures.push(engine); console.error(engine, e instanceof Error ? e.message : 'Fehler') }
  }
  if (failures.length) throw new Error('Matrix unvollständig · '+failures.join(', '))
}
void main()
