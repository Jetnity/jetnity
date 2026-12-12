'use client'

import { useId } from 'react'
import { preisEingabe } from '@/lib/trips/unterkunft-nutzerpreis'

type Feld = 'betrag' | 'waehrung'
const eingabe = 'block min-h-11 min-w-0 w-full rounded-control border border-border bg-background px-3 py-2 text-base text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

export default function UnterkunftPreisFelder({ betrag, waehrung, aendern, fehlerZeigen, disabled }: {
  betrag: string; waehrung: string; aendern: (feld: Feld, wert: string) => void
  fehlerZeigen: boolean; disabled: boolean
}) {
  const id = useId()
  const urteil = preisEingabe(betrag, waehrung)
  const fehler = fehlerZeigen && !urteil.ok ? urteil : null
  return <fieldset disabled={disabled} className="grid min-w-0 gap-2 rounded-control border border-border bg-card px-2 pb-3 text-card-foreground [overflow-wrap:normal]">
    <legend className="rounded-control bg-card px-1 font-semibold">Eigener Unterkunftspreis</legend>
    <p id={id + '-bezug'} className="text-sm text-muted-foreground">Deine Angabe für den gesamten Aufenthalt. Zum Entfernen beide Felder leeren.</p>
    <div className="grid min-w-0 gap-3 sm:grid-cols-2">
      {(['betrag', 'waehrung'] as const).map(feld => <label key={feld} className="grid min-w-0 gap-1 text-sm">
        {feld === 'betrag' ? 'Gesamtbetrag' : 'Währung'}
        <input className={eingabe} data-preisfeld={feld}
          inputMode={feld === 'betrag' ? 'decimal' : 'text'}
          maxLength={feld === 'betrag' ? 32 : 3}
          aria-invalid={fehler?.feld === feld || undefined}
          aria-describedby={id + '-bezug' + (fehler?.feld === feld ? ' ' + id + '-fehler' : '')}
          value={feld === 'betrag' ? betrag : waehrung}
          onChange={event => aendern(feld, event.target.value)} />
      </label>)}
    </div>
    {fehler && <p id={id + '-fehler'} role="alert" className="text-sm text-destructive">{fehler.meldung}</p>}
  </fieldset>
}
