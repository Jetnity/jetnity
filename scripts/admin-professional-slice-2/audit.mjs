#!/usr/bin/env node
/**
 * Professioneller Admin-Bereich, Slice 2: Kontostatus, Zahlungen/Security-Seiten.
 *
 * Nutzt denselben synthetischen Auth-/Datenersatz wie Slice 1. Kein Nachweis
 * für native Safari, echte Geräte, gehostete Konten oder Datenbankregeln.
 *
 * Aufruf: node scripts/admin-professional-slice-2/audit.mjs [--out=DIR] [--skip-build]
 */
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { request as httpRequest } from 'node:http'
import { createServer as createTlsServer } from 'node:https'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { chromium, webkit } from 'playwright'
import { ACTORS, createSyntheticSupabase, freshRows, TARGETS } from '../admin-professional-slice-1/synthetic-supabase.mjs'

const ROOT = resolve(import.meta.dirname, '../..')
const option = (name) => process.argv.find((item) => item.startsWith(`--${name}=`))?.slice(name.length + 3)
const OUT = resolve(option('out') ?? join(tmpdir(), 'admin-professional-slice-2'))
const SUPABASE_PORT = 54392
const APP_PORT = 3187
const TLS_PORT = 3188
const BASE = `https://127.0.0.1:${TLS_PORT}`
const COOKIE = 'sb-127-auth-token'
mkdirSync(OUT, { recursive: true })

const results = []
const logs = []
async function check(name, run) {
  try {
    const detail = await run()
    results.push({ name, ok: true, ...(detail ? { detail } : {}) })
    console.log(`  ok   ${name}`)
  } catch (error) {
    results.push({ name, ok: false, error: String(error?.message ?? error).slice(0, 1500) })
    console.log(`  FAIL ${name}\n       ${String(error?.message ?? error).slice(0, 700).replaceAll('\n', '\n       ')}`)
  }
}

const env = { ...process.env, NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${SUPABASE_PORT}`, NEXT_PUBLIC_SUPABASE_ANON_KEY: 'synthetisch', NODE_OPTIONS: '--max-old-space-size=8192' }
for (const key of ['SUPABASE_ACCESS_TOKEN', 'SUPABASE_PROJECT_REF', 'SUPABASE_SERVICE_ROLE_KEY', 'ADMIN_ALLOWED_EMAILS']) delete env[key]
const next = join(ROOT, 'node_modules/next/dist/bin/next')
if (!process.argv.includes('--skip-build')) execFileSync(process.execPath, [next, 'build'], { cwd: ROOT, env, stdio: ['ignore', 'ignore', 'inherit'] })

const synthetic = createSyntheticSupabase()
await new Promise((done) => synthetic.server.listen(SUPABASE_PORT, '127.0.0.1', done))
const app = spawn(process.execPath, [next, 'start', '-p', String(APP_PORT), '-H', '127.0.0.1'], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] })
for (const stream of [app.stdout, app.stderr]) stream.on('data', (chunk) => logs.push(...String(chunk).split('\n').filter(Boolean)))

const tlsDir = mkdtempSync(join(tmpdir(), 'admin-slice-2-tls-'))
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

async function open(browser, { role = 'admin', aal, layout = { width: 1280, height: 960 }, theme = 'light', path = '/admin' } = {}) {
  const context = await browser.newContext({ viewport: layout, ignoreHTTPSErrors: true, reducedMotion: 'reduce', locale: 'de-CH' })
  context.setDefaultTimeout(8000)
  if (role) await context.addCookies([{ name: COOKIE, value: synthetic.session(role, aal), url: BASE }])
  await context.addInitScript((mode) => { localStorage.setItem('jetnity:theme', mode) }, theme)
  const page = await context.newPage()
  page.problems = []
  page.on('pageerror', (error) => page.problems.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') page.problems.push(message.text()) })
  await page.goto(BASE + path, { waitUntil: 'load' })
  if (role) await page.waitForLoadState('networkidle')
  return { page, context }
}

async function behaviour(engine, browser) {
  const scenario = (name, options, run) => check(`${engine} · ${name}`, async () => {
    reset()
    options.before?.()
    const opened = await open(browser, options)
    try {
      return await run(opened.page)
    } finally {
      await opened.context.close()
    }
  })

  for (const status of ['banned', 'disabled', 'pending']) {
    await scenario(`handelndes Konto ${status} bleibt aus dem Administrationsbereich`, {
      before: () => { rowOf(ACTORS.admin).status = status },
    }, async (page) => {
      assert.equal(new URL(page.url()).pathname, '/unauthorized')
      assert.equal(await page.locator('[data-users-directory-root]').count(), 0)
    })
  }

  await scenario('aktives Administrationskonto erreicht die Benutzerverwaltung', { path: '/admin/users' }, async (page) => {
    assert.equal(new URL(page.url()).pathname, '/admin/users')
    assert.ok(await page.locator('[data-users-directory-root]').count())
  })

  await scenario('Sperrdialog nennt Administrationsbereich und unveränderte Anmeldung', { path: '/admin/users' }, async (page) => {
    await page.locator(`[data-mutation-trigger="${TARGETS.user}"]`).click()
    await page.getByRole('menuitem', { name: 'Sperren', exact: true }).click()
    const dialog = page.locator('[data-mutation-confirmation]')
    await dialog.waitFor()
    const text = await dialog.innerText()
    assert.match(text, /Administrationsbereich/)
    assert.match(text, /Anmeldung und bestehende Sitzungen ausserhalb der Administration enden dadurch nicht/)
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'detached' })
  })

  await scenario('Moderation darf Zahlungen und Security lesen', { role: 'moderator', path: '/admin/payments' }, async (page) => {
    assert.equal(new URL(page.url()).pathname, '/admin/payments')
    await page.goto(BASE + '/admin/security', { waitUntil: 'networkidle' })
    assert.equal(new URL(page.url()).pathname, '/admin/security')
  })

  await scenario('Konto ohne Betriebsfähigkeit sieht Zahlungen nicht', { role: 'user', path: '/admin/payments' }, async (page) => {
    assert.equal(new URL(page.url()).pathname, '/unauthorized')
  })
}

async function matrix(engine, browser) {
  for (const layout of [{ name: '390', width: 390, height: 844 }, { name: '1280', width: 1280, height: 960 }]) {
    for (const theme of ['light', 'dark']) {
      await check(`${engine} · ${layout.name} · ${theme} · sperrdialog`, async () => {
        reset()
        const { page, context } = await open(browser, { layout, theme, path: '/admin/users' })
        try {
          await page.locator(`[data-mutation-trigger="${TARGETS.user}"]`).click()
          await page.getByRole('menuitem', { name: 'Sperren', exact: true }).click()
          await page.locator('[data-mutation-confirmation]').waitFor()
          assert.equal(await page.evaluate(() => document.documentElement.classList.contains('dark')), theme === 'dark')
          await page.screenshot({ path: join(OUT, `${engine}-${layout.name}-${theme}-sperrdialog.png`) })
          assert.deepEqual(page.problems, [])
        } finally {
          await context.close()
        }
      })
    }
  }
}

try {
  for (const [engine, type] of [['chromium', chromium], ['webkit', webkit]]) {
    const browser = await type.launch()
    console.log(`\n${engine} ${browser.version()}`)
    await behaviour(engine, browser)
    await matrix(engine, browser)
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
writeFileSync(join(OUT, 'result.json'), `${JSON.stringify({ total: results.length, failed: failed.length, results }, null, 2)}\n`)
writeFileSync(join(OUT, 'server.log'), `${logs.join('\n')}\n`)
console.log(`\n${results.length - failed.length} von ${results.length} bestanden · ${OUT}`)
process.exitCode = failed.length ? 1 : 0
