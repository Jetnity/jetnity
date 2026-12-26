'use client'

const feld = 'min-h-11 w-full min-w-0 max-w-full rounded-control border border-input bg-card px-3 py-2 text-base text-foreground focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-foreground/15'

export default function NutzerpreisFelder({
  betrag,
  waehrung,
  disabled,
  onChange,
}: {
  betrag: number | null
  waehrung: string | null
  disabled: boolean
  onChange: (next: { priceAmount: number | null; priceCurrency: string | null }) => void
}) {
  return <fieldset disabled={disabled} className="grid min-w-0 gap-3" data-weitere-nutzerpreis>
    <legend className="mb-1 font-semibold text-foreground">Eigener Gesamtpreis</legend>
    <p className="text-sm text-muted-foreground">Nutzerangabe für diesen Eintrag. Keine Anbieterbestätigung und keine Aufteilung auf Personen oder Flugsegmente.</p>
    <div className="grid min-w-0 gap-3 sm:grid-cols-2">
      <label className="grid min-w-0 gap-1 text-sm text-foreground">Betrag, optional
        <input
          className={feld}
          type="number"
          inputMode="decimal"
          step="0.01"
          min="0"
          max="9999999999.99"
          value={betrag ?? ''}
          onChange={(event) => onChange({
            priceAmount: event.target.value === '' ? null : Number(event.target.value),
            priceCurrency: waehrung,
          })}
        />
      </label>
      <label className="grid min-w-0 gap-1 text-sm text-foreground">Originalwährung
        <input
          className={feld}
          placeholder="z. B. CHF oder EUR"
          maxLength={3}
          value={waehrung ?? ''}
          onChange={(event) => onChange({
            priceAmount: betrag,
            priceCurrency: event.target.value.toUpperCase() || null,
          })}
        />
      </label>
    </div>
    <p className="text-sm text-muted-foreground">Ohne Betrag bleibt der Preis offen. 0 bedeutet kostenlos.</p>
  </fieldset>
}
