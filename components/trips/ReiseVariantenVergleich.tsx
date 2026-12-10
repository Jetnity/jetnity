import * as React from 'react'
import { betragLesbar } from '@/lib/trips/bezeichnungen'
import { etappenZeitraumAnzeigen } from '@/lib/trips/datum-anzeige'
import type { VariantenVergleich } from '@/lib/reiseaenderung/simulation/variante'
import type { Urteil } from '@/lib/reiseaenderung/simulation/befunde'
import type { ManuelleVorschau } from '@/lib/reiseaenderung/direct/speichern'

const gruppen: [Urteil,string][] = [
  ['neu', 'Neu entstanden'], ['verschaerft', 'Verschärft'], ['offen', 'Nicht zuverlässig vergleichbar'],
  ['verbessert', 'Verbessert'], ['behoben', 'Behoben'], ['vorhanden', 'Bereits vorher vorhanden'],
]
const felder = {
  title: 'Reisetitel', budgetAmount: 'Budgetziel', pace: 'Reisetempo', interests: 'Interessen',
  travelWish: 'Reisewunsch', startDate: 'Abreise', duration: 'Reisedauer', stages: 'Aufenthaltsdauer', verteilung: 'Verteilung der Tage',
} as const

export default function ReiseVariantenVergleich({ bericht, vorschau }: { bericht: VariantenVergleich; vorschau: ManuelleVorschau }) {
  const direkt = Object.entries(felder).filter(([key]) => key in vorschau.anfrage.eingabe)
  return <section aria-label="Vergleich der Reisevarianten" className="grid min-w-0 gap-4" data-variantenvergleich>
    <p className="text-body text-foreground">Deine Eingabe · {direkt.map(([, label]) => label).join(', ')}</p>
    <div className="grid min-w-0 gap-3 xl:grid-cols-2">
      {(['vorher','nachher'] as const).map(seite => {
        const trip = vorschau[seite], stand = bericht[seite], kosten = stand.kosten
        return <div key={seite} className="min-w-0 rounded-card border border-border bg-card p-4 text-card-foreground">
          <h3 className="text-subtitle font-semibold">{seite === 'vorher' ? 'Dein aktueller Reiseplan' : 'Deine ausprobierte Variante'}</h3>
          <p className="mt-3">{etappenZeitraumAnzeigen(trip.startDate, trip.endDate) ?? 'Reisedaten offen'} · {trip.days.length} {trip.days.length === 1 ? 'Tag' : 'Tage'}</p>
          <ul className="mt-2">{stand.besuche.map(b => <li key={JSON.stringify([b.stage.id,b.dayIds[0]])}>{b.stage.name} · {b.dayIds.length} {b.dayIds.length === 1 ? 'Tag' : 'Tage'}</li>)}</ul>
          <p className="mt-3">Budgetziel · {kosten.budget ? betragLesbar(kosten.budget.betrag,kosten.budget.waehrung) : 'offen'}</p>
          <p>Erfasste Beträge · {kosten.summen.map(s => betragLesbar(s.gesamt,s.waehrung)).join(' / ') || 'keine Preise angegeben'}</p>
          {kosten.ohnePreis.length > 0 && <p>Leistungen ohne Preis · {kosten.ohnePreis.length}</p>}
          {(kosten.ungueltig > 0 || kosten.mehrdeutig > 0) && <p>Ein Teil der Preise lässt sich nicht zuordnen.</p>}
        </div>
      })}
    </div>
    {!!bericht.budgetDifferenz && <p>Änderung des Budgetziels · {bericht.budgetDifferenz > 0 ? '+' : ''}{betragLesbar(bericht.budgetDifferenz, vorschau.nachher.currency)}</p>}
    {bericht.preisdifferenzen.length > 0 && <p>Unterschied der erfassten Beträge · {bericht.preisdifferenzen.map(s => betragLesbar(s.betrag,s.waehrung)).join(' / ')}</p>}
    {vorschau.nachher.days.length > vorschau.vorher.days.length && <p>Für zusätzliche Tage sind nur bereits erfasste Preise berücksichtigt.</p>}
    {bericht.begrenzt && <p role="status">Diese Reise konnte nur teilweise verglichen werden. Die Variante lässt sich weiter ausprobieren.</p>}
    {bericht.einreiseNeuPruefen && <p>Die Reisedaten oder Aufenthalte ändern sich. Bitte prüfe die Einreiseanforderungen für diese Variante erneut.</p>}
    {gruppen.map(([gruppe,label]) => {
      const zeilen = bericht.befunde.filter(b => b.urteil === gruppe)
      if (!zeilen.length) return null
      return <details key={gruppe} open={gruppe === 'neu' || gruppe === 'verschaerft'} className="min-w-0 border-b border-border">
        <summary className="min-h-11 cursor-pointer rounded-control py-3 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">{label} ({zeilen.length})</summary>
        <ul className="grid gap-3 pb-3">{zeilen.map(({id, fund, davor, danach}) => <li key={id}>
          <strong>{fund.title}</strong>
          <p className="text-body text-muted-foreground">{gruppe === 'vorhanden' ? fund.detail : <>
            {davor && <span className="block">Vorher · {davor.detail}</span>}
            {danach && <span className="block">Variante · {danach.detail}</span>}
            {gruppe === 'offen' && (!davor || !danach) && <span>Für die andere Seite fehlt ein gleichwertiger Nachweis.</span>}
          </>}</p>
          {fund.items?.some(i => i.title) && <p className="text-meta">{fund.items.map(i => i.title).filter(Boolean).join(' · ')}</p>}
        </li>)}</ul>
      </details>
    })}
  </section>
}
