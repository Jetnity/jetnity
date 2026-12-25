import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'
import { chromium, type Browser, type Page } from 'playwright'

import { bundeln, dokument, projektCss } from '@/lib/ui/workspace-niveau-1/bundle'
import { aufenthaltFixture } from '@/lib/trips/aufenthalt-fixture'
import { reiseLesen } from '@/lib/trips/schema'
import { konturGegenPfeilMessen } from './kontur'

const SPEICHER = 'jetnity:reise:v3'
let server: Server
let origin: string
let browser: Browser

function testreise() {
  const reise = aufenthaltFixture()
  reise.budgetAmount = 800
  reise.revision = 7
  reise.days[0]!.items[0]!.title = 'QA Nachtfähre'
  const gelesen = reiseLesen(reise)
  assert.ok(gelesen)
  return gelesen
}

before(async () => {
  const [css, js] = await Promise.all([projektCss(), bundeln(false)])
  const html = dokument(css, js)
  server = createServer((req, res) => {
    const pfad = new URL(req.url ?? '/', 'http://127.0.0.1').pathname
    if (pfad.startsWith('/api/')) {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ photo: null, grund: 'kein-foto' }))
    } else if (/^\/(images|brand)\//.test(pfad)) {
      try { res.end(readFileSync(join(process.cwd(), 'public', pfad))) }
      catch { res.writeHead(404); res.end() }
    } else {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      res.end(html)
    }
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  const args = ['--no-sandbox', '--disable-dev-shm-usage']
  try { browser = await chromium.launch({ args }) }
  catch (fehler) {
    if (!(fehler instanceof Error) || !fehler.message.includes("Executable doesn't exist")) throw fehler
    browser = await chromium.launch({ channel: 'chrome', args })
  }
}, { timeout: 60_000 })

after(async () => {
  await browser?.close()
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()))
})

async function workspaceOeffnen(optionen: {
  breite: number
  hoehe: number
  schrift: string
  thema?: 'light' | 'dark'
  ansicht?: string
}) {
  const reise = testreise()
  const context = await browser.newContext({
    viewport: { width: optionen.breite, height: optionen.hoehe },
    locale: 'de-CH',
  })
  const fremd: string[] = []
  await context.route('**/*', (route) => {
    const host = new URL(route.request().url()).hostname
    if (host !== '127.0.0.1' && host !== 'localhost') {
      fremd.push(route.request().url())
      return route.abort()
    }
    return route.continue()
  })
  await context.addInitScript(({ trip, thema, schrift }) => {
    localStorage.setItem('jetnity:reise:v3', JSON.stringify(trip))
    localStorage.setItem('jetnity:workspace-theme:v1', thema)
    const setzen = () => { if (document.documentElement) document.documentElement.style.fontSize = schrift }
    setzen()
    document.addEventListener('DOMContentLoaded', setzen)
  }, { trip: reise, thema: optionen.thema ?? 'light', schrift: optionen.schrift })
  const page = await context.newPage()
  await page.goto(`${origin}/reisen/trip-white-mint?ansicht=${optionen.ansicht ?? 'uebersicht'}`)
  await page.locator('.workspace-page').waitFor()
  await page.evaluate((schrift) => { document.documentElement.style.fontSize = schrift }, optionen.schrift)
  await page.locator('[data-workspace-kosten]').waitFor()
  await page.locator('[data-workspace-kosten] details').evaluateAll((els) => {
    els.forEach((el) => { (el as HTMLDetailsElement).open = true })
  })
  return { context, page, reise, fremd }
}

async function pfeilSichtbarMachen(page: Page) {
  await page.evaluate(() => window.scrollTo({ top: Math.max(window.innerHeight + 40, 900), behavior: 'instant' }))
  await page.locator('[data-back-to-top]').waitFor({ state: 'attached' })
  await page.waitForFunction(() => {
    const knopf = document.querySelector('[data-back-to-top]')
    if (!(knopf instanceof HTMLElement)) return false
    const stil = getComputedStyle(knopf)
    return stil.visibility !== 'hidden' && Number(stil.opacity) > 0.9
  })
}

async function kontrolleUeberPfeilLegen(page: Page, selector: string) {
  const ziel = page.locator(selector).first()
  await ziel.waitFor()
  for (let i = 0; i < 30; i += 1) {
    const lage = await ziel.evaluate((el) => {
      const knopf = document.querySelector('[data-back-to-top]')
      if (!(knopf instanceof HTMLElement)) return null
      const kr = knopf.getBoundingClientRect()
      const r = el.getBoundingClientRect()
      return { top: r.top, bottom: r.bottom, right: r.right, kTop: kr.top, kBottom: kr.bottom, kLeft: kr.left }
    })
    assert.ok(lage)
    if (lage.bottom > lage.kTop + 10 && lage.top < lage.kBottom - 10 && lage.right > lage.kLeft) break
    await page.evaluate((delta) => window.scrollBy({ top: delta, behavior: 'instant' }), lage.bottom - (lage.kBottom - 12))
  }
  return ziel
}

async function fokusSichtbar(page: Page, selector: string) {
  const ziel = page.locator(selector).first()
  await ziel.evaluate((el) => (el as HTMLElement).focus({ preventScroll: true, focusVisible: true } as FocusOptions))
  return ziel
}

async function konturBeruhigt(page: Page) {
  await page.waitForFunction(() => {
    const aktiv = document.activeElement
    if (!(aktiv instanceof HTMLElement) || typeof aktiv.getAnimations !== 'function') return true
    return aktiv.getAnimations().every((animation) => animation.playState !== 'running')
  })
}

async function gastStand(page: Page) {
  return page.evaluate((key) => {
    const roh = localStorage.getItem(key)
    return { roh, bytes: roh ? new TextEncoder().encode(roh).length : 0, revision: roh ? JSON.parse(roh).revision : null }
  }, SPEICHER)
}

describe('Nach oben: Fokuskontur im Arbeitsbereich', () => {
  test('A/F1: kollidierende Kostenkontrolle behält die volle Kontur', { timeout: 60_000 }, async () => {
    const { context, page } = await workspaceOeffnen({ breite: 1280, hoehe: 680, schrift: '32px', thema: 'light' })
    try {
      await pfeilSichtbarMachen(page)
      const ziel = await kontrolleUeberPfeilLegen(page, '[data-routenkarten] li:last-child button')
      const vorher = await ziel.evaluate((el) => {
        const r = el.getBoundingClientRect()
        return { x: r.x, y: r.y, w: r.width, h: r.height }
      })
      await fokusSichtbar(page, '[data-routenkarten] li:last-child button')
      const sofort = await page.evaluate(() => {
        const knopf = document.querySelector('[data-back-to-top]')
        return knopf instanceof HTMLElement ? { opacity: Number(getComputedStyle(knopf).opacity), visibility: getComputedStyle(knopf).visibility } : null
      })
      assert.ok(sofort)
      assert.equal(sofort.visibility, 'hidden')
      assert.equal(sofort.opacity, 0)
      await konturBeruhigt(page)
      const messung = await page.evaluate(konturGegenPfeilMessen)
      const nachher = await ziel.evaluate((el) => {
        const r = el.getBoundingClientRect()
        return { x: r.x, y: r.y, w: r.width, h: r.height, aktiv: document.activeElement === el }
      })
      assert.equal(nachher.aktiv, true)
      assert.match(messung.aktivText, /Zagreb/)
      assert.deepEqual({ x: nachher.x, y: nachher.y, w: nachher.w, h: nachher.h }, vorher)
      assert.ok(messung.extra >= 4, JSON.stringify(messung))
      assert.equal(messung.trefferPfeil, 0, JSON.stringify(messung))
      assert.ok(messung.punkteGeprueft > 20, JSON.stringify(messung))
      assert.equal(messung.pfeilSichtbar, false)
    } finally {
      await context.close()
    }
  })

  test('A: Mobilität-Kontrolle behält die volle Kontur', { timeout: 60_000 }, async () => {
    const { context, page } = await workspaceOeffnen({ breite: 1280, hoehe: 680, schrift: '32px', thema: 'dark' })
    try {
      await pfeilSichtbarMachen(page)
      await kontrolleUeberPfeilLegen(page, 'button:has-text("Organisieren")')
      await fokusSichtbar(page, 'button:has-text("Organisieren")')
      await konturBeruhigt(page)
      const messung = await page.evaluate(konturGegenPfeilMessen)
      assert.match(messung.aktivText, /Organisieren/)
      assert.ok(messung.extra >= 4, JSON.stringify(messung))
      assert.equal(messung.trefferPfeil, 0, JSON.stringify(messung))
      assert.equal(await page.evaluate(() => document.activeElement?.textContent?.includes('Organisieren')), true)
    } finally {
      await context.close()
    }
  })

  test('B: nur der äussere Ring kollidiert, die Elementbox bleibt frei', { timeout: 60_000 }, async () => {
    const { context, page } = await workspaceOeffnen({ breite: 1280, hoehe: 680, schrift: '32px' })
    try {
      await pfeilSichtbarMachen(page)
      await page.evaluate(() => {
        const knopf = document.querySelector('[data-back-to-top]')
        const seite = document.querySelector('.workspace-page')
        if (!(knopf instanceof HTMLElement) || !(seite instanceof HTMLElement)) return
        const kr = knopf.getBoundingClientRect()
        const probe = document.createElement('button')
        probe.type = 'button'
        probe.id = 'fokus-ring-probe'
        probe.textContent = 'TEST Ring'
        probe.style.cssText = `position:fixed;left:${Math.round(kr.left - 42)}px;top:${Math.round(kr.top + 16)}px;width:40px;height:40px;z-index:1;`
        seite.appendChild(probe)
      })
      const ziel = page.locator('#fokus-ring-probe')
      await ziel.evaluate((el) => (el as HTMLElement).focus({ preventScroll: true, focusVisible: true } as FocusOptions))
      await konturBeruhigt(page)
      const vor = await ziel.evaluate((el) => {
        const knopf = document.querySelector('[data-back-to-top]')
        const kr = knopf!.getBoundingClientRect()
        const r = el.getBoundingClientRect()
        const stil = getComputedStyle(el)
        const extra = (stil.outlineStyle !== 'none' ? (parseFloat(stil.outlineWidth) || 0) + (parseFloat(stil.outlineOffset) || 0) : 0)
        return {
          extra,
          boxFrei: r.right + 0.5 < kr.left,
          ringTrifft: r.right + extra > kr.left && r.bottom + extra > kr.top && r.top - extra < kr.bottom,
          right: r.right,
          kLeft: kr.left,
        }
      })
      const messung = await page.evaluate(konturGegenPfeilMessen)
      assert.equal(await ziel.evaluate((el) => document.activeElement === el), true)
      assert.ok(vor.extra >= 4, JSON.stringify(vor))
      assert.equal(vor.boxFrei, true, JSON.stringify(vor))
      assert.equal(vor.ringTrifft, true, JSON.stringify(vor))
      assert.equal(messung.pfeilSichtbar, false, JSON.stringify({ messung, vor }))
      assert.equal(messung.trefferPfeil, 0, JSON.stringify({ messung, vor }))
      await page.evaluate(() => document.getElementById('fokus-ring-probe')?.remove())
    } finally {
      await context.close()
    }
  })

  test('B/halo: nur der wachsende Light-Halo kollidiert, die Elementbox bleibt frei', { timeout: 60_000 }, async () => {
    const { context, page } = await workspaceOeffnen({ breite: 1280, hoehe: 680, schrift: '32px', thema: 'light' })
    try {
      await pfeilSichtbarMachen(page)
      await page.evaluate(() => {
        const knopf = document.querySelector('[data-back-to-top]')
        const seite = document.querySelector('.workspace-page')
        if (!(knopf instanceof HTMLElement) || !(seite instanceof HTMLElement)) return
        const kr = knopf.getBoundingClientRect()
        const probe = document.createElement('button')
        probe.type = 'button'
        probe.id = 'fokus-halo-probe'
        probe.textContent = 'TEST Halo'
        probe.style.cssText = `position:fixed;left:${Math.round(kr.left - 43)}px;top:${Math.round(kr.top + 16)}px;width:40px;height:40px;z-index:1;outline:none;`
        seite.appendChild(probe)
      })
      const ziel = page.locator('#fokus-halo-probe')
      await ziel.evaluate((el) => {
        const knoten = el as HTMLElement
        knoten.style.setProperty('outline', 'none', 'important')
        knoten.focus({ preventScroll: true, focusVisible: true } as FocusOptions)
      })
      const sofort = await ziel.evaluate((el) => {
        const knopf = document.querySelector('[data-back-to-top]')
        const kr = knopf!.getBoundingClientRect()
        const r = el.getBoundingClientRect()
        return {
          boxFrei: r.right + 0.5 < kr.left,
          aktiv: document.activeElement === el,
        }
      })
      assert.equal(sofort.aktiv, true)
      assert.equal(sofort.boxFrei, true, JSON.stringify(sofort))
      await konturBeruhigt(page)
      const nachher = await ziel.evaluate((el) => {
        const knopf = document.querySelector('[data-back-to-top]')
        const kr = knopf!.getBoundingClientRect()
        const r = el.getBoundingClientRect()
        const stil = getComputedStyle(el)
        return {
          extraSchatten: stil.boxShadow,
          boxFrei: r.right + 0.5 < kr.left,
          aktiv: document.activeElement === el,
          pfeilWeg: knopf instanceof HTMLElement && getComputedStyle(knopf).visibility === 'hidden' && Number(getComputedStyle(knopf).opacity) === 0,
          transition: knopf instanceof HTMLElement ? getComputedStyle(knopf).transition : '',
        }
      })
      const messung = await page.evaluate(konturGegenPfeilMessen)
      assert.equal(nachher.aktiv, true)
      assert.equal(nachher.boxFrei, true, JSON.stringify(nachher))
      assert.ok(messung.extra >= 4, JSON.stringify({ messung, nachher }))
      assert.equal(nachher.pfeilWeg, true, JSON.stringify({ messung, nachher }))
      assert.equal(nachher.transition, 'none')
      assert.equal(messung.trefferPfeil, 0, JSON.stringify({ messung, nachher }))
      assert.equal(messung.ringNurUeberdeckt, true, JSON.stringify({ messung, nachher }))
      await page.evaluate(() => document.getElementById('fokus-halo-probe')?.remove())
    } finally {
      await context.close()
    }
  })

  test('C: fremder Fokus ohne Kollision lässt den Pfeil stehen', { timeout: 60_000 }, async () => {
    const { context, page } = await workspaceOeffnen({ breite: 1280, hoehe: 960, schrift: '16px' })
    try {
      await pfeilSichtbarMachen(page)
      const freiName = await page.evaluate(() => {
        const knopf = document.querySelector('[data-back-to-top]')
        if (!(knopf instanceof HTMLElement)) return null
        const kr = knopf.getBoundingClientRect()
        const kandidaten = [...document.querySelectorAll<HTMLElement>('.workspace-page button, .workspace-page a, .workspace-page summary')]
        for (const el of kandidaten) {
          if (el === knopf || knopf.contains(el)) continue
          const r = el.getBoundingClientRect()
          if (r.width < 8 || r.height < 8) continue
          if (r.bottom < kr.top - 12 || r.right < kr.left - 12) {
            return (el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 60)
          }
        }
        return null
      })
      assert.ok(freiName)
      const frei = page.locator('.workspace-page button, .workspace-page a, .workspace-page summary').filter({ hasText: freiName.split('\n')[0] ?? freiName }).first()
      await frei.evaluate((el) => (el as HTMLElement).focus({ preventScroll: true, focusVisible: true } as FocusOptions))
      await konturBeruhigt(page)
      const messung = await page.evaluate(konturGegenPfeilMessen)
      const lage = await page.evaluate(() => {
        const knopf = document.querySelector('[data-back-to-top]')
        const aktiv = document.activeElement
        if (!(knopf instanceof HTMLElement) || !(aktiv instanceof HTMLElement)) return null
        const kr = knopf.getBoundingClientRect()
        const ar = aktiv.getBoundingClientRect()
        return {
          sichtbar: getComputedStyle(knopf).visibility !== 'hidden' && Number(getComputedStyle(knopf).opacity) > 0.9,
          tabIndex: knopf.tabIndex,
          inert: knopf.inert,
          fern: ar.bottom < kr.top - 8 || ar.right < kr.left - 8,
        }
      })
      assert.ok(lage)
      assert.equal(lage.fern, true)
      assert.equal(lage.sichtbar, true)
      assert.equal(lage.tabIndex, 0)
      assert.equal(lage.inert, false)
      assert.equal(messung.trefferPfeil, 0)
    } finally {
      await context.close()
    }
  })

  test('D: der Pfeil selbst bleibt fokussierbar und bedienbar', { timeout: 60_000 }, async () => {
    const { context, page } = await workspaceOeffnen({ breite: 1280, hoehe: 960, schrift: '16px' })
    try {
      await pfeilSichtbarMachen(page)
      const vorher = await page.evaluate(() => window.scrollY)
      assert.ok(vorher > 0)
      await page.locator('[data-back-to-top]').evaluate((el) => (el as HTMLElement).focus({ preventScroll: true, focusVisible: true } as FocusOptions))
      const zustand = await page.evaluate(() => {
        const knopf = document.querySelector('[data-back-to-top]')
        return {
          aktiv: document.activeElement === knopf,
          sichtbar: knopf instanceof HTMLElement && getComputedStyle(knopf).visibility !== 'hidden' && Number(getComputedStyle(knopf).opacity) > 0.9,
          inert: knopf instanceof HTMLButtonElement ? knopf.inert : true,
        }
      })
      assert.equal(zustand.aktiv, true)
      assert.equal(zustand.sichtbar, true)
      assert.equal(zustand.inert, false)
      await page.keyboard.press('Enter')
      await page.waitForFunction(() => window.scrollY === 0)
      await pfeilSichtbarMachen(page)
      await page.locator('[data-back-to-top]').evaluate((el) => (el as HTMLElement).focus({ preventScroll: true, focusVisible: true } as FocusOptions))
      await page.keyboard.press(' ')
      await page.waitForFunction(() => window.scrollY === 0)
    } finally {
      await context.close()
    }
  })

  test('E: Tab und Shift-Tab erzeugen keine Fokusfalle', { timeout: 60_000 }, async () => {
    const { context, page } = await workspaceOeffnen({ breite: 1280, hoehe: 960, schrift: '16px' })
    try {
      await pfeilSichtbarMachen(page)
      await page.locator('.workspace-page button').first().evaluate((el) => (el as HTMLElement).focus({ preventScroll: true, focusVisible: true } as FocusOptions))
      const gesehen = new Set<string>()
      for (let i = 0; i < 12; i += 1) {
        await page.keyboard.press('Tab')
        const marke = await page.evaluate(() => {
          const aktiv = document.activeElement
          return `${aktiv?.tagName}:${(aktiv as HTMLElement | null)?.innerText?.slice(0, 40) ?? ''}:${(aktiv as HTMLElement | null)?.getAttribute('aria-label') ?? ''}`
        })
        gesehen.add(marke)
      }
      for (let i = 0; i < 6; i += 1) await page.keyboard.press('Shift+Tab')
      const danach = await page.evaluate(() => {
        const knopf = document.querySelector('[data-back-to-top]')
        return {
          aktiv: document.activeElement?.tagName ?? '',
          pfeilDauerhaftWeg: knopf instanceof HTMLElement && knopf.inert && getComputedStyle(knopf).visibility === 'hidden' && window.scrollY > 800,
        }
      })
      assert.ok(gesehen.size >= 4, [...gesehen].join(' | '))
      assert.notEqual(danach.aktiv, '')
      assert.equal(danach.pfeilDauerhaftWeg, false)
    } finally {
      await context.close()
    }
  })

  test('F: Scroll, Resize und Schriftwechsel bei stehendem Fokus ohne Flattern', { timeout: 60_000 }, async () => {
    const { context, page } = await workspaceOeffnen({ breite: 1280, hoehe: 680, schrift: '32px' })
    try {
      await pfeilSichtbarMachen(page)
      await kontrolleUeberPfeilLegen(page, '[data-routenkarten] li:last-child button')
      await fokusSichtbar(page, '[data-routenkarten] li:last-child button')
      const flatter = async () => {
        const werte: boolean[] = []
        for (let i = 0; i < 6; i += 1) {
          werte.push(await page.evaluate(() => {
            const knopf = document.querySelector('[data-back-to-top]')
            return knopf instanceof HTMLElement && getComputedStyle(knopf).visibility !== 'hidden' && Number(getComputedStyle(knopf).opacity) > 0.5
          }))
          await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(null))))
        }
        return werte
      }
      const nachFokus = await flatter()
      assert.deepEqual(nachFokus, [false, false, false, false, false, false])
      await page.evaluate(() => window.scrollBy({ top: 24, behavior: 'instant' }))
      const nachScroll = await page.evaluate(konturGegenPfeilMessen)
      assert.equal(nachScroll.trefferPfeil, 0, JSON.stringify(nachScroll))
      await page.setViewportSize({ width: 1280, height: 700 })
      const nachResize = await page.evaluate(konturGegenPfeilMessen)
      assert.equal(nachResize.trefferPfeil, 0, JSON.stringify(nachResize))
      await page.evaluate(() => { document.documentElement.style.fontSize = '16px' })
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(null))))
      const nachSchrift = await page.evaluate(() => document.activeElement?.className ?? '')
      assert.match(await page.evaluate(() => document.activeElement?.textContent ?? ''), /Zagreb/)
      await konturBeruhigt(page)
      const nachSchriftMessung = await page.evaluate(konturGegenPfeilMessen)
      assert.equal(nachSchriftMessung.trefferPfeil, 0, JSON.stringify(nachSchriftMessung))
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
      await pfeilSichtbarMachen(page)
      const wieder = await page.evaluate(() => {
        const knopf = document.querySelector('[data-back-to-top]')
        return knopf instanceof HTMLElement && !knopf.inert
      })
      assert.equal(wieder, true)
    } finally {
      await context.close()
    }
  })

  test('G: entferntes Ziel, BODY und fehlende Messung bleiben kontrolliert', { timeout: 60_000 }, async () => {
    const { context, page } = await workspaceOeffnen({ breite: 1280, hoehe: 960, schrift: '16px' })
    const fehler: string[] = []
    page.on('pageerror', (error) => fehler.push(error.message))
    try {
      await pfeilSichtbarMachen(page)
      await fokusSichtbar(page, '[data-routenkarten] li:last-child button')
      await page.evaluate(() => {
        const aktiv = document.activeElement
        aktiv?.parentElement?.removeChild(aktiv)
      })
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(null))))
      const nachEntfernen = await page.evaluate(() => document.activeElement?.tagName ?? '')
      assert.notEqual(nachEntfernen, '')
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
      const nachBody = await page.evaluate(() => document.activeElement === document.body || document.activeElement === document.documentElement)
      assert.equal(nachBody, true)
      await page.evaluate(() => {
        const knopf = document.querySelector('[data-back-to-top]')
        if (knopf instanceof HTMLElement) knopf.style.setProperty('display', 'none')
      })
      await page.locator('[data-routenkarten] li:last-child button').first().evaluate((el) => (el as HTMLElement).focus({ preventScroll: true, focusVisible: true } as FocusOptions)).catch(() => {})
      assert.deepEqual(fehler, [])
    } finally {
      await context.close()
    }
  })

  test('H: Modal, Eingabe und mobile Navigation behalten ihre Sperren', { timeout: 60_000 }, async () => {
    const desktop = await workspaceOeffnen({ breite: 1280, hoehe: 960, schrift: '16px' })
    try {
      await pfeilSichtbarMachen(desktop.page)
      await desktop.page.evaluate(() => {
        const dialog = document.createElement('dialog')
        dialog.setAttribute('open', '')
        dialog.textContent = 'TEST Dialog'
        document.body.appendChild(dialog)
      })
      await desktop.page.waitForFunction(() => {
        const knopf = document.querySelector('[data-back-to-top]')
        return knopf instanceof HTMLElement && (knopf.inert || getComputedStyle(knopf).visibility === 'hidden')
      })
      await desktop.page.evaluate(() => document.querySelector('dialog')?.remove())
      await desktop.page.evaluate(() => {
        const feld = document.createElement('input')
        feld.type = 'text'
        feld.setAttribute('aria-label', 'TEST Eingabe')
        document.body.appendChild(feld)
        feld.focus()
      })
      await desktop.page.waitForFunction(() => {
        const knopf = document.querySelector('[data-back-to-top]')
        return knopf instanceof HTMLElement && (knopf.inert || getComputedStyle(knopf).visibility === 'hidden')
      })
    } finally {
      await desktop.context.close()
    }

    const mobil = await workspaceOeffnen({ breite: 390, hoehe: 844, schrift: '16px' })
    try {
      await mobil.page.evaluate(() => window.scrollTo({ top: 200, behavior: 'instant' }))
      await mobil.page.mouse.wheel(0, -80)
      const nav = await mobil.page.evaluate(() => {
        const leiste = document.querySelector('[data-shell-nav="bottom"]')
        const knopf = document.querySelector('[data-back-to-top]')
        if (!(leiste instanceof HTMLElement) || !(knopf instanceof HTMLElement)) return null
        const nr = leiste.getBoundingClientRect()
        const kr = knopf.getBoundingClientRect()
        const sichtbar = getComputedStyle(knopf).visibility !== 'hidden' && Number(getComputedStyle(knopf).opacity) > 0.05
        return {
          navFixed: getComputedStyle(leiste).position === 'fixed',
          ueberdecktNav: sichtbar && !(kr.bottom <= nr.top || kr.top >= nr.bottom || kr.right <= nr.left || kr.left >= nr.right),
        }
      })
      assert.ok(nav)
      assert.equal(nav.navFixed, true)
      assert.equal(nav.ueberdecktNav, false)
    } finally {
      await mobil.context.close()
    }
  })

  test('A/mobil: sichtbarer Pfeil überdeckt die Kostenkontur bei 390 px nicht', { timeout: 60_000 }, async () => {
    const { context, page } = await workspaceOeffnen({ breite: 390, hoehe: 844, schrift: '16px', thema: 'light' })
    try {
      await page.evaluate(() => new Promise<void>((resolve) => {
        const ziel = Math.max(window.innerHeight + 240, 1200)
        const fertig = () => {
          window.removeEventListener('scroll', fertig)
          resolve()
        }
        window.addEventListener('scroll', fertig, { passive: true })
        window.scrollTo({ top: ziel, behavior: 'instant' })
      }))
      await page.waitForFunction(() => window.scrollY > window.innerHeight)
      await page.evaluate(() => new Promise<void>((resolve) => {
        const fertig = () => {
          window.removeEventListener('scroll', fertig)
          resolve()
        }
        window.addEventListener('scroll', fertig, { passive: true })
        window.scrollBy({ top: -80, behavior: 'instant' })
      }))
      await page.waitForFunction(() => {
        const knopf = document.querySelector('[data-back-to-top]')
        return knopf instanceof HTMLElement && getComputedStyle(knopf).visibility !== 'hidden' && Number(getComputedStyle(knopf).opacity) > 0.9
      })
      const ziel = await kontrolleUeberPfeilLegen(page, '[data-routenkarten] li:last-child button')
      const vorher = await ziel.evaluate((el) => {
        const knopf = document.querySelector('[data-back-to-top]')
        if (!(knopf instanceof HTMLElement)) return null
        const kr = knopf.getBoundingClientRect()
        const r = el.getBoundingClientRect()
        return {
          pfeilSichtbar: getComputedStyle(knopf).visibility !== 'hidden' && Number(getComputedStyle(knopf).opacity) > 0.05,
          schnitt: !(r.right < kr.left || r.left > kr.right || r.bottom < kr.top || r.top > kr.bottom),
        }
      })
      assert.ok(vorher)
      assert.equal(vorher.schnitt, true, JSON.stringify(vorher))
      await ziel.evaluate((el) => (el as HTMLElement).focus({ preventScroll: true, focusVisible: true } as FocusOptions))
      const sofort = await page.evaluate(() => {
        const knopf = document.querySelector('[data-back-to-top]')
        return knopf instanceof HTMLElement ? {
          opacity: Number(getComputedStyle(knopf).opacity),
          visibility: getComputedStyle(knopf).visibility,
          transition: getComputedStyle(knopf).transition,
        } : null
      })
      assert.ok(sofort)
      assert.equal(sofort.visibility, 'hidden')
      assert.equal(sofort.opacity, 0)
      await konturBeruhigt(page)
      const messung = await page.evaluate(konturGegenPfeilMessen)
      assert.match(messung.aktivText, /Zagreb/)
      assert.equal(messung.trefferPfeil, 0, JSON.stringify(messung))
      assert.equal(await ziel.evaluate((el) => document.activeElement === el), true)
    } finally {
      await context.close()
    }
  })

  for (const thema of ['light', 'dark'] as const) {
    test(`K: Eigenfokuskontur des Pfeils bleibt bei 390 px im Viewport (${thema})`, { timeout: 60_000 }, async () => {
      const { context, page } = await workspaceOeffnen({ breite: 390, hoehe: 780, schrift: '16px', thema })
      try {
        await page.evaluate(() => new Promise<void>((resolve) => {
          const ziel = Math.max(window.innerHeight + 240, 1200)
          const fertig = () => {
            window.removeEventListener('scroll', fertig)
            resolve()
          }
          window.addEventListener('scroll', fertig, { passive: true })
          window.scrollTo({ top: ziel, behavior: 'instant' })
        }))
        await page.waitForFunction(() => window.scrollY > window.innerHeight)
        await page.evaluate(() => new Promise<void>((resolve) => {
          const fertig = () => {
            window.removeEventListener('scroll', fertig)
            resolve()
          }
          window.addEventListener('scroll', fertig, { passive: true })
          window.scrollBy({ top: -80, behavior: 'instant' })
        }))
        await page.waitForFunction(() => {
          const knopf = document.querySelector('[data-back-to-top]')
          return knopf instanceof HTMLElement && getComputedStyle(knopf).visibility !== 'hidden' && Number(getComputedStyle(knopf).opacity) > 0.9
        })
        const vorher = await page.evaluate(() => {
          const knopf = document.querySelector('[data-back-to-top]')
          if (!(knopf instanceof HTMLElement)) return null
          const r = knopf.getBoundingClientRect()
          const stil = getComputedStyle(knopf)
          const treffer = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
          return {
            schrift: getComputedStyle(document.documentElement).fontSize,
            viewport: window.innerWidth,
            sichtbar: stil.visibility !== 'hidden' && Number(stil.opacity) > 0.9 && stil.display !== 'none',
            treffer: Boolean(treffer && (treffer === knopf || knopf.contains(treffer))),
            breite: r.width,
            hoehe: r.height,
            inert: knopf.inert,
            tabIndex: knopf.tabIndex,
          }
        })
        assert.ok(vorher)
        assert.equal(vorher.schrift, '16px')
        assert.equal(vorher.viewport, 390)
        assert.equal(vorher.sichtbar, true, JSON.stringify(vorher))
        assert.equal(vorher.treffer, true, JSON.stringify(vorher))
        assert.ok(vorher.breite >= 44 && vorher.hoehe >= 44, JSON.stringify(vorher))
        assert.equal(vorher.inert, false)
        assert.equal(vorher.tabIndex, 0)
        await page.getByRole('button', { name: 'Reise prüfen', exact: true }).focus()
        let erreicht = false
        for (let i = 0; i < 8; i += 1) {
          await page.keyboard.press('Tab')
          erreicht = await page.evaluate(() => document.activeElement?.hasAttribute('data-back-to-top') === true)
          if (erreicht) break
        }
        assert.equal(erreicht, true)
        await page.waitForFunction(() => {
          const knopf = document.querySelector('[data-back-to-top]')
          if (!(knopf instanceof HTMLElement) || document.activeElement !== knopf || !knopf.matches(':focus-visible')) return false
          const stil = getComputedStyle(knopf)
          return stil.visibility !== 'hidden' && Number(stil.opacity) > 0.9 && stil.outlineStyle !== 'none' && stil.outlineStyle !== 'hidden'
        }, null, { timeout: 1500 })
        const messung = await page.evaluate(() => {
          const knopf = document.querySelector('[data-back-to-top]')
          if (!(knopf instanceof HTMLElement)) return null
          const stil = getComputedStyle(knopf)
          const r = knopf.getBoundingClientRect()
          let extra = 0
          if (stil.outlineStyle && stil.outlineStyle !== 'none' && stil.outlineStyle !== 'hidden') {
            extra = Math.max(extra, (parseFloat(stil.outlineWidth) || 0) + (parseFloat(stil.outlineOffset) || 0))
          }
          if (stil.boxShadow && stil.boxShadow !== 'none') {
            const teile: string[] = []
            let aktuell = ''
            let tiefe = 0
            for (const zeichen of stil.boxShadow) {
              if (zeichen === '(') tiefe += 1
              if (zeichen === ')') tiefe = Math.max(0, tiefe - 1)
              if (zeichen === ',' && tiefe === 0) {
                if (aktuell.trim()) teile.push(aktuell.trim())
                aktuell = ''
                continue
              }
              aktuell += zeichen
            }
            if (aktuell.trim()) teile.push(aktuell.trim())
            for (const teil of teile) {
              if (/\binset\b/.test(teil)) continue
              const pixel = [...teil.matchAll(/(-?\d+(?:\.\d+)?)px/g)].map((m) => Number(m[1]))
              if (pixel.length < 2) continue
              extra = Math.max(extra, Math.abs(pixel[0] ?? 0) + (pixel[2] ?? 0) + (pixel[3] ?? 0), Math.abs(pixel[1] ?? 0) + (pixel[2] ?? 0) + (pixel[3] ?? 0))
            }
          }
          extra = Math.max(0, extra)
          return {
            aktiv: document.activeElement === knopf,
            focusVisible: knopf.matches(':focus-visible'),
            sichtbar: stil.visibility !== 'hidden' && Number(stil.opacity) > 0.9 && stil.display !== 'none',
            inert: knopf.inert,
            breite: r.width,
            hoehe: r.height,
            outlineWidth: stil.outlineWidth,
            outlineOffset: stil.outlineOffset,
            outlineStyle: stil.outlineStyle,
            extra,
            boxRight: r.right,
            kontur: { left: r.left - extra, top: r.top - extra, right: r.right + extra, bottom: r.bottom + extra },
            viewport: { w: window.innerWidth, h: window.innerHeight },
            overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth + 0.5,
          }
        })
        assert.ok(messung)
        assert.equal(messung.aktiv, true, JSON.stringify(messung))
        assert.equal(messung.focusVisible, true, JSON.stringify(messung))
        assert.equal(messung.sichtbar, true, JSON.stringify(messung))
        assert.equal(messung.inert, false, JSON.stringify(messung))
        assert.ok(messung.breite >= 44 && messung.hoehe >= 44, JSON.stringify(messung))
        assert.equal(messung.outlineStyle, 'solid', JSON.stringify(messung))
        assert.ok((parseFloat(messung.outlineWidth) || 0) >= 2, JSON.stringify(messung))
        assert.ok((parseFloat(messung.outlineOffset) || 0) >= 2, JSON.stringify(messung))
        assert.ok(messung.extra >= 4, JSON.stringify(messung))
        assert.ok(messung.kontur.left >= 0, JSON.stringify(messung))
        assert.ok(messung.kontur.top >= 0, JSON.stringify(messung))
        assert.ok(messung.kontur.right <= messung.viewport.w, JSON.stringify(messung))
        assert.ok(messung.kontur.bottom <= messung.viewport.h, JSON.stringify(messung))
        assert.equal(messung.overflowX, false, JSON.stringify(messung))
      } finally {
        await context.close()
      }
    })
  }

  test('K/320: der regulär verborgene Pfeil bleibt bei 320 px aus', { timeout: 60_000 }, async () => {
    const { context, page } = await workspaceOeffnen({ breite: 320, hoehe: 780, schrift: '16px', thema: 'light' })
    try {
      await page.evaluate(() => window.scrollTo({ top: Math.max(window.innerHeight + 240, 1200), behavior: 'instant' }))
      await page.evaluate(() => window.scrollBy({ top: -80, behavior: 'instant' }))
      const stand = await page.evaluate(() => {
        const knopf = document.querySelector('[data-back-to-top]')
        if (!(knopf instanceof HTMLElement)) return null
        const r = knopf.getBoundingClientRect()
        const stil = getComputedStyle(knopf)
        return {
          display: stil.display,
          breite: r.width,
          hoehe: r.height,
          sichtbar: stil.display !== 'none' && stil.visibility !== 'hidden' && Number(stil.opacity) > 0.9 && r.width > 0 && r.height > 0,
        }
      })
      assert.ok(stand)
      assert.equal(stand.display, 'none', JSON.stringify(stand))
      assert.equal(stand.sichtbar, false, JSON.stringify(stand))
      assert.equal(stand.breite, 0, JSON.stringify(stand))
      assert.equal(stand.hoehe, 0, JSON.stringify(stand))
    } finally {
      await context.close()
    }
  })

  test('I: öffentliche Seite behält das bisherige Pfeilverhalten', { timeout: 60_000 }, async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'de-CH' })
    const page = await context.newPage()
    try {
      await page.goto(`${origin}/`)
      await page.locator('[data-back-to-top]').waitFor({ state: 'attached' })
      await page.waitForFunction(() => document.documentElement.scrollHeight > window.innerHeight + 400)
      await page.evaluate(() => window.scrollTo({ top: 1200, behavior: 'instant' }))
      await page.waitForFunction(() => {
        const knopf = document.querySelector('[data-back-to-top]')
        return knopf instanceof HTMLElement && getComputedStyle(knopf).visibility !== 'hidden' && Number(getComputedStyle(knopf).opacity) > 0.9
      })
      const vorher = await page.evaluate(() => {
        const knopf = document.querySelector('[data-back-to-top]')
        return {
          workspace: Boolean(document.querySelector('.workspace-page')),
          sichtbar: knopf instanceof HTMLElement && getComputedStyle(knopf).visibility !== 'hidden',
        }
      })
      assert.equal(vorher.workspace, false)
      assert.equal(vorher.sichtbar, true)
      const frei = page.locator('a, button').first()
      await frei.evaluate((el) => (el as HTMLElement).focus({ preventScroll: true, focusVisible: true } as FocusOptions))
      const nachher = await page.evaluate(() => {
        const knopf = document.querySelector('[data-back-to-top]')
        return knopf instanceof HTMLElement && getComputedStyle(knopf).visibility !== 'hidden' && Number(getComputedStyle(knopf).opacity) > 0.9 && !knopf.inert
      })
      assert.equal(nachher, true)
    } finally {
      await context.close()
    }

    const mobil = await browser.newContext({ viewport: { width: 390, height: 780 }, locale: 'de-CH' })
    const mobilSeite = await mobil.newPage()
    try {
      await mobilSeite.goto(`${origin}/`)
      await mobilSeite.locator('[data-back-to-top]').waitFor({ state: 'attached' })
      await mobilSeite.evaluate(() => { document.documentElement.style.fontSize = '16px' })
      await mobilSeite.waitForFunction(() => document.documentElement.scrollHeight > window.innerHeight + 400)
      await mobilSeite.evaluate(() => new Promise<void>((resolve) => {
        const fertig = () => {
          window.removeEventListener('scroll', fertig)
          resolve()
        }
        window.addEventListener('scroll', fertig, { passive: true })
        window.scrollTo({ top: 1200, behavior: 'instant' })
      }))
      await mobilSeite.waitForFunction(() => window.scrollY > window.innerHeight)
      await mobilSeite.evaluate(() => new Promise<void>((resolve) => {
        const fertig = () => {
          window.removeEventListener('scroll', fertig)
          resolve()
        }
        window.addEventListener('scroll', fertig, { passive: true })
        window.scrollBy({ top: -80, behavior: 'instant' })
      }))
      await mobilSeite.waitForFunction(() => {
        const knopf = document.querySelector('[data-back-to-top]')
        return knopf instanceof HTMLElement && getComputedStyle(knopf).visibility !== 'hidden' && Number(getComputedStyle(knopf).opacity) > 0.9
      })
      const lage = await mobilSeite.evaluate(() => {
        const knopf = document.querySelector('[data-back-to-top]')
        if (!(knopf instanceof HTMLElement)) return null
        const r = knopf.getBoundingClientRect()
        return {
          workspace: Boolean(document.querySelector('.workspace-page')),
          rightCss: getComputedStyle(knopf).right,
          right: r.right,
          viewport: window.innerWidth,
        }
      })
      assert.ok(lage)
      assert.equal(lage.workspace, false)
      assert.equal(lage.viewport, 390)
      assert.equal(lage.rightCss, '4px')
      assert.equal(lage.right, 386)
    } finally {
      await mobil.close()
    }
  })

  test('J: Fokus und Scroll ändern keine Gastbytes und lösen keine Fremdnetze aus', { timeout: 60_000 }, async () => {
    const { context, page, reise, fremd } = await workspaceOeffnen({ breite: 1280, hoehe: 680, schrift: '32px' })
    try {
      const vorher = await gastStand(page)
      await pfeilSichtbarMachen(page)
      await kontrolleUeberPfeilLegen(page, '[data-routenkarten] li:last-child button')
      await fokusSichtbar(page, '[data-routenkarten] li:last-child button')
      await page.evaluate(() => window.scrollBy({ top: 16, behavior: 'instant' }))
      const nachher = await gastStand(page)
      assert.equal(nachher.roh, vorher.roh)
      assert.equal(nachher.bytes, vorher.bytes)
      assert.equal(nachher.revision, reise.revision)
      assert.deepEqual(fremd, [])
    } finally {
      await context.close()
    }
  })
})
