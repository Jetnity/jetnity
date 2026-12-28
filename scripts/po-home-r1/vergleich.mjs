#!/usr/bin/env node
// Side-by-side Vergleich alte Referenz cfab7861 gegen PO-HOME-R5. Nur localhost.

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { chromium } from 'playwright'

const hier = dirname(fileURLToPath(import.meta.url))
const ausgabe = join(hier, 'evidence')
const aktuell = process.env.PO_HOME_R5_BASE || process.env.PO_HOME_R4_BASE || process.env.PO_HOME_R3_BASE || 'http://127.0.0.1:3000'
const referenz = process.env.PO_HOME_R5_REF || process.env.PO_HOME_R4_REF || process.env.PO_HOME_R3_REF || 'http://127.0.0.1:3001'
for (const basis of [aktuell, referenz]) {
  if (!['localhost', '127.0.0.1'].includes(new URL(basis).hostname)) {
    throw new Error('PO-HOME-R5 Vergleich ist nur lokal erlaubt.')
  }
}

const BREITEN = [1440, 1024, 390, 320]
mkdirSync(ausgabe, { recursive: true })

async function browserStarten() {
  try {
    return await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
  } catch (fehler) {
    if (!String(fehler).includes("Executable doesn't exist")) throw fehler
    return await chromium.launch({ headless: true, channel: 'chrome', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
  }
}

async function aufnahme(page, url, breite, datei) {
  await page.setViewportSize({ width: breite, height: 900 })
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.waitForSelector('main')
  await page.screenshot({ path: datei, fullPage: true })
}

const browser = await browserStarten()
const seite = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
const paare = []
try {
  for (const breite of BREITEN) {
    const alt = join(ausgabe, `ref-${breite}.png`)
    const neu = join(ausgabe, `light-${breite}.png`)
    await aufnahme(seite, `${new URL(referenz).origin}/`, breite, alt)
    await aufnahme(seite, `${new URL(aktuell).origin}/`, breite, neu)
    const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Vergleich ${breite}</title>
      <style>
        body { margin: 0; background: #111; color: #fff; font: 14px/1.4 sans-serif; }
        h1 { margin: 12px 16px; font-size: 16px; }
        .paar { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding: 0 8px 16px; }
        figure { margin: 0; background: #fff; }
        figcaption { padding: 8px; background: #222; }
        img { display: block; width: 100%; height: auto; }
      </style></head><body>
      <h1>PO-HOME-R5 Vergleich bei ${breite}px · links cfab7861 · rechts R5</h1>
      <div class="paar">
        <figure><figcaption>Alte Referenz cfab7861</figcaption><img src="ref-${breite}.png" alt="Alte Referenz ${breite}"></figure>
        <figure><figcaption>PO-HOME-R5</figcaption><img src="light-${breite}.png" alt="R5 ${breite}"></figure>
      </div></body></html>`
    const htmlPfad = join(ausgabe, `vergleich-${breite}.html`)
    writeFileSync(htmlPfad, html)
    await seite.setViewportSize({ width: Math.min(breite * 2 + 48, 2400), height: 1200 })
    await seite.goto(`file://${htmlPfad}`, { waitUntil: 'load' })
    await seite.screenshot({ path: join(ausgabe, `vergleich-${breite}.png`), fullPage: true })
    paare.push({ breite, alt, neu })
  }
} finally {
  await browser.close()
}

writeFileSync(join(ausgabe, 'vergleich.json'), `${JSON.stringify({
  stand: new Date().toISOString(),
  referenz: 'cfab7861c0a9aa4a2f102cadcfedf9c593dc47ac',
  aktuell,
  referenzBasis: referenz,
  paare,
}, null, 2)}\n`)
console.log(`PO-HOME-R5 Vergleich ${paare.length} Breiten`)
