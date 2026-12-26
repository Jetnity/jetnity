// lib/layout/kopfleiste.test.ts
//
// Premium-Redesign PR A (A1): Öffentliche Seiten und Arbeitsbereich teilen EINEN Kopfbaustein
// (components/layout/KopfLeiste.tsx). Der Test rendert den echten Baustein serverseitig in beiden
// Varianten und prüft, dass Marke, Menüknopf, «Reise planen» und Kontomenü identisch entstehen,
// dass Slots ihren Platz bekommen und dass öffentliche Seiten ihr Kontomenü selbst füllen.
// Er ersetzt keinen Browser-Test: Sichtbarkeit und Masse messen scripts/premium-redesign-a/*.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import KopfLeiste, { type KopfVariante } from '@/components/layout/KopfLeiste'

function rendern(variante: KopfVariante, zusatz: Record<string, unknown> = {}) {
  return renderToStaticMarkup(
    createElement(KopfLeiste, {
      variante,
      menue: { offen: false, steuert: 'ziel-menue', onKlick: () => undefined },
      ...zusatz,
    }),
  )
}

function ohneVariante(html: string) {
  return html
    .replace(/ data-kopf-variante="[^"]*"/, '')
    .replace(/ class="kopf (kopf-oeffentlich|workspace-header)/, ' class="kopf')
    .replace(/ kopf-menue-oeffentlich| workspace-menu-button/, '')
    .replace(/ workspace-header-brand/, '')
    .replace(/ data-mitte=""/, '')
}

describe('KopfLeiste – ein Baustein für beide Kopfzeilen', () => {
  const oeffentlich = rendern('oeffentlich')
  const arbeitsbereich = rendern('arbeitsbereich')

  test('beide Varianten rendern dieselbe Struktur: Menü, Marke, Reise planen, Kontomenü', () => {
    for (const html of [oeffentlich, arbeitsbereich]) {
      assert.match(html, /<header[^>]*class="kopf /)
      assert.match(html, /<button[^>]*aria-label="Menü"[^>]*aria-controls="ziel-menue"[^>]*class="kopf-menue /)
      assert.match(html, /<a aria-label="Jetnity Startseite" class="kopf-marke[^"]*" href="\/">/)
      assert.match(html, /src="\/brand\/jetnity-logo\.png"/)
      assert.match(html, /<a class="kopf-planen workspace-button" href="\/planen">[\s\S]*?<span>Reise planen<\/span><\/a>/)
      assert.doesNotMatch(html, /workspace-primary/, 'die eine Hauptaktion steht im Inhalt der Seite, nicht im Kopf')
      assert.match(html, /<summary class="kopf-profil" aria-label="Kontomenü"/)
    }
  })

  test('ausser den Varianten-Merkmalen sind die Zeilen identisch', () => {
    assert.equal(ohneVariante(oeffentlich), ohneVariante(arbeitsbereich))
  })

  test('die Variante steht als Attribut und Klasse: öffentlich schaltet das Menü ab 48 rem aus, Arbeitsbereich ab 64 rem', () => {
    assert.match(oeffentlich, /data-kopf-variante="oeffentlich"/)
    assert.match(oeffentlich, /class="kopf kopf-oeffentlich"/)
    assert.match(oeffentlich, /class="kopf-menue kopf-menue-oeffentlich"/)
    assert.match(arbeitsbereich, /data-kopf-variante="arbeitsbereich"/)
    assert.match(arbeitsbereich, /class="kopf workspace-header"/)
    assert.match(arbeitsbereich, /class="kopf-menue workspace-menu-button"/)
    assert.match(arbeitsbereich, /class="kopf-marke workspace-header-brand"/)
  })

  test('Menü-Symbol: öffentlich wechselt zu «Schliessen», Arbeitsbereich öffnet nur', () => {
    const offen = (variante: KopfVariante) =>
      renderToStaticMarkup(
        createElement(KopfLeiste, { variante, menue: { offen: true, steuert: 'x', onKlick: () => undefined } }),
      )
    assert.match(offen('oeffentlich'), /aria-expanded="true"[^>]*>\s*<svg[^>]*lucide-x /)
    assert.match(offen('arbeitsbereich'), /aria-expanded="true"[^>]*>\s*<svg[^>]*lucide-menu /)
  })

  test('Slots: mitte, aktionen und darunter erscheinen an ihrem Platz', () => {
    const html = rendern('oeffentlich', {
      mitte: createElement('nav', { id: 'slot-mitte' }, 'M'),
      aktionen: createElement('div', { id: 'slot-aktionen' }, 'A'),
      darunter: createElement('div', { id: 'slot-darunter' }, 'D'),
    })
    const stelle = (id: string) => html.indexOf(`id="${id}"`)
    assert.ok(stelle('slot-mitte') > html.indexOf('class="kopf-links"'))
    assert.ok(stelle('slot-mitte') < html.indexOf('class="kopf-rechts"'))
    assert.ok(stelle('slot-aktionen') > html.indexOf('class="kopf-rechts"'))
    assert.ok(stelle('slot-aktionen') < html.indexOf('class="kopf-planen'))
    assert.ok(stelle('slot-darunter') > html.indexOf('</div></div>'))
    assert.match(html, /data-mitte=""/)
    assert.doesNotMatch(rendern('arbeitsbereich'), /data-mitte/)
  })

  test('inert wird an die Kopfzeile gereicht (offene Seitenleiste macht sie inert)', () => {
    assert.match(rendern('arbeitsbereich', { inert: true }), /<header[^>]*inert=""/)
    assert.doesNotMatch(rendern('arbeitsbereich', { inert: false }), /<header[^>]*inert/)
  })
})

describe('KopfLeiste – Kontomenü', () => {
  const navbar = readFileSync('components/layout/PublicNavbar.tsx', 'utf8')

  test('ohne Angabe steht der Inhalt des Arbeitsbereichs im Menü, mit Rechtlichem, weil es dort keinen Fuss gibt', () => {
    const html = rendern('arbeitsbereich')
    assert.match(html, /<a href="\/account\/settings">Einstellungen<\/a>/)
    assert.match(html, /<a href="\/impressum">Impressum<\/a>/)
    assert.doesNotMatch(html, /data-darstellung-wahl/)
    const shell = readFileSync('components/workspace/WorkspaceShell.tsx', 'utf8')
    assert.match(shell, /<DarstellungWahl theme=\{theme\} onWahl=\{setTheme\} \/>/)
  })

  test('öffentliche Seiten füllen es selbst: Sitzung und Darstellung, nichts aus dem Fuss', () => {
    const html = rendern('oeffentlich', { kontomenue: createElement('div', { id: 'slot-konto' }, 'K') })
    assert.match(html, /<div class="workspace-account-panel"><div id="slot-konto">K<\/div><\/div>/)
    assert.doesNotMatch(html, /Impressum|Datenquellen|Kontakt/)
    const slot = navbar.slice(navbar.indexOf('kontomenue={'), navbar.indexOf('darunter={'))
    assert.ok(slot.indexOf('links.map') < slot.indexOf('<DarstellungWahl'), 'zuerst die Person, dann die Darstellung')
    assert.ok(slot.indexOf('<DarstellungWahl') < slot.indexOf('vorgaenge.map'), 'Abmelden zuletzt')
    assert.match(navbar, /sitzung === 'konto' \? KONTO_LINKS/, 'Kontoziele nur mit Konto, damit ein Gast nicht in der Anmeldung landet')
    assert.match(slot, /sitzung === 'gast' \? <KontoAngebot \/>/, 'Gäste sehen dasselbe Angebot wie im Arbeitsbereich')
  })
})

describe('KopfLeiste – Grenzen des Bausteins', () => {
  const baustein = readFileSync('components/layout/KopfLeiste.tsx', 'utf8')
  const navbar = readFileSync('components/layout/PublicNavbar.tsx', 'utf8')
  const shell = readFileSync('components/workspace/WorkspaceShell.tsx', 'utf8')

  test('der Baustein trägt weder Sitzung noch Abmelden noch eine eigene Navigation', () => {
    assert.doesNotMatch(baustein, /signOut|getSession|onAuthStateChange|createBrowserClient|usePathname|HAUPTNAVIGATION/)
  })

  test('beide Kopfzeilen sind Verwendungen des Bausteins und bringen kein eigenes header-Markup mit', () => {
    assert.match(navbar, /<KopfLeiste\s+variante="oeffentlich"/)
    assert.match(shell, /<KopfLeiste\s+variante="arbeitsbereich"/)
    assert.doesNotMatch(navbar, /<header/)
    assert.doesNotMatch(shell, /<header/)
    assert.doesNotMatch(navbar, /jetnity-logo\.png/)
    assert.match(navbar, /KontoAngebot/)
    assert.doesNotMatch(shell, /WorkspaceAccountMenu/)
  })

  test('Auth-Wege bleiben in der öffentlichen Leiste: Sitzung, Abmelden, Nachlesen', () => {
    assert.match(navbar, /signOutAction/)
    assert.match(navbar, /GlobalesAbmeldenForm/)
    assert.match(navbar, /onAuthStateChange/)
  })
})
