import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import type { Browser, Page } from 'playwright'
import type { Trip } from '@/types/trips'

import { motorStarten } from '@/lib/trips/organisieren/browser-werkbank'
import { pruefeTag, testseite } from '@/scripts/workspace-rp06-reihenfolge-integration-1/werkbank'
import type { Fall } from '@/scripts/workspace-rp06-reihenfolge-integration-1/harness'

let browser: Browser
let seite: string
before(async () => {
  seite = await testseite(false)
  browser = await motorStarten('chromium')
  console.log('Chromium', browser.version(), '· synthetische Ablehnung optionaler Zwecke')
}, { timeout: 120_000 })
after(async () => { await browser?.close() })

async function bild(page: Page, name: string) {
  const gruppe = page.locator('[data-rp-folge]')
  assert.ok(await gruppe.evaluate(el => el.scrollWidth <= el.clientWidth && document.documentElement.scrollWidth <= innerWidth))
  assert.ok(await gruppe.evaluate(el => Array.from(el.querySelectorAll('select, button')).every(k => {
    const rect = k.getBoundingClientRect()
    return rect.height >= 44 && rect.width >= 44 && rect.left >= 0 && rect.right <= innerWidth
  })))
  const ziel = process.env.RP06_I_BILDER
  if (!ziel) return
  mkdirSync(ziel, { recursive: true })
  await gruppe.scrollIntoViewIfNeeded()
  await page.screenshot({ path: join(ziel, name + '.png') })
}

async function imPlan(fall: Fall, width: number, thema: 'light' | 'dark', ablauf: (page: Page) => Promise<void>) {
  await pruefeTag(browser, seite, fall, width, thema, ablauf)
}

const gespeichert = (page: Page): Promise<Trip> => page.evaluate(() => JSON.parse(localStorage.getItem('jetnity:reise:v3')!))
const oeffner = (page: Page) => page.locator('[data-plan-tag-kontext] [data-plan-folge]')
const griff = (page: Page, i: number) => page.locator(`[data-platz="${i}"] [data-griff]`)
const taste = (page: Page, name: string) => page.getByRole('dialog').getByRole('button', { name, exact: true })
const alt = ['boot', 'stadt', 'markt', 'meer']
const neu = ['boot', 'markt', 'meer', 'stadt']
const ids = (r: Trip) => r.days[2]!.items.map(p => p.id)
const imTag = (page: Page) => page.locator('[data-plan-timeline] [data-plan-punkt]').evaluateAll(
  liste => liste.map(p => p.getAttribute('data-plan-punkt')))

test('Der reguläre Reiseplan behält seine Zeitachse ohne Freigabe', async () => {
  await imPlan('standard', 1024, 'light', async page => {
    assert.equal(await oeffner(page).count(), 0)
    assert.equal(await page.locator('[data-folge-dialog]').count(), 0)
    assert.deepEqual(await imTag(page), alt)
  })
})

test('Im echten Tagesplan mit Tastatur abbrechen, speichern, wieder öffnen und rückgängig machen', async () => {
  await imPlan('tasten', 1100, 'light', async page => {
    const vorher = await gespeichert(page)
    assert.deepEqual(await imTag(page), alt)
    await oeffner(page).press('Enter')
    await page.locator('main[data-gebunden="true"]').waitFor()
    assert.ok(await griff(page, 1).evaluate(el => el === document.activeElement))
    await page.keyboard.press('ArrowDown')
    await griff(page, 2).waitFor()
    await page.keyboard.press('Escape')
    assert.deepEqual(await gespeichert(page), vorher)
    assert.equal(await taste(page, 'Übernehmen').count(), 0)
    await griff(page, 1).press('End')
    await bild(page, 'desktop-tastatur')
    await taste(page, 'Übernehmen').press('Enter')
    await taste(page, 'Rückgängig').waitFor()
    await taste(page, 'Schliessen').press('Enter')
    await page.locator('main[data-gebunden="false"]').waitFor()
    assert.ok(await oeffner(page).evaluate(el => el === document.activeElement))
    assert.deepEqual(await imTag(page), neu)
    await oeffner(page).press('Space')
    await taste(page, 'Rückgängig').press('Enter')
    await page.getByRole('dialog').getByRole('status').filter({ hasText: 'wiederhergestellt' }).waitFor()
    await page.keyboard.press('Escape')
    await page.reload()
    await oeffner(page).waitFor()
    const nachher = await gespeichert(page)
    assert.deepEqual(nachher.days, vorher.days)
    assert.equal(nachher.revision, vorher.revision + 2)
    assert.deepEqual(await imTag(page), alt)
  })
})

for (const [breite, thema] of [[320, 'light'], [390, 'dark'], [1100, 'dark']] as const) {
  test(`${breite} px · ${thema} · Ziehen oder mobile Platzwahl, Gastpersistenz und Reload`, async () => {
    await imPlan('speichern', breite, thema, async page => {
      const vorher = await gespeichert(page)
      await oeffner(page).click()
      if (breite < 600) {
        await griff(page, 1).tap()
        await page.getByRole('dialog').getByRole('combobox').selectOption('3')
      } else {
        const von = await griff(page, 1).boundingBox()
        const nach = await page.locator('[data-platz="3"]').boundingBox()
        assert.ok(von && nach)
        await page.mouse.move(von.x + 20, von.y + 20)
        await page.mouse.down()
        await page.mouse.move(nach.x + 55, nach.y + 18, { steps: 8 })
        await page.locator('[data-platz="3"][data-ziel]').waitFor()
        await page.mouse.up()
      }
      await taste(page, 'Übernehmen').waitFor()
      assert.deepEqual(await gespeichert(page), vorher)
      await bild(page, `vorschau-${breite}-${thema}`)
      await taste(page, 'Übernehmen').click()
      await taste(page, 'Rückgängig').waitFor()
      const nachher = await gespeichert(page)
      assert.deepEqual(ids(nachher), neu)
      assert.deepEqual(nachher.days[2]!.items[0], vorher.days[2]!.items[0])
      assert.equal(nachher.revision, vorher.revision + 1)
      await page.reload()
      await oeffner(page).waitFor()
      assert.deepEqual(await imTag(page), neu)
      assert.deepEqual(await gespeichert(page), nachher)
      await oeffner(page).scrollIntoViewIfNeeded()
      const dir = process.env.RP06_I_BILDER
      if (dir) await page.screenshot({ path: join(dir, `nach-reload-${breite}.png`) })
      await oeffner(page).click()
      assert.equal(await taste(page, 'Rückgängig').count(), 0)
    })
  })
}

test('Konkurrierende Gaständerung nach der Vorschau bleibt erhalten', async () => {
  await imPlan('konflikt', 950, 'dark', async page => {
    await oeffner(page).click()
    await griff(page, 1).press('End')
    const andererTab = await page.context().newPage()
    await andererTab.goto(page.url())
    await oeffner(andererTab).click()
    await griff(andererTab, 1).press('ArrowDown')
    await taste(andererTab, 'Übernehmen').click()
    await taste(andererTab, 'Rückgängig').waitFor()
    const neuerStand = await gespeichert(andererTab)
    await andererTab.close()
    await taste(page, 'Übernehmen').click()
    await page.getByRole('dialog').getByRole('alert').waitFor()
    assert.deepEqual(await gespeichert(page), neuerStand)
    assert.ok(await taste(page, 'Übernehmen').isDisabled())
    assert.equal(await taste(page, 'Rückgängig').count(), 0)
    await bild(page, 'konflikt')
  })
})
