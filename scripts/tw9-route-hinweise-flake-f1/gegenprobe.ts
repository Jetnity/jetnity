/**
 * TW9-FLAKE-F1 Gegenprobe:
 * 1. Unabhängige Frames während des Haltemarkers werden nicht als holdRaf gezählt.
 * 2. Eine noch laufende Rückkehrkorrektur bleibt holdRaf > 0.
 * 3. Bleibt ein Korrekturframe nach Hold-Ende offen, ist holdRaf !== 0 und die Assertion würde fehlschlagen.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, type Browser, type Page } from 'playwright'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'

const origin = 'http://127.0.0.1:3487'
const key = 'jetnity:reise:v3'
const ziel = '/reisen/trip-white-mint?ansicht=uebersicht'
const outDir = process.env.TW9_FLAKE_OUT || join(process.cwd(), 'scripts/tw9-route-hinweise-flake-f1/evidence')

type ProbeStand = {
  holdRaf: number[]
  holdRafRoh: number[]
  pending: Record<string, { art: string; quelle: string }>
  beimStart: null | Snapshot
  beimEnde: null | Snapshot
}

type Snapshot = {
  halten: boolean
  holdRaf: number
  holdRafRoh: number
  pending: Array<{ id: number; art: string; quelle: string }>
  y: number
}

function aprilHarnessReise() {
  const roh = readFileSync(join(process.cwd(), 'lib/trips/trip-audit-v1/april-gastreise.fixture.json'), 'utf8')
  const reise = JSON.parse(roh) as { id: string; clientRef: string }
  return { ...reise, id: 'trip-white-mint', clientRef: 'trip-white-mint' }
}

async function starten() {
  const [css, js] = await Promise.all([projektCss(), bundeln(false)])
  const html = dokument(css, 'var __name=(fn)=>fn;' + js)
  try {
    return { html, browser: await chromium.launch() }
  } catch (error) {
    if (!(error instanceof Error) || !error.message.includes("Executable doesn't exist")) throw error
    return { html, browser: await chromium.launch({ channel: 'chrome' }) }
  }
}

async function oeffnen(browser: Browser, html: string, optionen: { korrekturCancelUnterbinden?: boolean; fremdframeInjizieren?: boolean }) {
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
      const korrekturCancelUnterbinden = ${optionen.korrekturCancelUnterbinden ? 'true' : 'false'};
      const fremdframeInjizieren = ${optionen.fremdframeInjizieren ? 'true' : 'false'};
      localStorage.setItem(key, JSON.stringify(reise));
      localStorage.setItem('jetnity:workspace-theme:v1', 'dark');
      const stand = { holdRaf: [], holdRafRoh: [], pending: {}, beimStart: null, beimEnde: null };
      window.__rueckkehrStand = stand;
      const origRaf = window.requestAnimationFrame.bind(window);
      const origCancel = window.cancelAnimationFrame.bind(window);
      const rahmenQuelle = (cb) => {
        try { return Function.prototype.toString.call(cb); } catch { return ''; }
      };
      const istUnabhaengigerFrame = (cb) => {
        const quelle = rahmenQuelle(cb);
        return quelle.includes('fokusIstFremd')
          || quelle.includes('animationLaeuft')
          || quelle.includes('konturFolgen');
      };
      const istKorrekturFrame = (cb) => {
        if (typeof cb !== 'function' || istUnabhaengigerFrame(cb)) return false;
        const quelle = rahmenQuelle(cb);
        if (quelle.includes('lageFertig') && quelle.includes('gleiten')) return true;
        if (quelle.includes('lageFertig') && quelle.includes('if (!aktiv) return')) return true;
        return false;
      };
      const artVon = (cb) => istKorrekturFrame(cb) ? 'korrektur' : (istUnabhaengigerFrame(cb) ? 'fremd' : 'sonst');
      const snapshot = () => ({
        halten: Boolean(document.querySelector('[data-rueckkehr-sicht-halten]')),
        holdRaf: stand.holdRaf.length,
        holdRafRoh: stand.holdRafRoh.length,
        pending: stand.holdRafRoh.map((id) => ({ id, ...(stand.pending[id] || { art: 'unbekannt', quelle: '' }) })),
        y: window.scrollY,
      });
      const unabhaengig = function schritt() {
        const aktiv = document.activeElement;
        if (aktiv instanceof HTMLElement && fokusIstFremd(aktiv) && animationLaeuft(aktiv)) {
          window.requestAnimationFrame(schritt);
        }
      };
      function fokusIstFremd(aktiv) { return Boolean(aktiv); }
      function animationLaeuft(aktiv) { return Boolean(aktiv); }
      window.requestAnimationFrame = (cb) => {
        const halten = Boolean(document.querySelector('[data-rueckkehr-sicht-halten]'));
        const id = origRaf((t) => {
          stand.holdRaf = stand.holdRaf.filter((wert) => wert !== id);
          stand.holdRafRoh = stand.holdRafRoh.filter((wert) => wert !== id);
          delete stand.pending[id];
          cb(t);
        });
        if (halten) {
          stand.holdRafRoh.push(id);
          stand.pending[id] = { art: artVon(cb), quelle: rahmenQuelle(cb).slice(0, 240) };
          if (istKorrekturFrame(cb)) stand.holdRaf.push(id);
        }
        return id;
      };
      window.cancelAnimationFrame = (id) => {
        const pending = stand.pending[id];
        if (korrekturCancelUnterbinden && pending && pending.art === 'korrektur') return;
        stand.holdRaf = stand.holdRaf.filter((wert) => wert !== id);
        stand.holdRafRoh = stand.holdRafRoh.filter((wert) => wert !== id);
        delete stand.pending[id];
        return origCancel(id);
      };
      const origSet = Element.prototype.setAttribute;
      const origRemoveAttr = Element.prototype.removeAttribute;
      Element.prototype.setAttribute = function(name, value) {
        const ergebnis = origSet.call(this, name, value);
        if (name === 'data-rueckkehr-sicht-halten' && !stand.beimStart) {
          queueMicrotask(() => {
            if (stand.beimStart) return;
            if (fremdframeInjizieren) window.requestAnimationFrame(unabhaengig);
            stand.beimStart = snapshot();
          });
        }
        return ergebnis;
      };
      Element.prototype.removeAttribute = function(name) {
        const vorher = name === 'data-rueckkehr-sicht-halten' && this.hasAttribute(name);
        const ergebnis = origRemoveAttr.call(this, name);
        if (vorher && stand.beimStart && !stand.beimEnde) stand.beimEnde = snapshot();
        return ergebnis;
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

async function standLesen(page: Page) {
  return page.evaluate(() => {
    const stand = (window as Window & { __rueckkehrStand?: ProbeStand }).__rueckkehrStand
    if (!stand) throw new Error('Rückkehrstand fehlt')
    return {
      halten: Boolean(document.querySelector('[data-rueckkehr-sicht-halten]')),
      holdRaf: stand.holdRaf.length,
      holdRafRoh: stand.holdRafRoh.length,
      pending: stand.holdRafRoh.map((id) => ({ id, ...(stand.pending[id] ?? stand.pending[String(id)] ?? { art: 'unbekannt', quelle: '' }) })),
      beimStart: stand.beimStart,
      beimEnde: stand.beimEnde,
      y: window.scrollY,
    }
  })
}

async function fall(browser: Browser, html: string, optionen: { korrekturCancelUnterbinden?: boolean; fremdframeInjizieren?: boolean }) {
  const { context, page } = await oeffnen(browser, html, optionen)
  try {
    await auditTagOeffnen(page)
    await page.waitForURL((url) => url.searchParams.get('tag') === 'day-5')
    await page.goBack()
    await page.locator('[data-audit-rueckkehr] [data-schritt-rueckkehr]').waitFor()
    await page.waitForFunction(() => {
      const stand = (window as Window & { __rueckkehrStand?: ProbeStand }).__rueckkehrStand
      return Boolean(stand?.beimEnde)
    }, undefined, { timeout: 3000 })
    return await standLesen(page)
  } finally {
    await context.close()
  }
}

async function main() {
  mkdirSync(outDir, { recursive: true })
  const { browser, html } = await starten()
  try {
    const laufend = await fall(browser, html, {})
    const unabhaengig = await fall(browser, html, { fremdframeInjizieren: true })
    const ohneCancel = await fall(browser, html, { korrekturCancelUnterbinden: true })

    const laufendErkannt = Boolean(laufend.beimStart && laufend.beimStart.halten && laufend.beimStart.holdRaf > 0)
    const nachEndeNull = Boolean(laufend.beimEnde && laufend.beimEnde.halten === false && laufend.beimEnde.holdRaf === 0)
    const fremdBeimStart = Boolean(
      unabhaengig.beimStart
      && unabhaengig.beimStart.pending.some((eintrag) => eintrag.art === 'fremd')
      && unabhaengig.beimStart.holdRafRoh > unabhaengig.beimStart.holdRaf,
    )
    const fremdAusgeblendet = Boolean(
      unabhaengig.beimEnde
      && unabhaengig.beimEnde.holdRaf === 0
      && (unabhaengig.beimEnde.holdRafRoh > 0 || unabhaengig.beimStart!.holdRafRoh > unabhaengig.beimStart!.holdRaf),
    )
    const ohneCancelBleibt = Boolean(ohneCancel.beimEnde && ohneCancel.beimEnde.halten === false && ohneCancel.beimEnde.holdRaf > 0)
    const assertionWuerdeFehlschlagen = Boolean(ohneCancel.beimEnde && ohneCancel.beimEnde.holdRaf !== 0)

    const bericht = {
      laufend,
      unabhaengig,
      ohneCancel,
      pruefung: {
        laufendErkannt,
        nachEndeNull,
        fremdBeimStart,
        fremdAusgeblendet,
        ohneCancelBleibt,
        assertionWuerdeFehlschlagen,
      },
    }
    writeFileSync(join(outDir, 'gegenprobe.json'), JSON.stringify(bericht, null, 2) + '\n')
    console.log(JSON.stringify(bericht.pruefung, null, 2))
    if (!laufendErkannt || !nachEndeNull || !fremdBeimStart || !fremdAusgeblendet || !ohneCancelBleibt || !assertionWuerdeFehlschlagen) {
      throw new Error('Gegenprobe fehlgeschlagen: ' + JSON.stringify(bericht, null, 2))
    }
  } finally {
    await browser.close()
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
