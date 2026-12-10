import assert from 'node:assert/strict'
import test from 'node:test'
import '../../../scripts/server-only-test-register.mjs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { ReiseAenderungPruefbericht } from '@/components/trips/ReiseAenderungManuell'
import { aufenthaltFixture, aufenthaltFlugFixture } from '@/lib/trips/aufenthalt-fixture'
import { tripAuditV1 } from '@/lib/trips/trip-audit-v1/audit'
import { varianteAusprobieren } from './variante'

const seed = '12345678-6789-4567-8123-456789012345'

async function vorschauRendern(basis: ReturnType<typeof aufenthaltFixture>, eingabe: { duration: number } | { budgetAmount: number }) {
  const result = await varianteAusprobieren(basis, eingabe, seed, 'guest')
  assert(result.ok)
  const { bericht, vorschau } = result
  const html = renderToStaticMarkup(createElement(ReiseAenderungPruefbericht, { bericht, vorschau }))
  const aktuell = html.indexOf('Dein aktueller Reiseplan')
  const variante = html.indexOf('Deine ausprobierte Variante')
  const auswirkungen = html.indexOf('aria-label="Vollständige Auswirkungen"')
  assert(aktuell >= 0 && variante > aktuell && auswirkungen > variante)
  const karte = (start: number) => {
    const ende = html.indexOf('</article>', start)
    assert(ende > start && ende < auswirkungen)
    return html.slice(start, ende)
  }
  return { ...result, html, vorher: karte(aktuell), nachher: karte(variante) }
}

test('TL A · Unterkunftsstand ohne Einzelbefund ist auf der richtigen Vergleichsseite lesbar', async () => {
  const r = await vorschauRendern(aufenthaltFixture(), { duration: 8 })
  assert(r.html.includes('Welche Angebote oder Buchungen sind betroffen?'))
  for (const [seite, naechte] of [['vorher', 5], ['nachher', 7]] as const) {
    const plan = r.vorschau[seite]
    const audit = tripAuditV1(plan, plan.ohneTag, {})
    const unterkunft = audit.sections.find(s => s.domain === 'lodging')!
    assert.equal(unterkunft.coverage, 'partial')
    assert.equal(audit.findings.filter(f => f.domain === 'lodging').length, 0)
    assert(unterkunft.detail.startsWith(naechte + ' Nächte stehen im Reisekalender.'))
    assert(unterkunft.detail.includes('Zu welcher Etappe sie gehören, steht noch nicht fest.'))
    assert(!r[seite].includes((seite === 'vorher' ? 7 : 5) + ' Nächte stehen im Reisekalender.'))
    assert(r[seite].includes(unterkunft.detail), seite + ' · ' + unterkunft.detail)
    assert(r[seite].includes('Unterkunftsnächte · Teilweise bewertbar'))
  }
  assert.equal(r.bericht.begrenzt, false)
})

test('TL B · Budgetänderung mit Umsteigeflügen behält die Prüfgrenzen auf beiden Seiten der Vorschau', async () => {
  const r = await vorschauRendern(aufenthaltFlugFixture(), { budgetAmount: 800 })
  assert(r.html.includes('Was ändert sich in deiner Reise?'))
  // Beim reinen Budgetwechsel hat keine Buchung ihren Inhalt geändert.
  assert(!r.html.includes('Welche Angebote oder Buchungen sind betroffen?'))
  for (const seite of ['vorher', 'nachher'] as const) {
    const plan = r.vorschau[seite]
    const audit = tripAuditV1(plan, plan.ohneTag, {})
    const erwartet = [
      'Die tatsächliche Umsteigezeit ist mit den gespeicherten lokalen Zeiten nicht zuverlässig prüfbar.',
      'mit lokalem Datumswechsel. Eine Übernachtung an Bord ist damit nicht belegt.',
      'Amtliche Einreisehinweise sind derzeit nicht prüfbar.',
      'Preisstand unbekannt.',
      'Ein gemeinsam belegter Zeitbezug fehlt.',
      'Es liegen nur lokale Uhrzeiten vor.',
      'Nicht geprüft',
      ...audit.notChecked,
    ]
    assert(r[seite].includes('Flugplanung · Teilweise bewertbar'))
    assert(r[seite].includes('Einreise und Reisedokumente · Derzeit nicht prüfbar'))
    assert.deepEqual(erwartet.filter(text => !r[seite].includes(text)), [], seite + ' · fehlende Prüfgrenzen')
  }
  assert.equal(r.bericht.begrenzt, false)
})
