// Erzeugt das eigenständige HTML nur im lokalen Testprozess.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildSync } from 'esbuild'
import { beispiele } from './beispiele'

export function vorschau() {
  const ordner = join(process.cwd(), 'lib/saved-offers/merkliste-m1-1/rp04')
  const start = JSON.stringify(beispiele()).replaceAll('<', '\\u003c')
  const { outputFiles } = buildSync({
    stdin: {
      resolveDir: ordner,
      loader: 'tsx',
      contents: `import { createRoot } from 'react-dom/client'
        import { Merkliste } from './Merkliste'
        createRoot(document.getElementById('app')).render(<Merkliste start={${start}} />)`,
    },
    write: false,
    platform: 'browser',
    bundle: true,
    minify: true,
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
  })
  const css = readFileSync(join(ordner, 'merkliste.css'), 'utf8')
  const js = outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
  return `<!doctype html><html lang="de-CH"><head><meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Merkliste · Jetnity · Lokale Vorschau</title><style>${css}</style>
    </head><body><div id="app"></div><script>${js}</script></body></html>`
}
