#!/usr/bin/env node
/**
 * Professioneller Admin-Bereich, Slice 1: Prüfung der echten Anwendung.
 *
 * `next build` und `next start` laufen unverändert; Seiten, Guard, Proxy und
 * Server-Actions sind die ausgelieferten. Nur Auth und PostgREST sind durch
 * `synthetic-supabase.mjs` ersetzt: erfundene Konten, Loopback, kein Netz nach
 * aussen. Ein lokaler TLS-Endpunkt steht davor, weil die Seiten-CSP Anfragen
 * auf https hebt. Kein Nachweis für native Safari, echte Geräte, gehostete
 * Konten oder Datenbankregeln.
 *
 * Aufruf: node scripts/admin-professional-slice-1/audit.mjs [--out=DIR] [--skip-build] [--only=REGEX]
 */
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { request as httpRequest } from 'node:http'
import { createServer as createTlsServer } from 'node:https'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { chromium, webkit } from 'playwright'
import { ACTORS, createSyntheticSupabase, freshRows, TARGETS } from './synthetic-supabase.mjs'

const ROOT = resolve(import.meta.dirname, '../..')
const option = (name) => process.argv.find((item) => item.startsWith(`--${name}=`))?.slice(name.length + 3)
const OUT = resolve(option('out') ?? join(tmpdir(), 'admin-professional-slice-1'))
const SUPABASE_PORT = 54391
const APP_PORT = 3177
const TLS_PORT = 3178
const BASE = `https://127.0.0.1:${TLS_PORT}`
const COOKIE = 'sb-127-auth-token'
mkdirSync(OUT, { recursive: true })

const results = []
const logs = []
const only = option('only') ? new RegExp(option('only')) : null
async function check(name, run) {
  if (only && !only.test(name)) return
  try {
    const detail = await run()
    results.push({ name, ok: true, ...(detail ? { detail } : {}) })
    console.log(`  ok   ${name}`)
  } catch (error) {
    results.push({ name, ok: false, error: String(error?.message ?? error).slice(0, 1500) })
    console.log(`  FAIL ${name}\n       ${String(error?.message ?? error).slice(0, 700).replaceAll('\n', '\n       ')}`)
  }
}

/* ── Umgebung ─────────────────────────────────────────────────────────── */
const env = { ...process.env, NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${SUPABASE_PORT}`, NEXT_PUBLIC_SUPABASE_ANON_KEY: 'synthetisch', NODE_OPTIONS: '--max-old-space-size=8192' }
for (const key of ['SUPABASE_ACCESS_TOKEN', 'SUPABASE_PROJECT_REF', 'SUPABASE_SERVICE_ROLE_KEY', 'ADMIN_ALLOWED_EMAILS']) delete env[key]
const next = join(ROOT, 'node_modules/next/dist/bin/next')
if (!process.argv.includes('--skip-build')) execFileSync(process.execPath, [next, 'build'], { cwd: ROOT, env, stdio: ['ignore', 'ignore', 'inherit'] })

const synthetic = createSyntheticSupabase()
await new Promise((done) => synthetic.server.listen(SUPABASE_PORT, '127.0.0.1', done))
const app = spawn(process.execPath, [next, 'start', '-p', String(APP_PORT), '-H', '127.0.0.1'], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] })
for (const stream of [app.stdout, app.stderr]) stream.on('data', (chunk) => logs.push(...String(chunk).split('\n').filter(Boolean)))

const tlsDir = mkdtempSync(join(tmpdir(), 'admin-slice-1-tls-'))
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=127.0.0.1', '-addext', 'subjectAltName=IP:127.0.0.1', '-keyout', join(tlsDir, 'key.pem'), '-out', join(tlsDir, 'cert.pem')], { stdio: 'ignore' })
const tls = createTlsServer({ key: readFileSync(join(tlsDir, 'key.pem')), cert: readFileSync(join(tlsDir, 'cert.pem')) }, (request, response) => {
  const upstream = httpRequest({ host: '127.0.0.1', port: APP_PORT, path: request.url, method: request.method, headers: { ...request.headers, 'x-forwarded-proto': 'https' } }, (answer) => {
    response.writeHead(answer.statusCode, answer.headers)
    answer.pipe(response)
  })
  upstream.on('error', () => response.destroy())
  request.pipe(upstream)
})
await new Promise((done) => tls.listen(TLS_PORT, '127.0.0.1', done))
for (let attempt = 0; ; attempt += 1) {
  const up = await fetch(`http://127.0.0.1:${APP_PORT}/manifest.webmanifest`).then((answer) => answer.ok, () => false)
  if (up) break
  assert.ok(attempt < 80, `Server startet nicht: ${logs.slice(-5).join(' | ')}`)
  await new Promise((done) => setTimeout(done, 250))
}

const { state } = synthetic
function reset() {
  Object.assign(state, { rows: freshRows(), overview: 'measured', profileReadFails: false, directoryFails: false, writeAnswer: 'normal', beforeWrite: null, writeRequests: 0, mutations: 0 })
}
const rowOf = (userId) => state.rows.find((row) => row.user_id === userId)

/* ── Messungen im Browser ─────────────────────────────────────────────── */
function measure() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  const paint = canvas.getContext('2d', { willReadFrequently: true })
  const rgba = (color) => {
    paint.clearRect(0, 0, 1, 1)
    paint.fillStyle = color
    paint.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = paint.getImageData(0, 0, 1, 1).data
    return [r, g, b, a / 255]
  }
  const over = (top, bottom) => [0, 1, 2].map((i) => top[i] * top[3] + bottom[i] * (1 - top[3])).concat(1)
  const backgroundOf = (element) => {
    const layers = []
    for (let node = element; node; node = node.parentElement) {
      const style = getComputedStyle(node)
      if (style.backgroundImage !== 'none') return null
      const layer = rgba(style.backgroundColor)
      if (layer[3] > 0) layers.push(layer)
      if (layer[3] === 1) break
    }
    return layers.reduceRight((under, layer) => over(layer, under), [255, 255, 255, 1])
  }
  const luminance = (color) => {
    const [r, g, b] = color.slice(0, 3).map((value) => value / 255).map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const shown = (element) => {
    const rect = element.getBoundingClientRect()
    return rect.width > 1 && rect.height > 1 && element.checkVisibility({ visibilityProperty: true, opacityProperty: true })
  }
  const label = (element) => (element.getAttribute('aria-label') || element.textContent || element.tagName).trim().replace(/\s+/g, ' ').slice(0, 60)
  const root = document.querySelector('[data-admin-mobile-drawer]') ?? document.body

  const contrast = []
  let measuredTexts = 0
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const element = walker.currentNode.parentElement
    if (!walker.currentNode.nodeValue.trim() || !element || /^(SCRIPT|STYLE|OPTION|NOSCRIPT)$/.test(element.tagName)) continue
    // WCAG 1.4.3 nimmt deaktivierte Bedienelemente aus.
    if (!shown(element) || element.closest('.sr-only,[disabled],[aria-disabled="true"]')) continue
    const background = backgroundOf(element)
    if (!background) continue
    const style = getComputedStyle(element)
    const [light, dark] = [luminance(over(rgba(style.color), background)), luminance(background)].sort((a, b) => b - a)
    const ratio = (light + 0.05) / (dark + 0.05)
    const size = parseFloat(style.fontSize)
    const minimum = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700) ? 3 : 4.5
    measuredTexts += 1
    if (ratio < minimum) contrast.push(`${ratio.toFixed(2)} „${walker.currentNode.nodeValue.trim().slice(0, 40)}"`)
  }

  const covered = []
  const clipped = []
  let controls = 0
  const startScroll = [window.scrollX, window.scrollY]
  for (const element of root.querySelectorAll('a[href],button,input,select,summary')) {
    if (!shown(element) || element.closest('.sr-only') || element.getAttribute('aria-label') === 'Overlay schliessen') continue
    if (element.matches('a[href^="#"]') && element.getBoundingClientRect().bottom <= 0) continue
    element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' })
    const rect = element.getClientRects()[0]
    const [x, y] = [rect.left + rect.width / 2, rect.top + rect.height / 2]
    const hit = document.elementFromPoint(x, y)
    controls += 1
    if (!hit || !(element.contains(hit) || hit.contains(element) || hit.closest('label')?.contains(element))) covered.push(`${label(element)} ← ${hit ? `${hit.tagName} ${label(hit)}` : 'ausserhalb'}`)
    if (rect.left < -1 || rect.right > document.documentElement.clientWidth + 1) clipped.push(label(element))
    const card = element.closest('main section, [data-users-directory-root]')?.getBoundingClientRect()
    if (card && (rect.left < card.left - 1 || rect.right > card.right + 1)) clipped.push(`${label(element)} ragt aus der Karte`)
  }
  window.scrollTo({ left: startScroll[0], top: startScroll[1], behavior: 'instant' })
  const page = document.documentElement
  return { overflow: page.scrollWidth - page.clientWidth, contrast: [...new Set(contrast)], covered, clipped, controls, measuredTexts, headings: document.querySelectorAll('h1').length }
}

const LAYOUTS = [
  { name: '320', width: 320, height: 720 },
  { name: '390', width: 390, height: 844 },
  { name: '768', width: 768, height: 1024 },
  { name: '1280x960', width: 1280, height: 960 },
  { name: '1280x680', width: 1280, height: 680 },
  { name: '390-schrift200', width: 390, height: 844, font: '200%' },
  { name: '1280x960-schrift200', width: 1280, height: 960, font: '200%' },
]

async function open(browser, { role = 'admin', aal, layout = LAYOUTS[3], theme = 'light', path = '/admin', video } = {}) {
  const viewport = { width: layout.width, height: layout.height }
  const context = await browser.newContext({ viewport, ignoreHTTPSErrors: true, reducedMotion: 'reduce', locale: 'de-CH', ...(video ? { recordVideo: { dir: video, size: viewport } } : {}) })
  context.setDefaultTimeout(8000)
  if (role) await context.addCookies([{ name: COOKIE, value: synthetic.session(role, aal), url: BASE }])
  await context.addInitScript(([mode, font]) => {
    localStorage.setItem('jetnity:theme', mode)
    if (font) document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = font })
  }, [theme, layout.font])
  const page = await context.newPage()
  page.problems = []
  page.on('pageerror', (error) => page.problems.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') page.problems.push(message.text()) })
  await page.goto(BASE + path, { waitUntil: 'load' })
  if (role) await page.waitForLoadState('networkidle')
  return { page, context }
}
/** Übergänge abwarten: Sonst messen Kontrast und Fokusring einen Zwischenwert. */
async function settled(page) {
  await page.evaluate(() => { window.auditQuiet = 0 })
  await page.waitForFunction(() => {
    const moving = document.getAnimations().some((animation) => animation.playState === 'running')
    window.auditQuiet = moving ? 0 : window.auditQuiet + 1
    return window.auditQuiet >= 4
  }, undefined, { polling: 60 })
}
const trigger = (page, userId) => page.locator(`[data-mutation-trigger="${userId}"]`)
async function choose(page, userId, entry) {
  await trigger(page, userId).click()
  await page.getByRole('menuitem', { name: entry, exact: true }).click()
  await page.locator('[data-mutation-confirmation]').waitFor()
}
const confirm = (page) => page.locator('[data-mutation-confirm]').click()
const phase = (page, userId, value) => page.locator(`[data-mutation-phase="${value}"][data-mutation-subject="${userId}"]`).waitFor()

/* ── Matrix ───────────────────────────────────────────────────────────── */
const SCREENS = {
  uebersicht: { path: '/admin', title: /^Steuerzentrale – Admin/, active: 'Steuerzentrale' },
  benutzerliste: { path: '/admin/users', title: /^Benutzerverwaltung – Admin/, active: 'Nutzer' },
  bestaetigung: { path: '/admin/users', title: /^Benutzerverwaltung – Admin/, active: 'Nutzer', prepare: (page) => choose(page, TARGETS.user, 'Rolle: Moderation') },
  navigation: { path: '/admin/users', compactOnly: true, title: /^Benutzerverwaltung – Admin/, active: 'Nutzer', prepare: (page) => page.getByRole('button', { name: 'Navigationsmenü öffnen' }).click() },
}

async function matrix(engine, browser) {
  for (const layout of LAYOUTS) {
    for (const theme of ['light', 'dark']) {
      for (const [screen, plan] of Object.entries(SCREENS)) {
        if (plan.compactOnly && layout.width >= 1024) continue
        await check(`${engine} · ${layout.name} · ${theme} · ${screen}`, async () => {
          reset()
          const { page, context } = await open(browser, { layout, theme, path: plan.path })
          try {
            await plan.prepare?.(page)
            assert.match(await page.title(), plan.title)
            assert.equal(await page.evaluate(() => document.documentElement.classList.contains('dark')), theme === 'dark')
            if (layout.width >= 1024 || plan.compactOnly) {
              const active = page.locator('a[aria-current="page"]:visible').filter({ hasNot: page.locator('ol a') })
              const names = await page.locator('nav a[aria-current="page"]:visible').allTextContents()
              assert.ok(await active.count() >= 1 && names.some((name) => name.includes(plan.active)), `aktiv: ${names}`)
            }
            await settled(page)
            const target = join(OUT, `${engine}-${layout.name}-${theme}-${screen}.png`)
            // Playwright-WebKit zieht geerbte Farben bei reduzierter Bewegung nach dem
            // Themenwechsel in mehreren Schritten nach. Gemessen wird der Endzustand;
            // wie oft gewartet wurde, steht im Ergebnis.
            let seen = await page.evaluate(measure)
            let waits = 0
            for (; seen.contrast.length > 0 && waits < 6; waits += 1) {
              await page.waitForTimeout(500)
              seen = await page.evaluate(measure)
            }
            if (screen === 'bestaetigung') await page.locator('[data-mutation-confirmation]').scrollIntoViewIfNeeded()
            await page.screenshot({ path: target, fullPage: screen === 'uebersicht' })
            assert.equal(seen.headings, 1, 'genau eine Hauptüberschrift')
            assert.ok(seen.overflow <= 0, `Überlauf ${seen.overflow}px`)
            assert.deepEqual(seen.contrast, [], 'Kontrast')
            assert.deepEqual(seen.covered, [], 'verdeckt')
            assert.deepEqual(seen.clipped, [], 'abgeschnitten')
            assert.deepEqual(page.problems, [], 'Browserfehler')
            assert.equal(state.writeRequests, 0)
            return { texte: seen.measuredTexts, bedienelemente: seen.controls, ...(waits ? { nachmessungen: waits } : {}) }
          } finally {
            await context.close()
          }
        })
      }
    }
  }
}

/* ── Verhalten ────────────────────────────────────────────────────────── */
async function behaviour(engine, browser) {
  const scenario = (name, options, run) => check(`${engine} · ${name}`, async () => {
    reset()
    options.before?.()
    const opened = await open(browser, { path: '/admin/users', ...options })
    try {
      return await run(opened.page, opened.context)
    } finally {
      await opened.context.close()
    }
  })

  await scenario('nicht angemeldet führt zur Anmeldung', { role: null }, async (page) => {
    assert.equal(new URL(page.url()).pathname, '/admin/login')
  })
  await scenario('ohne AAL2 führt zur zweiten Stufe', { aal: 'aal1' }, async (page) => {
    assert.equal(new URL(page.url()).pathname, '/admin/mfa')
  })
  await scenario('ohne Verwaltungsrolle keine Benutzerverwaltung', { role: 'user' }, async (page) => {
    assert.equal(new URL(page.url()).pathname, '/unauthorized')
    assert.equal(await page.locator('[data-users-directory-root]').count(), 0)
  })
  // Kanonisch dürfen Moderation und Betrieb Konten verwalten, aber nur unter dem eigenen Rang.
  await scenario('Moderation: sperren erlaubt, nur niedrigere Rollen im Angebot', { role: 'moderator' }, async (page) => {
    await trigger(page, TARGETS.user).click()
    assert.deepEqual((await page.getByRole('menuitem').allTextContents()).map((text) => text.trim()), ['Rolle: Creator', 'Sperren'])
    await page.getByRole('menuitem', { name: 'Sperren' }).click()
    await confirm(page)
    await phase(page, TARGETS.user, 'confirmed')
    assert.equal(state.mutations, 1)
  })

  await scenario('erlaubte Rollenänderung wird bestätigt und protokolliert', {}, async (page) => {
    const before = logs.length
    await choose(page, TARGETS.user, 'Rolle: Moderation')
    assert.equal(state.writeRequests, 0, 'vor der Bestätigung keine Änderung')
    await confirm(page)
    await phase(page, TARGETS.user, 'confirmed')
    assert.equal(rowOf(TARGETS.user).role, 'moderator')
    assert.equal(state.mutations, 1)
    assert.match(await page.locator(`[data-user-row="${TARGETS.user}"] [data-role-truth]`).textContent(), /Moderation/)
    const lines = logs.slice(before).filter((line) => line.includes('[admin-rollen]'))
    assert.deepEqual(lines.map((line) => line.split(' ')[1]), ['beauftragt', 'gesetzt'])
    assert.equal(new Set(lines.map((line) => /vorgang=(\S+)/.exec(line)?.[1])).size, 1, 'ein Vorgang')
    for (const line of lines) {
      assert.ok(line.includes(`konto=${ACTORS.admin}`) && line.includes(`ziel=${TARGETS.user}`))
      assert.doesNotMatch(line, /@|Beispiel|eyJ/)
    }
    return { protokoll: lines.map((line) => line.replace(/vorgang=\S+/, 'vorgang=<id>')) }
  })
  await scenario('erlaubte Statusänderung', {}, async (page) => {
    await choose(page, TARGETS.user, 'Sperren')
    await confirm(page)
    await phase(page, TARGETS.user, 'confirmed')
    assert.equal(rowOf(TARGETS.user).status, 'banned')
    assert.equal(state.mutations, 1)
  })
  await scenario('gleicher Rang, höherer Rang, eigenes Konto und unbekannte Rolle bieten keine Aktion', {}, async (page) => {
    for (const userId of [ACTORS.admin, ACTORS.owner, TARGETS.peerAdmin, TARGETS.otherOwner, TARGETS.unknownRole]) {
      await trigger(page, userId).click()
      await page.getByRole('menu').waitFor()
      assert.equal(await page.getByRole('menuitem').count(), 0, userId)
      await page.keyboard.press('Escape')
      await page.getByRole('menu').waitFor({ state: 'detached' })
    }
  })
  await scenario('veraltete Anzeige: serverseitig abgelehnt, keine Schreibanfrage', {}, async (page) => {
    await choose(page, TARGETS.user, 'Rolle: Moderation')
    rowOf(TARGETS.user).role = 'operator'
    await confirm(page)
    await phase(page, TARGETS.user, 'rejected')
    assert.equal(state.writeRequests, 0)
    assert.equal(rowOf(TARGETS.user).role, 'operator')
  })
  await scenario('Beförderung zwischen Prüfung und Schreiben ändert nichts', {}, async (page) => {
    state.beforeWrite = () => { rowOf(TARGETS.user).role = 'admin' }
    await choose(page, TARGETS.user, 'Sperren')
    await confirm(page)
    await phase(page, TARGETS.user, 'rejected')
    assert.equal(state.mutations, 0)
    assert.equal(rowOf(TARGETS.user).status, 'active')
  })
  await scenario('Zielkonto nicht lesbar: abgelehnt, keine Schreibanfrage', {}, async (page) => {
    await choose(page, TARGETS.user, 'Sperren')
    state.profileReadFails = true
    await confirm(page)
    await phase(page, TARGETS.user, 'rejected')
    assert.equal(state.writeRequests, 0)
  })
  await scenario('Datenbank lehnt ab: keine Erfolgsmeldung', { before: () => { state.writeAnswer = 'refused' } }, async (page) => {
    await choose(page, TARGETS.user, 'Sperren')
    await confirm(page)
    await phase(page, TARGETS.user, 'rejected')
    assert.equal(state.mutations, 0)
  })
  await scenario('Antwort verloren, Liste nicht lesbar: bleibt unbestätigt', { before: () => { state.writeAnswer = 'lost' } }, async (page) => {
    await choose(page, TARGETS.user, 'Sperren')
    state.directoryFails = true
    await confirm(page)
    await phase(page, TARGETS.user, 'ambiguous')
    await page.waitForLoadState('networkidle')
    await phase(page, TARGETS.user, 'ambiguous')
    assert.equal(await page.locator('[data-mutation-phase="confirmed"]').count(), 0)
    assert.equal(state.writeRequests, 1, 'nicht erneut gesendet')
  })
  await scenario('Antwort verloren, Liste zeigt die Änderung: erst dann bestätigt', { before: () => { state.writeAnswer = 'lost' } }, async (page) => {
    await choose(page, TARGETS.user, 'Sperren')
    await confirm(page)
    await phase(page, TARGETS.user, 'confirmed')
    assert.equal(rowOf(TARGETS.user).status, 'banned')
    assert.equal(state.writeRequests, 1, 'nicht erneut gesendet')
  })

  await scenario('nachgestellte Server-Action: Rolle und Ziel aus dem Browser zählen nicht', {}, async (page, context) => {
    const sent = page.waitForRequest((request) => request.method() === 'POST' && Boolean(request.headers()['next-action']))
    await choose(page, TARGETS.user, 'Rolle: Moderation')
    await confirm(page)
    const request = await sent
    await phase(page, TARGETS.user, 'confirmed')
    const body = request.postData()
    assert.ok(body.includes(TARGETS.user))
    const action = { 'next-action': request.headers()['next-action'], 'content-type': request.headers()['content-type'], accept: 'text/x-component', origin: BASE }
    const attempts = [
      ['ohne Sitzung', null, 'aal2', body],
      ['ohne AAL2', 'admin', 'aal1', body],
      ['ohne Verwaltungsrolle', 'user', 'aal2', body],
      ['Moderation vergibt eigene Stufe', 'moderator', 'aal2', body],
      ['Betrieb gegen Administration', 'operator', 'aal2', body.replaceAll(TARGETS.user, TARGETS.peerAdmin)],
      ['gleicher Rang', 'admin', 'aal2', body.replaceAll(TARGETS.user, TARGETS.peerAdmin)],
      ['höherer Rang', 'admin', 'aal2', body.replaceAll(TARGETS.user, TARGETS.otherOwner)],
      ['eigenes Konto', 'admin', 'aal2', body.replaceAll(TARGETS.user, ACTORS.admin)],
      ['unbekannte Rolle', 'admin', 'aal2', body.replaceAll(TARGETS.user, TARGETS.unknownRole)],
      ['zu hohe neue Rolle', 'admin', 'aal2', body.replaceAll('"moderator"', '"owner"')],
    ]
    for (const [name, role, aal, forged] of attempts) {
      reset()
      await context.clearCookies()
      if (role) await context.addCookies([{ name: COOKIE, value: synthetic.session(role, aal), url: BASE }])
      const snapshot = JSON.stringify(state.rows)
      const answer = await context.request.post(`${BASE}/admin/users`, { headers: action, data: forged, maxRedirects: 0 })
      assert.equal(state.writeRequests, 0, `${name}: Schreibanfrage trotz Ablehnung (HTTP ${answer.status()})`)
      assert.equal(JSON.stringify(state.rows), snapshot, name)
    }
    reset()
    await context.clearCookies()
    await context.addCookies([{ name: COOKIE, value: synthetic.session('admin'), url: BASE }])
    await context.request.post(`${BASE}/admin/users`, { headers: action, data: body, maxRedirects: 0 })
    assert.equal(state.mutations, 1, 'Gegenprobe: dieselbe Anfrage wirkt mit gültiger Berechtigung')
    return { abgelehnt: attempts.map(([name]) => name) }
  })

  await scenario('Suche, Filter und Seitenwechsel', {}, async (page) => {
    const count = page.locator('[data-users-directory-count]')
    assert.match(await count.textContent(), /45/)
    await page.getByRole('button', { name: 'Nächste Seite' }).click()
    await page.waitForURL(/page=2/)
    await page.locator(`[data-user-row="${rowOf(state.rows[25].user_id).user_id}"]`).waitFor()
    await page.getByLabel('Rolle', { exact: true }).selectOption('moderator')
    await page.waitForURL(/role=moderator/)
    await page.waitForFunction(() => document.querySelectorAll('[data-user-row]').length === 2)
    await page.getByRole('button', { name: 'Filter löschen' }).click()
    await page.waitForFunction(() => document.querySelectorAll('[data-user-row]').length === 20)
    await page.getByLabel('Nutzer nach Name oder E-Mail suchen').fill('konto14@')
    await page.waitForURL(/q=konto14/)
    await page.waitForFunction(() => document.querySelectorAll('[data-user-row]').length === 1)
    assert.match(await page.locator('[data-user-row]').textContent(), /Gesperrt/)
  })
  await scenario('Verzeichnis nicht lesbar: Fehler statt leerer Liste, erneut versuchen', { before: () => { state.directoryFails = true } }, async (page) => {
    assert.equal(await page.getByText('Keine Konten vorhanden.').count(), 0)
    state.directoryFails = false
    await page.getByRole('button', { name: /erneut|wiederholen/i }).click()
    await page.locator(`[data-user-row="${TARGETS.user}"]`).waitFor()
  })

  const ring = async (page) => {
    await settled(page)
    return page.evaluate(() => {
      const style = getComputedStyle(document.activeElement)
      return { element: document.activeElement.textContent.trim().slice(0, 40), visible: document.activeElement.matches(':focus-visible'), drawn: (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0) || style.boxShadow !== 'none' }
    })
  }
  await scenario('Tastatur: Menü, Bestätigung, Abbruch und Fokus-Rückkehr', {}, async (page) => {
    await page.locator(`[data-user-row="${TARGETS.user}"] a`).focus()
    await trigger(page, TARGETS.user).focus()
    await page.keyboard.press('Enter')
    await page.getByRole('menu').waitFor()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await page.locator('[data-mutation-confirmation]').waitFor()
    await page.waitForFunction(() => document.activeElement?.hasAttribute('data-mutation-cancel'))
    assert.deepEqual(await ring(page), { element: 'Abbrechen', visible: true, drawn: true })
    await page.keyboard.press('Tab')
    assert.ok(await page.evaluate(() => document.activeElement?.hasAttribute('data-mutation-confirm')))
    assert.deepEqual(await ring(page), { element: 'Änderung bestätigen', visible: true, drawn: true })
    await page.keyboard.press('Escape')
    await page.locator('[data-mutation-confirmation]').waitFor({ state: 'detached' })
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-mutation-trigger')), TARGETS.user)
    assert.equal(state.writeRequests, 0)
  })
  await scenario('Tastatur: sichtbarer Fokus an allen Bedienelementen', {}, async (page) => {
    // Nur Playwright-WebKit überspringt Links bei Tab; Alt+Tab schliesst sie ein.
    const key = engine === 'webkit' ? 'Alt+Tab' : 'Tab'
    const without = []
    let steps = 0
    for (; steps < 60; steps += 1) {
      await page.keyboard.press(key)
      const name = await page.evaluate(() => (document.activeElement === document.body ? null : (document.activeElement.getAttribute('aria-label') || document.activeElement.textContent).trim().slice(0, 50)))
      if (name === null) break
      const { drawn } = await ring(page)
      if (!drawn) without.push(name)
    }
    assert.ok(steps > 25, `nur ${steps} Schritte`)
    assert.deepEqual([...new Set(without)], [])
    return { schritte: steps }
  })
  await scenario('Tastatur: Navigation öffnen, umlaufen, schliessen, Fokus-Rückkehr', { layout: LAYOUTS[1] }, async (page) => {
    const menu = page.getByRole('button', { name: 'Navigationsmenü öffnen' })
    await menu.focus()
    await page.keyboard.press('Enter')
    const drawer = page.locator('[data-admin-mobile-drawer]')
    await drawer.waitFor()
    await page.keyboard.press('Shift+Tab')
    assert.ok(await page.evaluate(() => Boolean(document.activeElement?.closest('[data-admin-mobile-drawer]'))), 'Fokus bleibt im Menü')
    await page.keyboard.press('Escape')
    await drawer.waitFor({ state: 'detached' })
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Navigationsmenü öffnen')
    assert.equal(await menu.getAttribute('aria-expanded'), 'false')
  })

  for (const [name, overview, expected] of [
    ['gemessene Werte', 'measured', { 'Reisen (30T)': ['measured', '3'] }],
    ['gemessene Null bleibt eine Null', 'zero', { 'Reisen (30T)': ['measured', '0'] }],
    ['fehlendes Feld wird nicht zur Null', 'null-field', { 'Reisen (30T)': ['unavailable', '–'] }],
    ['Lesefehler ist nicht verfügbar', 'failed', { 'Reisen (30T)': ['unavailable', '–'], 'RLS aktiv': ['unavailable', '–'] }],
  ]) {
    await scenario(`Übersicht: ${name}`, { path: '/admin', before: () => { state.overview = overview } }, async (page) => {
      const tiles = await page.locator('[data-operational-state]').evaluateAll((nodes) => Object.fromEntries(nodes.map((node) => [node.querySelector('dt').textContent, [node.dataset.operationalState, node.querySelector('dd span').textContent]])))
      for (const [label, value] of Object.entries(expected)) assert.deepEqual(tiles[label], value, `${label}: ${JSON.stringify(tiles)}`)
      assert.deepEqual(tiles.Umsatz, ['not-enabled', '–'])
      assert.deepEqual(tiles['Wirksamkeit der Zugriffsregeln'], ['not-checked', '–'])
      return tiles
    })
  }
}

/* ── Demo ─────────────────────────────────────────────────────────────── */
async function demo(browser) {
  await check('Demo-Video der bestandenen Abläufe', async () => {
    reset()
    const dir = mkdtempSync(join(tmpdir(), 'admin-slice-1-video-'))
    const { page, context } = await open(browser, { path: '/admin', video: dir })
    await context.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => {
        const dot = document.createElement('div')
        dot.style.cssText = 'position:fixed;z-index:99999;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:rgb(210 60 30/.55);border:2px solid #fff;pointer-events:none;left:640px;top:300px'
        const key = document.createElement('div')
        key.style.cssText = 'position:fixed;z-index:99999;bottom:24px;left:50%;transform:translateX(-50%);padding:8px 18px;border-radius:10px;background:#111;color:#fff;font:600 20px sans-serif;pointer-events:none;opacity:0'
        document.documentElement.append(dot, key)
        addEventListener('mousemove', (event) => { dot.style.left = `${event.clientX}px`; dot.style.top = `${event.clientY}px` }, true)
        let timer
        addEventListener('keydown', (event) => {
          if (event.key.length === 1) return
          key.textContent = { Escape: 'Esc', ArrowDown: '↓', Enter: '↵ Enter' }[event.key] ?? event.key
          key.style.opacity = '1'
          clearTimeout(timer)
          timer = setTimeout(() => { key.style.opacity = '0' }, 1000)
        }, true)
      })
    })
    await page.reload({ waitUntil: 'networkidle' })
    const pause = (ms = 1100) => page.waitForTimeout(ms)
    const press = async (locator) => {
      await locator.scrollIntoViewIfNeeded()
      const box = await locator.boundingBox()
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 24 })
      await pause(500)
      await locator.click()
    }
    await pause(1800)
    await page.mouse.move(700, 520, { steps: 20 })
    await page.mouse.wheel(0, 320)
    await pause(2000)
    await page.mouse.wheel(0, -320)
    await press(page.locator('aside').getByRole('link', { name: 'Nutzer' }))
    await page.waitForURL(/admin\/users/)
    await pause(1600)
    await press(trigger(page, TARGETS.peerAdmin))
    await pause(1600)
    await page.keyboard.press('Escape')
    await press(trigger(page, TARGETS.user))
    await press(page.getByRole('menuitem', { name: 'Rolle: Moderation' }))
    await pause(1600)
    await page.keyboard.press('Escape')
    await pause()
    await press(trigger(page, TARGETS.user))
    await press(page.getByRole('menuitem', { name: 'Rolle: Moderation' }))
    await pause()
    await press(page.locator('[data-mutation-confirm]'))
    await phase(page, TARGETS.user, 'confirmed')
    await pause(2200)
    await press(trigger(page, TARGETS.moderator))
    await press(page.getByRole('menuitem', { name: 'Sperren' }))
    rowOf(TARGETS.moderator).role = 'admin'
    await pause(900)
    await press(page.locator('[data-mutation-confirm]'))
    await phase(page, TARGETS.moderator, 'rejected')
    assert.equal(state.mutations, 1)
    await pause(2400)
    const video = page.video()
    await context.close()
    await video.saveAs(join(OUT, 'admin-slice-1-demo.webm'))
  })
}

/* ── Ablauf ───────────────────────────────────────────────────────────── */
const versions = {}
try {
  for (const [engine, type] of [['chromium', chromium], ['webkit', webkit]]) {
    const browser = await type.launch()
    versions[engine] = browser.version()
    console.log(`\n${engine} ${browser.version()}`)
    await behaviour(engine, browser)
    await matrix(engine, browser)
    if (engine === 'chromium') await demo(browser)
    await browser.close()
  }
  await check('keine Anfrage an nicht nachgebildete Schnittstellen', () => assert.deepEqual([...new Set(state.unexpected)], []))
} finally {
  app.kill()
  tls.close()
  tls.closeAllConnections()
  synthetic.server.close()
  synthetic.server.closeAllConnections()
}
const failed = results.filter((item) => !item.ok)
writeFileSync(join(OUT, 'result.json'), `${JSON.stringify({ versions: { ...versions, node: process.version }, total: results.length, failed: failed.length, results }, null, 2)}\n`)
writeFileSync(join(OUT, 'server.log'), `${logs.join('\n')}\n`)
console.log(`\n${results.length - failed.length} von ${results.length} bestanden · ${OUT}`)
process.exitCode = failed.length ? 1 : 0
