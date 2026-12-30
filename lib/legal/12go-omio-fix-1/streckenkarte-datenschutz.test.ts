import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'

test('O14-R1 Datenschutz trennt das Laden der Streckenkarte vom externen Routenlink', async t => {
  t.mock.module('next/headers', {
    namedExports: { headers: async () => new Headers({ host: 'local.test' }) },
  })
  const { default: PrivacyPage } = await import('@/app/(public)/privacy/page')
  const html = renderToStaticMarkup(await PrivacyPage())
  const abschnitt = html.match(/<section id="streckenkarte"[^>]*>([\s\S]*?)<\/section>/)?.[1]
  assert.ok(abschnitt, 'Hinweise zur Streckenkarte fehlen auf /privacy')
  assert.match(html, /href="#streckenkarte"/)

  const texte = Array.from(abschnitt.matchAll(/<p>(.*?)<\/p>/gs), m => m[1]!.replace(/\s+/g, ' '))
  const karte = texte.find(text => text.includes('OpenStreetMap'))
  assert.ok(karte, 'Datenübermittlung an OpenStreetMap fehlt')
  assert.match(karte, /derzeit nicht freigeschaltet/)
  assert.match(karte, /Kartenkacheln nur, wenn du «Karte anzeigen»/)
  assert.match(karte, /ausdrückliche Einwilligung in alle optionalen Kategorien/)
  assert.match(karte, /OpenStreetMap erhält dabei deine IP-Adresse/)
  assert.match(karte, /Kartenausschnitt/)
  assert.match(karte, /Widerruf/)

  const route = texte.find(text => text.includes('Route in Google Maps'))
  assert.ok(route, 'Datenübermittlung beim Öffnen des Google-Maps-Links fehlt')
  assert.match(route, /auch ohne Marketing-Einwilligung/)
  assert.match(route, /Erst wenn du den Link öffnest, erhält Google deine IP-Adresse sowie Start und Ziel/)
  assert.match(route, /Koordinaten.*sonst den Ortsnamen/)
})
