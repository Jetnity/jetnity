import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

const hier = dirname(fileURLToPath(import.meta.url))

function quelle(relativ: string) {
  return readFileSync(join(hier, relativ), 'utf8')
}

describe('Mobile Accessibility 1 – Skip-Link und Inhaltsziel', () => {
  test('Skip-Link fokussiert das Ziel und respektiert Reduced Motion', () => {
    const skip = quelle('../../components/layout/SkipToContentLink.tsx')
    assert.match(skip, /scrollVerhalten/)
    assert.match(skip, /ziel\.focus/)
    assert.match(skip, /preventDefault/)
    assert.match(skip, /focus-visible:min-h-11/)
  })

  test('oeffentliche, Account- und Admin-Inhalte sind fokussierbar', () => {
    const publicLayout = quelle('../../components/workspace/PublicChrome.tsx')
    const accountLayout = quelle('../../app/account/layout.tsx')
    const workspace = quelle('../../components/workspace/WorkspaceShell.tsx')
    const adminLayout = quelle('../../app/(admin)/admin/layout.tsx')
    assert.match(publicLayout, /id="public-content"/)
    assert.match(publicLayout, /tabIndex=\{-1\}/)
    assert.match(accountLayout, /contentId="account-content"/)
    assert.match(publicLayout, /contentId="public-content"/)
    assert.match(workspace, /id=\{contentId\} tabIndex=\{-1\}/)
    assert.match(adminLayout, /id="admin-content"/)
    assert.match(adminLayout, /tabIndex=\{-1\}/)
  })
})

describe('Mobile Accessibility 1 – oeffentliche Leiste', () => {
  const navbar = quelle('../../components/layout/PublicNavbar.tsx')
  // PR A: Menüknopf und Symbole stehen im gemeinsamen Kopfbaustein.
  const kopf = quelle('../../components/layout/KopfLeiste.tsx')

  test('Mobile-Menue ist ein Disclosure mit Escape und Fokusrueckgabe', () => {
    assert.match(navbar, /steuert: MOBILE_NAV_ID/)
    assert.match(navbar, /offen: mobileOpen/)
    assert.match(kopf, /aria-controls=\{menue\.steuert\}/)
    assert.match(kopf, /aria-expanded=\{menue\.offen\}/)
    assert.match(navbar, /hidden=\{!mobileOpen\}/)
    assert.match(navbar, /inert=\{!mobileOpen\}/)
    assert.match(navbar, /key !== 'Escape'/)
    assert.match(navbar, /menuKnopf\.current\?\.focus/)
    assert.match(kopf, /<X className="h-5 w-5" aria-hidden="true" \/>/)
    assert.match(kopf, /<Menu className="h-5 w-5" aria-hidden="true" \/>/)
  })

  test('Ziele im Telefonmenü sind mindestens 44 px hoch, stehen untereinander und behalten den gemeinsamen Fokusring', () => {
    const menue = navbar.slice(navbar.indexOf('id={MOBILE_NAV_ID}'))
    assert.equal((menue.match(/min-h-12/g) ?? []).length, 2, 'Links und Hauptaktion je 48 px')
    assert.match(menue, /<ul className="grid gap-1">/)
    assert.equal(navbar.includes('grid-cols-2'), false)
    assert.doesNotMatch(navbar, /outline-none|ring-/, 'der zweifarbige Ring kommt aus styles/white-mint.css')
  })

  test('das Telefonmenü nennt nur Ziele der Seite; Sitzung und Darstellung stehen einmal im Kontomenü', () => {
    const menue = navbar.slice(navbar.indexOf('darunter={'), navbar.indexOf('/**\n * Ein sitzungsabhängiger Eintrag'))
    const konto = navbar.slice(navbar.indexOf('kontomenue={'), navbar.indexOf('darunter={'))
    assert.match(menue, /HAUPTNAVIGATION\.map/)
    assert.match(menue, /<GastCreateLink/)
    assert.doesNotMatch(menue, /Sitzungseintrag|DarstellungWahl|KONTO_LINKS/)
    assert.match(konto, /Sitzungseintrag/)
    assert.match(konto, /<DarstellungWahl theme=\{theme\} onWahl=\{setTheme\} \/>/)
    assert.match(navbar, /addEventListener\('pointerdown', daneben\)/, 'ein Tipp daneben schliesst das Menü')
  })
})

describe('Mobile Accessibility 1 – Footer, Nach oben, Formulare', () => {
  test('Footer-Links nutzen die 44-px-Trefferhoehe', () => {
    const footer = quelle('../../components/layout/Footer.tsx')
    const sitzung = quelle('../../components/layout/FooterSitzung.tsx')
    assert.match(footer, /min-h-11/)
    assert.equal(footer.includes('min-h-10'), false)
    assert.match(sitzung, /min-h-11/)
    assert.equal(sitzung.includes('min-h-10'), false)
  })

  test('Nach-oben respektiert Reduced Motion und zeigt Fokus', () => {
    const knopf = quelle('../../components/layout/BackToTop.tsx')
    assert.match(knopf, /type="button"/)
    assert.match(knopf, /scrollVerhalten/)
    assert.match(knopf, /focus-visible:ring-4/)
    assert.match(knopf, /aria-hidden="true"/)
    assert.match(knopf, /currentTarget\.blur/)
    assert.match(knopf, /inert=\{!sichtbar\}/)
    assert.match(knopf, /invisible pointer-events-none/)
    assert.equal(knopf.includes('return null'), false)
    assert.equal(knopf.includes(' hidden={!sichtbar}'), false)
  })

  test('Planen-Kernaktionen bleiben Tastatur-sichtbar', () => {
    const planner = quelle('../../components/trips/TripPlanner.tsx')
    const idee = quelle('../../components/trips/Reiseidee.tsx')
    const start = quelle('../../components/places/StartzielForm.tsx')
    // Den Fokusring zeichnet die gemeinsame Regel; ein Formular darf ihn nicht abschalten.
    assert.match(quelle('../../styles/white-mint.css'), /\.workspace-shell :where\(a, button, summary, input, select, textarea, \[tabindex\]\):focus-visible \{\s*outline: 2px solid/)
    assert.equal(planner.includes('outline-none'), false)
    assert.equal(idee.includes('outline-none'), false)
    assert.match(planner, /<ArrowRight className="h-4 w-4" aria-hidden="true" \/>/)
    assert.match(start, /aria-hidden="true"/)
  })
})
