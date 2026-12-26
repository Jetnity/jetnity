import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import DiscoverCarsSuche from '@/components/trips/DiscoverCarsSuche'

test('ohne Anbieter-CMP-Freigabe bietet die Mietwagensuche nur sichere Alternativen', () => {
  const markup = renderToStaticMarkup(createElement(DiscoverCarsSuche))
  assert.match(markup, /Das Suchformular ist hier noch nicht freigegeben/)
  assert.match(markup, /Es wird nicht geladen, und DiscoverCars erhält dadurch keine Daten/)
  assert.match(markup, /Datenschutz von DiscoverCars/)
  assert.doesNotMatch(markup, /<iframe|>Suchformular laden</)
  assert.doesNotMatch(markup, /data-discovercars-zustand="sichtbar"/)
})
