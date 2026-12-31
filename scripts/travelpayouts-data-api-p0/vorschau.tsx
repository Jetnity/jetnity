import 'server-only'
import { readFileSync } from 'node:fs'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { pruefeAuswahl, reisetage, wunschtag, type Ergebnis, type Tagespreis } from '@/lib/travelpayouts-data-api-p0/vertrag'

const chf = (rappen: number) => new Intl.NumberFormat('de-CH', {
  minimumFractionDigits: rappen % 100 ? 2 : 0, maximumFractionDigits: 2,
}).format(rappen / 100)
const tagText = (tag: string, format: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('de-CH', { ...format, timeZone: 'UTC' }).format(new Date(tag + 'T00:00:00Z'))
const kurz = (tag: string) => tagText(tag, { day: 'numeric', month: 'short' })
const lang = (tag: string) => tagText(tag, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const zeit = (ms: number) => new Intl.DateTimeFormat('de-CH', {
  timeZone: 'Europe/Zurich', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
}).format(ms)
const meldung = {
  deaktiviert: 'Die Preisorientierung ist ausgeschaltet.',
  ungueltig: 'Bitte prüfe Strecke und Reisedaten.',
  fehler: 'Die Preise konnten nicht zuverlässig geprüft werden.',
  limit: 'Die Preisorientierung ist vorübergehend pausiert.',
  leer: 'Für diese Reisetage liegen keine vergleichbaren Preise vor.',
  veraltet: 'Die Preisangaben sind abgelaufen.',
}

function aktuell(e: Ergebnis, jetzt: number) {
  if (e.status !== 'orientierung' || !pruefeAuswahl(e.auswahl, jetzt)) return []
  const tage = reisetage(e.auswahl, jetzt)
  return e.preise.filter(p => tage.includes(p.tag) && p.gefunden <= jetzt && jetzt < p.bis)
}

// Schmale Übergabe an ein späteres Suchfeld. Keine Reise und kein Suchauftrag.
export function ausgewaehltesDatum(e: Ergebnis, wert: string, jetzt: number): string | null {
  return aktuell(e, jetzt).some(p => p.tag === wert) ? wert : null
}

function differenz(p: Tagespreis, basis?: Tagespreis) {
  if (!basis || p.umstiege !== basis.umstiege) return null
  if (basis.tag === p.tag) return 'Wunschtag'
  if (basis.rappen === p.rappen) return 'Gleich teuer'
  const delta = p.rappen - basis.rappen
  return (delta < 0 ? '−' : '+') + chf(Math.abs(delta)) + ' CHF'
}

function Vergleich({ ergebnis: e, jetzt }: { ergebnis: Ergebnis; jetzt: number }) {
  if (e.status !== 'orientierung') return <p role="status">{meldung[e.status]}</p>
  const preise = aktuell(e, jetzt)
  if (!preise.length) return <p role="status">{meldung.veraltet}</p>
  const a = e.auswahl
  const tage = reisetage(a, jetzt)
  const basis = preise.find(p => p.tag === wunschtag(a))
  const maximum = Math.max(...preise.map(p => p.rappen))
  const richtung = a.feld === 'hin' ? 'Hinflug' : 'Rückflug'
  const fest = a.art === 'einfach' ? 'Einfach' : a.feld === 'hin' ? 'Rückflug am ' + kurz(a.rueck) : 'Hinflug am ' + kurz(a.hin)
  const fundzeiten = new Set(preise.map(p => p.gefunden))
  const flughafen = { ZRH: 'Zürich', GVA: 'Genf', BSL: 'Basel' }[a.von]

  return <React.Fragment>
    <div className="strecke">
      <strong>{flughafen} ({a.von}) <span aria-hidden="true">→</span> {a.nach === 'LIS' ? 'Lissabon (LIS)' : a.nach}</strong>
      <span>{fest} · Economy</span>
    </div>
    <fieldset>
      <legend>Datum für den {richtung} wählen</legend>
      <p id="erklaerung">{basis ? 'Unterschied zum Wunschtag am ' + kurz(basis.tag) + ' bei gleich vielen Umstiegen.'
        : 'Für den Wunschtag fehlt ein Vergleichspreis.'}</p>
      <div className="woche" style={{ '--tage': tage.length } as React.CSSProperties}>
        {tage.map(tag => {
          const p = preise.find(x => x.tag === tag)
          const delta = p && differenz(p, basis)
          const guenstiger = p && basis && p.umstiege === basis.umstiege && p.rappen < basis.rappen
          return <React.Fragment key={tag}>
            <label className="tag" data-guenstig={guenstiger || undefined}>
              <input type="radio" name={a.feld} value={tag} disabled={!p} defaultChecked={basis?.tag === tag}
                aria-label={lang(tag) + (p ? ', ' + chf(p.rappen) + ' CHF' + (delta ? ', ' + delta : '') +
                  (fundzeiten.size > 1 ? ', gefunden am ' + zeit(p.gefunden) : '') : ', kein Richtwert')}
                aria-describedby="erklaerung"/>
              <span className="datum"><b>{tagText(tag, { weekday: 'short' })}</b> {kurz(tag)}</span>
              <span className="diagramm" aria-hidden="true">{p && <span style={{ height: 100 * p.rappen / maximum + '%' }}/>}</span>
              {p ? <>
                <span className="preis">{chf(p.rappen)} <small>CHF</small></span>
                <span className="abstand">{delta ?? '—'}</span>
                {fundzeiten.size > 1 && <small>{zeit(p.gefunden)}</small>}
              </> : <span className="luecke">Kein Wert</span>}
            </label>
            {p && <div className="auswahl">
              <b>Datum im Suchentwurf</b>
              <span className="gewaehlt">{richtung} am {lang(tag)}</span>
            </div>}
          </React.Fragment>
        })}
        {!basis && <div className="auswahl leer">Noch kein Tag gewählt</div>}
      </div>
    </fieldset>
    <p className="grenze">Nur das Datum ändert sich. Deine Reise bleibt unverändert und es startet keine Suche.</p>
    <footer>
      <strong>{a.art === 'retour' ? 'Hin- und Rückflug zusammen' : 'Einfache Strecke'}</strong>
      {' · '}{fundzeiten.size === 1 ? 'Gefunden am ' + zeit(preise[0]!.gefunden) : 'Fundzeit je Tag'} (Schweizer Zeit)
      <p>Richtwerte aus früheren Suchen. Preise und Verfügbarkeit können sich ändern. Die Zahlungswährung kann von CHF abweichen.</p>
    </footer>
  </React.Fragment>
}

export function vorschau(ergebnis: Ergebnis, jetzt: number, dunkel = false) {
  const css = readFileSync('styles/white-mint.css', 'utf8').split('html:has(')[0] // Farben des Arbeitsbereichs
  const stil = readFileSync('scripts/travelpayouts-data-api-p0/vorschau.css', 'utf8')
  const inhalt = renderToStaticMarkup(<main>
    <header><span className="marke">Jetnity <span> / Flüge</span></span><span className="probe">Beispieldaten</span></header>
    <section>
      <h1>Günstigere Reisetage</h1>
      <form autoComplete="off"><Vergleich ergebnis={ergebnis} jetzt={jetzt}/></form>
    </section>
  </main>)
  return '<!doctype html><html lang="de-CH" data-workspace-theme="' + (dunkel ? 'dark' : 'light') +
    '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; form-action \'none\'; base-uri \'none\'">' +
    '<title>Günstigere Reisetage · Jetnity Vorschau</title><style>' + css + stil + '</style></head><body>' + inhalt + '</body></html>'
}
