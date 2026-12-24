/**
 * B04-R1: Isolated production build of the real GlobalError boundary —
 * not the browser harness alone. Compiles app/global-error.tsx with
 * NODE_ENV=production and asserts internals never reach the user-facing output.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import * as esbuild from 'esbuild'
import { createRequire } from 'node:module'

const hier = dirname(fileURLToPath(import.meta.url))
const wurzel = join(hier, '../../..')
const quellePfad = join(wurzel, 'app/global-error.tsx')

test('isolierter Production-Build von app/global-error.tsx ohne interne Meldungen', async () => {
  const verlangen = createRequire(import.meta.url)
  // Resolve JSX runtime the same way the app does.
  void verlangen('react/jsx-runtime')

  const gebaut = await esbuild.build({
    absWorkingDir: wurzel,
    entryPoints: [quellePfad],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'browser',
    jsx: 'automatic',
    minify: true,
    define: {
      'process.env.NODE_ENV': '"production"',
    },
    external: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
  })
  const js = gebaut.outputFiles[0]?.text ?? ''
  assert.ok(js.length > 100, 'Production-Bundle muss Inhalt haben')
  assert.match(js, /Das hat gerade nicht funktioniert/)
  assert.match(js, /Fehler-ID|info@jetnity\.ch/)
  // Production DCE / define must not leave the internal message path live.
  assert.doesNotMatch(js, /INTERNER_STACKTRACE/)
  assert.doesNotMatch(js, /error\.stack/)
  assert.doesNotMatch(js, /console\.error/)
  // Source still contains the dev-only message read; production define must
  // eliminate the visible <pre> branch that prints error.message.
  const roh = readFileSync(quellePfad, 'utf8')
  assert.match(roh, /error\?\.message/)
  assert.doesNotMatch(js, /error\?\.message/)
  assert.doesNotMatch(js, /Unbekannter Fehler/)
})
