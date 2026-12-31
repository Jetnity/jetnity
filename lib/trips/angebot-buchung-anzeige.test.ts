import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { leistungsstand, W3_STATUS_TEXT, preisstandText, suchzeitText } from './angebot-buchung-anzeige'
import { LeistungsStatus, GespeicherterPreisstand, PreisstandHinweis, ExterneAngeboteHinweis, ORGANISIEREN_HINWEIS } from '@/components/trips/LeistungsStatus'
import { kostenStand } from '@/lib/trips/kostenbild'
import { fixture } from '@/scripts/direct-trip-editing-1/fixture'
import type { TripItem } from '@/types/trips'

test('W3: four categories do not infer a provider booking from names, links, amounts or timestamps', () => {
 const example = fixture().days[3].items[0]!
 for (const kind of ['flight','stay','rental_car','activity'] as const) {
  const punkt:TripItem = {...example,kind,bookingStatus:'unconfirmed',bookingSource:null,priceAmount:79,priceCurrency:'CHF',provider:'viator',externalRef:'CONFIRMED',bookingUrl:'https://www.viator.com/',bookingConfirmedAt:'2026-11-24T12:00:00Z'}
  const snapshot=structuredClone(punkt)
  assert.equal(leistungsstand(punkt),'unverbindliches_angebot')
  assert.equal(kostenStand(punkt),'ausgewaehlt')
  assert.deepEqual(punkt,snapshot)
  assert.equal(leistungsstand({...punkt, bookingStatus:'booked'}),'unverbindliches_angebot')
  assert.equal(leistungsstand({...punkt,bookingStatus:'booked',bookingSource:'provider' as unknown as TripItem['bookingSource']}),'unverbindliches_angebot')
  const own={...punkt, bookingStatus:'booked',bookingSource:'user'} as const
  assert.equal(leistungsstand(own),kind==='activity'?'unverbindliches_angebot':'vom_nutzer_markiert')
 }
 assert.equal(W3_STATUS_TEXT.anbieter_bestaetigt,'Vom Anbieter bestätigte Buchung')
})

test('W3: render status and unknown price separately without fake price, timestamp or confirmation', () => {
 const offer=renderToStaticMarkup(createElement(LeistungsStatus,{stand:'unverbindliches_angebot'}))
 const own=renderToStaticMarkup(createElement(LeistungsStatus,{stand:'vom_nutzer_markiert'}))
 assert.match(offer,/Noch nicht gebucht/)
 assert.match(offer,/data-status-siegel="gewaehlt"/)
 assert.match(own,/Von dir als gebucht markiert/)
 assert.match(own,/data-status-siegel="gebucht"/)
 assert.doesNotMatch(offer+own,/Vom Anbieter bestätigte Buchung/)
 const saved=renderToStaticMarkup(createElement(GespeicherterPreisstand,{punkt:{priceAmount:79,priceCurrency:'CHF'}}))
 assert.match(saved,/gespeicherter Preis/)
 assert.doesNotMatch(saved,/Preisstand unbekannt/)
 const missing=renderToStaticMarkup(createElement(GespeicherterPreisstand,{punkt:{priceAmount:null,priceCurrency:null}}))
 assert.equal(missing, '')
})

test('W3: provider search timestamp is explicit; missing or invalid values never become now', () => {
 const zeit=Date.parse('2026-11-24T12:30:00Z')
 assert.match(suchzeitText(zeit)!,/13:30/)
 assert.match(preisstandText(zeit),/Preis aus Suche vom/)
 assert.match(preisstandText(zeit),/Schweiz/)
 for(const invalid of [null,undefined,NaN,Infinity,-1,0,1e20]) assert.equal(preisstandText(invalid),'Preis beim Anbieter prüfen, er kann sich ändern')
 const html=renderToStaticMarkup(createElement(PreisstandHinweis,{suchzeit:zeit}))
 assert.match(html,/Preis aus Suche vom/)
 assert.match(html,/er kann sich ändern/)
})

test('W3: existing workspace surfaces use shared display and never claim refreshed rental detail timestamp', () => {
 for(const path of ['reiseplan/PlanEintrag.tsx','reiseplan/Strecke.tsx','TripWorkspaceDetail.tsx','organisieren/OrganisierenBestand.tsx','FlugBestand.tsx','UnterkunftBestand.tsx','MietwagenBereich.tsx','FlugKarte.tsx','HotelKarte.tsx','AktivitaetKarte.tsx','rental/Offers.tsx','ViatorPruefung.tsx']) assert.match(readFileSync('components/trips/'+path,'utf8'), /LeistungsStatus/,path)
 const rental=readFileSync('components/trips/rental/DiscoverCarsMietwagen.tsx','utf8')
 assert.match(rental,/data\.result\.searchedAt/)
 assert.match(rental,/next\.delete\(data\.offer\.offer_id\)/)
 assert.match(rental,/suchzeit=\{preiszeiten\.get\(o\.offer_id\)\}/)
 assert.match(readFileSync('components/trips/organisieren/Suchabschnitt.tsx','utf8'),/ExterneAngeboteHinweis/)
 assert.match(readFileSync('components/trips/ReiseAenderungBuchungshinweise.tsx','utf8'),/Preisstand unbekannt/)
})

test('ORGANISIEREN-HINWEISE-5: compact notice sits by the search heading; default notice stays unchanged', () => {
 const abschnitt = readFileSync('components/trips/organisieren/Suchabschnitt.tsx','utf8')
 assert.match(abschnitt, /<ExterneAngeboteHinweis kompakt \/>/)
 assert.doesNotMatch(abschnitt, /border-t border-border/)
 assert.match(abschnitt, /<\/h2>\s*<ExterneAngeboteHinweis kompakt \/>/)
 assert.doesNotMatch(abschnitt, /<\/div>\s*<ExterneAngeboteHinweis kompakt \/>/)
 const standard = renderToStaticMarkup(createElement(ExterneAngeboteHinweis, { provision: true }))
 assert.match(standard, /Preise und Verfügbarkeit kommen vom jeweiligen Anbieter/)
 assert.match(standard, /Bei einer Buchung kann Jetnity eine Provision erhalten/)
 assert.doesNotMatch(standard, /Buchung erst mit Anbieterbestätigung/)
 const kompakt = renderToStaticMarkup(createElement(ExterneAngeboteHinweis, { kompakt: true }))
 assert.match(kompakt, new RegExp(ORGANISIEREN_HINWEIS.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
 assert.doesNotMatch(kompakt, /border-t|border |bg-card|rounded-/)
 assert.equal(ORGANISIEREN_HINWEIS, 'Preise und Verfügbarkeit beim Anbieter. Gebucht ist erst, was der Anbieter bestätigt. Jetnity kann eine Provision erhalten.')
})

test('FLUG-INLINE-P1: flight results stay in document flow without dialog, fullscreen or overlay', () => {
 const ergebnisse = readFileSync('components/trips/organisieren/fluege/Flugergebnisse.tsx','utf8')
 const css = readFileSync('components/trips/organisieren/fluege/flugsuche.css','utf8')
 const suche = readFileSync('components/trips/organisieren/Flugsuche.tsx','utf8')
 assert.match(ergebnisse, /<section/)
 assert.match(ergebnisse, /flugRahmen/)
 assert.match(ergebnisse, /Erneut laden/)
 assert.doesNotMatch(ergebnisse, /<dialog|showModal|\.show\(|flug-expanded|Maximize2|Minimize2|aria-modal|backdrop/)
 assert.doesNotMatch(css, /flug-expanded|::backdrop|position:\s*fixed|border-radius|border:\s*1px/)
 assert.match(css, /\.flug-results/)
 assert.match(suche, /<Flugergebnisse/)
 assert.doesNotMatch(suche, /showModal|<dialog/)
})
