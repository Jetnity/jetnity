/**
 * TW9-FLAKE-D0: unabhängige Messsonde für die Rückkehrkorrektur bei zu kleinem Sichtband.
 * Liest denselben Harness wie der Originaltest, ändert weder Test- noch Produktcode.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, type Browser, type Page } from 'playwright'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'

const origin = 'http://127.0.0.1:3487'
const key = 'jetnity:reise:v3'
const ziel = '/reisen/trip-white-mint?ansicht=uebersicht'
const outDir = process.env.TW9_FLAKE_OUT || join(process.cwd(), 'scripts/tw9-route-hinweise-flake-d0/evidence')
const laeufe = Number(process.env.TW9_FLAKE_PROBE_LAEUFE || '12')
const hoehen = (process.env.TW9_FLAKE_HOEHEN || '112,120').split(',').map((n) => Number(n.trim()))

type RafEintrag = {
  t: number
  art: 'request' | 'fire' | 'cancel'
  id: number
  halten: boolean
  y: number
  stack: string
}

type ProbeStand = {
  holdRaf: number[]
  rafLog: RafEintrag[]
  scrollLog: Array<{ t: number; y: number; halten: boolean }>
  scrollendLog: Array<{ t: number; y: number; halten: boolean }>
}

function aprilHarnessReise() {
  const roh = readFileSync(join(process.cwd(), 'lib/trips/trip-audit-v1/april-gastreise.fixture.json'), 'utf8')
  const reise = JSON.parse(roh) as { id: string; clientRef: string }
  return { ...reise, id: 'trip-white-mint', clientRef: 'trip-white-mint' }
}

async function starten(): Promise<{ browser: Browser; html: string; kanal: string; version: string }> {
  const [css, js] = await Promise.all([projektCss(), bundeln(false)])
  const html = dokument(css, 'var __name=(fn)=>fn;' + js)
  let browser: Browser
  let kanal = 'chromium'
  try {
    browser = await chromium.launch()
  } catch (error) {
    if (!(error instanceof Error) || !error.message.includes("Executable doesn't exist")) throw error
    kanal = 'chrome'
    browser = await chromium.launch({ channel: 'chrome' })
  }
  return { browser, html, kanal, version: browser.version() }
}

async function oeffnen(browser: Browser, html: string, height: number, zurueckhalten: boolean) {
  const reise = aprilHarnessReise()
  const context = await browser.newContext({
    viewport: { width: 1280, height },
    locale: 'de-CH',
    colorScheme: 'dark',
    reducedMotion: 'no-preference',
  })
  await context.route('**/*', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.origin !== origin) return route.abort()
    if (url.pathname.startsWith('/api/')) return route.fulfill({ json: { photo: null, grund: 'kein-foto' } })
    if (req.resourceType() === 'image') {
      if (!/^\/(images|brand)\/[\w/.%-]+$/.test(url.pathname)) return route.abort()
      return route.fulfill({ path: join(process.cwd(), 'public', decodeURIComponent(url.pathname)) })
    }
    return route.fulfill({ contentType: 'text/html', body: html })
  })
  await context.addInitScript({
    content: `(() => {
      const reise = ${JSON.stringify(reise)};
      const key = ${JSON.stringify(key)};
      const zurueckhalten = ${zurueckhalten ? 'true' : 'false'};
      localStorage.setItem(key, JSON.stringify(reise));
      localStorage.setItem('jetnity:workspace-theme:v1', 'dark');
      const stand = { holdRaf: [], rafLog: [], scrollLog: [], scrollendLog: [] };
      window.__tw9Stand = stand;
      const origRaf = window.requestAnimationFrame.bind(window);
      const origCancel = window.cancelAnimationFrame.bind(window);
      const haltenJetzt = () => Boolean(document.querySelector('[data-rueckkehr-sicht-halten]'));
      window.requestAnimationFrame = (cb) => {
        const halten = haltenJetzt();
        const stack = (new Error()).stack || '';
        const id = origRaf((t) => {
          stand.holdRaf = stand.holdRaf.filter((wert) => wert !== id);
          stand.rafLog.push({ t: performance.now(), art: 'fire', id, halten: haltenJetzt(), y: window.scrollY, stack: '' });
          cb(t);
        });
        if (halten) stand.holdRaf.push(id);
        stand.rafLog.push({ t: performance.now(), art: 'request', id, halten, y: window.scrollY, stack });
        return id;
      };
      window.cancelAnimationFrame = (id) => {
        stand.holdRaf = stand.holdRaf.filter((wert) => wert !== id);
        stand.rafLog.push({ t: performance.now(), art: 'cancel', id, halten: haltenJetzt(), y: window.scrollY, stack: '' });
        return origCancel(id);
      };
      window.addEventListener('scroll', () => {
        stand.scrollLog.push({ t: performance.now(), y: window.scrollY, halten: haltenJetzt() });
      }, { passive: true });
      window.addEventListener('scrollend', () => {
        stand.scrollendLog.push({ t: performance.now(), y: window.scrollY, halten: haltenJetzt() });
      });
      const origAdd = window.addEventListener.bind(window);
      window.addEventListener = (type, listener, options) => {
        if (zurueckhalten && type === 'scrollend') return;
        return origAdd(type, listener, options);
      };
    })();`,
  })
  const page = await context.newPage()
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(origin + ziel)
  await page.getByRole('region', { name: 'Als Nächstes', exact: true }).waitFor()
  return { context, page, errors }
}

async function auditTagOeffnen(page: Page) {
  const panel = page.getByRole('region', { name: 'Reise prüfen', exact: true })
  const start = panel.getByRole('button', { name: 'Reise prüfen', exact: true })
  if (await start.count()) await start.click()
  for (const bereich of await panel.locator('[data-audit-bereich]').all()) {
    if (!(await bereich.evaluate((el) => (el as HTMLDetailsElement).open))) await bereich.locator('summary').click()
  }
  const knopf = panel.locator('[data-audit-fund]').filter({ hasText: 'Verbindung offen: Split → Zagreb' }).getByRole('button', { name: 'Reisetag öffnen' })
  await knopf.scrollIntoViewIfNeeded()
  await knopf.click()
}

async function lageLesen(page: Page) {
  return page.evaluate(() => {
    const knopf = document.querySelector('[data-audit-rueckkehr] [data-schritt-rueckkehr]')
    const rect = knopf ? knopf.getBoundingClientRect() : null
    const sichtbar = rect ? Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0)) : 0
    const kandidaten = [
      document.querySelector('header'),
      ...document.querySelectorAll('[data-workspace-mode-nav]'),
      document.querySelector('nav[aria-label="Reise"]'),
    ]
    let oben = 0
    let unten = innerHeight
    const baender: Array<{ tag: string; position: string; top: number; bottom: number; height: number }> = []
    for (const el of kandidaten) {
      if (!(el instanceof HTMLElement)) continue
      const stil = getComputedStyle(el)
      if (stil.position !== 'sticky' && stil.position !== 'fixed') continue
      if (stil.display === 'none' || stil.visibility === 'hidden') continue
      const band = el.getBoundingClientRect()
      if (band.height <= 0 || band.width <= 0) continue
      baender.push({
        tag: el.tagName.toLowerCase() + (el.getAttribute('aria-label') ? `[${el.getAttribute('aria-label')}]` : '') + (el.hasAttribute('data-workspace-mode-nav') ? '[mode-nav]' : ''),
        position: stil.position,
        top: band.top,
        bottom: band.bottom,
        height: band.height,
      })
      if (band.bottom > 0 && band.top < innerHeight * 0.5) oben = Math.max(oben, band.bottom)
      if (band.top >= innerHeight * 0.5) unten = Math.min(unten, band.top)
    }
    const stand = (window as Window & { __tw9Stand?: ProbeStand }).__tw9Stand
    return {
      halten: Boolean(document.querySelector('[data-rueckkehr-sicht-halten]')),
      aktiv: Boolean(knopf && document.activeElement === knopf),
      top: rect?.top ?? null,
      bottom: rect?.bottom ?? null,
      hoehe: rect?.height ?? null,
      sichtbar,
      voll: Boolean(rect && sichtbar === rect.height && rect.top >= 0 && rect.bottom <= innerHeight),
      oben,
      unten,
      band: unten - oben,
      y: window.scrollY,
      innerHeight,
      holdRaf: stand?.holdRaf.length ?? -1,
      holdRafIds: stand?.holdRaf ?? [],
      baender,
    }
  })
}

async function einFall(browser: Browser, html: string, height: number, zurueckhalten: boolean, nr: number) {
  const { context, page, errors } = await oeffnen(browser, html, height, zurueckhalten)
  const begonnen = Date.now()
  try {
    await auditTagOeffnen(page)
    await page.waitForURL((url) => url.searchParams.get('tag') === 'day-5')
    const vorherY = await page.evaluate(() => window.scrollY)
    await page.goBack()
    const knopf = page.locator('[data-audit-rueckkehr] [data-schritt-rueckkehr]')
    await knopf.waitFor()
    const nachRueckkehr = await lageLesen(page)
    let haltEndeMs: number | null = null
    let timeout = false
    const haltStart = Date.now()
    try {
      await page.waitForFunction(() => !document.querySelector('[data-rueckkehr-sicht-halten]'), undefined, { timeout: 3000 })
      haltEndeMs = Date.now() - haltStart
    } catch {
      timeout = true
      haltEndeMs = Date.now() - haltStart
    }
    const nachHalt = await lageLesen(page)
    const spaeter = await page.evaluate(async () => {
      const start = performance.now()
      const ys: number[] = [window.scrollY]
      let wechsel = 0
      let letzte = window.scrollY
      let maxDelta = 0
      await new Promise<void>((resolve) => {
        const tick = () => {
          if (window.scrollY !== letzte) {
            wechsel += 1
            maxDelta = Math.max(maxDelta, Math.abs(window.scrollY - letzte))
            letzte = window.scrollY
            ys.push(letzte)
          }
          if (performance.now() - start >= 1600) resolve()
          else requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      })
      const stand = (window as Window & { __tw9Stand?: ProbeStand }).__tw9Stand
      const rafLog = stand?.rafLog ?? []
      const leftover = (stand?.holdRaf ?? []).map((id) => {
        const req = [...rafLog].reverse().find((e) => e.art === 'request' && e.id === id)
        return { id, request: req ?? null }
      })
      return {
        y: window.scrollY,
        wechsel,
        maxDelta,
        ys: ys.slice(0, 40),
        halten: Boolean(document.querySelector('[data-rueckkehr-sicht-halten]')),
        holdRaf: stand?.holdRaf.length ?? -1,
        leftover,
        rafRequestsWhileHold: rafLog.filter((e) => e.art === 'request' && e.halten).length,
        rafCancels: rafLog.filter((e) => e.art === 'cancel').length,
        rafFires: rafLog.filter((e) => e.art === 'fire').length,
        scrollEvents: stand?.scrollLog.length ?? -1,
        scrollendEvents: stand?.scrollendLog.length ?? -1,
        scrollYs: (stand?.scrollLog ?? []).map((e) => e.y),
        uniqueScrollY: [...new Set((stand?.scrollLog ?? []).map((e) => e.y))],
        letzteRaf: rafLog.slice(-12),
      }
    })
    const oszillation1px = spaeter.wechsel > 0 && spaeter.maxDelta <= 1
    const holdRafSofort = nachHalt.holdRaf
    const originalFail = !timeout && holdRafSofort !== 0
    return {
      nr,
      height,
      zurueckhalten,
      dauerMs: Date.now() - begonnen,
      timeout,
      haltEndeMs,
      vorherY,
      nachRueckkehr,
      nachHalt,
      spaeter,
      originalFail,
      oszillation1px,
      errors,
    }
  } finally {
    await context.close()
  }
}

async function main() {
mkdirSync(outDir, { recursive: true })
const { browser, html, kanal, version } = await starten()
const faelle: unknown[] = []
try {
  for (const height of hoehen) {
    for (const zurueckhalten of [false, true]) {
      for (let nr = 1; nr <= laeufe; nr += 1) {
        const fall = await einFall(browser, html, height, zurueckhalten, nr)
        faelle.push(fall)
        const mark = fall.originalFail || fall.timeout || fall.oszillation1px ? 'FAILSIG' : 'ok'
        console.log(
          `${mark} h=${height} holdScrollend=${zurueckhalten} #${nr} halt=${fall.haltEndeMs}ms holdRaf=${fall.nachHalt.holdRaf}`
          + ` band=${fall.nachHalt.band} hoehe=${fall.nachHalt.hoehe} y=${fall.nachHalt.y} wechsel=${fall.spaeter.wechsel} maxDelta=${fall.spaeter.maxDelta}`,
        )
      }
    }
  }
} finally {
  await browser.close()
}

const liste = faelle as Array<{
  originalFail: boolean
  timeout: boolean
  oszillation1px: boolean
  height: number
  zurueckhalten: boolean
  nachHalt: { holdRaf: number; band: number; hoehe: number | null; y: number }
  spaeter: { wechsel: number; maxDelta: number }
  haltEndeMs: number | null
}>
const zusammenfassung = {
  kanal,
  version,
  laeufeJeKombi: laeufe,
  hoehen,
  gesamt: liste.length,
  originalHoldRafFail: liste.filter((f) => f.originalFail).length,
  timeout: liste.filter((f) => f.timeout).length,
  oszillation1px: liste.filter((f) => f.oszillation1px).length,
  holdRafWerte: liste.map((f) => f.nachHalt.holdRaf),
  haltEndeMs: liste.map((f) => f.haltEndeMs),
  band: [...new Set(liste.map((f) => f.nachHalt.band))],
  knopfHoehe: [...new Set(liste.map((f) => f.nachHalt.hoehe))],
  wechsel: liste.map((f) => f.spaeter.wechsel),
  maxDelta: liste.map((f) => f.spaeter.maxDelta),
}
writeFileSync(join(outDir, 'probe-rohdaten.json'), JSON.stringify({ zusammenfassung, faelle }, null, 2) + '\n')
writeFileSync(join(outDir, 'probe-zusammenfassung.json'), JSON.stringify(zusammenfassung, null, 2) + '\n')
console.log(JSON.stringify(zusammenfassung, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
