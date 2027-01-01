'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Check, Compass, MapPinned } from 'lucide-react'
import GastCreateLink from '@/components/trips/GastCreateLink'
import type { Intervall, preisAnzeige } from '@/lib/jetnity-pro/angebot-server'
import { INTERVALL } from '@/lib/jetnity-pro/ansicht'

const karte = 'flex min-w-0 flex-col rounded-card border bg-card p-5 shadow-card sm:p-8'
const aktion = 'flex min-h-12 w-full items-center justify-center gap-2 rounded-control px-4 py-3 text-center font-semibold'

function Leistungen({ punkte }: { punkte: string[] }) {
  return <ul className="mb-8 mt-6 flex-1 space-y-3 border-t border-border pt-6 text-body">
    {punkte.map(text => <li key={text} className="flex items-start gap-3">
      <Check aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />{text}
    </li>)}
  </ul>
}

export default function Preiskarten({ angebot, buchenAction }: {
  angebot: ReturnType<typeof preisAnzeige>
  buchenAction?: (intervall: Intervall) => void
}) {
  const [intervall, waehlen] = useState<Intervall>('monat')
  const preis = angebot?.[intervall]
  const zeitraum = intervall === 'monat' ? 'Monat' : 'Jahr'
  const buchbar = Boolean(preis && buchenAction)
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 text-foreground sm:px-8 sm:py-16">
      <header className="mx-auto max-w-2xl text-center">
        <h1 className="text-display">Preise</h1>
        <p className="mt-3 text-body text-muted-foreground">Selbst planen bleibt kostenlos. Jetnity Pro ergänzt deine Planung mit persönlichen Vorschlägen.</p>
      </header>
      <div className="mt-8 grid gap-5 md:grid-cols-2">
        <fieldset className="order-2 mx-auto flex w-fit min-w-0 max-w-full flex-wrap justify-center rounded-panel bg-muted p-1 md:order-first md:col-span-2 md:mb-3">
          <legend className="sr-only">Abrechnung für Jetnity Pro</legend>
          {(['monat', 'jahr'] as const).map(wert => (
            <label key={wert} className="relative min-w-fit flex-1 cursor-pointer">
              <input type="radio" className="peer sr-only" name="intervall" value={wert}
                checked={intervall === wert} onChange={() => waehlen(wert)} />
              <span className="flex min-h-11 items-center justify-center rounded-control px-5 text-sm font-semibold text-muted-foreground peer-checked:bg-primary peer-checked:text-primary-foreground peer-checked:shadow-sm peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                {INTERVALL[wert]}
              </span>
            </label>
          ))}
        </fieldset>

        <section className={karte + ' border-border'} aria-labelledby="selbst">
          <div className="flex items-center gap-3">
            <MapPinned aria-hidden="true" className="size-6 shrink-0" />
            <h2 id="selbst" className="text-title">Selbst planen</h2>
          </div>
          <p className="mt-5 text-2xl font-semibold">Kostenlos</p>
          <p className="mt-1 text-body text-muted-foreground">Ohne Konto und ohne optionale Cookies</p>
          <Leistungen punkte={['Route und Aufenthalte festlegen', 'Unterkünfte und Verbindungen organisieren', 'Tagesplan und Kosten im Blick behalten']} />
          <GastCreateLink createLabel="Reise planen" className={aktion + ' bg-primary text-primary-foreground hover:opacity-90'}>
            Reise planen <ArrowRight className="size-5" aria-hidden="true" />
          </GastCreateLink>
        </section>
        <section className={karte + ' order-3 border-primary'} aria-labelledby="pro">
          <div className="flex flex-wrap items-center gap-3">
            <Compass aria-hidden="true" className="size-6 shrink-0" />
            <h2 id="pro" className="text-title">Jetnity Pro</h2>
          </div>
          <div aria-live="polite" aria-atomic="true">
            <p className="mt-5 text-2xl font-semibold">{preis ? preis.preis + ' pro ' + zeitraum : 'Preis noch offen'}</p>
            <p className="mt-1 text-body text-muted-foreground">{INTERVALL[intervall]} abgerechnet · Mit Konto</p>
            {preis && <p className="mt-2 text-sm">{preis.rabatt && <strong>{preis.rabatt} Rabatt pro {zeitraum} · </strong>}{preis.steuer}. {preis.konditionen}</p>}
          </div>
          <Leistungen punkte={['Alle Funktionen der kostenlosen Planung', 'Aus deiner Reiseidee einen Plan erstellen lassen', 'Änderungen in eigenen Worten beschreiben']} />
          <button type="button" disabled={!buchbar} onClick={() => buchbar && buchenAction?.(intervall)}
            className={aktion + ' bg-primary text-primary-foreground disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground'}>
            {buchbar ? 'Jetnity Pro wählen' : 'Noch nicht buchbar'}
          </button>
        </section>
      </div>
      <p className="mt-7 text-center text-body text-muted-foreground">
        Dein Abo und dein Testkontingent findest du im <Link className="font-medium text-foreground underline underline-offset-4" href="/account/abo">Konto</Link>.
      </p>
    </main>
  )
}
