// scripts/ux-u3b-country-empty-1/mounted-render.ts
//
// Montierte Abnahme von «Einreise & Reiseziele». Die frühere Fläche
// TripWorkspaceDestinationEssentials ist durch EinreiseUndZiele ersetzt.
// Weiter gültig: jedes Land einmal, ein Satz für Unbestätigtes, Hinweise mit Ort
// und Quelle, Tastatur, 44 px, kein horizontaler Überlauf. Kein Netz.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { chromium, webkit, type Browser, type Page } from 'playwright'
import postcss from 'postcss'
import tailwindcss from 'tailwindcss'
import nesting from 'tailwindcss/nesting'
import autoprefixer from 'autoprefixer'

import EinreiseUndZiele from '@/components/trips/uebersicht/EinreiseUndZiele'
import {
  DESTINATION_ESSENTIALS_LEERTEXT,
  type DestinationEssentialBereich,
  type DestinationEssentialZiel,
  type DestinationEssentialsAbleitung,
  type DestinationOfficialLage,
  type DestinationSafetyLage,
  type DestinationSeasonalLage,
} from '@/lib/trips/destination-essentials'

const ARTIFACTS = process.env.U3B_ARTIFACT_DIR ?? '/tmp/u3b-country-empty-1'
const VIEWPORTS = [
  { name: '320', width: 320, height: 720 },
  { name: '390', width: 390, height: 844 },
  { name: '768', width: 768, height: 1024 },
  { name: '1440', width: 1440, height: 900 },
] as const
const EIN_SATZ = 'Hier liegt noch keine bestätigte Einreiseangabe vor.'

function bereich<Lage extends string>(
  lage: Lage,
  extra: Partial<DestinationEssentialBereich<Lage>> = {},
): DestinationEssentialBereich<Lage> {
  return {
    lage,
    text: extra.text ?? DESTINATION_ESSENTIALS_LEERTEXT,
    unvollstaendig: false,
    details: extra.details ?? [],
    links: extra.links ?? [],
  }
}

function ziel(
  teil: Partial<DestinationEssentialZiel> & Pick<DestinationEssentialZiel, 'stageId' | 'name'>,
): DestinationEssentialZiel {
  return {
    stageId: teil.stageId,
    position: teil.position ?? 1,
    name: teil.name,
    countryCode: teil.countryCode === undefined ? 'TH' : teil.countryCode,
    countryLabel: teil.countryLabel === undefined ? 'Thailand' : teil.countryLabel,
    placeId: teil.placeId ?? null,
    latitude: null,
    longitude: null,
    arrivalDate: '2026-11-01',
    departureDate: '2026-11-04',
    zeitraumText: teil.zeitraumText ?? '01. Nov. – 04. Nov.',
    einreise: teil.einreise ?? bereich<DestinationOfficialLage>('keine_evidence'),
    sicherheit: teil.sicherheit ?? bereich<DestinationSafetyLage>('keine_evidence'),
    saison: teil.saison ?? bereich<DestinationSeasonalLage>('keine_evidence'),
    hatHinweise: teil.hatHinweise ?? false,
  }
}

function ableitung(ziele: DestinationEssentialZiel[]): DestinationEssentialsAbleitung {
  return {
    titel: 'Einreise & Reiseziele',
    ziele,
    leerText: DESTINATION_ESSENTIALS_LEERTEXT,
    hatZiele: true,
    hatHinweise: ziele.some((eintrag) => eintrag.hatHinweise),
    loestSucheAus: false,
  }
}

const geteilt = ableitung([
  ziel({
    stageId: 'bkk',
    name: 'Bangkok',
    hatHinweise: true,
    sicherheit: bereich<DestinationSafetyLage>('important_notice', {
      text: 'Hinweis Bangkok',
      details: [{ id: 's-bkk', titel: 'Hinweis', text: 'Markt Bangkok', kontextText: null, dokumentLabel: null }],
      links: [{ href: 'https://example.test/bkk', label: 'Quelle Bangkok', art: 'source' }],
    }),
  }),
  ziel({ stageId: 'koc', position: 2, name: 'Ko Chang', zeitraumText: '04. Nov. – 08. Nov.' }),
  ziel({
    stageId: 'hkt',
    position: 3,
    name: 'Phuket',
    zeitraumText: '08. Nov. – 12. Nov.',
    hatHinweise: true,
    saison: bereich<DestinationSeasonalLage>('timing_notice', { text: 'Regenzeit Phuket' }),
  }),
])

const wiedereinreise = ableitung([
  ziel({ stageId: 'th-aus', name: 'Bangkok' }),
  ziel({
    stageId: 'kh',
    position: 2,
    name: 'Siem Reap',
    countryCode: 'KH',
    countryLabel: 'Kambodscha',
    zeitraumText: '04. Nov. – 09. Nov.',
    hatHinweise: true,
    sicherheit: bereich<DestinationSafetyLage>('important_notice', {
      text: 'Hinweis Siem Reap',
      links: [{ href: 'https://example.test/kh', label: 'Quelle Siem Reap', art: 'source' }],
    }),
  }),
  ziel({ stageId: 'th-rueck', position: 3, name: 'Chiang Mai', zeitraumText: '09. Nov. – 12. Nov.' }),
])

function markup(essentials: DestinationEssentialsAbleitung): string {
  return renderToStaticMarkup(createElement(EinreiseUndZiele, {
    essentials,
    zeilen: [],
    onEinreise: () => {},
    onVorbereitung: () => {},
  }))
}

function seite(name: string, inhalt: string, productCss: string, extraCss = ''): string {
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${name}</title><style>${productCss}</style>${extraCss ? `<style>${extraCss}</style>` : ''}</head><body><div class="mx-auto max-w-3xl px-3 py-4" data-essentials-shell>${inhalt}</div></body></html>`
}

async function compileProductCss(): Promise<string> {
  const from = join(process.cwd(), 'styles/globals.css')
  const input = readFileSync(from, 'utf8')
  const result = await postcss([nesting(), tailwindcss(), autoprefixer()]).process(input, { from })
  const extra = ['styles/white-mint.css', 'components/workspace/workspace.css'].map((datei) => readFileSync(datei, 'utf8')).join('\n')
  return `${result.css}\n${extra}`
}

async function launchBrowser(art: 'chromium' | 'webkit'): Promise<Browser> {
  if (art === 'webkit') return webkit.launch()
  try {
    return await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] })
  } catch (fehler) {
    const meldung = fehler instanceof Error ? fehler.message : String(fehler)
    if (!meldung.includes("Executable doesn't exist")) throw fehler
    return chromium.launch({ channel: 'chrome', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
  }
}

async function oeffne(browser: Browser, html: string, width: number, height: number): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height } })
  await page.route('**/*', async (route) => {
    const url = route.request().url()
    if (url.startsWith('data:') || url.startsWith('about:')) {
      await route.continue()
      return
    }
    await route.abort()
  })
  await page.setContent(html, { waitUntil: 'domcontentloaded' })
  return page
}

async function main() {
  mkdirSync(ARTIFACTS, { recursive: true })
  const css = await compileProductCss()
  const protokoll: Record<string, unknown> = {}
  const htmlGeteilt = seite('geteilt', markup(geteilt), css)
  const htmlReentry = seite('reentry', markup(wiedereinreise), css)
  const htmlGross = seite('root32', markup(geteilt), css, 'html { font-size: 32px; }')

  for (const art of ['chromium', 'webkit'] as const) {
    const browser = await launchBrowser(art)
    try {
      for (const viewport of VIEWPORTS) {
        const page = await oeffne(browser, htmlGeteilt, viewport.width, viewport.height)
        const messung = await page.evaluate((satz) => {
          const section = document.querySelector('[data-destination-essentials]')
          const shell = document.querySelector('[data-essentials-shell]')
          const laender = [...document.querySelectorAll('[data-destination-country]')].map((el) => el.getAttribute('data-destination-country'))
          const text = section?.textContent || ''
          return {
            laender,
            satz: text.split(satz).length - 1,
            bangkok: text.includes('Bangkok'),
            hinweis: text.includes('Hinweis Bangkok') || text.includes('Markt Bangkok'),
            overflow: shell ? shell.scrollWidth > shell.clientWidth + 1 : true,
            leerKarte: /keine Hinweise erforderlich|alles erledigt/i.test(text),
          }
        }, EIN_SATZ)
        if (messung.laender.join() !== 'TH' || messung.satz !== 1 || !messung.bangkok || !messung.hinweis || messung.overflow || messung.leerKarte) {
          throw new Error(`${art} geteilt ${viewport.name}: ${JSON.stringify(messung)}`)
        }
        const datei = join(ARTIFACTS, `${art}-shared-th-${viewport.name}.png`)
        await page.screenshot({ path: datei, fullPage: true })
        protokoll[`${art}-shared-${viewport.name}`] = { ...messung, screenshot: datei }
        await page.close()
      }

      const pageTaste = await oeffne(browser, htmlGeteilt, 390, 844)
      await pageTaste.locator('summary').first().focus()
      await pageTaste.keyboard.press('Enter')
      const offen = await pageTaste.locator('details[open]').count()
      const link = pageTaste.locator('a[href="https://example.test/bkk"]')
      await link.focus()
      const linkBox = await link.boundingBox()
      const aktiv = await pageTaste.evaluate(() => document.activeElement?.getAttribute('href') || null)
      if (offen < 1 || aktiv !== 'https://example.test/bkk' || !linkBox || linkBox.height < 44) {
        throw new Error(`${art} Tastatur: ${JSON.stringify({ offen, aktiv, hoehe: linkBox?.height ?? null })}`)
      }
      protokoll[`${art}-keyboard`] = { offen, aktiv, linkHeight: linkBox.height }
      await pageTaste.close()

      const pageGross = await oeffne(browser, htmlGross, 390, 844)
      const gross = await pageGross.evaluate((satz) => {
        const section = document.querySelector('[data-destination-essentials]')
        const shell = document.querySelector('[data-essentials-shell]')
        const text = section?.textContent || ''
        return {
          fontSize: Number.parseFloat(getComputedStyle(document.documentElement).fontSize),
          overflow: shell ? shell.scrollWidth > shell.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth + 1 : true,
          satz: text.includes(satz),
        }
      }, EIN_SATZ)
      if (gross.fontSize < 28 || gross.overflow || !gross.satz) throw new Error(`${art} 32px: ${JSON.stringify(gross)}`)
      protokoll[`${art}-root32`] = gross
      await pageGross.close()

      const pageReentry = await oeffne(browser, htmlReentry, 320, 720)
      const reentry = await pageReentry.evaluate(() => {
        const text = document.querySelector('[data-destination-essentials]')?.textContent || ''
        return {
          laender: [...document.querySelectorAll('[data-destination-country]')].map((el) => el.getAttribute('data-destination-country')),
          kambodscha: text.includes('Siem Reap') || text.includes('Kambodscha'),
          hinweis: text.includes('Hinweis Siem Reap'),
          overflow: document.documentElement.scrollWidth > innerWidth + 1,
        }
      })
      if (reentry.laender.join() !== 'TH,KH' || !reentry.kambodscha || !reentry.hinweis || reentry.overflow) {
        throw new Error(`${art} Wiedereinreise: ${JSON.stringify(reentry)}`)
      }
      protokoll[`${art}-reentry`] = reentry
      await pageReentry.close()
    } finally {
      await browser.close()
    }
  }

  writeFileSync(join(ARTIFACTS, 'mounted-report.json'), `${JSON.stringify(protokoll, null, 2)}\n`)
  console.log(JSON.stringify({ ok: true, artifacts: ARTIFACTS }, null, 2))
}

void main()
