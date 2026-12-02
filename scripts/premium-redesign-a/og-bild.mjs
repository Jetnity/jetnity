#!/usr/bin/env node
// Erzeugt das Vorschaubild für Open Graph, Twitter und JSON-LD (PO-Entscheid 29.11.2026).
//
//   node scripts/premium-redesign-a/og-bild.mjs            schreibt public/images/jetnity-og.jpg
//   node scripts/premium-redesign-a/og-bild.mjs --pruefen  schreibt nichts, prüft die vorhandene Datei
//
// Das Bild ist die vorhandene Wortmarke (`public/brand/jetnity-logo.png`) auf dem vorhandenen Markengrund
// des neutralen Motivs (`.jet-motiv`: Verlauf brand-800 → brand-900, Lichtschein brand-700, vier Ringe in
// citrus-300). Die dunklen Pixel der Wortmarke werden weiss, der Lime-Akzent bleibt citrus-400, die
// Transparenz bleibt. Der Satz ist die echte Startseiten-Überschrift, keine neue Wortmarke und kein Ortsfoto.
// Keine Bildgenerierung, kein Anbieter, kein Netzwerk. `sharp` kommt als Abhängigkeit von Next.js mit.
// Ein anderer Rechner oder eine andere sharp-Version kann andere Bytes erzeugen. Massgeblich ist die
// eingecheckte Datei mit ihrem SHA-256 in `lib/seo/vorschaubild-herkunft.ts`.

import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '../..')
const LOGO = join(wurzel, 'public/brand/jetnity-logo.png')
const ZIEL = join(wurzel, 'public/images/jetnity-og.jpg')

const BREITE = 1200
const HOEHE = 630
const GRENZE_BYTES = 300_000
const BRAND_900 = '#0f302a'
const BRAND_800 = '#153a33'
const BRAND_700 = '#17604f'
const CITRUS_300 = '#e8fa91'
const CITRUS_400 = '#dff47a'
const INK_300 = '#ddf4e9'
const WEISS = '#ffffff'
const WORTMARKE_HOEHE = 92

function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex')
}

/** Dunkles Markengrün der Wortmarke wird weiss; der Lime-Akzent wird citrus-400. Alpha bleibt. */
function wortmarkeFuerDunklenGrund(daten) {
  const aus = Buffer.from(daten)
  for (let i = 0; i < aus.length; i += 4) {
    if (aus[i + 3] === 0) continue
    const rot = aus[i]
    const gruen = aus[i + 1]
    const blau = aus[i + 2]
    const akzent = gruen > 120 && rot > 60 && gruen > blau + 40
    if (akzent) {
      aus[i] = 0xdf
      aus[i + 1] = 0xf4
      aus[i + 2] = 0x7a
    } else {
      aus[i] = 0xff
      aus[i + 1] = 0xff
      aus[i + 2] = 0xff
    }
  }
  return aus
}

function hintergrundSvg() {
  const cx = Math.round(BREITE * 0.84)
  const cy = Math.round(HOEHE * 0.62)
  const ringe = [
    [94, 0.16],
    [174, 0.11],
    [270, 0.08],
    [384, 0.05],
  ]
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${BREITE}" height="${HOEHE}">` +
      `<defs>` +
      `<linearGradient id="grund" x1="0" y1="0" x2="1" y2="1">` +
      `<stop offset="0" stop-color="${BRAND_800}"/><stop offset="1" stop-color="${BRAND_900}"/>` +
      `</linearGradient>` +
      `<radialGradient id="schein" cx="84%" cy="62%" r="55%">` +
      `<stop offset="0" stop-color="${BRAND_700}" stop-opacity="0.6"/>` +
      `<stop offset="0.72" stop-color="${BRAND_700}" stop-opacity="0"/>` +
      `</radialGradient>` +
      `</defs>` +
      `<rect width="${BREITE}" height="${HOEHE}" fill="url(#grund)"/>` +
      `<rect width="${BREITE}" height="${HOEHE}" fill="url(#schein)"/>` +
      ringe.map(([radius, deckung]) => `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${CITRUS_300}" stroke-opacity="${deckung}" stroke-width="1"/>`).join('') +
      `</svg>`,
  )
}

function textSvg() {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${BREITE}" height="${HOEHE}">` +
      `<text x="80" y="348" fill="${WEISS}" font-family="Inter, Noto Sans, sans-serif" font-size="64" font-weight="700">Deine ganze Reise.</text>` +
      `<text x="80" y="408" fill="${INK_300}" font-family="Inter, Noto Sans, sans-serif" font-size="34" font-weight="500">Intelligent an einem Ort.</text>` +
      `<text x="80" y="488" fill="${CITRUS_400}" font-family="Inter, Noto Sans, sans-serif" font-size="22" font-weight="600" letter-spacing="0.6">jetnity.com</text>` +
      `</svg>`,
  )
}

async function kopf(buffer) {
  const meta = await sharp(buffer).metadata()
  return { format: meta.format, breite: meta.width, hoehe: meta.height }
}

/** Anteil der Pixel, die wie ein Sonnenuntergang aussehen (Rot deutlich über Grün). Ein Ortsfoto fällt hier auf. */
async function anteilOrange(buffer) {
  const { data, info } = await sharp(buffer).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  let orange = 0
  const gesamt = info.width * info.height
  for (let i = 0; i < data.length; i += info.channels) {
    if (data[i] > data[i + 1] + 30 && data[i] > 150) orange += 1
  }
  return orange / gesamt
}

if (process.argv.includes('--pruefen')) {
  const daten = readFileSync(ZIEL)
  const echt = await kopf(daten)
  const orange = await anteilOrange(daten)
  console.log(JSON.stringify({ datei: 'public/images/jetnity-og.jpg', bytes: daten.length, sha256: sha256(daten), orange, ...echt }))
  const baseline = daten.includes(Buffer.from([0xff, 0xc0]))
  if (echt.format !== 'jpeg' || echt.breite !== BREITE || echt.hoehe !== HOEHE || daten.length >= GRENZE_BYTES || orange > 0.01 || !baseline) {
    console.error('FAIL: Vorschaubild entspricht nicht 1200 x 630 Baseline-JPEG unter 300000 Bytes ohne Ortsfoto.')
    process.exit(1)
  }
  console.log('PASS')
  process.exit(0)
}

const logoRoh = readFileSync(LOGO)
const logoKopf = await kopf(logoRoh)
if (logoKopf.format !== 'png' || logoKopf.breite !== 384 || logoKopf.hoehe !== 128) {
  throw new Error(`Unerwartete Wortmarke: ${JSON.stringify(logoKopf)}`)
}
const { data, info } = await sharp(logoRoh).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
const wortmarke = await sharp(wortmarkeFuerDunklenGrund(data), { raw: { width: info.width, height: info.height, channels: 4 } })
  .resize({ height: WORTMARKE_HOEHE })
  .png()
  .toBuffer()

const grund = await sharp(hintergrundSvg())
  .composite([
    { input: wortmarke, left: 80, top: 150 },
    { input: textSvg(), left: 0, top: 0 },
  ])
  .jpeg({ quality: 90, progressive: false, mozjpeg: false, chromaSubsampling: '4:4:4' })
  .toBuffer()

if (grund.length >= GRENZE_BYTES) throw new Error(`Vorschaubild zu gross: ${grund.length} Bytes`)
writeFileSync(ZIEL, grund)
const echt = await kopf(grund)
console.log(JSON.stringify({
  wortmarke: { datei: 'public/brand/jetnity-logo.png', sha256: sha256(logoRoh), ...logoKopf },
  vorschau: { datei: 'public/images/jetnity-og.jpg', bytes: grund.length, sha256: sha256(grund), orange: await anteilOrange(grund), ...echt },
  sharp: sharp.versions.sharp,
}, null, 2))
