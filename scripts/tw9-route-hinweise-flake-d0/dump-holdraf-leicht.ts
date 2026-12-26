/**
 * TW9-FLAKE-D0: dieselbe RAF-Zählung wie der Originaltest, ohne Stack-Mitschnitt.
 * Liest holdRaf sofort nach Ende des Haltemarkers und erneut nach einem Frame.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, type Browser, type Page } from 'playwright'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'

const origin = 'http://127.0.0.1:3487'
const key = 'jetnity:reise:v3'
const ziel = '/reisen/trip-white-mint?ansicht=uebersicht'
const outDir = process.env.TW9_FLAKE_OUT || join(process.cwd(), 'scripts/tw9-route-hinweise-flake-d0/evidence')
const laeufe = Number(process.env.TW9_FLAKE_DUMP_LAEUFE || '20')

function aprilHarnessReise() {
  const roh = readFileSync(join(process.cwd(), 'lib/trips/trip-audit-v1/april-gastreise.fixture.json'), 'utf8')
  const reise = JSON.parse(roh) as { id: string; clientRef: string }
  return { ...reise, id: 'trip-white-mint', clientRef: 'trip-white-mint' }
}

async function starten() {
  const [css, js] = await Promise.all([projektCss(), bundeln(false)])
  const html = dokument(css, 'var __name=(fn)=>fn;' + js)
  const browser = await chromium.launch()
  return { browser, html, version: browser.version() }
}

async function oeffnen(browser: Browser, html: string, zurueckhalten: boolean) {
  const reise = aprilHarnessReise()
  const context = await browser.newContext({
    viewport: { width: 1280, height: 112 },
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
      const stand = {
        scrollAdd: 0, scrollRemove: 0, scrollendAdd: 0, scrollendRemove: 0,
        wheelAdd: 0, wheelRemove: 0, touchAdd: 0, touchRemove: 0,
        pointerAdd: 0, pointerRemove: 0, keyAdd: 0, keyRemove: 0,
        holdRaf: [],
        pending: {}
      };
      window.__rueckkehrStand = stand;
      const origRaf = window.requestAnimationFrame.bind(window);
      const origCancel = window.cancelAnimationFrame.bind(window);
      window.requestAnimationFrame = (cb) => {
        const halten = Boolean(document.querySelector('[data-rueckkehr-sicht-halten]'));
        const quelle = halten ? String(cb).slice(0, 180) : '';
        const id = origRaf((t) => {
          stand.holdRaf = stand.holdRaf.filter((wert) => wert !== id);
          delete stand.pending[id];
          cb(t);
        });
        if (halten) {
          stand.holdRaf.push(id);
          stand.pending[id] = { t: performance.now(), y: window.scrollY, quelle };
        }
        return id;
      };
      window.cancelAnimationFrame = (id) => {
        stand.holdRaf = stand.holdRaf.filter((wert) => wert !== id);
        delete stand.pending[id];
        return origCancel(id);
      };
      const origAdd = window.addEventListener.bind(window);
      const origRemove = window.removeEventListener.bind(window);
      const zaehlen = (type, delta) => {
        const plus = delta > 0;
        if (type === 'scroll') stand[plus ? 'scrollAdd' : 'scrollRemove'] += 1;
        if (type === 'scrollend') stand[plus ? 'scrollendAdd' : 'scrollendRemove'] += 1;
        if (type === 'wheel') stand[plus ? 'wheelAdd' : 'wheelRemove'] += 1;
        if (type === 'touchstart') stand[plus ? 'touchAdd' : 'touchRemove'] += 1;
        if (type === 'pointerdown') stand[plus ? 'pointerAdd' : 'pointerRemove'] += 1;
        if (type === 'keydown') stand[plus ? 'keyAdd' : 'keyRemove'] += 1;
      };
      window.addEventListener = (type, listener, options) => {
        zaehlen(type, 1);
        if (zurueckhalten && type === 'scrollend') return;
        return origAdd(type, listener, options);
      };
      window.removeEventListener = (type, listener, options) => {
        zaehlen(type, -1);
        return origRemove(type, listener, options);
      };
    })();`,
  })
  const page = await context.newPage()
  await page.goto(origin + ziel)
  await page.getByRole('region', { name: 'Als Nächstes', exact: true }).waitFor()
  return { context, page }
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

async function lesen(page: Page) {
  return page.evaluate(async () => {
    const stand = (window as Window & {
      __rueckkehrStand?: {
        holdRaf: number[]
        pending: Record<string, { t: number; y: number; quelle: string }>
      }
    }).__rueckkehrStand
    const sofort = {
      halten: Boolean(document.querySelector('[data-rueckkehr-sicht-halten]')),
      holdRaf: stand?.holdRaf.length ?? -1,
      pending: stand ? stand.holdRaf.map((id) => ({ id, ...(stand.pending[String(id)] ?? stand.pending[id as unknown as string] ?? {}) })) : [],
      y: window.scrollY,
    }
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    const frame1 = { holdRaf: stand?.holdRaf.length ?? -1, y: window.scrollY }
    await new Promise((resolve) => setTimeout(resolve, 50))
    const ms50 = { holdRaf: stand?.holdRaf.length ?? -1, y: window.scrollY }
    return { sofort, frame1, ms50 }
  })
}

async function einFall(browser: Browser, html: string, zurueckhalten: boolean, nr: number) {
  const { context, page } = await oeffnen(browser, html, zurueckhalten)
  try {
    await auditTagOeffnen(page)
    await page.waitForURL((url) => url.searchParams.get('tag') === 'day-5')
    await page.goBack()
    await page.locator('[data-audit-rueckkehr] [data-schritt-rueckkehr]').waitFor()
    const haltStart = Date.now()
    await page.waitForFunction(() => !document.querySelector('[data-rueckkehr-sicht-halten]'), undefined, { timeout: 3000 })
    const haltEndeMs = Date.now() - haltStart
    return { nr, zurueckhalten, haltEndeMs, ...(await lesen(page)) }
  } finally {
    await context.close()
  }
}

async function main() {
  mkdirSync(outDir, { recursive: true })
  const { browser, html, version } = await starten()
  const faelle = []
  try {
    for (let nr = 1; nr <= laeufe; nr += 1) {
      for (const zurueckhalten of [false, true]) {
        const fall = await einFall(browser, html, zurueckhalten, nr)
        faelle.push(fall)
        const flag = fall.sofort.holdRaf !== 0 ? 'HOLDRAF' : 'ok'
        console.log(`${flag} #${nr} zurueckhalten=${zurueckhalten} halt=${fall.haltEndeMs} sofort=${fall.sofort.holdRaf} frame1=${fall.frame1.holdRaf} ms50=${fall.ms50.holdRaf} y=${fall.sofort.y}`)
      }
    }
  } finally {
    await browser.close()
  }
  const fails = faelle.filter((f) => f.sofort.holdRaf !== 0)
  const zusammenfassung = {
    version,
    laeufe,
    faelle: faelle.length,
    sofortHoldRafNichtNull: fails.length,
    frame1Noch: faelle.filter((f) => f.frame1.holdRaf !== 0).length,
    ms50Noch: faelle.filter((f) => f.ms50.holdRaf !== 0).length,
    beispiele: fails.slice(0, 6),
  }
  writeFileSync(join(outDir, 'dump-holdraf-leicht-rohdaten.json'), JSON.stringify({ zusammenfassung, faelle }, null, 2) + '\n')
  writeFileSync(join(outDir, 'dump-holdraf-leicht-zusammenfassung.json'), JSON.stringify(zusammenfassung, null, 2) + '\n')
  console.log(JSON.stringify(zusammenfassung, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
