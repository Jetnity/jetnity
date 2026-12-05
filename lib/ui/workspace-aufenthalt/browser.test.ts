import assert from 'node:assert/strict'
import { readFileSync, mkdirSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { before, after, test } from 'node:test'
import { chromium, webkit, type Browser, type Page } from 'playwright'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import { paarePruefen, kontrast } from '@/lib/ui/white-mint-home-workspace-1/kontrast-audit'
import { aufenthaltFixture } from '@/lib/trips/aufenthalt-fixture'

// Real guest UI and persisted synthetic graph; no hosted session or provider requests.
const browserNamen = process.env.AUFENTHALT_WEBKIT === '1' ? ['chromium', 'webkit'] as const : ['chromium'] as const
const browsers: Partial<Record<typeof browserNamen[number], Browser>> = {}
const speicher = 'jetnity:reise:v3'; const reisePfad = '/reisen/trip-white-mint?ansicht=plan'
let server: Server; let origin: string
before(async () => {
  const [css, js] = await Promise.all([projektCss(), bundeln(false)])
  const font = [...readFileSync('node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf')]
  const html = dokument(css, `var __name=(target)=>target;void(async()=>{
    const font=new FontFace('LocalTest',new Uint8Array(${JSON.stringify(font)}));await font.load();document.fonts.add(font);
    const style=document.createElement('style');style.textContent='*{font-family:LocalTest,sans-serif !important}html{font-size:'+localStorage.getItem('test:font')+'% !important}';document.head.appendChild(style);${js}})();`)
  server = createServer((req, res) => {
    const path = new URL(req.url ?? '/', 'http://127.0.0.1').pathname
    if (path.startsWith('/api/')) { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ photo: null, grund: 'kein-foto' })) }
    else if (/^\/(images|brand)\//.test(path)) { try { res.end(readFileSync(join(process.cwd(), 'public', path))) } catch { res.writeHead(404); res.end() } }
    else { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(html) }
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve)); origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  for (const name of browserNamen) {
    if (name === 'webkit') browsers[name] = await webkit.launch()
    else { try { browsers[name] = await chromium.launch() } catch (e) { if (!(e instanceof Error) || !e.message.includes("Executable doesn't exist")) throw e; browsers[name] = await chromium.launch({ channel: 'chrome' }) } }
  }
}, { timeout: 60_000 })
after(async () => { for (const browser of Object.values(browsers)) await browser?.close(); if (server) await new Promise<void>(resolve => server.close(() => resolve())) })
async function oeffnen(name: typeof browserNamen[number], width: number, theme: string, font: number) {
  const context = await browsers[name]!.newContext({ viewport: { width, height: 900 }, locale: 'de-CH' })
  const fremd: string[] = []; const errors: string[] = []
  await context.route('**/*', route => { if (new URL(route.request().url()).origin === origin) return route.continue(); fremd.push(new URL(route.request().url()).hostname); return route.abort() })
  await context.addInitScript(({ trip, theme, font, speicher }) => {
    localStorage.setItem('jetnity:workspace-theme:v1', theme); localStorage.setItem('test:font', String(font))
    if (!localStorage.getItem(speicher)) localStorage.setItem(speicher, JSON.stringify(trip))
  }, { trip: aufenthaltFixture(), theme, font, speicher })
  const page = await context.newPage(); page.on('pageerror', e => errors.push(e.message)); page.setDefaultTimeout(10_000)
  await page.goto(origin + reisePfad); await page.locator('[data-u1c-lauf="stage-b"]').click()
  await page.locator('[data-aufenthalt-teile]').waitFor()
  return { context, page, fremd, errors }
}
async function lesbar(page: Page, selector: string) {
  const result = await page.locator(selector).evaluate(root => {
    const errors: string[] = []
    for (const el of root.querySelectorAll<HTMLElement>('button,input,select,textarea,p,h3,legend,label')) {
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue
      if (r.left < -1 || r.right > innerWidth + 1) errors.push(`Overflow ${el.tagName}`)
      if (el.matches('button,input,select,textarea') && (r.width < 43.5 || r.height < 43.5)) errors.push(`Target ${el.tagName}: ${r.width}x${r.height}`)
      for (const text of el.childNodes) {
        if (text.nodeType !== Node.TEXT_NODE || !text.textContent?.trim()) continue
        const range = document.createRange(); range.selectNodeContents(text)
        for (const rect of range.getClientRects()) if (rect.left < -1 || rect.right > innerWidth + 1) errors.push('Text overflow')
      }
    }
    return { errors, overflow: document.documentElement.scrollWidth - innerWidth }
  })
  assert.deepEqual(result.errors, []); assert.ok(result.overflow <= 1, `Overflow ${result.overflow}`)
}
for (const name of browserNamen) {
  test(`${name}: vier Teile, Mobil/Desktop, Hell/Dunkel und 200 %; gleicher Eintrag nach manueller Bearbeitung`, { timeout: 180_000 }, async () => {
    for (const theme of ['light', 'dark']) for (const width of [320, 390, 1280]) for (const font of [100, 200]) {
      const { context, page, fremd, errors } = await oeffnen(name, width, theme, font)
      try {
        assert.equal(await page.locator('[data-aufenthalt-teil]').count(), 4)
        assert.match(await page.locator('[data-aufenthalt-teil="ankommen"]').innerText(), /10\. Dez\. 2026/)
        assert.match(await page.locator('[data-aufenthalt-teil="bleiben"]').innerText(), /3 Nächte/)
        assert.equal(await page.locator('[data-aufenthalt-item="ferry"]').count(), 1)
        await lesbar(page, '[data-aufenthalt-teile]')
        if (process.env.AUFENTHALT_EVIDENCE_DIR && font === 100) {
          mkdirSync(process.env.AUFENTHALT_EVIDENCE_DIR, { recursive: true })
          await page.locator('[data-aufenthalt-teile]').screenshot({ path: join(process.env.AUFENTHALT_EVIDENCE_DIR, `${name}-${width}-${theme}.png`) })
        }
        await page.locator('[data-aufenthalt-item="ferry"]').getByRole('button', { name: /bearbeiten$/ }).click()
        const form = page.locator('[data-planpunkt-editor]'); await form.waitFor()
        assert.equal(await form.getByLabel('Bezeichnung', { exact: true }).inputValue(), 'Nachtfähre Ancona–Split')
        await lesbar(page, '[data-planpunkt-editor]')
        await form.getByLabel('Betrag, optional', { exact: true }).fill('80')
        await form.getByLabel('Abfahrt: Uhrzeit, optional', { exact: true }).fill('21:00')
        await form.getByRole('button', { name: 'Speichern', exact: true }).click(); await form.waitFor({ state: 'detached' })
        await page.goto(origin + reisePfad); await page.locator('[data-u1c-lauf="stage-a"]').click()
        assert.match(await page.locator('[data-aufenthalt-item="ferry"]').innerText(), /21:00/)
        const stored = await page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '{}'), speicher)
        const ferries = stored.days.flatMap((d: { items: { id: string; priceAmount: number }[] }) => d.items).filter((i: { id: string }) => i.id === 'ferry')
        assert.equal(ferries.length, 1); assert.equal(ferries[0].priceAmount, 80)
        assert.deepEqual(fremd, []); assert.deepEqual(errors, [])
      } finally { await context.close() }
    }
  })
}

for (const name of browserNamen) for (const theme of ['light', 'dark']) test(`${name} ${theme}: Kontrast, Tastatur und Rückkehrfokus am selben Eintrag`, { timeout: 60_000 }, async () => {
    const { context, page } = await oeffnen(name, 320, theme, 200)
    try {
      const paare = await page.evaluate(() => window.__whiteMintPaareSammeln?.('[data-aufenthalt-teile]') ?? [])
      const audit = paarePruefen(paare, ['Ankommen', 'Hier bleiben', 'Hier unternehmen', 'Weiterreisen', 'Preisstand unbekannt'])
      assert.equal(audit.ok, true, audit.fehler.join('\n')); assert.deepEqual(audit.unsupported, [])
      const text = paare.filter(p => p.kind === 'text' && p.background)
      assert.ok(text.length > 0)
      console.log(`${name} ${theme}: Textkontrast min ${Math.min(...text.map(p => kontrast(p.color, p.background!))).toFixed(2)}:1`)
      const edit = page.locator('[data-aufenthalt-bearbeiten="ferry"]')
      // Initial entry into this isolated component; subsequent moves are real keys.
      await edit.focus(); await page.keyboard.press('Enter')
      await page.locator('[data-planpunkt-editor]').waitFor()
      assert.equal(await page.getByLabel('Bezeichnung', { exact: true }).evaluate(el => el === document.activeElement), true)
      await page.keyboard.press('Escape'); await page.locator('[data-planpunkt-editor]').waitFor({ state: 'detached' })
      await page.waitForFunction(() => document.activeElement?.getAttribute('data-aufenthalt-bearbeiten') === 'ferry')
      const box = await edit.boundingBox(); assert.ok(box && box.y > 70 && box.y + box.height < 800)
      const focus = await edit.evaluate(el => ({ visible: el.matches(':focus-visible'), outline: getComputedStyle(el).outlineWidth }))
      assert.ok(parseFloat(focus.outline) >= 2, 'Visible focus ring after Escape, including WebKit programmatic-focus heuristics')
      await page.keyboard.press('Tab')
      const ziel = await page.getByRole('region', { name: 'Ankommen', exact: true }).getByRole('button', { name: 'Reiseabschnitt ergänzen', exact: true }).evaluate(el => el === document.activeElement)
      if (!ziel) {
        const erreicht = await page.evaluate(() => ({ tag: document.activeElement?.tagName, role: document.activeElement?.getAttribute('role') }))
        await page.evaluate(() => {
          const probe = document.createElement('div'); probe.id = 'native-tab-probe'
          probe.innerHTML = '<input aria-label="Kontrolle Anfang"><button type="button" id="kontrolle-knopf">Kontrolle</button><input aria-label="Kontrolle Ende">'
          document.body.appendChild(probe)
        })
        await page.getByLabel('Kontrolle Anfang', { exact: true }).focus(); await page.keyboard.press('Tab')
        const kontrolle = await page.evaluate(() => ({ tag: document.activeElement?.tagName, name: document.activeElement?.getAttribute('aria-label'), button: document.activeElement?.id === 'kontrolle-knopf' }))
        console.log(JSON.stringify({ browser: name, theme, einfacherTab: erreicht, nativeKontrolle: kontrolle }))
      }
      assert.equal(ziel, true, 'Einfacher Tab muss den nächsten Knopf erreichen; native Gegenprobe bei Umgebungsblockade siehe Diagnose')
      await page.keyboard.press('Enter'); await page.locator('[data-planpunkt-editor]').waitFor()
      await page.keyboard.press('Escape'); await page.locator('[data-planpunkt-editor]').waitFor({ state: 'detached' })
      await page.waitForFunction(() => document.activeElement?.getAttribute('data-aufenthalt-ergaenzen') === 'ankommen')
    } finally { await context.close() }
})
