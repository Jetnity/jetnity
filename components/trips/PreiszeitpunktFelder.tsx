'use client'

const feld = 'min-h-11 w-full min-w-0 max-w-full rounded-xl border border-line-200 bg-white px-3 py-2 text-base focus:border-brand-600 focus:outline-none focus:ring-4 focus:ring-brand-600/10'

export default function PreiszeitpunktFelder({
  priceAsOf,
  disabled,
  onChange,
}: {
  priceAsOf: string
  disabled: boolean
  onChange: (wert: string) => void
}) {
  return <fieldset disabled={disabled} className="grid min-w-0 gap-2" data-preiszeitpunkt-feld>
    <legend className="mb-1 font-semibold">Preisstand, optional</legend>
    <p className="text-sm">Freiwillige Nutzerangabe. Kein Anbieterabruf und keine automatische Übernahme des Reise- oder Buchungsdatums.</p>
    <label className="grid min-w-0 gap-1 text-sm">Preisstand
      <input
        className={feld}
        type="date"
        value={priceAsOf}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  </fieldset>
}
