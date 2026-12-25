import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import Route from '@/components/trips/reiseplan/Route'
import TripWorkspacePlan from '@/components/trips/TripWorkspacePlan'
import { n12Reise } from '@/lib/trips/n12-chronology-1/fixture'
import { planStrecken } from '@/lib/trips/reiseplan'
import { referenzReise } from '@/lib/trips/ux-u1c-route-design-alignment-1/fixture'
import { routeModell } from '@/lib/trips/ux-u1c-route-design-alignment-1/route'
import { TRIP_MAP_PILOT_RELEASED } from '@/lib/maps/config'

const planProps = (reise: ReturnType<typeof referenzReise>, tagId: string | null) => ({
  reise,
  ohneTag: [] as typeof reise.ohneTag,
  kanonischerTagId: tagId,
  onTagWechseln: () => assert.fail('SSR darf keinen Tag wechseln'),
  onPunktAnlegen: async () => null,
  onPunktEntfernen: async () => null,
})

test('Reiseplan bleibt ohne Google-Freigabe eine vollständig nutzbare Routen- und Tagesfläche', () => {
  assert.equal(TRIP_MAP_PILOT_RELEASED, false)
  const reise = referenzReise()
  const route = renderToStaticMarkup(createElement(TripWorkspacePlan, planProps(reise, null)))
  assert.match(route, /data-u1b-route/)
  assert.match(route, /data-u1c-route/)
  assert.equal(route.includes('data-plan-map-canvas'), false)
  assert.equal(route.includes('data-trip-map'), false)
  assert.equal(route.includes('Google-Karte laden'), false)
  assert.equal(route.includes('maps.googleapis.com'), false)

  const tag = renderToStaticMarkup(createElement(TripWorkspacePlan, planProps(reise, reise.days[0]?.id ?? '')))
  assert.match(tag, /data-u1b-day/)
  assert.equal(tag.includes('Google-Karte laden'), false)
})

test('verbundene Reiseetappen behalten echte Schlüssel, Auswahl und sichere Transportsperren', () => {
  const reise = referenzReise()
  const route = routeModell(reise)
  const html = renderToStaticMarkup(createElement(Route, {
    reise,
    route: route.zeilen,
    strecken: planStrecken(reise),
    onHalt: () => assert.fail('SSR darf keine Navigation ausloesen'),
    onStrecke: () => assert.fail('SSR darf keine Verbindung auswaehlen'),
    onEdge: () => assert.fail('SSR darf keine Verbindung auswaehlen'),
  }))
  assert.match(html, /data-u1c-route/)
  assert.match(html, /data-u1c-lauf/)
  assert.match(html, /data-u1c-kante/)
  assert.match(html, /Bangkok/)
  assert.match(html, /Ko Chang/)
  assert.equal(html.includes('Google-Karte laden'), false)
})

test('die Route nennt den nächsten Halt ohne eine erfundene Empfehlung', () => {
  const reise = referenzReise()
  const route = routeModell(reise)
  const html = renderToStaticMarkup(createElement(Route, {
    reise,
    route: route.zeilen,
    strecken: planStrecken(reise),
    onHalt: () => {},
    onStrecke: () => {},
  }))
  assert.match(html, /Bangkok/)
  assert.equal(html.includes('Empfehlung:'), false)
  assert.equal(html.includes('Nächster Schritt:'), false)
  assert.equal(html.includes('Tagesdetails prüfen'), false)
})

test('Tage ohne Ziel bleiben eine eigene Zeile und behaupten keinen Aufenthalt', () => {
  const reise = n12Reise()
  const route = routeModell(reise)
  const reiseLauf = route.zeilen.find((row) => row.art === 'lauf' && row.lesart === 'reise-ohne-ziel')
  assert.ok(reiseLauf?.art === 'lauf')
  const html = renderToStaticMarkup(createElement(Route, {
    reise,
    route: route.zeilen,
    strecken: planStrecken(reise),
    onHalt: () => {},
    onStrecke: () => {},
  }))
  assert.match(html, /Unterwegs/)
  assert.equal(html.includes('Öffnet diesen Aufenthalt mit den zugehörigen Details.'), false)
})
