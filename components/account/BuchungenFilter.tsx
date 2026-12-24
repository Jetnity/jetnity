import type { Route } from 'next'
import Link from 'next/link'

import { BUCHUNGEN_TITEL_MAX, buchbareBuchungsarten, type BuchungenArchiv } from '@/lib/account/buchungen-abfrage'
import { BUCHUNGEN_TEXTE } from '@/lib/localization/buchungen-texte'
import type { UiSprache } from '@/lib/localization/ui-sprache'

const feld =
  'min-h-11 w-full min-w-0 max-w-full rounded-2xl border border-line-200 bg-white px-3 text-base text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2'

const knopf =
  'inline-flex min-h-11 w-full min-w-0 max-w-full items-center justify-center rounded-full px-5 py-2 text-center text-sm font-semibold [overflow-wrap:anywhere] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 sm:w-auto'

export default function BuchungenFilter({
  titel,
  art,
  archiv,
  zurueckHref,
  standHref,
  sprache = 'de',
}: {
  titel: string
  art: string
  archiv: BuchungenArchiv
  zurueckHref: string | null
  standHref: string
  sprache?: UiSprache
}) {
  const texte = BUCHUNGEN_TEXTE[sprache]
  const stand = `${String(standHref.length)}:${standHref}\n${String(titel.length)}:${titel}\n${art}\n${archiv}`
  return (
    <form key={stand} method="get" action="/account/bookings" className="mt-8">
      <fieldset className="min-w-0 rounded-[26px] border border-black/5 bg-white p-4 sm:p-5">
        <legend className="px-1 text-sm font-semibold text-brand-800">{texte.filterLegende}</legend>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="grid min-w-0 gap-1 text-sm font-medium text-brand-800 sm:col-span-2">
            {texte.titelLabel}
            <input
              type="search"
              name="titel"
              defaultValue={titel}
              maxLength={BUCHUNGEN_TITEL_MAX}
              autoComplete="off"
              className={feld}
            />
          </label>
          <label className="grid min-w-0 gap-1 text-sm font-medium text-brand-800">
            {texte.artLabel}
            <select name="art" defaultValue={art} className={feld}>
              <option value="">{texte.artAlle}</option>
              {buchbareBuchungsarten().map((kind) => (
                <option key={kind} value={kind}>
                  {texte[`art.${kind}`]}
                </option>
              ))}
            </select>
          </label>
          <label className="grid min-w-0 gap-1 text-sm font-medium text-brand-800">
            {texte.archivLabel}
            <select name="archiv" defaultValue={archiv} className={feld}>
              <option value="alle">{texte.archivAlle}</option>
              <option value="aktiv">{texte.archivAktiv}</option>
              <option value="archiviert">{texte.archivArchiviert}</option>
            </select>
          </label>
        </div>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <button
            type="submit"
            className={`${knopf} bg-primary text-primary-foreground transition hover:-translate-y-0.5 hover:bg-primary/90 motion-reduce:transition-none motion-reduce:hover:translate-y-0`}
          >
            {texte.suchen}
          </button>
          {zurueckHref ? (
            <Link href={zurueckHref as Route} className={`${knopf} border border-line-200 bg-white text-brand-800 hover:bg-surface-50`}>
              {texte.zuruecksetzen}
            </Link>
          ) : null}
        </div>
      </fieldset>
    </form>
  )
}
