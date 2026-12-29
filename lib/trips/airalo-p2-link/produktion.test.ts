import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { airaloP2PreviewEntscheiden } from '@/lib/providers/airalo-link/preview-gate'

test('Production-Negativ: gesetztes Preview-Flag öffnet weder Gate noch Feeddaten', () => {
  const entscheid = airaloP2PreviewEntscheiden({
    VERCEL_ENV: 'production',
    NODE_ENV: 'production',
    AIRALO_P2_PREVIEW: '1',
    AIRALO_P2_PREVIEW_SCHUTZ: 'vercel-sso',
    AIRALO_P2_FEED_URL: 'https://www.airalo.com/products.xml',
  })
  assert.equal(entscheid.offen, false)
  assert.equal(entscheid.grund, 'PRODUCTION')

  const seite = readFileSync('app/airalo-feed-preview/page.tsx', 'utf8')
  const route = readFileSync('app/airalo-feed-preview/abruf/route.ts', 'utf8')
  const geschlossen = readFileSync('components/trips/organisieren/esim-link/FeedPreview.tsx', 'utf8')
  assert.equal(seite.includes('if (!entscheid.offen)'), true)
  assert.equal(route.includes('if (!entscheid.offen) return geschlossen'), true)
  assert.equal(geschlossen.includes('USD'), false)
  assert.equal(geschlossen.includes('11.50'), false)
  assert.equal(seite.includes('AIRALO_P2_SYNTHETISCHES_XML'), true)
})
