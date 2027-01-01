'use client'

import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import type { Ladung } from '@/lib/admin/ladezustand'
import { datum, INTERVALL, STATUS, ZAHLUNG, type AboAnzeige, type KontoAnzeige } from '@/lib/jetnity-pro/ansicht'

const karte = 'min-w-0 space-y-3 rounded-card border border-border bg-card p-5 shadow-card sm:p-6'
const knopf = 'min-h-11 rounded-control border border-border px-4 py-2 font-semibold hover:bg-muted disabled:cursor-not-allowed disabled:text-muted-foreground'

function Zeitraum({ abo }: { abo: AboAnzeige }) {
  if (abo.auslaufend) return <p>Dein Abo endet am {datum(abo.bis)}. Es verlängert sich nicht mehr.</p>
  if (abo.verlaengerung) return <p>Nächste Verlängerung am {datum(abo.bis)}.</p>
  if (abo.status === 'zahlung_offen') return <p>Bitte prüfe die offene Zahlung in der Abo-Verwaltung.</p>
  if (abo.status === 'unklar') return <p>Wir können deinen Abo-Stand gerade nicht bestätigen.</p>
  if (abo.status === 'geplant') return <p>Beginn am {datum(abo.ab)}.</p>
  if (abo.status === 'beendet') return <p>Dein Abo ist beendet.</p>
  return <p>{abo.status === 'abgelaufen' ? 'Abgelaufen am' : 'Aktueller Zeitraum bis'} {datum(abo.bis)}.</p>
}

export default function KontoAbo({ stand, portalAction }: {
  stand: Ladung<KontoAnzeige> | null
  portalAction?: (ziel: 'verwalten' | 'rechnungen') => void
}) {
  const daten = stand?.daten
  const portal = daten?.portal ? portalAction : undefined
  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 px-4 py-8 text-foreground [overflow-wrap:anywhere] sm:px-6 sm:py-10">
      <Link href="/account" className="inline-flex min-h-11 items-center gap-2"><ArrowLeft className="size-4" aria-hidden="true" />Dein Konto</Link>
      <h1 className="text-display">Jetnity Pro</h1>
      {stand?.fehler && <p role="alert">{stand.fehler.meldung}</p>}
      <section className={karte}>
        <h2 className="text-title">Dein Abo</h2>
        {!stand && <p>Jetnity Pro ist noch nicht buchbar. Die Abo-Verwaltung ist derzeit geschlossen.</p>}
        {daten?.abos.length === 0 && <p>Für dein Konto ist kein Abo hinterlegt.</p>}
        {daten?.abos.map((abo, index) => (
          <div key={index} className="space-y-2 border-t border-border pt-4">
            <p className="font-semibold">{STATUS[abo.status]} · {abo.intervall ? INTERVALL[abo.intervall] : 'Intervall unbekannt'}</p>
            <Zeitraum abo={abo} />
            <p className="text-muted-foreground">Zahlungsstatus · {ZAHLUNG[abo.zahlung]}</p>
          </div>
        ))}
        {daten?.abos.some(a => a.status === 'aktiv' && !a.auslaufend) && <p>In der Abo-Verwaltung kannst du zum Ende des Abrechnungszeitraums kündigen.</p>}
        {daten?.abos.some(a => a.auslaufend) && <p>In der Abo-Verwaltung kannst du die Verlängerung wieder einschalten.</p>}
        <div className="flex flex-wrap gap-3 pt-2">
          <button className={knopf} disabled={!portal} type="button" onClick={() => portal?.('verwalten')}>Abo verwalten</button>
          <button className={knopf} disabled={!portal} type="button" onClick={() => portal?.('rechnungen')}>Rechnungen ansehen</button>
        </div>
      </section>
      <section className={karte}>
        <h2 className="text-title">Testkontingent</h2>
        {daten ? <>
          <p className="text-subtitle">{daten.kontingent.uebrig} von {daten.kontingent.gesamt} Anfragen übrig</p>
          <p className="text-muted-foreground">Das Kontingent gilt einmal pro Konto. Anfragen mit einem gültigen Abo zählen nicht dazu.</p>
        </> : <p>Dein Testkontingent ist derzeit nicht abrufbar.</p>}
      </section>
      <p>Selbst planen bleibt kostenlos. <Link className="underline underline-offset-4" href="/preise">Preise vergleichen</Link></p>
    </main>
  )
}
