/**
 * Instrumentierte Spur derselben Unterkunfts-Sequenz wie im Originaltest.
 * Liest Zähler, Klickereignisse und Stay22-Adresse. Ändert weder Originaltest noch Produktcode.
 *
 *   node --experimental-test-module-mocks --import ./scripts/server-only-test-register.mjs --import tsx \
 *     scripts/organisieren-flake-d0/spur.ts --wiederholungen 20
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

import type { Browser, Page } from 'playwright'

import { kontoAttrappe, kuenftigeReise, motorStarten, SPEICHER, werkbankServer } from '@/lib/trips/organisieren/browser-werkbank'
import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'

const args = process.argv.slice(2)
const wert = (name: string, fallback: string) => {
  const i = args.indexOf(name)
  return i >= 0 && args[i + 1] ? args[i + 1]! : fallback
}
const wiederholungen = Number(wert('--wiederholungen', '20'))
const ausgabe = wert('--ausgabe', '')

type Spur = {
  n: number
  playwrightErwachsene: SpurKlick
  playwrightKinderPlus: SpurKlick
  playwrightKinderMinus: SpurKlick
  blindKinderPlus: SpurKlick
  blindKinderMinus: SpurKlick
  nativeErwachsene: SpurKlick
  nativeKinderMinus: SpurKlick
  sucheNachPlaywright: (string | null)[] | null
  sucheNachMinus: (string | null)[] | null
  verloren: string[]
}

type SpurKlick = {
  vorher: string[]
  nachJedem: string[][]
  sofortNachSerie: string[]
  nachBild: string[]
  klicks: number
  downs?: number
  ups?: number
  ziele?: string[]
  erwartet: string[]
}

const browserStand: { browser?: Browser; server?: Awaited<ReturnType<typeof werkbankServer>> } = {}

async function start() {
  const [css, booking] = await Promise.all([
    projektCss(), bundeln(false, undefined, [kontoAttrappe]),
  ])
  browserStand.server = await werkbankServer(() => dokument(css, booking))
  browserStand.browser = await motorStarten('chromium')
}

async function stop() {
  await browserStand.browser?.close()
  await browserStand.server?.schliessen()
}

async function oeffnen() {
  const server = browserStand.server!
  const context = await browserStand.browser!.newContext({ viewport: { width: 1280, height: 960 }, locale: 'de-CH' })
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === server.origin) return route.continue()
    return route.request().resourceType() === 'document'
      ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Ersatz</title><p>Anbieterrahmen im Test ersetzt</p>' })
      : route.abort()
  })
  await context.addInitScript(({ trip, key }) => {
    if (window !== window.top) return
    localStorage.setItem('jetnity:workspace-theme:v1', 'light')
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(trip))
  }, { trip: { ...kuenftigeReise(), travellers: 2 }, key: SPEICHER })
  const page = await context.newPage()
  await page.addInitScript({
    content: `(() => {
      const zaehler = { clicks: {}, downs: {}, ups: {}, ziele: [] };
      window.__d0 = zaehler;
      const labelVon = (event) => {
        const roh = event.target;
        const ziel = roh instanceof Element ? roh : roh && roh.parentElement;
        if (!(ziel instanceof Element)) return '';
        const knopf = ziel.closest('button');
        return knopf ? (knopf.getAttribute('aria-label') || '') : '';
      };
      document.addEventListener('pointerdown', (event) => {
        const label = labelVon(event);
        if (!label) return;
        zaehler.downs[label] = (zaehler.downs[label] || 0) + 1;
      }, true);
      document.addEventListener('pointerup', (event) => {
        const label = labelVon(event);
        if (!label) return;
        zaehler.ups[label] = (zaehler.ups[label] || 0) + 1;
      }, true);
      document.addEventListener('click', (event) => {
        const label = labelVon(event);
        if (!label) return;
        zaehler.clicks[label] = (zaehler.clicks[label] || 0) + 1;
        zaehler.ziele.push(label);
      }, true);
    })();`,
  })
  await page.goto(`${server.origin}/reisen/trip-white-mint?ansicht=organisieren&kategorie=fluege&test-schrift=100&test-rahmen=0`)
  await page.locator('[data-organisieren-suche="fluege"] .sl').waitFor()
  await page.getByRole('tab', { name: 'Unterkunft', exact: true }).click()
  await page.locator('[data-organisieren-suche="unterkunft"] .sl').waitFor()
  await page.evaluate(() => new Promise<void>(r => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
  return { context, page }
}

const suche = (page: Page) => page.locator('[data-organisieren-suche="unterkunft"]')
const fenster = (page: Page) => suche(page).locator('.sl-flaeche')
const taste = (page: Page, name: string) => fenster(page).getByRole('button', { name, exact: true })
const stand = (page: Page) => fenster(page).locator('output').allInnerTexts()

async function bild(page: Page) {
  await page.evaluate(() => new Promise<void>(r => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
}

async function klickZahl(page: Page, name: string) {
  return page.evaluate(label => (window as unknown as { __d0?: { clicks: Record<string, number> } }).__d0?.clicks[label] ?? 0, name)
}

async function ereignisStand(page: Page, name: string) {
  return page.evaluate(label => {
    const d0 = (window as unknown as { __d0?: { clicks: Record<string, number>; downs: Record<string, number>; ups: Record<string, number>; ziele: string[] } }).__d0
    return {
      clicks: d0?.clicks[label] ?? 0,
      downs: d0?.downs[label] ?? 0,
      ups: d0?.ups[label] ?? 0,
      ziele: d0?.ziele.slice(-8) ?? [],
    }
  }, name)
}

async function gesucht(page: Page) {
  const los = suche(page).locator('button[type="submit"]')
  await los.click()
  await page.locator('iframe.stay22-frame').waitFor()
  const q = new URL((await page.locator('iframe.stay22-frame').getAttribute('src'))!).searchParams
  return ['adults', 'children', 'rooms'].map(k => q.get(k))
}

async function seriePlaywright(page: Page, name: string, mal: number, erwartet: string[]): Promise<SpurKlick> {
  const vorher = await stand(page)
  const klicksVorher = await klickZahl(page, name)
  const nachJedem: string[][] = []
  for (let i = 0; i < mal; i += 1) {
    await taste(page, name).click({ force: true })
    nachJedem.push(await stand(page))
  }
  const sofortNachSerie = await stand(page)
  await bild(page)
  const nachBild = await stand(page)
  return { vorher, nachJedem, sofortNachSerie, nachBild, klicks: (await klickZahl(page, name)) - klicksVorher, erwartet }
}

/** Wie `druecken` im Originaltest: zwei Force-Klicks ohne Lesen dazwischen. */
async function serieBlind(page: Page, name: string, mal: number, erwartet: string[], vorher: string[], klicksVorher: number): Promise<SpurKlick> {
  for (let i = 0; i < mal; i += 1) await taste(page, name).click({ force: true })
  const sofortNachSerie = await stand(page)
  await bild(page)
  const nachBild = await stand(page)
  return { vorher, nachJedem: [sofortNachSerie], sofortNachSerie, nachBild, klicks: (await klickZahl(page, name)) - klicksVorher, erwartet }
}

async function serieNative(page: Page, name: string, mal: number, erwartet: string[]): Promise<SpurKlick> {
  const vorher = await stand(page)
  const klicksVorher = await klickZahl(page, name)
  await page.evaluate(({ label, n }) => {
    const knopf = [...document.querySelectorAll('button')].find(el => el.getAttribute('aria-label') === label)
    if (!knopf) throw new Error(`Taste fehlt: ${label}`)
    for (let i = 0; i < n; i += 1) (knopf as HTMLButtonElement).click()
  }, { label: name, n: mal })
  const sofortNachSerie = await stand(page)
  await bild(page)
  const nachBild = await stand(page)
  return {
    vorher,
    nachJedem: [sofortNachSerie],
    sofortNachSerie,
    nachBild,
    klicks: (await klickZahl(page, name)) - klicksVorher,
    erwartet,
  }
}

function abweichung(spur: SpurKlick, feld: number, soll: string, name: string, verloren: string[]) {
  if (spur.nachBild[feld] !== soll) verloren.push(`${name}: Zähler ${JSON.stringify(spur.nachBild)} statt Feld ${feld}=${soll}, Klicks=${spur.klicks}`)
  if (spur.klicks !== 2) verloren.push(`${name}: ${spur.klicks} Klickereignisse statt 2`)
}

async function vorbereitenBisZweiZwei(page: Page) {
  const ausloeser = suche(page).locator('.sl-ausloeser')
  await ausloeser.click()
  await taste(page, 'Erwachsene hinzufügen').click()
  await taste(page, 'Zimmer hinzufügen').click()
  await taste(page, 'Kinder auf 0 setzen').click()
  await gesucht(page)
  await ausloeser.click()
  await fenster(page).waitFor()
}

async function einLauf(n: number): Promise<Spur> {
  const { context, page } = await oeffnen()
  const verloren: string[] = []
  try {
    await vorbereitenBisZweiZwei(page)
    const vorherPlus = await stand(page)
    const klicksErwachseneVor = await klickZahl(page, 'Erwachsene hinzufügen')
    const klicksKinderPlusVor = await klickZahl(page, 'Kinder hinzufügen')
    const kinderPlusVor = await ereignisStand(page, 'Kinder hinzufügen')
    // Originaltest: zwei Erwachsene, zwei Kinder, ein Zimmer, dann sofort suchen. Kein Lesen dazwischen.
    await taste(page, 'Erwachsene hinzufügen').click({ force: true })
    await taste(page, 'Erwachsene hinzufügen').click({ force: true })
    await taste(page, 'Kinder hinzufügen').click({ force: true })
    await taste(page, 'Kinder hinzufügen').click({ force: true })
    await taste(page, 'Zimmer hinzufügen').click()
    const nachPlus = await stand(page)
    await bild(page)
    const nachPlusBild = await stand(page)
    const playwrightErwachsene: SpurKlick = {
      vorher: vorherPlus, nachJedem: [nachPlus], sofortNachSerie: nachPlus, nachBild: nachPlusBild,
      klicks: (await klickZahl(page, 'Erwachsene hinzufügen')) - klicksErwachseneVor, erwartet: ['3', '2', '2'],
    }
    const kinderPlusNach = await ereignisStand(page, 'Kinder hinzufügen')
    const playwrightKinderPlus: SpurKlick = {
      vorher: vorherPlus, nachJedem: [nachPlus], sofortNachSerie: nachPlus, nachBild: nachPlusBild,
      klicks: kinderPlusNach.clicks - kinderPlusVor.clicks,
      downs: kinderPlusNach.downs - kinderPlusVor.downs,
      ups: kinderPlusNach.ups - kinderPlusVor.ups,
      ziele: kinderPlusNach.ziele,
      erwartet: ['3', '2', '2'],
    }
    abweichung(playwrightErwachsene, 0, '3', 'playwright-erwachsene', verloren)
    abweichung(playwrightKinderPlus, 1, '2', 'playwright-kinder-plus', verloren)
    const blindKinderPlus = playwrightKinderPlus

    const sucheNachPlaywright = await gesucht(page)
    if (sucheNachPlaywright.join(',') !== '3,2,2') verloren.push(`suche-nach-plus ${JSON.stringify(sucheNachPlaywright)}`)

    await suche(page).locator('.sl-ausloeser').click()
    await fenster(page).waitFor()
    const vorherMinus = await stand(page)
    const klicksKinderMinusVor = await klickZahl(page, 'Kinder verringern')
    await taste(page, 'Kinder verringern').click({ force: true })
    await taste(page, 'Kinder verringern').click({ force: true })
    const nachMinus = await stand(page)
    await bild(page)
    const nachMinusBild = await stand(page)
    const playwrightKinderMinus: SpurKlick = {
      vorher: vorherMinus, nachJedem: [nachMinus], sofortNachSerie: nachMinus, nachBild: nachMinusBild,
      klicks: (await klickZahl(page, 'Kinder verringern')) - klicksKinderMinusVor, erwartet: ['3', '0', '2'],
    }
    abweichung(playwrightKinderMinus, 1, '0', 'playwright-kinder-minus', verloren)
    const sucheNachMinus = await gesucht(page)
    if (sucheNachMinus.join(',') !== '3,0,2') verloren.push(`suche-nach-minus ${JSON.stringify(sucheNachMinus)}`)
    const blindKinderMinus = playwrightKinderMinus

    // Zweite Seite derselben Sitzung wäre teurer; native Doppelklicks in neuem Kontext.
    await context.close()
    const zweite = await oeffnen()
    try {
      await vorbereitenBisZweiZwei(zweite.page)
      const nativeErwachsene = await serieNative(zweite.page, 'Erwachsene hinzufügen', 2, ['3', '0', '1'])
      abweichung(nativeErwachsene, 0, '3', 'native-erwachsene', verloren)
      await zweite.page.evaluate(() => {
        const kinder = [...document.querySelectorAll('button')].find(el => el.getAttribute('aria-label') === 'Kinder hinzufügen')
        ;(kinder as HTMLButtonElement | undefined)?.click()
        ;(kinder as HTMLButtonElement | undefined)?.click()
        const zimmer = [...document.querySelectorAll('button')].find(el => el.getAttribute('aria-label') === 'Zimmer hinzufügen')
        ;(zimmer as HTMLButtonElement | undefined)?.click()
      })
      await bild(zweite.page)
      await gesucht(zweite.page)
      await suche(zweite.page).locator('.sl-ausloeser').click()
      await fenster(zweite.page).waitFor()
      const nativeKinderMinus = await serieNative(zweite.page, 'Kinder verringern', 2, ['3', '0', '2'])
      abweichung(nativeKinderMinus, 1, '0', 'native-kinder-minus', verloren)
      return {
        n, playwrightErwachsene, playwrightKinderPlus, playwrightKinderMinus,
        blindKinderPlus, blindKinderMinus,
        nativeErwachsene, nativeKinderMinus, sucheNachPlaywright, sucheNachMinus, verloren,
      }
    } finally {
      await zweite.context.close()
    }
  } catch (fehler) {
    verloren.push(fehler instanceof Error ? fehler.message : String(fehler))
    return {
      n,
      playwrightErwachsene: leer(), playwrightKinderPlus: leer(), playwrightKinderMinus: leer(),
      blindKinderPlus: leer(), blindKinderMinus: leer(),
      nativeErwachsene: leer(), nativeKinderMinus: leer(),
      sucheNachPlaywright: null, sucheNachMinus: null, verloren,
    }
  } finally {
    await context.close().catch(() => {})
  }
}

function leer(): SpurKlick {
  return { vorher: [], nachJedem: [], sofortNachSerie: [], nachBild: [], klicks: 0, erwartet: [] }
}

async function main() {
  await start()
  const laeufe: Spur[] = []
  try {
    for (let n = 1; n <= wiederholungen; n += 1) {
      const lauf = await einLauf(n)
      laeufe.push(lauf)
      process.stderr.write(`spur ${n}/${wiederholungen} verloren=${lauf.verloren.length}\n`)
    }
  } finally {
    await stop()
  }
  const bericht = {
    wiederholungen,
    mitVerlust: laeufe.filter(l => l.verloren.length > 0).length,
    laeufe,
  }
  const text = `${JSON.stringify(bericht, null, 2)}\n`
  if (ausgabe) {
    mkdirSync(dirname(resolve(ausgabe)), { recursive: true })
    writeFileSync(ausgabe, text)
  }
  process.stdout.write(text)
}

void main()
