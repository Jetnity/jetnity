// Lokaler Production-Build ohne öffentliche Backendkonfiguration:
// node scripts/gast-einstiege/hinweis.mjs http://127.0.0.1:3000 BILDORDNER
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

// Wird im Browser am echten Button gemessen, auch während der gehaltenen RSC-Antwort.
export function messen(button) {
  const doc = button.ownerDocument
  const view = doc.defaultView
  const style = view.getComputedStyle(button)
  const rect = button.getBoundingClientRect()
  const zeilen = {}
  const walker = doc.createTreeWalker(button, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const node = walker.currentNode
    for (const match of node.textContent.matchAll(/\S+/gu)) {
      const range = doc.createRange()
      range.setStart(node, match.index)
      range.setEnd(node, match.index + match[0].length)
      zeilen[match[0]] = new Set(Array.from(range.getClientRects(), r => r.top)).size
    }
  }
  let panel = button
  while (panel.parentElement && view.getComputedStyle(panel).backgroundColor === 'rgba(0, 0, 0, 0)') panel = panel.parentElement
  const hintergrund = view.getComputedStyle(panel).backgroundColor
  function luminanz(rgb) {
    const kanal = rgb.match(/[\d.]+/g).slice(0, 3).map(n => Number(n) / 255)
      .map(n => n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)
    return kanal[0] * 0.2126 + kanal[1] * 0.7152 + kanal[2] * 0.0722
  }
  const luminanzen = [luminanz(style.color), luminanz(hintergrund)].sort((a, b) => a - b)
  return {
    text: button.textContent.trim(), zeilen, breite: rect.width, hoehe: rect.height,
    thema: button.closest('[data-workspace-theme]')?.getAttribute('data-workspace-theme'),
    viewport: view.innerWidth, schrift: style.fontSize, ueberlauf: doc.documentElement.scrollWidth - view.innerWidth,
    inhaltUeberlauf: button.scrollWidth - button.clientWidth, farbe: style.color, hintergrund,
    kontrast: (luminanzen[1] + 0.05) / (luminanzen[0] + 0.05),
    fokus: doc.activeElement === button, sichtbar: button.matches(':focus-visible') && style.outlineStyle !== 'none',
    gesperrt: button.disabled || button.getAttribute('aria-disabled') === 'true', scroll: view.scrollY,
  }
}

export function wortpruefung(stand, solltext) {
  return stand.text === solltext && Object.keys(stand.zeilen).join(' ') === solltext
    && Object.values(stand.zeilen).every(zeilen => zeilen === 1)
    && stand.viewport === 320 && stand.schrift === '32px' && stand.ueberlauf === 0
    && stand.inhaltUeberlauf <= 0 && stand.breite >= 44 && stand.hoehe >= 44 && stand.kontrast >= 4.5
}

async function pruefen(browser, basis, ziel, pfad, thema, weiter) {
  const kontext = await browser.newContext({ viewport: { width: 320, height: 1000 }, serviceWorkers: 'block' })
  const seite = await kontext.newPage()
  let anfragen = 0
  let freigeben
  const tor = new Promise(resolve => { freigeben = resolve })
  let halten = false
  try {
    await kontext.addInitScript(t => localStorage.setItem('jetnity:workspace-theme:v1', t), thema)
    await kontext.route('**/*', async route => {
      const req = route.request()
      const url = new URL(req.url())
      if (url.origin !== basis.origin || !['GET', 'HEAD'].includes(req.method())) return route.abort()
      if (halten && url.pathname === pfad && req.headers().rsc === '1' && !req.headers()['next-router-prefetch']) {
        anfragen++
        await tor
      }
      await route.continue()
    })
    await seite.goto(new URL(pfad, basis).href)
    await seite.addStyleTag({ content: 'html { font-size: 200% !important }' })
    const knopf = seite.getByRole('button', { name: /^(Erneut prüfen|Wird geprüft …)$/ })
    await knopf.waitFor()
    if (pfad === '/planen') {
      await seite.getByRole('spinbutton', { name: /Gesamtbudget/ }).fill('480')
      await seite.getByRole('button', { name: /^Abreise:/ }).click()
      await seite.keyboard.press('Escape')
    } else {
      await seite.getByRole('heading', { name: 'Reisen auf diesem Gerät' }).click()
      await seite.keyboard.press('Tab')
      assert.ok(await knopf.evaluate(b => b === document.activeElement))
      await seite.keyboard.press('Tab')
    }
    const nachbar = await seite.evaluateHandle(() => document.activeElement)
    await seite.keyboard.press('Shift+Tab')
    // Die Scrollanimation des Tabwechsels ist kein Scrollsprung der Aktualisierung.
    await seite.waitForFunction(() => {
      const b = document.activeElement
      if (b?.textContent.trim() !== 'Erneut prüfen') return false
      const rect = b.getBoundingClientRect()
      return rect.top >= 0 && rect.bottom <= innerHeight
    })
    await seite.evaluate(() => new Promise(resolve => {
      let letztePosition = scrollY
      let ruhigeFrames = 0
      function messen() {
        ruhigeFrames = scrollY === letztePosition ? ruhigeFrames + 1 : 0
        letztePosition = scrollY
        if (ruhigeFrames >= 6) resolve()
        else requestAnimationFrame(messen)
      }
      requestAnimationFrame(messen)
    }))
    const vorher = await knopf.evaluate(messen)
    const id = [pfad.slice(1), thema, weiter ? 'weiter' : 'bleiben'].join('-')
    await seite.screenshot({ path: join(ziel, id + '-bereit.png') })
    halten = true
    await seite.keyboard.press('Enter')
    await seite.getByRole('button', { name: 'Wird geprüft …' }).waitFor()
    const laufend = await knopf.evaluate(messen)
    await seite.screenshot({ path: join(ziel, id + '-laufend.png') })
    for (const taste of ['Enter', 'Space', 'Enter']) await seite.keyboard.press(taste)
    const gehalten = await knopf.evaluate(messen)
    if (weiter) await seite.keyboard.press('Tab')
    const bewusstWeiter = weiter && await nachbar.evaluate(el => el === document.activeElement)
    freigeben()
    await seite.getByRole('button', { name: 'Erneut prüfen' }).waitFor()
    const danach = await knopf.evaluate(messen)
    const nachbarFokussiert = await nachbar.evaluate(el => el === document.activeElement)
    if (!weiter) await seite.keyboard.press('Tab')
    const tabfolge = await nachbar.evaluate(el => el === document.activeElement)
    await seite.keyboard.press('Shift+Tab')
    const rueckweg = await knopf.evaluate(b => b === document.activeElement)
    const daten = pfad === '/reisen' || (await seite.getByRole('spinbutton', { name: /Gesamtbudget/ }).inputValue() === '480'
      && await seite.getByRole('button', { name: 'Reise erstellen' }).isDisabled()
      && await seite.getByRole('combobox').evaluateAll(felder => felder.length >= 2 && felder.every(feld => feld.disabled)))
    return { id, vorher, laufend, gehalten, danach, anfragen,
      w1: vorher.fokus && vorher.sichtbar && laufend.fokus && laufend.sichtbar && laufend.gesperrt && !danach.gesperrt
        && gehalten.fokus && gehalten.sichtbar && gehalten.scroll === vorher.scroll
        && (weiter ? bewusstWeiter && nachbarFokussiert : danach.fokus && danach.sichtbar && vorher.scroll === danach.scroll)
        && anfragen === 1 && tabfolge && rueckweg,
      w2: vorher.thema === thema && laufend.thema === thema
        && wortpruefung(vorher, 'Erneut prüfen') && wortpruefung(laufend, 'Wird geprüft …'),
      daten: daten && await seite.evaluate(() => localStorage.getItem('jetnity:reise:v3') === null) }
  } finally { freigeben(); await kontext.close() }
}

async function main() {
  const basis = new URL(process.argv[2])
  const ziel = process.argv[3]
  if (basis.protocol !== 'http:' || basis.hostname !== '127.0.0.1' || !ziel) throw Error('Lokale Adresse und Belegordner erforderlich.')
  await mkdir(ziel, { recursive: true })
  const browser = await chromium.launch()
  try {
    const faelle = []
    for (const thema of ['light', 'dark']) {
      for (const weiter of [false, true]) faelle.push(await pruefen(browser, basis, ziel, '/planen', thema, weiter))
      faelle.push(await pruefen(browser, basis, ziel, '/reisen', thema, false))
    }
    await writeFile(join(ziel, 'ergebnisse.json'), JSON.stringify({ browser: browser.version(), faelle }, null, 2))
    assert.deepEqual(faelle.filter(f => !f.w1 || !f.w2 || !f.daten).map(f => f.id), [])
  } finally { await browser.close() }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main()
