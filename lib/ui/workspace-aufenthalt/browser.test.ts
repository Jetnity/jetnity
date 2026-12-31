import assert from 'node:assert/strict'
import { readFileSync, mkdirSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { before, after, test } from 'node:test'
import { chromium, webkit, type Browser, type Page } from 'playwright'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import { paarePruefen, kontrast } from '@/lib/ui/white-mint-home-workspace-1/kontrast-audit'
import { aufenthaltFixture, aufenthaltFlugFixture } from '@/lib/trips/aufenthalt-fixture'
import { n12Punkt } from '@/lib/trips/n12-chronology-1/fixture'
import { punktAendern } from '@/lib/trips/trip-plan-integrated/manual'
import { reiseLesen } from '@/lib/trips/schema'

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
async function oeffnen(name: typeof browserNamen[number], width: number, theme: string, font: number, trip = aufenthaltFixture()) {
  assert.ok(reiseLesen(trip), 'Die synthetische Reise muss den unveränderten Lesevertrag erfüllen')
  const context = await browsers[name]!.newContext({ viewport: { width, height: 900 }, locale: 'de-CH' })
  const fremd: string[] = []; const errors: string[] = []
  await context.route('**/*', route => { if (new URL(route.request().url()).origin === origin) return route.continue(); fremd.push(new URL(route.request().url()).hostname); return route.abort() })
  await context.addInitScript(({ trip, theme, font, speicher }) => {
    localStorage.setItem('jetnity:workspace-theme:v1', theme); localStorage.setItem('test:font', String(font))
    if (!localStorage.getItem(speicher)) localStorage.setItem(speicher, JSON.stringify(trip))
  }, { trip, theme, font, speicher })
  const page = await context.newPage(); page.on('pageerror', e => errors.push(e.message)); page.setDefaultTimeout(10_000)
  await page.goto(origin + reisePfad); await page.locator('[data-u1c-lauf="stage-b"]').click()
  await page.locator('[data-aufenthalt-teile]').waitFor()
  return { context, page, fremd, errors }
}
async function weitereAngabenOeffnen(form: ReturnType<Page['locator']>) {
  const weitere = form.locator('details').filter({ hasText: 'Weitere Angaben' })
  if (await weitere.count() && !(await weitere.evaluate((el) => (el as HTMLDetailsElement).open))) {
    await weitere.locator('summary').click()
  }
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

for (const name of browserNamen) for (const theme of ['light', 'dark']) for (const width of [390, 1280]) {
  test(`${name} ${theme} ${width}: geöffneter Planpunkteditor – beide Datumswerte mit 4.5:1 Kontrast`, { timeout: 60_000 }, async () => {
    const { context, page, fremd, errors } = await oeffnen(name, width, theme, 100)
    try {
      const gespeichert = await page.evaluate(key => localStorage.getItem(key), speicher)
      await page.locator('[data-aufenthalt-bearbeiten="ferry"]').click()
      const form = page.locator('[data-planpunkt-editor]')
      const knoepfe = form.locator('.reise-datum-trigger')
      assert.equal(await knoepfe.count(), 2, 'Anfangs- und Enddatum müssen im geöffneten Editor vorhanden sein')
      const messungen = []
      for (const [index, datum] of ['09.12.2026', '10.12.2026'].entries()) {
        const strong = knoepfe.nth(index).locator('strong')
        assert.equal(await strong.isVisible(), true)
        assert.equal((await strong.innerText()).trim(), datum)
        const sichtbar = await strong.evaluate(el => ({ tag: el.tagName, color: getComputedStyle(el).color }))
        // Measure the value itself, not the label or the button's inherited colour.
        // The shared collector composites transparent ancestor backgrounds and rejects images/unknown backgrounds.
        const paare = await page.evaluate(() => window.__whiteMintPaareSammeln?.('[data-planpunkt-editor]') ?? [])
        const wert = paare.find(p => p.kind === 'text' && p.name === datum)
        assert.ok(wert, `Sichtbarer strong-Datumswert fehlt: ${datum}`)
        assert.equal(wert.unsupported, null); assert.ok(wert.background)
        assert.equal(sichtbar.tag, 'STRONG')
        assert.equal(sichtbar.color, `rgb(${wert.color.join(', ')})`)
        messungen.push({ datum, color: wert.color, background: wert.background, contrast: kontrast(wert.color, wert.background) })
      }
      console.log(JSON.stringify({ test: 'planpunkt-datumswerte', browser: name, theme, width, messungen }))
      if (process.env.AUFENTHALT_EVIDENCE_DIR) {
        mkdirSync(process.env.AUFENTHALT_EVIDENCE_DIR, { recursive: true })
        await form.screenshot({ path: join(process.env.AUFENTHALT_EVIDENCE_DIR, `editor-datum-${name}-${theme}-${width}.png`) })
      }
      assert.ok(messungen.every(m => m.contrast >= 4.5), JSON.stringify(messungen))
      for (const [index, schliessen] of ['Escape', 'Knopf'].entries()) {
        const knopf = knoepfe.nth(index)
        await knopf.click(); await page.locator('dialog.reise-kalender[open]').waitFor()
        if (schliessen === 'Escape') await page.keyboard.press('Escape')
        else await page.getByRole('button', { name: 'Kalender schliessen', exact: true }).click()
        await page.locator('dialog.reise-kalender').waitFor({ state: 'detached' })
        assert.equal(await form.isVisible(), true)
        assert.equal(await knopf.evaluate(el => el === document.activeElement), true)
        // Pointer opening does not imply :focus-visible in Chromium. Keyboard focus visibility
        // is checked separately with the same real keys as the native profile control.
      }
      assert.equal(await page.evaluate(key => localStorage.getItem(key), speicher), gespeichert)
      assert.deepEqual(fremd, []); assert.deepEqual(errors, [])
    } finally {
      await page.evaluate(key => { localStorage.removeItem(key); localStorage.removeItem('test:font'); localStorage.removeItem('jetnity:workspace-theme:v1') }, speicher)
      assert.equal(await page.evaluate(key => localStorage.getItem(key), speicher), null)
      await context.close()
    }
  })
}

for (const name of browserNamen) {
  test(`${name}: vier Teile, Mobil/Desktop, Hell/Dunkel und 200 %; gleicher Eintrag nach manueller Bearbeitung`, { timeout: 180_000 }, async () => {
    for (const theme of ['light', 'dark']) for (const width of [320, 390, 1280]) for (const font of [100, 200]) {
      const { context, page, fremd, errors } = await oeffnen(name, width, theme, font)
      try {
        assert.equal(await page.locator('[data-aufenthalt-teil]').count(), 4)
        assert.match(await page.locator('[data-aufenthalt-teil="ankommen"]').innerText(), /10\. Dez\./)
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
        await form.getByLabel('Abfahrtszeit', { exact: true }).fill('21:00')
        await weitereAngabenOeffnen(form)
        await form.getByLabel('Preis', { exact: true }).fill('80')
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

for (const name of browserNamen) test(`${name}: TL-Nachtest – Einzeichentitel hat eine echte 44-px-Trefferfläche; lange Titel umbrechen`, { timeout: 120_000 }, async () => {
  for (const theme of ['light', 'dark']) for (const [width, font] of [[320, 200], [1280, 100]]) {
    const r = aufenthaltFixture()
    r.days[1]!.items[0]!.title = 'A'
    r.days[0]!.items[0]!.title = 'Nachtfähre mit ausführlicher Beschreibung des Reiseabschnitts und einer langen Verbindung ohne abgeschnittene Wörter'
    const { context, page, errors, fremd } = await oeffnen(name, width!, theme, font!, r)
    try {
      await lesbar(page, '[data-aufenthalt-teile]')
      const button = page.locator('[data-aufenthalt-item="stay"] .aufenthalt-titel')
      await button.scrollIntoViewIfNeeded()
      const box = await button.boundingBox(); assert.ok(box)
      assert.ok(box.width >= 44 && box.height >= 44, `Titel A: ${box.width} × ${box.height}`)
      const kanten = await button.evaluate(el => {
        const b = el.getBoundingClientRect()
        return [[b.left + 2, b.top + 2], [b.right - 2, b.top + 2], [b.left + 2, b.bottom - 2], [b.right - 2, b.bottom - 2]]
          .map(([x, y]) => { const hit = document.elementFromPoint(x!, y!); return hit === el || !!hit && el.contains(hit) })
      })
      assert.deepEqual(kanten, [true, true, true, true])
      console.log(JSON.stringify({ browser: name, theme, width, font, title: 'A', target: { width: box.width, height: box.height }, cornerHits: kanten }))
      if (process.env.AUFENTHALT_EVIDENCE_DIR) {
        mkdirSync(process.env.AUFENTHALT_EVIDENCE_DIR, { recursive: true })
        await page.locator('[data-aufenthalt-teil="bleiben"]').screenshot({ path: join(process.env.AUFENTHALT_EVIDENCE_DIR, `tl-title-${name}-${width}-${theme}.png`) })
      }
      // A real pointer click near the blank corner must open the same canonical entry.
      await button.click({ position: { x: box.width - 2, y: box.height - 2 } })
      const editor = page.locator('[data-planpunkt-editor]')
      await editor.waitFor()
      assert.equal(await editor.getByLabel('Name der Unterkunft', { exact: true }).inputValue(), 'A')
      assert.deepEqual(errors, []); assert.deepEqual(fremd, [])
    } finally { await context.close() }
  }
})

for (const name of browserNamen) test(`${name}: TL-Nachtest – offene Ortszuordnung, Ortszeitreihenfolge und umgekehrt gespeicherte Bangkok-Flugteile`, { timeout: 90_000 }, async () => {
  for (const theme of ['light', 'dark']) {
    let r = aufenthaltFlugFixture()
    for (const leg of r.days[0]!.items[0]!.routeItinerary!.legs) leg.segments.reverse()
    const original = n12Punkt({ id: 'moved-stay', kind: 'stay', title: 'TEST verschobene Unterkunft', stageId: 'stage-a', dayId: 'day-1', startsOn: '2026-12-09', endsOn: '2026-12-10' })
    r.days[0]!.items.push(original)
    r = punktAendern(r, original, { art: 'platzierung', dayId: 'day-2' })
    r.days[1]!.items.push(...['18:00', '09:00'].map((time, position) => n12Punkt({ id: `activity-${position}`, kind: 'activity', title: `TEST Aktivität ${time}`, position: position + 1,
      stageId: 'stage-b', dayId: 'day-2', startsOn: '2026-12-10', startsAt: time })))
    const { context, page, errors, fremd } = await oeffnen(name, 390, theme, 100, r)
    try {
      const offen = page.getByRole('region', { name: 'Bitte prüfen', exact: true })
      assert.match(await offen.innerText(), /Zürich/)
      assert.match(await offen.innerText(), /Bangkok/)
      assert.equal(await offen.locator('[data-aufenthalt-item="moved-stay"]').count(), 1)
      assert.match(await page.locator('[data-aufenthalt-teil="unternehmen"]').innerText(), /TEST Aktivität 09:00[\s\S]*TEST Aktivität 18:00/)
      const an = page.locator('[data-aufenthalt-teil="ankommen"] [data-aufenthalt-item="roundtrip"]')
      const ab = page.locator('[data-aufenthalt-teil="weiterreisen"] [data-aufenthalt-item="roundtrip"]')
      assert.match(await an.innerText(), /Zürich → Bangkok|Bangkok/)
      assert.match(await an.innerText(), /10\. Dez\./)
      assert.match(await ab.innerText(), /Bangkok → Zürich|Zürich/)
      assert.match(await ab.innerText(), /13\. Dez\./)
      await lesbar(page, '[data-aufenthalt-teile]')
      if (process.env.AUFENTHALT_EVIDENCE_DIR) {
        mkdirSync(process.env.AUFENTHALT_EVIDENCE_DIR, { recursive: true })
        await page.locator('[data-aufenthalt-teile]').screenshot({ path: join(process.env.AUFENTHALT_EVIDENCE_DIR, `tl-flight-${name}-${theme}.png`) })
      }
      for (const teil of ['ankommen', 'weiterreisen']) {
        await page.locator(`[data-aufenthalt-teil="${teil}"] [data-aufenthalt-item="roundtrip"] .aufenthalt-titel`).click()
        await page.waitForFunction(() => new URL(location.href).searchParams.get('punkt') === 'roundtrip')
        await page.goto(origin + reisePfad); await page.locator('[data-u1c-lauf="stage-b"]').click()
      }
      const stored = await page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '{}'), speicher)
      const items = stored.days.flatMap((d: { items: { id: string; stageId: string }[] }) => d.items)
      assert.equal(items.filter((i: { id: string }) => i.id === 'roundtrip').length, 1)
      assert.equal(items.find((i: { id: string }) => i.id === 'moved-stay').stageId, 'stage-a')
      assert.deepEqual(errors, []); assert.deepEqual(fremd, [])
    } finally { await context.close() }
  }
})

for (const name of browserNamen) for (const theme of ['light', 'dark']) test(`${name} ${theme}: TL A/B – Rückflug-Auslöser nach Escape und Abbrechen bleibt sichtbar und fokussiert`, { timeout: 60_000 }, async () => {
  const { context, page, errors, fremd } = await oeffnen(name, 390, theme, 100, aufenthaltFlugFixture())
  try {
    const gespeichert = await page.evaluate(key => localStorage.getItem(key), speicher)
    const edit = page.locator('[data-aufenthalt-teil="weiterreisen"] [data-aufenthalt-flugteil="1"] [data-aufenthalt-bearbeiten="roundtrip"]')
    for (const schliessen of ['Escape', 'Abbrechen']) {
      await edit.click()
      await page.waitForFunction(() => new URL(location.href).searchParams.get('punkt') === 'roundtrip')
      if (schliessen === 'Escape') await page.keyboard.press('Escape')
      else await page.locator('[data-detail-rueckkehr]').click()
      await page.waitForFunction(() => new URL(location.href).searchParams.get('punkt') !== 'roundtrip')
      await page.waitForFunction(() => document.activeElement?.hasAttribute('data-aufenthalt-bearbeiten'))
      await page.waitForTimeout(1000)
      // No focus() or test scroll after closing: measure the UI's actual return target.
      const fokus = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement; const b = el.getBoundingClientRect()
        return { item: el.dataset.aufenthaltBearbeiten, teil: el.closest('[data-aufenthalt-teil]')?.getAttribute('data-aufenthalt-teil'),
          flugteil: el.closest('[data-aufenthalt-flugteil]')?.getAttribute('data-aufenthalt-flugteil'),
          box: { x: b.x, y: b.y, width: b.width, height: b.height }, scrollY, viewport: innerHeight,
          kanten: [b.top + 2, b.bottom - 2].map(y => { const hit = document.elementFromPoint(b.x + b.width / 2, y); return hit === el || !!hit && el.contains(hit) }),
          outline: getComputedStyle(el).outlineWidth }
      })
      console.log(JSON.stringify({ browser: name, width: 390, theme, schliessen, fokus }))
      assert.equal(fokus.item, 'roundtrip'); assert.equal(fokus.teil, 'weiterreisen'); assert.equal(fokus.flugteil, '1')
      assert.ok(fokus.box.y > 70 && fokus.box.y + fokus.box.height < fokus.viewport - 70)
      assert.deepEqual(fokus.kanten, [true, true]); assert.ok(parseFloat(fokus.outline) >= 2)
      if (process.env.AUFENTHALT_EVIDENCE_DIR) {
        mkdirSync(process.env.AUFENTHALT_EVIDENCE_DIR, { recursive: true })
        await page.screenshot({ path: join(process.env.AUFENTHALT_EVIDENCE_DIR, `tl-return-${name}-${theme}-${schliessen}.png`) })
      }
    }
    assert.equal(await page.evaluate(key => localStorage.getItem(key), speicher), gespeichert)
    assert.deepEqual(errors, []); assert.deepEqual(fremd, [])
  } finally { await context.close() }
})

for (const name of browserNamen) for (const theme of ['light', 'dark']) test(`${name} ${theme}: Kontrast, Tastatur und Rückkehrfokus am selben Eintrag`, { timeout: 60_000 }, async () => {
    const { context, page } = await oeffnen(name, 320, theme, 200)
    try {
      const paare = await page.evaluate(() => window.__whiteMintPaareSammeln?.('[data-aufenthalt-teile]') ?? [])
      const audit = paarePruefen(paare, ['Anreise', 'Unterkunft', 'Tag für Tag', 'Weiterreise'])
      assert.equal(audit.ok, true, audit.fehler.join('\n')); assert.deepEqual(audit.unsupported, [])
      const text = paare.filter(p => p.kind === 'text' && p.background)
      assert.ok(text.length > 0)
      console.log(`${name} ${theme}: Textkontrast min ${Math.min(...text.map(p => kontrast(p.color, p.background!))).toFixed(2)}:1`)
      const edit = page.locator('[data-aufenthalt-bearbeiten="ferry"]')
      // Initial entry into this isolated component; subsequent moves are real keys.
      await edit.focus(); await page.keyboard.press('Enter')
      await page.locator('[data-planpunkt-editor]').waitFor()
      assert.equal(await page.locator('[data-planpunkt-editor] [data-erstes-feld]').evaluate(el => el === document.activeElement), true)
      await page.keyboard.press('Escape'); await page.locator('[data-planpunkt-editor]').waitFor({ state: 'detached' })
      await page.waitForFunction(() => document.activeElement?.getAttribute('data-aufenthalt-bearbeiten') === 'ferry')
      const box = await edit.boundingBox(); assert.ok(box && box.y > 70 && box.y + box.height < 800)
      const focus = await edit.evaluate(el => ({ visible: el.matches(':focus-visible'), outline: getComputedStyle(el).outlineWidth }))
      assert.ok(parseFloat(focus.outline) >= 2, 'Visible focus ring after Escape, including WebKit programmatic-focus heuristics')
      await page.keyboard.press('Tab')
      const ziel = await page.locator('[data-aufenthalt-bearbeiten="stay"]').evaluate(el => el === document.activeElement)
      if (!ziel) {
        const erreicht = await page.evaluate(() => ({ tag: document.activeElement?.tagName, role: document.activeElement?.getAttribute('role'), item: (document.activeElement as HTMLElement | null)?.dataset.aufenthaltBearbeiten }))
        await page.evaluate(() => {
          const probe = document.createElement('div'); probe.id = 'native-tab-probe'
          probe.innerHTML = '<input aria-label="Kontrolle Anfang"><button type="button" id="kontrolle-knopf">Kontrolle</button><input aria-label="Kontrolle Ende">'
          document.body.appendChild(probe)
        })
        await page.getByLabel('Kontrolle Anfang', { exact: true }).focus(); await page.keyboard.press('Tab')
        const kontrolle = await page.evaluate(() => ({ tag: document.activeElement?.tagName, name: document.activeElement?.getAttribute('aria-label'), button: document.activeElement?.id === 'kontrolle-knopf' }))
        console.log(JSON.stringify({ browser: name, theme, einfacherTab: erreicht, nativeKontrolle: kontrolle }))
      }
      assert.equal(ziel, true, 'Einfacher Tab muss den nächsten Eintrag erreichen; native Gegenprobe bei Umgebungsblockade siehe Diagnose')
      await page.keyboard.press('Enter'); await page.locator('[data-planpunkt-editor]').waitFor()
      await page.keyboard.press('Escape'); await page.locator('[data-planpunkt-editor]').waitFor({ state: 'detached' })
      await page.waitForFunction(() => document.activeElement?.getAttribute('data-aufenthalt-bearbeiten') === 'stay')
    } finally { await context.close() }
})

for (const name of browserNamen) test(`${name}: Original bearbeiten, Audit-Ziel wiederfinden und zwei Varianten nach Neuladen übernehmen`, { timeout: 120_000 }, async () => {
  const reise = JSON.parse(JSON.stringify(aufenthaltFixture()).replaceAll('2026-12-', '2027-12-')) as ReturnType<typeof aufenthaltFixture>
  const unterkunft = reise.days[1]!.items[0]!
  unterkunft.stageId = 'stage-c'
  unterkunft.bookingStatus = 'booked'
  unterkunft.bookingSource = 'user'
  const { context, page, fremd, errors } = await oeffnen(name, 1280, 'light', 100, reise)
  const bytes = () => page.evaluate(key => localStorage.getItem(key), speicher)
  const graph = async () => {
    const gespeichert = reiseLesen(JSON.parse((await bytes())!))
    assert.ok(gespeichert)
    return gespeichert
  }
  const varianteOeffnen = async (seite: Page) => {
    await seite.getByRole('button', { name: 'Reise ändern', exact: true }).click()
    const dialog = seite.getByRole('dialog')
    await dialog.getByRole('button', { name: 'Änderung ausprobieren', exact: true }).click()
    return dialog
  }
  try {
    const editor = page.locator('[data-planpunkt-editor]')
    await page.locator('[data-aufenthalt-bearbeiten="ferry"]').click()
    await editor.waitFor()
    await weitereAngabenOeffnen(editor)
    await editor.getByLabel('Preis', { exact: true }).fill('')
    await editor.getByRole('button', { name: 'Speichern', exact: true }).click()
    await editor.waitFor({ state: 'detached' })
    const bearbeitet = await graph()
    const stand = await bytes()
    const eintraege = bearbeitet.days.flatMap(tag => tag.items)
    assert.deepEqual(eintraege.map(p => [p.id, p.dayId, p.stageId]), [
      ['ferry', 'day-1', 'stage-a'], ['stay', 'day-2', 'stage-c'], ['train', 'day-5', 'stage-b'],
    ])
    assert.deepEqual(eintraege.map(p => p.priceAmount), [null, 300, 0])

    // Count calls to the real active-key writer across document reloads, separately in each tab.
    // The observation starts after fixture setup and the intentional edit of the original entry.
    await context.addInitScript(key => {
      const setItem = Storage.prototype.setItem
      Storage.prototype.setItem = function (name, value) {
        if (this === localStorage && name === key) {
          const count = Number(sessionStorage.getItem('test:aktive-schreibversuche'))
          setItem.call(sessionStorage, 'test:aktive-schreibversuche', String(count + 1))
        }
        return setItem.call(this, name, value)
      }
    }, speicher)
    const schreibversuche = (seite: Page) => seite.evaluate(() => Number(sessionStorage.getItem('test:aktive-schreibversuche')))
    const uebersicht = origin + '/reisen/' + reise.id + '?ansicht=uebersicht'
    await page.goto(uebersicht)
    const weiter = page.getByRole('region', { name: 'Noch zu erledigen', exact: true })
    assert.match(await weiter.locator('[data-reiseschritt]').first().innerText(), /Ort und Reisetag/)
    const audit = page.getByRole('region', { name: 'Reise prüfen', exact: true })
    await audit.getByRole('button', { name: 'Reise prüfen', exact: true }).click()
    for (const bereich of await audit.locator('[data-audit-bereich]').all()) {
      if (!(await bereich.evaluate((el) => (el as HTMLDetailsElement).open))) await bereich.locator('summary').click()
    }
    const preis = audit.locator('[data-audit-fund]').filter({ hasText: /fehlt der Preis/ })
    const ziel = preis.getByRole('button', { name: 'Eintrag ansehen' })
    await ziel.click()
    await page.waitForURL(url => [url.searchParams.get('punkt'), url.searchParams.get('item')].includes('ferry'))
    await page.goBack()
    await ziel.waitFor()
    await page.reload()
    await weiter.waitFor()
    assert.equal(await bytes(), stand)

    const verworfen = await varianteOeffnen(page)
    await verworfen.getByLabel(/^Budgetziel/).fill('950')
    await verworfen.getByRole('button', { name: 'Auswirkungen ansehen' }).click()
    await verworfen.getByRole('button', { name: 'Weiter ausprobieren' }).click()
    await verworfen.getByLabel(/^Budgetziel/).fill('900')
    await verworfen.getByRole('button', { name: 'Variante zurücksetzen' }).click()
    assert.equal(await verworfen.getByLabel(/^Budgetziel/).inputValue(), '')
    await verworfen.getByRole('button', { name: 'Verwerfen', exact: true }).click()
    await verworfen.waitFor({ state: 'hidden' })
    assert.equal(await bytes(), stand)

    assert.equal(await schreibversuche(page), 0)
    const parallel = await context.newPage()
    await parallel.goto(uebersicht)
    const alteVariante = await varianteOeffnen(parallel)
    await alteVariante.getByLabel(/^Budgetziel/).fill('850')
    await alteVariante.getByRole('button', { name: 'Auswirkungen ansehen' }).click()
    const veralteteUebernahme = alteVariante.getByRole('button', { name: 'Änderungen übernehmen' })
    await veralteteUebernahme.waitFor()

    const erste = await varianteOeffnen(page)
    await erste.getByLabel(/^Budgetziel/).fill('800')
    await erste.getByRole('button', { name: 'Auswirkungen ansehen' }).click()
    await erste.getByRole('button', { name: 'Änderungen übernehmen' }).dblclick()
    await erste.getByRole('heading', { name: 'Änderung gespeichert und bestätigt' }).waitFor()
    const ersteBytes = await bytes()
    if (await veralteteUebernahme.isEnabled()) await veralteteUebernahme.click()
    await alteVariante.getByRole('alert').filter({ hasText: /geändert|veraltet|neu laden/i }).waitFor()
    assert.equal(await bytes(), ersteBytes)
    assert.equal(await schreibversuche(parallel), 0)
    await parallel.close()
    await page.reload()
    assert.equal(await schreibversuche(page), 1)
    const ersteBasis = await graph()
    assert.equal(ersteBasis.revision, bearbeitet.revision + 1)
    assert.equal(ersteBasis.budgetAmount, 800)
    assert.ok(ersteBasis.lastMutationId)

    const zweite = await varianteOeffnen(page)
    assert.equal(await zweite.getByLabel(/^Budgetziel/).inputValue(), '800')
    await zweite.getByLabel('Reisetitel').fill('TEST Manuelle Kernreise')
    await zweite.getByRole('button', { name: 'Auswirkungen ansehen' }).click()
    assert.equal(await bytes(), ersteBytes)
    await zweite.getByRole('button', { name: 'Änderungen übernehmen' }).click()
    await zweite.getByRole('heading', { name: 'Änderung gespeichert und bestätigt' }).waitFor()
    await page.reload()
    const ergebnis = await graph()
    assert.equal(await schreibversuche(page), 2)
    assert.equal(ergebnis.revision, ersteBasis.revision + 1)
    assert.ok(ergebnis.lastMutationId && ergebnis.lastMutationId !== ersteBasis.lastMutationId)
    assert.equal(ergebnis.title, 'TEST Manuelle Kernreise')
    assert.equal(ergebnis.budgetAmount, 800)
    assert.deepEqual(ergebnis.days, bearbeitet.days)
    assert.deepEqual(ergebnis.ohneTag, bearbeitet.ohneTag)
    assert.deepEqual(ergebnis.stages, bearbeitet.stages)
    assert.deepEqual(errors, [])
    assert.deepEqual(fremd, [])
  } finally {
    await context.close()
  }
})
