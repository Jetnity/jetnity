import assert from 'node:assert/strict'
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'

import Seite from '@/app/airalo-feed-preview/page'
import { GET, POST } from '@/app/airalo-feed-preview/abruf/route'
import { AIRALO_P2_SNAPSHOT_ORDNER, AIRALO_P2_SNAPSHOT_PFAD } from '@/lib/providers/airalo-link/quelle'
import { snapshotLesen } from '@/lib/providers/airalo-link/snapshot'
import { einmalig } from '@/scripts/airalo-p2-link/operator'
import { AIRALO_P2_SYNTHETISCHES_XML } from './fixture'

const offen = { VERCEL_ENV: 'preview', AIRALO_P2_PREVIEW: '1', AIRALO_P2_PREVIEW_SCHUTZ: 'vercel-sso' }

test('R201/R203 Einzelabruf → bereinigter Snapshot → geschützte Seite → Production-Sperre', async t => {
  const original = process.env
  t.after(() => { process.env = original })
  const pfad = AIRALO_P2_SNAPSHOT_PFAD
  await mkdir(AIRALO_P2_SNAPSHOT_ORDNER, { recursive: true, mode: 0o700 })
  await unlink(pfad).catch(() => {})
  t.after(async () => { await unlink(pfad).catch(() => {}) })
  process.env = { ...original, ...offen, NODE_ENV: 'test', AIRALO_P2_SNAPSHOT: pfad }
  const seite = async () => renderToStaticMarkup(await Seite())
  assert.match(await seite(), /geschlossen/)
  let anzahl = 0
  const optionen = {
    umgebung: { ...offen, AIRALO_P2_FEED_URL: 'https://www.airalo.com/synthetic' },
    jetzt: () => new Date('2026-12-29T12:00:00Z'),
    fetchImpl: async () => {
      anzahl++
      return new Response(AIRALO_P2_SYNTHETISCHES_XML.replace('11.50', '72.45')
        .replace('Synthetic Mobile JP', 'PRIVATE_TEST')
        .replace('<channel>', '<channel><lastBuildDate>2025-09-05</lastBuildDate>'))
    },
  }
  await einmalig(pfad, optionen)
  await assert.rejects(einmalig(pfad, optionen), { code: 'EEXIST' })
  const html = await seite()
  assert.match(html, /SNAPSHOT \(synthetisch\)/)
  assert.match(html, /USD 72.45/)
  assert.match(html, /Ende 2026-01-31/)
  assert.match(html, /2025-09-05/)
  assert.match(html, /2026-12-29T12:00:00.000Z/)
  assert.match(html, /Aktualität nicht bestätigt/)
  assert.doesNotMatch(html + await readFile(pfad, 'utf8'), /PRIVATE_TEST|synth-jp|airalo\.com|11\.50|<rss/)
  assert.equal(GET().status, 404)
  assert.equal(POST().status, 404)
  for (const env of [{ VERCEL_ENV: 'production' }, { NODE_ENV: 'production' }]) {
    Object.assign(process.env, offen, env)
    assert.match(await seite(), /geschlossen/)
    assert.doesNotMatch(await seite(), /USD|72\.45/)
    await assert.rejects(einmalig(pfad, { ...optionen, umgebung: { ...optionen.umgebung, ...env } }), /GESCHLOSSEN|EEXIST/)
  }
  assert.equal(anzahl, 1)
  process.env = { ...original, ...offen, NODE_ENV: 'test', AIRALO_P2_SNAPSHOT: pfad }
  await writeFile(pfad, '{}')
  assert.match(await seite(), /geschlossen/)
  delete process.env.AIRALO_P2_SNAPSHOT
  assert.match(await seite(), /FIXTURE/)
})

test('F102/F104 Snapshot liest abgelaufenes Enddatum ohne Start und lehnt fremde Pfade ab', async t => {
  const original = process.env
  t.after(() => { process.env = original })
  await mkdir(AIRALO_P2_SNAPSHOT_ORDNER, { recursive: true, mode: 0o700 })
  await unlink(AIRALO_P2_SNAPSHOT_PFAD).catch(() => {})
  t.after(async () => { await unlink(AIRALO_P2_SNAPSHOT_PFAD).catch(() => {}) })
  process.env = {
    ...original, ...offen, NODE_ENV: 'test',
    AIRALO_P2_SNAPSHOT: AIRALO_P2_SNAPSHOT_PFAD,
    AIRALO_P2_FEED_URL: 'https://www.airalo.com/synthetic',
  }
  await einmalig(AIRALO_P2_SNAPSHOT_PFAD, {
    umgebung: { ...offen, AIRALO_P2_FEED_URL: 'https://www.airalo.com/synthetic' },
    jetzt: () => new Date('2026-12-29T12:00:00Z'),
    fetchImpl: async () => new Response(AIRALO_P2_SYNTHETISCHES_XML.replace(
      '<g:sale_price>9.50 USD</g:sale_price>',
      '<g:sale_price>9.50 USD</g:sale_price><g:sale_price_effective_date>2026-01-31</g:sale_price_effective_date>',
    )),
  })
  const gelesen = await snapshotLesen(AIRALO_P2_SNAPSHOT_PFAD, '2026-12-29T12:00:00Z')
  const satz = gelesen.lesung.angebote.find((angebot) => angebot.aktionsende === '2026-01-31' && angebot.aktion?.betrag === 9.5)
  assert.equal(satz?.aktionsendeStatus, 'abgelaufen')
  assert.equal(satz?.aktionAlsKaufpreis, false)
  await assert.rejects(snapshotLesen('/tmp/fremd.json'), /PFAD/)
  await assert.rejects(einmalig('/tmp/fremd.json', { umgebung: offen }), /GESCHLOSSEN/)
})
