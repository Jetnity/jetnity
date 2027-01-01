/**
 * TW9-FLAKE-D0: folgt dem Originaltestpfad und schreibt bei holdRaf !== 0
 * den noch offenen Frame mit. Keine Änderung am Originaltest.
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
  return { html: dokument(css, 'var __name=(fn)=>fn;' + js), browser: await chromium.launch() }
}

async function oeffnenRueckkehr(browser: Browser, html: string, zurueckhalten: boolean) {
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
        const id = origRaf((t) => {
          stand.holdRaf = stand.holdRaf.filter((wert) => wert !== id);
          delete stand.pending[id];
          cb(t);
        });
        if (halten) {
          stand.holdRaf.push(id);
          stand.pending[id] = String(cb).slice(0, 240);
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
  await page.evaluate((n) => document.documentElement.style.setProperty('font-size', n + '%', 'important'), 100)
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

async function fall(browser: Browser, html: string, zurueckhalten: boolean) {
  const { context, page } = await oeffnenRueckkehr(browser, html, zurueckhalten)
  try {
    await auditTagOeffnen(page)
    await page.waitForURL((url) => url.searchParams.get('tag') === 'day-5')
    const vorher = await page.evaluate(() => {
      const stand = (window as Window & { __rueckkehrStand?: { scrollAdd: number; scrollRemove: number; scrollendAdd: number; scrollendRemove: number; wheelAdd: number; wheelRemove: number; touchAdd: number; touchRemove: number; pointerAdd: number; pointerRemove: number; keyAdd: number; keyRemove: number } }).__rueckkehrStand
      if (!stand) throw new Error('Rückkehrstand fehlt')
      return {
        y: window.scrollY,
        listener: {
          scroll: stand.scrollAdd - stand.scrollRemove,
          scrollend: stand.scrollendAdd - stand.scrollendRemove,
          wheel: stand.wheelAdd - stand.wheelRemove,
          touchstart: stand.touchAdd - stand.touchRemove,
          pointerdown: stand.pointerAdd - stand.pointerRemove,
          keydown: stand.keyAdd - stand.keyRemove,
        },
      }
    })
    await page.goBack()
    const knopf = page.locator('[data-audit-rueckkehr] [data-schritt-rueckkehr]')
    await knopf.waitFor()
    await knopf.evaluate((element) => {
      ;(window as Window & { __rueckkehrKnopf?: Element }).__rueckkehrKnopf = element
    })
    const begonnen = Date.now()
    await page.waitForFunction(() => !document.querySelector('[data-rueckkehr-sicht-halten]'), undefined, { timeout: 3000 })
    const dauer = Date.now() - begonnen
    const lage = await knopf.evaluate((element) => {
      const rect = element.getBoundingClientRect()
      const sichtbar = Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0))
      const kandidaten = [
        document.querySelector('header'),
        ...document.querySelectorAll('[data-workspace-mode-nav]'),
        document.querySelector('nav[aria-label="Reise"]'),
      ]
      let oben = 0
      let unten = innerHeight
      for (const el of kandidaten) {
        if (!(el instanceof HTMLElement)) continue
        const stil = getComputedStyle(el)
        if (stil.position !== 'sticky' && stil.position !== 'fixed') continue
        if (stil.display === 'none' || stil.visibility === 'hidden') continue
        const band = el.getBoundingClientRect()
        if (band.height <= 0 || band.width <= 0) continue
        if (band.bottom > 0 && band.top < innerHeight * 0.5) oben = Math.max(oben, band.bottom)
        if (band.top >= innerHeight * 0.5) unten = Math.min(unten, band.top)
      }
      const stand = (window as Window & { __rueckkehrStand?: { holdRaf: number[]; pending: Record<string, string>; scrollAdd: number; scrollRemove: number; scrollendAdd: number; scrollendRemove: number; wheelAdd: number; wheelRemove: number; touchAdd: number; touchRemove: number; pointerAdd: number; pointerRemove: number; keyAdd: number; keyRemove: number } }).__rueckkehrStand
      if (!stand) throw new Error('Rückkehrstand fehlt')
      return {
        halten: Boolean(document.querySelector('[data-rueckkehr-sicht-halten]')),
        aktiv: document.activeElement === element,
        gleicheIdentitaet: (window as Window & { __rueckkehrKnopf?: Element }).__rueckkehrKnopf === element,
        top: rect.top,
        hoehe: rect.height,
        sichtbar,
        voll: sichtbar === rect.height && rect.top >= 0 && rect.bottom <= innerHeight,
        oben,
        unten,
        band: unten - oben,
        y: window.scrollY,
        holdRaf: stand.holdRaf.length,
        pending: stand.holdRaf.map((id) => ({ id, quelle: stand.pending[id] ?? stand.pending[String(id)] ?? '' })),
        listener: {
          scroll: stand.scrollAdd - stand.scrollRemove,
          scrollend: stand.scrollendAdd - stand.scrollendRemove,
          wheel: stand.wheelAdd - stand.wheelRemove,
          touchstart: stand.touchAdd - stand.touchRemove,
          pointerdown: stand.pointerAdd - stand.pointerRemove,
          keydown: stand.keyAdd - stand.keyRemove,
        },
      }
    })
    let nachFrame = null as null | { holdRaf: number; y: number }
    if (lage.holdRaf !== 0) {
      nachFrame = await page.evaluate(async () => {
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
        const stand = (window as Window & { __rueckkehrStand?: { holdRaf: number[] } }).__rueckkehrStand
        return { holdRaf: stand?.holdRaf.length ?? -1, y: window.scrollY }
      })
    } else {
      // Originaltest wartet danach 8 s. Für die Flake-Ursache reicht der Sofortwert;
      // die 8-s-Schleife bleibt erhalten, damit der zweite Durchlauf denselben Vorlauf hat.
      await page.evaluate(async () => {
        const start = performance.now()
        await new Promise<void>((resolve) => {
          const tick = () => {
            if (performance.now() - start >= 8000) resolve()
            else requestAnimationFrame(tick)
          }
          requestAnimationFrame(tick)
        })
      })
    }
    return { zurueckhalten, dauer, vorher, lage, nachFrame, fail: lage.holdRaf !== 0 }
  } finally {
    await context.close()
  }
}

async function main() {
  mkdirSync(outDir, { recursive: true })
  const { browser, html } = await starten()
  const laeufeDaten = []
  try {
    for (let nr = 1; nr <= laeufe; nr += 1) {
      const iterationen = []
      let fail = false
      for (const zurueckhalten of [false, true]) {
        const eine = await fall(browser, html, zurueckhalten)
        iterationen.push(eine)
        if (eine.fail) {
          fail = true
          break
        }
      }
      laeufeDaten.push({ nr, fail, iterationen })
      const letzte = iterationen.at(-1)!
      console.log(`${fail ? 'FAIL' : 'PASS'} #${nr} holdRaf=${letzte.lage.holdRaf} zurueckhalten=${letzte.zurueckhalten} dauer=${letzte.dauer} pending=${JSON.stringify(letzte.lage.pending)} nachFrame=${JSON.stringify(letzte.nachFrame)}`)
    }
  } finally {
    await browser.close()
  }
  const zusammenfassung = {
    laeufe,
    pass: laeufeDaten.filter((l) => !l.fail).length,
    fail: laeufeDaten.filter((l) => l.fail).length,
    fails: laeufeDaten.filter((l) => l.fail),
  }
  writeFileSync(join(outDir, 'original-nah-rohdaten.json'), JSON.stringify({ zusammenfassung, laeufeDaten }, null, 2) + '\n')
  writeFileSync(join(outDir, 'original-nah-zusammenfassung.json'), JSON.stringify({
    laeufe,
    pass: zusammenfassung.pass,
    fail: zusammenfassung.fail,
    failKurz: zusammenfassung.fails.map((f) => ({
      nr: f.nr,
      iteration: f.iterationen.at(-1),
    })),
  }, null, 2) + '\n')
  console.log(JSON.stringify({ laeufe, pass: zusammenfassung.pass, fail: zusammenfassung.fail }, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
