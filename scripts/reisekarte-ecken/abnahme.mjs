#!/usr/bin/env node
// Lokale Abnahme der Reisekarte: Bildnachweis unten links, Aktionsmenü oben rechts.
// Kein Unsplash-Aufruf, kein gehostetes Supabase, kein Tunnel. Playwright misst die echten Komponenten.

import { createServer } from 'node:http'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as esbuild from 'esbuild'
import { chromium, webkit } from 'playwright'

const hier = dirname(fileURLToPath(import.meta.url))
const repo = join(hier, '../..')
const aus = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : '/tmp/reisekarte-ecken'
const chrome = process.env.CHROME_PFAD ?? '/opt/google/chrome/chrome'
const nur = process.argv.includes('--browser') ? process.argv[process.argv.indexOf('--browser') + 1] : ''
mkdirSync(aus, { recursive: true })

function lauf(befehl, args) {
  return new Promise((resolve, reject) => {
    const kind = spawn(befehl, args, { cwd: repo, stdio: ['ignore', 'pipe', 'pipe'] })
    let fehler = ''
    kind.stderr.on('data', (stück) => { fehler += stück })
    kind.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`${befehl} ${code}\n${fehler}`))))
  })
}

await lauf(join(repo, 'node_modules/.bin/tailwindcss'), ['-i', 'styles/globals.css', '-o', join(aus, 'karte.css')])
await esbuild.build({
  entryPoints: [join(hier, 'harness.tsx')],
  outfile: join(aus, 'harness.js'),
  bundle: true,
  format: 'esm',
  platform: 'browser',
  jsx: 'automatic',
  alias: {
    '@': repo,
    'next/link': join(hier, 'link-ersatz.tsx'),
    'next/navigation': join(hier, 'navigation-ersatz.ts'),
    'next/cache': join(hier, 'cache-ersatz.ts'),
    'server-only': join(hier, 'leer.ts'),
  },
})

const foto = {
  quelle: 'unsplash',
  src: 'https://images.unsplash.com/photo-test?w=1600',
  srcKlein: 'https://images.unsplash.com/photo-test?w=720',
  alt: 'Bergdorf im Schnee',
  fotograf: 'Erika Testbild',
  fotografUrl: 'https://unsplash.com/@erika',
  fotoUrl: 'https://unsplash.com/photos/test',
  plattformUrl: 'https://unsplash.com',
  lizenzUrl: 'https://unsplash.com/license',
}
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)
const seite = `<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <link rel="stylesheet" href="/karte.css" />
  <link rel="stylesheet" href="/bildnachweis.css" />
</head>
<body>
  <div id="root"></div>
  <script>window.process = { env: { NODE_ENV: 'development' } }</script>
  <script>
    const modus = new URLSearchParams(location.search).get('modus') || 'foto'
    const foto = ${JSON.stringify(foto)}
    window.fetch = async (eingabe) => {
      const url = String(eingabe)
      if (url.includes('api.unsplash.com') || url.includes('images.unsplash.com')) {
        return new Response('verboten', { status: 500 })
      }
      if (url.includes('/api/travel-images')) {
        const körper = modus === 'ausfall' ? { photo: null, grund: 'kein-foto' } : { photo: foto }
        return new Response(JSON.stringify(körper), { status: 200, headers: { 'content-type': 'application/json' } })
      }
      return new Response('', { status: 404 })
    }
  </script>
  <script type="module" src="/harness.js"></script>
</body>
</html>`

const dateien = new Map([
  ['/karte.css', { typ: 'text/css', körper: readFileSync(join(aus, 'karte.css')) }],
  ['/bildnachweis.css', { typ: 'text/css', körper: readFileSync(join(repo, 'styles/bildnachweis.css')) }],
  ['/harness.js', { typ: 'text/javascript', körper: readFileSync(join(aus, 'harness.js')) }],
])
const server = createServer((anfrage, antwort) => {
  if (anfrage.url === '/' || anfrage.url?.startsWith('/?')) {
    antwort.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    antwort.end(seite)
    return
  }
  const pfad = anfrage.url?.split('?')[0] ?? ''
  const datei = dateien.get(pfad)
  if (!datei) {
    antwort.writeHead(404)
    antwort.end()
    return
  }
  antwort.writeHead(200, { 'content-type': datei.typ })
  antwort.end(datei.körper)
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const port = server.address().port
const basis = `http://127.0.0.1:${port}/`

const protokolle = []
let fehler = 0
function vermerk(name, ok, detail) {
  protokolle.push(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`)
  if (!ok) fehler += 1
}

async function messen(seite, name) {
  const werte = await seite.evaluate(() => {
    const kasten = (el) => {
      const r = el.getBoundingClientRect()
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }
    }
    const schneidet = (a, b) => {
      const x = Math.min(a.right, b.right) - Math.max(a.left, b.left)
      const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
      return x > 0.5 && y > 0.5
    }
    const nameVon = (el) => {
      if (!el) return 'keins'
      return `${el.tagName}.${String(el.className).slice(0, 80)}`
    }
    const voll = (el) => {
      const r = el.getBoundingClientRect()
      if (r.width < 1 || r.height < 1) return { ok: false, treffer: 'leer' }
      const punkte = [
        [r.left + 3, r.top + 3],
        [r.right - 3, r.top + 3],
        [r.left + 3, r.bottom - 3],
        [r.right - 3, r.bottom - 3],
        [(r.left + r.right) / 2, (r.top + r.bottom) / 2],
      ]
      const daneben = punkte
        .map(([x, y]) => {
          const ziel = document.elementFromPoint(x, y)
          return ziel != null && (ziel === el || el.contains(ziel)) ? '' : `${Math.round(x)},${Math.round(y)} ${nameVon(ziel)}`
        })
        .filter(Boolean)
      return { ok: daneben.length === 0, treffer: daneben.join(' | ') }
    }
    const karte = document.querySelector('article')
    const knopf = document.querySelector('.bildnachweis-knopf')
    const menue = document.querySelector('[data-reisen-menue]')
    const summary = menue?.querySelector('summary')
    const bild = karte?.querySelector('.aspect-\\[2\\.55\\]')
    if (!karte || !knopf || !menue || !summary || !bild) return { fehlt: true }
    const kk = kasten(knopf)
    const sk = kasten(summary)
    const bk = kasten(bild)
    return {
      fehlt: false,
      knopf: kk,
      summary: sk,
      bild: bk,
      karte: kasten(karte),
      schnitt: schneidet(kk, sk),
      knopfSichtbar: voll(knopf),
      summarySichtbar: voll(summary),
      menueKasten: kasten(menue),
      knopfImLink: knopf.closest('a') != null,
      summaryImLink: summary.closest('a') != null,
      ecke: document.querySelector('[data-bildnachweis]')?.getAttribute('data-ecke'),
      linksUnten: kk.left < bk.left + bk.width / 2 && kk.top > bk.top + bk.height / 2,
      rechtsOben: sk.right > bk.left + bk.width / 2 && sk.top < bk.top + bk.height / 2,
    }
  })
  if (werte.fehlt) {
    vermerk(`${name} vorhanden`, false, 'Kartenstruktur fehlt')
    return werte
  }
  vermerk(`${name} Ecke`, werte.ecke === 'unten-links', werte.ecke ?? '')
  vermerk(`${name} gegenüber`, werte.linksUnten && werte.rechtsOben, JSON.stringify({ knopf: werte.knopf, summary: werte.summary, bild: werte.bild }))
  vermerk(`${name} kein Schnitt`, !werte.schnitt)
  const summaryMitte = werte.summarySichtbar.treffer === '' || !werte.summarySichtbar.treffer.includes(`${Math.round((werte.summary.left + werte.summary.right) / 2)}`)
  vermerk(`${name} sichtbar`, werte.knopfSichtbar.ok && summaryMitte, `${werte.knopfSichtbar.treffer} / ${werte.summarySichtbar.treffer}`)
  vermerk(`${name} 44 px`, werte.knopf.width >= 44 && werte.knopf.height >= 44 && werte.summary.width >= 44 && werte.summary.height >= 44, `${werte.knopf.width}×${werte.knopf.height} / ${werte.summary.width}×${werte.summary.height}`)
  vermerk(`${name} nicht verschachtelt`, !werte.knopfImLink && !werte.summaryImLink)
  return werte
}

async function feldPrüfen(seite, name) {
  await seite.locator('.bildnachweis-knopf').click()
  await seite.locator('.bildnachweis-feld').waitFor({ state: 'visible' })
  const werte = await seite.evaluate(() => {
    const feld = document.querySelector('.bildnachweis-feld')
    const summary = document.querySelector('[data-reisen-menue] summary')
    const r = feld.getBoundingClientRect()
    const s = summary.getBoundingClientRect()
    const x = Math.min(r.right, s.right) - Math.max(r.left, s.left)
    const y = Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top)
    const mitte = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2)
    const sichtbar = mitte != null && feld.contains(mitte)
    const link = feld.querySelector('a')
    const imFenster = r.left >= -1 && r.top >= -1 && r.right <= window.innerWidth + 1 && r.bottom <= window.innerHeight + 1
    return {
      schnitt: x > 0.5 && y > 0.5,
      sichtbar: sichtbar && imFenster,
      imFenster,
      richtung: document.querySelector('[data-bildnachweis]')?.getAttribute('data-richtung'),
      linkAusserhalb: link != null && link.closest('a[href^="/reisen"]') == null,
      breite: r.width,
      hoehe: r.height,
      unten: r.bottom,
      kartenUnten: document.querySelector('article')?.getBoundingClientRect().bottom ?? 0,
      fenster: window.innerHeight,
    }
  })
  vermerk(`${name} Feld frei`, !werte.schnitt && werte.sichtbar && werte.unten <= werte.kartenUnten + 1, JSON.stringify(werte))
  vermerk(`${name} Feld nicht im Reise-Link`, werte.linkAusserhalb)
  await seite.keyboard.press('Escape')
  await seite.locator('.bildnachweis-feld').waitFor({ state: 'hidden' })
}

async function menuePrüfen(seite, name) {
  await seite.locator('[data-reisen-menue] summary').click()
  await seite.locator('[data-reisen-aktion]').waitFor({ state: 'visible' })
  const werte = await seite.evaluate(() => {
    const aktion = document.querySelector('[data-reisen-aktion]')
    const knopf = document.querySelector('.bildnachweis-knopf')
    const a = aktion.getBoundingClientRect()
    const k = knopf.getBoundingClientRect()
    const x = Math.min(a.right, k.right) - Math.max(a.left, k.left)
    const y = Math.min(a.bottom, k.bottom) - Math.max(a.top, k.top)
    const punkte = [
      [a.left + 4, a.top + 4],
      [a.right - 4, a.top + 4],
      [a.left + 4, a.bottom - 4],
      [a.right - 4, a.bottom - 4],
    ]
    const daneben = punkte
      .map(([px, py]) => {
        const ziel = document.elementFromPoint(px, py)
        const trifft = ziel != null && (ziel === aktion || aktion.contains(ziel))
        return trifft ? '' : `${Math.round(px)},${Math.round(py)} ${ziel ? ziel.tagName + '.' + String(ziel.className).slice(0, 60) : 'keins'}`
      })
      .filter(Boolean)
    const mitte = document.elementFromPoint((a.left + a.right) / 2, (a.top + a.bottom) / 2)
    const imFenster = a.left >= -1 && a.top >= -1 && a.right <= window.innerWidth + 1 && a.bottom <= window.innerHeight + 1
    const kartenUnten = document.querySelector('article')?.getBoundingClientRect().bottom ?? 0
    return {
      schnitt: x > 0.5 && y > 0.5,
      sichtbar: mitte != null && (mitte === aktion || aktion.contains(mitte)) && imFenster && a.bottom <= kartenUnten + 1,
      daneben: daneben.join(' | '),
      hoehe: a.height,
      breite: a.width,
      links: a.left,
      oben: a.top,
      rechts: a.right,
      unten: a.bottom,
    }
  })
  const knopfSichtbar = await seite.evaluate(() => {
    const knopf = document.querySelector('.bildnachweis-knopf')
    const r = knopf.getBoundingClientRect()
    const ziel = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2)
    return ziel != null && (ziel === knopf || knopf.contains(ziel))
  })
  vermerk(`${name} Menü frei`, !werte.schnitt && werte.sichtbar && knopfSichtbar && werte.hoehe >= 44, JSON.stringify(werte))
  await seite.keyboard.press('Escape')
}

async function tastatur(seite, name) {
  await seite.locator('.bildnachweis-knopf').focus()
  await seite.keyboard.press('Enter')
  await seite.locator('.bildnachweis-feld').waitFor({ state: 'visible' })
  await seite.keyboard.press('Escape')
  await seite.locator('.bildnachweis-feld').waitFor({ state: 'hidden' })
  const fokus = await seite.evaluate(() => document.activeElement?.className ?? '')
  vermerk(`${name} Fokus zurück`, fokus.includes('bildnachweis-knopf'), fokus)
  await seite.locator('[data-reisen-menue] summary').focus()
  await seite.keyboard.press('Enter')
  await seite.locator('[data-reisen-aktion]').waitFor({ state: 'visible' })
  await seite.keyboard.press('Escape')
  const menueZu = await seite.locator('[data-reisen-menue]').evaluate((el) => !el.hasAttribute('open'))
  vermerk(`${name} Menü per Tastatur`, menueZu)
  await seite.locator('.bildnachweis-knopf').click()
  await seite.locator('.bildnachweis-feld').waitFor({ state: 'visible' })
  await seite.locator('[data-reisen-menue] summary').click()
  const feldZu = await seite.locator('.bildnachweis-feld').isHidden()
  const menueOffen = await seite.locator('[data-reisen-menue]').evaluate((el) => el.hasAttribute('open'))
  vermerk(`${name} Menü schliesst das Feld`, feldZu && menueOffen)
}

async function ausfall(browser, browserName) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const seite = await context.newPage()
  const meldungen = []
  seite.on('pageerror', (fehler) => meldungen.push(`pageerror ${fehler.message}`))
  seite.on('console', (eintrag) => { if (eintrag.type() === 'error') meldungen.push(`console ${eintrag.text()}`) })
  seite.on('response', (antwort) => { if (antwort.status() >= 400) meldungen.push(`http ${antwort.status()} ${antwort.url()}`) })
  await seite.goto(`${basis}?modus=ausfall`)
  try {
    await seite.locator('[data-ortsmotiv]').waitFor({ timeout: 8000 })
  } catch (fehler) {
    const html = await seite.content()
    writeFileSync(join(aus, 'ausfall.html'), html)
    throw new Error(`${fehler.message}\n${meldungen.join('\n')}\n${html.slice(0, 500)}`)
  }
  const nachweis = await seite.locator('[data-bildnachweis]').count()
  vermerk(`${browserName} Fotoausfall Motiv ohne Nachweis`, nachweis === 0)
  await context.close()
  const bild = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const kaputt = await bild.newPage()
  await kaputt.route('https://images.unsplash.com/**', (route) => route.fulfill({ status: 404, body: '' }))
  const bildAntwort = kaputt.waitForResponse((antwort) => antwort.url().includes('images.unsplash.com'))
  await kaputt.goto(`${basis}?modus=foto`)
  await bildAntwort
  await kaputt.waitForFunction(() => (
    !document.querySelector('article img')
    && document.querySelector('[data-ortsmotiv]')
    && !document.querySelector('[data-bildnachweis]')
  ), null, { timeout: 8000 })
  vermerk(`${browserName} Bilddatei fehlt Motiv ohne Nachweis`, true)
  await bild.close()
}

const browserArten = [
  ['chromium', () => chromium.launch({ executablePath: chrome })],
  ['webkit', () => webkit.launch()],
].filter(([name]) => !nur || nur === name)

for (const [browserName, starten] of browserArten) {
  const browser = await starten()
  try {
    await ausfall(browser, browserName)
    const nurBreite = process.argv.includes('--breite') ? Number(process.argv[process.argv.indexOf('--breite') + 1]) : 0
    for (const breite of [320, 390, 1280].filter((wert) => !nurBreite || wert === nurBreite)) {
      for (const thema of ['hell', 'dunkel']) {
        for (const schrift of ['100', '200']) {
          const context = await browser.newContext({ viewport: { width: breite, height: 900 } })
          const seite = await context.newPage()
          const fremd = []
          seite.on('request', (anfrage) => {
            const url = anfrage.url()
            if (url.includes('api.unsplash.com')) fremd.push(url)
          })
          await seite.route('https://images.unsplash.com/**', (route) => route.fulfill({ status: 200, contentType: 'image/png', body: png }))
          await seite.goto(`${basis}?modus=foto`)
          if (thema === 'dunkel') await seite.locator('html').evaluate((el) => el.classList.add('dark'))
          if (schrift === '200') await seite.locator('html').evaluate((el) => { el.style.fontSize = '200%' })
          await seite.locator('[data-bildnachweis]').waitFor()
          await seite.locator('article img').waitFor()
          const name = `${browserName} ${breite} ${thema} ${schrift}%`
          await messen(seite, name)
          await feldPrüfen(seite, name)
          await menuePrüfen(seite, name)
          if (
            (breite === 390 && schrift === '100' && (thema === 'hell' || (thema === 'dunkel' && browserName === 'chromium')))
            || (breite === 320 && thema === 'hell' && schrift === '200')
          ) {
            await tastatur(seite, name)
            await seite.locator('.bildnachweis-knopf').click()
            await seite.locator('.bildnachweis-feld').waitFor({ state: 'visible' })
            await seite.screenshot({ path: join(aus, `${browserName}-${breite}-${thema}-${schrift}-feld.png`), fullPage: true })
            await seite.keyboard.press('Escape')
            await seite.locator('[data-reisen-menue] summary').click()
            await seite.locator('[data-reisen-aktion]').waitFor({ state: 'visible' })
            await seite.screenshot({ path: join(aus, `${browserName}-${breite}-${thema}-${schrift}-menue.png`), fullPage: true })
          }
          vermerk(`${name} kein Unsplash-Netz`, fremd.length === 0, fremd.join(' '))
          await context.close()
        }
      }
    }
  } finally {
    await browser.close()
  }
}

writeFileSync(join(aus, 'protokoll.txt'), `${protokolle.join('\n')}\n`)
server.close()
console.log(protokolle.join('\n'))
if (fehler > 0) process.exitCode = 1
