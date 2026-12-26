import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

import { zielHref } from '@/lib/places/auswahl'
import { neueReiseSchema } from '@/lib/trips/schema'
import {
  CREATE_PERSISTENZ_INTERESSEN,
  CREATE_PERSISTENZ_TEMPO,
  createEinstiegFuerGast,
  darfCreateModellAufrufen,
  gastCreateBelegungAusVorpruefung,
  gastCreateGate,
  gastCreateGateMeldung,
  gastCreateJetztPruefen,
  gastCreateVorNetzschritt,
  genericCreateCtaFuerSitzung,
  genericCreateHrefFuerGast,
  istGenerischerCreateHref,
  planenCreateGateSicht,
  planenVorbelegung,
  reiseCreateSchreibziel,
  REISE_CREATE_SITZUNG_UNKLAR,
  wunschAusIdee,
  wunschHinweise,
} from '@/lib/trips/create-entry'

const hier = dirname(fileURLToPath(import.meta.url))

function quelle(relativ: string) {
  return readFileSync(join(hier, relativ), 'utf8')
}

describe('TW6-A Create-Entry – Guest-One-Trip Gate', () => {
  test('Gast ohne Reise darf erstellen', () => {
    const gate = gastCreateGate({ angemeldet: false, aktiveReiseId: null })
    assert.equal(gate.erlaubt, true)
    assert.equal(darfCreateModellAufrufen(gate), true)
  })

  test('Gast mit aktiver Reise wird vor dem Modellaufruf blockiert', () => {
    const gate = gastCreateGate({ angemeldet: false, aktiveReiseId: 'trip-besteht' })
    assert.equal(gate.erlaubt, false)
    if (gate.erlaubt) throw new Error('unerwartet erlaubt')
    assert.equal(gate.grund, 'besteht')
    assert.equal(gate.bestehendeId, 'trip-besteht')
    assert.equal(darfCreateModellAufrufen(gate), false)
  })

  test('Konto darf trotz lokalem Restentwurf eine weitere Reise anlegen', () => {
    const gate = gastCreateGate({ angemeldet: true, aktiveReiseId: 'trip-rest' })
    assert.equal(gate.erlaubt, true)
    assert.equal(darfCreateModellAufrufen(gate), true)
  })

  test('leere Kennung zählt nicht als bestehende Reise', () => {
    assert.equal(gastCreateGate({ angemeldet: false, aktiveReiseId: '   ' }).erlaubt, true)
  })
})

describe('TW6-A Create-Entry – Gast-CTA', () => {
  test('ohne Reise führt der Einstieg nach /planen', () => {
    const cta = createEinstiegFuerGast(null)
    assert.equal(cta.art, 'erstellen')
    assert.equal(cta.href, '/planen')
    assert.equal(cta.label, 'Reise erstellen')
  })

  test('mit Reise gibt es keinen zweiten Create', () => {
    const cta = createEinstiegFuerGast({ id: 'trip-1' })
    assert.equal(cta.art, 'fortsetzen')
    assert.equal(cta.href, '/reisen/trip-1')
    assert.equal(cta.label, 'Reise fortsetzen')
  })
})

describe('TW6-TL-01 – Session-feste generische Create-CTAs', () => {
  const rest = { id: 'trip-rest' }

  test('Gast ohne Trip bleibt auf /planen', () => {
    const cta = genericCreateCtaFuerSitzung({
      createHref: '/planen',
      createLabel: 'Reise planen',
      sitzung: 'gast',
      aktiv: null,
    })
    assert.equal(cta.href, '/planen')
    assert.equal(cta.labelErsetzen, false)
    assert.equal(cta.label, 'Reise planen')
  })

  test('Gast mit aktivem Trip wird zur bestehenden Reise geführt', () => {
    const cta = genericCreateCtaFuerSitzung({
      createHref: '/planen',
      createLabel: 'Reise planen',
      sitzung: 'gast',
      aktiv: { id: 'trip-1' },
    })
    assert.equal(cta.href, '/reisen/trip-1')
    assert.equal(cta.labelErsetzen, true)
    assert.equal(cta.label, 'Reise fortsetzen')
  })

  test('Konto ohne Guest-Storage bleibt Create', () => {
    const cta = genericCreateCtaFuerSitzung({
      createHref: '/planen',
      createLabel: 'Reise planen',
      sitzung: 'konto',
      aktiv: null,
    })
    assert.equal(cta.href, '/planen')
    assert.equal(cta.labelErsetzen, false)
  })

  test('Konto + liegengebliebener Guest-Storage bleibt Create', () => {
    const cta = genericCreateCtaFuerSitzung({
      createHref: '/planen',
      createLabel: 'Reise planen',
      sitzung: 'konto',
      aktiv: rest,
    })
    assert.equal(cta.href, '/planen')
    assert.equal(cta.labelErsetzen, false)
    assert.equal(cta.label, 'Reise planen')
  })

  test('unbekannte Sitzung darf LocalStorage nicht als Gast lesen', () => {
    const cta = genericCreateCtaFuerSitzung({
      createHref: '/planen',
      createLabel: 'Reise planen',
      sitzung: 'unbekannt',
      aktiv: rest,
    })
    assert.equal(cta.href, '/planen')
    assert.equal(cta.labelErsetzen, false)
  })

  test('Login-/Transfer-Grenze: Helper ohne Sitzung remappt nicht', () => {
    const ziel = genericCreateHrefFuerGast('/planen', rest, 'unbekannt')
    assert.equal(ziel.href, '/planen')
    assert.equal(ziel.labelErsetzen, false)
  })

  test('Navbar, Footer, Homepage, 404 und /reisen teilen dieselbe Semantik', () => {
    const navbar = quelle('../../components/layout/PublicNavbar.tsx')
    const kopf = quelle('../../components/layout/KopfLeiste.tsx')
    const footer = quelle('../../components/layout/Footer.tsx')
    const start = quelle('../../app/(public)/page.tsx')
    const notFound = quelle('../../components/layout/NotFoundView.tsx')
    const reisen = quelle('../../app/(public)/reisen/page.tsx')
    const gastReisen = quelle('../../components/trips/GastReisen.tsx')
    const link = quelle('../../components/trips/GastCreateLink.tsx')

    assert.match(navbar, /GastCreateLink/)
    assert.equal(navbar.includes('nurCreate'), false)
    // PR A: Das «Reise planen» der Zeile kommt aus dem gemeinsamen Baustein, das des Mobile-Menüs bleibt in der Leiste.
    assert.equal((navbar.match(/<GastCreateLink/g) ?? []).length, 1)
    assert.equal((kopf.match(/<GastCreateLink/g) ?? []).length, 1)
    assert.match(navbar, /<KopfLeiste\s+variante="oeffentlich"/)

    assert.match(footer, /GastCreateLink/)
    assert.match(start, /GastCreateLink/)
    assert.match(notFound, /GastCreateLink/)

    const sitzung = quelle('../../components/layout/useSitzungsstand.ts')
    assert.match(link, /useSitzungsstand/)
    assert.match(sitzung, /standAusSitzung/)
    assert.match(sitzung, /getSession/)
    assert.match(link, /genericCreateCtaFuerSitzung/)
    assert.equal(link.includes('nurCreate'), false)

    const rahmenwahl = quelle('../../components/workspace/PublicChrome.tsx')
    const rahmen = quelle('../../components/workspace/WorkspaceShell.tsx')
    assert.match(rahmenwahl, /pathname === '\/reisen'/)
    assert.match(rahmenwahl, /if \(workspace\) return <WorkspaceShell/)
    assert.match(kopf, /<header[\s\S]*?<GastCreateLink createLabel="Reise planen"[^>]*>[\s\S]*?<\/GastCreateLink>[\s\S]*?<\/header>/)
    assert.match(rahmen, /<KopfLeiste\s+variante="arbeitsbereich"/)
    assert.match(link, /createHref = '\/planen'/)
    assert.doesNotMatch(reisen, /Neue Reise|<GastCreateLink/)
    assert.match(gastReisen, /createEinstiegFuerGast|gastReisenPrimaerCta/)
    assert.equal(gastReisen.includes('Neue Reise'), false)
  })
})

describe('TW6-TL-03 – generischer Helper darf zielspezifische Handoffs nicht umbiegen', () => {
  const bali = zielHref({ id: 'geonames:1650535', name: 'Bali' })
  assert.ok(bali)

  test('nacktes /planen ist generisch', () => {
    assert.equal(istGenerischerCreateHref('/planen'), true)
    assert.equal(istGenerischerCreateHref('/planen?'), true)
  })

  test('zielHref ist kein generischer Create-Href', () => {
    assert.equal(istGenerischerCreateHref(bali), false)
    assert.equal(istGenerischerCreateHref('/planen?ziel=Bali'), false)
    assert.equal(istGenerischerCreateHref('/planen?idee=Strand'), false)
    assert.equal(
      istGenerischerCreateHref('/planen?zielIds=geonames%3A2988507&zielIds=geonames%3A3169070'),
      false,
    )
    assert.equal(istGenerischerCreateHref('/planen?zielIds='), false)
    assert.equal(istGenerischerCreateHref('/planen?zielId='), false)
  })

  test('generisches /planen + aktive Reise -> Fortsetzen', () => {
    const ziel = genericCreateHrefFuerGast('/planen', { id: 'trip-lissabon' }, 'gast')
    assert.equal(ziel.href, '/reisen/trip-lissabon')
    assert.equal(ziel.labelErsetzen, true)
  })

  test('zielHref + aktive Reise bleibt semantisch ehrlich', () => {
    const ziel = genericCreateHrefFuerGast(bali, { id: 'trip-lissabon' }, 'gast')
    assert.equal(ziel.href, bali)
    assert.equal(ziel.labelErsetzen, false)
  })

  test('zielIds-Handoff wird nicht zum generischen Create umgeschrieben', () => {
    const href = '/planen?zielIds=geonames%3A2988507&zielIds=geonames%3A3169070'
    const ziel = genericCreateHrefFuerGast(href, { id: 'trip-lissabon' }, 'gast')
    assert.equal(ziel.href, href)
    assert.equal(ziel.labelErsetzen, false)
  })

  test('zielHref ohne Reise bleibt unverändert', () => {
    const ziel = genericCreateHrefFuerGast(bali, null, 'gast')
    assert.equal(ziel.href, bali)
    assert.equal(ziel.labelErsetzen, false)
  })

  test('keine ungetestete Helper-Nutzung an neuen Call-Sites', () => {
    const link = quelle('../../components/trips/GastCreateLink.tsx')
    const start = quelle('../../app/(public)/page.tsx')
    assert.match(link, /genericCreateCtaFuerSitzung/)
    assert.equal(link.includes('genericCreateHrefFuerGast('), false)
    assert.match(start, /zielHref/)
    assert.equal(start.includes('genericCreateHrefFuerGast'), false)
    assert.equal(start.includes('genericCreateCtaFuerSitzung'), false)
  })
})

describe('TW6-TL-02 – Zweittab-Race vor Ortsauflösung', () => {
  test('nach Vorschlag in Tab A blockiert der belegte Slot in Tab B den Netzschritt', () => {
    const nachVorschlag = gastCreateVorNetzschritt({
      angemeldet: false,
      aktiveReiseId: null,
    })
    assert.equal(nachVorschlag.erlaubt, true)

    const nachZweittab = gastCreateVorNetzschritt({
      angemeldet: false,
      aktiveReiseId: 'trip-aus-tab-b',
    })
    assert.equal(nachZweittab.erlaubt, false)
    if (nachZweittab.erlaubt) throw new Error('unerwartet erlaubt')
    assert.equal(nachZweittab.grund, 'besteht')
    assert.equal(nachZweittab.bestehendeId, 'trip-aus-tab-b')
    assert.equal(darfCreateModellAufrufen(nachZweittab), false)
  })

  test('Konto darf den Vorschlag trotz Rest-Gastspeicher übernehmen', () => {
    const gate = gastCreateVorNetzschritt({
      angemeldet: true,
      aktiveReiseId: 'trip-rest',
    })
    assert.equal(gate.erlaubt, true)
  })

  test('Reiseidee.uebernehmen prüft den Gate erneut vor vorschlagOrteAufloesen', () => {
    const datei = quelle('../../components/trips/Reiseidee.tsx')
    const uebernehmen = datei.slice(datei.indexOf('const uebernehmen'))
    const gate = uebernehmen.indexOf('gastCreateJetztPruefen')
    const orte = uebernehmen.indexOf('vorschlagOrteAufloesen')
    const persist = uebernehmen.indexOf('gastreiseAblegen')
    assert.ok(gate >= 0, 'uebernehmen muss gastCreateJetztPruefen nutzen')
    assert.ok(orte >= 0 && persist >= 0)
    assert.ok(gate < orte, 'Fail-fast muss vor der Ortsauflösung stehen')
    assert.ok(gate < persist)
    assert.ok(
      uebernehmen.indexOf('setVorschlag(null)') < 0 ||
        uebernehmen.indexOf('setVorschlag(null)') > orte,
      'Der Vorschlag darf beim Fail-fast nicht verworfen werden',
    )
  })
})

describe('TW6-A Create-Entry – Tempo-Wahrheit', () => {
  test('Persistenzdefault bleibt balanced und kompatibel zum Schema', () => {
    assert.equal(CREATE_PERSISTENZ_TEMPO, 'balanced')
    assert.deepEqual(CREATE_PERSISTENZ_INTERESSEN, [])

    const geprueft = neueReiseSchema.safeParse({
      clientRef: 'trip-tw6',
      title: 'Japan',
      destination: 'Japan',
      destinationPlaceId: 'geonames:1861060',
      origin: 'Zürich',
      originPlaceId: 'geonames:2657896',
      startDate: '2026-10-01',
      endDate: '2026-10-08',
      travellers: 2,
      pace: CREATE_PERSISTENZ_TEMPO,
      interests: CREATE_PERSISTENZ_INTERESSEN,
      travelWish: null,
    })
    assert.equal(geprueft.success, true)
    if (geprueft.success) assert.equal(geprueft.data.pace, 'balanced')
  })

  test('TripPlanner zeigt Tempo nicht als bewusste Nutzerwahl', () => {
    const datei = quelle('../../components/trips/TripPlanner.tsx')
    assert.equal(datei.includes('Reisetempo'), false)
    assert.equal(datei.includes('TEMPO_BEZEICHNUNG'), false)
    assert.equal(datei.includes('TRIP_PACES'), false)
    assert.equal(datei.includes('aria-pressed'), false)
    assert.equal(datei.includes("useState<TripPace>('balanced')"), false)
    assert.match(datei, /CREATE_PERSISTENZ_TEMPO/)
  })
})

describe('TW6-A Create-Entry – Input Truth', () => {
  test('fehlender Startort bleibt fehlend und wird nicht zu ZRH', () => {
    const vorbelegung = planenVorbelegung({
      zielId: 'geonames:1650535',
      zielName: 'Bali',
      idee: 'Strand',
      originId: 'airport:ZRH',
      originName: 'Zürich',
    })
    assert.equal(vorbelegung.destinationId, 'geonames:1650535')
    assert.equal(vorbelegung.destination, 'Bali')
    assert.equal(vorbelegung.idee, 'Strand')
    assert.equal(vorbelegung.originId, '')
    assert.equal(vorbelegung.origin, '')
    assert.deepEqual(vorbelegung.weitereZiele, [])
  })

  test('Routen-Vorbelegung trägt weitere bestätigte Ziele ohne Startort', () => {
    const vorbelegung = planenVorbelegung({
      zielId: 'geonames:2988507',
      zielName: 'Paris',
      weitereZiele: [{ id: 'geonames:3169070', name: 'Rom' }],
    })
    assert.equal(vorbelegung.destinationId, 'geonames:2988507')
    assert.deepEqual(vorbelegung.weitereZiele, [{ id: 'geonames:3169070', name: 'Rom' }])
    assert.equal(vorbelegung.originId, '')
  })

  test('Homepage-Handoff gibt nur zielId und optional idee weiter', () => {
    const auswahl = quelle('../places/auswahl.ts')
    assert.match(auswahl, /params\.set\('zielId'/)
    assert.match(auswahl, /params\.set\('idee'/)
    assert.equal(auswahl.includes("params.set('origin"), false)
    assert.equal(auswahl.includes('ZRH'), false)
  })

  test('TripPlanner startet ohne erfundenen Abreiseort', () => {
    const datei = quelle('../../components/trips/TripPlanner.tsx')
    assert.match(datei, /useState\(''\)/)
    assert.equal(/setOriginOrt\(\{\s*id:\s*'airport:ZRH'/.test(datei), false)
    assert.equal(datei.includes('Staatsbürgerschaft'), false)
    assert.equal(datei.includes('Reisepass'), false)
  })
})

describe('TW6-A Create-Entry – kein dritter Persistenzpfad', () => {
  test('Create-Persistenz bleibt auf den zwei /planen-Wegen plus Guest→Account', () => {
    const planner = quelle('../../components/trips/TripPlanner.tsx')
    const idee = quelle('../../components/trips/Reiseidee.tsx')
    const workspace = quelle('../../components/trips/TripWorkspace.tsx')

    assert.match(planner, /gastreiseAnlegen/)
    assert.match(idee, /gastreiseAblegen/)
    assert.equal(workspace.includes('gastreiseAnlegen'), false)
    assert.equal(workspace.includes('gastreiseAblegen'), false)
    assert.equal(workspace.includes('reiseAnlegen'), false)
  })

  test('Reiseidee prüft den Guest-Slot vor dem Modellaufruf', () => {
    const datei = quelle('../../components/trips/Reiseidee.tsx')
    const erzeugen = datei.slice(datei.indexOf('const erzeugen'))
    const gate = erzeugen.indexOf('gastCreateJetztPruefen')
    const modell = erzeugen.indexOf('vorschlagErzeugen')
    assert.ok(gate >= 0, 'Reiseidee muss gastCreateJetztPruefen im Erzeugen nutzen')
    assert.ok(modell >= 0, 'Reiseidee muss vorschlagErzeugen weiter nutzen')
    assert.ok(gate < modell, 'Fail-fast muss vor dem Modellaufruf stehen')
  })

  test('TripPlanner prüft den Guest-Slot vor Ortsbestätigung und Persistenz', () => {
    const datei = quelle('../../components/trips/TripPlanner.tsx')
    const absenden = datei.slice(datei.indexOf('const absenden'))
    const erste = absenden.indexOf('gastCreateJetztPruefen')
    const vorNetz = absenden.indexOf('gastCreateJetztPruefen', erste + 1)
    const orte = absenden.indexOf('reiseorteBestaetigen')
    const persist = absenden.indexOf('gastreiseAnlegen')
    assert.ok(erste >= 0 && vorNetz > erste && orte >= 0 && persist >= 0)
    assert.ok(erste < orte && erste < persist)
    assert.ok(vorNetz > erste && vorNetz < orte && vorNetz < persist)
  })

  test('GastReisen zeigt bei aktiver Reise keinen zweiten Create', () => {
    const datei = quelle('../../components/trips/GastReisen.tsx')
    assert.equal(datei.includes('Neue Reise'), false)
    assert.match(datei, /createEinstiegFuerGast|gastReisenPrimaerCta/)
  })

  test('GastArbeitsbereich behauptet bei fehlender Reise keine zweite Create-Reise', () => {
    const datei = quelle('../../components/trips/GastArbeitsbereich.tsx')
    assert.equal(datei.includes('Neue Reise'), false)
    assert.match(datei, /GastCreateLink/)
  })

  test('Homepage-Inspiration bleibt zielspezifischer Handoff, nicht ein dritter Create', () => {
    const start = quelle('../../app/(public)/page.tsx')
    assert.match(start, /zielHref/)
    assert.match(start, /GastCreateLink/)
    assert.equal(start.includes('gastreiseAnlegen'), false)
  })

  test('TW6-B progressive Ziele bleiben auf bestehender OrtSuche und trip_stages', () => {
    const planner = quelle('../../components/trips/TripPlanner.tsx')
    const aktionen = quelle('./aktionen.ts')
    const gast = quelle('./gastspeicher.ts')

    assert.match(planner, /Weiteres Ziel hinzufügen/)
    assert.match(planner, /weitereDestinationPlaceIds/)
    assert.equal(planner.includes('onDrag'), false)
    assert.equal(planner.includes('draggable'), false)
    assert.equal(planner.includes('vorschlagErzeugen'), false)
    assert.equal(planner.includes('Staatsbürgerschaft'), false)
    assert.equal(planner.includes('Reisepass'), false)
    assert.match(aktionen, /createZieleGraph/)
    assert.match(aktionen, /weitereZielIds/)
    assert.match(gast, /createZieleGraph/)
    assert.equal(aktionen.includes('ZRH'), false)
  })

  test('D0-Metadata-/robots-/sitemap-Dateien bleiben Create-fremd', () => {
    const planen = quelle('../../app/(public)/planen/page.tsx')
    const robots = quelle('../../app/robots.ts')
    const sitemap = quelle('../../app/sitemap.ts')

    assert.match(planen, /planenRobots/)
    assert.match(planen, /kanonischeUrl\('\/planen'\)/)
    assert.equal(planen.includes('weitereDestinationPlaceIds'), false)
    assert.equal(robots.includes('weitereDestinationPlaceIds'), false)
    assert.equal(sitemap.includes('weitereDestinationPlaceIds'), false)
  })

  test('/planen-Metadata-Vertrag bleibt unangetastet', () => {
    const datei = quelle('../../app/(public)/planen/page.tsx')
    assert.match(datei, /planenRobots/)
    assert.match(datei, /kanonischeUrl\('\/planen'\)/)
    assert.equal(datei.includes('canonical: kanonischeUrl(`/planen?'), false)
    assert.match(datei, /PlanenCreateGate/)
  })

  test('PlanenCreateGate liest den Titel ohne Loader-Migration', () => {
    const datei = quelle('../../components/trips/PlanenCreateGate.tsx')
    assert.equal(datei.includes('gastspeicherLaden'), false)
    assert.match(datei, /<Statuskarte/)
    assert.match(quelle('../../components/ui/statuskarte.tsx'), /overflow-wrap:anywhere/)
    assert.match(datei, /gastCreateBelegungLesen/)
    // Eine Reise aus einer früheren Fassung bekommt ihre Adresse erst unter «Meine Reisen»; «Erneut prüfen» allein wäre eine Sackgasse.
    assert.match(datei, /sicht\.art === 'besteht' \? `\/reisen\/\$\{sicht\.bestehendeId\}` : '\/reisen'/)
  })

  test('PlanenCreateGate zeigt vor der Beobachtung kein Create-Formular', () => {
    const sicht = planenCreateGateSicht({
      angemeldet: false,
      beobachtet: false,
      belegung: null,
    })
    assert.equal(sicht.art, 'warte')
    assert.equal(
      planenCreateGateSicht({
        angemeldet: true,
        beobachtet: false,
        belegung: null,
      }).art,
      'kinder',
    )
  })
})

describe('Guest active draft preservation – create gate', () => {
  test('ungültige oder unlesbare Belegung blockiert Modell und Persistenz', () => {
    for (const belegung of [
      { art: 'ungueltig' } as const,
      { art: 'speicher_unlesbar' } as const,
      { art: 'nicht_beobachtet' } as const,
      { art: 'belegt_ohne_kennung' } as const,
    ]) {
      const gate = gastCreateGate({ angemeldet: false, belegung })
      assert.equal(gate.erlaubt, false)
      assert.equal(darfCreateModellAufrufen(gate), false)
      if (gate.erlaubt) throw new Error('unerwartet erlaubt')
      const meldung = gastCreateGateMeldung(gate)
      assert.equal(/verloren|wiederherstell|kein Entwurf/i.test(meldung), false)
    }
  })

  test('Konto bleibt unabhängig von ungültigem Gastspeicher', () => {
    const gate = gastCreateJetztPruefen(true)
    assert.equal(gate.erlaubt, true)
    assert.equal(
      gastCreateGate({
        angemeldet: true,
        belegung: { art: 'ungueltig' },
      }).erlaubt,
      true,
    )
  })

  test('Vorprüfung wird ohne Loader-Kennung zur Create-Belegung', () => {
    assert.deepEqual(gastCreateBelegungAusVorpruefung({ art: 'nicht_im_browser' }), {
      art: 'nicht_beobachtet',
    })
    assert.deepEqual(gastCreateBelegungAusVorpruefung({ art: 'speicher_unlesbar' }), {
      art: 'speicher_unlesbar',
    })
    assert.deepEqual(gastCreateBelegungAusVorpruefung({ art: 'ungueltig' }), { art: 'ungueltig' })
    assert.deepEqual(gastCreateBelegungAusVorpruefung({ art: 'fehlend' }), { art: 'fehlend' })
    assert.deepEqual(gastCreateBelegungAusVorpruefung({ art: 'gueltig' }, 'trip-1'), {
      art: 'gueltig',
      id: 'trip-1',
    })
  })

  test('gültige und fehlende Belegung bleiben beim bestehenden Vertrag', () => {
    const frei = gastCreateGate({ angemeldet: false, belegung: { art: 'fehlend' } })
    assert.equal(frei.erlaubt, true)
    const belegt = gastCreateGate({
      angemeldet: false,
      belegung: { art: 'gueltig', id: 'trip-1' },
    })
    assert.equal(belegt.erlaubt, false)
    if (belegt.erlaubt) throw new Error('unerwartet erlaubt')
    assert.equal(belegt.grund, 'besteht')
    assert.equal(belegt.bestehendeId, 'trip-1')
  })

  test('Gate-Sicht unterscheidet ungültig, unlesbar, gültig und frei', () => {
    assert.equal(
      planenCreateGateSicht({
        angemeldet: false,
        beobachtet: true,
        belegung: { art: 'ungueltig' },
      }).art,
      'ungueltig',
    )
    assert.equal(
      planenCreateGateSicht({
        angemeldet: false,
        beobachtet: true,
        belegung: { art: 'speicher_unlesbar' },
      }).art,
      'unlesbar',
    )
    const besteht = planenCreateGateSicht({
      angemeldet: false,
      beobachtet: true,
      belegung: { art: 'gueltig', id: 'trip-1' },
      aktivTitel: 'Japan',
    })
    assert.equal(besteht.art, 'besteht')
    if (besteht.art !== 'besteht') throw new Error('erwartet besteht')
    assert.equal(besteht.bestehendeId, 'trip-1')
    assert.equal(besteht.titel, 'Japan')
    assert.equal(
      planenCreateGateSicht({
        angemeldet: false,
        beobachtet: true,
        belegung: { art: 'fehlend' },
      }).art,
      'kinder',
    )
    const legacy = planenCreateGateSicht({
      angemeldet: false,
      beobachtet: true,
      belegung: { art: 'gueltig', id: 'trip-legacy', titel: 'Barcelona' },
      aktivTitel: 'Barcelona',
    })
    assert.equal(legacy.art, 'besteht')
    if (legacy.art !== 'besteht') throw new Error('erwartet besteht')
    assert.equal(legacy.bestehendeId, 'trip-legacy')
    assert.equal(legacy.titel, 'Barcelona')
    const ohneKennung = planenCreateGateSicht({
      angemeldet: false,
      beobachtet: true,
      belegung: { art: 'belegt_ohne_kennung', titel: 'Ohne Id' },
      aktivTitel: 'Ohne Id',
    })
    assert.equal(ohneKennung.art, 'belegt_ohne_kennung')
    if (ohneKennung.art !== 'belegt_ohne_kennung') throw new Error('erwartet belegt_ohne_kennung')
    assert.equal(ohneKennung.titel, 'Ohne Id')
    assert.equal('bestehendeId' in ohneKennung, false)
    assert.equal(/verloren|wiederherstell|kein Entwurf/i.test(ohneKennung.neben), false)
    assert.match(ohneKennung.neben, /Öffne sie zuerst unter «Meine Reisen»\./)
  })
})

describe('Text aus «Jetnity Pro» landet beim Wechsel unter «Wünsche»', () => {
  const idee = 'Zwei Erwachsene und ein Kind (8), Schweizer und deutsche Pässe, Lissabon, Porto und Marrakesch, wenig Hotelwechsel.'

  test('leeres Feld übernimmt den Text unverändert und ungekürzt', () => {
    assert.deepEqual(wunschAusIdee({ wunsch: '', zuletztUebernommen: null, idee: `  ${idee}\n`, maximum: 1000 }), { wunsch: idee, gekuerzt: false })
    assert.deepEqual(wunschAusIdee({ wunsch: '   ', zuletztUebernommen: null, idee, maximum: 1000 }), { wunsch: idee, gekuerzt: false })
  })

  test('eigener Wunsch der Person bleibt stehen', () => {
    assert.equal(wunschAusIdee({ wunsch: 'ruhige Tage am Meer', zuletztUebernommen: null, idee, maximum: 1000 }), null)
    assert.equal(wunschAusIdee({ wunsch: 'ruhige Tage am Meer', zuletztUebernommen: idee, idee: `${idee} Neu`, maximum: 1000 }), null)
  })

  test('unveränderter, zuvor übernommener Text folgt einem geänderten Ideentext', () => {
    assert.deepEqual(wunschAusIdee({ wunsch: idee, zuletztUebernommen: idee, idee: `${idee} Juni`, maximum: 1000 }), { wunsch: `${idee} Juni`, gekuerzt: false })
    assert.equal(wunschAusIdee({ wunsch: idee, zuletztUebernommen: idee, idee, maximum: 1000 }), null)
  })

  test('leere Idee ändert nichts; Überlänge wird auf das Feldmaximum gekürzt und so gemeldet', () => {
    assert.equal(wunschAusIdee({ wunsch: '', zuletztUebernommen: null, idee: '  \n ', maximum: 1000 }), null)
    const lang = 'a'.repeat(1500)
    assert.deepEqual(wunschAusIdee({ wunsch: '', zuletztUebernommen: null, idee: lang, maximum: 1000 }), { wunsch: 'a'.repeat(1000), gekuerzt: true })
  })

  test('nur Weitergabe im Speicher der Seite: keine Speicherung, kein Modell, keine geratenen Felder', () => {
    const helfer = quelle('../../components/trips/PlanenEinstiegNavigation.tsx')
    const planer = quelle('../../components/trips/TripPlanner.tsx')
    const idee = quelle('../../components/trips/Reiseidee.tsx')
    assert.match(idee, /usePlanenIdeeMelden\(freitext\)/)
    assert.match(helfer, /aktuellerWeg\.current === 'idee' && naechster === 'manuell'/)
    for (const verboten of ['localStorage', 'sessionStorage', 'fetch(', 'vorschlagErzeugen']) assert.equal(helfer.includes(verboten), false, verboten)
    const uebernahme = planer.slice(planer.indexOf('const mitnahme = usePlanenMitnahme()'), planer.indexOf('const [zuordnungAktiv'))
    assert.match(uebernahme, /setTravelWish\(uebernahme\.wunsch\)/)
    for (const geraten of ['setDestination', 'setStartDate', 'setEndDate', 'setTravellers', 'setBudget', 'setOrigin']) assert.equal(uebernahme.includes(geraten), false, geraten)
    assert.match(uebernahme, /Ziele, Daten und Reisende trägst du hier selbst ein\./)
  })
})

describe('Wunschtext: Hinweis, wo Kinder- und Pass-Angaben hingehören', () => {
  test('erkennt Kinder ohne Anzahl oder Alter abzuleiten', () => {
    for (const text of [
      'Familienreise nach Südtirol, zwei Erwachsene und zwei Kinder, eine Woche Natur.',
      'Wir reisen mit unserem Sohn (4) und Kinderwagen',
      'mit Baby und Kleinkind',
      'Ferien mit den Enkelkindern',
      'travelling with kids',
    ]) assert.deepEqual(wunschHinweise(text), { kinder: true, paesse: false }, text)
  })

  test('erkennt Pässe, Staatsangehörigkeit und Visum', () => {
    for (const text of [
      'Ich habe einen Schweizer und einen serbischen Pass.',
      'Zwei Pässe, brauchen wir ein Visum für Marokko?',
      'Doppelbürgerin, Staatsangehörigkeit DE und CH',
      'Reisepässe laufen bald ab',
    ]) assert.equal(wunschHinweise(text).paesse, true, text)
  })

  test('kein Hinweis bei unverwandten Wörtern', () => {
    for (const text of [
      'lokale Restaurants, wenig Hotelwechsel und zwei ruhige Tage am Meer.',
      'Umsteigen in Passau, Kindle mitnehmen, Kompass kaufen',
      'Passagierschiff und Passeggiata',
      '',
    ]) assert.deepEqual(wunschHinweise(text), { kinder: false, paesse: false }, text)
  })

  test('Formular zeigt den Hinweis unter «Wünsche» und sagt, dass der Text nicht ausgewertet wird', () => {
    const quelle = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../components/trips/TripPlanner.tsx'), 'utf8')
    assert.match(quelle, /const hinweise = wunschHinweise\(travelWish\)/)
    assert.match(quelle, /data-wunsch-hinweis="kinder"/)
    assert.match(quelle, /data-wunsch-hinweis="paesse"/)
    assert.match(quelle, /Jetnity liest deinen Wunschtext dafür nicht automatisch aus\./)
    assert.ok(quelle.indexOf('id="wunsch-hinweis"') < quelle.indexOf('data-wunsch-hinweise'))
  })
})


describe('Workspace W1 – Session-Wechsel darf nie zur falschen Gastablage führen', () => {
  test('Gast bleibt Gast, aber eine später bestätigte Anmeldung gewinnt vor dem Write', () => {
    assert.equal(reiseCreateSchreibziel(false, 'gast'), 'gast')
    assert.equal(reiseCreateSchreibziel(false, 'konto'), 'konto')
    assert.equal(reiseCreateSchreibziel(true, 'konto'), 'konto')
    assert.equal(gastCreateGate({ angemeldet: true, aktiveReiseId: 'trip-alter-entwurf' }).erlaubt, true)
  })

  test('Logout und Auth-Ungewissheit erzeugen keinen ungewollten Gastentwurf', () => {
    assert.equal(reiseCreateSchreibziel(true, 'gast'), 'blockiert')
    assert.equal(reiseCreateSchreibziel(true, 'unbekannt'), 'blockiert')
    assert.equal(reiseCreateSchreibziel(false, 'unbekannt'), 'blockiert')
    assert.match(REISE_CREATE_SITZUNG_UNKLAR, /Anmeldung konnte vor dem Speichern nicht bestätigt werden/)
  })

  test('Formular prüft die Server-Sitzung nach Ortsbestätigung und vor der einzigen Gast-Persistenz', () => {
    const planer = quelle('../../components/trips/TripPlanner.tsx')
    const action = quelle('./aktionen.ts')
    assert.match(planer, /reiseCreateSitzungsstandLesen/)
    assert.match(planer, /async function frischeCreateSitzungLesen\(\)/)
    assert.match(planer, /catch \{\s+return 'unbekannt' as const/)
    assert.match(planer, /reiseCreateSchreibziel\(angemeldet, await frischeCreateSitzungLesen\(\)\)/)
    assert.match(planer, /if \(schreibziel === 'konto'\)/)
    assert.match(planer, /if \(schreibziel === 'gast'\)/)
    assert.match(planer, /if \(schreibziel === 'blockiert'\)/)
    const frisch = planer.indexOf("const schreibziel = reiseCreateSchreibziel(angemeldet, await frischeCreateSitzungLesen())", planer.indexOf('const orte = await reiseorteBestaetigen'))
    const konto = planer.indexOf('const ergebnis = await reiseAnlegen(', frisch)
    const gast = planer.indexOf('const reise = gastreiseAnlegen(entwurf, orte)', frisch)
    assert.ok(frisch >= 0 && konto > frisch && gast > konto)
    assert.match(action, /client\.auth\.getSession\(\)/)
    assert.match(action, /if \(!sessionData\.session\) return 'gast'/)
    assert.match(action, /client\.auth\.getUser\(\)/)
    assert.match(action, /return !userError && userData\.user \? 'konto' : 'unbekannt'/)
  })
})
