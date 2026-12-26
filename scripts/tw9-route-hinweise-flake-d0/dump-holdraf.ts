/**
 * TW9-FLAKE-D0: fängt holdRaf=1 im Moment nach Ende des Haltemarkers.
 * Instrumentierung entspricht dem Originaltest, plus Stack des offenen Frames.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, type Browser, type Page } from 'playwright'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'

const origin = 'http://127.0.0.1:3487'
const key = 'jetnity:reise:v3'
const ziel = '/reisen/trip-white-mint?ansicht=uebersicht'
const outDir = process.env.TW9_FLAKE_OUT || join(process.cwd(), 'scripts/tw9-route-hinweise-flake-d0/evidence')
const laeufe = Number(process.env.TW9_FLAKE_DUMP_LAEUFE || '16')
const height = Number(process.env.TW9_FLAKE_HOEHE || '112')

function aprilHarnessReise() {
  const roh = readFileSync(join(process.cwd(), 'lib/trips/trip-audit-v1/april-gastreise.fixture.json'), 'utf8')
  const reise = JSON.parse(roh) as { id: string; clientRef: string }
  return { ...reise, id: 'trip-white-mint', clientRef: 'trip-white-mint' }
}

async function starten(): Promise<{ browser: Browser; html: string; version: string }> {
  const [css, js] = await Promise.all([projektCss(), bundeln(false)])
  const html = dokument(css, 'var __name=(fn)=>fn;' + js)
  const browser = await chromium.launch()
  return { browser, html, version: browser.version() }
}

async function oeffnen(browser: Browser, html: string, zurueckhalten: boolean) {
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
      const stand = { holdRaf: [], pending: {}, scrollAdd: 0, scrollRemove: 0, scrollendAdd: 0, scrollendRemove: 0 };
      window.__rueckkehrStand = stand;
      const origRaf = window.requestAnimationFrame.bind(window);
      const origCancel = window.cancelAnimationFrame.bind(window);
      window.requestAnimationFrame = (cb) => {
        const halten = Boolean(document.querySelector('[data-rueckkehr-sicht-halten]'));
        const stack = halten ? String((new Error()).stack || '') : '';
        const id = origRaf((t) => {
          stand.holdRaf = stand.holdRaf.filter((wert) => wert !== id);
          delete stand.pending[id];
          cb(t);
        });
        if (halten) {
          stand.holdRaf.push(id);
          stand.pending[id] = { t: performance.now(), y: window.scrollY, stack };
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
      window.addEventListener = (type, listener, options) => {
        if (type === 'scroll') stand.scrollAdd += 1;
        if (type === 'scrollend') stand.scrollendAdd += 1;
        if (zurueckhalten && type === 'scrollend') return;
        return origAdd(type, listener, options);
      };
      window.removeEventListener = (type, listener, options) => {
        if (type === 'scroll') stand.scrollRemove += 1;
        if (type === 'scrollend') stand.scrollendRemove += 1;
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

async function dump(page: Page) {
  return page.evaluate(async () => {
    const stand = (window as Window & {
      __rueckkehrStand?: {
        holdRaf: number[]
        pending: Record<string, { t: number; y: number; stack: string }>
        scrollAdd: number
        scrollRemove: number
        scrollendAdd: number
        scrollendRemove: number
      }
    }).__rueckkehrStand
    const sofort = {
      halten: Boolean(document.querySelector('[data-rueckkehr-sicht-halten]')),
      holdRaf: stand?.holdRaf.length ?? -1,
      ids: [...(stand?.holdRaf ?? [])],
      pending: stand ? stand.holdRaf.map((id) => ({ id, ...(stand.pending[id] ?? { t: null, y: null, stack: '' }) })) : [],
      y: window.scrollY,
      listenerScroll: stand ? stand.scrollAdd - stand.scrollRemove : null,
      listenerScrollend: stand ? stand.scrollendAdd - stand.scrollendRemove : null,
    }
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    const nachEinemFrame = {
      halten: Boolean(document.querySelector('[data-rueckkehr-sicht-halten]')),
      holdRaf: stand?.holdRaf.length ?? -1,
      ids: [...(stand?.holdRaf ?? [])],
      y: window.scrollY,
    }
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
    const nachZweiFrames = {
      halten: Boolean(document.querySelector('[data-rueckkehr-sicht-halten]')),
      holdRaf: stand?.holdRaf.length ?? -1,
      y: window.scrollY,
    }
    await new Promise((resolve) => setTimeout(resolve, 50))
    const nach50ms = {
      halten: Boolean(document.querySelector('[data-rueckkehr-sicht-halten]')),
      holdRaf: stand?.holdRaf.length ?? -1,
      y: window.scrollY,
    }
    return { sofort, nachEinemFrame, nachZweiFrames, nach50ms }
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
    const messung = await dump(page)
    return { nr, height, zurueckhalten, haltEndeMs, ...messung }
  } finally {
    await context.close()
  }
}

async function main() {
  mkdirSync(outDir, { recursive: true })
  const { browser, html, version } = await starten()
  const faelle = []
  try {
    for (const zurueckhalten of [false, true]) {
      for (let nr = 1; nr <= laeufe; nr += 1) {
        const fall = await einFall(browser, html, zurueckhalten, nr)
        faelle.push(fall)
        const flag = fall.sofort.holdRaf !== 0 ? 'HOLDRAF' : 'ok'
        console.log(
          `${flag} zurueckhalten=${zurueckhalten} #${nr} halt=${fall.haltEndeMs}ms sofort=${fall.sofort.holdRaf}`
          + ` frame1=${fall.nachEinemFrame.holdRaf} frame2=${fall.nachZweiFrames.holdRaf} ms50=${fall.nach50ms.holdRaf}`
          + ` y=${fall.sofort.y}->${fall.nach50ms.y}`,
        )
      }
    }
  } finally {
    await browser.close()
  }
  const fails = faelle.filter((f) => f.sofort.holdRaf !== 0)
  const zusammenfassung = {
    version,
    height,
    laeufeJeFall: laeufe,
    gesamt: faelle.length,
    sofortHoldRafNichtNull: fails.length,
    nachEinemFrameNoch: faelle.filter((f) => f.nachEinemFrame.holdRaf !== 0).length,
    nach50msNoch: faelle.filter((f) => f.nach50ms.holdRaf !== 0).length,
    yWechselNachHalt: faelle.filter((f) => f.sofort.y !== f.nach50ms.y).length,
    beispiele: fails.slice(0, 4).map((f) => ({
      nr: f.nr,
      zurueckhalten: f.zurueckhalten,
      haltEndeMs: f.haltEndeMs,
      sofort: f.sofort,
      nachEinemFrame: f.nachEinemFrame,
      nach50ms: f.nach50ms,
    })),
  }
  writeFileSync(join(outDir, 'dump-holdraf-rohdaten.json'), JSON.stringify({ zusammenfassung, faelle }, null, 2) + '\n')
  writeFileSync(join(outDir, 'dump-holdraf-zusammenfassung.json'), JSON.stringify(zusammenfassung, null, 2) + '\n')
  console.log(JSON.stringify(zusammenfassung, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
