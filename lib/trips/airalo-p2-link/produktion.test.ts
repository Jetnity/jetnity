import assert from 'node:assert/strict'
import { chmod, link, lstat, mkdir, readFile, symlink, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'

import Seite from '@/app/airalo-feed-preview/page'
import { GET, POST } from '@/app/airalo-feed-preview/abruf/route'
import { mitTestSnapshot, snapshotLesen } from '@/lib/providers/airalo-link/snapshot'
import { einmalig } from '@/scripts/airalo-p2-link/operator'
import { AIRALO_P2_SYNTHETISCHES_XML } from './fixture'

const offen = { VERCEL_ENV: 'preview', AIRALO_P2_PREVIEW: '1', AIRALO_P2_PREVIEW_SCHUTZ: 'vercel-sso' }
const umgebung = { ...offen, AIRALO_P2_FEED_URL: 'https://www.airalo.com/synthetic' }
const jetzt = () => new Date('2026-12-29T12:00:00Z')
const seite = async () => renderToStaticMarkup(await Seite())

test('F201/F204 Einzelabruf → bereinigter Snapshot → geschützte Seite und Production-Sperre', async t => {
  const original = process.env
  t.after(() => { process.env = original })
  await mitTestSnapshot(async pfad => {
    let anzahl = 0
    const optionen = {
      umgebung, jetzt,
      fetchImpl: async () => {
        anzahl++
        return new Response(AIRALO_P2_SYNTHETISCHES_XML.replace('11.50', '72.45')
          .replace('Synthetic Mobile JP', 'PRIVATE_TEST')
          .replace('<channel>', '<channel><lastBuildDate>2025-09-05</lastBuildDate>'))
      },
    }
    const preview = { ...original, ...offen, NODE_ENV: 'test' as const, AIRALO_P2_SNAPSHOT: pfad }
    async function productionGesperrt() {
      for (const env of [{ VERCEL_ENV: 'production' }, { NODE_ENV: 'production' as const }]) {
        process.env = { ...preview, ...env }
        const html = await seite()
        assert.match(html, /data-airalo-p2-grund="PRODUCTION"/)
        assert.doesNotMatch(html, /USD|72\.45/)
        await assert.rejects(einmalig(pfad, { ...optionen, umgebung: { ...umgebung, ...env } }), { message: 'GESCHLOSSEN' })
      }
    }

    await productionGesperrt()
    assert.equal(anzahl, 0)
    await assert.rejects(lstat(dirname(pfad)), { code: 'ENOENT' })
    process.env = { ...preview }
    assert.match(await seite(), /data-airalo-p2-grund="SNAPSHOT"/)
    assert.equal(await einmalig(pfad, optionen), 'fixture')
    assert.equal((await lstat(dirname(pfad))).mode & 0o7777, 0o700)
    assert.equal((await lstat(pfad)).mode & 0o7777, 0o600)
    const vorher = await readFile(pfad, 'utf8')
    await assert.rejects(einmalig(pfad, optionen), { code: 'EEXIST' })
    const html = await seite()
    assert.match(html, /SNAPSHOT \(synthetisch\)/)
    assert.match(html, /USD 72.45/)
    assert.match(html, /Ende 2026-01-31/)
    assert.match(html, /2025-09-05/)
    assert.match(html, /2026-12-29T12:00:00.000Z/)
    assert.match(html, /Aktualität nicht bestätigt/)
    assert.doesNotMatch(html + vorher, /PRIVATE_TEST|synth-jp|airalo\.com|11\.50|<rss/)
    assert.equal(GET().status, 404)
    assert.equal(POST().status, 404)
    await productionGesperrt()
    assert.equal(anzahl, 1)
    assert.equal(await readFile(pfad, 'utf8'), vorher)
  })

  await mitTestSnapshot(async pfad => {
    process.env = { ...original, ...offen, NODE_ENV: 'test', AIRALO_P2_SNAPSHOT: pfad }
    await mkdir(dirname(pfad), { mode: 0o700 })
    await writeFile(pfad, '{}', { flag: 'wx', mode: 0o600 })
    assert.match(await seite(), /data-airalo-p2-grund="SNAPSHOT"/)
    delete process.env.AIRALO_P2_SNAPSHOT
    assert.match(await seite(), /FIXTURE/)
  })
})

test('F201 Parallele Testverzeichnisse sind privat und gegenseitig gesperrt', async () => {
  const pfade = await Promise.all(['72.45', '89.00'].map(betrag => mitTestSnapshot(async pfad => {
    assert.equal((await lstat(dirname(dirname(pfad)))).mode & 0o7777, 0o700)
    await assert.rejects(einmalig(pfad, { umgebung: offen }), /GESCHLOSSEN/)
    await einmalig(pfad, {
      umgebung, jetzt,
      fetchImpl: async () => new Response(AIRALO_P2_SYNTHETISCHES_XML.replace('11.50', betrag)),
    })
    assert.equal((await snapshotLesen(pfad)).lesung.angebote[0]!.regulaer.betrag, Number(betrag))
    await mitTestSnapshot(async () => {
      await assert.rejects(snapshotLesen(pfad), /PFAD/)
      await assert.rejects(einmalig(pfad, { umgebung, fetchImpl: async () => new Response() }), /GESCHLOSSEN/)
    })
    return pfad
  })))
  assert.notEqual(pfade[0], pfade[1])
  for (const pfad of pfade) {
    await assert.rejects(lstat(dirname(dirname(pfad))), { code: 'ENOENT' })
    await assert.rejects(snapshotLesen(pfad), /PFAD/)
    await assert.rejects(einmalig(pfad, { umgebung: offen }), /GESCHLOSSEN/)
  }
})

test('F202 Ungeeignete Verzeichnisse sperren vor Reservierung und Abruf', async t => {
  let abrufe = 0
  const fetchImpl = async () => { abrufe++; return new Response() }
  for (const art of ['öffentlich', 'Datei', 'Symlink', 'fremde UID']) {
    await mitTestSnapshot(async pfad => {
      const ordner = dirname(pfad)
      if (art === 'Datei') await writeFile(ordner, 'test', { flag: 'wx', mode: 0o600 })
      else if (art === 'Symlink') await symlink(dirname(ordner), ordner)
      else await mkdir(ordner, { mode: 0o700 })
      if (art === 'öffentlich') await chmod(ordner, 0o755)
      const posix = process as { geteuid(): number }
      const uid = posix.geteuid()
      const mock = art === 'fremde UID' ? t.mock.method(posix, 'geteuid', () => uid + 1) : null
      try {
        await assert.rejects(einmalig(pfad, { umgebung, fetchImpl }), /ORDNER/, art)
        await assert.rejects(snapshotLesen(pfad), /ORDNER/, art)
      } finally {
        mock?.mock.restore()
      }
      await assert.rejects(lstat(pfad), { code: art === 'Datei' ? 'ENOTDIR' : 'ENOENT' })
    })
  }
  assert.equal(abrufe, 0)
})

test('F202 Reservierungen bleiben auch nach Fehlern und bei ungeeignetem Dateityp bestehen', async () => {
  let abrufe = 0
  const fetchImpl = async () => { abrufe++; return new Response(null, { status: 503 }) }
  await mitTestSnapshot(async pfad => {
    await assert.rejects(einmalig(pfad, { umgebung, fetchImpl }), /ANTWORT/)
    const vorher = await lstat(pfad)
    await assert.rejects(einmalig(pfad, { umgebung, fetchImpl }), { code: 'EEXIST' })
    assert.equal((await lstat(pfad)).ino, vorher.ino)
    assert.equal(vorher.size, 0)
  })
  for (const art of ['Symlink', 'Hardlink', 'Verzeichnis', 'öffentlich']) {
    await mitTestSnapshot(async pfad => {
      await mkdir(dirname(pfad), { mode: 0o700 })
      const ziel = join(dirname(pfad), 'ziel')
      await writeFile(ziel, 'unverändert', { flag: 'wx', mode: 0o600 })
      if (art === 'Symlink') await symlink(ziel, pfad)
      if (art === 'Hardlink') await link(ziel, pfad)
      if (art === 'Verzeichnis') await mkdir(pfad, { mode: 0o700 })
      if (art === 'öffentlich') {
        await writeFile(pfad, '{}', { flag: 'wx', mode: 0o600 })
        await chmod(pfad, 0o644)
      }
      const vorher = await lstat(pfad)
      await assert.rejects(snapshotLesen(pfad), /DATEI/, art)
      await assert.rejects(einmalig(pfad, { umgebung, fetchImpl }), { code: 'EEXIST' })
      assert.equal((await lstat(pfad)).ino, vorher.ino)
      assert.equal(await readFile(ziel, 'utf8'), 'unverändert')
    })
  }
  assert.equal(abrufe, 1)
})
