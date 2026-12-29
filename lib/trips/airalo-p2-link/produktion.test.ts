import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'

import Seite from '@/app/airalo-feed-preview/page'
import { GET, POST } from '@/app/airalo-feed-preview/abruf/route'
import { einmalig } from '@/scripts/airalo-p2-link/operator'
import { AIRALO_P2_SYNTHETISCHES_XML } from './fixture'

const offen = { VERCEL_ENV: 'preview', AIRALO_P2_PREVIEW: '1', AIRALO_P2_PREVIEW_SCHUTZ: 'vercel-sso' }

test('R201/R203 Einzelabruf → bereinigter Snapshot → geschützte Seite → Production-Sperre', async t => {
  const original = process.env
  t.after(() => { process.env = original })
  const pfad = join(await mkdtemp(join(tmpdir(), 'airalo-p2-')), 'snapshot.json')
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
    await assert.rejects(einmalig(pfad + '.prod', { ...optionen, umgebung: { ...optionen.umgebung, ...env } }), /GESCHLOSSEN/)
  }
  assert.equal(anzahl, 1)
  process.env = { ...original, ...offen, NODE_ENV: 'test', AIRALO_P2_SNAPSHOT: pfad }
  await writeFile(pfad, '{}')
  assert.match(await seite(), /geschlossen/)
  delete process.env.AIRALO_P2_SNAPSHOT
  assert.match(await seite(), /FIXTURE/)
})
